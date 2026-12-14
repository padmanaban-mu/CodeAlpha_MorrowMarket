import { Link } from 'react-router-dom';
import { MorrowLogo } from '../brand/MorrowLogo';

/**
 * Editorial forest-green Morrow Market site footer.
 */
export function Footer() {
  return (
    <footer className="bg-forest text-linen border-t border-forest">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <Link to="/" className="inline-block" aria-label="Morrow Market home">
              <MorrowLogo variant="full" tone="light" size="lg" showTagline />
            </Link>
            <p className="text-sm text-sand/85 max-w-sm leading-relaxed">
              Thoughtfully curated essentials for quiet mornings, tactile workspaces, and enduring
              daily living. Transparently priced in Indian Rupees (INR).
            </p>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sand/75">
              Storefront
            </h2>
            <ul className="space-y-2 text-sm text-linen/85">
              <li>
                <Link to="/products" className="hover:text-terracotta transition-colors">
                  All Goods
                </Link>
              </li>
              <li>
                <Link to="/products?sort=newest" className="hover:text-terracotta transition-colors">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link
                  to="/products?inStockOnly=true"
                  className="hover:text-terracotta transition-colors"
                >
                  Ready to Ship
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sand/75">
              Account
            </h2>
            <ul className="space-y-2 text-sm text-linen/85">
              <li>
                <Link to="/login" className="hover:text-terracotta transition-colors">
                  Sign In
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-terracotta transition-colors">
                  Create Account
                </Link>
              </li>
              <li>
                <Link to="/cart" className="hover:text-terracotta transition-colors">
                  Shopping Bag
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-terracotta transition-colors">
                  Order History
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-sand/75">
              House Standards
            </h2>
            <ul className="space-y-2 text-sm text-sand/85">
              <li>Free pan-India shipping over ₹999</li>
              <li>Flat ₹49 standard delivery below ₹999</li>
              <li>Protected checkout &amp; verified stock</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-linen/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-sand/75">
          <p>© 2026 Morrow Market. Find your everyday, beautifully.</p>
          <p>Crafted in linen, forest, sage &amp; terracotta.</p>
        </div>
      </div>
    </footer>
  );
}
