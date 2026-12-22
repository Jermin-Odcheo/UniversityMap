/**
 * Normalization and similarity scoring for matching Hipo university records
 * against Wikidata institution entries.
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
 * Builds fast Map-based lookup indexes over the Hipo university dataset
 * so Wikidata-primary matching avoids O(N*M) full scans.
 */
export function buildHipoIndexes(hipoRecords) {
  const byHost = new Map();
  const byBaseDomain = new Map();
  const byExactNameCountry = new Map();
  const byNormNameCountry = new Map();
  const byCountryToken = new Map();

  const pushToMap = (map, key, value) => {
    if (!key) return;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(value);
  };

  for (let i = 0; i < hipoRecords.length; i++) {
    const rec = hipoRecords[i];
    const cc = String(rec.alpha_two_code || '').toUpperCase();
    const rawName = String(rec.name || '').trim();
    const normName = normalizeName(rawName);
    const entry = {
      index: i,
      record: rec,
      cc,
      rawNameLower: rawName.toLowerCase(),
      normName,
      tokens: tokenizeInstitutionName(rawName),
      hosts: getUniversityHosts(rec)
    };

    for (const host of entry.hosts) {
      pushToMap(byHost, host, entry);
      const base = getRegisteredBaseDomain(host);
      if (base) pushToMap(byBaseDomain, base, entry);
    }

    if (cc && entry.rawNameLower) {
      pushToMap(byExactNameCountry, `${cc}::${entry.rawNameLower}`, entry);
    }
    if (cc && normName) {
      pushToMap(byNormNameCountry, `${cc}::${normName}`, entry);
    }
    if (cc && entry.tokens.length > 0) {
      // Index by distinctive tokens (up to 4) for fast same-country fuzzy lookup
      const seen = new Set();
      for (const tok of entry.tokens) {
        if (tok.length < 3 || seen.has(tok)) continue;
        seen.add(tok);
        pushToMap(byCountryToken, `${cc}::${tok}`, entry);
        if (seen.size >= 4) break;
      }
    }
  }

  return {
    byHost,
    byBaseDomain,
    byExactNameCountry,
    byNormNameCountry,
    byCountryToken,
    totalHipo: hipoRecords.length
  };
}

function pickBestCountryCandidate(list, cc) {
  if (!list || list.length === 0) return null;
  if (cc) {
    const sameCountry = list.filter((e) => e.cc === cc);
    if (sameCountry.length > 0) return sameCountry[0];
  }
  return list.length === 1 ? list[0] : null;
}

/**
 * Matches a Wikidata university record against pre-built Hipo Map indexes.
 * Priority:
 *   1. Official website domains (Wikidata P856)
 *   2. Exact university name and country code
 *   3. Normalised university name and country code
 *   4. Alternative university names and aliases
 *   5. High-confidence fuzzy matching within the same country
 */
export function matchWikidataToHipo(wikidataRecord, hipoIndexes) {
  const cc = String(wikidataRecord?.alpha_two_code || '').toUpperCase();
  const primaryName = String(wikidataRecord?.name || '').trim();
  const altNames = Array.isArray(wikidataRecord?.altNames) ? wikidataRecord.altNames : [];
  const websites = Array.isArray(wikidataRecord?.websites) ? wikidataRecord.websites : [];

  const wdHosts = [...new Set(websites.map(extractHost).filter(Boolean))];

  // 1. Official website domain match (P856)
  for (const host of wdHosts) {
    const exactList = hipoIndexes.byHost.get(host);
    if (exactList?.length) {
      const picked = pickBestCountryCandidate(exactList, cc);
      if (picked) {
        return {
          matched: true,
          matchMethod: 'domain',
          confidence: picked.cc === cc ? 0.99 : 0.95,
          hipoIndex: picked.index,
          hipoRecord: picked.record
        };
      }
    }
  }
  for (const host of wdHosts) {
    const base = getRegisteredBaseDomain(host);
    if (!base) continue;
    const baseList = hipoIndexes.byBaseDomain.get(base);
    if (baseList?.length) {
      const sameCountry = cc ? baseList.filter((e) => e.cc === cc) : baseList;
      if (sameCountry.length === 1) {
        const picked = sameCountry[0];
        const nameScore = primaryName ? nameMatchScore(primaryName, picked.record.name) : 0;
        if (nameScore >= 0.45) {
          return {
            matched: true,
            matchMethod: 'base_domain',
            confidence: Number(Math.max(0.9, nameScore).toFixed(2)),
            hipoIndex: picked.index,
            hipoRecord: picked.record
          };
        }
      }
    }
  }

  // 2. Exact university name and country code
  if (cc && primaryName) {
    const exact = hipoIndexes.byExactNameCountry.get(`${cc}::${primaryName.toLowerCase()}`);
    if (exact?.length) {
      return {
        matched: true,
        matchMethod: 'exact_name_country',
        confidence: 1.0,
        hipoIndex: exact[0].index,
        hipoRecord: exact[0].record
      };
    }
  }

  // 3. Normalized university name and country code
  const normPrimary = normalizeName(primaryName);
  if (cc && normPrimary) {
    const normList = hipoIndexes.byNormNameCountry.get(`${cc}::${normPrimary}`);
    if (normList?.length) {
      return {
        matched: true,
        matchMethod: 'normalized_name_country',
        confidence: 0.95,
        hipoIndex: normList[0].index,
        hipoRecord: normList[0].record
      };
    }
  }

  // 4. Alternative university names and aliases (same country)
  if (cc && altNames.length > 0) {
    for (const alt of altNames) {
      if (!alt || alt === primaryName) continue;
      const normAlt = normalizeName(alt);
      if (!normAlt || normAlt === normPrimary) continue;
      const altList = hipoIndexes.byNormNameCountry.get(`${cc}::${normAlt}`);
      if (altList?.length) {
        return {
          matched: true,
          matchMethod: 'alias_name_country',
          confidence: 0.9,
          hipoIndex: altList[0].index,
          hipoRecord: altList[0].record
        };
      }
    }
  }

  // 5. High-confidence fuzzy matching within the same country (token-bucketed)
  if (cc && normPrimary) {
    const allNames = [primaryName, ...altNames].filter(Boolean);
    const candidateMap = new Map();
    for (const nm of allNames) {
      const tokens = tokenizeInstitutionName(nm);
      for (const tok of tokens) {
        if (tok.length < 3) continue;
        const bucket = hipoIndexes.byCountryToken.get(`${cc}::${tok}`);
        if (!bucket || bucket.length > 250) continue; // skip overly generic tokens like "university"
        for (const entry of bucket) {
          if (!candidateMap.has(entry.index)) candidateMap.set(entry.index, entry);
        }
      }
    }

    let bestEntry = null;
    let bestScore = 0;
    for (const entry of candidateMap.values()) {
      let score = 0;
      for (const nm of allNames) {
        const s = nameMatchScore(nm, entry.record.name);
        if (s > score) score = s;
        if (score >= 1) break;
      }
      if (score > bestScore) {
        bestScore = score;
        bestEntry = entry;
      }
    }

    if (bestEntry && bestScore >= 0.88) {
      return {
        matched: true,
        matchMethod: 'fuzzy_name_country',
        confidence: Number(bestScore.toFixed(2)),
        hipoIndex: bestEntry.index,
        hipoRecord: bestEntry.record
      };
    }
  }

  return {
    matched: false,
    matchMethod: null,
    confidence: null,
    hipoIndex: null,
    hipoRecord: null
  };
}
