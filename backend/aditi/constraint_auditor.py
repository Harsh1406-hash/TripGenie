from __future__ import annotations

from datetime import datetime

from backend.shared.schemas import (
    AuditedDay,
    ClusteredDay,
    ConstraintAuditResult,
    DroppedStopLog,
    ScheduledStop,
    UserConstraints,
    VenueCandidate,
    Weekday,
)

LUNCH_WINDOW_START = 12 * 60 + 30  # 12:30
LUNCH_WINDOW_END = 14 * 60 + 30    # 14:30
LUNCH_DURATION_MINS = 60


def parse_time_to_minutes(time_str: str) -> int:
    """Parse '09:30' or '09:30 AM' into minutes since midnight."""
    value = time_str.strip()
    for fmt in ('%H:%M', '%I:%M %p'):
        try:
            t = datetime.strptime(value, fmt)
            return t.hour * 60 + t.minute
        except ValueError:
            continue
    raise ValueError(f'Unrecognised time format: {time_str!r}')


def minutes_to_time_str(total_mins: int) -> str:
    """Format minutes since midnight as 24-hour 'HH:MM'."""
    return f'{total_mins // 60:02d}:{total_mins % 60:02d}'


def is_venue_open_on_day(venue: VenueCandidate, weekday: Weekday) -> bool:
    return weekday not in venue.closedDays


def _pick_lunch_venue(
    food_pool: list[VenueCandidate],
    weekday: Weekday,
    constraints: UserConstraints,
    arrival: int,
) -> tuple[VenueCandidate | None, bool]:
    """Return (venue, used_fallback). Prefers diet match, falls back to 'any'."""
    def usable(v: VenueCandidate) -> bool:
        return (
            is_venue_open_on_day(v, weekday)
            and parse_time_to_minutes(v.openingTime) <= arrival
            and arrival + LUNCH_DURATION_MINS <= parse_time_to_minutes(v.closingTime)
        )

    open_food = sorted((v for v in food_pool if usable(v)), key=lambda v: (v.entryFeePerPerson, v.id))
    diet = constraints.dietaryPreference
    for v in open_food:
        if diet in v.dietaryTags:
            return v, False
    for v in open_food:
        if 'any' in v.dietaryTags:
            return v, True
    return None, True


def fit_day_schedule_with_meals(
    day: ClusteredDay,
    constraints: UserConstraints,
    food_pool: list[VenueCandidate],
) -> tuple[AuditedDay, list[DroppedStopLog]]:
    scheduled: list[ScheduledStop] = []
    dropped: list[DroppedStopLog] = []
    warnings: list[str] = []

    clock = parse_time_to_minutes(constraints.dayStartTime)
    curfew_mins = parse_time_to_minutes(constraints.curfewTime)
    lunch_done = False

    def drop(stop: VenueCandidate, reason: str) -> None:
        dropped.append(DroppedStopLog(
            venueId=stop.id, venueName=stop.name, reason=reason, dayNumber=day.dayNumber))

    def try_insert_lunch() -> None:
        nonlocal clock, lunch_done
        if lunch_done or not (LUNCH_WINDOW_START <= clock <= LUNCH_WINDOW_END):
            return
        lunch_done = True
        venue, fallback = _pick_lunch_venue(food_pool, day.weekday, constraints, clock)
        if venue is None:
            warnings.append('No open food venue found for lunch break')
            return
        if fallback:
            warnings.append(
                f'No {constraints.dietaryPreference} lunch option open; used general option "{venue.name}"')
        data = venue.model_dump()
        data.update(
            order=len(scheduled) + 1, distanceFromPrevKm=0.0, transitMinsFromPrev=0,
            isMustVisit=False, arrivalTime=minutes_to_time_str(clock),
            departureTime=minutes_to_time_str(clock + LUNCH_DURATION_MINS),
            estimatedCost=venue.entryFeePerPerson * constraints.groupSize,
            statusNote='Lunch Break',
        )
        scheduled.append(ScheduledStop(**data))
        clock += LUNCH_DURATION_MINS

    for stop in day.stops:
        try_insert_lunch()

        if not is_venue_open_on_day(stop, day.weekday):
            drop(stop, f'Closed on {day.weekday}')
            continue
        if constraints.stepFreeOnly and not stop.wheelchairAccessible:
            drop(stop, 'Not step-free accessible')
            continue

        arrival = clock + stop.transitMinsFromPrev
        open_mins = parse_time_to_minutes(stop.openingTime)
        close_mins = parse_time_to_minutes(stop.closingTime)
        note = stop.model_dump().get('statusNote')
        if arrival < open_mins:
            arrival = open_mins
            note = 'Waited for opening hours'

        departure = arrival + stop.avgDurationMins
        if departure > close_mins:
            drop(stop, 'After closing hours')
            continue
        if constraints.curfewEnabled and departure > curfew_mins:
            drop(stop, 'Exceeds curfew limit')
            continue

        data = stop.model_dump()
        data.update(
            order=len(scheduled) + 1,
            arrivalTime=minutes_to_time_str(arrival),
            departureTime=minutes_to_time_str(departure),
            estimatedCost=stop.entryFeePerPerson * constraints.groupSize,
            statusNote=note,
        )
        scheduled.append(ScheduledStop(**data))
        clock = departure

    try_insert_lunch()  # day finished inside the lunch window

    audited = AuditedDay(
        dayNumber=day.dayNumber, weekday=day.weekday, stops=scheduled, warnings=warnings)
    return audited, dropped


def audit_schedule_constraints(
    clustered_days: list[ClusteredDay],
    constraints: UserConstraints,
    all_venues: list[VenueCandidate],
) -> ConstraintAuditResult:
    food_pool = [v for v in all_venues if v.category == 'food']
    audited_days: list[AuditedDay] = []
    all_dropped: list[DroppedStopLog] = []
    for day in clustered_days:
        audited, dropped = fit_day_schedule_with_meals(day, constraints, food_pool)
        audited_days.append(audited)
        all_dropped.extend(dropped)
    return ConstraintAuditResult(days=audited_days, droppedStops=all_dropped, allOpenVerified=True)
