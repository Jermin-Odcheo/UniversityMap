import { parseWktPoint } from '../utils/coordinateValidator.js';
import { extractHost } from '../utils/universityMatcher.js';

const SPARQL_ENDPOINT = 'https://query.wikidata.org/sparql';
const MW_API_ENDPOINT = 'https://www.wikidata.org/w/api.php';
const DEFAULT_UA = 'GlobalUniversityExplorer/1.0 (+https://github.com/Hipo/university-domains-list)';

// Core higher-education & specialized institute QIDs in Wikidata
const HIGHER_ED_TYPES = [
  'wd:Q3918',     // university
  'wd:Q38723',    // higher education institution
  'wd:Q875538',   // public university
  'wd:Q902104',   // private university
  'wd:Q1371037',  // institute of technology
  'wd:Q189004',   // college
  'wd:Q15936437', // research university
  'wd:Q1378097',  // university college
  'wd:Q4671277',  // academic institution
  'wd:Q1365560',  // polytechnic
  'wd:Q1321960',  // community college
  'wd:Q948192',   // medical school
  'wd:Q1322638',  // business school
  'wd:Q233324',   // seminary
  'wd:Q1469420',  // film school
  'wd:Q1227591',  // art school
  'wd:Q184485',   // conservatory
  'wd:Q23002054', // private for-profit educational institution
  'wd:Q23002039', // private not-for-profit educational institution
  'wd:Q11303721', // school of higher education
  'wd:Q31855'     // research institute
];

const ACCEPTED_P31_QIDS = new Set([
  'Q3918', 'Q38723', 'Q875538', 'Q902104', 'Q1371037', 'Q189004', 'Q15936437',
  'Q1378097', 'Q23002054', 'Q23002039', 'Q4671277', 'Q11303721', 'Q1365560',
  'Q1321960', 'Q948192', 'Q1322638', 'Q233324', 'Q1469420', 'Q1227591', 'Q184485',
  'Q31855', 'Q2385804', 'Q5341295', 'Q62078547', 'Q209465', 'Q2467461', 'Q1664720',
  'Q15407973', 'Q135010', 'Q3354859', 'Q11894488', 'Q168845'
]);

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, options = {}, retries = 3) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        signal: AbortSignal.timeout(30000),
        headers: {
          'User-Agent': DEFAULT_UA,
          ...(options.headers || {})
        }
      });
      if (res.ok) return res;
      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        const retryAfter = Number.parseInt(res.headers.get('retry-after') || '0', 10);
        const waitMs = Math.max(retryAfter * 1000, 1500 * Math.pow(2, attempt));
        await sleep(waitMs);
        continue;
      }
      throw new Error(`Wikidata HTTP ${res.status}: ${res.statusText}`);
    } catch (err) {
      if (attempt < retries) {
        await sleep(1500 * Math.pow(2, attempt));
        continue;
      }
      throw err;
    }
  }
}

/**
 * Fetches a map of ISO 3166-1 alpha-2 codes -> Wikidata country QIDs.
 */
export async function fetchCountryQidMap() {
  const query = `SELECT ?country ?cc WHERE { ?country wdt:P297 ?cc . }`;
  const url = `${SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(query)}`;
  const res = await fetchWithRetry(url, {
    headers: { Accept: 'application/sparql-results+json' }
  });
  const data = await res.json();
  const map = {};
  for (const row of data?.results?.bindings || []) {
    const cc = row.cc?.value?.toUpperCase();
    const qid = row.country?.value?.split('/').pop();
    if (cc && qid) map[cc] = qid;
  }
  return map;
}

/**
 * Queries Wikidata SPARQL for higher-education institutions in a country (or batch of country QIDs).
 * Intentionally omits expensive label joins so Blazegraph uses direct P17+P31+P625 indexes in ~1-4s.
 */
