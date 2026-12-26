import { useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Building2,
  Coins,
  CreditCard,
  ExternalLink,
  FileSpreadsheet,
  Gem,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ShoppingBag,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { PermissionKey } from '../../shared/types.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface NavItem {
  label: string;
  to: string;
  icon: any;
  exact?: boolean;
  permission?: PermissionKey;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    heading: 'Overview',
    items: [
      { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, exact: true, permission: 'dashboard.view' },
      { label: 'Analytics', to: '/admin/analytics', icon: BarChart3, permission: 'reports.view' },
      { label: 'Aurelia AI', to: '/admin/ai', icon: Sparkles, permission: 'ai.insights' },
    ],
  },
  {
    heading: 'Operations',
    items: [
      { label: 'GST Billing', to: '/admin/billing', icon: Receipt, permission: 'billing.view' },
      { label: 'Inventory', to: '/admin/inventory', icon: Gem, permission: 'inventory.view' },
      { label: 'Purchases', to: '/admin/purchases', icon: ShoppingBag, permission: 'purchases.manage' },
      { label: 'Customers', to: '/admin/customers', icon: Users, permission: 'customers.view' },
      { label: 'Suppliers', to: '/admin/suppliers', icon: Building2, permission: 'suppliers.manage' },
    ],
  },
  {
    heading: 'Finance & GST',
    items: [
      { label: 'Payments', to: '/admin/payments', icon: CreditCard, permission: 'payments.manage' },
      { label: 'Income & Expenses', to: '/admin/expenses', icon: Wallet, permission: 'expenses.manage' },
      { label: 'GST Reports', to: '/admin/gst', icon: FileSpreadsheet, permission: 'gst.view' },
      { label: 'Accounting', to: '/admin/accounting', icon: BookOpen, permission: 'accounting.view' },
    ],
  },
  {
    heading: 'Administration',
    items: [
      { label: 'Rates & Settings', to: '/admin/rates', icon: Coins, permission: 'rates.manage' },
    ],
  },
];

export function AdminLayout() {
  const { user, isWorkspaceUser, hasPermission, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!user || !isWorkspaceUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  const isNavActive = (to: string, exact?: boolean) =>
    exact ? location.pathname === to : location.pathname.startsWith(to);

  const visibleGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((g) => g.items.length > 0);

  const flatVisible = visibleGroups.flatMap((g) => g.items);
  const activeItem = flatVisible.find((n) => isNavActive(n.to, n.exact)) ?? flatVisible[0];

  const handleSignOut = () => {
    logout();
    navigate('/');
  };

  const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);

  return (
    <div className="flex min-h-screen bg-[#FAF9F6] text-[#141311]">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-[#2A2722] bg-[#141311] text-[#FAF9F6] lg:flex print:hidden">
        <div className="flex h-16 items-center border-b border-[#2A2722] px-6">
          <Link to="/admin" className="font-editorial text-xl font-semibold tracking-[0.14em] whitespace-nowrap">
            AURELIA
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Workspace navigation">
          {visibleGroups.map((group) => (
            <div key={group.heading}>
              <p className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8A8275]">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isNavActive(item.to, item.exact);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`flex items-center gap-3 px-3 py-2 text-sm transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#26231F] text-[#FAF9F6] font-medium'
                          : 'text-[#BDB6AA] hover:bg-[#1E1C19] hover:text-white'
                      }`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#C8A860]' : ''}`} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#2A2722] p-4 space-y-2">
          <div className="px-2 pb-2">
            <p className="truncate text-sm font-medium text-[#FAF9F6]">{user.name}</p>
            <p className="truncate text-xs text-[#C8A860]">{roleLabel}</p>
          </div>
          <Link
            to="/"
            className="flex items-center gap-2.5 px-2 py-2 text-xs text-[#CFC8BB] hover:text-white transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Storefront</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 px-2 py-2 text-xs text-[#CFC8BB] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile slide-over sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Workspace menu">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col bg-[#141311] text-[#FAF9F6]">
            <div className="flex h-16 items-center justify-between border-b border-[#2A2722] px-5">
              <span className="font-editorial text-xl font-semibold tracking-[0.14em]">AURELIA</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close workspace menu"
                className="p-1 text-[#CFC8BB] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {visibleGroups.map((group) => (
                <div key={group.heading}>
                  <p className="px-3 pb-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-[#8A8275]">
                    {group.heading}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = isNavActive(item.to, item.exact);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center gap-3 px-3 py-2 text-sm ${
                            active ? 'bg-[#26231F] text-[#FAF9F6] font-medium' : 'text-[#BDB6AA]'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
            <div className="border-t border-[#2A2722] p-4 space-y-2">
              <Link to="/" onClick={() => setSidebarOpen(false)} className="flex items-center gap-2 px-2 py-2 text-xs text-[#CFC8BB]">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>View Storefront</span>
              </Link>
              <button type="button" onClick={handleSignOut} className="flex w-full items-center gap-2 px-2 py-2 text-xs text-[#CFC8BB] cursor-pointer">
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main workspace content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5DFD3] bg-white px-5 sm:px-8 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open workspace menu"
              className="border border-[#E5DFD3] p-2 text-[#141311] lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <p className="truncate text-sm text-[#5F594F]">
              <span>Workspace</span>
              <span aria-hidden="true" className="mx-2 text-[#C8C0B2]">/</span>
              <span className="font-medium text-[#141311]">{activeItem?.label || 'Dashboard'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasPermission('billing.create') && (
              <Link
                to="/admin/billing?new=1"
                className="border border-[#141311] bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722] whitespace-nowrap"
              >
                New GST Bill
              </Link>
            )}
            {hasPermission('inventory.manage') && (
              <Link
                to="/admin/inventory?new=1"
                className="hidden sm:inline-block border border-[#D8D0C0] bg-white px-4 py-2 text-xs font-medium text-[#141311] transition-colors hover:border-[#141311] whitespace-nowrap"
              >
                Add Design
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 print:p-0">
          <div className="mx-auto max-w-[1320px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
