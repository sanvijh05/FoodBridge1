import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

export default function Navbar() {
  const { firebaseUser, profile } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isHome = location.pathname === '/';
  const sectionHref = (hash: string) => (isHome ? `#${hash}` : `/#${hash}`);

  const ctaTarget = firebaseUser
    ? profile?.onboardingComplete
      ? '/dashboard'
      : '/auth?mode=register'
    : '/auth';
  const ctaLabel = firebaseUser ? 'Dashboard' : 'Sign In';

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E2D8] bg-[#F8F7F2]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-6 lg:px-10">
        {/* Zone 1: Single clean wordmark */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-[#162019] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1B5E3A]"
        >
          FoodBridge
        </Link>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#4B584E]"
        >
          <a
            href={sectionHref('how-it-works')}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <Link
            to="/browse"
            className={`hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
              location.pathname === '/browse' ? 'text-[#162019] font-semibold' : ''
            }`}
          >
            Browse Food
          </Link>
          <a
            href={sectionHref('features')}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href={sectionHref('impact')}
            className="hover:text-[#162019] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Impact
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <Link
            to={ctaTarget}
            className="hidden md:inline-flex items-center justify-center rounded-lg bg-[#1B5E3A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#14482C] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B5E3A]"
          >
            {ctaLabel}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#162019] hover:bg-[#F1EFE7] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#E5E2D8] bg-[#F8F7F2] px-6 py-4 md:hidden">
          <nav className="flex flex-col gap-1 text-sm font-medium text-[#162019]">
            <a
              href={sectionHref('how-it-works')}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-[#F1EFE7]"
            >
              How It Works
            </a>
            <Link
              to="/browse"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-[#F1EFE7]"
            >
              Browse Food
            </Link>
            <a
              href={sectionHref('features')}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-[#F1EFE7]"
            >
              Features
            </a>
            <a
              href={sectionHref('impact')}
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 hover:bg-[#F1EFE7]"
            >
              Impact
            </a>
            <Link
              to={ctaTarget}
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#1B5E3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14482C]"
            >
              {ctaLabel}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}
