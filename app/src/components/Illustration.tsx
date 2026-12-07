// Small friendly illustrations made from simple shapes.
type Kind = 'brand' | 'calm-day' | 'idea' | 'lost';

export function Illustration({ kind, size = 72 }: { kind: Kind; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 72 72', 'aria-hidden': true as const, focusable: 'false' as const };
  switch (kind) {
    case 'brand':
      return (
        <svg {...common}>
          {/* App icon (Build 5): a network of people around you. */}
          <rect width="72" height="72" rx="16" fill="#6B47AF" />
          <g stroke="#fff" strokeWidth="2.6" strokeLinecap="round">
            <line x1="38.6" y1="37.3" x2="55.6" y2="16.1" />
            <line x1="38.6" y1="37.3" x2="15.3" y2="26.3" />
            <line x1="38.6" y1="37.3" x2="15" y2="51.1" />
            <line x1="38.6" y1="37.3" x2="54.7" y2="57.9" />
          </g>
          <g fill="#fff">
            <circle cx="38.6" cy="37.3" r="7.5" />
            <circle cx="55.6" cy="16.1" r="5.5" />
            <circle cx="15.3" cy="26.3" r="4.8" />
            <circle cx="15" cy="51.1" r="5" />
            <circle cx="54.7" cy="57.9" r="5.5" />
          </g>
        </svg>
      );
    case 'calm-day':
      return (
        <svg {...common}>
          <circle cx="36" cy="36" r="30" fill="#EEE5FF" />
          <circle cx="36" cy="32" r="10" fill="#FFE5D6" />
          <rect x="18" y="46" width="36" height="6" rx="3" fill="#DDF2E8" />
        </svg>
      );
    case 'idea':
      return (
        <svg {...common}>
          <circle cx="36" cy="36" r="30" fill="#EEE5FF" />
          <circle cx="22" cy="40" r="7" fill="#C4AFF2" />
          <circle cx="50" cy="28" r="7" fill="#DDF2E8" />
          <circle cx="46" cy="50" r="6" fill="#FFE5D6" />
          <path d="M22 40 L36 34 L50 28 M36 34 L46 50" stroke="#6D46B5" strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="36" cy="34" r="5" fill="#6D46B5" />
        </svg>
      );
    case 'lost':
      return (
        <svg {...common}>
          <circle cx="36" cy="36" r="30" fill="#FFE5D6" />
          <circle cx="32" cy="32" r="12" fill="none" stroke="#6D46B5" strokeWidth="4" />
          <path d="M41 41 L52 52" stroke="#6D46B5" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
  }
}
