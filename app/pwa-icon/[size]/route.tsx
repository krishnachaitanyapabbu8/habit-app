import { ImageResponse } from "next/og";

const SIZES = [180, 192, 512];

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const n = Number((await params).size);
  if (!SIZES.includes(n)) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1d6f8c", color: "#fff", fontSize: n * 0.55, fontWeight: 700 }}>
        ✓
      </div>
    ),
    { width: n, height: n },
  );
}
