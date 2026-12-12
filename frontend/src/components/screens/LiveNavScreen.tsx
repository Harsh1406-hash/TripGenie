import React from 'react';
import { Navigation, HardDriveDownload } from 'lucide-react';

export const LiveNavScreen: React.FC = () => {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16 animate-fade-in">
      <div className="ios-card-elevated p-8 sm:p-10 text-center space-y-6">
        <div className="space-y-2">
          <span className="text-xs text-rose-400 font-semibold tracking-wide uppercase">
            Navigation Modes
          </span>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-100">
            Live Guide & Offline Export
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
            Dual navigation interface options (online Google Maps and offline GPX/KML package).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => {}}
            className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-peach-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-glow-sunset cursor-pointer"
          >
            <Navigation className="w-4 h-4 text-white" />
            <span>View in Google Maps</span>
          </button>

          <button
            type="button"
            onClick={() => {}}
            className="p-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <HardDriveDownload className="w-4 h-4 text-peach-400" />
            <span>Download Offline Package (.GPX)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
