// Serves the built app on Railway. It replaces what Vercel did: static files, every other address to index.html, and
// /r/:code, the share page (api/share.ts), which Vercel ran as a function. TLS ends at the edge.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import serveHandler from 'serve-handler';
import share from './share.mjs';

const root = fileURLToPath(new URL('./dist', import.meta.url));
const header = (key, value) => ({ key, value });
const options = {
  public: root,
  cleanUrls: false,
  directoryListing: false,
  rewrites: [{ source: '**', destination: '/index.html' }],
  headers: [
    { source: '**', headers: [header('Cache-Control', 'public, max-age=0, must-revalidate')] },
    { source: 'assets/**', headers: [header('Cache-Control', 'public, max-age=31536000, immutable')] },
    // The service worker and its files must never be kept, or an old version stays on the phone.
    { source: '{sw.js,registerSW.js,manifest.webmanifest,index.html}', headers: [header('Cache-Control', 'no-cache, no-store, must-revalidate')] },
  ],
};

createServer(async (req, res) => {
  try {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const url = new URL(req.url ?? '/', 'http://localhost');
    const code = /^\/r\/([^/]+)\/?$/.exec(url.pathname)?.[1];
    if (code) {
      req.query = { ...Object.fromEntries(url.searchParams), code: decodeURIComponent(code) };
      res.status = (value) => ((res.statusCode = value), res);
      res.send = (body) => (res.end(body), res);
      res.redirect = (status, location) => (res.writeHead(status, { Location: location }), res.end(), res);
      return await share(req, res);
    }
    // A missing file under /assets is a 404, never the page: a cached page in place of a script would break the app.
    if (url.pathname.startsWith('/assets/') && !existsSync(join(root, normalize(decodeURIComponent(url.pathname))))) {
      res.statusCode = 404;
      return res.end();
    }
    return await serveHandler(req, res, options);
  } catch (error) {
    console.error(error);
    if (!res.headersSent) res.statusCode = 500;
    res.end();
  }
}).listen(Number(process.env.PORT || 8080), '0.0.0.0');
