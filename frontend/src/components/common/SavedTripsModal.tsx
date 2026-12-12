import React from 'react';
import { useTrip } from '../../context/TripContext';
import { savedTripsList } from '../../data/mockData';
import { X, Calendar, Users, Wallet, ArrowRight, Bookmark } from 'lucide-react';

export const SavedTripsModal: React.FC = () => {
  const {
    isSavedTripsOpen,
    setIsSavedTripsOpen,
    generateLivePlan,
    isGeneratingPlan,
  } = useTrip();

  if (!isSavedTripsOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xl animate-fade-in">
      <div className="relative w-full max-w-2xl ios-card-elevated rounded-[28px] overflow-hidden flex flex-col max-h-[85vh] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10 bg-white/[0.04]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <Bookmark className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-white">Preset City Templates</h3>
              <p className="text-xs text-white/50">Select a city to generate a live backend itinerary</p>
            </div>
          </div>
          <button
            onClick={() => setIsSavedTripsOpen(false)}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition-all active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Trips List */}
        <div className="p-5 overflow-y-auto space-y-4">
          {savedTripsList.map((trip) => (
            <div
              key={trip.id}
              className="group p-4 rounded-2xl border ios-subcard hover:border-white/20 transition-all"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <img
                    src={trip.coverImage}
                    alt={trip.title}
                    className="w-16 h-16 rounded-2xl object-cover border border-white/10 flex-shrink-0 shadow-md"
                  />
                  <div>
                    <h4 className="font-semibold text-sm text-white group-hover:text-rose-300 transition-colors">
                      {trip.title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-white/60 mt-1.5">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-white/40" />
                        {trip.dates} ({trip.durationDays}d)
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-white/40" />
                        {trip.members} Travelers
                      </span>
                      <span className="flex items-center gap-1">
                        <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                        {trip.budgetLabel}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {trip.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="text-[10px] px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-white/70"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  disabled={isGeneratingPlan}
                  onClick={async () => {
                    setIsSavedTripsOpen(false);
                    await generateLivePlan({
                      destination: trip.destination,
                      dates: trip.dates,
                      durationDays: trip.durationDays,
                      budget: trip.budget,
                    });
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all active:scale-95 ios-btn-primary disabled:opacity-60"
                >
                  <span>Generate Plan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
