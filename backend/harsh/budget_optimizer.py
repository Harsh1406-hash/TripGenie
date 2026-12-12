from __future__ import annotations

from typing import Optional

from backend.shared.schemas import (
    AuditedDay,
    BudgetOptimizationResult,
    BudgetSwapLog,
    CostBreakdown,
    ScheduledStop,
    UserConstraints,
    VenueCandidate,
    Weekday,
)

SIGHTSEEING_CATEGORIES = ('attraction', 'cultural', 'sunset')


def _compute_transit_cost(transit_mins: int) -> int:
    """Estimate local transit cost in INR for a leg between stops."""
    if transit_mins <= 0:
        return 0
    return max(40, transit_mins * 12)


def estimate_stop_cost(stop: ScheduledStop, constraints: UserConstraints) -> int:
    """Estimate total INR cost for one scheduled stop (entry/meal + transit)."""
    if stop.category == 'food':
        meal_cost = max(stop.entryFeePerPerson, 350) * constraints.groupSize
        entry_cost = 0
    else:
        entry_cost = stop.entryFeePerPerson * constraints.groupSize
        meal_cost = 0

    transit_cost = _compute_transit_cost(stop.transitMinsFromPrev)
    return int(round(entry_cost + meal_cost + transit_cost))


def calculate_trip_cost_breakdown(
    days: list[AuditedDay],
    constraints: UserConstraints,
) -> CostBreakdown:
    """Aggregate entry, meals, transit, and lodging costs across all days."""
    entry_fees = 0
    meals_cost = 0
    transit_cost = 0

    for day in days:
        for stop in day.stops:
            if stop.category == 'food':
                meals_cost += max(stop.entryFeePerPerson, 350) * constraints.groupSize
            else:
                entry_fees += stop.entryFeePerPerson * constraints.groupSize
            transit_cost += _compute_transit_cost(stop.transitMinsFromPrev)

    lodging_estimate = (
        ((constraints.groupSize + 1) // 2)
        * 2500
        * max(1, constraints.durationDays - 1)
    )
    total_cost = entry_fees + meals_cost + transit_cost + lodging_estimate

    return CostBreakdown(
        entryFees=entry_fees,
        transitCost=transit_cost,
        mealsCost=meals_cost,
        lodgingEstimate=lodging_estimate,
        totalCost=total_cost,
    )


def _is_valid_replacement(
    candidate: VenueCandidate,
    stop: ScheduledStop,
    weekday: Weekday,
    scheduled_ids: set[str],
    constraints: UserConstraints,
) -> bool:
    """Check whether a candidate venue is unscheduled, cheaper, open, and accessible."""
    if candidate.id in scheduled_ids:
        return False
    if candidate.entryFeePerPerson >= stop.entryFeePerPerson:
        return False
    if weekday in candidate.closedDays:
        return False
    if constraints.stepFreeOnly and not candidate.wheelchairAccessible:
        return False
    return True


def _find_cheaper_alternative(
    stop: ScheduledStop,
    weekday: Weekday,
    all_venues: list[VenueCandidate],
    venues_by_id: dict[str, VenueCandidate],
    scheduled_ids: set[str],
    constraints: UserConstraints,
) -> Optional[VenueCandidate]:
    """Find the best unscheduled cheaper/free replacement matching constraints."""
    # Priority 1: Explicit cheaperAlternativeId on the stop
    if stop.cheaperAlternativeId:
        preferred = venues_by_id.get(stop.cheaperAlternativeId)
        if preferred and _is_valid_replacement(
            preferred, stop, weekday, scheduled_ids, constraints
        ):
            return preferred

    # Priority 2: Cheaper sightseeing venue in the same district
    same_district = [
        v
        for v in all_venues
        if v.district == stop.district
        and v.category in SIGHTSEEING_CATEGORIES
        and _is_valid_replacement(v, stop, weekday, scheduled_ids, constraints)
    ]
    if same_district:
        return min(same_district, key=lambda v: v.entryFeePerPerson)

    # Priority 3: Any cheaper attraction/cultural/sunset venue across the city
    any_sightseeing = [
        v
        for v in all_venues
        if v.category in SIGHTSEEING_CATEGORIES
        and _is_valid_replacement(v, stop, weekday, scheduled_ids, constraints)
    ]
    if any_sightseeing:
        return min(any_sightseeing, key=lambda v: v.entryFeePerPerson)

    return None


def _build_replacement_stop(
    template_stop: ScheduledStop,
    replacement: VenueCandidate,
    constraints: UserConstraints,
) -> ScheduledStop:
    """Create a ScheduledStop from a replacement venue while keeping slot timing/order."""
    new_stop = ScheduledStop(
        id=replacement.id,
        name=replacement.name,
        district=replacement.district,
        category=replacement.category,
        lat=replacement.lat,
        lng=replacement.lng,
        openingTime=replacement.openingTime,
        closingTime=replacement.closingTime,
        closedDays=list(replacement.closedDays),
        avgDurationMins=replacement.avgDurationMins,
        entryFeePerPerson=replacement.entryFeePerPerson,
        wheelchairAccessible=replacement.wheelchairAccessible,
        dietaryTags=list(replacement.dietaryTags),
        description=replacement.description,
        cheaperAlternativeId=replacement.cheaperAlternativeId,
        order=template_stop.order,
        distanceFromPrevKm=template_stop.distanceFromPrevKm,
        transitMinsFromPrev=template_stop.transitMinsFromPrev,
        isMustVisit=False,
        arrivalTime=template_stop.arrivalTime,
        departureTime=template_stop.departureTime,
        estimatedCost=0,
        statusNote='Swapped to fit budget',
    )
    new_stop.estimatedCost = estimate_stop_cost(new_stop, constraints)
    return new_stop


def optimize_itinerary_budget(
    audited_days: list[AuditedDay],
    all_venues: list[VenueCandidate],
    constraints: UserConstraints,
) -> BudgetOptimizationResult:
    """Replace expensive optional stops with free/cheaper ones to fit budgetCap."""
    days: list[AuditedDay] = [day.model_copy(deep=True) for day in audited_days]

    for day in days:
        for stop in day.stops:
            stop.estimatedCost = estimate_stop_cost(stop, constraints)

    breakdown = calculate_trip_cost_breakdown(days, constraints)
    swaps_applied: list[BudgetSwapLog] = []
    venues_by_id = {v.id: v for v in all_venues}
    scheduled_ids = {stop.id for day in days for stop in day.stops}

    while breakdown.totalCost > constraints.budgetCap:
        removable: list[tuple[int, int, AuditedDay, ScheduledStop]] = []
        for day_idx, day in enumerate(days):
            for stop_idx, stop in enumerate(day.stops):
                if (
                    not stop.isMustVisit
                    and stop.category not in ('food', 'hotel')
                    and stop.entryFeePerPerson > 0
                ):
                    removable.append((day_idx, stop_idx, day, stop))

        if not removable:
            break

        _, stop_idx, target_day, target_stop = max(
            removable,
            key=lambda item: (item[3].estimatedCost, item[3].entryFeePerPerson),
        )
        old_cost = target_stop.estimatedCost

        alternative = _find_cheaper_alternative(
            target_stop,
            target_day.weekday,
            all_venues,
            venues_by_id,
            scheduled_ids,
            constraints,
        )

        if alternative is not None:
            new_stop = _build_replacement_stop(target_stop, alternative, constraints)
            target_day.stops[stop_idx] = new_stop
            scheduled_ids.discard(target_stop.id)
            scheduled_ids.add(alternative.id)

            swaps_applied.append(
                BudgetSwapLog(
                    dayNumber=target_day.dayNumber,
                    removedVenue=target_stop.name,
                    removedCost=old_cost,
                    addedVenue=new_stop.name,
                    addedCost=new_stop.estimatedCost,
                    savings=old_cost - new_stop.estimatedCost,
                )
            )
        else:
            target_day.stops.pop(stop_idx)
            scheduled_ids.discard(target_stop.id)

            swaps_applied.append(
                BudgetSwapLog(
                    dayNumber=target_day.dayNumber,
                    removedVenue=target_stop.name,
                    removedCost=old_cost,
                    addedVenue='Removed (No cheaper alternative)',
                    addedCost=0,
                    savings=old_cost,
                )
            )

        breakdown = calculate_trip_cost_breakdown(days, constraints)

    return BudgetOptimizationResult(
        days=days,
        breakdown=breakdown,
        withinBudget=(breakdown.totalCost <= constraints.budgetCap),
        remainingBudget=(constraints.budgetCap - breakdown.totalCost),
        swapsApplied=swaps_applied,
    )
