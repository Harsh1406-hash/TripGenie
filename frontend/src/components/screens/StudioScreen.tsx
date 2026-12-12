import React, { useState } from 'react';
import { useTrip } from '../../context/TripContext';
import {
  AlertTriangle,
  Send,
  ThumbsUp,
  ThumbsDown,
  Navigation,
  Car,
  Check,
  Star,
  Sparkles,
  Footprints,
  Wallet,
  CheckCircle2,
  ArrowRight,
  Ban,
  CalendarPlus,
} from 'lucide-react';

const formatINR = (amount: number): string =>
  `₹${Math.round(amount).toLocaleString('en-IN')}`;

export const StudioScreen: React.FC = () => {
  const {
    currentDay,
    setCurrentDay,
    dayPlans,
    selectedStopId,
    setSelectedStopId,
    toggleStopApproval,
    tripParams,
    travelers,
    planReport,
    chatMessages,
    addChatMessage,
    proposal,
    voteProposal,
    setCurrentScreen,
    showToast,
  } = useTrip();

  const [chatInput, setChatInput] = useState('');

  if (dayPlans.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 animate-fade-in">
        <div className="ios-card-elevated p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto">
            <CalendarPlus className="w-6 h-6" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display font-black text-2xl text-slate-100">
              No Trip Schedule Generated Yet
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
              Enter your destination, dates, budget cap, pace, and dietary preference to generate a live clustered, constraint-audited, and budget-optimized itinerary.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCurrentScreen('intake')}
            className="px-7 py-3 rounded-full ios-btn-primary text-white font-bold text-xs inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Plan Your Trip</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const activeDayPlan = dayPlans.find((d) => d.dayNumber === currentDay) || dayPlans[0];
  const dayWarnings = activeDayPlan.warnings ?? (activeDayPlan.advisory ? [activeDayPlan.advisory] : []);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    addChatMessage(chatInput);
    setChatInput('');
  };

  const breakdown = planReport?.breakdown;
  const budgetCap = planReport?.budgetCap ?? tripParams.budget;
  const totalCost = breakdown?.totalCost ?? 0;
  const usagePercent =
    budgetCap > 0 ? Math.min(100, Math.round((totalCost / budgetCap) * 100)) : 100;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fade-in">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-rose-400 font-semibold tracking-wide uppercase">
              Trip Itinerary
            </span>
            {planReport && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                {planReport.catalogSource === 'database'
                  ? 'Supabase DB'
                  : planReport.catalogSource === 'osm'
                  ? 'Live OSM Data'
                  : 'Catalog Fallback'}
              </span>
            )}
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-100 mt-0.5">
            {tripParams.destination || planReport?.destination || 'Trip'} {dayPlans.length}-Day Trip Schedule
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Calculated via Profile Constraints, Spatial Clustering, Schedule Audit & Knapsack Budget Optimizer.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setCurrentScreen('live');
              showToast('Opening Live Travel Guide...', 'info');
            }}
            className="px-5 py-2 rounded-full ios-btn-primary text-white font-bold text-xs flex items-center gap-2"
          >
            <Navigation className="w-3.5 h-3.5 text-white" />
            <span>Start Live Guide</span>
          </button>
        </div>
      </div>

      {/* Day Tabs */}
      <div className="flex items-center gap-1.5 ios-pill-container overflow-x-auto p-1.5 no-scrollbar self-start">
        {dayPlans.map((day) => {
          const isSelected = day.dayNumber === currentDay;
          return (
            <button
              key={day.dayNumber}
              onClick={() => {
                setCurrentDay(day.dayNumber);
                setSelectedStopId(day.stops[0]?.id || null);
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                isSelected
                  ? 'ios-pill-active text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
              }`}
            >
              <span>Day {day.dayNumber}</span>
              <span className="opacity-60 ml-1.5 font-normal">
                ({day.weekday || day.date})
              </span>
            </button>
          );
        })}
      </div>

      {/* Constraint Auditor Warnings Banner */}
      {dayWarnings.length > 0 && (
        <div className="space-y-2">
          {dayWarnings.map((warning, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-amber-950/30 border border-amber-600/40 text-xs text-amber-200 flex items-center gap-2.5"
            >
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>{warning}</span>
            </div>
          ))}
        </div>
      )}

      {/* TWO COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: SCHEDULE STOPS */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400 px-1">
            <span className="font-medium text-slate-300">{activeDayPlan.theme}</span>
            <span>
              {activeDayPlan.stops.filter((s) => s.approved !== false).length} Active Stops
            </span>
          </div>

          {activeDayPlan.stops.length === 0 ? (
            <div className="p-6 rounded-2xl ios-subcard text-center text-xs text-slate-400">
              All candidate stops for Day {activeDayPlan.dayNumber} were filtered by schedule or budget constraints.
            </div>
          ) : (
            activeDayPlan.stops.map((stop, index) => {
              const isApproved = stop.approved !== false;
              const isMustVisit =
                stop.isMustVisit ||
                tripParams.mustVisitPlaces.some((p) =>
                  stop.title.toLowerCase().includes(p.toLowerCase())
                );

              return (
                <div
                  key={`${stop.id}-${index}`}
                  onClick={() => setSelectedStopId(stop.id)}
                  className={`p-4 rounded-2xl ios-subcard transition-all cursor-pointer ${
                    !isApproved
                      ? 'opacity-50'
                      : selectedStopId === stop.id
                      ? 'bg-white/[0.08] border-rose-500/60 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_10px_25px_rgba(244,63,94,0.15)]'
                      : 'hover:bg-white/[0.06]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 text-xs font-bold font-mono flex items-center justify-center text-slate-300 flex-shrink-0">
                        {stop.order || index + 1}
                      </div>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono font-bold text-rose-400">
                            {stop.time}
                          </span>
                          <span className="text-slate-600">•</span>
                          <h3 className="font-bold text-sm text-slate-100">{stop.title}</h3>

                          {isMustVisit && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                              Must-Visit
                            </span>
                          )}

                          {stop.statusNote && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                stop.statusNote.toLowerCase().includes('budget')
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                              }`}
                            >
                              {stop.statusNote}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          {stop.description}
                        </p>

                        {stop.transitDetail && (
                          <div className="flex items-center gap-1.5 text-[11px] text-peach-300 mt-1.5 font-mono">
                            <Car className="w-3.5 h-3.5" />
                            <span>Transit from previous stop: {stop.transitDetail}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <span className="text-xs text-slate-400 whitespace-nowrap font-mono">
                      {stop.duration}
                    </span>
                  </div>

                  {/* Bottom Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-slate-900">
                    <div className="flex flex-wrap items-center gap-2 text-[10px]">
                      {stop.wheelchairAccessible && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-950 text-rose-300 border border-rose-800 flex items-center gap-1 font-semibold">
                          <Footprints className="w-3 h-3" />
                          Step-Free
                        </span>
                      )}
                      {stop.operatingHours && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-slate-400 border border-slate-800 font-mono">
                          {stop.operatingHours}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-emerald-300 border border-slate-800 font-mono font-semibold">
                        {stop.cost}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto">
                      {isApproved ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStopApproval(currentDay, stop.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-red-500/20 text-emerald-300 hover:text-red-300 border border-emerald-500/40 hover:border-red-500/40 text-[11px] font-semibold flex items-center gap-1 transition-all"
                        >
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Included</span>
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStopApproval(currentDay, stop.id);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-300 border border-slate-700 text-[11px] font-semibold flex items-center gap-1 transition-all"
                        >
                          <span>+ Restore</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* RIGHT COLUMN: OBJECTIVE 4 BUDGET SUMMARY, OBJECTIVE 3 DROPPED STOPS & GROUP CHAT */}
        <div className="lg:col-span-5 space-y-4">
          {/* OBJECTIVE 4: BUDGET SUMMARY */}
          {planReport && breakdown && (
            <div className="glass-panel p-4 sm:p-5 rounded-2xl border-slate-800 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-display font-bold text-sm text-slate-100">
                    Objective 4: Budget Summary
                  </h3>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 border ${
                    planReport.withinBudget
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                  }`}
                >
                  {planReport.withinBudget ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Within Budget</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3 h-3" />
                      <span>Over by {formatINR(Math.abs(planReport.remainingBudget))}</span>
                    </>
                  )}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Total Cost
                    </span>
                    <span
                      className={`font-mono font-black text-xl ${
                        planReport.withinBudget ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatINR(breakdown.totalCost)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                      Budget Cap
                    </span>
                    <span className="font-mono font-bold text-sm text-slate-200">
                      {formatINR(budgetCap)}
                    </span>
                  </div>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      planReport.withinBudget
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : 'bg-gradient-to-r from-rose-500 to-amber-500'
                    }`}
                    style={{ width: `${usagePercent}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                  <span className="text-slate-400">Entry Fees</span>
                  <span className="font-mono font-bold text-slate-100">
                    {formatINR(breakdown.entryFees)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                  <span className="text-slate-400">Meals Cost</span>
                  <span className="font-mono font-bold text-slate-100">
                    {formatINR(breakdown.mealsCost)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                  <span className="text-slate-400">Transit Cost</span>
                  <span className="font-mono font-bold text-slate-100">
                    {formatINR(breakdown.transitCost)}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex justify-between">
                  <span className="text-slate-400">Lodging Est.</span>
                  <span className="font-mono font-bold text-slate-100">
                    {formatINR(breakdown.lodgingEstimate)}
                  </span>
                </div>
              </div>

              {planReport.swapsApplied.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <span className="text-[11px] font-bold text-emerald-300 uppercase tracking-wider block">
                    Budget Swaps Applied ({planReport.swapsApplied.length})
                  </span>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                    {planReport.swapsApplied.map((swap, i) => (
                      <div
                        key={i}
                        className="p-2 rounded-xl bg-emerald-950/25 border border-emerald-500/30 text-[11px]"
                      >
                        <div className="flex items-center justify-between text-slate-400">
                          <span className="line-through truncate">{swap.removedVenue}</span>
                          <span className="font-mono">{formatINR(swap.removedCost)}</span>
                        </div>
                        <div className="flex items-center justify-between text-emerald-300 font-semibold">
                          <span className="flex items-center gap-1 truncate">
                            <ArrowRight className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{swap.addedVenue}</span>
                          </span>
                          <span className="font-mono">
                            {swap.addedCost === 0 ? 'Free' : formatINR(swap.addedCost)} (Saved{' '}
                            {formatINR(swap.savings)})
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* OBJECTIVE 3: DROPPED / SKIPPED STOPS */}
          {planReport && planReport.droppedStops.length > 0 && (
            <div className="glass-panel p-4 sm:p-5 rounded-2xl border-slate-800 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Ban className="w-4 h-4 text-amber-400" />
                  <h3 className="font-display font-bold text-sm text-slate-100">
                    Objective 3: Skipped Stops ({planReport.droppedStops.length})
                  </h3>
                </div>
              </div>
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {planReport.droppedStops.map((drop, idx) => (
                  <div
                    key={`${drop.venueId}-${idx}`}
                    className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/30 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-200 block truncate">
                        {drop.venueName}
                      </span>
                      <span className="text-amber-300">{drop.reason}</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 flex-shrink-0">
                      Day {drop.dayNumber}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* GROUP CHAT & PLACE VOTES */}
          <div className="glass-panel p-4 sm:p-5 rounded-2xl border-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                <h3 className="font-display font-bold text-sm text-slate-100">
                  Group Chat & Place Votes
                </h3>
              </div>
              <span className="text-[10px] text-slate-500">
                {travelers.length} co-travelers
              </span>
            </div>

            {/* Group Proposal Card */}
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">
                  Pending Place Vote
                </span>
                <span className="text-xs font-mono font-bold text-slate-300">
                  {proposal.votesFor} of {proposal.totalVotes} Approved
                </span>
              </div>

              <div>
                <h4 className="font-bold text-xs text-slate-100">{proposal.title}</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">{proposal.description}</p>
              </div>

              <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-400 h-full transition-all duration-300"
                  style={{ width: `${(proposal.votesFor / proposal.totalVotes) * 100}%` }}
                ></div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => voteProposal('approve')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    proposal.userVoted === 'approve'
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-800 hover:bg-slate-750 text-emerald-300 border border-emerald-900/60'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>
                    Approve ({proposal.votesFor}/{proposal.totalVotes})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => voteProposal('reject')}
                  className={`py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    proposal.userVoted === 'reject'
                      ? 'bg-red-500 text-white'
                      : 'bg-slate-800 hover:bg-slate-750 text-slate-400 border border-slate-750'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </div>
            </div>

            {/* Chat Messages */}
            <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2 text-xs ${
                    msg.isCurrentUser ? 'flex-row-reverse' : ''
                  }`}
                >
                  {typeof msg.avatar === 'string' && msg.avatar.startsWith('http') ? (
                    <img
                      src={msg.avatar}
                      alt={msg.sender}
                      className="w-6 h-6 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center flex-shrink-0 text-xs">
                      {msg.avatar}
                    </div>
                  )}

                  <div
                    className={`p-2.5 rounded-xl max-w-[85%] ${
                      msg.sender.includes('AI')
                        ? 'bg-rose-950/40 border border-rose-800/50 text-rose-200'
                        : msg.isCurrentUser
                        ? 'bg-gradient-to-r from-rose-500 to-peach-500 text-white font-medium'
                        : 'bg-slate-900 border border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="text-[10px] opacity-70 mb-0.5 font-bold">{msg.sender}</div>
                    <p className="leading-relaxed">{msg.text}</p>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendMessage} className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask AI or chat with group..."
                className="flex-1 ios-input px-3 py-2 text-xs text-slate-100 placeholder-slate-500"
              />
              <button
                type="submit"
                className="w-8 h-8 rounded-full ios-btn-primary text-white flex items-center justify-center transition-all flex-shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
