import { TripParams } from '../types/trip';

export const API_BASE_URL = 'http://127.0.0.1:8000';

export const DEFAULT_TRIP_PARAMS: TripParams = {
  destination: '',
  dates: '2026-11-12',
  durationDays: 3,
  budget: 25000,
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

export const EMERGENCY_HELPLINES = [
  { service: 'National Emergency', phone: '112', badge: '24/7 Toll-Free' },
  { service: 'Medical Ambulance', phone: '102 / 108', badge: 'Immediate' },
  { service: 'Tourist Helpline', phone: '1363', badge: '24/7 Support' },
  { service: 'Women Safety Helpline', phone: '1091', badge: '24/7 Support' },
];
