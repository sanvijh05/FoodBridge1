import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout.tsx';
import FoodImage from '../components/FoodImage.tsx';
import Footer from '../components/Footer.tsx';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import Navbar from '../components/Navbar.tsx';
import NgoMatchPanel from '../components/NgoMatchPanel.tsx';
import StatusBadge from '../components/StatusBadge.tsx';
import StatusTracker from '../components/StatusTracker.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import type { DonationItem } from '../shared/types.ts';
import { formatDateTime, getDeadlineUrgency } from '../utils/format.ts';

export default function DonationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { firebaseUser, profile, authFetch } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [donation, setDonation] = useState<DonationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reqMessage, setReqMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = firebaseUser
        ? await authFetch(`/api/donations/${id}`)
        : await fetch(`/api/donations/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load donation.');
      setDonation(data.donation);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load donation.');
    } finally {
      setLoading(false);
    }
  }, [id, firebaseUser, authFetch]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRequest = async () => {
    if (!donation) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/donations/${donation.id}/request`, {
        method: 'POST',
        body: JSON.stringify({ message: reqMessage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed.');
      notify('success', 'Request submitted', 'The donor will review your request.');
      setReqMessage('');
      await load();
    } catch (err: unknown) {
      notify('error', 'Request failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (requestId: number, action: 'accept' | 'decline') => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/requests/${requestId}/respond`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      notify(
        'success',
        action === 'accept' ? 'Request accepted' : 'Request declined',
      );
      await load();
    } catch (err: unknown) {
      notify('error', 'Action failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRequest = async (requestId: number) => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/requests/${requestId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not cancel request.');
      notify('info', 'Request cancelled');
      await load();
    } catch (err: unknown) {
      notify('error', 'Cancel failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptPickup = async () => {
    if (!donation) return;
    setBusy(true);
    try {
      const res = await authFetch('/api/pickups', {
        method: 'POST',
        body: JSON.stringify({ donationId: donation.id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not accept pickup.');
      notify('success', 'Pickup assigned to you');
      await load();
    } catch (err: unknown) {
      notify('error', 'Action failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handlePickupStatus = async (pickupId: number, status: 'Collected' | 'Completed') => {
    setBusy(true);
    try {
      const res = await authFetch(`/api/pickups/${pickupId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed.');
      notify('success', `Marked as ${status}`);
      await load();
    } catch (err: unknown) {
      notify('error', 'Update failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleDirectStatus = async (status: 'Collected' | 'Completed') => {
    if (!donation) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/donations/${donation.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Status update failed.');
      notify('success', `Marked as ${status}`);
      await load();
    } catch (err: unknown) {
      notify('error', 'Update failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!donation) return;
    setBusy(true);
    try {
      const res = await authFetch(`/api/donations/${donation.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed.');
      notify('success', 'Donation deleted');
      navigate('/dashboard/donor');
    } catch (err: unknown) {
      notify('error', 'Delete failed', err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  const isOwner = Boolean(profile && donation && profile.id === donation.donorId);
  const isAcceptedNgo = Boolean(
    profile && donation?.acceptedRequest?.ngoUserId === profile.id,
  );
  const isAssignedVolunteer = Boolean(
    profile && donation?.pickup?.volunteerUserId === profile.id,
  );

  const content = loading ? (
    <LoadingSpinner fullPage label="Loading donation details..." />
  ) : error || !donation ? (
    <div className="rounded-xl border border-[#F3D0CD] bg-[#FEF3F2] px-5 py-6 text-sm text-[#B42318]">
      {error || 'Donation not found.'}
    </div>
  ) : (
    <div className="space-y-8">
      <Link
        to={firebaseUser ? '/dashboard' : '/browse'}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B584E] hover:text-[#162019]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </Link>

      {/* Main split */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        <div className="space-y-6 lg:col-span-7">
          <div className="aspect-[16/10] overflow-hidden rounded-2xl border border-[#E5E2D8] bg-[#EFECE3]">
            <FoodImage
              src={donation.imageUrl}
              category={donation.category}
              alt={donation.foodName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="rounded-xl border border-[#E5E2D8] bg-white p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#647167]">
              <span>
                {donation.category}
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                <span className="font-mono tabular-nums text-[#162019]">
                  {donation.quantityServings} {donation.quantityUnit}
                </span>
                {donation.isSample && ' · Sample listing'}
              </span>
              <StatusBadge status={donation.status} />
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-[#162019] sm:text-3xl">
              {donation.foodName}
            </h1>

            <p className="text-sm leading-relaxed text-[#4B584E]">{donation.description}</p>

            <dl className="grid gap-4 border-t border-[#E5E2D8] pt-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-[#647167]">Donor</dt>
                <dd className="mt-1 font-medium text-[#162019]">{donation.donorName}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#647167]">Pickup location</dt>
                <dd className="mt-1 text-[#162019]">{donation.pickupLocation}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#647167]">Prepared at</dt>
                <dd className="mt-1 font-mono text-xs tabular-nums text-[#162019]">
                  {formatDateTime(donation.preparedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[#647167]">Collection deadline</dt>
                <dd className="mt-1 font-mono text-xs tabular-nums text-[#162019]">
                  {formatDateTime(donation.collectionDeadline)}{' '}
                  {donation.status !== 'Completed' && (
                    <span className="text-[#647167]">
                      ({getDeadlineUrgency(donation.collectionDeadline).label})
                    </span>
                  )}
                </dd>
              </div>
              {donation.dietaryTags && (
                <div>
                  <dt className="text-xs font-medium text-[#647167]">Dietary & packaging</dt>
                  <dd className="mt-1 text-[#162019]">{donation.dietaryTags}</dd>
                </div>
              )}
              {donation.storageNotes && (
                <div>
                  <dt className="text-xs font-medium text-[#647167]">Storage guidance</dt>
                  <dd className="mt-1 text-[#162019]">{donation.storageNotes}</dd>
                </div>
              )}
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-[#647167]">Pickup contact</dt>
                <dd className="mt-1 text-[#162019]">
                  {donation.contactInfo ? (
                    donation.contactInfo
                  ) : (
                    <span className="text-[#647167]">
                      Sign in as a partner NGO or volunteer to view contact information.
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-[#E5E2D8] bg-white p-6">
            <h2 className="mb-4 font-display text-base font-bold text-[#162019]">
              Redistribution progress
            </h2>
            <StatusTracker status={donation.status} />
          </div>
        </div>

        {/* Right column: contextual actions & AI matching */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-xl border border-[#E5E2D8] bg-white p-6 space-y-4">
            <h2 className="font-display text-base font-bold text-[#162019]">Actions</h2>

            {!firebaseUser && (
              <div className="space-y-3">
                <p className="text-sm text-[#4B584E]">
                  Sign in as an NGO to request this donation, or as a volunteer to coordinate accepted pickups.
                </p>
                <Link
                  to={`/auth?mode=register&role=ngo&next=${encodeURIComponent(`/donations/${donation.id}`)}`}
                  className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C]"
                >
                  Sign in to participate
                </Link>
              </div>
            )}

            {/* Donor controls */}
            {isOwner && (
              <div className="space-y-4">
                {donation.status !== 'Collected' && donation.status !== 'Completed' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/donations/${donation.id}/edit`}
                      className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-[#E5E2D8] bg-white px-4 text-sm font-semibold text-[#162019] hover:bg-[#F1EFE7]"
                    >
                      Edit listing
                    </Link>
                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="h-10 rounded-lg border border-[#F3D0CD] bg-white px-4 text-sm font-semibold text-[#B42318] hover:bg-[#FEF3F2]"
                      >
                        Delete
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleDelete}
                          className="h-10 rounded-lg bg-[#B42318] px-4 text-sm font-semibold text-white hover:bg-[#912018]"
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="h-10 rounded-lg border border-[#E5E2D8] px-3 text-sm font-medium"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {donation.status === 'Accepted' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDirectStatus('Collected')}
                    className="h-10 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
                  >
                    Mark as Collected (direct handoff)
                  </button>
                )}

                {donation.status === 'Collected' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleDirectStatus('Completed')}
                    className="h-10 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
                  >
                    Confirm Completed
                  </button>
                )}

                {/* Incoming requests list */}
                <div className="border-t border-[#E5E2D8] pt-4">
                  <h3 className="text-sm font-semibold text-[#162019]">
                    NGO requests ({donation.requests?.length ?? 0})
                  </h3>
                  {!donation.requests || donation.requests.length === 0 ? (
                    <p className="mt-2 text-xs text-[#647167]">
                      No NGOs have requested this listing yet.
                    </p>
                  ) : (
                    <div className="mt-3 divide-y divide-[#E5E2D8]">
                      {donation.requests.map((r) => (
                        <div key={r.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-[#162019]">{r.ngoName}</p>
                            <StatusBadge status={r.status} />
                          </div>
                          {r.message && <p className="text-xs text-[#4B584E]">{r.message}</p>}
                          <p className="text-xs text-[#647167]">
                            {r.ngoLocation}
                            {r.ngoPhone && ` · ${r.ngoPhone}`}
                          </p>
                          {r.status === 'Pending' && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRespond(r.id, 'accept')}
                                className="h-8 rounded-md bg-[#1B5E3A] px-3 text-xs font-semibold text-white hover:bg-[#14482C]"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleRespond(r.id, 'decline')}
                                className="h-8 rounded-md border border-[#E5E2D8] px-3 text-xs font-semibold text-[#162019] hover:bg-[#F1EFE7]"
                              >
                                Decline
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* NGO controls */}
            {firebaseUser && profile?.role === 'ngo' && !isOwner && (
              <div className="space-y-3">
                {donation.myRequest ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[#647167]">Your request</span>
                      <StatusBadge status={donation.myRequest.status} />
                    </div>
                    {donation.myRequest.message && (
                      <p className="text-xs text-[#4B584E]">{donation.myRequest.message}</p>
                    )}
                    {donation.myRequest.status === 'Pending' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancelRequest(donation.myRequest!.id)}
                        className="h-10 w-full rounded-lg border border-[#F3D0CD] text-sm font-semibold text-[#B42318] hover:bg-[#FEF3F2]"
                      >
                        Cancel request
                      </button>
                    )}
                    {isAcceptedNgo && donation.status === 'Accepted' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDirectStatus('Collected')}
                        className="h-10 w-full rounded-lg bg-[#1B5E3A] text-sm font-semibold text-white hover:bg-[#14482C]"
                      >
                        Mark Collected (self-pickup)
                      </button>
                    )}
                    {isAcceptedNgo && donation.status === 'Collected' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDirectStatus('Completed')}
                        className="h-10 w-full rounded-lg bg-[#1B5E3A] text-sm font-semibold text-white hover:bg-[#14482C]"
                      >
                        Confirm Received & Completed
                      </button>
                    )}
                  </div>
                ) : donation.status === 'Available' || donation.status === 'Requested' ? (
                  <div className="space-y-3">
                    <textarea
                      rows={3}
                      value={reqMessage}
                      onChange={(e) => setReqMessage(e.target.value)}
                      placeholder="Optional note to the donor (pickup window, servings needed)..."
                      className="w-full rounded-lg border border-[#E5E2D8] bg-white px-3 py-2 text-sm text-[#162019] focus:border-[#1B5E3A] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRequest}
                      className="h-11 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
                    >
                      {busy ? 'Submitting...' : 'Request this donation'}
                    </button>
                  </div>
                ) : (
                  <p className="text-sm text-[#4B584E]">
                    This donation is currently {donation.status.toLowerCase()} and no longer accepting new requests.
                  </p>
                )}
              </div>
            )}

            {/* Volunteer controls */}
            {firebaseUser && profile?.role === 'volunteer' && (
              <div className="space-y-3">
                {donation.status === 'Accepted' && !donation.pickup && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleAcceptPickup}
                    className="h-11 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
                  >
                    {busy ? 'Accepting...' : 'Accept pickup task'}
                  </button>
                )}
                {isAssignedVolunteer && donation.pickup?.status === 'Assigned' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePickupStatus(donation.pickup!.id, 'Collected')}
                    className="h-11 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
                  >
                    Mark as Collected
                  </button>
                )}
                {isAssignedVolunteer && donation.pickup?.status === 'Collected' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePickupStatus(donation.pickup!.id, 'Completed')}
                    className="h-11 w-full rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
                  >
                    Mark as Completed
                  </button>
                )}
                {!isAssignedVolunteer && !(donation.status === 'Accepted' && !donation.pickup) && (
                  <p className="text-sm text-[#4B584E]">
                    {donation.pickup
                      ? `Assigned to volunteer ${donation.pickup.volunteerName}.`
                      : 'Volunteers can claim pickups once a donor accepts an NGO request.'}
                  </p>
                )}
              </div>
            )}

            {firebaseUser && profile?.role === 'donor' && !isOwner && (
              <p className="text-sm text-[#4B584E]">
                You are viewing another donor&apos;s listing. Switch to an NGO account in Account &amp; Role to request food.
              </p>
            )}

            {/* Accepted recipient / Volunteer summary */}
            {(donation.acceptedRequest || donation.pickup) && (
              <div className="space-y-3 border-t border-[#E5E2D8] pt-4 text-xs">
                {donation.acceptedRequest && (
                  <div>
                    <p className="font-semibold text-[#162019]">Confirmed recipient NGO</p>
                    <p className="mt-0.5 text-[#4B584E]">{donation.acceptedRequest.ngoName}</p>
                    {donation.acceptedRequest.ngoLocation && (
                      <p className="text-[#647167]">{donation.acceptedRequest.ngoLocation}</p>
                    )}
                    {donation.acceptedRequest.ngoPhone && (
                      <p className="text-[#162019]">{donation.acceptedRequest.ngoPhone}</p>
                    )}
                  </div>
                )}
                {donation.pickup && (
                  <div>
                    <p className="font-semibold text-[#162019]">Assigned volunteer</p>
                    <p className="mt-0.5 text-[#4B584E]">{donation.pickup.volunteerName}</p>
                    {donation.pickup.volunteerPhone && (
                      <p className="text-[#162019]">{donation.pickup.volunteerPhone}</p>
                    )}
                    {donation.pickup.collectedAt && (
                      <p className="text-[#647167] font-mono tabular-nums">
                        Collected {formatDateTime(donation.pickup.collectedAt)}
                      </p>
                    )}
                    {donation.pickup.completedAt && (
                      <p className="text-[#647167] font-mono tabular-nums">
                        Completed {formatDateTime(donation.pickup.completedAt)}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Intelligent NGO Matching (for signed-in users, especially owner) */}
          {firebaseUser && (
            <NgoMatchPanel
              donationId={donation.id}
              foodName={donation.foodName}
              category={donation.category}
              quantityServings={donation.quantityServings}
              pickupLocation={donation.pickupLocation}
              dietaryTags={donation.dietaryTags}
            />
          )}
        </div>
      </div>
    </div>
  );

  if (firebaseUser && profile?.onboardingComplete) {
    return (
      <DashboardLayout title="Donation Details" subtitle={donation?.foodName}>
        {content}
      </DashboardLayout>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7F2]">
      <Navbar />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-10 lg:px-10">
        {content}
      </main>
      <Footer />
    </div>
  );
}
