/** @type {import('next').NextConfig} */

const isExtensionBuild = process.env.BUILD_TARGET === "extension";

const nextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },

  ...(isExtensionBuild && {
    distDir: "extension/popup",
    assetPrefix: "./",
  }),
};

module.exports = nextConfig;
