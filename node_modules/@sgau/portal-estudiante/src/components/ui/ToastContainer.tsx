import React from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useToastStore, type ToastType } from '../../store/toastStore';

const styles: Record<ToastType, { border: string; icon: React.ReactNode }> = {
  success: {
    border: 'border-emerald-400/50',
    icon: <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />,
  },
  error: {
    border: 'border-rose-400/50',
    icon: <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />,
  },
  warning: {
    border: 'border-amber-400/50',
    icon: <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />,
  },
  info: {
    border: 'border-[#D4AF37]/50',
    icon: <Info className="w-5 h-5 text-[#D4AF37] shrink-0" />,
  },
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[70] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const cfg = styles[t.type];
        return (
          <div
            key={t.id}
            className={`pointer-events-auto bg-[#0A2540] text-white px-4 py-3 rounded-xl shadow-2xl border ${cfg.border} flex items-center gap-3 transition-all`}
          >
            {cfg.icon}
            <span className="text-xs font-medium flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-white p-0.5 rounded transition-colors"
              aria-label="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
