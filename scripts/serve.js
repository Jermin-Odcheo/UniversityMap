import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};
export function productionServer(root = resolve('dist')) {
  const registry = resolve(root, 'redirects.json');
  const redirects = existsSync(registry) ? JSON.parse(readFileSync(registry, 'utf8')) : {};
  return createServer(async (req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end();
    }
    try {
      if (!req.url.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) {
        res.writeHead(400);
        return res.end('Bad request');
      }
      const url = new URL(req.url, 'http://localhost');
      const path = decodeURIComponent(url.pathname);
      if (path.startsWith('//') || /[\\:\x00-\x1f\x7f]/.test(path) || path.split('/').includes('..')) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        return res.end('Bad request');
      }
      const redirect = (pathname) => {
        const target = pathname.split('/').map(encodeURIComponent).join('/') || '/';
        res.writeHead(301, { Location: target + url.search });
        res.end();
      };
      const clean = path.replace(/\/{2,}/g, '/').replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';
      if (redirects[clean]) return redirect(redirects[clean]);
      if (clean !== path && clean !== '/404') return redirect(clean);
      let file = resolve(root, '.' + path);
      if (file !== root && !file.startsWith(root + sep)) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        return res.end('Bad request');
      }
      let exists = await stat(file).catch(() => null);
      if (exists?.isDirectory()) {
        file = resolve(file, 'index.html');
        exists = await stat(file).catch(() => null);
      }
      const missing = !exists?.isFile() || path === '/404.html';
      if (missing) file = resolve(root, '404.html');
      const headers = {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
        'Cache-Control': path.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=0, must-revalidate',
        'X-Content-Type-Options': 'nosniff'
      };
      if (url.search || missing || path === '/404' || path === '/404.html')
        headers['X-Robots-Tag'] = 'noindex, follow';
      if (missing) headers['Cache-Control'] = 'no-store';
      if (!missing && /\.(js|css|xml)$/.test(file)) {
        headers.Vary = 'Accept-Encoding';
        const gzip = (req.headers['accept-encoding'] || '').split(',').some(value =>
          /^gzip\s*(?:;\s*q=(?:1(?:\.0*)?|0?\.\d*[1-9]\d*))?$/i.test(value.trim()));
        if (gzip && await stat(file + '.gz').catch(() => null)) {
          headers['Content-Encoding'] = 'gzip';
          file += '.gz';
        }
      }
      const body = req.method === 'HEAD' ? undefined : await readFile(file);
      res.writeHead(missing ? 404 : 200, headers);
      res.end(body);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Bad request');
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.PORT || 4173);
  productionServer().listen(port, () => console.log(`UniMap production server listening on ${port}`));
}
