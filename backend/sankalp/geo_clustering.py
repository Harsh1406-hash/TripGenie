from __future__ import annotations

from datetime import datetime
import math
import re
from typing import List, Sequence, Tuple

from backend.shared.schemas import ClusteredDay, ClusteredStop, UserConstraints, VenueCandidate, Weekday

WEEKDAYS: Tuple[Weekday, ...] = ('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun')


def haversine_distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in km between two GPS points (Earth radius 6371 km)."""
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = min(1.0, max(0.0, math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2))
    return 6371.0 * 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def _centroid(venues: Sequence[VenueCandidate]) -> Tuple[float, float]:
    n = len(venues)
    return (sum(v.lat for v in venues) / n, sum(v.lng for v in venues) / n) if n else (0.0, 0.0)


def _route_distance_km(route: Sequence[VenueCandidate]) -> float:
    return sum(haversine_distance_km(route[i - 1].lat, route[i - 1].lng, route[i].lat, route[i].lng) for i in range(1, len(route)))


def _dbscan_and_balance(clusters: List[List[VenueCandidate]], epsilon_km: float = 4.0) -> List[List[VenueCandidate]]:
    """Reassign isolated >4 km outliers and balance sparse days so no day is empty."""
    k = len(clusters)
    if k <= 1:
        return clusters

    # 1. DBSCAN-style outlier check: move isolated points to a closer non-empty centroid
    cents = [_centroid(g) for g in clusters]
    for i, group in enumerate(list(clusters)):
        if len(group) <= 1:
            continue
        kept: List[VenueCandidate] = []
        for v in group:
            has_neighbor = any(o.id != v.id and haversine_distance_km(v.lat, v.lng, o.lat, o.lng) <= epsilon_km for o in group)
            if has_neighbor:
                kept.append(v)
            else:
                best = min(
                    (j for j, g in enumerate(clusters) if g),
                    key=lambda j: haversine_distance_km(v.lat, v.lng, cents[j][0], cents[j][1]),
                )
                if best != i:
                    clusters[best].append(v)
                else:
                    kept.append(v)
        clusters[i] = kept

    # 2. Balance sparse/empty clusters from oversized donors without breaking proximity
    total = sum(len(g) for g in clusters)
    min_target = 1 if total < 2 * k else min(3, total // k)
    while total >= k:
        sparse = [i for i, g in enumerate(clusters) if len(g) < min_target]
        donors = [i for i, g in enumerate(clusters) if len(g) > min_target] or [i for i, g in enumerate(clusters) if len(g) > 1]
        if not sparse or not donors:
            break
        ti = min(sparse, key=lambda i: len(clusters[i]))
        di = max(donors, key=lambda i: len(clusters[i]))
        dc, dg = _centroid(clusters[di]), clusters[di]
        if clusters[ti]:
            tc = _centroid(clusters[ti])
            pos = min(range(len(dg)), key=lambda p: haversine_distance_km(dg[p].lat, dg[p].lng, tc[0], tc[1]) - 0.25 * haversine_distance_km(dg[p].lat, dg[p].lng, dc[0], dc[1]))
        else:
            pos = max(range(len(dg)), key=lambda p: haversine_distance_km(dg[p].lat, dg[p].lng, dc[0], dc[1]))
        clusters[ti].append(dg.pop(pos))
    return clusters


def cluster_venues_by_day(venues: List[VenueCandidate], duration_days: int) -> List[List[VenueCandidate]]:
    """Cluster sightseeing venues into compact day-wise zones via K-Means + DBSCAN."""
    k = max(1, duration_days)
    sites = sorted((v for v in venues if v.category not in ('hotel', 'food')), key=lambda v: (v.lat, v.lng, v.id))
    if not sites:
        return [[] for _ in range(k)]
    if len(sites) <= k:
        return [[sites[i]] if i < len(sites) else [] for i in range(k)]

    # Deterministic farthest-point seeding for K-Means
    centroids: List[Tuple[float, float]] = [(sites[0].lat, sites[0].lng)]
    while len(centroids) < k:
        nxt = max(sites, key=lambda v: min(haversine_distance_km(v.lat, v.lng, c[0], c[1]) for c in centroids))
        centroids.append((nxt.lat, nxt.lng))

    clusters: List[List[VenueCandidate]] = [[] for _ in range(k)]
    prev_assign: List[int] = []
    for _ in range(30):
        clusters = [[] for _ in range(k)]
        assign = [min(range(k), key=lambda j: haversine_distance_km(v.lat, v.lng, centroids[j][0], centroids[j][1])) for v in sites]
        for v, j in zip(sites, assign):
            clusters[j].append(v)
        centroids = [_centroid(g) if g else centroids[j] for j, g in enumerate(clusters)]
        if assign == prev_assign:
            break
        prev_assign = assign

    return _dbscan_and_balance(clusters)


def order_route_nn_2opt(day_venues: List[VenueCandidate]) -> List[VenueCandidate]:
    """Order one day's route using Nearest Neighbor + 2-Opt edge swaps."""
    if len(day_venues) <= 2:
        return list(day_venues)

    left = sorted(day_venues, key=lambda v: (-v.lat, v.lng, v.id))
    route = [left.pop(0)]
    while left:
        cur = route[-1]
        route.append(left.pop(min(range(len(left)), key=lambda i: (haversine_distance_km(cur.lat, cur.lng, left[i].lat, left[i].lng), left[i].id))))

    best_dist, improved = _route_distance_km(route), True
    while improved:
        improved = False
        for i in range(len(route) - 1):
            for j in range(i + 1, len(route)):
                cand = route[:i] + list(reversed(route[i : j + 1])) + route[j + 1 :]
                dist = _route_distance_km(cand)
                if dist < best_dist - 1e-9:
                    route, best_dist, improved = cand, dist, True
                    break
            if improved:
                break
    return route


