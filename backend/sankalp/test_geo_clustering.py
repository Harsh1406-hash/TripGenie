from __future__ import annotations

import unittest

from backend.sankalp.geo_clustering import (
    _route_distance_km,
    build_clustered_days,
    cluster_venues_by_day,
    haversine_distance_km,
    order_route_nn_2opt,
)
from backend.shared.schemas import UserConstraints
from backend.shared.venues_catalog import JAIPUR_VENUES


class GeoClusteringTests(unittest.TestCase):
    def setUp(self) -> None:
        self.constraints = UserConstraints(
            destination='Jaipur, Rajasthan',
            startDate='Nov 12 – Nov 16, 2026',
            durationDays=4,
            budgetCap=35000,
            groupSize=4,
            pace='balanced',
            maxStopsPerDay=4,
            dietaryPreference='veg',
            stepFreeOnly=False,
            curfewEnabled=True,
            curfewTime='20:00',
            dayStartTime='09:30',
            mustVisitIds=['v-city-palace', 'v-hawa-mahal', 'v-amer-fort'],
        )

    def test_haversine_distance_accuracy(self) -> None:
        self.assertAlmostEqual(
            haversine_distance_km(26.9258, 75.8237, 26.9258, 75.8237),
            0.0,
            places=6,
        )
        # City Palace to Amer Fort is roughly 7.0 - 7.5 km straight-line
        dist = haversine_distance_km(26.9258, 75.8237, 26.9855, 75.8513)
        self.assertGreater(dist, 6.0)
        self.assertLess(dist, 8.5)

    def test_cluster_venues_by_day_excludes_food_and_balances_days(self) -> None:
        clusters = cluster_venues_by_day(JAIPUR_VENUES, duration_days=4)
        self.assertEqual(len(clusters), 4)
        for day_cluster in clusters:
            self.assertGreaterEqual(len(day_cluster), 1)
            for venue in day_cluster:
                self.assertNotIn(venue.category, ('food', 'hotel'))

        all_ids = [v.id for cluster in clusters for v in cluster]
        expected_sightseeing = [
            v.id for v in JAIPUR_VENUES if v.category not in ('food', 'hotel')
        ]
        self.assertEqual(sorted(all_ids), sorted(expected_sightseeing))

    def test_order_route_nn_2opt_reduces_or_maintains_distance(self) -> None:
        pink_city_venues = [
            v
            for v in JAIPUR_VENUES
            if v.district == 'Pink City' and v.category not in ('food', 'hotel')
        ]
        # Reverse/scramble list so route has crossings
        scrambled = [
            pink_city_venues[4],
            pink_city_venues[0],
            pink_city_venues[3],
            pink_city_venues[1],
            pink_city_venues[2],
        ]
        optimized = order_route_nn_2opt(scrambled)

        self.assertEqual(len(optimized), len(scrambled))
        self.assertEqual(
            sorted(v.id for v in optimized),
            sorted(v.id for v in scrambled),
        )
        self.assertLessEqual(
            _route_distance_km(optimized),
            _route_distance_km(scrambled) + 1e-9,
        )

    def test_build_clustered_days_preserves_must_visits_and_caps_stops(self) -> None:
        days = build_clustered_days(JAIPUR_VENUES, self.constraints)
        self.assertEqual(len(days), 4)
        self.assertEqual([d.weekday for d in days], ['Thu', 'Fri', 'Sat', 'Sun'])

        scheduled_stops = [stop for day in days for stop in day.stops]
        scheduled_ids = {stop.id for stop in scheduled_stops}
        for must_id in self.constraints.mustVisitIds:
            self.assertIn(must_id, scheduled_ids)

        for day in days:
            self.assertLessEqual(len(day.stops), self.constraints.maxStopsPerDay)
            self.assertGreaterEqual(len(day.stops), 1)
            self.assertEqual(day.stops[0].order, 1)
            self.assertEqual(day.stops[0].distanceFromPrevKm, 0.0)
            self.assertEqual(day.stops[0].transitMinsFromPrev, 0)

            for idx, stop in enumerate(day.stops):
                self.assertEqual(stop.order, idx + 1)
                self.assertEqual(stop.isMustVisit, stop.id in self.constraints.mustVisitIds)
                if idx > 0:
                    self.assertGreaterEqual(stop.distanceFromPrevKm, 0.0)
                    self.assertGreaterEqual(stop.transitMinsFromPrev, 5)


if __name__ == '__main__':
    unittest.main()
