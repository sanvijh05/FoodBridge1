import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.tsx';
import DonationForm, { type DonationFormValues } from '../components/DonationForm.tsx';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import type { DonationItem } from '../shared/types.ts';

export default function AddDonationPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const { profile, authFetch } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [existing, setExisting] = useState<DonationItem | null>(null);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const res = await authFetch(`/api/donations/${id}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load donation.');
        if (active) setExisting(data.donation);
      } catch (err: unknown) {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load donation.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, authFetch]);

  const handleSubmit = async (values: DonationFormValues) => {
    setSubmitting(true);
    try {
      const payload = {
        ...values,
        quantityServings: Number(values.quantityServings),
      };
      const res = await authFetch(
        isEdit ? `/api/donations/${id}` : '/api/donations',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save donation.');
      notify(
        'success',
        isEdit ? 'Donation updated' : 'Donation published',
        isEdit
          ? 'Your listing changes have been saved.'
          : 'Partner NGOs can now view and request this donation.',
      );
      navigate(`/donations/${data.donation.id}`);
    } catch (err: unknown) {
      notify(
        'error',
        'Save failed',
        err instanceof Error ? err.message : 'Unable to save donation.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const defaultContact = [profile?.fullName, profile?.phone].filter(Boolean).join(' · ');

  return (
    <DashboardLayout
      title={isEdit ? 'Edit Donation' : 'Add Food Donation'}
      subtitle={
        isEdit
          ? 'Update details before pickup is collected'
          : 'Share surplus food with registered NGOs and volunteers'
      }
    >
      {loading ? (
        <LoadingSpinner fullPage label="Loading donation..." />
      ) : loadError ? (
        <div className="rounded-xl border border-[#F3D0CD] bg-[#FEF3F2] px-5 py-4 text-sm text-[#B42318]">
          {loadError}
        </div>
      ) : (
        <DonationForm
          initialDonation={existing}
          defaultLocation={profile?.location ?? ''}
          defaultContact={defaultContact}
          submitLabel={isEdit ? 'Save changes' : 'Publish donation'}
          submitting={submitting}
          onSubmit={handleSubmit}
          onCancel={() => navigate(isEdit ? `/donations/${id}` : '/dashboard/donor')}
        />
      )}
    </DashboardLayout>
  );
}
