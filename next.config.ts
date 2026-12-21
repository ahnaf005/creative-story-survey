import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The consent text is read from disk, so it must ship with the deployed function.
  outputFileTracingIncludes: { "/consent": ["./content/**"] },
};

export default nextConfig;
