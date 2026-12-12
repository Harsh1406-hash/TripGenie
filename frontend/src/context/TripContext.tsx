import React, { createContext, useContext, useState, ReactNode } from 'react';
import {
  ScreenType,
  TripParams,
  Traveler,
  OcrChip,
  DayPlan,
  VenueStop,
  ChatMessage,
  Proposal,
  UserSession,
  GroupMode,
  TripModality,
  PlanReport,
  CostBreakdown,
  BudgetSwapLog,
  DroppedStopLog,
} from '../types/trip';
import {
  initialTripParams,
  initialTravelers,
  initialOcrChips,
  dayPlans as initialDayPlans,
  initialChatMessages,
  initialProposal,
  initialUserSession,
} from '../data/mockData';

const API_BASE_URL = 'http://127.0.0.1:8000';

interface BackendScheduledStop {
  id: string;
  name: string;
  district: string;
  category: 'attraction' | 'cultural' | 'food' | 'sunset' | 'hotel';
  lat: number;
  lng: number;
  openingTime: string;
  closingTime: string;
  avgDurationMins: number;
  entryFeePerPerson: number;
  wheelchairAccessible: boolean;
  description: string;
  order: number;
  distanceFromPrevKm: number;
  transitMinsFromPrev: number;
  isMustVisit: boolean;
  arrivalTime: string;
  departureTime: string;
  estimatedCost: number;
  statusNote?: string | null;
}

interface BackendAuditedDay {
  dayNumber: number;
  weekday: string;
  stops: BackendScheduledStop[];
  warnings?: string[];
}

interface BackendPlanResponse {
  destination: string;
  catalogSource: string;
  constraints: {
    budgetCap: number;
  };
  audited: {
    days: BackendAuditedDay[];
    droppedStops: DroppedStopLog[];
    allOpenVerified: boolean;
  };
  budgeted: {
    days: BackendAuditedDay[];
    breakdown: CostBreakdown;
    withinBudget: boolean;
    remainingBudget: number;
    swapsApplied: BudgetSwapLog[];
  };
}

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'info' | 'warning';
}

interface TripContextType {
  // Navigation & Screens
  currentScreen: ScreenType;
  setCurrentScreen: (screen: ScreenType) => void;

  // Session
  userSession: UserSession;
  loginWithGoogle: () => void;
  loginWithEmail: (email: string) => void;
  logout: () => void;

  // Trip Parameters & Must-Visit Places
  tripParams: TripParams;
  updateTripParams: (params: Partial<TripParams>) => void;
  setModality: (modality: TripModality) => void;
  addMustVisitPlace: (place: string) => void;
  removeMustVisitPlace: (place: string) => void;

  // Live Backend Planning
  planReport: PlanReport | null;
  isGeneratingPlan: boolean;
  generateLivePlan: (overrideParams?: Partial<TripParams>) => Promise<void>;

  // Travelers (manual entry)
  travelers: Traveler[];
  addTraveler: (traveler: Omit<Traveler, 'id' | 'avatar'>) => void;
  removeTraveler: (travelerId: string) => void;
  toggleTravelerTag: (travelerId: string, tag: string) => void;

  // OCR
  ocrChips: OcrChip[];
  simulateAddOcrChip: () => void;
  removeOcrChip: (id: string) => void;

  // Studio Timeline & Approval
  currentDay: number;
  setCurrentDay: (day: number) => void;
  dayPlans: DayPlan[];
  selectedStopId: string | null;
  setSelectedStopId: (id: string | null) => void;
  toggleStopApproval: (dayNumber: number, stopId: string) => void;

  // Chat & Collab
  chatMessages: ChatMessage[];
  addChatMessage: (text: string) => void;
  proposal: Proposal;
  voteProposal: (vote: 'approve' | 'reject') => void;

  // Modals & Drawers
  isSavedTripsOpen: boolean;
  setIsSavedTripsOpen: (open: boolean) => void;
  isShareModalOpen: boolean;
  setIsShareModalOpen: (open: boolean) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;

  // Sharing
  shareViaEmail: (email: string) => void;

  // Toast
  toast: ToastState | null;
  showToast: (message: string, type?: 'success' | 'info' | 'warning') => void;
}

const TripContext = createContext<TripContextType | undefined>(undefined);

