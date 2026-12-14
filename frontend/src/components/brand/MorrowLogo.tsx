interface MorrowLogoProps {
  variant?: 'full' | 'mark' | 'wordmark';
  tone?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 'w-7 h-7', title: 'text-xl', tagline: 'text-[11px]' },
  md: { icon: 'w-9 h-9', title: 'text-2xl', tagline: 'text-xs' },
  lg: { icon: 'w-11 h-11', title: 'text-3xl', tagline: 'text-xs' },
};

/**
 * Original Morrow Market SVG emblem and Cormorant Garamond wordmark.
 */
export function MorrowLogo({
  variant = 'full',
  tone = 'dark',
  size = 'md',
  showTagline = false,
  className = '',
}: MorrowLogoProps) {
  const isLight = tone === 'light';
  const strokeColor = isLight ? '#F2EEE4' : '#243B2C';
  const accentColor = '#C4775A';
  const frameStroke = isLight ? 'rgba(242, 238, 228, 0.25)' : 'rgba(36, 59, 44, 0.2)';
  const textColor = isLight ? 'text-linen' : 'text-forest';
  const subTextColor = isLight ? 'text-sand/85' : 'text-forest/70';
  const sizes = SIZE_MAP[size];

  return (
    <span className={`inline-flex items-center gap-3 select-none ${className}`}>
      {variant !== 'wordmark' && (
        <svg
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
          className={`${sizes.icon} shrink-0`}
        >
          <rect
            x="2"
            y="2"
            width="60"
            height="60"
            rx="14"
            stroke={frameStroke}
            strokeWidth="2"
          />
          <circle cx="32" cy="18.5" r="4.5" fill={accentColor} />
          <path
            d="M15 47V29.5C15 24.8 18.8 21 23.5 21C27.2 21 30.3 23.3 31.5 26.6L32 28L32.5 26.6C33.7 23.3 36.8 21 40.5 21C45.2 21 49 24.8 49 29.5V47"
            stroke={strokeColor}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M32 28V47M12 47H52"
            stroke={strokeColor}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      )}

      {variant !== 'mark' && (
        <span className="flex flex-col leading-none">
          <span
            className={`font-serif font-semibold tracking-tight ${sizes.title} ${textColor}`}
          >
            Morrow Market
          </span>
          {showTagline && (
            <span className={`mt-1 font-sans tracking-wide ${sizes.tagline} ${subTextColor}`}>
              Find your everyday, beautifully.
            </span>
          )}
        </span>
      )}
    </span>
  );
}
