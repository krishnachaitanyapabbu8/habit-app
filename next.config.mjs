const SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://rrsqhfbkxmwkxwopfaos.supabase.co";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The browser talks to /sb/... on this site and Vercel forwards it to Supabase. Some office and ISP
  // networks block supabase.co itself, but they allow the app's own domain.
  async rewrites() {
    return [{ source: "/sb/:path*", destination: `${SUPABASE}/:path*` }];
  },
};
export default nextConfig;
