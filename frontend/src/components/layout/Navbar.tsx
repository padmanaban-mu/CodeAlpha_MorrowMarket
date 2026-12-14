import { FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { MorrowLogo } from '../brand/MorrowLogo';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

const PRIMARY_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Shop All', to: '/products' },
  { label: 'Orders', to: '/orders' },
];

/**
 * Branded Morrow Market responsive header and primary navigation.
 */
export function Navbar() {
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { cart } = useCart();
  const bagCount = cart?.totalItems ?? 0;

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearchQuery(location.pathname === '/products' ? (params.get('q') ?? '') : '');
  }, [location.pathname, location.search]);

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    setMobileOpen(false);
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/products');
    }
  };

  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-forest/15 bg-linen/95 backdrop-blur-sm">
      {/* Top editorial announcement strip */}
      <div className="bg-forest text-linen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between text-xs tracking-wide">
          <span className="font-medium text-sand">Find your everyday, beautifully.</span>
          <span className="hidden sm:inline text-linen/85">
            Complimentary shipping across India on orders over ₹999
          </span>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[4.25rem] items-center justify-between gap-3 lg:gap-4">
          <Link
            to="/"
            className="shrink-0 rounded-lg py-1"
            aria-label="Morrow Market home"
          >
            <MorrowLogo variant="full" tone="dark" size="md" />
          </Link>

          <nav aria-label="Primary" className="flex min-w-0 items-center gap-3 xl:gap-6">
            {/* Desktop inline links */}
            <ul className="hidden lg:flex items-center gap-4 xl:gap-6 shrink-0">
              {PRIMARY_LINKS.map((item) => {
                const active = isActive(item.to);
                return (
                  <li key={item.to} className="shrink-0">
                    <Link
                      to={item.to}
                      aria-current={active ? 'page' : undefined}
                      className={`whitespace-nowrap py-1.5 text-sm font-medium transition-colors border-b-2 ${
                        active
                          ? 'border-terracotta text-forest font-semibold'
                          : 'border-transparent text-forest/75 hover:text-forest hover:border-sage'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Desktop catalog search */}
            <form
              onSubmit={handleSearch}
              role="search"
              className="hidden lg:flex items-center relative shrink-0"
            >
              <label htmlFor="desktop-catalog-search" className="sr-only">
                Search Morrow Market goods
              </label>
              <Search
                className="h-4 w-4 text-forest/55 absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="desktop-catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ceramics, linen, desk…"
                className="w-44 xl:w-64 rounded-full border border-forest/20 bg-sand/40 pl-9 pr-4 py-1.5 text-sm text-forest placeholder:text-forest/50 focus:bg-linen focus:border-forest/50 focus:outline-none"
              />
            </form>

            {/* Account & Bag links */}
            <div className="hidden lg:flex items-center gap-2 shrink-0">
              {isAuthenticated && user ? (
                <>
                  <Link
                    to={isAdmin ? '/admin' : '/account'}
                    className="inline-flex min-w-0 items-center gap-1.5 rounded-full px-3 xl:px-3.5 py-2 text-sm font-medium text-forest/85 hover:bg-sand/60 hover:text-forest transition-colors whitespace-nowrap"
                  >
                    <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="max-w-[7.5rem] xl:max-w-[10rem] truncate">{user.fullName}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={logout}
                    aria-label="Sign out"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-forest/70 hover:bg-sand/60 hover:text-forest transition-colors"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  aria-current={isActive('/login') ? 'page' : undefined}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive('/login')
                      ? 'bg-sand text-forest underline decoration-terracotta decoration-2 underline-offset-4'
                      : 'text-forest/80 hover:bg-sand/60 hover:text-forest'
                  }`}
                >
                  <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Sign in
                </Link>
              )}

              <Link
                to="/cart"
                aria-current={isActive('/cart') ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive('/cart')
                    ? 'bg-terracotta text-linen'
                    : 'bg-forest text-linen hover:bg-forest/90'
                }`}
              >
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Bag</span>
                {bagCount > 0 && (
                  <span className="inline-flex min-w-[1.25rem] h-5 items-center justify-center rounded-full bg-terracotta px-1.5 text-[11px] font-semibold tabular-nums text-linen">
                    {bagCount}
                  </span>
                )}
              </Link>
            </div>

            {/* Mobile & tablet menu toggle */}
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mm-mobile-menu"
              className="lg:hidden inline-flex shrink-0 items-center gap-1.5 rounded-full border border-forest/25 bg-sand/50 px-3.5 py-2 text-sm font-medium text-forest whitespace-nowrap hover:bg-sand"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{mobileOpen ? 'Close' : 'Menu'}</span>
            </button>
          </nav>
        </div>

        {/* Mobile & tablet navigation panel */}
        {mobileOpen && (
          <div
            id="mm-mobile-menu"
            className="lg:hidden border-t border-forest/15 py-4 space-y-4"
          >
            <form onSubmit={handleSearch} role="search" className="relative">
              <label htmlFor="mobile-catalog-search" className="sr-only">
                Search Morrow Market goods
              </label>
              <Search
                className="h-4 w-4 text-forest/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="mobile-catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search everyday goods…"
                className="w-full rounded-full border border-forest/20 bg-sand/40 pl-10 pr-4 py-2 text-sm text-forest placeholder:text-forest/50 focus:bg-linen focus:outline-none"
              />
            </form>

            <ul className="space-y-1">
              {PRIMARY_LINKS.map((item) => {
                const active = isActive(item.to);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={`block rounded-xl px-3 py-2.5 text-sm font-medium ${
                        active
                          ? 'bg-sand text-forest font-semibold border-l-4 border-terracotta'
                          : 'text-forest/80 hover:bg-sand/50'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="space-y-2 pt-2 border-t border-forest/10">
              {isAuthenticated && user && (
                <Link
                  to={isAdmin ? '/admin' : '/account'}
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-center gap-2 rounded-full border border-forest/20 bg-sand/50 px-4 py-2 text-sm font-medium text-forest hover:bg-sand transition-colors"
                >
                  <UserIcon className="h-4 w-4 text-terracotta" aria-hidden="true" />
                  <span>{isAdmin ? 'Admin Console' : `Account (${user.fullName})`}</span>
                </Link>
              )}
              <div className="grid grid-cols-2 gap-2">
                {isAuthenticated && user ? (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                    }}
                    className="mm-btn-secondary py-2.5"
                  >
                    Sign out
                  </button>
                ) : (
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="mm-btn-secondary py-2.5"
                  >
                    Sign in
                  </Link>
                )}
                <Link
                  to="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="mm-btn-primary py-2.5"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span>Bag{bagCount > 0 ? ` (${bagCount})` : ''}</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
