import React, { useEffect, useState } from 'react';
import {
  Calendar,
  IndianRupee,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { API_BASE_URL } from '../../constants/tripDefaults';
import { useTrip } from '../../context/TripContext';
import type { DietaryPreference, PaceLevel, Traveler } from '../../types/trip';

interface CityOption {
  id: number;
  name: string;
  state: string;
  display_name: string;
}

const PACE_OPTIONS: Array<{ value: PaceLevel; label: string; hint: string }> = [
  { value: 'relaxed', label: 'Relaxed', hint: '2–3 stops/day' },
  { value: 'balanced', label: 'Balanced', hint: '4–5 stops/day' },
  { value: 'packed', label: 'Packed', hint: '6+ stops/day' },
];

const DIET_OPTIONS: Array<{ value: DietaryPreference; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'veg', label: 'Veg' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'halal', label: 'Halal' },
  { value: 'jain', label: 'Jain' },
];

const BUDGET_PRESETS = [15000, 25000, 50000, 80000];

export const IntakeScreen: React.FC = () => {
  const {
    tripParams,
    updateTripParams,
    addMustVisitPlace,
    removeMustVisitPlace,
    travelers,
    addTraveler,
    removeTraveler,
    isGeneratingPlan,
    generateLivePlan,
  } = useTrip();

  const [states, setStates] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState('');
  const [cities, setCities] = useState<CityOption[]>([]);
  const [spotInput, setSpotInput] = useState('');

  const [tName, setTName] = useState('');
  const [tAge, setTAge] = useState('25');
  const [tGender, setTGender] = useState<Traveler['gender']>('Male');
  const [tEmergency, setTEmergency] = useState('');
  const [tMedical, setTMedical] = useState('');

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/states`)
      .then((r) => (r.ok ? r.json() : { states: [] }))
      .then((d) => setStates(Array.isArray(d.states) ? d.states : []))
      .catch(() => setStates([]));
  }, []);

  useEffect(() => {
    if (!selectedState) {
      setCities([]);
      return;
    }
    fetch(
      `${API_BASE_URL}/api/cities?state=${encodeURIComponent(selectedState)}&limit=50`
    )
      .then((r) => (r.ok ? r.json() : { cities: [] }))
      .then((d) => setCities(Array.isArray(d.cities) ? d.cities : []))
      .catch(() => setCities([]));
  }, [selectedState]);

  const handleStateChange = (state: string) => {
    setSelectedState(state);
    updateTripParams({ destination: '' });
  };

  const handleAddSpot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!spotInput.trim()) return;
    addMustVisitPlace(spotInput);
    setSpotInput('');
  };

  const handleAddTraveler = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    addTraveler({
      name: tName.trim(),
      age: Math.max(1, Number(tAge) || 25),
      gender: tGender,
      emergencyContact: tEmergency.trim() || undefined,
      medicalNote: tMedical.trim() || undefined,
    });
    setTName('');
    setTAge('25');
    setTEmergency('');
    setTMedical('');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#FF385C]">
            Objective 1 — Trip Profile & Constraints
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Configure Your Trip
          </h1>
        </div>
        <button
          onClick={generateLivePlan}
          disabled={isGeneratingPlan}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#FF385C] to-[#E61E4D] text-white text-sm font-semibold shadow-lg shadow-[#FF385C]/25 disabled:opacity-60"
        >
          {isGeneratingPlan ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Optimizing Itinerary...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Generate Live Itinerary</span>
            </>
          )}
        </button>
      </div>

      {/* Destination & Dates */}
      <section className="ios-card p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <MapPin className="w-4 h-4 text-[#FF385C]" />
          <span>Destination & Schedule</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs text-[#A1A1A6]">
            <span>State / Union Territory</span>
            <select
              value={selectedState}
              onChange={(e) => handleStateChange(e.target.value)}
              className="w-full rounded-xl bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#FF385C]"
            >
              <option value="" className="bg-[#141418]">
                -- Select State / UT --
              </option>
              {states.map((st) => (
                <option key={st} value={st} className="bg-[#141418]">
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs text-[#A1A1A6]">
            <span>City / Destination</span>
            <select
              value={tripParams.destination}
              disabled={!selectedState}
              onChange={(e) => updateTripParams({ destination: e.target.value })}
              className="w-full rounded-xl bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white disabled:opacity-50 focus:outline-none focus:border-[#FF385C]"
            >
              <option value="" className="bg-[#141418]">
                {selectedState ? '-- Select City --' : '-- Choose State First --'}
              </option>
              {cities.map((c) => (
                <option key={c.id} value={c.display_name} className="bg-[#141418]">
                  {c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5 text-xs text-[#A1A1A6]">
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> Start Date
            </span>
            <input
              type="date"
              value={tripParams.dates}
              onChange={(e) => updateTripParams({ dates: e.target.value })}
              className="w-full rounded-xl bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white"
            />
          </label>

          <label className="space-y-1.5 text-xs text-[#A1A1A6]">
            <span>Trip Duration (Days)</span>
            <input
              type="number"
              min={1}
              max={14}
              value={tripParams.durationDays}
              onChange={(e) =>
                updateTripParams({
                  durationDays: Math.min(14, Math.max(1, Number(e.target.value) || 1)),
                })
              }
              className="w-full rounded-xl bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white"
            />
          </label>
        </div>

        {/* Budget */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs text-[#A1A1A6] inline-flex items-center gap-1">
              <IndianRupee className="w-3.5 h-3.5 text-[#30D158]" />
              <span>Total Budget Cap (INR)</span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {BUDGET_PRESETS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => updateTripParams({ budget: amt })}
                  className={`px-2.5 py-1 rounded-full text-xs border transition ${
                    tripParams.budget === amt
                      ? 'bg-[#30D158]/20 border-[#30D158]/50 text-[#30D158]'
                      : 'bg-white/5 border-white/10 text-[#A1A1A6] hover:text-white'
                  }`}
                >
                  ₹{amt.toLocaleString('en-IN')}
                </button>
              ))}
            </div>
          </div>
          <input
            type="number"
            min={1000}
            step={500}
            value={tripParams.budget}
            onChange={(e) =>
              updateTripParams({ budget: Math.max(1000, Number(e.target.value) || 1000) })
            }
            className="w-full rounded-xl bg-white/5 border border-white/15 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
      </section>

      {/* Pace, Dietary, Modality & Safety */}
      <section className="ios-card p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <span className="text-xs text-[#A1A1A6] block">Travel Pace</span>
            <div className="grid grid-cols-3 gap-2">
              {PACE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateTripParams({ pace: opt.value })}
                  className={`p-2.5 rounded-xl border text-left transition ${
                    tripParams.pace === opt.value
                      ? 'bg-[#FF385C]/15 border-[#FF385C] text-white'
                      : 'bg-white/5 border-white/10 text-[#A1A1A6] hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[11px] opacity-75">{opt.hint}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-[#A1A1A6] block">Dietary Preference</span>
            <div className="flex flex-wrap gap-2">
              {DIET_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateTripParams({ dietaryPreference: opt.value })}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium transition ${
                    tripParams.dietaryPreference === opt.value
                      ? 'bg-[#0A84FF]/20 border-[#0A84FF] text-white'
                      : 'bg-white/5 border-white/10 text-[#A1A1A6] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-white/10 text-xs">
          <button
            type="button"
            onClick={() =>
              updateTripParams({
                modality: tripParams.modality === 'casual' ? 'workation' : 'casual',
              })
            }
            className="ios-subcard p-3 text-left flex items-center justify-between"
          >
            <span>Workation Mode</span>
            <span className={tripParams.modality === 'workation' ? 'text-[#30D158]' : 'text-[#8E8E93]'}>
              {tripParams.modality === 'workation' ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => updateTripParams({ stepFreeFilter: !tripParams.stepFreeFilter })}
            className="ios-subcard p-3 text-left flex items-center justify-between"
          >
            <span>Step-Free Only</span>
            <span className={tripParams.stepFreeFilter ? 'text-[#30D158]' : 'text-[#8E8E93]'}>
              {tripParams.stepFreeFilter ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => updateTripParams({ curfewEnabled: !tripParams.curfewEnabled })}
            className="ios-subcard p-3 text-left flex items-center justify-between"
          >
            <span>Evening Curfew ({tripParams.curfewTime})</span>
            <span className={tripParams.curfewEnabled ? 'text-[#FF9F0A]' : 'text-[#8E8E93]'}>
              {tripParams.curfewEnabled ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>

        {tripParams.curfewEnabled && (
          <label className="block max-w-xs space-y-1 text-xs text-[#A1A1A6]">
            <span>Curfew Time</span>
            <input
              type="text"
              value={tripParams.curfewTime}
              onChange={(e) => updateTripParams({ curfewTime: e.target.value })}
              placeholder="08:00 PM"
              className="w-full rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
            />
          </label>
        )}
      </section>

      {/* Must-Visit Places */}
      <section className="ios-card p-6 space-y-4">
        <div className="text-sm font-semibold text-white">Must-Visit Spots (Optional)</div>
        <form onSubmit={handleAddSpot} className="flex gap-2">
          <input
            type="text"
            value={spotInput}
            onChange={(e) => setSpotInput(e.target.value)}
            placeholder="e.g. Golden Temple, Bara Imambara"
            className="flex-1 rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-sm text-white"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-white inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </form>
        {tripParams.mustVisitPlaces.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tripParams.mustVisitPlaces.map((place) => (
              <span
                key={place}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF385C]/15 border border-[#FF385C]/30 text-xs text-white"
              >
                {place}
                <button
                  type="button"
                  onClick={() => removeMustVisitPlace(place)}
                  className="hover:text-[#FF385C]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Travelers (No role / bloodGroup) */}
      <section className="ios-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Users className="w-4 h-4 text-[#0A84FF]" />
            <span>Travelers ({travelers.length})</span>
          </div>
          <span className="text-xs text-[#8E8E93]">
            Used to compute per-person entry & meal costs
          </span>
        </div>

        <form onSubmit={handleAddTraveler} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            value={tName}
            onChange={(e) => setTName(e.target.value)}
            placeholder="Full Name *"
            className="sm:col-span-2 rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            min={1}
            max={110}
            value={tAge}
            onChange={(e) => setTAge(e.target.value)}
            placeholder="Age"
            className="rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
          />
          <select
            value={tGender}
            onChange={(e) => setTGender(e.target.value as Traveler['gender'])}
            className="rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
          >
            <option value="Male" className="bg-[#141418]">Male</option>
            <option value="Female" className="bg-[#141418]">Female</option>
            <option value="Other" className="bg-[#141418]">Other</option>
          </select>
          <input
            type="text"
            value={tEmergency}
            onChange={(e) => setTEmergency(e.target.value)}
            placeholder="Emergency Contact"
            className="rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#0A84FF] hover:bg-[#0A84FF]/90 text-sm font-medium text-white px-3 py-2"
          >
            Add Person
          </button>
          <input
            type="text"
            value={tMedical}
            onChange={(e) => setTMedical(e.target.value)}
            placeholder="Optional accessibility or medical note"
            className="sm:col-span-6 rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-sm text-white"
          />
        </form>

        {travelers.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {travelers.map((t) => (
              <div
                key={t.id}
                className="ios-subcard p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5 text-xs">
                  <div className="text-sm font-semibold text-white">
                    {t.name}{' '}
                    <span className="text-[#8E8E93] font-normal">
                      ({t.age} yrs • {t.gender})
                    </span>
                  </div>
                  {t.emergencyContact && (
                    <div className="text-[#A1A1A6]">Emergency: {t.emergencyContact}</div>
                  )}
                  {t.medicalNote && (
                    <div className="text-[#FF9F0A]">Note: {t.medicalNote}</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeTraveler(t.id)}
                  className="text-[#8E8E93] hover:text-[#FF453A]"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
