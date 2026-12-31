import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't let `next dev` generate AGENTS.md / CLAUDE.md in the project.
  agentRules: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // The API is proxied so session cookies stay first-party. API_URL is read at build time.
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${process.env.API_URL ?? 'http://localhost:5000'}/api/v1/:path*` },
      // Live updates (Socket.IO) use the same address, for the same reason.
      { source: '/socket.io', destination: `${process.env.API_URL ?? 'http://localhost:5000'}/socket.io` },
    ];
  },
  async redirects() {
    return [
      // Legacy catalog routes now live under /shop and /product.
      { source: '/items', destination: '/shop', permanent: true },
      { source: '/items/:slug', destination: '/product/:slug', permanent: true },
    ];
  },
};

export default nextConfig;
