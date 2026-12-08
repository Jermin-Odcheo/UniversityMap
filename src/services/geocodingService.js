import { isValidNominatimInstitution } from '../utils/coordinateValidator.js';
import { scoreCandidateMatch } from '../utils/universityMatcher.js';

const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const DEFAULT_UA = 'GlobalUniversityExplorer/1.0 (+https://github.com/Hipo/university-domains-list)';

function extractCityFromAddress(address = {}) {
  return (
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.county ||
    null
  );
}

function formatNominatimAddress(address = {}) {
  const parts = [
    [address.house_number, address.road].filter(Boolean).join(' '),
    address.suburb || address.neighbourhood,
    extractCityFromAddress(address),
    address.state || address.province,
    address.postcode,
    address.country
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

/**
 * Queries OpenStreetMap Nominatim for a university and validates the returned location
 * against country code, educational entity type, and institution name/website match.
 * Callers must enforce >= 1100ms delay between requests per Nominatim usage policy.
 */
export async function queryNominatimForUniversity(university) {
  const cc = university.alpha_two_code ? university.alpha_two_code.toLowerCase() : '';
  const queryParts = [university.name];
  if (university['state-province']) {
    queryParts.push(university['state-province']);
  }

  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    extratags: '1',
    namedetails: '1',
    limit: '6',
    q: queryParts.join(', ')
  });
  if (cc) params.set('countrycodes', cc);

  const url = `${NOMINATIM_ENDPOINT}?${params.toString()}`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': DEFAULT_UA,
      'Accept-Language': 'en'
    }
  });

  if (!res.ok) {
    throw new Error(`Nominatim HTTP ${res.status}: ${res.statusText}`);
  }

  const results = await res.json();
  if (!Array.isArray(results) || results.length === 0) {
    return null;
  }

  const validCandidates = [];
  for (const item of results) {
    const check = isValidNominatimInstitution(item, university);
    if (!check.valid) continue;

    const website = item.extratags?.website || item.extratags?.['contact:website'] || null;
    const altNames = Object.values(item.namedetails || {});
    const match = scoreCandidateMatch(university, {
      name: item.name || item.namedetails?.['name:en'] || item.display_name?.split(',')[0],
      altNames,
      website
    });

    if (!match.matched) continue;

    validCandidates.push({
      item,
      check,
      match,
      city: extractCityFromAddress(item.address),
      address: formatNominatimAddress(item.address) || item.display_name || null,
      campus: item.extratags?.['campus'] || item.name || null
    });
  }

  if (validCandidates.length === 0) {
    return null;
  }

  validCandidates.sort((a, b) => b.match.score - a.match.score);
  const best = validCandidates[0];

  const campuses =
    validCandidates.length > 1
      ? validCandidates
          .filter((c, idx, arr) => {
            if (idx === 0) return true;
            return !arr
              .slice(0, idx)
              .some(
                (prev) =>
                  Math.abs(prev.check.latitude - c.check.latitude) < 0.002 &&
                  Math.abs(prev.check.longitude - c.check.longitude) < 0.002
              );
          })
          .map((c) => ({
            name: c.campus || university.name,
            city: c.city,
            latitude: c.check.latitude,
            longitude: c.check.longitude
          }))
      : undefined;

  return {
    latitude: best.check.latitude,
    longitude: best.check.longitude,
    city: best.city,
    campus: campuses && campuses.length > 1 ? `${best.city || 'Main'} Campus` : best.campus,
    address: best.address,
    source: 'OpenStreetMap Nominatim',
    verified: false,
    status: best.match.confidence === 'high' ? 'matched' : 'uncertain',
    needsManualVerification: best.match.confidence !== 'high',
    osmId: `${best.item.osm_type}/${best.item.osm_id}`,
    matchMethod: best.match.method,
    matchConfidence: best.match.confidence,
    ...(campuses && campuses.length > 1 ? { campuses } : {})
  };
}
