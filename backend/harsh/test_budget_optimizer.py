from __future__ import annotations

import unittest

from backend.harsh.budget_optimizer import (
    calculate_trip_cost_breakdown,
    estimate_stop_cost,
    optimize_itinerary_budget,
)
from backend.shared.schemas import (
    AuditedDay,
    ScheduledStop,
    UserConstraints,
    VenueCandidate,
    Weekday,
)
from backend.shared.venues_catalog import JAIPUR_VENUES


def _make_constraints(
    budget_cap: int = 35000,
    group_size: int = 4,
    duration_days: int = 3,
    step_free_only: bool = False,
) -> UserConstraints:
    return UserConstraints(
        destination='Jaipur, Rajasthan',
        startDate='2026-11-12',
        durationDays=duration_days,
        budgetCap=budget_cap,
        groupSize=group_size,
        pace='balanced',
        maxStopsPerDay=4,
        dietaryPreference='veg',
        stepFreeOnly=step_free_only,
        curfewEnabled=True,
        curfewTime='20:00',
        dayStartTime='09:30',
        mustVisitIds=['v-hawa-mahal'],
    )


def _to_scheduled(
    venue: VenueCandidate,
    order: int,
    arrival: str,
    departure: str,
    transit_mins: int = 0,
    is_must_visit: bool = False,
) -> ScheduledStop:
    return ScheduledStop(
        **venue.model_dump(),
        order=order,
        distanceFromPrevKm=round(transit_mins * 0.3, 1),
        transitMinsFromPrev=transit_mins,
        isMustVisit=is_must_visit,
        arrivalTime=arrival,
        departureTime=departure,
        estimatedCost=0,
    )


