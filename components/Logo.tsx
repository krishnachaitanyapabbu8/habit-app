/** Daily Arc mark for the header: same ring and tick as the app icon. */
export default function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="arcbg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#14b8a6" />
          <stop offset="1" stopColor="#0b4f66" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#arcbg)" />
      <circle cx="256" cy="256" r="130" stroke="#fff" strokeOpacity="0.28" strokeWidth="38" />
      <path d="M256 126 A130 130 0 1 1 126 256" stroke="#fff" strokeWidth="38" strokeLinecap="round" />
      <path d="M200 262 L242 304 L318 214" stroke="#fff" strokeWidth="38" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
