interface IvLogoProps {
  size?: number;
  className?: string;
}

/** Unified Invictus Meridian Precision IV-Orbit SVG brand mark. */
export function IvLogo({ size = 28, className }: IvLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke="var(--iv-accent-primary)"
        strokeWidth="2.6"
        opacity="0.92"
      />
      <circle
        cx="32"
        cy="32"
        r="20.2"
        stroke="var(--iv-accent-primary)"
        strokeWidth="0.9"
        opacity="0.34"
      />
      <path
        d="M11.5 41.2 C7.8 34.5 14.5 23.8 26.8 18.2 C39.1 12.6 51.2 13.8 54.4 20.1"
        stroke="var(--iv-accent-secondary)"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.42"
      />
      <path d="M18.5 19.5 H24.5 V44.5 H18.5 Z" fill="var(--iv-text-primary)" />
      <path
        d="M27.2 19.5 H33.4 L37.8 36.2 L42.2 19.5 H48.2 L40.5 44.5 H35.0 Z"
        fill="var(--iv-text-primary)"
      />
      <path
        d="M54.4 20.1 C57.2 26.4 50.0 37.8 37.2 43.8 C24.4 49.8 14.2 47.4 11.5 41.2"
        stroke="var(--iv-accent-secondary)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="51.2" cy="18.2" r="2.1" fill="var(--iv-accent-secondary)" />
    </svg>
  );
}
