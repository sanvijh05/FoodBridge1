import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import { FOOD_CATEGORIES, type UserRole } from '../shared/types.ts';

export default function ProfilePage() {
  const { profile, updateProfile } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();

  const [role, setRole] = useState<UserRole>(profile?.role ?? 'donor');
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [organizationName, setOrganizationName] = useState(profile?.organizationName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [location, setLocation] = useState(profile?.location ?? '');

  const [registrationNumber, setRegistrationNumber] = useState(
    profile?.ngoProfile?.registrationNumber ?? '',
  );
  const [serviceAreas, setServiceAreas] = useState(profile?.ngoProfile?.serviceAreas ?? '');
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    profile?.ngoProfile?.preferredCategories
      ? profile.ngoProfile.preferredCategories.split(',').map((s) => s.trim()).filter(Boolean)
      : ['Prepared Meals', 'Fresh Produce'],
  );
  const [capacityServings, setCapacityServings] = useState(
    String(profile?.ngoProfile?.capacityServings ?? 100),
  );
  const [address, setAddress] = useState(profile?.ngoProfile?.address ?? '');
  const [description, setDescription] = useState(profile?.ngoProfile?.description ?? '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (phone.trim().length < 6) {
      setError('Please enter a valid phone number.');
      return;
    }
    if (location.trim().length < 2) {
      setError('Please enter your neighborhood or city.');
      return;
    }
    if (role === 'ngo') {
      if (organizationName.trim().length < 2) {
        setError('Organization name is required for NGO accounts.');
        return;
      }
      if (serviceAreas.trim().length < 2) {
        setError('Please list at least one service area.');
        return;
      }
      if (selectedCategories.length === 0) {
        setError('Select at least one accepted food category.');
        return;
      }
      if (address.trim().length < 3) {
        setError('Enter your NGO drop-off address.');
        return;
      }
    }

    setSaving(true);
    try {
      const previousRole = profile?.role;
      await updateProfile({
        fullName: fullName.trim(),
        role,
        organizationName: organizationName.trim(),
        phone: phone.trim(),
        location: location.trim(),
        ngoProfile:
          role === 'ngo'
            ? {
                organizationName: organizationName.trim(),
                registrationNumber: registrationNumber.trim(),
                serviceAreas: serviceAreas.trim(),
                preferredCategories: selectedCategories.join(', '),
                capacityServings: Math.max(5, Number(capacityServings) || 100),
                contactPhone: phone.trim(),
                address: address.trim(),
                description: description.trim(),
              }
            : undefined,
      });
      notify('success', 'Profile saved', 'Your account details have been updated.');
      if (previousRole && previousRole !== role) {
        navigate(`/dashboard/${role}`);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'mt-1.5 w-full rounded-lg border border-[#E5E2D8] bg-white px-3.5 py-2.5 text-sm text-[#162019] focus:border-[#1B5E3A] focus:outline-none';

  return (
    <DashboardLayout
      title="Account & Role"
      subtitle="Update your contact information, organization profile, or active role"
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="max-w-2xl space-y-6 rounded-xl border border-[#E5E2D8] bg-white p-6 sm:p-8"
      >
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
          >
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-[#162019]">Signed-in email</label>
          <p className="mt-1 text-sm text-[#4B584E]">{profile?.email}</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#162019]">Active role</label>
          <p className="mt-0.5 text-xs text-[#647167]">
            Switching your role adjusts your dashboard workspace and server-enforced permissions.
          </p>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {(
              [
                ['donor', 'Food Donor'],
                ['ngo', 'NGO / Charity'],
                ['volunteer', 'Volunteer'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRole(val)}
                className={`h-11 rounded-lg border text-sm font-semibold transition-colors ${
                  role === val
                    ? 'border-[#1B5E3A] bg-[#E9F2EC] text-[#1B5E3A]'
                    : 'border-[#E5E2D8] bg-white text-[#4B584E] hover:bg-[#F8F7F2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="p-name" className="block text-sm font-medium text-[#162019]">
              Full name
            </label>
            <input
              id="p-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="p-phone" className="block text-sm font-medium text-[#162019]">
              Phone number
            </label>
            <input
              id="p-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
              required
            />
          </div>
        </div>

        {role !== 'volunteer' && (
          <div>
            <label htmlFor="p-org" className="block text-sm font-medium text-[#162019]">
              Organization / business name
            </label>
            <input
              id="p-org"
              type="text"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className={inputClass}
              required={role === 'ngo'}
            />
          </div>
        )}

        <div>
          <label htmlFor="p-loc" className="block text-sm font-medium text-[#162019]">
            Neighborhood & city
          </label>
          <input
            id="p-loc"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className={inputClass}
            required
          />
        </div>

        {role === 'ngo' && (
          <div className="space-y-4 border-t border-[#E5E2D8] pt-6">
            <h2 className="font-display text-base font-bold text-[#162019]">
              NGO directory profile
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="p-reg" className="block text-sm font-medium text-[#162019]">
                  Registration ID
                </label>
                <input
                  id="p-reg"
                  type="text"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="p-cap" className="block text-sm font-medium text-[#162019]">
                  Daily capacity (servings)
                </label>
                <input
                  id="p-cap"
                  type="number"
                  min={5}
                  value={capacityServings}
                  onChange={(e) => setCapacityServings(e.target.value)}
                  className={`font-mono tabular-nums ${inputClass}`}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="p-areas" className="block text-sm font-medium text-[#162019]">
                Service areas
              </label>
              <input
                id="p-areas"
                type="text"
                value={serviceAreas}
                onChange={(e) => setServiceAreas(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <span className="block text-sm font-medium text-[#162019]">
                Accepted food categories
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {FOOD_CATEGORIES.map((cat) => {
                  const active = selectedCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#1B5E3A] bg-[#E9F2EC] text-[#1B5E3A]'
                          : 'border-[#E5E2D8] bg-white text-[#4B584E] hover:bg-[#F8F7F2]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="p-addr" className="block text-sm font-medium text-[#162019]">
                Drop-off address
              </label>
              <input
                id="p-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="p-desc" className="block text-sm font-medium text-[#162019]">
                Description
              </label>
              <textarea
                id="p-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end border-t border-[#E5E2D8] pt-5">
          <button
            type="submit"
            disabled={saving}
            className="h-11 rounded-lg bg-[#1B5E3A] px-6 text-sm font-semibold text-white hover:bg-[#14482C] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}
