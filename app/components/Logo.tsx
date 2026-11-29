/*
 * NarcoLens mark: an evidence viewfinder — capture brackets
 * framing a lens.
 */
export function LogoMark({
  size = 32,
  tone = "brand",
}: {
  size?: number;
  tone?: "brand" | "mono";
}) {
  const fill = tone === "brand" ? "#2457D6" : "#101C30";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="6" fill={fill} />
      <path
        d="M7 12V8.5C7 7.67 7.67 7 8.5 7H12M20 7h3.5c.83 0 1.5.67 1.5 1.5V12M25 20v3.5c0 .83-.67 1.5-1.5 1.5H20M12 25H8.5C7.67 25 7 24.33 7 23.5V20"
        stroke="white"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="5" stroke="white" strokeWidth="1.8" />
      <circle cx="16" cy="16" r="1.6" fill="white" />
    </svg>
  );
}
