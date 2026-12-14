import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { categoryService } from '../services/categoryService';
import { productService } from '../services/productService';
import type { Category, Product } from '../types/product';
import { formatCurrency } from '../utils/formatCurrency';
import { LoadingScreen } from '../components/common/LoadingScreen';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { MorrowLogo } from '../components/brand/MorrowLogo';
import { ProductCard } from '../components/products/ProductCard';

const HERO_IMAGE_SRC = '/images/hero-everyday-living.jpg';
const HERO_IMAGE_ALT =
  'Sunlit oak table arranged with handmade terracotta and sage ceramic vessels, folded natural linen textiles, and eucalyptus stems in a minimal interior';

/**
 * Editorial homepage for Morrow Market, wired to live catalog and category APIs.
 */
export function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [catLoading, setCatLoading] = useState(true);
  const [catError, setCatError] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [prodLoading, setProdLoading] = useState(true);
  const [prodError, setProdError] = useState<string | null>(null);
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const fetchCategories = useCallback(async () => {
    setCatLoading(true);
    setCatError(null);
    try {
      const data = await categoryService.getCategories();
      setCategories(data);
    } catch {
      setCatError(
        'Catalog departments could not be reached right now. Ensure the backend catalog service is running.',
      );
    } finally {
      setCatLoading(false);
    }
  }, []);

  const fetchFeaturedProducts = useCallback(async () => {
    setProdLoading(true);
    setProdError(null);
    try {
      const page = await productService.getProducts({ page: 0, size: 4, sort: 'newest' });
      setProducts(page.content);
    } catch {
      setProdError(
        'Featured arrivals are unavailable at the moment. Please verify the backend API connection and try again.',
      );
    } finally {
      setProdLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchCategories();
    void fetchFeaturedProducts();
  }, [fetchCategories, fetchFeaturedProducts]);

  return (
    <div>
      {/* 1. Editorial Hero Composition */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-7">
            <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-forest/20 bg-sand/60 px-4 py-1.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" aria-hidden="true" />
              <span className="mm-eyebrow text-forest">Morrow Market · Curated Everyday Goods</span>
            </div>

            <h1 className="font-serif font-semibold text-forest text-[clamp(2.65rem,1.6rem+3.4vw,4.75rem)] leading-[1.03]">
              Find your everyday,{' '}
              <span className="italic font-medium text-terracotta">beautifully.</span>
            </h1>

            <p className="text-base sm:text-lg text-forest/80 max-w-[54ch] leading-relaxed">
              An unhurried storefront of tactile ceramics, organic textiles, thoughtful workspace
              tools, and enduring daily objects—priced clearly in Indian Rupees.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <Link to="/products" className="mm-btn-terracotta">
                Explore the Catalog
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/register" className="mm-btn-secondary">
                Create an Account
              </Link>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-forest/15">
              <div className="flex items-start gap-3">
                <Truck className="h-5 w-5 text-terracotta shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-sm font-semibold text-forest">Complimentary Shipping</dt>
                  <dd className="text-xs text-forest/70 mt-0.5">
                    On every order above {formatCurrency(999)}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Sparkles className="h-5 w-5 text-sage shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-sm font-semibold text-forest">Considered Materials</dt>
                  <dd className="text-xs text-forest/70 mt-0.5">
                    Handpicked across home, desk &amp; wardrobe
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-forest shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-sm font-semibold text-forest">Verified Stock</dt>
                  <dd className="text-xs text-forest/70 mt-0.5">
                    Live availability &amp; protected checkout
                  </dd>
                </div>
              </div>
            </dl>
          </div>

          {/* Right: Editorial Framed Feature Plate */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl border border-forest/15 bg-sand/70 p-4 sm:p-5 shadow-editorial">
              <div className="overflow-hidden rounded-xl aspect-[4/5] bg-sand">
                {heroImageFailed ? (
                  <div
                    role="img"
                    aria-label={HERO_IMAGE_ALT}
                    className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-linen via-sand to-sage/25 p-8 text-center"
                  >
                    <MorrowLogo variant="mark" tone="dark" size="lg" />
                    <p className="mt-4 font-serif text-2xl font-medium text-forest">
                      Morrow Market
                    </p>
                    <p className="mt-1 text-xs uppercase tracking-[0.18em] text-forest/70">
                      Crafted Everyday Objects
                    </p>
                  </div>
                ) : (
                  <img
                    src={HERO_IMAGE_SRC}
                    alt={HERO_IMAGE_ALT}
                    {...({ fetchpriority: 'high' } as Record<string, string>)}
                    width={900}
                    height={1125}
                    onError={() => setHeroImageFailed(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div className="mt-4 rounded-xl bg-forest px-5 py-4 text-linen flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.18em] text-sand/80">
                    Seasonal Edit
                  </p>
                  <p className="font-serif text-xl font-medium mt-0.5">
                    Quiet objects for daily ritual
                  </p>
                </div>
                <Link
                  to="/products?sort=newest"
                  aria-label="Browse newest seasonal edit"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-terracotta text-linen hover:bg-terracotta/90 transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Curated Departments Index */}
      <section
        id="collections"
        className="border-y border-forest/15 bg-sand/45 py-16 lg:py-20"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="mm-eyebrow">Departments</p>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1.5">
                Browse by collection
              </h2>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:text-terracotta transition-colors"
            >
              View full catalog
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {catLoading ? (
            <LoadingScreen compact message="Loading collections…" />
          ) : catError ? (
            <ErrorState
              title="Collections unavailable"
              message={catError}
              onRetry={() => void fetchCategories()}
            />
          ) : categories.length === 0 ? (
            <EmptyState
              title="No collections published yet"
              description="Departments will appear here as soon as catalog categories are added."
              actionLabel="Browse Products"
              actionTo="/products"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {categories.map((category, index) => (
                <Link
                  key={category.id}
                  to={`/products?categorySlug=${encodeURIComponent(category.slug)}`}
                  className="group rounded-2xl border border-forest/15 bg-linen p-6 transition-colors hover:border-terracotta/60 hover:bg-sand/50 flex flex-col justify-between min-h-[11rem]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-xs font-semibold tracking-[0.16em] text-sage">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <ArrowUpRight
                      className="h-4 w-4 text-forest/50 group-hover:text-terracotta transition-colors"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-6">
                    <h3 className="font-serif text-2xl font-semibold text-forest group-hover:text-terracotta transition-colors">
                      {category.name}
                    </h3>
                    {category.description && (
                      <p className="mt-1.5 text-xs sm:text-sm text-forest/70 line-clamp-2">
                        {category.description}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. Newest Arrivals Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <p className="mm-eyebrow">New Arrivals</p>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-forest mt-1.5">
              Freshly added to the shelf
            </h2>
          </div>
          <Link
            to="/products?sort=newest"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-forest hover:text-terracotta transition-colors"
          >
            Shop all arrivals
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {prodLoading ? (
          <LoadingScreen compact message="Gathering newest arrivals…" />
        ) : prodError ? (
          <ErrorState
            title="New arrivals unavailable"
            message={prodError}
            onRetry={() => void fetchFeaturedProducts()}
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="The shelf is currently empty"
            description="Check back shortly for newly curated Morrow Market arrivals."
            actionLabel="Refresh Storefront"
            onAction={() => void fetchFeaturedProducts()}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 4. Brand Ethos Statement */}
      <section id="ethos" className="bg-forest text-linen">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-sage">
                The Morrow Standard
              </p>
              <h2 className="font-serif text-3xl sm:text-5xl font-semibold leading-tight text-linen">
                Objects chosen to outlast the season, never the moment.
              </h2>
              <p className="text-sm sm:text-base text-sand/85 max-w-[58ch] leading-relaxed">
                Every piece listed in Morrow Market carries clear inventory visibility, transparent
                INR pricing, and dependable fulfillment—so shopping feels calm from discovery to
                doorstep.
              </p>
            </div>
            <div className="lg:col-span-5 lg:flex lg:justify-end">
              <Link to="/products?inStockOnly=true" className="mm-btn-terracotta">
                Shop Ready-to-Ship Goods
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