export async function fetchWikidataInstitutionsByCountryQids(countryQids) {
  const countryValues = countryQids.map((q) => `wd:${q}`).join(' ');
  const typesClause = HIGHER_ED_TYPES.join(' ');
  const query = `
    SELECT ?item ?country ?coord ?website WHERE {
      VALUES ?country { ${countryValues} }
      VALUES ?type { ${typesClause} }
      ?item wdt:P17 ?country ;
            wdt:P31 ?type ;
            wdt:P625 ?coord .
      OPTIONAL { ?item wdt:P856 ?website . }
    }
  `;

  const url = `${SPARQL_ENDPOINT}?format=json&query=${encodeURIComponent(query)}`;
  const res = await fetchWithRetry(url, {
    headers: { Accept: 'application/sparql-results+json' }
  });
  const data = await res.json();
  const byQid = new Map();

  for (const row of data?.results?.bindings || []) {
    const uri = row.item?.value;
    if (!uri) continue;
    const qid = uri.split('/').pop();
    const countryQid = row.country?.value?.split('/').pop();
    const point = parseWktPoint(row.coord?.value);
    if (!point || !countryQid) continue;

    if (!byQid.has(qid)) {
      byQid.set(qid, {
        qid,
        countryQid,
        websites: new Set(),
        coords: []
      });
    }
    const entry = byQid.get(qid);
    if (row.website?.value) entry.websites.add(row.website.value);

    const existsCoord = entry.coords.some(
      (c) => Math.abs(c.latitude - point.latitude) < 0.0005 && Math.abs(c.longitude - point.longitude) < 0.0005
    );
    if (!existsCoord) {
      entry.coords.push(point);
    }
  }

  return [...byQid.values()].map((entry) => ({
    qid: entry.qid,
    countryQid: entry.countryQid,
    websites: [...entry.websites],
    hosts: [...entry.websites].map(extractHost).filter(Boolean),
    coords: entry.coords
  }));
}

/**
 * Searches Wikidata entities by name and returns top QID candidates.
 */
export async function searchWikidataEntities(name, limit = 5) {
  const url =
    `${MW_API_ENDPOINT}?action=wbsearchentities&format=json&language=en&type=item&limit=${limit}&search=` +
    encodeURIComponent(name);
  const res = await fetchWithRetry(url);
  const data = await res.json();
  return (data.search || []).map((item) => ({
    qid: item.id,
    label: item.label || '',
    description: item.description || '',
    aliases: item.aliases || []
  }));
}

/**
 * Fetches full Wikidata entity records in batches of up to 50 QIDs.
 */
export async function fetchWikidataEntitiesBatch(qids, props = 'labels|aliases|claims|descriptions') {
  if (!qids.length) return {};
  const unique = [...new Set(qids)].slice(0, 50);
  const url =
    `${MW_API_ENDPOINT}?action=wbgetentities&format=json&props=${encodeURIComponent(props)}&languages=en|mul&ids=` +
    encodeURIComponent(unique.join('|'));
  const res = await fetchWithRetry(url);
  const data = await res.json();
  return data.entities || {};
}

export function extractClaimEntityIds(claims, prop) {
  return (claims?.[prop] || [])
    .map((c) => c?.mainsnak?.datavalue?.value?.id)
    .filter(Boolean);
}

export function extractClaimStrings(claims, prop) {
  return (claims?.[prop] || [])
    .map((c) => {
      const val = c?.mainsnak?.datavalue?.value;
      if (typeof val === 'string') return val;
      if (val && typeof val.text === 'string') return val.text;
      return null;
    })
    .filter(Boolean);
}

export function extractClaimCoordsWithQualifiers(claims, prop = 'P625') {
  const out = [];
  for (const c of claims?.[prop] || []) {
    const v = c?.mainsnak?.datavalue?.value;
    if (!v || typeof v.latitude !== 'number' || typeof v.longitude !== 'number') continue;
    const partQids = (c.qualifiers?.P518 || c.qualifiers?.P276 || [])
      .map((q) => q?.datavalue?.value?.id)
      .filter(Boolean);
    out.push({
      latitude: v.latitude,
      longitude: v.longitude,
      qualifierQids: partQids
    });
  }
  return out;
}

export function getEntityPrimaryName(entity) {
  return entity?.labels?.en?.value || entity?.labels?.mul?.value || '';
}

export function getEntityAllNames(entity) {
  const names = [];
  if (entity?.labels?.en?.value) names.push(entity.labels.en.value);
  if (entity?.labels?.mul?.value) names.push(entity.labels.mul.value);
  for (const al of entity?.aliases?.en || []) {
    if (al?.value) names.push(al.value);
  }
  return [...new Set(names)];
}

export function isEducationalWikidataEntity(entity) {
  const p31Ids = extractClaimEntityIds(entity?.claims, 'P31');
  if (p31Ids.some((id) => ACCEPTED_P31_QIDS.has(id))) return true;
  const desc = (entity?.descriptions?.en?.value || '').toLowerCase();
  return /\b(university|college|institute|polytechnic|academy|seminary|school|faculty|conservatory)\b/.test(
    desc
  );
}
