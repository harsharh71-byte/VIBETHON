import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { CompareDrawer } from '../components/CompareDrawer.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useStore } from '../context/StoreContext.tsx';

const NAV_LINKS = [
  { label: 'Explore', to: '/explore' },
  { label: 'Gold', to: '/explore?material=Gold' },
  { label: 'Silver', to: '/explore?material=Silver' },
  { label: 'Platinum', to: '/explore?material=Platinum' },
  { label: 'Diamond', to: '/explore?material=Diamond' },
];

export function CustomerLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isWorkspaceUser } = useAuth();
  const { settings } = useStore();
  const location = useLocation();

  const isActive = (to: string) => {
    if (to === '/explore') return location.pathname === '/explore' && !location.search;
    return `${location.pathname}${location.search}` === to;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#141311]">
      <header className="sticky top-0 z-30 border-b border-[#E5DFD3] bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-5 sm:px-8">
          <Link
            to="/"
            className="font-editorial text-2xl font-semibold tracking-[0.14em] text-[#141311] whitespace-nowrap shrink-0"
          >
            AURELIA
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                className={`text-sm transition-colors whitespace-nowrap shrink-0 border-b py-1 ${
                  isActive(link.to)
                    ? 'border-[#7E6028] font-medium text-[#141311]'
                    : 'border-transparent text-[#5F594F] hover:border-[#C8A860] hover:text-[#141311]'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {isWorkspaceUser ? (
              <Link
                to="/admin"
                className="bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722] whitespace-nowrap shrink-0"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="bg-[#141311] px-4 py-2 text-xs font-medium text-[#FAF9F6] transition-colors hover:bg-[#2A2722] whitespace-nowrap shrink-0"
              >
                {user ? user.name.split(' ')[0] : 'Sign In'}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              className="border border-[#E5DFD3] bg-white p-2 text-[#141311] md:hidden cursor-pointer"
            >
              {mobileOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            className="border-t border-[#E5DFD3] bg-white px-5 py-4 md:hidden"
            aria-label="Mobile navigation"
          >
            <div className="flex flex-col gap-3 text-sm">
              <Link to="/" onClick={() => setMobileOpen(false)} className="py-1.5 text-[#141311]">
                Home
              </Link>
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className="py-1.5 text-[#141311]"
                >
                  {link.label}
                </Link>
              ))}
              <Link to="/about" onClick={() => setMobileOpen(false)} className="py-1.5 text-[#141311]">
                About
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-20 border-t border-[#E5DFD3] bg-[#141311] text-[#FAF9F6]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <p className="font-editorial text-2xl font-semibold tracking-[0.14em]">AURELIA</p>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#CFC8BB]">
              {settings?.tagline || 'Intelligent Jewellery Management. Smarter Design Discovery.'}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium tracking-wider text-[#C8A860]">Collection</p>
            <ul className="mt-3 space-y-2 text-sm text-[#CFC8BB]">
              <li><Link to="/" className="hover:text-white transition-colors">Home</Link></li>
              <li><Link to="/explore" className="hover:text-white transition-colors">Explore Jewellery</Link></li>
              <li><Link to="/about" className="hover:text-white transition-colors">About & Pricing</Link></li>
              <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-medium tracking-wider text-[#C8A860]">Showroom</p>
            <address className="mt-3 space-y-1.5 text-sm not-italic text-[#CFC8BB]">
              <p>{settings?.showroomAddress || '42 Heritage Arcade, Zaveri Precinct, Mumbai'}</p>
              <p className="tabular-nums">{settings?.contactPhone || '+91 22 4890 2100'}</p>
              <p>{settings?.contactEmail || 'concierge@aurelia-atelier.example'}</p>
            </address>
          </div>
        </div>
        <div className="border-t border-[#2A2722]">
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-5 text-xs text-[#A39C90] sm:px-8">
            <p>© {new Date().getFullYear()} Aurelia Atelier. All rights reserved.</p>
            <p>Estimates are indicative and based on manually updated store rates.</p>
          </div>
        </div>
      </footer>

      <CompareDrawer />
    </div>
  );
}
