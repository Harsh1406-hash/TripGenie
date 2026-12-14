import React from 'react';
import {
  ArrowRight,
  Compass,
  IndianRupee,
  PhoneCall,
  Printer,
  Users,
} from 'lucide-react';
import { EMERGENCY_HELPLINES } from '../../constants/tripDefaults';
import { useTrip } from '../../context/TripContext';

export const MasterDossierScreen: React.FC = () => {
  const { tripParams, travelers, dayPlans, planReport, setCurrentScreen } = useTrip();

  if (dayPlans.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="ios-card p-8 space-y-4">
          <Compass className="w-10 h-10 text-[#FF385C] mx-auto" />
          <h2 className="text-xl font-bold text-white">Travel Pass Unavailable</h2>
          <p className="text-sm text-[#A1A1A6]">
            Generate a live itinerary first to view your printable travel pass.
          </p>
          <button
            onClick={() => setCurrentScreen('intake')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF385C] text-white text-sm font-semibold"
          >
            <span>Configure Trip</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const breakdown = planReport?.breakdown;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="ios-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-wider text-[#FF385C] font-semibold">
            Confirmed Travel Pass
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {planReport?.destination || tripParams.destination}
          </h1>
          <p className="text-xs text-[#A1A1A6] mt-1">
            Start: {tripParams.dates} • {dayPlans.length} Days • Pace: {tripParams.pace} • Diet:{' '}
            {tripParams.dietaryPreference}
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-white text-black text-xs font-semibold hover:bg-white/90 print:hidden"
        >
          <Printer className="w-4 h-4" />
          <span>Print Travel Pass</span>
        </button>
      </div>

      {/* Travelers (No role / bloodGroup) */}
      <section className="ios-card p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Users className="w-4 h-4 text-[#0A84FF]" />
          <span>Travelers ({travelers.length || 1})</span>
        </div>

        {travelers.length === 0 ? (
          <p className="text-xs text-[#8E8E93]">Solo traveler (no extra passengers added).</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {travelers.map((t) => (
              <div key={t.id} className="ios-subcard p-3 space-y-0.5">
                <div className="text-sm font-semibold text-white">
                  {t.name}{' '}
                  <span className="text-[#8E8E93] font-normal">
                    ({t.age} yrs • {t.gender})
                  </span>
                </div>
                {t.emergencyContact && (
                  <div className="text-[#A1A1A6]">Emergency: {t.emergencyContact}</div>
                )}
                {t.medicalNote && <div className="text-[#FF9F0A]">Note: {t.medicalNote}</div>}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Budget Summary */}
      {breakdown && (
        <section className="ios-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <IndianRupee className="w-4 h-4 text-[#30D158]" />
            <span>Estimated Cost Breakdown</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              ['Entry Fees', breakdown.entryFees],
              ['Meals', breakdown.mealsCost],
              ['Transit', breakdown.transitCost],
              ['Lodging', breakdown.lodgingEstimate],
              ['Total', breakdown.totalCost],
            ].map(([label, amount]) => (
              <div key={String(label)} className="ios-subcard p-3">
                <div className="text-[#8E8E93]">{label}</div>
                <div className="text-base font-bold text-white mt-0.5">
                  ₹{Number(amount).toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Day-by-Day Schedule */}
      <section className="ios-card p-6 space-y-4">
        <h2 className="text-sm font-semibold text-white">Confirmed Day-by-Day Schedule</h2>
        <div className="space-y-4">
          {dayPlans.map((day) => {
            const approvedStops = day.stops.filter((s) => s.approved !== false);
            return (
              <div key={day.dayNumber} className="space-y-2">
                <div className="text-xs font-semibold text-[#FF385C]">
                  Day {day.dayNumber} ({day.weekday}) — {day.theme}
                </div>
                <div className="space-y-1.5">
                  {approvedStops.map((stop) => (
                    <div
                      key={stop.id}
                      className="ios-subcard px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-[#A1A1A6] font-mono">{stop.time}</span>
                        <span className="text-white font-medium">{stop.title}</span>
                      </div>
                      <span className="text-[#30D158] font-semibold">{stop.cost}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Emergency Directory */}
      <section className="ios-card p-6 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <PhoneCall className="w-4 h-4 text-[#FF453A]" />
          <span>Emergency Contacts</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {EMERGENCY_HELPLINES.map((h) => (
            <div key={h.phone} className="ios-subcard p-3 flex items-center justify-between">
              <div>
                <div className="font-semibold text-white">{h.service}</div>
                <div className="text-[#8E8E93]">{h.badge}</div>
              </div>
              <span className="text-base font-bold text-[#FF453A]">{h.phone}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
