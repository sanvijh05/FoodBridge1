import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import DashboardCard from '../components/DashboardCard.tsx';
import DashboardLayout from '../components/DashboardLayout.tsx';
import ImpactSummaryPanel from '../components/ImpactSummaryPanel.tsx';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import StatusBadge from '../components/StatusBadge.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import type { DonationItem, DonationRequestItem } from '../shared/types.ts';
import { formatDateTime, formatNumber } from '../utils/format.ts';

export default function DonorDashboard() {
  const { authFetch, profile } = useAuth();
  const { notify } = useNotification();
  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<'All' | 'Active' | 'Completed'>('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDonations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await authFetch('/api/donations?mine=true');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load your donations.');
      setDonations(data.donations ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load donations.');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    loadDonations();
  }, [loadDonations]);

  const handleRespond = async (requestId: number, action: 'accept' | 'decline') => {
    setBusyId(`req-${requestId}`);
    try {
      const res = await authFetch(`/api/requests/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update request.');
      notify(
        'success',
        action === 'accept' ? 'Request accepted' : 'Request declined',
        action === 'accept'
          ? 'This donation is now ready for pickup assignment.'
          : 'The NGO request has been declined.',
      );
      await loadDonations();
    } catch (err: unknown) {
      notify(
        'error',
        'Action failed',
        err instanceof Error ? err.message : 'Could not respond to request.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (donationId: number) => {
    setBusyId(`del-${donationId}`);
    try {
      const res = await authFetch(`/api/donations/${donationId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete donation.');
      notify('success', 'Donation removed', 'Your listing has been deleted.');
      setConfirmDeleteId(null);
      await loadDonations();
    } catch (err: unknown) {
      notify(
        'error',
        'Delete failed',
        err instanceof Error ? err.message : 'Unable to delete listing.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const totalCount = donations.length;
  const availableCount = donations.filter((d) => d.status === 'Available').length;
  const claimedCount = donations.filter((d) =>
    ['Requested', 'Accepted', 'Collected'].includes(d.status),
  ).length;
  const completedCount = donations.filter((d) => d.status === 'Completed').length;
  const totalUnits = donations.reduce((acc, d) => acc + d.quantityServings, 0);

  const pendingRequests: Array<{ donation: DonationItem; request: DonationRequestItem }> = [];
  for (const d of donations) {
    for (const r of d.requests ?? []) {
      if (r.status === 'Pending') {
        pendingRequests.push({ donation: d, request: r });
      }
    }
  }

  const visibleDonations = donations.filter((d) => {
    if (statusTab === 'Active') return d.status !== 'Completed';
    if (statusTab === 'Completed') return d.status === 'Completed';
    return true;
  });

  return (
    <DashboardLayout
      title="Donor Dashboard"
      subtitle={profile?.organizationName || profile?.fullName || 'Manage your surplus food listings'}
      action={
        <Link
          to="/donate"
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#14482C] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Add Donation</span>
        </Link>
      }
    >
      <div className="space-y-8">
        {/* KPI Grid */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <DashboardCard
            label="Total donations"
            value={formatNumber(totalCount)}
            helper={`${formatNumber(totalUnits)} total units listed`}
          />
          <DashboardCard
            label="Available"
            value={formatNumber(availableCount)}
            helper="Open for NGO requests"
          />
          <DashboardCard
            label="Claimed / in progress"
            value={formatNumber(claimedCount)}
            helper="Requested, accepted, or collected"
          />
          <DashboardCard
            label="Completed"
            value={formatNumber(completedCount)}
            helper="Delivered to recipients"
          />
        </div>

        {/* AI Impact Summary */}
        <ImpactSummaryPanel roleLabel="Donor" />

        {/* Pending NGO Requests */}
        {pendingRequests.length > 0 && (
          <section className="rounded-xl border border-[#E5E2D8] bg-white p-6">
            <h2 className="font-display text-base font-bold text-[#162019]">
              Pending NGO requests ({pendingRequests.length})
            </h2>
            <p className="mt-1 text-xs text-[#647167]">
              Accepting a request assigns the donation to that NGO and declines other pending requests for the same listing.
            </p>
            <div className="mt-4 divide-y divide-[#E5E2D8] border-t border-[#E5E2D8]">
              {pendingRequests.map(({ donation, request }) => {
                const isBusy = busyId === `req-${request.id}`;
                return (
                  <div
                    key={request.id}
                    className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#162019]">
                        {request.ngoName}
                        <span className="font-normal text-[#647167]"> requested </span>
                        <Link
                          to={`/donations/${donation.id}`}
                          className="text-[#1B5E3A] hover:underline"
                        >
                          {donation.foodName}
                        </Link>
                      </p>
                      {request.message && (
                        <p className="mt-1 text-sm text-[#4B584E]">{request.message}</p>
                      )}
                      <p className="mt-1.5 text-xs text-[#647167]">
                        {request.ngoLocation || 'Location not listed'}
                        {request.ngoPhone && ` · ${request.ngoPhone}`}
                        {' · '}
                        <span className="font-mono tabular-nums">
                          {formatDateTime(request.createdAt)}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRespond(request.id, 'decline')}
                        className="h-9 rounded-lg border border-[#E5E2D8] bg-white px-3.5 text-xs font-semibold text-[#162019] hover:bg-[#F1EFE7] disabled:opacity-60 whitespace-nowrap"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRespond(request.id, 'accept')}
                        className="h-9 rounded-lg bg-[#1B5E3A] px-3.5 text-xs font-semibold text-white hover:bg-[#14482C] disabled:opacity-60 whitespace-nowrap"
                      >
                        {isBusy ? 'Saving...' : 'Accept request'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Donation History */}
        <section className="rounded-xl border border-[#E5E2D8] bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-[#E5E2D8] p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-base font-bold text-[#162019]">
                Your donations
              </h2>
              <p className="mt-0.5 text-xs text-[#647167]">
                Edit, delete, track status, or run NGO matching on any listing.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-[#F1EFE7] p-1 self-start">
              {(['All', 'Active', 'Completed'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusTab(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    statusTab === tab
                      ? 'bg-white text-[#162019] shadow-xs'
                      : 'text-[#4B584E] hover:text-[#162019]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="m-6 rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-14">
              <LoadingSpinner label="Loading your donations..." />
            </div>
          ) : visibleDonations.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="font-display text-base font-semibold text-[#162019]">
                {donations.length === 0
                  ? 'You have not posted any donations yet'
                  : `No ${statusTab.toLowerCase()} donations`}
              </p>
              <p className="mt-1 text-sm text-[#4B584E]">
                Add surplus meals, produce, or groceries with the Smart Donation Assistant.
              </p>
              <Link
                to="/donate"
                className="mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[#1B5E3A] px-5 text-sm font-semibold text-white hover:bg-[#14482C]"
              >
                Post your first donation
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-[#E5E2D8] bg-[#F8F7F2] text-xs font-semibold text-[#4B584E]">
                  <tr>
                    <th className="px-6 py-3">Food item</th>
                    <th className="px-4 py-3 text-right">Quantity</th>
                    <th className="px-4 py-3">Collect by</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D8]">
                  {visibleDonations.map((d) => {
                    const canModify = d.status !== 'Collected' && d.status !== 'Completed';
                    const isDeleting = busyId === `del-${d.id}`;
                    return (
                      <tr key={d.id} className="hover:bg-[#F8F7F2]/60 transition-colors">
                        <td className="px-6 py-4">
                          <Link
                            to={`/donations/${d.id}`}
                            className="font-semibold text-[#162019] hover:text-[#1B5E3A]"
                          >
                            {d.foodName}
                          </Link>
                          <p className="mt-0.5 text-xs text-[#647167]">
                            {d.category}
                            <span aria-hidden="true" className="mx-1.5">
                              ·
                            </span>
                            {d.pickupLocation}
                            {d.requestCount > 0 && (
                              <span className="font-medium text-[#9A6700]">
                                {' · '}
                                {d.requestCount} pending{' '}
                                {d.requestCount === 1 ? 'request' : 'requests'}
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-right font-mono text-xs tabular-nums text-[#162019] whitespace-nowrap">
                          {d.quantityServings} {d.quantityUnit}
                        </td>
                        <td className="px-4 py-4 font-mono text-xs tabular-nums text-[#4B584E] whitespace-nowrap">
                          {formatDateTime(d.collectionDeadline)}
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={d.status} />
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          {confirmDeleteId === d.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDelete(d.id)}
                                className="text-xs font-semibold text-[#B42318] hover:underline"
                              >
                                {isDeleting ? 'Deleting...' : 'Confirm delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs font-medium text-[#4B584E] hover:underline"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-4 text-xs font-semibold">
                              <Link
                                to={`/donations/${d.id}`}
                                className="text-[#1B5E3A] hover:underline"
                              >
                                Manage
                              </Link>
                              {canModify && (
                                <>
                                  <Link
                                    to={`/donations/${d.id}/edit`}
                                    className="text-[#162019] hover:underline"
                                  >
                                    Edit
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(d.id)}
                                    className="text-[#B42318] hover:underline"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
