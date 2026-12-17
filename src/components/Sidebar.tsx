import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Compass,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Route as RouteIcon,
  Truck,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { formatRoleLabel } from '../utils/format.ts';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function Sidebar({ open, onClose }: SidebarProps) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const role = profile?.role ?? 'donor';
  const dashboardPath =
    role === 'ngo'
      ? '/dashboard/ngo'
      : role === 'volunteer'
        ? '/dashboard/volunteer'
        : '/dashboard/donor';

  const navItems = [
    { label: 'Overview', to: dashboardPath, Icon: LayoutDashboard },
    ...(role === 'donor'
      ? [{ label: 'Add Donation', to: '/donate', Icon: PlusCircle }]
      : []),
    ...(role === 'volunteer'
      ? [{ label: 'Pickup Queue', to: '/dashboard/volunteer?tab=available', Icon: Truck }]
      : []),
    { label: 'Browse Food', to: '/browse', Icon: Compass },
    { label: 'Track Donations', to: '/tracking', Icon: RouteIcon },
    { label: 'Account & Role', to: '/profile', Icon: UserCog },
  ];

  const handleSignOut = async () => {
    await signOut();
    onClose();
    navigate('/');
  };

  const content = (
    <div className="flex h-full flex-col border-r border-[#E5E2D8] bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#E5E2D8] px-6">
        <Link
          to="/"
          onClick={onClose}
          className="font-display text-xl font-bold tracking-tight text-[#162019]"
        >
          FoodBridge
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sidebar"
          className="rounded-lg p-2 text-[#4B584E] hover:bg-[#F1EFE7] lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-[#E5E2D8] px-6 py-4">
        <p className="truncate text-sm font-semibold text-[#162019]">
          {profile?.organizationName || profile?.fullName || 'Member'}
        </p>
        <p className="mt-0.5 text-xs text-[#647167]">{formatRoleLabel(role)}</p>
      </div>

      <nav aria-label="Dashboard navigation" className="flex-1 space-y-1 px-3 py-4">
        {navItems.map(({ label, to, Icon }) => {
          const basePath = to.split('?')[0];
          const isActive =
            location.pathname === basePath &&
            (!to.includes('?') || location.search === `?${to.split('?')[1]}`);

          return (
            <Link
              key={label}
              to={to}
              onClick={onClose}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[#E9F2EC] text-[#1B5E3A] font-semibold'
                  : 'text-[#4B584E] hover:bg-[#F1EFE7] hover:text-[#162019]'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#E5E2D8] p-3">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[#4B584E] transition-colors hover:bg-[#F1EFE7] hover:text-[#162019]"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>

      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#162019]/30 backdrop-blur-[1px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[82vw]">{content}</aside>
        </div>
      )}
    </>
  );
}
