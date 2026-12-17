import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import DashboardCard from '../components/DashboardCard.tsx';
import DashboardLayout from '../components/DashboardLayout.tsx';
import ImpactSummaryPanel from '../components/ImpactSummaryPanel.tsx';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import StatusBadge from '../components/StatusBadge.tsx';
import StatusTracker from '../components/StatusTracker.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import type { DonationItem } from '../shared/types.ts';
import { formatDateTime, formatNumber } from '../utils/format.ts';

export default function VolunteerDashboard() {
  const { authFetch, profile } = useAuth();
  const { notify } = useNotification();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab =
    searchParams.get('tab') === 'active'
      ? 'active'
      : searchParams.get('tab') === 'completed'
        ? 'completed'
        : 'available';

  const [tab, setTab] = useState<'available' | 'active' | 'completed'>(initialTab);
  const [availablePickups, setAvailablePickups] = useState<DonationItem[]>([]);
  const [myPickups, setMyPickups] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/pickups');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load pickup tasks.');
      setAvailablePickups(data.availablePickups ?? []);
      setMyPickups(data.myPickups ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load pickup queue.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const switchTab = (next: 'available' | 'active' | 'completed') => {
    setTab(next);
    const copy = new URLSearchParams(searchParams);
    copy.set('tab', next);
    setSearchParams(copy, { replace: true });
  };

  const handleAccept = async (donationId: number) => {
    setBusyId(donationId);
    try {
      const res = await authFetch('/api/pickups', {
        method: 'POST',
        body: JSON.stringify({ donationId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not accept pickup.');
      notify('success', 'Pickup accepted', 'This task has been added to your active pickups.');
      await loadWorkspace();
      switchTab('active');
    } catch (err: unknown) {
      notify(
        'error',
        'Could not accept',
        err instanceof Error ? err.message : 'Unable to claim pickup task.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleAdvance = async (pickupId: number, nextStatus: 'Collected' | 'Completed') => {
    setBusyId(pickupId);
    try {
      const res = await authFetch(`/api/pickups/${pickupId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status.');
      notify(
        'success',
        nextStatus === 'Collected' ? 'Marked as collected' : 'Delivery completed',
        nextStatus === 'Collected'
          ? 'Head to the receiving NGO and mark completed upon handoff.'
          : 'Thank you for completing this rescue delivery.',
      );
      await loadWorkspace();
    } catch (err: unknown) {
      notify(
        'error',
        'Update failed',
        err instanceof Error ? err.message : 'Unable to update pickup status.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const activePickups = myPickups.filter((d) => d.status !== 'Completed');
  const completedPickups = myPickups.filter((d) => d.status === 'Completed');
  const completedUnits = completedPickups.reduce((acc, d) => acc + d.quantityServings, 0);

  return (
    <DashboardLayout
      title="Volunteer Dashboard"
      subtitle={profile?.location ? `Operating near ${profile.location}` : 'Coordinate food rescue pickups'}
    >
      <div className="space-y-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <DashboardCard
            label="Available pickups"
            value={formatNumber(availablePickups.length)}
            helper="Accepted donations needing transport"
          />
          <DashboardCard
            label="Active tasks"
            value={formatNumber(activePickups.length)}
            helper="Assigned or collected"
          />
          <DashboardCard
            label="Completed tasks"
            value={formatNumber(completedPickups.length)}
            helper="Delivered successfully"
          />
          <DashboardCard
            label="Units delivered"
            value={formatNumber(completedUnits)}
            helper="Across completed pickups"
          />
        </div>

        <ImpactSummaryPanel roleLabel="Volunteer" />

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#F1EFE7] p-1 w-fit">
          {(
            [
              ['available', `Available Pickups (${availablePickups.length})`],
              ['active', `My Active (${activePickups.length})`],
              ['completed', `Completed (${completedPickups.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => switchTab(key)}
              className={`rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'bg-white text-[#162019] shadow-xs'
                  : 'text-[#4B584E] hover:text-[#162019]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-[#F3D0CD] bg-[#FEF3F2] px-5 py-4 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center py-14">
            <LoadingSpinner label="Loading pickup queue..." />
          </div>
        ) : (
          <div className="space-y-4">
            {tab === 'available' &&
              (availablePickups.length === 0 ? (
                <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
                  <p className="font-display text-base font-semibold text-[#162019]">
                    No pickup tasks waiting right now
                  </p>
                  <p className="mt-1 text-sm text-[#4B584E]">
                    Once a donor accepts an NGO request, the pickup appears here automatically.
                  </p>
                </div>
              ) : (
                availablePickups.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-xl border border-[#E5E2D8] bg-white p-6"
                  >
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                      <div className="min-w-0 space-y-1.5">
                        <p className="text-xs text-[#647167]">
                          {d.category}
                          <span aria-hidden="true" className="mx-1.5">
                            ·
                          </span>
                          <span className="font-mono tabular-nums text-[#162019]">
                            {d.quantityServings} {d.quantityUnit}
                          </span>
                          {d.isSample && ' · Sample listing'}
                        </p>
                        <Link
                          to={`/donations/${d.id}`}
                          className="block font-display text-lg font-bold text-[#162019] hover:text-[#1B5E3A]"
                        >
                          {d.foodName}
                        </Link>
                        <div className="pt-2 grid gap-2 text-sm text-[#4B584E] sm:grid-cols-2 sm:gap-6">
                          <div>
                            <p className="text-xs font-semibold text-[#162019]">Pickup from</p>
                            <p className="mt-0.5">{d.donorName}</p>
                            <p className="text-xs text-[#647167]">{d.pickupLocation}</p>
                            {d.contactInfo && (
                              <p className="mt-0.5 text-xs text-[#162019]">{d.contactInfo}</p>
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#162019]">Deliver to</p>
                            <p className="mt-0.5">
                              {d.acceptedRequest?.ngoName || 'Confirmed NGO partner'}
                            </p>
                            <p className="text-xs text-[#647167]">
                              {d.acceptedRequest?.ngoLocation || 'Coordinate upon acceptance'}
                            </p>
                            {d.acceptedRequest?.ngoPhone && (
                              <p className="mt-0.5 text-xs text-[#162019]">
                                {d.acceptedRequest.ngoPhone}
                              </p>
                            )}
                          </div>
                        </div>
                        <p className="pt-2 text-xs text-[#647167]">
                          Collect by{' '}
                          <span className="font-mono tabular-nums text-[#162019]">
                            {formatDateTime(d.collectionDeadline)}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                        <button
                          type="button"
                          disabled={busyId === d.id}
                          onClick={() => handleAccept(d.id)}
                          className="h-10 rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60 whitespace-nowrap"
                        >
                          {busyId === d.id ? 'Accepting...' : 'Accept pickup'}
                        </button>
                        <Link
                          to={`/donations/${d.id}`}
                          className="text-xs font-semibold text-[#4B584E] hover:text-[#162019] hover:underline"
                        >
                          View details
                        </Link>
                      </div>
                    </div>
                  </div>
                ))
              ))}

            {tab === 'active' &&
              (activePickups.length === 0 ? (
                <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
                  <p className="font-display text-base font-semibold text-[#162019]">
                    You have no active pickups
                  </p>
                  <p className="mt-1 text-sm text-[#4B584E]">
                    Check the Available Pickups tab to accept a confirmed rescue task.
                  </p>
                </div>
              ) : (
                activePickups.map((d) => {
                  const pickup = d.pickup!;
                  const isBusy = busyId === pickup.id;
                  return (
                    <div
                      key={d.id}
                      className="rounded-xl border border-[#E5E2D8] bg-white p-6 space-y-5"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div>
                          <div className="flex items-center gap-3">
                            <Link
                              to={`/donations/${d.id}`}
                              className="font-display text-lg font-bold text-[#162019] hover:text-[#1B5E3A]"
                            >
                              {d.foodName}
                            </Link>
                            <StatusBadge status={d.status} />
                          </div>
                          <p className="mt-1 text-xs text-[#647167]">
                            {d.quantityServings} {d.quantityUnit} · Pickup: {d.pickupLocation}
                          </p>
                          <p className="mt-0.5 text-xs text-[#647167]">
                            Drop-off: {pickup.dropoffLocation}
                          </p>
                          {d.contactInfo && (
                            <p className="mt-1 text-xs text-[#162019]">
                              Donor contact: {d.contactInfo}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {pickup.status === 'Assigned' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvance(pickup.id, 'Collected')}
                              className="h-10 rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60 whitespace-nowrap"
                            >
                              {isBusy ? 'Updating...' : 'Mark Collected'}
                            </button>
                          )}
                          {pickup.status === 'Collected' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleAdvance(pickup.id, 'Completed')}
                              className="h-10 rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60 whitespace-nowrap"
                            >
                              {isBusy ? 'Updating...' : 'Mark Completed'}
                            </button>
                          )}
                        </div>
                      </div>
                      <StatusTracker status={d.status} compact />
                    </div>
                  );
                })
              ))}

            {tab === 'completed' &&
              (completedPickups.length === 0 ? (
                <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
                  <p className="font-display text-base font-semibold text-[#162019]">
                    No completed pickups yet
                  </p>
                  <p className="mt-1 text-sm text-[#4B584E]">
                    Deliveries you complete will be logged here with timestamps.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#E5E2D8] bg-white divide-y divide-[#E5E2D8]">
                  {completedPickups.map((d) => (
                    <div
                      key={d.id}
                      className="flex flex-col justify-between gap-3 p-6 sm:flex-row sm:items-center"
                    >
                      <div>
                        <Link
                          to={`/donations/${d.id}`}
                          className="font-display text-base font-bold text-[#162019] hover:text-[#1B5E3A]"
                        >
                          {d.foodName}
                        </Link>
                        <p className="mt-0.5 text-xs text-[#647167]">
                          {d.quantityServings} {d.quantityUnit} · {d.pickup?.dropoffLocation}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span className="font-mono tabular-nums text-[#647167]">
                          {formatDateTime(d.pickup?.completedAt)}
                        </span>
                        <StatusBadge status="Completed" />
                      </div>
                    </div>
                  ))}
                </div>
              ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
