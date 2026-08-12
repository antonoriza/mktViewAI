/** @type {import('next').NextConfig} */
const nextConfig = {
  // Admin console is served under /admin on the same domain as the client
  // portal, so a single login at the root can serve both. The reverse proxy
  // (see dev-proxy.mjs) forwards /admin/* to this app.
  basePath: '/admin',
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
};

module.exports = nextConfig;
