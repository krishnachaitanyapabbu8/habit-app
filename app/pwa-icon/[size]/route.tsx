import { ImageResponse } from "next/og";

const SIZES = [180, 192, 512];

/** Daily Arc logo: a progress ring about three quarters full, with a tick, on a teal gradient. */
export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = Number((await params).size);
  if (!SIZES.includes(n)) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "linear-gradient(135deg,#14b8a6,#0b4f66)" }}>
        <svg width={n} height={n} viewBox="0 0 512 512" fill="none">
          <circle cx="256" cy="256" r="130" stroke="#ffffff" strokeOpacity="0.28" strokeWidth="38" />
          <path d="M256 126 A130 130 0 1 1 126 256" stroke="#ffffff" strokeWidth="38" strokeLinecap="round" />
          <path d="M200 262 L242 304 L318 214" stroke="#ffffff" strokeWidth="38" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    { width: n, height: n },
  );
}
