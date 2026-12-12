import React, { useState, useEffect } from 'react';
import { useTrip } from '../../context/TripContext';
import { DietaryPreference, PaceLevel, Traveler } from '../../types/trip';
import {
  MapPin,
  Calendar,
  Wallet,
  UploadCloud,
  Trash2,
  Plus,
  Users,
  ShieldAlert,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  Star,
  Coffee,
  Laptop,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Utensils,
} from 'lucide-react';

export const IntakeScreen: React.FC = () => {
  const {
    tripParams,
    updateTripParams,
    travelers,
    addTraveler,
    removeTraveler,
    setModality,
    addMustVisitPlace,
    removeMustVisitPlace,
    ocrChips,
    simulateAddOcrChip,
    removeOcrChip,
    isGeneratingPlan,
    generateLivePlan,
    showToast,
  } = useTrip();

  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [newPlaceInput, setNewPlaceInput] = useState('');
  const [tName, setTName] = useState('');
  const [tAge, setTAge] = useState('');
  const [tGender, setTGender] = useState<Traveler['gender']>('Male');
  const [tRole, setTRole] = useState('');
  const [tBloodGroup, setTBloodGroup] = useState('');
  const [tEmergency, setTEmergency] = useState('');
  const [tMedicalNote, setTMedicalNote] = useState('');
  const initialStateFromDest = tripParams.destination.includes(',')
    ? tripParams.destination.split(',').slice(1).join(',').trim()
    : '';
  const [statesList, setStatesList] = useState<string[]>([]);
  const [selectedState, setSelectedState] = useState<string>(initialStateFromDest);
  const [citiesInState, setCitiesInState] = useState<
    { id: number; name: string; state: string; country: string; display_name: string }[]
  >([]);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch('http://127.0.0.1:8000/api/states', {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setStatesList(Array.isArray(data.states) ? data.states : []);
        }
      } catch {
        // Ignore network errors on unmount
      }
    })();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedState) {
      setCitiesInState([]);
      return;
    }
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(
          `http://127.0.0.1:8000/api/cities?state=${encodeURIComponent(selectedState)}&limit=50`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setCitiesInState(Array.isArray(data.cities) ? data.cities : []);
        }
      } catch {
        // Ignore abort / network errors
      }
    })();
    return () => controller.abort();
  }, [selectedState]);

  const paceOptions: { id: PaceLevel; label: string; hint: string }[] = [
    { id: 'relaxed', label: 'Relaxed', hint: '3 stops/day' },
    { id: 'balanced', label: 'Balanced', hint: '4 stops/day' },
    { id: 'packed', label: 'Packed', hint: '6 stops/day' },
  ];
  const dietaryOptions: { id: DietaryPreference; label: string }[] = [
    { id: 'any', label: 'Any' },
    { id: 'veg', label: 'Veg' },
    { id: 'vegan', label: 'Vegan' },
    { id: 'halal', label: 'Halal' },
    { id: 'jain', label: 'Jain' },
  ];

  const handleAddCustomPlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaceInput.trim()) return;
    addMustVisitPlace(newPlaceInput.trim());
    setNewPlaceInput('');
  };

  const handleAddTraveler = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) {
      showToast('Please enter the traveler name.', 'warning');
      return;
    }
    addTraveler({
      name: tName.trim(),
      age: Math.max(1, Number(tAge) || 25),
      gender: tGender,
      role: tRole.trim() || 'Traveler',
      tags: [],
      emergencyContact: tEmergency.trim() || 'Not provided',
      bloodGroup: tBloodGroup.trim().toUpperCase() || '—',
      medicalNote: tMedicalNote.trim() || undefined,
    });
    setTName('');
    setTAge('');
    setTRole('');
    setTBloodGroup('');
    setTEmergency('');
    setTMedicalNote('');
  };

  const handleGenerate = async () => {
    const pending = newPlaceInput.trim();
    if (pending && !tripParams.mustVisitPlaces.includes(pending)) {
      const updatedPlaces = [...tripParams.mustVisitPlaces, pending];
      addMustVisitPlace(pending);
      setNewPlaceInput('');
      await generateLivePlan({ mustVisitPlaces: updatedPlaces });
      return;
    }
    await generateLivePlan();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 animate-fade-in">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs text-rose-400 font-semibold tracking-wide uppercase">
            Step by Step Setup
          </span>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-100 mt-1">
            Plan Your Trip
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Enter your destination and constraints — our FastAPI backend builds your optimized itinerary.
          </p>
        </div>

        {/* Friendly Stepper - iOS Segmented Pill Control */}
        <div className="flex items-center ios-pill-container self-start sm:self-auto text-xs font-semibold">
          <button
            onClick={() => setActiveStep(1)}
            className={`px-3.5 py-1.5 rounded-full transition-all ${
              activeStep === 1
                ? 'ios-pill-active text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            1. Where & When
          </button>
          <span className="text-white/20 px-1">›</span>
          <button
            onClick={() => setActiveStep(2)}
            className={`px-3.5 py-1.5 rounded-full transition-all ${
              activeStep === 2
                ? 'ios-pill-active text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            2. Who is Going
          </button>
          <span className="text-white/20 px-1">›</span>
          <button
            onClick={() => setActiveStep(3)}
            className={`px-3.5 py-1.5 rounded-full transition-all ${
              activeStep === 3
                ? 'ios-pill-active text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            3. Must-Visit Spots
          </button>
        </div>
      </div>

      {/* STEP 1: WHERE & WHEN */}
      {activeStep === 1 && (
        <div className="space-y-6">
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border-slate-800 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-800/80">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-slate-100">
                  Where are you heading?
                </h2>
                <p className="text-xs text-slate-400">
                  Pick any city, travel start date, duration, and target budget
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {/* State Dropdown */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                  State / UT
                </label>
                <select
                  value={selectedState}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    setSelectedState(nextState);
                    updateTripParams({ destination: '' });
                  }}
                  className="w-full ios-input px-3.5 py-2.5 text-xs text-slate-100 font-medium bg-slate-950"
                >
                  <option value="">Select State...</option>
                  {statesList.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* City Dropdown (filtered by State) */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-peach-400" />
                  City / Destination
                </label>
                <select
                  value={tripParams.destination}
                  disabled={!selectedState}
                  onChange={(e) => updateTripParams({ destination: e.target.value })}
                  className="w-full ios-input px-3.5 py-2.5 text-xs text-slate-100 font-medium bg-slate-950 disabled:opacity-50"
                >
                  <option value="">
                    {selectedState ? 'Select City...' : 'Select State first...'}
                  </option>
                  {citiesInState.map((city) => (
                    <option key={city.id} value={city.display_name}>
                      {city.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Start Date */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-peach-400" />
                  Start Date
                </label>
                <input
                  type="date"
                  value={tripParams.dates}
                  onChange={(e) => updateTripParams({ dates: e.target.value })}
                  className="w-full ios-input px-3.5 py-2.5 text-xs text-slate-100 font-medium"
                />
              </div>

              {/* Duration Days */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  Days (1–14)
                </label>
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
                  className="w-full ios-input px-3.5 py-2.5 text-xs text-slate-100 font-medium"
                />
              </div>
            </div>

            {/* Budget Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                  Target Budget Cap
                </span>
                <span className="font-bold text-emerald-400 font-mono text-sm">
                  ₹{tripParams.budget.toLocaleString('en-IN')}
                </span>
              </div>
              <input
                type="range"
                min="5000"
                max="80000"
                step="1000"
                value={tripParams.budget}
                onChange={(e) => updateTripParams({ budget: Number(e.target.value) })}
                className="w-full accent-emerald-500 cursor-pointer h-2 bg-slate-950 rounded-lg"
              />
              <div className="flex justify-between text-[10px] text-slate-500">
                <span>₹5,000</span>
                <span>Covers lodging, meals, transit & entry fees</span>
                <span>₹80,000</span>
              </div>
            </div>

            {/* Pace & Dietary Pill Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-800/80">
              {/* Pace Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Gauge className="w-3.5 h-3.5 text-rose-400" />
                  Travel Pace
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {paceOptions.map((opt) => {
                    const active = tripParams.pace === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateTripParams({ pace: opt.id })}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          active
                            ? 'bg-rose-500/20 border-rose-500/60 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className="block text-xs font-bold">{opt.label}</span>
                        <span className="block text-[10px] opacity-75">{opt.hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dietary Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-emerald-400" />
                  Dietary Preference
                </label>
                <div className="flex flex-wrap gap-2">
                  {dietaryOptions.map((opt) => {
                    const active = tripParams.dietaryPreference === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => updateTripParams({ dietaryPreference: opt.id })}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-all ${
                          active
                            ? 'ios-pill-active text-white border-emerald-500/50'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Simple Ticket Dropzone */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">
                    Have any flight or hotel bookings? (Optional)
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Attach booking passes for your travel dossier.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={simulateAddOcrChip}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Test Ticket</span>
                </button>
              </div>

              <div className="border border-dashed border-slate-700/80 hover:border-rose-500/50 rounded-2xl p-4 bg-slate-950/50 transition-colors">
                <div className="flex flex-col items-center justify-center text-center py-2">
                  <UploadCloud className="w-6 h-6 text-rose-400 mb-1" />
                  <p className="text-xs text-slate-300 font-medium">
                    Upload flight pass or hotel voucher PDF here
                  </p>
                </div>

                {ocrChips.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 pt-3 border-t border-slate-800">
                    {ocrChips.map((chip) => (
                      <div
                        key={chip.id}
                        className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{chip.icon}</span>
                          <div>
                            <div className="flex items-center gap-1">
                              <h4 className="text-xs font-semibold text-slate-100">{chip.title}</h4>
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            </div>
                            <p className="text-[10px] text-slate-400">{chip.subtitle}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => removeOcrChip(chip.id)}
                          className="text-slate-500 hover:text-red-400 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Quick booking links */}
            <div className="flex items-center gap-2 pt-1 text-xs text-slate-400">
              <span className="text-[11px]">Book missing legs:</span>
              <a
                href="https://www.makemytrip.com"
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-850 text-slate-300 border border-slate-800 text-[11px] flex items-center gap-1"
              >
                <span>MakeMyTrip</span>
                <ExternalLink className="w-3 h-3 text-slate-500" />
              </a>
              <a
                href="https://www.booking.com"
                target="_blank"
                rel="noreferrer"
                className="px-2.5 py-1 rounded-full bg-slate-900 hover:bg-slate-850 text-slate-300 border border-slate-800 text-[11px] flex items-center gap-1"
              >
                <span>Booking.com</span>
                <ExternalLink className="w-3 h-3 text-slate-500" />
              </a>
            </div>
          </div>

          {/* NEXT BUTTON */}
          <div className="flex justify-end">
            <button
              onClick={() => setActiveStep(2)}
              className="px-6 py-3 rounded-full ios-btn-primary text-white font-bold text-xs flex items-center gap-2"
            >
              <span>Next: Who is Going</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: WHO IS GOING */}
      {activeStep === 2 && (
        <div className="space-y-6">
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border-slate-800 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-800/80">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-slate-100">
                  Who is traveling with you?
                </h2>
                <p className="text-xs text-slate-400">
                  Group size, accessibility, and evening curfew constraints feed into the planner
                </p>
              </div>
            </div>

            {/* Manual Traveler Entry Form */}
            <form onSubmit={handleAddTraveler} className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
              <span className="text-xs font-semibold text-slate-200 block">
                Add Traveler Details
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  placeholder="Full Name *"
                  className="ios-input px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={tAge}
                  onChange={(e) => setTAge(e.target.value)}
                  placeholder="Age (e.g. 28)"
                  className="ios-input px-3 py-2 text-xs text-slate-100"
                />
                <select
                  value={tGender}
                  onChange={(e) => setTGender(e.target.value as Traveler['gender'])}
                  className="ios-input px-3 py-2 text-xs text-slate-100 bg-slate-950"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
                <input
                  type="text"
                  value={tRole}
                  onChange={(e) => setTRole(e.target.value)}
                  placeholder="Role (e.g. Co-Traveler)"
                  className="ios-input px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={tBloodGroup}
                  onChange={(e) => setTBloodGroup(e.target.value)}
                  placeholder="Blood Group (e.g. O+)"
                  className="ios-input px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={tEmergency}
                  onChange={(e) => setTEmergency(e.target.value)}
                  placeholder="Emergency Contact"
                  className="ios-input px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={tMedicalNote}
                  onChange={(e) => setTMedicalNote(e.target.value)}
                  placeholder="Medical / Accessibility Note (optional)"
                  className="flex-1 ios-input px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl ios-btn-primary text-white font-bold text-xs flex items-center justify-center gap-1.5 flex-shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Traveler</span>
                </button>
              </div>
            </form>

            {/* Accessibility & Curfew Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => updateTripParams({ stepFreeFilter: !tripParams.stepFreeFilter })}
                className={`p-3.5 rounded-2xl border text-left text-xs transition-all ${
                  tripParams.stepFreeFilter
                    ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <span className="font-bold block">
                  Step-Free Wheelchair Filter: {tripParams.stepFreeFilter ? 'ON' : 'OFF'}
                </span>
                <span className="text-[11px] opacity-80">
                  Filters out non-accessible sites during schedule audit.
                </span>
              </button>

              <button
                type="button"
                onClick={() => updateTripParams({ curfewEnabled: !tripParams.curfewEnabled })}
                className={`p-3.5 rounded-2xl border text-left text-xs transition-all ${
                  tripParams.curfewEnabled
                    ? 'bg-amber-950/30 border-amber-500/50 text-amber-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <span className="font-bold block">
                  Evening Curfew ({tripParams.curfewTime}): {tripParams.curfewEnabled ? 'ON' : 'OFF'}
                </span>
                <span className="text-[11px] opacity-80">
                  Ensures every scheduled stop finishes before curfew.
                </span>
              </button>
            </div>

            {/* Traveler Cards */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-slate-200 block">
                Travelers in this trip ({travelers.length}):
              </span>

              {travelers.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                  No travelers added yet. Enter each traveler&apos;s details above.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {travelers.map((traveler) => (
                    <div
                      key={traveler.id}
                      className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center text-rose-300 font-bold text-sm flex-shrink-0">
                            {traveler.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-slate-100">{traveler.name}</h4>
                            <p className="text-xs text-slate-400">
                              {traveler.age} yrs • {traveler.gender} • {traveler.role}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeTraveler(traveler.id)}
                          className="text-slate-500 hover:text-red-400 p-1"
                          title="Remove traveler"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[10px] text-slate-400 font-mono">
                        <span>Blood: {traveler.bloodGroup}</span>
                        <span>•</span>
                        <span>SOS: {traveler.emergencyContact}</span>
                      </div>

                      {traveler.medicalNote && (
                        <p className="text-[11px] text-amber-300 bg-amber-950/30 p-2 rounded-lg border border-amber-900/40">
                          {traveler.medicalNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Safety Alert Box */}
            <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/40 flex items-start gap-3 text-xs">
              <ShieldAlert className="w-5 h-5 text-emerald-400 mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <span className="font-bold text-emerald-300 block">
                  Constraint Audit Ready
                </span>
                <p className="text-slate-300 leading-relaxed text-[11px]">
                  Our backend checks opening hours, weekday closures, dietary lunch windows, step-free accessibility, and your {tripParams.curfewTime} curfew automatically.
                </p>
              </div>
            </div>
          </div>

          {/* BACK AND NEXT BUTTONS */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setActiveStep(1)}
              className="px-5 py-2.5 rounded-full ios-btn-secondary text-xs font-semibold text-slate-300 flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <button
              onClick={() => setActiveStep(3)}
              className="px-6 py-3 rounded-full ios-btn-primary text-white font-bold text-xs flex items-center gap-2"
            >
              <span>Next: Must-Visit Spots</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: MUST-VISIT PLACES & TRIP STYLE */}
      {activeStep === 3 && (
        <div className="space-y-6">
          <div className="glass-panel p-6 sm:p-8 rounded-3xl border-slate-800 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-800/80">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Star className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-slate-100">
                  Places you are sure to visit
                </h2>
                <p className="text-xs text-slate-400">
                  Add any must-visit landmark names — they are prioritized during clustering and protected from budget swaps.
                </p>
              </div>
            </div>

            {/* Must-Visit Places Input Section */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-300 block">
                Your Must-Visit Spots:
              </label>

              <div className="flex flex-wrap gap-2">
                {tripParams.mustVisitPlaces.length === 0 ? (
                  <span className="text-xs text-slate-500">
                    None added yet — planner will select top-ranked stops automatically.
                  </span>
                ) : (
                  tripParams.mustVisitPlaces.map((place, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-semibold"
                    >
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      <span>{place}</span>
                      <button
                        onClick={() => removeMustVisitPlace(place)}
                        className="text-amber-400/70 hover:text-red-400 ml-1 text-sm font-bold"
                      >
                        ×
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleAddCustomPlace} className="flex gap-2 pt-2">
                <input
                  type="text"
                  value={newPlaceInput}
                  onChange={(e) => setNewPlaceInput(e.target.value)}
                  placeholder="Type a must-visit landmark (optional)..."
                  className="flex-1 bg-slate-950 border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-glow-amber flex-shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Spot</span>
                </button>
              </form>
            </div>

            {/* Trip Style: Relaxed vs Workation */}
            <div className="space-y-2 pt-4 border-t border-slate-800">
              <label className="text-xs font-semibold text-slate-300 block">
                Trip Style:
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setModality('casual')}
                  className={`p-4 rounded-2xl text-left border transition-all ${
                    tripParams.modality === 'casual'
                      ? 'bg-rose-500/15 border-rose-500/60 text-white shadow-glow-amber'
                      : 'bg-slate-950 border-slate-800 hover:bg-slate-900 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-rose-300 flex items-center gap-1.5">
                      <Coffee className="w-4 h-4" />
                      Relaxed Vacation
                    </span>
                    {tripParams.modality === 'casual' && <Check className="w-4 h-4 text-rose-400" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Starts sightseeing at 09:30 AM with lunch breaks built in.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setModality('workation')}
                  className={`p-4 rounded-2xl text-left border transition-all ${
                    tripParams.modality === 'workation'
                      ? 'bg-rose-500/20 border-rose-500/60 text-white shadow-glow-sunset'
                      : 'bg-slate-950 border-slate-800 hover:bg-slate-900 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-rose-300 flex items-center gap-1.5">
                      <Laptop className="w-4 h-4" />
                      Workation (Work + Travel)
                    </span>
                    {tripParams.modality === 'workation' && (
                      <Check className="w-4 h-4 text-rose-400" />
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Reserves 10:00 AM – 3:30 PM for work and starts outings afterward.
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* BACK AND GENERATE BUTTON */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setActiveStep(2)}
              className="px-5 py-2.5 rounded-full ios-btn-secondary text-xs font-semibold text-slate-300 flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <button
              onClick={handleGenerate}
              disabled={isGeneratingPlan}
              className="px-8 py-3.5 rounded-full ios-btn-primary text-white font-bold text-xs sm:text-sm flex items-center gap-2.5 disabled:opacity-60"
            >
              {isGeneratingPlan ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                  <span>Running 4-Stage Backend Planner...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-white" />
                  <span>Generate My Trip Schedule ➔</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
