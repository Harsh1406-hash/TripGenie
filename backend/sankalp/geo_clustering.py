from __future__ import annotations

from datetime import datetime
import math
import re
from typing import Dict, List, Optional, Sequence, Tuple

from backend.shared.schemas import (
    ClusteredDay,
    ClusteredStop,
    UserConstraints,
    VenueCandidate,
    Weekday,
)

EARTH_RADIUS_KM = 6371.0
WEEKDAYS: Tuple[Weekday, ...] = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')


def haversine_distance_km(
    lat1: float,
    lng1: float,
    lat2: float,
    lng2: float,
) -> float:
    """Calculate great-circle distance in kilometers between two GPS points."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    a = min(1.0, max(0.0, a))
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return EARTH_RADIUS_KM * c


def _centroid(venues: Sequence[VenueCandidate]) -> Tuple[float, float]:
    if not venues:
        return (0.0, 0.0)
    count = float(len(venues))
    return (
        sum(v.lat for v in venues) / count,
        sum(v.lng for v in venues) / count,
    )


def _farthest_point_seed(
    venues: Sequence[VenueCandidate],
    k: int,
) -> List[Tuple[float, float]]:
    """Deterministically pick k well-separated initial centroids."""
    sorted_venues = sorted(venues, key=lambda v: (v.lat, v.lng, v.id))
    seeds: List[Tuple[float, float]] = [(sorted_venues[0].lat, sorted_venues[0].lng)]

    while len(seeds) < k:
        best_venue: Optional[VenueCandidate] = None
        best_min_dist = -1.0
        for venue in sorted_venues:
            min_dist = min(
                haversine_distance_km(venue.lat, venue.lng, c_lat, c_lng)
                for c_lat, c_lng in seeds
            )
            if min_dist > best_min_dist:
                best_min_dist = min_dist
                best_venue = venue
        if best_venue is None:
            break
        seeds.append((best_venue.lat, best_venue.lng))

    return seeds


def _dbscan_outlier_pass(
    clusters: List[List[VenueCandidate]],
    epsilon_km: float = 4.0,
) -> List[List[VenueCandidate]]:
    """Check cluster compactness and reassign isolated outliers to nearest centroid."""
    if len(clusters) <= 1:
        return clusters

    updated: List[List[VenueCandidate]] = [list(group) for group in clusters]
    centroids = [_centroid(group) for group in updated]

    for idx in range(len(updated)):
        group = updated[idx]
        if len(group) <= 1:
            continue
        remaining: List[VenueCandidate] = []
        for venue in group:
            has_close_neighbor = any(
                other.id != venue.id
                and haversine_distance_km(venue.lat, venue.lng, other.lat, other.lng)
                <= epsilon_km
                for other in group
            )
            if has_close_neighbor:
                remaining.append(venue)
                continue

            # Isolated within current cluster: move if another non-empty centroid is closer
            best_idx = idx
            best_dist = haversine_distance_km(
                venue.lat, venue.lng, centroids[idx][0], centroids[idx][1]
            )
            for other_idx, other_group in enumerate(updated):
                if other_idx == idx or not other_group:
                    continue
                dist = haversine_distance_km(
                    venue.lat,
                    venue.lng,
                    centroids[other_idx][0],
                    centroids[other_idx][1],
                )
                if dist < best_dist - 1e-6:
                    best_dist = dist
                    best_idx = other_idx

            if best_idx != idx:
                updated[best_idx].append(venue)
            else:
                remaining.append(venue)
        updated[idx] = remaining

    return updated


def _balance_clusters(
    clusters: List[List[VenueCandidate]],
) -> List[List[VenueCandidate]]:
    """Ensure every day has balanced stops without breaking district proximity."""
    balanced: List[List[VenueCandidate]] = [list(group) for group in clusters]
    k = len(balanced)
    total_venues = sum(len(group) for group in balanced)
    if k == 0 or total_venues < k:
        return balanced

    min_target = 1 if total_venues < 2 * k else min(3, total_venues // k)

    while True:
        sparse_indices = [i for i, group in enumerate(balanced) if len(group) < min_target]
        if not sparse_indices:
            break

        target_idx = min(sparse_indices, key=lambda i: len(balanced[i]))
        donor_candidates = [i for i, group in enumerate(balanced) if len(group) > min_target]
        if not donor_candidates:
            donor_candidates = [i for i, group in enumerate(balanced) if len(group) > 1]
        if not donor_candidates:
            break

        donor_idx = max(donor_candidates, key=lambda i: len(balanced[i]))
        donor_group = balanced[donor_idx]
        donor_centroid = _centroid(donor_group)

        if balanced[target_idx]:
            target_centroid = _centroid(balanced[target_idx])
            move_pos = min(
                range(len(donor_group)),
                key=lambda pos: (
                    haversine_distance_km(
                        donor_group[pos].lat,
                        donor_group[pos].lng,
                        target_centroid[0],
                        target_centroid[1],
                    )
                    - 0.25
                    * haversine_distance_km(
                        donor_group[pos].lat,
                        donor_group[pos].lng,
                        donor_centroid[0],
                        donor_centroid[1],
                    )
                ),
            )
        else:
            move_pos = max(
                range(len(donor_group)),
                key=lambda pos: haversine_distance_km(
                    donor_group[pos].lat,
                    donor_group[pos].lng,
                    donor_centroid[0],
                    donor_centroid[1],
                ),
            )

        balanced[target_idx].append(donor_group.pop(move_pos))

    return balanced


def cluster_venues_by_day(
    venues: List[VenueCandidate],
    duration_days: int,
) -> List[List[VenueCandidate]]:
    """Cluster sightseeing venues into compact day-wise geographic groups."""
    k = max(1, duration_days)
    sightseeing = [v for v in venues if v.category not in ('hotel', 'food')]
    if not sightseeing:
        return [[] for _ in range(k)]

    if len(sightseeing) <= k:
        buckets: List[List[VenueCandidate]] = [[] for _ in range(k)]
        for idx, venue in enumerate(
            sorted(sightseeing, key=lambda v: (v.lat, v.lng, v.id))
        ):
            buckets[idx].append(venue)
        return buckets

    centroids = _farthest_point_seed(sightseeing, k)
    assignments = [-1] * len(sightseeing)

    for _ in range(30):
        changed = False
        new_clusters: List[List[VenueCandidate]] = [[] for _ in range(k)]

        for idx, venue in enumerate(sightseeing):
            nearest_cluster = min(
                range(k),
                key=lambda c_idx: haversine_distance_km(
                    venue.lat,
                    venue.lng,
                    centroids[c_idx][0],
                    centroids[c_idx][1],
                ),
            )
            if assignments[idx] != nearest_cluster:
                changed = True
                assignments[idx] = nearest_cluster
            new_clusters[nearest_cluster].append(venue)

        for c_idx in range(k):
            if new_clusters[c_idx]:
                centroids[c_idx] = _centroid(new_clusters[c_idx])

        if not changed:
            break

    clustered: List[List[VenueCandidate]] = [[] for _ in range(k)]
    for idx, venue in enumerate(sightseeing):
        clustered[assignments[idx]].append(venue)

    clustered = _dbscan_outlier_pass(clustered, epsilon_km=4.0)
    clustered = _balance_clusters(clustered)
    return clustered


def _route_distance_km(route: Sequence[VenueCandidate]) -> float:
    total = 0.0
    for idx in range(1, len(route)):
        total += haversine_distance_km(
            route[idx - 1].lat,
            route[idx - 1].lng,
            route[idx].lat,
            route[idx].lng,
        )
    return total


def order_route_nn_2opt(day_venues: List[VenueCandidate]) -> List[VenueCandidate]:
    """Order a day's stops via Nearest Neighbor followed by 2-Opt local search."""
    if len(day_venues) <= 2:
        return list(day_venues)

    # Start from northernmost venue deterministically
    unvisited = sorted(day_venues, key=lambda v: (-v.lat, v.lng, v.id))
    route: List[VenueCandidate] = [unvisited.pop(0)]

    while unvisited:
        current = route[-1]
        next_idx = min(
            range(len(unvisited)),
            key=lambda idx: (
                haversine_distance_km(
                    current.lat, current.lng, unvisited[idx].lat, unvisited[idx].lng
                ),
                unvisited[idx].id,
            ),
        )
        route.append(unvisited.pop(next_idx))

    # 2-Opt open-path improvement to eliminate route crossings
    improved = True
    best_distance = _route_distance_km(route)
    n = len(route)

    while improved:
        improved = False
        for i in range(n - 1):
            for j in range(i + 1, n):
                candidate = route[:i] + list(reversed(route[i : j + 1])) + route[j + 1 :]
                candidate_dist = _route_distance_km(candidate)
                if candidate_dist < best_distance - 1e-9:
                    route = candidate
                    best_distance = candidate_dist
                    improved = True
                    break
            if improved:
                break

    return route


