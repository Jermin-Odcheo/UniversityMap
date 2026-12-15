import { readFile, writeFile } from 'node:fs/promises';
import { buildCatalog } from '../../src/utils/seoCatalog.js';
const file = 'src/data/university-seo-slugs.json';
const registry = JSON.parse(await readFile(file,'utf8').catch(()=>'{}'));
const data = JSON.parse(await readFile('src/data/universities_enriched.json','utf8'));
for (const p of buildCatalog(data, registry).profiles) registry[p.location.wikidataId] = p.slug;
// Retain retired IDs so reintroduced records keep their established URLs.
await writeFile(file,JSON.stringify(Object.fromEntries(Object.entries(registry).sort()),null,2)+'\n');
console.log(`Retained ${Object.keys(registry).length} university URL identities.`);
