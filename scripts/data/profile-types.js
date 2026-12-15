import { writeFile } from 'node:fs/promises';
import { wikidataLabels } from './profile-cache.js';
import { read } from './profile-data.js';

const entities = read('scripts/cache/wikidata-entities-cache.json');
const counts = new Map();
for (const r of read('src/data/universities_enriched.json')) {
  for (const id of entities[r.location?.wikidataId]?.p31 || []) {
    counts.set(id, (counts.get(id) || 0) + 1);
  }
}
const ids = [...counts]
  .filter(([, n]) => n >= 5)
  .sort((a, b) => b[1] - a[1])
  .map(([id]) => id);
const types = read('src/data/profile-types.json');
for (let i = 0; i < ids.length; i += 50) {
  const batch = ids.slice(i, i + 50);
  const labels = await wikidataLabels(batch);
  if (!labels) throw Error('No labels, retaining previous type data');
  for (const id of batch) {
    const name = labels.get(id)?.name;
    if (
      name &&
      /\b(university|college|school|institute|institution|academy|polytechnic|universities|colleges)\b/i.test(
        name
      )
    )
      types[id] = labels.get(id);
  }
}
await writeFile('src/data/profile-types.json', JSON.stringify(types, null, 2) + '\n');
console.log(Object.keys(types).length, 'institution types');