export const TripProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('landing');
  const [userSession, setUserSession] = useState<UserSession>(initialUserSession);
  const [tripParams, setTripParams] = useState<TripParams>(initialTripParams);
  const [travelers, setTravelers] = useState<Traveler[]>(initialTravelers);
  const [ocrChips, setOcrChips] = useState<OcrChip[]>(initialOcrChips);
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [dayPlans, setDayPlans] = useState<DayPlan[]>(initialDayPlans);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(initialChatMessages);
  const [proposal, setProposal] = useState<Proposal>(initialProposal);

  const [planReport, setPlanReport] = useState<PlanReport | null>(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState<boolean>(false);

  // Modals
  const [isSavedTripsOpen, setIsSavedTripsOpen] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  // Toast notification
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'warning' = 'success') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3800);
  };

  const updateTripParams = (params: Partial<TripParams>) => {
    setTripParams((prev) => ({ ...prev, ...params }));
  };

  const addMustVisitPlace = (place: string) => {
    if (!place.trim()) return;
    if (tripParams.mustVisitPlaces.includes(place.trim())) {
      showToast('Place is already in your must-visit list!', 'info');
      return;
    }
    const updated = [...tripParams.mustVisitPlaces, place.trim()];
    setTripParams((prev) => ({ ...prev, mustVisitPlaces: updated }));
    showToast(`Added "${place.trim()}" to your must-visit schedule!`, 'success');
  };

  const removeMustVisitPlace = (place: string) => {
    const updated = tripParams.mustVisitPlaces.filter((p) => p !== place);
    setTripParams((prev) => ({ ...prev, mustVisitPlaces: updated }));
    showToast(`Removed "${place}" from must-visit list`, 'info');
  };

  const generateLivePlan = async (overrideParams?: Partial<TripParams>): Promise<void> => {
    const activeParams: TripParams = { ...tripParams, ...overrideParams };
    if (overrideParams) {
      setTripParams(activeParams);
    }

    if (!activeParams.destination.trim()) {
      showToast('Please enter a destination city first.', 'warning');
      return;
    }

    const derivedGroupType: GroupMode =
      travelers.length <= 1
        ? 'Solo'
        : travelers.length === 2
        ? 'Couple'
        : travelers.length <= 4
        ? 'Family'
        : 'Friends';

    setIsGeneratingPlan(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/plan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          destination: activeParams.destination.trim(),
          dates: activeParams.dates.trim() || '2026-11-12',
          durationDays: activeParams.durationDays,
          budget: activeParams.budget,
          groupType: derivedGroupType,
          modality: activeParams.modality,
          pace: activeParams.pace,
          dietaryPreference: activeParams.dietaryPreference,
          workStartTime: activeParams.workStartTime,
          workEndTime: activeParams.workEndTime,
          stepFreeFilter: activeParams.stepFreeFilter,
          curfewEnabled: activeParams.curfewEnabled,
          curfewTime: activeParams.curfewTime,
          mustVisitPlaces: activeParams.mustVisitPlaces,
        }),
      });

      if (!response.ok) {
        let errMessage = `Planner request failed (${response.status})`;
        try {
          const errBody = await response.json();
          if (typeof errBody?.detail === 'string') {
            errMessage = errBody.detail;
          } else if (Array.isArray(errBody?.detail) && errBody.detail[0]?.msg) {
            errMessage = errBody.detail[0].msg;
          }
        } catch {
          // ignore JSON parse failure on error body
        }
        showToast(errMessage, 'warning');
        return;
      }

      const data: BackendPlanResponse = await response.json();

      const mappedDays: DayPlan[] = data.budgeted.days.map((day) => {
        const stops: VenueStop[] = day.stops.map((stop) => ({
          id: stop.id,
          order: stop.order,
          time: `${stop.arrivalTime} – ${stop.departureTime}`,
          title: stop.name,
          type: stop.category,
          duration: `${stop.avgDurationMins} mins`,
          safetyScore: stop.wheelchairAccessible ? 9.5 : 8.7,
          wheelchairAccessible: stop.wheelchairAccessible,
          cost:
            stop.estimatedCost === 0
              ? 'Free'
              : `₹${stop.estimatedCost.toLocaleString('en-IN')}`,
          operatingHours: `${stop.openingTime} – ${stop.closingTime}`,
          alert: stop.statusNote || undefined,
          description: stop.description,
          visited: false,
          transitDetail:
            stop.transitMinsFromPrev > 0
              ? `${stop.transitMinsFromPrev} mins (${stop.distanceFromPrevKm} km)`
              : undefined,
          approved: true,
          isMustVisit: stop.isMustVisit,
          lat: stop.lat,
          lng: stop.lng,
          distanceFromPrevKm: stop.distanceFromPrevKm,
          transitMinsFromPrev: stop.transitMinsFromPrev,
          statusNote: stop.statusNote || undefined,
        }));

        const warnings = day.warnings ?? [];
        return {
          dayNumber: day.dayNumber,
          date: day.weekday,
          weekday: day.weekday,
          title: `${data.destination} — Day ${day.dayNumber}`,
          theme: `${day.weekday} • ${stops.length} Verified Stops`,
          advisory: warnings[0],
          warnings,
          stops,
        };
      });

      setDayPlans(mappedDays);
      setCurrentDay(mappedDays[0]?.dayNumber ?? 1);
      setSelectedStopId(mappedDays[0]?.stops[0]?.id ?? null);

      setPlanReport({
        destination: data.destination,
        catalogSource: data.catalogSource,
        budgetCap: data.constraints.budgetCap,
        breakdown: data.budgeted.breakdown,
        withinBudget: data.budgeted.withinBudget,
        remainingBudget: data.budgeted.remainingBudget,
        swapsApplied: data.budgeted.swapsApplied,
        droppedStops: data.audited.droppedStops,
      });

      setCurrentScreen('studio');
      const sourceLabel =
        data.catalogSource === 'database'
          ? 'Supabase DB'
          : data.catalogSource === 'osm'
          ? 'Live OSM'
          : 'Curated Fallback';
      showToast(
        `Built ${mappedDays.length}-day itinerary for ${data.destination} (${sourceLabel})`,
        'success'
      );
    } catch {
      showToast(
        'Unable to reach TripGenie backend at http://127.0.0.1:8000. Start FastAPI and retry.',
        'warning'
      );
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const toggleStopApproval = (dayNumber: number, stopId: string) => {
    setDayPlans((prev) =>
      prev.map((day) => {
        if (day.dayNumber === dayNumber) {
          return {
            ...day,
            stops: day.stops.map((stop) => {
              if (stop.id === stopId) {
                const newStatus = stop.approved !== false ? false : true;
                showToast(
                  newStatus
                    ? `Approved: "${stop.title}" is in your route`
                    : `Removed: "${stop.title}" removed from schedule`,
                  newStatus ? 'success' : 'info'
                );
                return { ...stop, approved: newStatus };
              }
              return stop;
            }),
          };
        }
        return day;
      })
    );
  };

  const addTraveler = (input: Omit<Traveler, 'id' | 'avatar'>) => {
    const newTraveler: Traveler = {
      ...input,
      id: `t-${Date.now()}`,
      avatar: '',
    };
    setTravelers((prev) => [...prev, newTraveler]);
    showToast(`Added traveler "${input.name}"`, 'success');
  };

  const removeTraveler = (travelerId: string) => {
    setTravelers((prev) => prev.filter((t) => t.id !== travelerId));
    showToast('Traveler removed', 'info');
  };

  const setModality = (modality: TripModality) => {
    setTripParams((prev) => ({ ...prev, modality }));
    showToast(
      modality === 'workation'
        ? 'Workation mode: 10 AM – 3:30 PM reserved for work'
        : 'Relaxed Vacation mode: Full day open for exploring',
      'info'
    );
  };

  const toggleTravelerTag = (travelerId: string, tag: string) => {
    setTravelers((prev) =>
      prev.map((t) => {
        if (t.id === travelerId) {
          const hasTag = t.tags.includes(tag);
          const newTags = hasTag ? t.tags.filter((x) => x !== tag) : [...t.tags, tag];
          return { ...t, tags: newTags };
        }
        return t;
      })
    );
    showToast('Updated traveler preference', 'info');
  };

  const simulateAddOcrChip = () => {
    const cityLabel = tripParams.destination.trim() || 'Destination';
    const newChip: OcrChip = {
      id: `ocr-${Date.now()}`,
      category: 'ticket',
      icon: '🎫',
      title: `${cityLabel} Arrival & Hotel Pass`,
      subtitle: 'Step-free ground floor check-in verified',
      rawText: `Booking #TG-${Date.now().toString().slice(-4)} • Verified`,
      timestamp: tripParams.dates || 'Trip Start',
      verified: true,
    };
    setOcrChips((prev) => [...prev, newChip]);
    showToast('Scanned booking voucher added!', 'success');
  };

  const removeOcrChip = (id: string) => {
    setOcrChips((prev) => prev.filter((c) => c.id !== id));
    showToast('Ticket removed', 'info');
  };

  const addChatMessage = (text: string) => {
    if (!text.trim()) return;
    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: userSession.name,
      avatar: userSession.avatar,
      time: 'Just now',
      text,
      isCurrentUser: true,
    };
    setChatMessages((prev) => [...prev, newMsg]);

    setTimeout(() => {
      const aiReply: ChatMessage = {
        id: `msg-ai-${Date.now()}`,
        sender: 'TripGenie AI',
        avatar: '🤖',
        time: 'Just now',
        text: `Noted! Checked timing and budget constraints for "${text}".`,
      };
      setChatMessages((prev) => [...prev, aiReply]);
      showToast('TripGenie AI replied to group chat', 'info');
    }, 900);
  };

  const voteProposal = (vote: 'approve' | 'reject') => {
    setProposal((prev) => {
      if (prev.userVoted === vote) return prev;
      const isApproved = vote === 'approve';
      const newVotesFor = isApproved ? prev.votesFor + 1 : Math.max(0, prev.votesFor - 1);
      const isNowPassed = newVotesFor >= 2;
      return {
        ...prev,
        votesFor: newVotesFor,
        userVoted: vote,
        status: isNowPassed ? 'approved' : 'active',
      };
    });
    showToast(`You voted ${vote === 'approve' ? 'Approve' : 'Reject'}!`, 'success');
  };

  const loginWithGoogle = () => {
    setUserSession({
      name: 'Rohan Sharma',
      email: 'rohan.sharma@example.com',
      avatar:
        'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&h=120&q=80',
      isAuthenticated: true,
      provider: 'Google',
    });
    setIsAuthModalOpen(false);
  };

  const loginWithEmail = (email: string) => {
    setUserSession({
      name: email.split('@')[0] || 'Traveler',
      email: email || 'traveler@gmail.com',
      avatar:
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80',
      isAuthenticated: true,
      provider: 'Email',
    });
    setIsAuthModalOpen(false);
    showToast('Signed in successfully!', 'success');
  };

  const logout = () => {
    setUserSession((prev) => ({ ...prev, isAuthenticated: false }));
    showToast('Signed out', 'info');
  };

  const shareViaEmail = (email: string) => {
    if (!email || !email.includes('@')) {
      showToast('Please enter a valid email address', 'warning');
      return;
    }
    showToast(`Trip invite & pass sent to ${email}!`, 'success');
  };

  return (
    <TripContext.Provider
      value={{
        currentScreen,
        setCurrentScreen,
        userSession,
        loginWithGoogle,
        loginWithEmail,
        logout,
        tripParams,
        updateTripParams,
        setModality,
        addMustVisitPlace,
        removeMustVisitPlace,
        planReport,
        isGeneratingPlan,
        generateLivePlan,
        travelers,
        addTraveler,
        removeTraveler,
        toggleTravelerTag,
        ocrChips,
        simulateAddOcrChip,
        removeOcrChip,
        currentDay,
        setCurrentDay,
        dayPlans,
        selectedStopId,
        setSelectedStopId,
        toggleStopApproval,
        chatMessages,
        addChatMessage,
        proposal,
        voteProposal,
        isSavedTripsOpen,
        setIsSavedTripsOpen,
        isShareModalOpen,
        setIsShareModalOpen,
        isAuthModalOpen,
        setIsAuthModalOpen,
        shareViaEmail,
        toast,
        showToast,
      }}
    >
      {children}
    </TripContext.Provider>
  );
};

export const useTrip = () => {
  const context = useContext(TripContext);
  if (!context) {
    throw new Error('useTrip must be used within a TripProvider');
  }
  return context;
};
