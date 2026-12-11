from __future__ import annotations

from datetime import datetime

from backend.shared.schemas import (
    GroupMode,
    PaceLevel,
    UserConstraints,
    UserProfileInput,
    VenueCandidate,
)


def validate_user_profile(raw: UserProfileInput) -> tuple[bool, list[str]]:
    errors: list[str] = []

    if not raw.destination.strip():
        errors.append('destination must be non-empty')
    if not 1 <= raw.durationDays <= 14:
        errors.append('durationDays must be between 1 and 14')
    if raw.budget < 1000:
        errors.append('budget must be at least 1000')
    if not raw.dates.strip():
        errors.append('dates must be non-empty')

    return len(errors) == 0, errors


def get_group_size(group_type: GroupMode) -> int:
    return {
        'Solo': 1,
        'Couple': 2,
        'Family': 4,
        'Friends': 5,
    }[group_type]


def get_max_stops_by_pace(pace: PaceLevel) -> int:
    return {
        'relaxed': 3,
        'balanced': 4,
        'packed': 6,
    }[pace]


def normalize_time_24h(time_str: str, fallback: str = '20:00') -> str:
    value = time_str.strip()
    for time_format in ('%I:%M %p', '%H:%M'):
        try:
            return datetime.strptime(value, time_format).strftime('%H:%M')
        except ValueError:
            continue
    return fallback


def build_user_constraints(
    raw: UserProfileInput,
    catalog: list[VenueCandidate],
) -> UserConstraints:
    is_valid, errors = validate_user_profile(raw)
    if not is_valid:
        raise ValueError('; '.join(errors))

    catalog_by_name_or_id = {
        value.casefold(): venue.id
        for venue in catalog
        for value in (venue.name, venue.id)
    }
    must_visit_ids = [
        catalog_by_name_or_id[place.strip().casefold()]
        for place in raw.mustVisitPlaces
        if place.strip().casefold() in catalog_by_name_or_id
    ]

    return UserConstraints(
        destination=raw.destination,
        startDate=raw.dates,
        durationDays=raw.durationDays,
        budgetCap=raw.budget,
        groupSize=get_group_size(raw.groupType),
        pace=raw.pace,
        maxStopsPerDay=get_max_stops_by_pace(raw.pace),
        dietaryPreference=raw.dietaryPreference,
        stepFreeOnly=raw.stepFreeFilter,
        curfewEnabled=raw.curfewEnabled,
        curfewTime=normalize_time_24h(raw.curfewTime, '20:00'),
        dayStartTime=(
            normalize_time_24h(raw.workEndTime, '15:30')
            if raw.modality == 'workation'
            else '09:30'
        ),
        mustVisitIds=must_visit_ids,
    )
