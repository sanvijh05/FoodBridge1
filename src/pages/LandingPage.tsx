import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import DonationCard from '../components/DonationCard.tsx';
import FoodImage from '../components/FoodImage.tsx';
import Footer from '../components/Footer.tsx';
import { DonationCardSkeleton } from '../components/LoadingSpinner.tsx';
import Navbar from '../components/Navbar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import {
  GENERATED_IMAGES,
  type DonationItem,
  type PublicStats,
} from '../shared/types.ts';
import { formatNumber } from '../utils/format.ts';

export default function LandingPage() {
  const { firebaseUser, profile } = useAuth();
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [featured, setFeatured] = useState<DonationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [statsRes, donationsRes] = await Promise.all([
          fetch('/api/public/stats'),
          fetch('/api/donations?status=Available&limit=3'),
        ]);
        const statsData = await statsRes.json();
        const donationsData = await donationsRes.json();
        if (!statsRes.ok) throw new Error(statsData.error || 'Unable to load stats.');
        if (!donationsRes.ok) throw new Error(donationsData.error || 'Unable to load listings.');
        if (active) {
          setStats(statsData.stats);
          setFeatured(donationsData.donations ?? []);
        }
      } catch (err: unknown) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Unable to load current data.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const donateTarget =
    firebaseUser && profile?.role === 'donor'
      ? '/donate'
      : '/auth?mode=register&role=donor';

  const findTarget =
    firebaseUser && profile?.role === 'ngo' ? '/dashboard/ngo' : '/browse';

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F7F2]">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-[1280px] px-6 pt-12 pb-16 lg:px-10 lg:pt-16 lg:pb-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-center lg:col-span-5">
              <p className="text-sm font-medium text-[#1B5E3A]">
                Surplus food redistribution network
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-[#162019] leading-[1.06]"
                style={{ fontSize: 'clamp(2.5rem, 4.4vw, 3.85rem)', textWrap: 'balance' }}
              >
                Save Food. Share Hope.
              </h1>
              <p className="mt-5 max-w-[48ch] text-base leading-relaxed text-[#4B584E]">
                FoodBridge connects restaurants, hotels, event caterers, and households
                with registered NGOs and local volunteers to move safe, edible surplus food
                from kitchens to community tables before it goes to waste.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={donateTarget}
                  className="inline-flex h-12 items-center justify-center rounded-lg bg-[#1B5E3A] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#14482C] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A]"
                >
                  Donate Food
                </Link>
                <Link
                  to={findTarget}
                  className="inline-flex h-12 items-center justify-center rounded-lg border border-[#162019]/20 bg-white px-6 text-sm font-semibold text-[#162019] transition-colors hover:border-[#162019]/40 hover:bg-[#F1EFE7] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A]"
                >
                  Find Food
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#E5E2D8] bg-[#EFECE3] lg:aspect-auto lg:h-full lg:min-h-[440px]">
                <FoodImage
                  src={GENERATED_IMAGES.hero}
                  alt="A restaurant chef and a volunteer packing fresh trays of cooked meals and artisan bread into an insulated delivery crate"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Full-width 4-column live KPI strip below hero split */}
          <div className="mt-14 grid grid-cols-2 divide-y divide-[#E5E2D8] border-y border-[#E5E2D8] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="py-6 sm:pr-6">
              <p className="font-mono text-3xl font-medium tracking-tight text-[#162019] tabular-nums">
                {stats ? formatNumber(stats.totalDonations) : '—'}
              </p>
              <p className="mt-1 text-sm text-[#4B584E]">Total donations logged</p>
            </div>
            <div className="py-6 pl-4 sm:px-6">
              <p className="font-mono text-3xl font-medium tracking-tight text-[#162019] tabular-nums">
                {stats ? formatNumber(stats.totalServings) : '—'}
              </p>
              <p className="mt-1 text-sm text-[#4B584E]">Units & servings recorded</p>
            </div>
            <div className="py-6 sm:px-6">
              <p className="font-mono text-3xl font-medium tracking-tight text-[#162019] tabular-nums">
                {stats ? formatNumber(stats.partnerNgos) : '—'}
              </p>
              <p className="mt-1 text-sm text-[#4B584E]">Registered partner NGOs</p>
            </div>
            <div className="py-6 pl-4 sm:pl-6">
              <p className="font-mono text-3xl font-medium tracking-tight text-[#162019] tabular-nums">
                {stats ? formatNumber(stats.completedPickups) : '—'}
              </p>
              <p className="mt-1 text-sm text-[#4B584E]">Completed pickups</p>
            </div>
          </div>
          {stats && stats.sampleCount > 0 && (
            <p className="mt-3 text-xs text-[#647167]">
              Includes {stats.sampleCount} labeled sample listings and {stats.liveCount} live
              user submissions currently stored in the database.
            </p>
          )}
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-[#E5E2D8] bg-white py-20">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="grid gap-12 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2
                  className="font-display text-3xl font-bold tracking-tight text-[#162019]"
                  style={{ textWrap: 'balance' }}
                >
                  How surplus food moves in three steps
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#4B584E]">
                  Every listing follows a transparent five-stage handoff: Available, Requested,
                  Accepted, Collected, and Completed.
                </p>
              </div>

              <div className="divide-y divide-[#E5E2D8] lg:col-span-8">
                <div className="pb-8">
                  <h3 className="font-display text-xl font-semibold text-[#162019]">
                    01. List surplus food in under a minute
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4B584E]">
                    Donors enter the food name, quantity, preparation time, collection deadline,
                    and pickup location. An optional Gemini assistant drafts the description,
                    suggests a category, and extracts storage and dietary notes for review before
                    publishing.
                  </p>
                  <p className="mt-3 font-mono text-xs text-[#647167]">
                    Status: Available
                  </p>
                </div>

                <div className="py-8">
                  <h3 className="font-display text-xl font-semibold text-[#162019]">
                    02. Match and confirm with registered NGOs
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4B584E]">
                    NGOs filter available listings by category, location, and minimum quantity,
                    then send a pickup request with serving details. Donors can also rank
                    registered NGOs against the listing before accepting a request.
                  </p>
                  <p className="mt-3 font-mono text-xs text-[#647167]">
                    Status: Requested → Accepted
                  </p>
                </div>

                <div className="pt-8">
                  <h3 className="font-display text-xl font-semibold text-[#162019]">
                    03. Dispatch a volunteer and track delivery
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#4B584E]">
                    Once accepted, the pickup enters the volunteer queue with verified pickup and
                    drop-off addresses. Volunteers claim the task and update status as food is
                    collected from the kitchen and delivered to the receiving organization.
                  </p>
                  <p className="mt-3 font-mono text-xs text-[#647167]">
                    Status: Collected → Completed
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Available Now Preview */}
        <section className="mx-auto max-w-[1280px] px-6 py-20 lg:px-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#162019]">
                Available for pickup
              </h2>
              <p className="mt-2 text-sm text-[#4B584E]">
                Current open donations ready for registered NGO requests.
              </p>
            </div>
            <Link
              to="/browse"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1B5E3A] hover:underline underline-offset-4 whitespace-nowrap"
            >
              <span>View all listings</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {error && (
            <div className="mt-8 rounded-xl border border-[#F3D0CD] bg-[#FEF3F2] px-5 py-4 text-sm text-[#B42318]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              <DonationCardSkeleton />
              <DonationCardSkeleton />
              <DonationCardSkeleton />
            </div>
          ) : featured.length === 0 ? (
            <div className="mt-8 rounded-xl border border-[#E5E2D8] bg-white px-6 py-12 text-center">
              <p className="font-display text-base font-semibold text-[#162019]">
                No open donations right now
              </p>
              <p className="mt-1 text-sm text-[#4B584E]">
                Have surplus meals or groceries to share? Post a listing to alert partner NGOs.
              </p>
              <Link
                to={donateTarget}
                className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#1B5E3A] px-5 text-sm font-semibold text-white hover:bg-[#14482C]"
              >
                Post a donation
              </Link>
            </div>
          ) : (
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {featured.map((item) => (
                <DonationCard key={item.id} donation={item} />
              ))}
            </div>
          )}
        </section>

        {/* Platform Features (Asymmetric Bento) */}
        <section id="features" className="border-t border-[#E5E2D8] bg-white py-20">
          <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
            <div className="max-w-2xl">
              <h2
                className="font-display text-3xl font-bold tracking-tight text-[#162019]"
                style={{ textWrap: 'balance' }}
              >
                Built for practical kitchen and NGO coordination
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4B584E]">
                AI tools assist with writing, matching, and summarizing real database records
                while keeping every confirmation in human hands.
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              <div className="rounded-xl border border-[#E5E2D8] bg-[#F8F7F2] p-7 lg:col-span-2">
                <p className="font-mono text-xs text-[#1B5E3A]">01. Listing assistant</p>
                <h3 className="mt-3 font-display text-xl font-bold text-[#162019]">
                  Smart Donation Assistant
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4B584E]">
                  Turn a quick note after service into a complete, readable listing. Gemini
                  proposes a concise title, factual description, category, dietary notes, and
                  storage guidance without overwriting your form until you approve it.
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E2D8] bg-white p-7">
                <p className="font-mono text-xs text-[#1B5E3A]">02. Grounded matching</p>
                <h3 className="mt-3 font-display text-xl font-bold text-[#162019]">
                  Intelligent NGO Matching
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B584E]">
                  Compares category, quantity, and pickup area strictly against real registered
                  NGO profiles. Every suggestion explains the fit and never invents an
                  organization or unconfirmed pickup.
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E2D8] bg-white p-7">
                <p className="font-mono text-xs text-[#1B5E3A]">03. Role workspaces</p>
                <h3 className="mt-3 font-display text-xl font-bold text-[#162019]">
                  Separate Donor, NGO & Volunteer views
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#4B584E]">
                  Donors manage listings and approve requests, NGOs search and claim food, and
                  volunteers pick up accepted tasks—with ownership checks enforced on the server.
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E2D8] bg-[#F8F7F2] p-7 lg:col-span-2">
                <p className="font-mono text-xs text-[#1B5E3A]">04. Reporting</p>
                <h3 className="mt-3 font-display text-xl font-bold text-[#162019]">
                  Five-stage tracking & AI Impact Summaries
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4B584E]">
                  Follow every donation from creation through final delivery in one timeline. On
                  any dashboard, generate a plain-language briefing summarizing your recorded
                  donations, servings, and completed pickups alongside a concrete next step.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Impact & Roles */}
        <section id="impact" className="mx-auto max-w-[1280px] px-6 py-20 lg:px-10">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-[#E5E2D8] bg-[#EFECE3]">
                <FoodImage
                  src={GENERATED_IMAGES.impact}
                  alt="Volunteers arranging freshly prepared vegetable grain bowls and warm flatbread on a wooden table in a sunlit community dining hall"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6">
              <h2
                className="font-display text-3xl font-bold tracking-tight text-[#162019]"
                style={{ textWrap: 'balance' }}
              >
                One workflow for every group in food rescue
              </h2>

              <div className="mt-8 divide-y divide-[#E5E2D8] border-t border-[#E5E2D8]">
                <div className="py-5">
                  <h3 className="font-display text-base font-bold text-[#162019]">
                    Food Donors
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4B584E]">
                    Restaurants, hotels, event organizers, bakeries, grocers, and households.
                    Reduce disposal waste and review NGO requests before releasing food.
                  </p>
                </div>
                <div className="py-5">
                  <h3 className="font-display text-base font-bold text-[#162019]">
                    NGOs & Community Kitchens
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4B584E]">
                    Publish service areas, food preferences, and daily serving capacity so donors
                    and matching tools surface relevant surplus nearby.
                  </p>
                </div>
                <div className="py-5">
                  <h3 className="font-display text-base font-bold text-[#162019]">
                    Volunteers
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4B584E]">
                    Browse accepted donations that need transport, view pickup and drop-off
                    addresses clearly, and record collection and delivery timestamps.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="bg-[#123724] py-20 text-white">
          <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-8 px-6 lg:flex-row lg:items-center lg:px-10">
            <div className="max-w-xl">
              <h2
                className="font-display text-3xl font-bold tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Ready to share surplus food or coordinate a pickup?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-white/80 tracking-[0.01em]">
                Sign in with Google and choose your role as a Food Donor, NGO partner, or
                Volunteer. You can update your profile and role details anytime.
              </p>
            </div>
            <Link
              to="/auth?mode=register"
              className="inline-flex h-12 items-center justify-center rounded-lg bg-white px-6 text-sm font-semibold text-[#123724] transition-colors hover:bg-[#F1EFE7] whitespace-nowrap shrink-0"
            >
              Get Started
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