def _parse_start_weekday(start_date: str) -> Weekday:
    """Derive starting weekday from date strings, defaulting to 'Thu'."""
    text = start_date.strip()
    if not text:
        return 'Thu'

    for fmt in ('%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%b %d, %Y', '%B %d, %Y'):
        try:
            dt = datetime.strptime(text, fmt)
            return WEEKDAYS[dt.weekday()]
        except ValueError:
            continue

    # Handle range strings like "Nov 12 – Nov 16, 2026" or "Nov 12 - 16, 2026"
    year_match = re.search(r'(\d{4})', text)
    first_part = re.split(r'\s*[–-]\s*', text)[0].strip()
    if year_match:
        candidate = f'{first_part}, {year_match.group(1)}'
        for fmt in ('%b %d, %Y', '%B %d, %Y'):
            try:
                dt = datetime.strptime(candidate, fmt)
                return WEEKDAYS[dt.weekday()]
            except ValueError:
                continue

    return 'Thu'


def _cap_and_preserve_must_visits(
    clusters: List[List[VenueCandidate]],
    must_visit_ids: set[str],
    max_stops_per_day: int,
) -> List[List[VenueCandidate]]:
    """Keep clusters within max_stops_per_day while preserving must-visit stops."""
    cap = max(1, max_stops_per_day)
    capped: List[List[VenueCandidate]] = []
    overflow_must_visits: List[VenueCandidate] = []

    for group in clusters:
        centroid_lat, centroid_lng = _centroid(group)
        ordered_priority = sorted(
            group,
            key=lambda v: (
                0 if v.id in must_visit_ids else 1,
                haversine_distance_km(v.lat, v.lng, centroid_lat, centroid_lng),
                v.id,
            ),
        )
        kept = ordered_priority[:cap]
        dropped = ordered_priority[cap:]
        overflow_must_visits.extend(v for v in dropped if v.id in must_visit_ids)
        capped.append(kept)

    # Place any overflow must-visit stops into the nearest day with space or a replaceable stop
    for must_venue in overflow_must_visits:
        placed = False
        candidate_days = sorted(
            range(len(capped)),
            key=lambda idx: haversine_distance_km(
                must_venue.lat,
                must_venue.lng,
                _centroid(capped[idx])[0],
                _centroid(capped[idx])[1],
            ),
        )
        for day_idx in candidate_days:
            if len(capped[day_idx]) < cap:
                capped[day_idx].append(must_venue)
                placed = True
                break
        if not placed:
            for day_idx in candidate_days:
                non_must_idx = next(
                    (
                        i
                        for i in range(len(capped[day_idx]) - 1, -1, -1)
                        if capped[day_idx][i].id not in must_visit_ids
                    ),
                    None,
                )
                if non_must_idx is not None:
                    capped[day_idx][non_must_idx] = must_venue
                    break

    return capped


