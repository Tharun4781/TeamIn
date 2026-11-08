import React from 'react';
import { X, CheckCircle2, Award, Info, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 space-y-3 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        let bg = 'bg-[#FFE600]';
        let icon = <Info className="w-5 h-5 text-black stroke-[2.5]" />;

        if (toast.type === 'success') {
          bg = 'bg-[#A3E635]';
          icon = <CheckCircle2 className="w-5 h-5 text-black stroke-[2.5]" />;
        } else if (toast.type === 'purple') {
          bg = 'bg-[#C084FC]';
          icon = <Award className="w-5 h-5 text-black stroke-[2.5]" />;
        } else if (toast.type === 'warning') {
          bg = 'bg-[#FB7185]';
          icon = <AlertTriangle className="w-5 h-5 text-black stroke-[2.5]" />;
        }

        return (
          <div
            key={toast.id}
            className={`${bg} border-3 border-black shadow-[5px_5px_0px_0px_#000000] p-3.5 pointer-events-auto transition-all animate-bounce-in flex items-start gap-3`}
          >
            <div className="shrink-0 mt-0.5">{icon}</div>

            <div className="flex-1 min-w-0">
              <h4 className="font-black text-sm text-black leading-tight">
                {toast.title}
              </h4>
              <p className="text-xs font-mono text-neutral-900 mt-0.5 font-medium leading-normal">
                {toast.message}
              </p>
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 hover:bg-black/10 border border-transparent hover:border-black transition-all shrink-0"
            >
              <X className="w-4 h-4 text-black stroke-[2.5]" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
