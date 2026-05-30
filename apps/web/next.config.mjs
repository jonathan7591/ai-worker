import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    root: workspaceRoot
  },
  transpilePackages: [
    "@ai-worker-market/shared",
    "@ai-worker-market/ui",
    "@ai-worker-market/config"
  ]
};

export default nextConfig;
