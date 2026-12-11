from __future__ import annotations

import unittest

from backend.aditi.constraint_auditor import (
    audit_schedule_constraints,
    fit_day_schedule_with_meals,
    is_venue_open_on_day,
    minutes_to_time_str,
    parse_time_to_minutes,
)
from backend.shared.schemas import ClusteredDay, ClusteredStop, UserConstraints
from backend.shared.venues_catalog import JAIPUR_VENUES

BY_ID = {v.id: v for v in JAIPUR_VENUES}
FOOD = [v for v in JAIPUR_VENUES if v.category == 'food']


def constraints(**over) -> UserConstraints:
    base = dict(
        destination='Jaipur, Rajasthan', startDate='Nov 12 – Nov 16, 2026', durationDays=4,
        budgetCap=35000, groupSize=4, pace='balanced', maxStopsPerDay=4,
        dietaryPreference='veg', stepFreeOnly=False, curfewEnabled=True,
        curfewTime='20:00', dayStartTime='09:30', mustVisitIds=[],
    )
    base.update(over)
    return UserConstraints(**base)


def day(weekday, ids, transit=10) -> ClusteredDay:
    stops = [
        ClusteredStop(**BY_ID[i].model_dump(), order=n + 1, distanceFromPrevKm=0.0,
                      transitMinsFromPrev=0 if n == 0 else transit)
        for n, i in enumerate(ids)
    ]
    return ClusteredDay(dayNumber=1, weekday=weekday, centroidLat=0, centroidLng=0, stops=stops)


class TimeHelperTests(unittest.TestCase):
    def test_parse_and_format(self):
        self.assertEqual(parse_time_to_minutes('09:30'), 570)
        self.assertEqual(parse_time_to_minutes('09:30 AM'), 570)
        self.assertEqual(parse_time_to_minutes('03:30 PM'), 930)
        self.assertEqual(minutes_to_time_str(570), '09:30')
        with self.assertRaises(ValueError):
            parse_time_to_minutes('banana')


class ConstraintAuditorTests(unittest.TestCase):
    def test_is_venue_open_on_day(self):
        self.assertFalse(is_venue_open_on_day(BY_ID['v-albert-hall'], 'Mon'))
        self.assertTrue(is_venue_open_on_day(BY_ID['v-albert-hall'], 'Tue'))

    def test_closed_day_removed(self):
        a, dropped = fit_day_schedule_with_meals(
            day('Mon', ['v-albert-hall', 'v-city-palace']), constraints(), FOOD)
        self.assertEqual([d.venueId for d in dropped], ['v-albert-hall'])
        self.assertEqual(dropped[0].reason, 'Closed on Mon')
        self.assertNotIn('v-albert-hall', [s.id for s in a.stops])

    def test_step_free_filter(self):
        a, dropped = fit_day_schedule_with_meals(
            day('Thu', ['v-hawa-mahal', 'v-city-palace']), constraints(stepFreeOnly=True), FOOD)
        self.assertEqual([d.venueId for d in dropped], ['v-hawa-mahal'])
        self.assertEqual(dropped[0].reason, 'Not step-free accessible')

    def test_curfew_limit(self):
        # Nahargarh Fort closes 21:00 (90 min visit); curfew at 20:00 must drop it
        a, dropped = fit_day_schedule_with_meals(
            day('Thu', ['v-nahargarh-fort']), constraints(dayStartTime='19:00'), FOOD)
        self.assertEqual(dropped[0].reason, 'Exceeds curfew limit')
        self.assertEqual(a.stops, [])

    def test_after_closing_hours(self):
        a, dropped = fit_day_schedule_with_meals(
            day('Thu', ['v-city-palace']), constraints(dayStartTime='16:30'), FOOD)
        self.assertEqual(dropped[0].reason, 'After closing hours')

    def test_waits_for_opening(self):
        a, _ = fit_day_schedule_with_meals(
            day('Thu', ['v-johari-walk']), constraints(dayStartTime='09:00'), FOOD)
        self.assertEqual(a.stops[0].arrivalTime, '10:00')
        self.assertEqual(a.stops[0].statusNote, 'Waited for opening hours')

    def test_lunch_inserted_once_and_matches_diet(self):
        a, _ = fit_day_schedule_with_meals(
            day('Thu', ['v-amer-fort', 'v-panna-meena', 'v-jal-mahal-promenade', 'v-city-palace']),
            constraints(dietaryPreference='vegan'), FOOD)
        lunches = [s for s in a.stops if s.statusNote and 'Lunch' in s.statusNote]
        self.assertEqual(len(lunches), 1)
        self.assertIn('vegan', lunches[0].dietaryTags)
        start = parse_time_to_minutes(lunches[0].arrivalTime)
        self.assertTrue(12 * 60 + 30 <= start <= 14 * 60 + 30)
        self.assertEqual(parse_time_to_minutes(lunches[0].departureTime) - start, 60)

    def test_lunch_fallback_adds_warning(self):
        a, _ = fit_day_schedule_with_meals(
            day('Thu', ['v-amer-fort', 'v-panna-meena', 'v-jal-mahal-promenade', 'v-city-palace']),
            constraints(dietaryPreference='jain'), [BY_ID['v-spice-grill-halal']])
        self.assertTrue(any('general option' in w for w in a.warnings))

    def test_estimated_cost(self):
        a, _ = fit_day_schedule_with_meals(day('Thu', ['v-city-palace']), constraints(), FOOD)
        self.assertEqual(a.stops[0].estimatedCost, 700 * 4)

    def test_audit_all_days(self):
        days = [day('Thu', ['v-city-palace']), day('Mon', ['v-albert-hall'])]
        days[1] = days[1].model_copy(update={'dayNumber': 2})
        r = audit_schedule_constraints(days, constraints(), JAIPUR_VENUES)
        self.assertEqual(len(r.days), 2)
        self.assertEqual(len(r.droppedStops), 1)
        self.assertTrue(r.allOpenVerified)


if __name__ == '__main__':
    unittest.main()
