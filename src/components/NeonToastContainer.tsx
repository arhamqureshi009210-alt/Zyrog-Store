import React, { useEffect, useState } from 'react';
import { toastService, ToastMessage } from '../utils/toast';
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export const NeonToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    return toastService.subscribe((list) => {
      setToasts(list);
    });
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[999999] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none no-print">
      {toasts.map((toast) => {
        let cardStyle = 'bg-[#1d0b11] border-[#ff8fa3]/40 text-[#fff0f3]';
        let icon = <Info className="w-4 h-4 text-[#ff8fa3] shrink-0" />;

        if (toast.type === 'success') {
          cardStyle = 'bg-[#10261d] border-emerald-500/40 text-emerald-50';
          icon = <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
        } else if (toast.type === 'warning') {
          cardStyle = 'bg-[#2e1019] border-[#ffb3c1]/50 text-[#fff0f3]';
          icon = <AlertTriangle className="w-4 h-4 text-[#ffb3c1] shrink-0" />;
        } else if (toast.type === 'error') {
          cardStyle = 'bg-[#3d0a1a] border-[#ff4d6d]/60 text-[#fff0f3]';
          icon = <AlertCircle className="w-4 h-4 text-[#ff758f] shrink-0" />;
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto border p-3.5 flex items-start gap-3 shadow-xl transition-all duration-200 ${cardStyle}`}
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-xs tracking-wide">{toast.title}</div>
              {toast.message && (
                <div className="text-[11px] opacity-85 mt-0.5 leading-snug">{toast.message}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => toastService.remove(toast.id)}
              className="opacity-70 hover:opacity-100 p-0.5 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
