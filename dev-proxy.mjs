// Dev reverse proxy — gives a single origin (http://localhost:8080) so the
// client portal, the admin console and the API share one login/session.
//
//   /admin/*  -> admin-ui  (Next dev, basePath /admin)  :3003
//   /api/*    -> api        (Express)                   :3001
//   /*        -> tenant-ui  (Next dev)                  :3002
//
// Run with:  node dev-proxy.mjs   (after starting the three dev servers)

import http from 'node:http';
import { URL } from 'node:url';

const PORT = Number(process.env.PROXY_PORT || 8080);
const TARGETS = {
  admin: process.env.ADMIN_UI_URL || 'http://localhost:3003',
  api: process.env.API_URL || 'http://localhost:3001',
  tenant: process.env.TENANT_UI_URL || 'http://localhost:3002',
};

function targetFor(pathname) {
  if (pathname.startsWith('/api')) return TARGETS.api;
  if (pathname.startsWith('/admin')) return TARGETS.admin;
  return TARGETS.tenant;
}

const server = http.createServer((req, res) => {
  const pathname = req.url ? new URL(req.url, 'http://localhost').pathname : '/';
  const target = targetFor(pathname);

  const options = {
    method: req.method,
    headers: req.headers,
  };

  const proxyReq = http.request(target + (req.url || '/'), options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
    proxyRes.pipe(res);
  });

  proxyReq.on('error', (err) => {
    console.error(`[proxy] upstream error for ${req.url}:`, err.message);
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
    res.end('Bad gateway: ' + err.message);
  });

  req.pipe(proxyReq);
});

server.listen(PORT, () => {
  console.log(`[proxy] listening on http://localhost:${PORT}`);
  console.log(`[proxy]   /admin -> ${TARGETS.admin}`);
  console.log(`[proxy]   /api   -> ${TARGETS.api}`);
  console.log(`[proxy]   /      -> ${TARGETS.tenant}`);
});
