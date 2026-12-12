import React from 'react';
import { useTrip } from '../../context/TripContext';
import { Sparkles, ArrowRight, Bookmark } from 'lucide-react';

export const LandingAuthScreen: React.FC = () => {
  const { setCurrentScreen, setIsSavedTripsOpen } = useTrip();

  return (
    <div className="relative min-h-[calc(100vh-4rem)] overflow-hidden pb-16 flex flex-col justify-center">
      {/* Background Twilight Horizon Glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-6xl h-[520px] bg-gradient-to-b from-rose-500/20 via-peach-500/10 to-transparent blur-[120px] pointer-events-none"></div>
      <div className="absolute top-1/4 right-0 w-[450px] h-[350px] bg-gradient-to-br from-amber-500/15 to-rose-500/10 blur-[100px] pointer-events-none"></div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 relative z-10 space-y-8 w-full text-center">
        {/* Top Mini Badge */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900/80 border border-rose-500/30 text-xs text-rose-300 shadow-glow-sunset backdrop-blur-md">
            <Sparkles className="w-3.5 h-3.5 text-rose-400" />
            <span className="font-semibold">AI-Powered Travel Planning</span>
            <span className="text-slate-600">•</span>
            <span className="text-slate-300">Fast, easy & stress-free</span>
          </div>
        </div>

        {/* HERO SECTION */}
        <div className="space-y-6">
          <h1 className="font-display font-black text-3xl sm:text-5xl lg:text-6xl tracking-tight text-slate-100 leading-[1.12]">
            Your AI trip planner with{' '}
            <span className="bg-gradient-to-r from-rose-400 via-peach-400 to-amber-300 bg-clip-text text-transparent">
              zero stress
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300 max-w-2xl mx-auto font-normal leading-relaxed">
            Enter any city, budget, and pace to build a verified day-by-day route powered by OpenStreetMap and our autonomous planning engine.
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => setCurrentScreen('intake')}
              className="w-full sm:w-auto px-8 py-3.5 rounded-full ios-btn-primary text-white font-bold text-sm flex items-center justify-center gap-2"
            >
              <span>Start Planning Free</span>
              <ArrowRight className="w-4 h-4 text-white" />
            </button>

            <button
              type="button"
              onClick={() => setIsSavedTripsOpen(true)}
              className="w-full sm:w-auto px-6 py-3.5 rounded-full ios-btn-secondary text-slate-200 font-semibold text-sm flex items-center justify-center gap-2"
            >
              <Bookmark className="w-4 h-4 text-peach-400" />
              <span>Load Preset City</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
