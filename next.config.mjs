/** @type {import("next").NextConfig} */
const nextConfig = {
  agentRules: false,
  outputFileTracingIncludes: {
    "/*": ["./node_modules/playwright-core/browsers.json"],
  },
};

export default nextConfig;
