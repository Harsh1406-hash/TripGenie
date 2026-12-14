import React, { createContext, useContext, useState } from 'react';
import { API_BASE_URL, DEFAULT_TRIP_PARAMS } from '../constants/tripDefaults';
import type {
  DayPlan,
  PlanReport,
  ScreenType,
  Traveler,
  TripParams,
} from '../types/trip';

interface ApiStop {
  id: string;
  order: number;
  arrivalTime: string;
  departureTime: string;
  name: string;
  category: DayPlan['stops'][number]['type'];
  avgDurationMins: number;
  wheelchairAccessible: boolean;
  estimatedCost: number;
  openingHours?: string;
  closingTime?: string;
  description?: string;
  transitMinsFromPrev: number;
  distanceFromPrevKm: number;
  isMustVisit?: boolean;
  statusNote?: string;
}

interface ApiDay {
  dayNumber: number;
  weekday: string;
  district?: string;
  warnings?: string[];
  stops: ApiStop[];
}

interface TripContextValue {
  currentScreen: ScreenType;
  setCurrentScreen: (screen: ScreenType) => void;
  tripParams: TripParams;
  updateTripParams: (patch: Partial<TripParams>) => void;
  addMustVisitPlace: (place: string) => void;
  removeMustVisitPlace: (place: string) => void;
  travelers: Traveler[];
  addTraveler: (traveler: Omit<Traveler, 'id'>) => void;
  removeTraveler: (id: string) => void;
  dayPlans: DayPlan[];
  currentDay: number;
  setCurrentDay: (day: number) => void;
  toggleStopApproval: (dayNumber: number, stopId: string) => void;
  planReport: PlanReport | null;
  isGeneratingPlan: boolean;
  generateLivePlan: () => Promise<void>;
  toast: { message: string; type: 'success' | 'info' | 'error' } | null;
  showToast: (message: string, type?: 'success' | 'info' | 'error') => void;
}

const TripContext = createContext<TripContextValue | undefined>(undefined);

export const TripProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('landing');
  const [tripParams, setTripParams] = useState<TripParams>(DEFAULT_TRIP_PARAMS);
  const [travelers, setTravelers] = useState<Traveler[]>([]);
  const [dayPlans, setDayPlans] = useState<DayPlan[]>([]);
  const [currentDay, setCurrentDay] = useState(1);
  const [planReport, setPlanReport] = useState<PlanReport | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [toast, setToast] = useState<TripContextValue['toast']>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const updateTripParams = (patch: Partial<TripParams>) =>
    setTripParams((prev) => ({ ...prev, ...patch }));

  const addMustVisitPlace = (place: string) => {
    const clean = place.trim();
    if (!clean) return;
    setTripParams((prev) =>
      prev.mustVisitPlaces.some((p) => p.toLowerCase() === clean.toLowerCase())
        ? prev
        : { ...prev, mustVisitPlaces: [...prev.mustVisitPlaces, clean] }
    );
  };

  const removeMustVisitPlace = (place: string) =>
    setTripParams((prev) => ({
      ...prev,
      mustVisitPlaces: prev.mustVisitPlaces.filter((p) => p !== place),
    }));

  const addTraveler = (traveler: Omit<Traveler, 'id'>) => {
    setTravelers((prev) => [...prev, { ...traveler, id: `t-${Date.now()}` }]);
    showToast(`${traveler.name} added to trip`, 'success');
  };

  const removeTraveler = (id: string) =>
    setTravelers((prev) => prev.filter((t) => t.id !== id));

  const toggleStopApproval = (dayNumber: number, stopId: string) =>
    setDayPlans((prev) =>
      prev.map((day) =>
        day.dayNumber === dayNumber
          ? {
              ...day,
              stops: day.stops.map((s) =>
                s.id === stopId ? { ...s, approved: !s.approved } : s
              ),
            }
          : day
      )
    );

  const generateLivePlan = async () => {
    if (!tripParams.destination.trim()) {
      showToast('Please select a state and city first.', 'error');
      return;
    }
    const groupType =
      travelers.length <= 1
        ? 'Solo'
        : travelers.length === 2
          ? 'Couple'
          : travelers.length <= 4
            ? 'Family'
            : 'Friends';

    setIsGeneratingPlan(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...tripParams, groupType }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        const detail = Array.isArray(err?.detail)
          ? err.detail[0]?.msg
          : err?.detail;
        throw new Error(detail || `Backend returned ${res.status}`);
      }

      const data = await res.json();
      const mappedDays: DayPlan[] = (data.budgeted.days as ApiDay[]).map((day) => ({
        dayNumber: day.dayNumber,
        weekday: day.weekday,
        theme: day.district
          ? `${day.district} Cluster`
          : `Day ${day.dayNumber} Route`,
        warnings: day.warnings ?? [],
        stops: day.stops.map((s) => ({
          id: s.id,
          order: s.order,
          time: `${s.arrivalTime} – ${s.departureTime}`,
          title: s.name,
          type: s.category,
          duration: `${s.avgDurationMins} mins`,
          wheelchairAccessible: Boolean(s.wheelchairAccessible),
          cost: s.estimatedCost === 0 ? 'Free' : `₹${s.estimatedCost}`,
          operatingHours:
            s.openingHours && s.closingTime
              ? `${s.openingHours} – ${s.closingTime}`
              : undefined,
          description: s.description || '',
          transitDetail:
            s.transitMinsFromPrev > 0
              ? `Transit from previous stop: ${s.transitMinsFromPrev} mins (${s.distanceFromPrevKm} km)`
              : undefined,
          approved: true,
          isMustVisit: Boolean(s.isMustVisit),
          statusNote: s.statusNote,
        })),
      }));

      setDayPlans(mappedDays);
      setPlanReport({
        destination: data.destination,
        catalogSource: data.catalogSource,
        budgetCap: data.constraints?.budgetCap ?? tripParams.budget,
        breakdown: data.budgeted.breakdown,
        withinBudget: data.budgeted.withinBudget,
        remainingBudget: data.budgeted.remainingBudget,
        swapsApplied: data.budgeted.swapsApplied ?? [],
        droppedStops: data.audited?.droppedStops ?? [],
      });
      setCurrentDay(1);
      setCurrentScreen('studio');
      showToast(`Itinerary ready for ${data.destination}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to backend';
      showToast(msg, 'error');
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  return (
    <TripContext.Provider
      value={{
        currentScreen,
        setCurrentScreen,
        tripParams,
        updateTripParams,
        addMustVisitPlace,
        removeMustVisitPlace,
        travelers,
        addTraveler,
        removeTraveler,
        dayPlans,
        currentDay,
        setCurrentDay,
        toggleStopApproval,
        planReport,
        isGeneratingPlan,
        generateLivePlan,
        toast,
        showToast,
      }}
    >
      {children}
    </TripContext.Provider>
  );
};

export const useTrip = () => {
  const ctx = useContext(TripContext);
  if (!ctx) throw new Error('useTrip must be used within TripProvider');
  return ctx;
};