def _parse_start_weekday(start_date: str) -> Weekday:
    text = start_date.strip()
    year = re.search(r'(\d{4})', text)
    first = re.split(r'\s*[–-]\s*', text)[0].strip()
    candidates = [text] + ([f'{first}, {year.group(1)}'] if year else [])
    for c in candidates:
        for fmt in ('%Y-%m-%d', '%d-%m-%Y', '%d/%m/%Y', '%b %d, %Y', '%B %d, %Y'):
            try:
                return WEEKDAYS[datetime.strptime(c, fmt).weekday()]
            except ValueError:
                pass
    return 'Thu'


def build_clustered_days(venues: List[VenueCandidate], constraints: UserConstraints) -> List[ClusteredDay]:
    """Cluster venues per day, cap stops (keeping must-visits), optimize routes, and estimate transit."""
    must_ids, cap = set(constraints.mustVisitIds), max(1, constraints.maxStopsPerDay)
    clusters = cluster_venues_by_day(venues, max(1, constraints.durationDays))

    # Cap each day at maxStopsPerDay while preserving any overflow must-visit places
    capped: List[List[VenueCandidate]] = []
    overflow: List[VenueCandidate] = []
    for g in clusters:
        c_lat, c_lng = _centroid(g)
        ranked = sorted(g, key=lambda v: (0 if v.id in must_ids else 1, haversine_distance_km(v.lat, v.lng, c_lat, c_lng), v.id))
        capped.append(ranked[:cap])
        overflow.extend(v for v in ranked[cap:] if v.id in must_ids)

    for mv in overflow:
        days_by_dist = sorted(range(len(capped)), key=lambda i: haversine_distance_km(mv.lat, mv.lng, *_centroid(capped[i])))
        placed = next((d for d in days_by_dist if len(capped[d]) < cap), None)
        if placed is not None:
            capped[placed].append(mv)
        else:
            for d in days_by_dist:
                swap = next((i for i in range(len(capped[d]) - 1, -1, -1) if capped[d][i].id not in must_ids), None)
                if swap is not None:
                    capped[d][swap] = mv
                    break

    start_idx = WEEKDAYS.index(_parse_start_weekday(constraints.startDate))
    result: List[ClusteredDay] = []
    for day_offset, day_venues in enumerate(capped):
        ordered = order_route_nn_2opt(day_venues)
        c_lat, c_lng = _centroid(ordered)
        stops: List[ClusteredStop] = []
        for idx, v in enumerate(ordered):
            dist = 0.0 if idx == 0 else haversine_distance_km(ordered[idx - 1].lat, ordered[idx - 1].lng, v.lat, v.lng)
            transit = 0 if idx == 0 else round((dist / 22.0) * 60.0) + 5
            stops.append(ClusteredStop(**v.model_dump(), order=idx + 1, distanceFromPrevKm=round(dist, 3), transitMinsFromPrev=transit, isMustVisit=v.id in must_ids))
        result.append(ClusteredDay(dayNumber=day_offset + 1, weekday=WEEKDAYS[(start_idx + day_offset) % 7], centroidLat=round(c_lat, 6), centroidLng=round(c_lng, 6), stops=stops))
    return result
