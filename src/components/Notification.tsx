import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useNotification } from '../context/NotificationContext.tsx';

export default function Notification() {
  const { items, dismiss } = useNotification();

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 pointer-events-none"
    >
      {items.map((item) => {
        const icon =
          item.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B5E3A] mt-0.5" />
          ) : item.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-[#B42318] mt-0.5" />
          ) : (
            <Info className="h-4 w-4 shrink-0 text-[#1D5B79] mt-0.5" />
          );

        return (
          <div
            key={item.id}
            role={item.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#E5E2D8] bg-white p-4 shadow-md transition-all"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#162019]">{item.title}</p>
              {item.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-[#4B584E]">
                  {item.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-[#647167] hover:bg-[#F1EFE7] hover:text-[#162019] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
