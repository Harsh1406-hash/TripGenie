from __future__ import annotations

from typing import List, Literal, Optional
from pydantic import BaseModel, Field

Weekday = Literal['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
PaceLevel = Literal['relaxed', 'balanced', 'packed']
DietaryPreference = Literal['any', 'veg', 'vegan', 'halal', 'jain']
GroupMode = Literal['Solo', 'Couple', 'Family', 'Friends']
TripModality = Literal['casual', 'workation']


class UserProfileInput(BaseModel):
    destination: str
    dates: str
    durationDays: int
    budget: int
    groupType: GroupMode = 'Family'
    modality: TripModality = 'casual'
    pace: PaceLevel = 'balanced'
    dietaryPreference: DietaryPreference = 'any'
    workStartTime: str = '10:00 AM'
    workEndTime: str = '03:30 PM'
    stepFreeFilter: bool = False
    curfewEnabled: bool = True
    curfewTime: str = '20:00'
    mustVisitPlaces: List[str] = Field(default_factory=list)


class UserConstraints(BaseModel):
    destination: str
    startDate: str
    durationDays: int
    budgetCap: int
    groupSize: int
    pace: PaceLevel
    maxStopsPerDay: int
    dietaryPreference: DietaryPreference
    stepFreeOnly: bool
    curfewEnabled: bool
    curfewTime: str
    dayStartTime: str
    mustVisitIds: List[str] = Field(default_factory=list)


class VenueCandidate(BaseModel):
    id: str
    name: str
    district: str
    category: Literal['attraction', 'cultural', 'food', 'sunset', 'hotel']
    lat: float
    lng: float
    openingTime: str
    closingTime: str
    closedDays: List[Weekday] = Field(default_factory=list)
    avgDurationMins: int
    entryFeePerPerson: int
    wheelchairAccessible: bool
    dietaryTags: List[DietaryPreference] = Field(default_factory=lambda: ['any'])
    description: str
    cheaperAlternativeId: Optional[str] = None


class ClusteredStop(VenueCandidate):
    order: int
    distanceFromPrevKm: float
    transitMinsFromPrev: int
    isMustVisit: bool = False


class ClusteredDay(BaseModel):
    dayNumber: int
    weekday: Weekday
    centroidLat: float
    centroidLng: float
    stops: List[ClusteredStop]


class ScheduledStop(ClusteredStop):
    arrivalTime: str
    departureTime: str
    estimatedCost: int
    statusNote: Optional[str] = None


class DroppedStopLog(BaseModel):
    venueId: str
    venueName: str
    reason: str
    dayNumber: int


class AuditedDay(BaseModel):
    dayNumber: int
    weekday: Weekday
    stops: List[ScheduledStop]
    warnings: List[str] = Field(default_factory=list)


class ConstraintAuditResult(BaseModel):
    days: List[AuditedDay]
    droppedStops: List[DroppedStopLog] = Field(default_factory=list)
    allOpenVerified: bool = True


class CostBreakdown(BaseModel):
    entryFees: int
    transitCost: int
    mealsCost: int
    lodgingEstimate: int
    totalCost: int


class BudgetSwapLog(BaseModel):
    dayNumber: int
    removedVenue: str
    removedCost: int
    addedVenue: str
    addedCost: int
    savings: int


class BudgetOptimizationResult(BaseModel):
    days: List[AuditedDay]
    breakdown: CostBreakdown
    withinBudget: bool
    remainingBudget: int
    swapsApplied: List[BudgetSwapLog] = Field(default_factory=list)
