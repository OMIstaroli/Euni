import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The requirement engine and DB code only run on the server.
  serverExternalPackages: ["postgres"],
};

export default nextConfig;
