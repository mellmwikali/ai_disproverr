/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  distDir: "extension/popup",
  assetPrefix: "./",
};

module.exports = nextConfig;
