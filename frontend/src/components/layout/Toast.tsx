import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useTrip } from '../../context/TripContext';

export const Toast: React.FC = () => {
  const { toast } = useTrip();
  if (!toast) return null;

  const Icon =
    toast.type === 'error'
      ? AlertTriangle
      : toast.type === 'info'
        ? Info
        : CheckCircle2;

  const tone =
    toast.type === 'error'
      ? 'border-[#FF453A]/40 bg-[#FF453A]/15 text-[#FFD2CF]'
      : toast.type === 'info'
        ? 'border-[#0A84FF]/40 bg-[#0A84FF]/15 text-[#D6EBFF]'
        : 'border-[#30D158]/40 bg-[#30D158]/15 text-[#D7F9E1]';

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <div className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-2xl text-sm ${tone}`}>
        <Icon className="w-4 h-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
};