class BudgetOptimizerTests(unittest.TestCase):
    def setUp(self) -> None:
        self.venues_by_id = {v.id: v for v in JAIPUR_VENUES}

    def test_estimate_stop_cost_for_sightseeing_and_food(self) -> None:
        constraints = _make_constraints(group_size=4)

        city_palace = _to_scheduled(
            self.venues_by_id['v-city-palace'],
            order=1,
            arrival='09:30',
            departure='11:00',
            transit_mins=0,
        )
        # 700 * 4 + 0 transit = 2800
        self.assertEqual(estimate_stop_cost(city_palace, constraints), 2800)

        hawa_mahal = _to_scheduled(
            self.venues_by_id['v-hawa-mahal'],
            order=2,
            arrival='11:10',
            departure='12:10',
            transit_mins=2,
        )
        # 200 * 4 + max(40, 2*12)=40 = 840
        self.assertEqual(estimate_stop_cost(hawa_mahal, constraints), 840)

        rawat = _to_scheduled(
            self.venues_by_id['v-rawat-bhojnalaya'],
            order=3,
            arrival='12:30',
            departure='13:20',
            transit_mins=15,
        )
        # food: max(250, 350)*4 = 1400; transit: 15*12 = 180 -> 1580
        self.assertEqual(estimate_stop_cost(rawat, constraints), 1580)

        lmb = _to_scheduled(
            self.venues_by_id['v-lmb-veg'],
            order=4,
            arrival='19:00',
            departure='20:00',
            transit_mins=10,
        )
        # food: max(450, 350)*4 = 1800; transit: 10*12 = 120 -> 1920
        self.assertEqual(estimate_stop_cost(lmb, constraints), 1920)

    def test_calculate_trip_cost_breakdown_totals_correctly(self) -> None:
        constraints = _make_constraints(group_size=3, duration_days=4)
        day1 = AuditedDay(
            dayNumber=1,
            weekday='Thu',
            stops=[
                _to_scheduled(self.venues_by_id['v-city-palace'], 1, '09:30', '11:00', 0),
                _to_scheduled(self.venues_by_id['v-lmb-veg'], 2, '11:20', '12:20', 10),
            ],
        )
        breakdown = calculate_trip_cost_breakdown([day1], constraints)

        # entry: 700*3 = 2100, meals: 450*3 = 1350, transit: 120
        # lodging: ((3+1)//2) * 2500 * (4-1) = 2 * 2500 * 3 = 15000
        self.assertEqual(breakdown.entryFees, 2100)
        self.assertEqual(breakdown.mealsCost, 1350)
        self.assertEqual(breakdown.transitCost, 120)
        self.assertEqual(breakdown.lodgingEstimate, 15000)
        self.assertEqual(breakdown.totalCost, 18570)

    def test_optimize_within_budget_makes_no_swaps_and_does_not_mutate_input(self) -> None:
        constraints = _make_constraints(budget_cap=30000, group_size=2, duration_days=3)
        original_day = AuditedDay(
            dayNumber=1,
            weekday='Fri',
            stops=[
                _to_scheduled(self.venues_by_id['v-city-palace'], 1, '09:30', '11:00', 0),
                _to_scheduled(self.venues_by_id['v-rawat-bhojnalaya'], 2, '11:15', '12:05', 10),
            ],
        )
        result = optimize_itinerary_budget([original_day], JAIPUR_VENUES, constraints)

        self.assertTrue(result.withinBudget)
        self.assertEqual(result.swapsApplied, [])
        self.assertGreater(result.days[0].stops[0].estimatedCost, 0)
        self.assertEqual(original_day.stops[0].estimatedCost, 0)

    def test_optimize_replaces_expensive_stops_with_cheaper_alternatives(self) -> None:
        # groupSize=4, durationDays=3 -> lodging = 2 * 2500 * 2 = 10000
        # stops: City Palace (2800) + Amer Fort (2200 + 180) + Hawa Mahal (must-visit, 840 + 0)
        #        + LMB food (1800 + 120) = 7940 -> total = 17940
        # Set budgetCap = 13500 so City Palace & Amer Fort must be swapped
        constraints = _make_constraints(budget_cap=13500, group_size=4, duration_days=3)
        day1 = AuditedDay(
            dayNumber=1,
            weekday='Thu',
            stops=[
                _to_scheduled(self.venues_by_id['v-city-palace'], 1, '09:30', '11:00', 0),
                _to_scheduled(
                    self.venues_by_id['v-hawa-mahal'],
                    2,
                    '11:15',
                    '12:15',
                    10,
                    is_must_visit=True,
                ),
                _to_scheduled(self.venues_by_id['v-lmb-veg'], 3, '12:30', '13:30', 10),
            ],
        )
        day2 = AuditedDay(
            dayNumber=2,
            weekday='Fri',
            stops=[
                _to_scheduled(self.venues_by_id['v-amer-fort'], 1, '09:30', '11:30', 15),
            ],
        )

        result = optimize_itinerary_budget([day1, day2], JAIPUR_VENUES, constraints)

        self.assertTrue(result.withinBudget)
        self.assertLessEqual(result.breakdown.totalCost, 13500)
        self.assertEqual(result.remainingBudget, 13500 - result.breakdown.totalCost)
        self.assertEqual(len(result.swapsApplied), 2)

        # City Palace -> Govind Dev Ji Temple (cheaperAlternativeId)
        swapped_cp = result.days[0].stops[0]
        self.assertEqual(swapped_cp.id, 'v-govind-dev-ji')
        self.assertEqual(swapped_cp.order, 1)
        self.assertEqual(swapped_cp.arrivalTime, '09:30')
        self.assertEqual(swapped_cp.departureTime, '11:00')
        self.assertEqual(swapped_cp.statusNote, 'Swapped to fit budget')
        self.assertEqual(swapped_cp.estimatedCost, 0)

        # Must-visit Hawa Mahal and food LMB remain untouched
        self.assertEqual(result.days[0].stops[1].id, 'v-hawa-mahal')
        self.assertEqual(result.days[0].stops[2].id, 'v-lmb-veg')

        # Amer Fort -> Panna Meena ka Kund (cheaperAlternativeId, transit kept = 180)
        swapped_amer = result.days[1].stops[0]
        self.assertEqual(swapped_amer.id, 'v-panna-meena')
        self.assertEqual(swapped_amer.estimatedCost, 180)

    def test_optimize_respects_closed_days_and_step_free_constraint(self) -> None:
        # On Sunday ('Sun'), Johari Walk ('v-johari-walk') is closed, so Jantar Mantar's
        # preferred alternative is skipped in favor of an open, wheelchair-accessible free venue.
        # Lodging = 1 * 2500 * 1 = 2500. Jantar Mantar = 400. LMB = 900. Total = 3800 > 3500;
        # after swapping Jantar Mantar (400 -> 0), total becomes 3400 <= 3500.
        constraints = _make_constraints(
            budget_cap=3500,
            group_size=2,
            duration_days=2,
            step_free_only=True,
        )
        sunday: Weekday = 'Sun'
        day = AuditedDay(
            dayNumber=1,
            weekday=sunday,
            stops=[
                _to_scheduled(self.venues_by_id['v-jantar-mantar'], 1, '09:30', '10:30', 0),
                _to_scheduled(self.venues_by_id['v-lmb-veg'], 2, '12:00', '13:00', 0),
            ],
        )

        result = optimize_itinerary_budget([day], JAIPUR_VENUES, constraints)

        self.assertTrue(result.withinBudget)
        replacement = result.days[0].stops[0]
        self.assertNotEqual(replacement.id, 'v-johari-walk')
        self.assertNotIn('Sun', replacement.closedDays)
        self.assertTrue(replacement.wheelchairAccessible)
        self.assertEqual(replacement.entryFeePerPerson, 0)

    def test_optimize_removes_optional_stop_when_no_cheaper_alternative_exists(self) -> None:
        constraints = _make_constraints(budget_cap=3000, group_size=2, duration_days=2)
        paid_only = self.venues_by_id['v-albert-hall']
        day = AuditedDay(
            dayNumber=1,
            weekday='Thu',
            stops=[
                _to_scheduled(paid_only, 1, '10:00', '11:15', 10),
            ],
        )

        # Provide only the same paid venue in all_venues so no cheaper alternative exists
        result = optimize_itinerary_budget([day], [paid_only], constraints)

        self.assertTrue(result.withinBudget)
        self.assertEqual(len(result.days[0].stops), 0)
        self.assertEqual(len(result.swapsApplied), 1)
        self.assertEqual(result.swapsApplied[0].removedVenue, 'Albert Hall Museum')
        self.assertEqual(result.swapsApplied[0].addedCost, 0)


if __name__ == '__main__':
    unittest.main()
