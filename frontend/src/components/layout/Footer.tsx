import React from 'react';
import { Compass } from 'lucide-react';
import { useTrip } from '../../context/TripContext';
import type { ScreenType } from '../../types/trip';

const FOOTER_LINKS: Array<{ id: ScreenType; label: string }> = [
  { id: 'intake', label: 'Plan Trip' },
  { id: 'studio', label: 'Studio' },
  { id: 'live', label: 'Live Guide' },
  { id: 'dossier', label: 'Travel Pass' },
];

export const Footer: React.FC = () => {
  const { setCurrentScreen } = useTrip();

  return (
    <footer className="border-t border-white/10 bg-[#08080A] py-8 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8E8E93]">
        <div className="flex items-center gap-2 text-[#A1A1A6]">
          <Compass className="w-4 h-4 text-[#FF385C]" />
          <span>TripGenie — Spatial Clustering & Budget-Aware Travel Planner</span>
        </div>
        <div className="flex items-center gap-4">
          {FOOTER_LINKS.map((link) => (
            <button
              key={link.id}
              onClick={() => setCurrentScreen(link.id)}
              className="hover:text-white transition-colors"
            >
              {link.label}
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
};
