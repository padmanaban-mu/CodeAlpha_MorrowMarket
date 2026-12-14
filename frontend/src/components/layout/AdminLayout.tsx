import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Boxes,
  ClipboardList,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { MainLandmarkContext } from '../../context/MainLandmarkContext';
import { useAuth } from '../../context/AuthContext';
import { MorrowLogo } from '../brand/MorrowLogo';

/**
 * Distinct administrative workspace chrome preserving Morrow Market tokens and role separation.
 */
export function AdminLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col bg-linen text-forest">
      <header className="sticky top-0 z-40 border-b border-sand/20 bg-forest text-linen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link to="/admin" aria-label="Morrow Market Admin Home" className="shrink-0">
              <MorrowLogo variant="full" tone="light" size="sm" />
            </Link>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-linen/25 bg-linen/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-sand">
              <ShieldCheck className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
              Admin Console
            </span>

            <nav aria-label="Admin Navigation" className="flex flex-wrap items-center gap-2 sm:gap-3">
              <Link
                to="/admin"
                aria-current={location.pathname === '/admin' ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  location.pathname === '/admin'
                    ? 'bg-terracotta text-linen'
                    : 'text-sand hover:bg-linen/10 hover:text-linen'
                }`}
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </Link>
              <Link
                to="/admin/products"
                aria-current={location.pathname.startsWith('/admin/products') ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  location.pathname.startsWith('/admin/products')
                    ? 'bg-terracotta text-linen'
                    : 'text-sand hover:bg-linen/10 hover:text-linen'
                }`}
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                Products
              </Link>
              <Link
                to="/admin/categories"
                aria-current={location.pathname.startsWith('/admin/categories') ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  location.pathname.startsWith('/admin/categories')
                    ? 'bg-terracotta text-linen'
                    : 'text-sand hover:bg-linen/10 hover:text-linen'
                }`}
              >
                <FolderTree className="h-4 w-4" aria-hidden="true" />
                Categories
              </Link>
              <Link
                to="/admin/inventory"
                aria-current={location.pathname.startsWith('/admin/inventory') ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  location.pathname.startsWith('/admin/inventory')
                    ? 'bg-terracotta text-linen'
                    : 'text-sand hover:bg-linen/10 hover:text-linen'
                }`}
              >
                <Boxes className="h-4 w-4" aria-hidden="true" />
                Inventory
              </Link>
              <Link
                to="/admin/orders"
                aria-current={location.pathname.startsWith('/admin/orders') ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                  location.pathname.startsWith('/admin/orders')
                    ? 'bg-terracotta text-linen'
                    : 'text-sand hover:bg-linen/10 hover:text-linen'
                }`}
              >
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                Orders
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:text-sm font-medium text-sand/85 hover:bg-linen/10 hover:text-linen transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Storefront
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden sm:block text-right leading-tight">
                <p className="text-xs font-medium text-linen">{user.fullName}</p>
                <p className="text-[11px] text-sand/75">{user.email}</p>
              </div>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-linen/25 px-4 py-1.5 text-xs sm:text-sm font-medium text-linen hover:bg-linen/15 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5 text-terracotta" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main id="admin-main" className="flex-1">
        <MainLandmarkContext.Provider value={true}>{children}</MainLandmarkContext.Provider>
      </main>

      <footer className="border-t border-forest/15 bg-sand/30 py-4 text-xs text-forest/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Morrow Market Operations · Live PostgreSQL / Spring Boot APIs</span>
          <span>Admin Catalog &amp; Operations Console</span>
        </div>
      </footer>
    </div>
  );
}
