import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  output: "export",
  outputFileTracingRoot: process.cwd(),
};
export default config;
