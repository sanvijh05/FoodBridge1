import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { DonationItem } from '../shared/types.ts';
import { formatDateTime, getDeadlineUrgency } from '../utils/format.ts';
import FoodImage from './FoodImage.tsx';
import StatusBadge from './StatusBadge.tsx';

interface DonationCardProps {
  donation: DonationItem;
  footerAction?: ReactNode;
  showDonor?: boolean;
}

export default function DonationCard({
  donation,
  footerAction,
  showDonor = true,
}: DonationCardProps) {
  const urgency = getDeadlineUrgency(donation.collectionDeadline);

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E2D8] bg-white transition-colors hover:border-[#CBC6B8]">
      <Link
        to={`/donations/${donation.id}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-[#EFECE3]"
      >
        <FoodImage
          src={donation.imageUrl}
          category={donation.category}
          alt={donation.foodName}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#647167]">
          <span className="truncate">
            {donation.category}
            <span aria-hidden="true" className="mx-1.5">
              ·
            </span>
            <span className="font-mono tabular-nums text-[#162019]">
              {donation.quantityServings} {donation.quantityUnit}
            </span>
          </span>
          <StatusBadge status={donation.status} />
        </div>

        <Link
          to={`/donations/${donation.id}`}
          className="mt-2 font-display text-lg font-semibold leading-snug text-[#162019] hover:text-[#1B5E3A] transition-colors line-clamp-1"
        >
          {donation.foodName}
        </Link>

        <p className="mt-1.5 text-sm leading-relaxed text-[#4B584E] line-clamp-2">
          {donation.description}
        </p>

        <div className="mt-4 mb-5 space-y-1 text-xs text-[#4B584E]">
          <p className="truncate">
            <span className="text-[#647167]">Pickup: </span>
            {donation.pickupLocation}
          </p>
          <p className="flex items-center gap-1.5">
            <span className="text-[#647167]">Collect by: </span>
            <span className="font-mono tabular-nums">
              {formatDateTime(donation.collectionDeadline)}
            </span>
            {donation.status !== 'Completed' && (
              <>
                <span aria-hidden="true" className="text-[#647167]">
                  ·
                </span>
                <span className={urgency.isUrgent ? 'font-medium text-[#9A6700]' : 'text-[#647167]'}>
                  {urgency.label}
                </span>
              </>
            )}
          </p>
          {showDonor && (
            <p className="truncate text-[#647167]">
              From {donation.donorName}
              {donation.isSample && (
                <>
                  <span aria-hidden="true" className="mx-1.5">
                    ·
                  </span>
                  <span>Sample listing</span>
                </>
              )}
            </p>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#E5E2D8] pt-4">
          <Link
            to={`/donations/${donation.id}`}
            className="inline-flex items-center gap-1 text-sm font-medium text-[#162019] hover:text-[#1B5E3A] transition-colors whitespace-nowrap"
          >
            <span>View details</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          {footerAction}
        </div>
      </div>
    </article>
  );
}
