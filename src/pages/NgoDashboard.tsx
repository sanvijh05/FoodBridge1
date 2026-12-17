import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardCard from '../components/DashboardCard.tsx';
import DashboardLayout from '../components/DashboardLayout.tsx';
import DonationCard from '../components/DonationCard.tsx';
import FilterSection from '../components/FilterSection.tsx';
import ImpactSummaryPanel from '../components/ImpactSummaryPanel.tsx';
import { DonationCardSkeleton } from '../components/LoadingSpinner.tsx';
import SearchBar from '../components/SearchBar.tsx';
import StatusBadge from '../components/StatusBadge.tsx';
import StatusTracker from '../components/StatusTracker.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import type { DonationItem } from '../shared/types.ts';
import { formatDateTime, formatNumber } from '../utils/format.ts';

export default function NgoDashboard() {
  const { authFetch, profile } = useAuth();
  const { notify } = useNotification();

  const [tab, setTab] = useState<'available' | 'requests' | 'tracking'>('available');
  const [available, setAvailable] = useState<DonationItem[]>([]);
  const [myRequests, setMyRequests] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [location, setLocation] = useState('');
  const [minQuantity, setMinQuantity] = useState('');
  const [recordType, setRecordType] = useState<'all' | 'live' | 'sample'>('all');

  const [requestTarget, setRequestTarget] = useState<DonationItem | null>(null);
  const [requestMessage, setRequestMessage] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'All') params.set('category', category);
      if (location.trim()) params.set('location', location.trim());
      if (minQuantity) params.set('minQuantity', minQuantity);
      if (recordType !== 'all') params.set('recordType', recordType);

      const [allRes, mineRes] = await Promise.all([
        authFetch(`/api/donations?${params.toString()}`),
        authFetch('/api/requests/mine'),
      ]);
      const allData = await allRes.json();
      const mineData = await mineRes.json();
      if (!allRes.ok) throw new Error(allData.error || 'Unable to load available donations.');
      if (!mineRes.ok) throw new Error(mineData.error || 'Unable to load your requests.');

      const openItems = ((allData.donations ?? []) as DonationItem[]).filter(
        (d) => d.status === 'Available' || d.status === 'Requested',
      );
      setAvailable(openItems);
      setMyRequests(mineData.donations ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [authFetch, search, category, location, minQuantity, recordType]);

  useEffect(() => {
    const timer = window.setTimeout(loadData, 160);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  const handleSubmitRequest = async () => {
    if (!requestTarget) return;
    setSubmittingReq(true);
    try {
      const res = await authFetch(`/api/donations/${requestTarget.id}/request`, {
        method: 'POST',
        body: JSON.stringify({ message: requestMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send request.');
      notify('success', 'Request submitted', `Sent to ${requestTarget.donorName} for review.`);
      setRequestTarget(null);
      setRequestMessage('');
      await loadData();
    } catch (err: unknown) {
      notify(
        'error',
        'Request failed',
        err instanceof Error ? err.message : 'Unable to submit request.',
      );
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleCancelRequest = async (requestId: number) => {
    try {
      const res = await authFetch(`/api/requests/${requestId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel request.');
      notify('info', 'Request cancelled', 'The listing has been updated.');
      await loadData();
    } catch (err: unknown) {
      notify(
        'error',
        'Cancel failed',
        err instanceof Error ? err.message : 'Unable to cancel request.',
      );
    }
  };

  const pendingCount = myRequests.filter((d) => d.myRequest?.status === 'Pending').length;
  const acceptedCount = myRequests.filter(
    (d) => d.myRequest?.status === 'Accepted' && d.status !== 'Completed',
  ).length;
  const completedCount = myRequests.filter(
    (d) => d.myRequest?.status === 'Accepted' && d.status === 'Completed',
  ).length;

  const hasFilters = Boolean(
    search.trim() || category !== 'All' || location.trim() || minQuantity || recordType !== 'all',
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setLocation('');
    setMinQuantity('');
    setRecordType('all');
  };

  const acceptedForTracking = myRequests.filter(
    (d) => d.myRequest?.status === 'Accepted' || d.myRequest?.status === 'Pending',
  );

  return (
    <DashboardLayout
      title="NGO Dashboard"
      subtitle={profile?.ngoProfile?.organizationName || profile?.organizationName || 'Discover and claim surplus food'}
    >
      <div className="space-y-8">
        {!profile?.ngoProfile && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5E2D8] bg-[#E9F2EC] p-5 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-[#162019]">
                Complete your NGO directory profile
              </p>
              <p className="mt-0.5 text-xs text-[#4B584E]">
                Add service areas, preferred categories, and serving capacity so donors can match with your organization.
              </p>
            </div>
            <Link
              to="/profile"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#1B5E3A] px-4 text-xs font-semibold text-white hover:bg-[#14482C] whitespace-nowrap shrink-0"
            >
              Complete profile
            </Link>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <DashboardCard
            label="Open donations"
            value={formatNumber(available.length)}
            helper="Available or accepting requests"
          />
          <DashboardCard
            label="Pending requests"
            value={formatNumber(pendingCount)}
            helper="Awaiting donor confirmation"
          />
          <DashboardCard
            label="Accepted / in transit"
            value={formatNumber(acceptedCount)}
            helper="Scheduled for pickup"
          />
          <DashboardCard
            label="Completed deliveries"
            value={formatNumber(completedCount)}
            helper="Received by your organization"
          />
        </div>

        <ImpactSummaryPanel roleLabel="NGO" />

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#F1EFE7] p-1 self-start w-fit">
          {(
            [
              ['available', `Available Food (${available.length})`],
              ['requests', `My Requests (${myRequests.length})`],
              ['tracking', `Tracking (${acceptedForTracking.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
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

        {tab === 'available' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 rounded-xl border border-[#E5E2D8] bg-white p-4">
              <SearchBar value={search} onChange={setSearch} />
              <FilterSection
                category={category}
                onCategoryChange={setCategory}
                location={location}
                onLocationChange={setLocation}
                minQuantity={minQuantity}
                onMinQuantityChange={setMinQuantity}
                recordType={recordType}
                onRecordTypeChange={setRecordType}
                onReset={resetFilters}
                hasActiveFilters={hasFilters}
              />
            </div>

            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <DonationCardSkeleton />
                <DonationCardSkeleton />
                <DonationCardSkeleton />
              </div>
            ) : available.length === 0 ? (
              <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
                <p className="font-display text-base font-semibold text-[#162019]">
                  No open donations match your filters
                </p>
                <p className="mt-1 text-sm text-[#4B584E]">
                  Check back soon or clear filters to browse all available listings.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {available.map((donation) => (
                  <DonationCard
                    key={donation.id}
                    donation={donation}
                    footerAction={
                      donation.myRequest ? (
                        <StatusBadge status={donation.myRequest.status} />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRequestTarget(donation);
                            setRequestMessage('');
                          }}
                          className="h-9 rounded-lg bg-[#1B5E3A] px-3.5 text-xs font-semibold text-white hover:bg-[#14482C] transition-colors whitespace-nowrap"
                        >
                          Request food
                        </button>
                      )
                    }
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'requests' && (
          <div className="rounded-xl border border-[#E5E2D8] bg-white">
            {myRequests.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="font-display text-base font-semibold text-[#162019]">
                  No requests submitted yet
                </p>
                <p className="mt-1 text-sm text-[#4B584E]">
                  Browse available food donations and request items suited to your community program.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('available')}
                  className="mt-4 h-10 rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C]"
                >
                  Browse available food
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#E5E2D8]">
                {myRequests.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#647167]">
                        <span>{d.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-[#162019]">
                          {d.quantityServings} {d.quantityUnit}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>From {d.donorName}</span>
                      </div>
                      <Link
                        to={`/donations/${d.id}`}
                        className="mt-1 block font-display text-base font-bold text-[#162019] hover:text-[#1B5E3A]"
                      >
                        {d.foodName}
                      </Link>
                      {d.myRequest?.message && (
                        <p className="mt-1 text-xs text-[#4B584E]">
                          Note: {d.myRequest.message}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-[#647167]">
                        Pickup: {d.pickupLocation}
                        {' · '}
                        Collect by{' '}
                        <span className="font-mono tabular-nums">
                          {formatDateTime(d.collectionDeadline)}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      {d.myRequest && <StatusBadge status={d.myRequest.status} />}
                      <Link
                        to={`/donations/${d.id}`}
                        className="text-xs font-semibold text-[#1B5E3A] hover:underline whitespace-nowrap"
                      >
                        View
                      </Link>
                      {d.myRequest?.status === 'Pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelRequest(d.myRequest!.id)}
                          className="text-xs font-semibold text-[#B42318] hover:underline whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'tracking' && (
          <div className="space-y-4">
            {acceptedForTracking.length === 0 ? (
              <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
                <p className="font-display text-base font-semibold text-[#162019]">
                  No active donations to track
                </p>
                <p className="mt-1 text-sm text-[#4B584E]">
                  Once you request or receive acceptance on a donation, its progress timeline appears here.
                </p>
              </div>
            ) : (
              acceptedForTracking.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-[#E5E2D8] bg-white p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <Link
                        to={`/donations/${d.id}`}
                        className="font-display text-base font-bold text-[#162019] hover:text-[#1B5E3A]"
                      >
                        {d.foodName}
                      </Link>
                      <p className="text-xs text-[#647167]">
                        {d.donorName} · {d.quantityServings} {d.quantityUnit} ·{' '}
                        {d.pickup ? `Volunteer: ${d.pickup.volunteerName}` : 'Awaiting volunteer pickup'}
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                  <StatusTracker status={d.status} compact />
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Request modal */}
      {requestTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="request-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#162019]/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E5E2D8] bg-white p-6 shadow-xl">
            <h2
              id="request-modal-title"
              className="font-display text-lg font-bold text-[#162019]"
            >
              Request donation
            </h2>
            <p className="mt-1 text-sm text-[#4B584E]">
              {requestTarget.foodName} ({requestTarget.quantityServings}{' '}
              {requestTarget.quantityUnit}) from {requestTarget.donorName}.
            </p>
            <div className="mt-4">
              <label htmlFor="req-msg" className="block text-xs font-semibold text-[#162019]">
                Note to donor (optional)
              </label>
              <textarea
                id="req-msg"
                rows={3}
                value={requestMessage}
                onChange={(e) => setRequestMessage(e.target.value)}
                placeholder="Share expected pickup time, how many people this serves, or if you need a volunteer driver."
                className="mt-1.5 w-full rounded-lg border border-[#E5E2D8] bg-white px-3 py-2 text-sm text-[#162019] focus:border-[#1B5E3A] focus:outline-none"
              />
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRequestTarget(null)}
                className="h-10 rounded-lg border border-[#E5E2D8] bg-white px-4 text-sm font-semibold text-[#162019] hover:bg-[#F1EFE7]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingReq}
                onClick={handleSubmitRequest}
                className="h-10 rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
              >
                {submittingReq ? 'Sending...' : 'Submit request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
