import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["better-sqlite3", "@prisma/adapter-better-sqlite3"],
  outputFileTracingIncludes: {
    "/*": [
      "./prisma/**/*",
      "./node_modules/.prisma/**/*",
      "./src/generated/prisma/**/*",
    ],
  },
};

export default nextConfig;
