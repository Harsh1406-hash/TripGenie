export type ScreenType = 'landing' | 'intake' | 'studio' | 'live' | 'dossier';

export type TripModality = 'casual' | 'workation';
export type PaceLevel = 'relaxed' | 'balanced' | 'packed';
export type DietaryPreference = 'any' | 'veg' | 'vegan' | 'halal' | 'jain';

export interface Traveler {
  id: string;
  name: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other';
  emergencyContact?: string;
  medicalNote?: string;
}

export interface VenueStop {
  id: string;
  order: number;
  time: string;
  title: string;
  type: 'hotel' | 'transit' | 'attraction' | 'food' | 'sunset' | 'cultural';
  duration: string;
  wheelchairAccessible: boolean;
  cost: string;
  operatingHours?: string;
  description: string;
  transitDetail?: string;
  approved?: boolean;
  isMustVisit?: boolean;
  statusNote?: string;
}

export interface DayPlan {
  dayNumber: number;
  weekday: string;
  theme: string;
  warnings: string[];
  stops: VenueStop[];
}

export interface CostBreakdown {
  entryFees: number;
  transitCost: number;
  mealsCost: number;
  lodgingEstimate: number;
  totalCost: number;
}

export interface BudgetSwapLog {
  dayNumber: number;
  removedVenue: string;
  removedCost: number;
  addedVenue: string;
  addedCost: number;
  savings: number;
}

export interface DroppedStopLog {
  venueId: string;
  venueName: string;
  reason: string;
  dayNumber: number;
}

export interface PlanReport {
  destination: string;
  catalogSource: string;
  budgetCap: number;
  breakdown: CostBreakdown;
  withinBudget: boolean;
  remainingBudget: number;
  swapsApplied: BudgetSwapLog[];
  droppedStops: DroppedStopLog[];
}

export interface TripParams {
  destination: string;
  dates: string;
  durationDays: number;
  budget: number;
  modality: TripModality;
  pace: PaceLevel;
  dietaryPreference: DietaryPreference;
  workStartTime: string;
  workEndTime: string;
  stepFreeFilter: boolean;
  curfewEnabled: boolean;
  curfewTime: string;
  mustVisitPlaces: string[];
}
