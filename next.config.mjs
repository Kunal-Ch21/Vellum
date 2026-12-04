const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  devIndicators: false,
  allowedDevOrigins: ['*.e2b.app'],
  experimental: { cpus: 2 },
};
export default nextConfig;
