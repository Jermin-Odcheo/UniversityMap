import { slugify } from './seoCatalog.js';
import { normalizeCountryName } from './continents.js';

export function profilePaths(records) {
  const paths = records.map(r => {
    const country = slugify(normalizeCountryName(r.country, r.alpha_two_code) || r.alpha_two_code || 'unknown');
    return '/universities/' + country + '/' + (slugify(r.name).slice(0, 95) || 'institution');
  });
  const counts = new Map();
  for (const path of paths) counts.set(path, (counts.get(path) || 0) + 1);
  const seen = new Set();
  const result = paths.map((path, i) => {
    let candidate = path;
    if (counts.get(path) !== 1) {
      const r = records[i];
      const domainSuffix = slugify((r.domains || []).join('-')).slice(0, 40);
      const qidSuffix = slugify(r.wikidata_id || r.location?.wikidataId || '');
      candidate = path + '-' + (qidSuffix || domainSuffix || String(i));
    }
    if (seen.has(candidate)) {
      const qidSuffix = slugify(records[i].wikidata_id || records[i].location?.wikidataId || String(i));
      candidate = `${candidate}-${qidSuffix}`;
    }
    seen.add(candidate);
    return candidate;
  });
  return result;
}
