import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Self-contained server bundle for the Docker image (server.js + minimal
  // node_modules). Host development is unaffected.
  output: "standalone",
};

export default withNextIntl(nextConfig);
