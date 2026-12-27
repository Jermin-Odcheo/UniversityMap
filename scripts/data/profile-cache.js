import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const dir = 'scripts/cache/profiles';
let next = 0;
const paused = new Set();
export async function cached(url, days = 60) {
  await mkdir(dir, { recursive: true });
  const file = dir + '/' + createHash('sha256').update(url).digest('hex') + '.json';
  const old = await readFile(file, 'utf8')
    .then(JSON.parse)
    .catch(() => null);
  const host = new URL(url).hostname;
  if (old && Date.now() - Date.parse(old.retrieved) < days * 86400000) return old;
  if (paused.has(host)) return old;
  await delay(Math.max(0, next - Date.now()));
  next = Date.now() + (host.includes('overpass') ? 10000 : 1200);
  try {
    const response = await fetch(url, {
      headers: { 'User-Agent': 'UniMap/1.0 (https://uni-map.dev) university directory enrichment' },
      signal: AbortSignal.timeout(30000)
    });
    if ([403, 429, 503].includes(response.status)) paused.add(host);
    if (!response.ok) throw Error(String(response.status));
    const data = await response.json();
    if (data.error || data.remark) throw Error('incomplete response');
    const result = { retrieved: new Date().toISOString(), data };
    await writeFile(file + '.tmp', JSON.stringify(result));
    await rename(file + '.tmp', file);
    return result;
  } catch (error) {
    console.warn(host, error.message, old ? 'using cached response' : 'skipping');
    return old;
  }
}
export const wikidata = (id) => cached('https://www.wikidata.org/wiki/Special:EntityData/' + id + '.json');

const labels = new Map();
export async function wikidataLabels(ids) {
  const query =
    'https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels&languages=en&ids=';
  const missing = [...new Set(ids)].filter((id) => !labels.has(id));
  if (missing.length) {
    const result = await cached(query + encodeURIComponent(missing.join('|')));
    if (!result?.data.entities) return null;
    for (const [id, entity] of Object.entries(result.data.entities)) {
      labels.set(id, { name: entity.labels?.en?.value, retrieved: result.retrieved });
    }
  }
  return labels;
}
