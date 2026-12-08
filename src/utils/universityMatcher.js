/**
 * Normalization and similarity scoring for matching Hipo university records
 * against Wikidata and OpenStreetMap institution entries.
 */

export function extractHost(urlOrDomain) {
  if (!urlOrDomain) return null;
  let s = String(urlOrDomain).trim().toLowerCase();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    return u.hostname.replace(/^www\./, '').replace(/\.$/, '');
  } catch {
    return null;
  }
}

export function getRegisteredBaseDomain(host) {
  if (!host) return null;
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return host;
  // Handle common second-level academic/country domains like .ac.uk, .edu.au, .edu.cn, .edu.br, .ac.jp, .edu.in
  const sld = parts[parts.length - 2];
  if (['ac', 'edu', 'co', 'org', 'gov', 'com', 'net', 'sch'].includes(sld) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

export function getUniversityHosts(university) {
  const hosts = new Set();
  for (const d of university?.domains || []) {
    const h = extractHost(d);
    if (h) hosts.add(h);
  }
  for (const w of university?.web_pages || []) {
    const h = extractHost(w);
    if (h) hosts.add(h);
  }
  return [...hosts];
}

export function normalizeName(name) {
  if (!name) return '';
  return String(name)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP_WORDS = new Set([
  'of', 'the', 'and', 'for', 'in', 'at', 'on', 'de', 'la', 'le', 'du', 'des', 'del', 'di', 'da', 'do', 'dos', 'das', 'der', 'und', 'fuer', 'fur', 'en', 'et', 'y'
]);

export function tokenizeInstitutionName(name) {
  const norm = normalizeName(name);
  if (!norm) return [];
  return norm.split(' ').filter(t => t.length > 1 && !STOP_WORDS.has(t));
}

export function diceSimilarity(a, b) {
  const s1 = normalizeName(a);
  const s2 = normalizeName(b);
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.length < 2 || s2.length < 2) return 0;

  const bigrams = new Map();
  for (let i = 0; i < s1.length - 1; i++) {
    const bg = s1.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }

  let hits = 0;
  for (let i = 0; i < s2.length - 1; i++) {
    const bg = s2.slice(i, i + 2);
    const count = bigrams.get(bg) || 0;
    if (count > 0) {
      bigrams.set(bg, count - 1);
      hits++;
    }
  }
  return (2 * hits) / (s1.length - 1 + (s2.length - 1));
}

export function tokenOverlapScore(a, b) {
  const t1 = new Set(tokenizeInstitutionName(a));
  const t2 = new Set(tokenizeInstitutionName(b));
  if (t1.size === 0 || t2.size === 0) return 0;
  let common = 0;
  for (const t of t1) {
    if (t2.has(t)) common++;
  }
  return (2 * common) / (t1.size + t2.size);
}

export function nameMatchScore(a, b) {
  const n1 = normalizeName(a);
  const n2 = normalizeName(b);
  if (!n1 || !n2) return 0;
  if (n1 === n2) return 1;
  return Math.max(diceSimilarity(n1, n2), tokenOverlapScore(n1, n2));
}

/**
 * Scores a candidate institution (from Wikidata or OSM) against a Hipo university record.
 * Returns { matched, confidence, method, score }.
 */
export function scoreCandidateMatch(university, candidate) {
  const uniHosts = getUniversityHosts(university);
  const uniBaseDomains = new Set(uniHosts.map(getRegisteredBaseDomain).filter(Boolean));
  const candHost = extractHost(candidate.website);
  const candBase = getRegisteredBaseDomain(candHost);

  const exactHostMatch = Boolean(candHost && uniHosts.includes(candHost));
  const baseDomainMatch = Boolean(candBase && uniBaseDomains.has(candBase));

  const namesToCompare = [candidate.name, ...(candidate.altNames || [])].filter(Boolean);
  let bestNameScore = 0;
  for (const n of namesToCompare) {
    const s = nameMatchScore(university.name, n);
    if (s > bestNameScore) bestNameScore = s;
  }

  if (exactHostMatch && bestNameScore >= 0.45) {
    return { matched: true, confidence: 'high', method: 'domain+name', score: 0.98 };
  }
  if (exactHostMatch) {
    return { matched: true, confidence: 'high', method: 'domain', score: 0.92 };
  }
  if (baseDomainMatch && bestNameScore >= 0.55) {
    return { matched: true, confidence: 'high', method: 'base-domain+name', score: 0.9 };
  }
  if (bestNameScore >= 0.88) {
    return { matched: true, confidence: 'high', method: 'exact-name', score: bestNameScore };
  }
  if (bestNameScore >= 0.72) {
    return { matched: true, confidence: 'medium', method: 'fuzzy-name', score: bestNameScore };
  }
  if (baseDomainMatch && bestNameScore >= 0.3) {
    return { matched: true, confidence: 'medium', method: 'base-domain', score: 0.68 };
  }

  return { matched: false, confidence: 'low', method: 'none', score: bestNameScore };
}
