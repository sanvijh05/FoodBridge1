import { Check } from 'lucide-react';
import { DONATION_STATUSES, type DonationStatus } from '../shared/types.ts';

interface StatusTrackerProps {
  status: DonationStatus;
  compact?: boolean;
}

export default function StatusTracker({ status, compact = false }: StatusTrackerProps) {
  const currentIndex = DONATION_STATUSES.indexOf(status);

  return (
    <div aria-label={`Donation progress: ${status}`} className="w-full">
      <ol className="grid grid-cols-5 gap-2">
        {DONATION_STATUSES.map((step, index) => {
          const isCompleted = index < currentIndex || status === 'Completed';
          const isCurrent = index === currentIndex && status !== 'Completed';

          return (
            <li key={step} className="flex flex-col gap-2 min-w-0">
              <div className="flex items-center">
                <div
                  className={`flex shrink-0 items-center justify-center rounded-full border transition-colors ${
                    compact ? 'h-5 w-5' : 'h-6 w-6'
                  } ${
                    isCompleted
                      ? 'border-[#1B5E3A] bg-[#1B5E3A] text-white'
                      : isCurrent
                        ? 'border-[#1B5E3A] bg-white text-[#1B5E3A]'
                        : 'border-[#D4CFC1] bg-[#F8F7F2] text-[#647167]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
                  ) : (
                    <span className="font-mono text-[11px] font-medium tabular-nums">
                      {index + 1}
                    </span>
                  )}
                </div>
                {index < DONATION_STATUSES.length - 1 && (
                  <div
                    className={`ml-2 h-[1.5px] flex-1 transition-colors ${
                      index < currentIndex ? 'bg-[#1B5E3A]' : 'bg-[#E5E2D8]'
                    }`}
                  />
                )}
              </div>
              <span
                className={`truncate text-xs ${
                  isCurrent
                    ? 'font-semibold text-[#162019]'
                    : isCompleted
                      ? 'font-medium text-[#1B5E3A]'
                      : 'text-[#647167]'
                }`}
              >
                {step}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
