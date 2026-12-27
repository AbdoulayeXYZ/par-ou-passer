import type { NextConfig } from 'next';

// The header in which the host writes the visitor's address, and which a visitor cannot forge. Netlify sets NETLIFY while
// it builds; Vercel and a usual nginx or Caddy set X-Real-IP.
const VISITOR_ADDRESS_HEADER = process.env.NETLIFY ? 'x-nf-client-connection-ip' : 'x-real-ip';

const nextConfig: NextConfig = {
  env: { VISITOR_ADDRESS_HEADER },
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  poweredByHeader: false,
};

export default nextConfig;
