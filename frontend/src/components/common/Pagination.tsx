import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

/**
 * Accessible pagination navigation for catalog and order listings.
 */
export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const pages = Array.from({ length: totalPages }, (_, index) => index);

  return (
    <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 0}
        aria-label="Previous page"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-forest/20 bg-linen px-4 py-2 text-sm font-medium text-forest transition-colors hover:bg-sand/60 disabled:cursor-not-allowed disabled:opacity-45"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        Previous
      </button>

      <ul className="flex items-center gap-1.5">
        {pages.map((pageIndex) => {
          const isCurrent = pageIndex === page;
          return (
            <li key={pageIndex}>
              <button
                type="button"
                onClick={() => onPageChange(pageIndex)}
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={`Page ${pageIndex + 1}`}
                className={`min-h-[44px] min-w-[44px] rounded-full px-3.5 py-2 text-sm font-medium tabular-nums transition-colors ${
                  isCurrent
                    ? 'bg-forest text-linen border border-forest'
                    : 'border border-forest/20 bg-linen text-forest hover:bg-sand/60'
                }`}
              >
                {pageIndex + 1}
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages - 1}
        aria-label="Next page"
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-forest/20 bg-linen px-4 py-2 text-sm font-medium text-forest transition-colors hover:bg-sand/60 disabled:cursor-not-allowed disabled:opacity-45"
      >
        Next
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
