import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '../../types/product';
import { formatCurrency } from '../../utils/formatCurrency';
import { MorrowLogo } from '../brand/MorrowLogo';

interface ProductCardProps {
  product: Product;
  showDescription?: boolean;
}

/**
 * Editorial Morrow Market product card linking to the product details page.
 */
export function ProductCard({ product, showDescription = false }: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const stockLabel = !product.inStock
    ? 'Sold out'
    : product.stockQuantity <= 5
      ? `Low stock · ${product.stockQuantity} left`
      : 'In stock';

  return (
    <Link
      to={`/products/${product.id}`}
      className="group rounded-xl border border-forest/15 bg-sand/30 overflow-hidden transition-colors hover:border-forest/40 hover:bg-sand/55 flex flex-col"
    >
      <div className="aspect-[4/5] bg-sand overflow-hidden">
        {product.imageUrl && !imgFailed ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-linen via-sand to-sage/20 p-6 text-center">
            <MorrowLogo variant="mark" tone="dark" size="md" />
            <span className="mt-3 text-[11px] uppercase tracking-[0.18em] text-forest/60">
              Morrow Market
            </span>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sage">
            {product.category.name}
          </p>
          <h3 className="mt-1 font-serif text-xl font-semibold text-forest group-hover:text-terracotta transition-colors">
            {product.name}
          </h3>
          {showDescription && (
            <p className="mt-1.5 text-xs sm:text-sm text-forest/70 line-clamp-2">
              {product.description}
            </p>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-forest/10 flex items-center justify-between gap-2">
          <span className="font-sans text-sm font-semibold tabular-nums text-forest">
            {formatCurrency(product.price)}
          </span>
          <span
            className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${
              !product.inStock
                ? 'bg-terracotta/20 text-forest'
                : product.stockQuantity <= 5
                  ? 'bg-terracotta/15 text-forest border border-terracotta/30'
                  : 'bg-sage/20 text-forest'
            }`}
          >
            {stockLabel}
          </span>
        </div>
      </div>
    </Link>
  );
}
