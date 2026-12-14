import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FolderKanban,
  Plus,
  Sparkles,
  Images,
  Wallet,
  Calculator,
  Wrench,
  Activity,
  IndianRupee,
  FileText,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Hammer,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/projects', label: 'My Projects', icon: FolderKanban },
  { to: '/projects/new', label: 'Create New Project', icon: Plus },
  { to: '/analysis', label: 'AI Room Analysis', icon: Sparkles },
  { to: '/designs', label: 'Design Gallery', icon: Images },
  { to: '/budget', label: 'Budget Planner', icon: Wallet },
  { to: '/materials', label: 'Material Calculator', icon: Calculator },
  { to: '/tasks', label: 'DIY Tasks', icon: Wrench },
  { to: '/progress', label: 'Progress Tracker', icon: Activity },
  { to: '/expenses', label: 'Expenses', icon: IndianRupee },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  useEffect(() => {
    setProfileOpen(false);
  }, []);

  async function handleSignOut() {
    await signOut();
    navigate('/');
  }

  const nav = (compact: boolean) => (
    <nav className="flex flex-col gap-0.5">
      {navItems.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/dashboard' || to === '/projects' || to === '/projects/new'}
          onClick={() => setMobileOpen(false)}
          title={compact ? label : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? 'bg-primary-50 text-primary-800'
                : 'text-charcoal-600 hover:bg-neutral-100'
            } ${compact ? 'justify-center px-2' : ''}`
          }
        >
          <Icon className="h-[18px] w-[18px] shrink-0" />
          {!compact && <span className="truncate">{label}</span>}
        </NavLink>
      ))}
    </nav>
  );

  const brand = (compact: boolean) => (
    <div className={`flex items-center gap-2.5 ${compact ? 'justify-center' : ''}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-700 text-white">
        <Hammer className="h-5 w-5" />
      </span>
      {!compact && (
        <span className="font-display text-lg font-semibold text-charcoal-900">
          RoomRevive
        </span>
      )}
    </div>
  );

  const initial = user?.email?.[0]?.toUpperCase() ?? 'U';

  return (
    <div className="min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-neutral-100 bg-white transition-all duration-200 lg:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div className={`flex items-center justify-between px-4 py-5 ${collapsed ? 'px-3' : ''}`}>
          {brand(collapsed)}
          <button
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-charcoal-700"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
        <div className={`flex-1 overflow-y-auto px-3 pb-4 ${collapsed ? 'px-2' : ''}`}>
          {nav(collapsed)}
        </div>
        {!collapsed && (
          <div className="border-t border-neutral-100 px-4 py-4">
            <p className="truncate text-xs text-neutral-400">{user?.email}</p>
            <button
              onClick={handleSignOut}
              className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-charcoal-600 hover:bg-neutral-100"
            >
              <LogOut className="h-[18px] w-[18px]" />
              Sign out
            </button>
          </div>
        )}
        {collapsed && (
          <div className="border-t border-neutral-100 px-2 py-4">
            <button
              onClick={handleSignOut}
              className="flex w-full justify-center rounded-xl p-2.5 text-charcoal-600 hover:bg-neutral-100"
              aria-label="Sign out"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        )}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-neutral-100 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        {brand(false)}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg p-2 text-charcoal-700 hover:bg-neutral-100"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-x-0 top-[57px] z-30 max-h-[calc(100vh-57px)] overflow-y-auto border-b border-neutral-100 bg-white px-4 py-4 shadow-soft lg:hidden">
          {nav(false)}
          <button
            onClick={handleSignOut}
            className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-charcoal-600 hover:bg-neutral-100"
          >
            <LogOut className="h-[18px] w-[18px]" />
            Sign out ({user?.email})
          </button>
        </div>
      )}

      <main
        className={`px-4 py-8 transition-all duration-200 sm:px-6 lg:px-8 lg:py-8 ${
          collapsed ? 'lg:ml-[72px]' : 'lg:ml-64'
        }`}
      >
        <Outlet />
      </main>

      {/* Floating profile menu (mobile & desktop access) */}
      <div className="fixed bottom-4 right-4 z-30 lg:hidden">
        <button
          onClick={() => setProfileOpen((v) => !v)}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-700 text-lg font-semibold text-white shadow-lifted"
          aria-label="Open profile menu"
        >
          {initial}
        </button>
        {profileOpen && (
          <div className="absolute bottom-14 right-0 w-56 rounded-2xl border border-neutral-100 bg-white p-2 shadow-lifted">
            <p className="truncate px-3 py-2 text-xs text-neutral-400">{user?.email}</p>
            <NavLink
              to="/settings"
              onClick={() => setProfileOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-neutral-100"
            >
              <Settings className="h-4 w-4" /> Settings
            </NavLink>
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-neutral-100"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        )}
      </div>

      {/* Desktop profile dropdown */}
      <div className="fixed right-8 top-5 z-30 hidden lg:block">
        <button
          onClick={() => setProfileOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white py-1.5 pl-1.5 pr-3 shadow-sm hover:shadow-soft"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-700 text-sm font-semibold text-white">
            {initial}
          </span>
          <ChevronDown className="h-4 w-4 text-neutral-400" />
        </button>
        {profileOpen && (
          <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-neutral-100 bg-white p-2 shadow-lifted">
            <p className="truncate px-3 py-2 text-xs text-neutral-400">{user?.email}</p>
            <NavLink
              to="/settings"
              onClick={() => setProfileOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-neutral-100"
            >
              <Settings className="h-4 w-4" /> Settings
            </NavLink>
            <button
              onClick={handleSignOut}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-charcoal-700 hover:bg-neutral-100"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
