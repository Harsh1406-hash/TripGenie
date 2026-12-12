import {
  Traveler,
  OcrChip,
  DayPlan,
  ChatMessage,
  Proposal,
  EmergencyContact,
  TripParams,
  UserSession,
} from '../types/trip';

export const initialUserSession: UserSession = {
  name: 'Rohan Sharma',
  email: 'rohan.sharma@example.com',
  avatar:
    'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&h=120&q=80',
  isAuthenticated: true,
  provider: 'Google',
};

export const initialTripParams: TripParams = {
  destination: '',
  dates: '2026-11-12',
  durationDays: 3,
  budget: 25000,
  groupType: 'Family',
  modality: 'casual',
  pace: 'balanced',
  dietaryPreference: 'any',
  workStartTime: '10:00 AM',
  workEndTime: '03:30 PM',
  stepFreeFilter: true,
  curfewEnabled: true,
  curfewTime: '08:00 PM',
  mustVisitPlaces: [],
};

export const initialTravelers: Traveler[] = [];

export const initialOcrChips: OcrChip[] = [];

export const dayPlans: DayPlan[] = [];

export const initialChatMessages: ChatMessage[] = [
  {
    id: 'msg-welcome',
    sender: 'TripGenie AI',
    avatar: '🤖',
    time: 'Ready',
    text: 'Your itinerary is generated from live backend clustering, schedule verification, and budget optimization.',
  },
];

export const initialProposal: Proposal = {
  id: 'prop-1',
  title: 'Group Vote: Keep Step-Free Evening Curfew?',
  description: 'Confirm 8:00 PM return curfew and accessible routes for all days.',
  votesFor: 2,
  totalVotes: 3,
  userVoted: 'approve',
  status: 'active',
};

export const emergencyDirectory: EmergencyContact[] = [
  {
    service: 'National Emergency',
    phone: '112',
    badge: 'Toll-Free 24/7',
    address: 'Unified Police, Fire & Emergency Response',
    iconName: 'ShieldAlert',
  },
  {
    service: 'Medical Ambulance',
    phone: '102 / 108',
    badge: 'Immediate Help',
    address: 'Emergency Ambulance Response',
    iconName: 'Ambulance',
  },
  {
    service: 'Tourist Helpline',
    phone: '1363',
    badge: '24x7 Multilingual',
    address: 'Ministry of Tourism Assistance',
    iconName: 'PhoneCall',
  },
  {
    service: 'Women Safety Helpline',
    phone: '1091',
    badge: '24/7 Support',
    address: 'Dedicated Emergency Support Desk',
    iconName: 'Building2',
  },
];

export const savedTripsList = [
  {
    id: 'saved-1',
    title: 'Lucknow Heritage & Awadhi Tour',
    destination: 'Lucknow, Uttar Pradesh',
    dates: '2026-11-12',
    durationDays: 3,
    members: 3,
    budget: 22000,
    budgetLabel: '₹22,000',
    status: 'Preset Template',
    coverImage:
      'https://images.unsplash.com/photo-1587474260584-136574528ed5?auto=format&fit=crop&w=600&q=80',
    tags: ['Balanced Pace', 'Step-Free', 'Curfew 8 PM'],
  },
  {
    id: 'saved-2',
    title: 'Jaipur Pink City Cultural Tour',
    destination: 'Jaipur, Rajasthan',
    dates: '2026-12-04',
    durationDays: 4,
    members: 4,
    budget: 35000,
    budgetLabel: '₹35,000',
    status: 'Preset Template',
    coverImage:
      'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=600&q=80',
    tags: ['Heritage', 'Family Mode'],
  },
];
