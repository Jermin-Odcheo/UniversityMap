import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '../src/data/universities.json');
const HIPO_RAW_URL =
  'https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json';

async function fetchHipoDataset() {
  console.log(`Fetching Hipo dataset from ${HIPO_RAW_URL}...`);
  const response = await fetch(HIPO_RAW_URL, {
    headers: {
      'User-Agent': 'GlobalUniversityExplorer/1.0 (+https://github.com/Hipo/university-domains-list)'
    }
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch Hipo dataset: HTTP ${response.status} ${response.statusText}`);
  }
  const data = await response.json();
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('Downloaded Hipo dataset is empty or not an array');
  }

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(data, null, 2), 'utf8');
  console.log(`Saved ${data.length} universities to ${OUTPUT_PATH}`);
}

fetchHipoDataset().catch((err) => {
  console.error(err);
  process.exit(1);
});
