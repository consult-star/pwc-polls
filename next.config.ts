import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  output: "export",
  basePath: "/pwc-polls",
  assetPrefix: "/pwc-polls/",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
