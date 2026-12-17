import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  fullPage?: boolean;
}

export default function LoadingSpinner({
  label = 'Loading...',
  size = 'md',
  fullPage = false,
}: LoadingSpinnerProps) {
  const iconClass =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-7 w-7' : 'h-5 w-5';

  const content = (
    <div className="inline-flex items-center gap-2.5 text-sm text-[#4B584E]" role="status">
      <Loader2 className={`${iconClass} animate-spin text-[#1B5E3A]`} />
      <span>{label}</span>
    </div>
  );

  if (fullPage) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">
        {content}
      </div>
    );
  }

  return content;
}

export function DonationCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[#E5E2D8] bg-white">
      <div className="aspect-[4/3] w-full animate-pulse bg-[#F1EFE7]" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="h-3 w-36 animate-pulse rounded bg-[#F1EFE7]" />
        <div className="h-5 w-3/4 animate-pulse rounded bg-[#F1EFE7]" />
        <div className="h-4 w-full animate-pulse rounded bg-[#F1EFE7]" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-[#F1EFE7]" />
        <div className="mt-auto flex items-center justify-between border-t border-[#E5E2D8] pt-3">
          <div className="h-3.5 w-24 animate-pulse rounded bg-[#F1EFE7]" />
          <div className="h-3.5 w-20 animate-pulse rounded bg-[#F1EFE7]" />
        </div>
      </div>
    </div>
  );
}
