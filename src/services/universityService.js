import { isWebsite } from '../utils/seoCatalog.js';
import { getContinent, normalizeCountryName } from '../utils/continents.js';
import { isValidLatLng } from '../utils/coordinateValidator.js';
import { classifyInstitutionType } from '../utils/entityFilter.js';

const LOCAL_OVERRIDES_KEY = 'gue_manual_verifications_v1';

export function migrateLocalOverridesToQids(overrides, records = []) {
  if (!overrides || typeof overrides !== 'object') return {};
  const entries = Object.entries(overrides);
  if (entries.length === 0) return {};

  const migrated = {};
  let changed = false;

  // Build lookup helpers from legacy ID formats -> wikidata_id
  const byLegacySlug = new Map();
  const byLegacyKey = new Map();
  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    const qid = rec.wikidata_id || rec.location?.wikidataId;
    if (!qid) continue;
    const domain = rec.domains?.[0] || 'nodomain';
    const code = (rec.alpha_two_code || 'XX').toLowerCase();
    const slug = String(rec.name || 'uni')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);
    byLegacySlug.set(`${code}-${slug}-${domain}`, qid);
    byLegacyKey.set(`${String(rec.alpha_two_code || '').toUpperCase()}::${rec.name}::${rec.domains?.[0] || ''}`, qid);
  }

  for (const [key, value] of entries) {
    if (/^Q\d+$/.test(key)) {
      migrated[key] = value;
      continue;
    }
    const directQid = byLegacyKey.get(key);
    const slugWithoutIndex = key.replace(/-\d+$/, '');
    const slugQid = byLegacySlug.get(slugWithoutIndex);
    const resolvedQid = directQid || slugQid;
    if (resolvedQid) {
      migrated[resolvedQid] = value;
      changed = true;
    } else {
      // Preserve unrecognized entries so nothing is silently lost
      migrated[key] = value;
    }
  }

  if (changed) {
    saveLocalOverrides(migrated);
  }
  return migrated;
}

export function loadLocalOverrides(records = null) {
  try {
    const raw = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return Array.isArray(records) ? migrateLocalOverridesToQids(parsed, records) : parsed;
  } catch {
    return {};
  }
}

export function saveLocalOverrides(overrides) {
  try {
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // Ignore storage quota issues
  }
}

export function buildUniversityId(university) {
  return university?.wikidata_id || university?.location?.wikidataId || null;
}

