import { AlertCircle, RotateCcw } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  homeLink?: boolean;
}

/**
 * Branded error state with optional retry callback and home fallback.
 */
export function ErrorState({
  title = 'Unable to load this section',
  message,
  onRetry,
  homeLink = false,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-terracotta/40 bg-terracotta/10 px-6 py-8 text-center max-w-xl mx-auto"
    >
      <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-terracotta/20 text-forest">
        <AlertCircle className="h-5 w-5 text-terracotta" aria-hidden="true" />
      </div>
      <h2 className="font-serif text-2xl font-semibold text-forest">{title}</h2>
      <p className="mt-2 text-sm text-forest/80 max-w-md mx-auto">{message}</p>
      {(onRetry || homeLink) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <button type="button" onClick={onRetry} className="mm-btn-primary">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          )}
          {homeLink && (
            <Link to="/" className="mm-btn-secondary">
              Return Home
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
