import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout.tsx';
import DonationCard from '../components/DonationCard.tsx';
import FilterSection from '../components/FilterSection.tsx';
import Footer from '../components/Footer.tsx';
import { DonationCardSkeleton } from '../components/LoadingSpinner.tsx';
import Navbar from '../components/Navbar.tsx';
import SearchBar from '../components/SearchBar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import type { DonationItem } from '../shared/types.ts';

export default function BrowsePage() {
  const { firebaseUser, profile, authFetch } = useAuth();
  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [location, setLocation] = useState('');
  const [minQuantity, setMinQuantity] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [recordType, setRecordType] = useState<'all' | 'live' | 'sample'>('all');

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (category !== 'All') params.set('category', category);
      if (location.trim()) params.set('location', location.trim());
      if (minQuantity) params.set('minQuantity', minQuantity);
      if (statusFilter !== 'All') params.set('status', statusFilter);
      if (recordType !== 'all') params.set('recordType', recordType);

      const url = `/api/donations?${params.toString()}`;
      const res = firebaseUser ? await authFetch(url) : await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load donations.');
      setDonations(data.donations ?? []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load donations.');
    } finally {
      setLoading(false);
    }
  }, [search, category, location, minQuantity, statusFilter, recordType, firebaseUser, authFetch]);

  useEffect(() => {
    const timer = window.setTimeout(fetchList, 180);
    return () => window.clearTimeout(timer);
  }, [fetchList]);

  const hasActiveFilters = Boolean(
    search.trim() ||
      category !== 'All' ||
      location.trim() ||
      minQuantity ||
      statusFilter !== 'All' ||
      recordType !== 'all',
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setLocation('');
    setMinQuantity('');
    setStatusFilter('All');
    setRecordType('all');
  };

  const body = (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-[#E5E2D8] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBar value={search} onChange={setSearch} />
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#F1EFE7] p-1">
            {['All', 'Available', 'Requested', 'Accepted', 'Completed'].map((st) => (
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
          hasActiveFilters={hasActiveFilters}
        />
      </div>

      {!loading && !error && (
        <p className="text-xs text-[#647167]">
          Showing <span className="font-mono tabular-nums text-[#162019]">{donations.length}</span>{' '}
          {donations.length === 1 ? 'listing' : 'listings'}.
          {!firebaseUser && ' Sign in to view pickup contact information and submit requests.'}
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#F3D0CD] bg-[#FEF3F2] px-5 py-4 text-sm text-[#B42318]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <DonationCardSkeleton />
          <DonationCardSkeleton />
          <DonationCardSkeleton />
        </div>
      ) : donations.length === 0 ? (
        <div className="rounded-xl border border-[#E5E2D8] bg-white px-6 py-14 text-center">
          <p className="font-display text-base font-semibold text-[#162019]">
            No donations match your filters
          </p>
          <p className="mt-1 text-sm text-[#4B584E]">
            Try broadening your search terms, location, or category selection.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 h-10 rounded-lg border border-[#E5E2D8] bg-white px-4 text-sm font-semibold text-[#162019] hover:bg-[#F1EFE7]"
            >
              Reset filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {donations.map((donation) => (
            <DonationCard
              key={donation.id}
              donation={donation}
              footerAction={
                !firebaseUser && (donation.status === 'Available' || donation.status === 'Requested') ? (
                  <Link
                    to="/auth?mode=register&role=ngo"
                    className="text-xs font-semibold text-[#1B5E3A] hover:underline whitespace-nowrap"
                  >
                    Sign in to request
                  </Link>
                ) : donation.myRequest ? (
                  <span className="text-xs font-medium text-[#1D5B79] whitespace-nowrap">
                    Requested ({donation.myRequest.status})
                  </span>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );

  if (firebaseUser && profile?.onboardingComplete) {
    return (
      <DashboardLayout
        title="Browse Food Donations"
        subtitle="Search and filter surplus food across the network"
        action={
          profile.role === 'donor' ? (
            <Link
              to="/donate"
              className="inline-flex h-10 items-center justify-center rounded-lg bg-[#1B5E3A] px-4 text-sm font-semibold text-white hover:bg-[#14482C] whitespace-nowrap"
            >
              Add Donation
            </Link>
          ) : undefined
        }
      >
        {body}
      </DashboardLayout>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7F2]">
      <Navbar />
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-6 py-12 lg:px-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#162019]">
              Browse Food Donations
            </h1>
            <p className="mt-2 text-sm text-[#4B584E]">
              Filter surplus listings by category, neighborhood, and minimum quantity.
            </p>
          </div>
          <Link
            to="/auth?mode=register&role=ngo"
            className="inline-flex h-11 items-center justify-center rounded-lg bg-[#1B5E3A] px-5 text-sm font-semibold text-white hover:bg-[#14482C] whitespace-nowrap shrink-0"
          >
            Join as an NGO to Claim
          </Link>
        </div>
        {body}
      </main>
      <Footer />
    </div>
  );
}
