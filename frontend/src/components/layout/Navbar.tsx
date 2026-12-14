import React from 'react';
import { Compass } from 'lucide-react';
import { useTrip } from '../../context/TripContext';
import type { ScreenType } from '../../types/trip';

const NAV_ITEMS: Array<{ id: ScreenType; label: string }> = [
  { id: 'landing', label: 'Home' },
  { id: 'intake', label: 'Plan Trip' },
  { id: 'studio', label: 'Studio' },
  { id: 'live', label: 'Live Guide' },
  { id: 'dossier', label: 'Travel Pass' },
];

export const Navbar: React.FC = () => {
  const { currentScreen, setCurrentScreen } = useTrip();

  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-white/10 bg-[#08080A]/80 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          onClick={() => setCurrentScreen('landing')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FF385C] to-[#E61E4D] flex items-center justify-center shadow-lg shadow-[#FF385C]/25">
            <Compass className="w-4 h-4 text-white" />
          </span>
          <span className="font-semibold tracking-tight text-white">TripGenie</span>
        </button>

        <nav className="flex items-center gap-1 overflow-x-auto ios-pill-container p-1 rounded-full">
          {NAV_ITEMS.map((item) => {
            const active = currentScreen === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentScreen(item.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  active
                    ? 'bg-white/15 text-white shadow-sm'
                    : 'text-[#A1A1A6] hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
