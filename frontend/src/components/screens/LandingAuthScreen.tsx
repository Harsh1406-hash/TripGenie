import React from 'react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import { useTrip } from '../../context/TripContext';

export const LandingAuthScreen: React.FC = () => {
  const { setCurrentScreen } = useTrip();

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-20 sm:py-28 text-center">
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs text-[#E5E5EA] mb-6">
        <Sparkles className="w-3.5 h-3.5 text-[#FF385C]" />
        <span>Intelligent Itinerary Optimization Engine</span>
      </div>

      <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white mb-5 leading-tight">
        Plan realistic, budget-safe trips in seconds.
      </h1>

      <p className="text-base sm:text-lg text-[#A1A1A6] max-w-2xl mx-auto mb-10">
        TripGenie clusters nearby attractions by district, audits opening hours and meal windows,
        and optimizes your itinerary budget automatically.
      </p>

      <div className="flex items-center justify-center">
        <button
          onClick={() => setCurrentScreen('intake')}
          className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-r from-[#FF385C] to-[#E61E4D] text-white font-semibold shadow-xl shadow-[#FF385C]/30 hover:opacity-95 transition-all"
        >
          <Compass className="w-4 h-4" />
          <span>Start Planning Free</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};