def build_clustered_days(
    venues: List[VenueCandidate],
    constraints: UserConstraints,
) -> List[ClusteredDay]:
    """Cluster venues per day, optimize routes, and compute transit estimates."""
    duration_days = max(1, constraints.durationDays)
    must_visit_ids = set(constraints.mustVisitIds)
    raw_clusters = cluster_venues_by_day(venues, duration_days)
    capped_clusters = _cap_and_preserve_must_visits(
        raw_clusters,
        must_visit_ids=must_visit_ids,
        max_stops_per_day=constraints.maxStopsPerDay,
    )

    start_weekday = _parse_start_weekday(constraints.startDate)
    start_day_idx = WEEKDAYS.index(start_weekday)

    clustered_days: List[ClusteredDay] = []
    for day_offset, day_venues in enumerate(capped_clusters):
        ordered_venues = order_route_nn_2opt(day_venues)
        c_lat, c_lng = _centroid(ordered_venues)
        stops: List[ClusteredStop] = []

        for idx, venue in enumerate(ordered_venues):
            if idx == 0:
                dist_km = 0.0
                transit_mins = 0
            else:
                prev = ordered_venues[idx - 1]
                raw_dist = haversine_distance_km(prev.lat, prev.lng, venue.lat, venue.lng)
                dist_km = round(raw_dist, 3)
                transit_mins = round((raw_dist / 22.0) * 60.0) + 5

            stops.append(
                ClusteredStop(
                    **venue.model_dump(),
                    order=idx + 1,
                    distanceFromPrevKm=dist_km,
                    transitMinsFromPrev=transit_mins,
                    isMustVisit=(venue.id in must_visit_ids),
                )
            )

        weekday = WEEKDAYS[(start_day_idx + day_offset) % 7]
        clustered_days.append(
            ClusteredDay(
                dayNumber=day_offset + 1,
                weekday=weekday,
                centroidLat=round(c_lat, 6),
                centroidLng=round(c_lng, 6),
                stops=stops,
            )
        )

    return clustered_days
