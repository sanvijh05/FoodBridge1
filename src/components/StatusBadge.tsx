import {
  CheckCircle2,
  CircleCheck,
  Clock,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import type { DonationStatus, PickupStatus, RequestStatus } from '../shared/types.ts';

type AnyStatus = DonationStatus | RequestStatus | PickupStatus;

interface StatusBadgeProps {
  status: AnyStatus;
  className?: string;
}

const STATUS_META: Record<
  AnyStatus,
  { color: string; label: string; Icon: typeof Package }
> = {
  Available: { color: 'text-[#1B5E3A]', label: 'Available', Icon: Package },
  Requested: { color: 'text-[#9A6700]', label: 'Requested', Icon: Clock },
  Accepted: { color: 'text-[#1D5B79]', label: 'Accepted', Icon: CircleCheck },
  Collected: { color: 'text-[#3F6212]', label: 'Collected', Icon: Truck },
  Completed: { color: 'text-[#14482C]', label: 'Completed', Icon: CheckCircle2 },
  Pending: { color: 'text-[#9A6700]', label: 'Pending review', Icon: Clock },
  Declined: { color: 'text-[#B42318]', label: 'Declined', Icon: XCircle },
  Cancelled: { color: 'text-[#647167]', label: 'Cancelled', Icon: XCircle },
  Assigned: { color: 'text-[#1D5B79]', label: 'Assigned', Icon: Truck },
};

export default function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? {
    color: 'text-[#4B584E]',
    label: status,
    Icon: Package,
  };
  const { Icon } = meta;

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${meta.color} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </span>
  );
}
