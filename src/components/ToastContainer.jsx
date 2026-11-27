import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isInfo = toast.type === 'info';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-2xl border shadow-card backdrop-blur-md transition-all duration-200 ${
              isError
                ? 'bg-[#1C1B2B]/95 border-[#F87171]/40 text-[#F8FAFC]'
                : isInfo
                ? 'bg-[#1C1B2B]/95 border-[#8B5CF6]/40 text-[#F8FAFC]'
                : 'bg-[#1C1B2B]/95 border-[#22C55E]/40 text-[#F8FAFC]'
            }`}
          >
            {isError ? (
              <AlertCircle className="w-5 h-5 text-[#F87171] shrink-0 mt-0.5" />
            ) : isInfo ? (
              <Info className="w-5 h-5 text-[#8B5CF6] shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[#22C55E] shrink-0 mt-0.5" />
            )}
            <p className="text-sm font-medium flex-1 leading-snug">{toast.message}</p>
            <button
              onClick={() => dismissToast(toast.id)}
              className="text-[#A1A1AA] hover:text-white transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
