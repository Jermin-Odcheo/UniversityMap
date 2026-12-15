import { profilePaths } from '../utils/profilePaths.js';
import { isWebsite } from '../utils/seoCatalog.js';
import { getContinent, normalizeCountryName } from '../utils/continents.js';
import { isValidLatLng } from '../utils/coordinateValidator.js';

const LOCAL_OVERRIDES_KEY = 'gue_manual_verifications_v1';

export function loadLocalOverrides() {
  try {
    const raw = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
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

export function buildUniversityId(record, index) {
  const domain = (record.domains && record.domains[0]) || 'nodomain';
  const code = (record.alpha_two_code || 'XX').toLowerCase();
  const slug = String(record.name || 'uni')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `${code}-${slug}-${domain}-${index}`;
}

export function enrichClientRecord(raw, index, overrides = {}) {
  const id = raw.id || buildUniversityId(raw, index);
  const override = overrides[id];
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
    ...(mergedLoc.wikidataId ? { wikidataId: mergedLoc.wikidataId } : {}),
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

  return {
    id,
    index,
    name: raw.name,
    country: raw.country,
    normalizedCountry,
    continent,
    alpha_two_code: raw.alpha_two_code,
    'state-province': stateProvince,
    domains: Array.isArray(raw.domains) ? raw.domains : [],
    web_pages: Array.isArray(raw.web_pages) ? raw.web_pages.filter(isWebsite) : [],
    location,
    hasCoordinates: hasCoords,
    searchText: [
      raw.name,
      raw.country,
      normalizedCountry,
      stateProvince,
      location.city,
      location.campus,
      ...(raw.domains || []),
      ...(raw.web_pages || [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
  };
}

let cachedDatasetPromise = null;

export async function loadEnrichedUniversities() {
  if (!cachedDatasetPromise) {
    cachedDatasetPromise = import('../data/universities_enriched.json').then((mod) => {
      const data = Array.isArray(mod.default) ? mod.default : mod;
      const overrides = loadLocalOverrides();
      const paths = profilePaths(data);
      return data.map((raw, index) => ({ ...enrichClientRecord(raw, index, overrides), profilePath: paths[index] }));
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

  const countryMap = new Map();
  const continentMap = new Map();
  const sourceMap = new Map();

  for (const u of universities) {
    const hasCoords = u.hasCoordinates;
    const isVerified = hasCoords && u.location.verified;
    const isUncertain = hasCoords && u.location.status === 'uncertain';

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
    countriesCount: countryMap.size,
    byCountry,
    byContinent,
    bySource
  };
}
