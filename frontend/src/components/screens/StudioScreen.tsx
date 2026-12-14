import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Compass,
  IndianRupee,
  Navigation,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useTrip } from '../../context/TripContext';

export const StudioScreen: React.FC = () => {
  const {
    tripParams,
    dayPlans,
    currentDay,
    setCurrentDay,
    toggleStopApproval,
    planReport,
    setCurrentScreen,
  } = useTrip();

  if (dayPlans.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="ios-card p-8 space-y-4">
          <Compass className="w-10 h-10 text-[#FF385C] mx-auto" />
          <h2 className="text-xl font-bold text-white">No Itinerary Generated Yet</h2>
          <p className="text-sm text-[#A1A1A6]">
            Select your destination city, budget, and preferences to run the 4-stage planner.
          </p>
          <button
            onClick={() => setCurrentScreen('intake')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF385C] text-white text-sm font-semibold"
          >
            <span>Go to Trip Setup</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const activeDay = dayPlans.find((d) => d.dayNumber === currentDay) ?? dayPlans[0];
  const breakdown = planReport?.breakdown;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1A6]">
            <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white">
              Source: {planReport?.catalogSource || 'live'}
            </span>
            <span>{dayPlans.length}-Day Clustered Schedule</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {planReport?.destination || tripParams.destination}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCurrentScreen('intake')}
            className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
          >
            Edit Setup
          </button>
          <button
            onClick={() => setCurrentScreen('live')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A84FF] text-xs font-semibold text-white"
          >
            <Navigation className="w-3.5 h-3.5" /> Start Live Guide
          </button>
          <button
            onClick={() => setCurrentScreen('dossier')}
            className="px-4 py-2 rounded-full bg-[#30D158] text-xs font-semibold text-black"
          >
            Travel Pass
          </button>
        </div>
      </div>

      {/* Day Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {dayPlans.map((day) => (
          <button
            key={day.dayNumber}
            onClick={() => setCurrentDay(day.dayNumber)}
            className={`px-4 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap transition ${
              day.dayNumber === activeDay.dayNumber
                ? 'bg-[#FF385C] border-[#FF385C] text-white'
                : 'bg-white/5 border-white/10 text-[#A1A1A6] hover:text-white'
            }`}
          >
            Day {day.dayNumber} • {day.weekday}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Day Schedule */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">{activeDay.theme}</h2>
            <span className="text-xs text-[#8E8E93]">{activeDay.stops.length} stops</span>
          </div>

          {activeDay.warnings.length > 0 && (
            <div className="rounded-2xl border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 p-3.5 space-y-1">
              {activeDay.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-[#FFD48A]">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {activeDay.stops.map((stop) => (
              <div
                key={stop.id}
                className={`ios-card p-4 space-y-2 ${
                  stop.approved === false ? 'opacity-50' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1A6]">
                      <span className="w-5 h-5 rounded-full bg-white/10 text-white inline-flex items-center justify-center font-semibold">
                        {stop.order}
                      </span>
                      <span className="inline-flex items-center gap-1 text-white font-medium">
                        <Clock className="w-3.5 h-3.5 text-[#FF385C]" />
                        {stop.time}
                      </span>
                      <span className="uppercase px-2 py-0.5 rounded bg-white/5 text-[10px]">
                        {stop.type}
                      </span>
                      {stop.isMustVisit && (
                        <span className="px-2 py-0.5 rounded bg-[#FF385C]/20 text-[#FF8FA3] text-[10px] font-semibold">
                          Must-Visit
                        </span>
                      )}
                      {stop.statusNote && (
                        <span className="px-2 py-0.5 rounded bg-[#30D158]/20 text-[#30D158] text-[10px] font-semibold">
                          {stop.statusNote}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold text-white">{stop.title}</h3>
                  </div>

                  <div className="text-right space-y-1">
                    <div className="text-sm font-bold text-[#30D158]">{stop.cost}</div>
                    <button
                      onClick={() => toggleStopApproval(activeDay.dayNumber, stop.id)}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white"
                    >
                      {stop.approved === false ? 'Restore' : 'Exclude'}
                    </button>
                  </div>
                </div>

                {stop.description && (
                  <p className="text-xs text-[#A1A1A6]">{stop.description}</p>
                )}

                <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[#8E8E93]">
                  <span>Duration: {stop.duration}</span>
                  {stop.operatingHours && <span>Hours: {stop.operatingHours}</span>}
                  {stop.wheelchairAccessible && (
                    <span className="text-[#30D158]">Step-Free</span>
                  )}
                  {stop.transitDetail && (
                    <span className="text-[#0A84FF]">{stop.transitDetail}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Objective 4 Budget & Objective 3 Audit */}
        <div className="space-y-4">
          {breakdown && planReport && (
            <section className="ios-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <IndianRupee className="w-4 h-4 text-[#30D158]" />
                  <span>Objective 4 — Budget</span>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                    planReport.withinBudget
                      ? 'bg-[#30D158]/20 text-[#30D158]'
                      : 'bg-[#FF453A]/20 text-[#FF453A]'
                  }`}
                >
                  {planReport.withinBudget ? 'Within Budget' : 'Over Budget'}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                {[
                  ['Entry Fees', breakdown.entryFees],
                  ['Meals Estimate', breakdown.mealsCost],
                  ['Local Transit', breakdown.transitCost],
                  ['Lodging Estimate', breakdown.lodgingEstimate],
                ].map(([label, val]) => (
                  <div key={String(label)} className="flex justify-between text-[#A1A1A6]">
                    <span>{label}</span>
                    <span className="text-white">₹{Number(val).toLocaleString('en-IN')}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-bold text-white">
                  <span>Total Estimated</span>
                  <span>₹{breakdown.totalCost.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-xs text-[#8E8E93]">
                  <span>Budget Cap</span>
                  <span>₹{planReport.budgetCap.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {planReport.swapsApplied.length > 0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#30D158]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Cost-Saving Swaps ({planReport.swapsApplied.length})</span>
                  </div>
                  {planReport.swapsApplied.map((swap, i) => (
                    <div key={i} className="ios-subcard p-2.5 text-[11px] space-y-0.5">
                      <div className="text-white">
                        Day {swap.dayNumber}: {swap.removedVenue} → {swap.addedVenue}
                      </div>
                      <div className="text-[#30D158]">Saved ₹{swap.savings}</div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section className="ios-card p-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="w-4 h-4 text-[#FF9F0A]" />
              <span>Objective 3 — Schedule Audit</span>
            </div>

            {planReport && planReport.droppedStops.length > 0 ? (
              <div className="space-y-2">
                {planReport.droppedStops.map((drop, i) => (
                  <div key={i} className="ios-subcard p-2.5 text-xs space-y-0.5">
                    <div className="font-semibold text-white">
                      Day {drop.dayNumber}: {drop.venueName}
                    </div>
                    <div className="text-[#FF9F0A] text-[11px]">{drop.reason}</div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-[#30D158]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All scheduled venues verified against opening hours & rules.</span>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
