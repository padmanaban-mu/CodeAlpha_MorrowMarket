import { MorrowLogo } from '../brand/MorrowLogo';

interface LoadingScreenProps {
  message?: string;
  compact?: boolean;
}

/**
 * Branded loading indicator using a semantic indeterminate <progress> element.
 */
export function LoadingScreen({
  message = 'Preparing Morrow Market goods…',
  compact = false,
}: LoadingScreenProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'py-12 px-4' : 'min-h-[45vh] py-16 px-4'
      }`}
    >
      <div className="relative flex items-center justify-center">
        <progress aria-label={message} className="mm-spinner" />
        <span className="sr-only">{message}</span>
      </div>
      <div className="mt-4 flex items-center gap-2 text-forest/80">
        <MorrowLogo variant="mark" size="sm" />
        <p className="text-sm font-medium tracking-wide">{message}</p>
      </div>
    </div>
  );
}
