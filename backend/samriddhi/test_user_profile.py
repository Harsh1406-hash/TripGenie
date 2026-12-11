from __future__ import annotations

import unittest

from backend.samriddhi.user_profile import (
    build_user_constraints,
    get_group_size,
    get_max_stops_by_pace,
    normalize_time_24h,
    validate_user_profile,
)
from backend.shared.schemas import UserProfileInput
from backend.shared.venues_catalog import JAIPUR_VENUES


class UserProfileTests(unittest.TestCase):
    def test_validate_user_profile_accepts_valid_input(self) -> None:
        raw = UserProfileInput(
            destination=' Jaipur ',
            dates='2026-12-20 to 2026-12-22',
            durationDays=3,
            budget=25000,
        )

        self.assertEqual(validate_user_profile(raw), (True, []))

    def test_validate_user_profile_reports_all_errors(self) -> None:
        raw = UserProfileInput(
            destination=' ',
            dates=' ',
            durationDays=15,
            budget=999,
        )

        is_valid, errors = validate_user_profile(raw)

        self.assertFalse(is_valid)
        self.assertEqual(
            errors,
            [
                'destination must be non-empty',
                'durationDays must be between 1 and 14',
                'budget must be at least 1000',
                'dates must be non-empty',
            ],
        )

    def test_group_size_and_pace_mappings(self) -> None:
        self.assertEqual([get_group_size(value) for value in ('Solo', 'Couple', 'Family', 'Friends')], [1, 2, 4, 5])
        self.assertEqual([get_max_stops_by_pace(value) for value in ('relaxed', 'balanced', 'packed')], [3, 4, 6])

    def test_normalize_time_24h(self) -> None:
        self.assertEqual(normalize_time_24h('08:00 PM'), '20:00')
        self.assertEqual(normalize_time_24h('20:00'), '20:00')
        self.assertEqual(normalize_time_24h('invalid', '15:30'), '15:30')

    def test_build_user_constraints_resolves_must_visits(self) -> None:
        raw = UserProfileInput(
            destination='Jaipur',
            dates='2026-12-20',
            durationDays=3,
            budget=25000,
            groupType='Friends',
            modality='workation',
            pace='packed',
            stepFreeFilter=True,
            curfewEnabled=False,
            curfewTime='08:00 PM',
            workEndTime='03:30 PM',
            mustVisitPlaces=['city palace', 'V-JANTAR-MANTAR', 'not in catalog'],
        )

        constraints = build_user_constraints(raw, JAIPUR_VENUES)

        self.assertEqual(constraints.destination, 'Jaipur')
        self.assertEqual(constraints.budgetCap, 25000)
        self.assertEqual(constraints.groupSize, 5)
        self.assertEqual(constraints.maxStopsPerDay, 6)
        self.assertTrue(constraints.stepFreeOnly)
        self.assertFalse(constraints.curfewEnabled)
        self.assertEqual(constraints.curfewTime, '20:00')
        self.assertEqual(constraints.dayStartTime, '15:30')
        self.assertEqual(constraints.mustVisitIds, ['v-city-palace', 'v-jantar-mantar'])

    def test_build_user_constraints_rejects_invalid_profile(self) -> None:
        raw = UserProfileInput(
            destination='',
            dates='',
            durationDays=0,
            budget=500,
        )

        with self.assertRaisesRegex(ValueError, 'destination must be non-empty;'):
            build_user_constraints(raw, JAIPUR_VENUES)


if __name__ == '__main__':
    unittest.main()
