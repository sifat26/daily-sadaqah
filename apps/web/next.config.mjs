/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: {
    unoptimized: false,
  },
  async rewrites() {
    // This app serves its own API from `app/api/[...slug]/route.ts` (Prisma + Neon).
    // Rewriting /api/* to another process is OPT-IN only: doing it implicitly used to
    // send every call to the legacy Express mock on :4000, which silently broke auth
    // and the editable site content. Set API_REWRITE_ENABLED=1 to opt in.
    if (process.env.API_REWRITE_ENABLED !== '1') return [];

    const backendUrl = process.env.API_BACKEND_URL || process.env.NEXT_PUBLIC_API_BASE_URL;
    if (!backendUrl || backendUrl.startsWith('/api') || backendUrl.includes('localhost:3000')) return [];

    const cleanBase = backendUrl.replace(/\/api\/?$/, '');
    return [
      {
        source: '/api/:path*',
        destination: `${cleanBase}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
