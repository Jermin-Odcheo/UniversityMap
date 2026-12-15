import { slugify } from './seoCatalog.js';
import { normalizeCountryName } from './continents.js';

export function profilePaths(records) {
  const paths = records.map(r => {
    const country = slugify(normalizeCountryName(r.country, r.alpha_two_code));
    return '/universities/' + country + '/' + (slugify(r.name).slice(0, 95) || 'institution');
  });
  const counts = new Map();
  for (const path of paths) counts.set(path, (counts.get(path) || 0) + 1);
  const result = paths.map((path,i) => counts.get(path) === 1 ? path :
    path + '-' + slugify((records[i].domains || []).join('-')).slice(0, 50));
  if (new Set(result).size !== records.length) throw Error('Ambiguous profile paths');
  return result;
}
