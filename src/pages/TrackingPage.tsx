import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.tsx';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import StatusBadge from '../components/StatusBadge.tsx';
import StatusTracker from '../components/StatusTracker.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { DONATION_STATUSES, type DonationItem, type DonationStatus } from '../shared/types.ts';
import { formatDateTime } from '../utils/format.ts';

export default function TrackingPage() {
  const { authFetch, profile } = useAuth();
  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<'mine' | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | DonationStatus>('All');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/donations');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load tracking records.');
      setDonations(data.donations ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load tracking records.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = donations.filter((d) => {
    if (statusFilter !== 'All' && d.status !== statusFilter) return false;
    if (scope === 'mine' && profile) {
      return (
        d.donorId === profile.id ||
        Boolean(d.myRequest) ||
        d.pickup?.volunteerUserId === profile.id
      );
    }
    return true;
  });

  return (
    <DashboardLayout
      title="Donation Tracking"
      subtitle="Follow every listing from Available through Completed delivery"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#F1EFE7] p-1">
            {(
              [
                ['all', 'All records'],
                ['mine', 'My activity'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setScope(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  scope === key
                    ? 'bg-white text-[#162019] shadow-xs'
                    : 'text-[#4B584E] hover:text-[#162019]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#F1EFE7] p-1">
            {(['All', ...DONATION_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-white text-[#162019] shadow-xs'
                    : 'text-[#4B584E] hover:text-[#162019]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-[#F3D0CD] bg-[#FEF3F2] px-5 py-4 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-14">
            <LoadingSpinner label="Loading timelines..." />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
            <p className="font-display text-base font-semibold text-[#162019]">
              No donations match this view
            </p>
            <p className="mt-1 text-sm text-[#4B584E]">
              Try switching to All records or clearing the status filter.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-[#E5E2D8] bg-white p-6 space-y-5"
              >
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div>
                    <Link
                      to={`/donations/${d.id}`}
                      className="font-display text-base font-bold text-[#162019] hover:text-[#1B5E3A]"
                    >
                      {d.foodName}
                    </Link>
                    <p className="mt-0.5 text-xs text-[#647167]">
                      {d.donorName}
                      <span aria-hidden="true" className="mx-1.5">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[#162019]">
                        {d.quantityServings} {d.quantityUnit}
                      </span>
                      {d.acceptedRequest && ` · NGO: ${d.acceptedRequest.ngoName}`}
                      {d.pickup && ` · Volunteer: ${d.pickup.volunteerName}`}
                      {d.isSample && ' · Sample listing'}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-xs tabular-nums text-[#647167]">
                      Due {formatDateTime(d.collectionDeadline)}
                    </span>
                    <StatusBadge status={d.status} />
                  </div>
                </div>
                <StatusTracker status={d.status} />
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