export function enrichClientRecord(raw, index, overrides = {}) {
  const wikidataId = raw.wikidata_id || raw.location?.wikidataId || null;
  const id = buildUniversityId(raw) || raw.id || `unmapped-${index}`;
  const override = overrides[id] || (wikidataId ? overrides[wikidataId] : null);
  const baseLoc = raw.location || {};
  const mergedLoc = override ? { ...baseLoc, ...override } : baseLoc;

  const hasCoords = isValidLatLng(mergedLoc.latitude, mergedLoc.longitude);
  const location = {
    latitude: hasCoords ? mergedLoc.latitude : null,
    longitude: hasCoords ? mergedLoc.longitude : null,
    city: mergedLoc.city || null,
    campus: mergedLoc.campus || null,
    address: mergedLoc.address || null,
    source: hasCoords ? mergedLoc.source || null : null,
    verified: hasCoords ? Boolean(mergedLoc.verified) : false,
    status: hasCoords ? mergedLoc.status || 'matched' : 'unmatched',
    needsManualVerification: hasCoords ? Boolean(mergedLoc.needsManualVerification) : true,
    ...(wikidataId ? { wikidataId } : {}),
    ...(mergedLoc.osmId ? { osmId: mergedLoc.osmId } : {}),
    ...(mergedLoc.matchMethod ? { matchMethod: mergedLoc.matchMethod } : {}),
    ...(mergedLoc.matchConfidence ? { matchConfidence: mergedLoc.matchConfidence } : {}),
    ...(Array.isArray(mergedLoc.campuses) && mergedLoc.campuses.length > 0
      ? { campuses: mergedLoc.campuses }
      : {})
  };

  const normalizedCountry = normalizeCountryName(raw.country, raw.alpha_two_code);
  const continent = getContinent(raw.alpha_two_code);
  const stateProvince = raw['state-province'] || null;
  const domains = Array.isArray(raw.domains) ? raw.domains : [];
  const webPages = Array.isArray(raw.web_pages) ? raw.web_pages.filter(isWebsite) : [];
  const hipo =
    raw.hipo && typeof raw.hipo === 'object'
      ? {
          matched: Boolean(raw.hipo.matched),
          matchMethod: raw.hipo.matchMethod || null,
          confidence: typeof raw.hipo.confidence === 'number' ? raw.hipo.confidence : null
        }
      : {
          matched: domains.length > 0 || webPages.length > 0,
          matchMethod: null,
          confidence: null
        };

  const institutionType = raw.institution_type
    ? raw.institution_type
    : (Array.isArray(raw.p31) || raw.description ? classifyInstitutionType(raw) : 'unclassified');

  const dataSources = [];
  if (wikidataId) dataSources.push('wikidata');
  if (hipo.matched) dataSources.push('hipo');

  return {
    id,
    wikidata_id: wikidataId,
    index,
    name: raw.name,
    institution_type: institutionType,
    dataSources,
    country: raw.country,
    normalizedCountry,
    continent,
    alpha_two_code: raw.alpha_two_code,
    'state-province': stateProvince,
    domains,
    web_pages: webPages,
    description: raw.description || null,
    established: raw.established ?? null,
    image: raw.image || null,
    logo: raw.logo || null,
    wikipedia_url: raw.wikipedia_url || null,
    wikidata_url: raw.wikidata_url || (wikidataId ? `https://www.wikidata.org/wiki/${wikidataId}` : null),
    location,
    hipo,
    hasCoordinates: hasCoords,
    searchText: [
      wikidataId,
      raw.name,
      raw.description,
      raw.country,
      normalizedCountry,
      stateProvince,
      location.city,
      location.campus,
      ...domains,
      ...webPages
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
  };
}

let cachedDatasetPromise = null;

export async function loadEnrichedUniversities() {
  if (!cachedDatasetPromise) {
    cachedDatasetPromise = import('virtual:unimap-catalog').then(async (mod) => {
      const data = Array.isArray(mod.default) ? mod.default : mod;
      const overrides = loadLocalOverrides(data);
      const results = [];
      for (const [index, raw] of data.entries()) {
        if (index && index % 2000 === 0) {
          if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
          else await new Promise(resolve => setTimeout(resolve, 0));
        }
        const item = enrichClientRecord(raw, index, overrides);
        item.profilePath = raw.path;
        results.push(item);
      }
      return results;
    });
  }
  return cachedDatasetPromise;
}

export function computeUniversityStatistics(universities) {
  const total = universities.length;
  let withCoordinates = 0;
  let verifiedCount = 0;
  let autoMatchedUnverifiedCount = 0;
  let uncertainCount = 0;
  let unmatchedCount = 0;
  let hipoMatchedCount = 0;
  let hipoUnmatchedCount = 0;

  const countryMap = new Map();
  const continentMap = new Map();
  const sourceMap = new Map();

  for (const u of universities) {
    const hasCoords = u.hasCoordinates;
    const isVerified = hasCoords && u.location.verified;
    const isUncertain = hasCoords && u.location.status === 'uncertain';

    if (u.hipo?.matched) hipoMatchedCount++;
    else hipoUnmatchedCount++;

    if (hasCoords) {
      withCoordinates++;
      if (isVerified) {
        verifiedCount++;
      } else {
        autoMatchedUnverifiedCount++;
      }
      if (isUncertain) {
        uncertainCount++;
      }
      const src = u.location.source || 'Unknown Source';
      sourceMap.set(src, (sourceMap.get(src) || 0) + 1);
    } else {
      unmatchedCount++;
      sourceMap.set('Unavailable', (sourceMap.get('Unavailable') || 0) + 1);
    }

    const cKey = u.normalizedCountry || u.country;
    if (!countryMap.has(cKey)) {
      countryMap.set(cKey, {
        country: cKey,
        alpha_two_code: u.alpha_two_code,
        continent: u.continent,
        total: 0,
        withCoordinates: 0,
        verified: 0,
        unmatched: 0
      });
    }
    const cStat = countryMap.get(cKey);
    cStat.total++;
    if (hasCoords) cStat.withCoordinates++;
    else cStat.unmatched++;
    if (isVerified) cStat.verified++;

    const contKey = u.continent || 'Unknown';
    if (!continentMap.has(contKey)) {
      continentMap.set(contKey, {
        continent: contKey,
        total: 0,
        withCoordinates: 0,
        verified: 0,
        unmatched: 0
      });
    }
    const contStat = continentMap.get(contKey);
    contStat.total++;
    if (hasCoords) contStat.withCoordinates++;
    else contStat.unmatched++;
    if (isVerified) contStat.verified++;
  }

  const byCountry = [...countryMap.values()].sort((a, b) => b.total - a.total);
  const byContinent = [...continentMap.values()].sort((a, b) => b.total - a.total);
  const bySource = [...sourceMap.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  return {
    total,
    withCoordinates,
    verifiedCount,
    autoMatchedUnverifiedCount,
    uncertainCount,
    unmatchedCount,
    hipoMatchedCount,
    hipoUnmatchedCount,
    countriesCount: countryMap.size,
    byCountry,
    byContinent,
    bySource
  };
}
