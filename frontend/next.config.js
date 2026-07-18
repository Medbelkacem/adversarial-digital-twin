/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: {
    // Keep builds resilient during hackathon-speed iteration; lint still runs via `npm run lint`.
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    // three.js / r3f examples sometimes import .glsl — not used here, but keep resolver happy.
    config.resolve.extensionAlias = config.resolve.extensionAlias || {};
    return config;
  },
};

module.exports = nextConfig;
