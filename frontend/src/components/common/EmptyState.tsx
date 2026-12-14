import { Link } from 'react-router-dom';
import { MorrowLogo } from '../brand/MorrowLogo';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
  headingLevel?: 'h1' | 'h2';
}

/**
 * Editorial empty state for catalog, cart, and order views.
 */
export function EmptyState({
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  headingLevel = 'h2',
}: EmptyStateProps) {
  const HeadingTag = headingLevel;
  return (
    <div className="mm-surface-card px-6 py-12 text-center max-w-xl mx-auto">
      <div className="mx-auto mb-4 inline-flex items-center justify-center rounded-2xl bg-linen p-3 border border-forest/15">
        <MorrowLogo variant="mark" size="md" />
      </div>
      <HeadingTag className="font-serif text-2xl sm:text-3xl font-semibold text-forest">
        {title}
      </HeadingTag>
      <p className="mt-2 text-sm sm:text-base text-forest/75 max-w-md mx-auto">{description}</p>
      {actionLabel && actionTo && (
        <div className="mt-6">
          <Link to={actionTo} className="mm-btn-primary">
            {actionLabel}
          </Link>
        </div>
      )}
      {actionLabel && !actionTo && onAction && (
        <div className="mt-6">
          <button type="button" onClick={onAction} className="mm-btn-primary">
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}
