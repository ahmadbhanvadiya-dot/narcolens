/*
 * NarcoLens mark: a lens reticle inside a rounded square.
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="7" fill="#2563EB" />
      <circle cx="16" cy="16" r="7.25" stroke="white" strokeWidth="1.75" />
      <circle cx="16" cy="16" r="2.25" fill="white" />
      <path
        d="M16 4.75v3.5M16 23.75v3.5M4.75 16h3.5M23.75 16h3.5"
        stroke="white"
        strokeOpacity="0.6"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}
