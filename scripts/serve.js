import { createServer } from 'node:http';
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
      let file = resolve(root, '.' + path);
      if (file !== root && !file.startsWith(root + sep)) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        return res.end('Bad request');
      }
      let exists = await stat(file).catch(() => null);
      if (exists?.isDirectory()) {
        if (path !== '/' && path.endsWith('/')) return redirect(path.slice(0, -1));
        file = resolve(file, 'index.html');
        exists = await stat(file).catch(() => null);
      }
      if (exists?.isFile() && path.endsWith('/index.html')) {
        return redirect(path.slice(0, -11));
      }
      const missing = !exists?.isFile();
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
