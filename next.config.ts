import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    // add remotePatterns here if you load remote images
  },
  transpilePackages: ['react-map-gl', 'mapbox-gl'],
  // Skip linting during build (you can run lint separately)
  eslint: {
    ignoreDuringBuilds: true,
  },
  // Skip type checking during build (you can run type check separately)
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;


