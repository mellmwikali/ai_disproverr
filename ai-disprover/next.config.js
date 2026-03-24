/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Needed for browser extension static export
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  distDir: "extension/popup",
  assetPrefix: "./",
};

module.exports = nextConfig;
