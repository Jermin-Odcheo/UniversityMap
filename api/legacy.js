import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const redirects = JSON.parse(readFileSync(join(process.cwd(), 'dist/redirects.json'), 'utf8'));

export default function legacy(req, res) {
  const { legacySlug, ...params } = req.query;
  // Vercel also adds the rewrite's :slug capture to the function query.
  if (params.slug === legacySlug) delete params.slug;
  const target = typeof legacySlug === 'string' && redirects['/university/' + legacySlug];
  if (!target) {
    res.writeHead(404, { 'X-Robots-Tag': 'noindex' });
    return res.end('University not found');
  }
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    for (const item of [].concat(value)) query.append(key, item);
  }
  res.writeHead(301, { Location: target + (query.size ? '?' + query : '') });
  res.end();
}
