import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import FoodImage from '../components/FoodImage.tsx';
import LoadingSpinner from '../components/LoadingSpinner.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useNotification } from '../context/NotificationContext.tsx';
import {
  FOOD_CATEGORIES,
  GENERATED_IMAGES,
  type UserRole,
} from '../shared/types.ts';

const ROLE_OPTIONS: Array<{
  value: UserRole;
  title: string;
  description: string;
}> = [
  {
    value: 'donor',
    title: 'Food Donor',
    description: 'Post surplus food from a restaurant, hotel, event, or household and review requests.',
  },
  {
    value: 'ngo',
    title: 'NGO / Charity',
    description: 'Browse available listings, submit pickup requests, and manage distribution capacity.',
  },
  {
    value: 'volunteer',
    title: 'Volunteer',
    description: 'Accept confirmed pickup tasks and update collection and delivery status.',
  },
];

function safeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  if (raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/auth')) {
    return raw;
  }
  return null;
}

export default function AuthPage({ defaultMode }: { defaultMode?: 'login' | 'register' }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { notify } = useNotification();
  const {
    firebaseUser,
    profile,
    loading,
    authError,
    signInWithGoogle,
    updateProfile,
    clearAuthError,
  } = useAuth();

  const initialMode =
    defaultMode ?? (searchParams.get('mode') === 'register' ? 'register' : 'login');
  const requestedRole = searchParams.get('role');
  const initialRole: UserRole =
    requestedRole === 'ngo' || requestedRole === 'volunteer' ? requestedRole : 'donor';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [signingIn, setSigningIn] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [role, setRole] = useState<UserRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');

  // NGO fields
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [serviceAreas, setServiceAreas] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    'Prepared Meals',
    'Fresh Produce',
  ]);
  const [capacityServings, setCapacityServings] = useState('100');
  const [address, setAddress] = useState('');
  const [ngoDescription, setNgoDescription] = useState('');

  const nextPath = safeNextPath(searchParams.get('next'));

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || firebaseUser?.displayName || '');
      setOrganizationName(profile.organizationName || '');
      setPhone(profile.phone || '');
      setLocation(profile.location || '');
      if (profile.onboardingComplete) {
        setRole(profile.role);
        navigate(nextPath || `/dashboard/${profile.role}`, { replace: true });
      }
    }
  }, [profile, firebaseUser, navigate, nextPath]);

  const handleModeSwitch = (next: 'login' | 'register') => {
    setMode(next);
    clearAuthError();
    const copy = new URLSearchParams(searchParams);
    copy.set('mode', next);
    setSearchParams(copy, { replace: true });
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    clearAuthError();
    const loaded = await signInWithGoogle();
    setSigningIn(false);
    if (loaded?.onboardingComplete) {
      notify('success', 'Signed in', `Welcome back, ${loaded.fullName}.`);
      navigate(nextPath || `/dashboard/${loaded.role}`, { replace: true });
    }
  };

  const toggleCategory = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
    );
  };

  const handleCompleteRegistration = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (phone.trim().length < 6) {
      setFormError('Please enter a valid contact phone number.');
      return;
    }
    if (location.trim().length < 2) {
      setFormError('Please enter your neighborhood or city.');
      return;
    }
    if (role === 'ngo') {
      if (organizationName.trim().length < 2) {
        setFormError('Please enter your NGO or charity name.');
        return;
      }
      if (serviceAreas.trim().length < 2) {
        setFormError('Please list the service areas your organization covers.');
        return;
      }
      if (selectedCategories.length === 0) {
        setFormError('Select at least one food category your NGO accepts.');
        return;
      }
      if (address.trim().length < 3) {
        setFormError('Enter your drop-off kitchen or center address.');
        return;
      }
      const cap = Number(capacityServings);
      if (!Number.isInteger(cap) || cap < 5) {
        setFormError('Daily serving capacity must be a whole number of at least 5.');
        return;
      }
    }

    setSavingProfile(true);
    try {
      const updated = await updateProfile({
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
                capacityServings: Number(capacityServings),
                contactPhone: phone.trim(),
                address: address.trim(),
                description: ngoDescription.trim(),
              }
            : undefined,
      });
      notify('success', 'Account ready', `Signed in as ${updated.fullName}.`);
      navigate(nextPath || `/dashboard/${updated.role}`, { replace: true });
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to save registration.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) {
    return <LoadingSpinner fullPage label="Loading account..." />;
  }

  const showOnboarding = Boolean(firebaseUser && profile && !profile.onboardingComplete);
  const inputClass =
    'mt-1.5 w-full rounded-lg border border-[#E5E2D8] bg-white px-3.5 py-2.5 text-sm text-[#162019] placeholder:text-[#647167] focus:border-[#1B5E3A] focus:outline-none';

  return (
    <div className="grid min-h-screen bg-[#F8F7F2] lg:grid-cols-12">
      <div className="relative hidden lg:col-span-5 lg:block">
        <FoodImage
          src={GENERATED_IMAGES.impact}
          alt="Volunteers preparing community meals in a bright dining space"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#123724]/85 via-[#123724]/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <Link to="/" className="font-display text-xl font-bold tracking-tight">
            FoodBridge
          </Link>
          <p className="mt-3 max-w-sm font-display text-2xl font-bold leading-snug">
            Save Food. Share Hope.
          </p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/85">
            Coordinate surplus food listings, NGO requests, and volunteer pickups in one
            shared workspace.
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:col-span-7">
        <div className="mx-auto w-full max-w-xl">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B584E] hover:text-[#162019]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to home</span>
          </Link>

          {!showOnboarding ? (
            <div className="mt-8 rounded-2xl border border-[#E5E2D8] bg-white p-7 sm:p-10">
              <div className="flex items-center gap-1 rounded-lg bg-[#F1EFE7] p-1">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('login')}
                  className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-white text-[#162019] shadow-xs'
                      : 'text-[#4B584E] hover:text-[#162019]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('register')}
                  className={`flex-1 rounded-md py-2 text-sm font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-white text-[#162019] shadow-xs'
                      : 'text-[#4B584E] hover:text-[#162019]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <h1 className="mt-7 font-display text-2xl font-bold tracking-tight text-[#162019]">
                {mode === 'login' ? 'Sign in to FoodBridge' : 'Choose your role to get started'}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#4B584E]">
                {mode === 'login'
                  ? 'Continue with your Google account to open your donor, NGO, or volunteer dashboard.'
                  : 'Select how you participate, then sign in with Google to finish setting up your profile.'}
              </p>

              {mode === 'register' && (
                <fieldset className="mt-6 space-y-2.5">
                  <legend className="text-xs font-semibold text-[#162019]">Account role</legend>
                  {ROLE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                        role === opt.value
                          ? 'border-[#1B5E3A] bg-[#E9F2EC]/60'
                          : 'border-[#E5E2D8] bg-white hover:bg-[#F8F7F2]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="role"
                        value={opt.value}
                        checked={role === opt.value}
                        onChange={() => setRole(opt.value)}
                        className="mt-1 h-4 w-4 accent-[#1B5E3A]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#162019]">{opt.title}</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#4B584E]">
                          {opt.description}
                        </p>
                      </div>
                    </label>
                  ))}
                </fieldset>
              )}

              {authError && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
                >
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="mt-6 inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-[#1B5E3A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#14482C] disabled:opacity-60"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.7 4.32-5.27 4.32-3.17 0-5.76-2.63-5.76-5.88s2.59-5.88 5.76-5.88c1.81 0 3.02.77 3.71 1.44l2.53-2.44C16.79 4.13 14.69 3.2 12.17 3.2 7.21 3.2 3.2 7.22 3.2 12.52s4.01 9.32 8.97 9.32c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.31-.16-1.97z"
                  />
                </svg>
                <span>
                  {signingIn
                    ? 'Connecting with Google...'
                    : mode === 'login'
                      ? 'Continue with Google'
                      : 'Continue with Google to Register'}
                </span>
              </button>

              <p className="mt-4 text-center text-xs text-[#647167]">
                FoodBridge uses Google sign-in via Firebase Authentication. You can update your
                role or organization details later from Account & Role.
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleCompleteRegistration}
              noValidate
              className="mt-8 space-y-5 rounded-2xl border border-[#E5E2D8] bg-white p-7 sm:p-10"
            >
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#162019]">
                  Complete your profile
                </h1>
                <p className="mt-1.5 text-sm text-[#4B584E]">
                  Signed in as <span className="font-medium text-[#162019]">{firebaseUser?.email}</span>.
                  Confirm your role and contact details to enter your workspace.
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#F3D0CD] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]"
                >
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#162019]">Account role</label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {ROLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setRole(opt.value)}
                      className={`h-11 rounded-lg border text-xs font-semibold transition-colors sm:text-sm ${
                        role === opt.value
                          ? 'border-[#1B5E3A] bg-[#E9F2EC] text-[#1B5E3A]'
                          : 'border-[#E5E2D8] bg-white text-[#4B584E] hover:bg-[#F8F7F2]'
                      }`}
                    >
                      {opt.title}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="fullName" className="block text-sm font-medium text-[#162019]">
                    Full name
                  </label>
                  <input
                    id="fullName"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-[#162019]">
                    Phone number
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98450 00000"
                    className={inputClass}
                    required
                  />
                </div>
              </div>

              {role !== 'volunteer' && (
                <div>
                  <label htmlFor="orgName" className="block text-sm font-medium text-[#162019]">
                    {role === 'ngo' ? 'NGO / Organization name' : 'Restaurant, business, or household name'}
                  </label>
                  <input
                    id="orgName"
                    type="text"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    placeholder={role === 'ngo' ? 'e.g., Hope Community Kitchen' : 'Optional for individuals'}
                    className={inputClass}
                    required={role === 'ngo'}
                  />
                </div>
              )}

              <div>
                <label htmlFor="location" className="block text-sm font-medium text-[#162019]">
                  Neighborhood & city
                </label>
                <input
                  id="location"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Indiranagar, Bengaluru"
                  className={inputClass}
                  required
                />
              </div>

              {role === 'ngo' && (
                <div className="space-y-4 border-t border-[#E5E2D8] pt-5">
                  <p className="font-display text-sm font-bold text-[#162019]">
                    NGO profile (used for AI matching)
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="regNo" className="block text-sm font-medium text-[#162019]">
                        Registration ID (optional)
                      </label>
                      <input
                        id="regNo"
                        type="text"
                        value={registrationNumber}
                        onChange={(e) => setRegistrationNumber(e.target.value)}
                        placeholder="e.g., KA-TRUST-1024"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="capacity" className="block text-sm font-medium text-[#162019]">
                        Daily capacity (servings)
                      </label>
                      <input
                        id="capacity"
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
                    <label htmlFor="serviceAreas" className="block text-sm font-medium text-[#162019]">
                      Service areas (comma-separated)
                    </label>
                    <input
                      id="serviceAreas"
                      type="text"
                      value={serviceAreas}
                      onChange={(e) => setServiceAreas(e.target.value)}
                      placeholder="e.g., Indiranagar, Domlur, Halasuru"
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
                    <label htmlFor="ngoAddress" className="block text-sm font-medium text-[#162019]">
                      Drop-off address
                    </label>
                    <input
                      id="ngoAddress"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Full kitchen or center street address"
                      className={inputClass}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="ngoDesc" className="block text-sm font-medium text-[#162019]">
                      Short mission summary (optional)
                    </label>
                    <textarea
                      id="ngoDesc"
                      rows={2}
                      value={ngoDescription}
                      onChange={(e) => setNgoDescription(e.target.value)}
                      placeholder="Briefly describe who you serve and typical meal hours."
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={savingProfile}
                className="h-12 w-full rounded-lg bg-[#1B5E3A] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#14482C] disabled:opacity-60"
              >
                {savingProfile ? 'Saving profile...' : 'Save and open dashboard'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
