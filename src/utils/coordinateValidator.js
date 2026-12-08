/**
 * Validates geographic coordinates and ensures geocoding results represent
 * actual educational institutions rather than administrative regions or cities.
 */

const REJECTED_OSM_CATEGORIES = new Set([
  'boundary',
  'place'
]);

const REJECTED_OSM_ADDRESSTYPES = new Set([
  'country',
  'state',
  'province',
  'region',
  'county',
  'district',
  'city',
  'town',
  'village',
  'municipality',
  'suburb',
  'postcode'
]);

const ACCEPTED_OSM_AMENITIES = new Set([
  'university',
  'college',
  'school',
  'research_institute'
]);

export function isValidLatLng(lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  // Null Island check (0, 0) - never accept fabricated/default 0,0
  if (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001) return false;
  return true;
}

export function parseWktPoint(wkt) {
  if (!wkt || typeof wkt !== 'string') return null;
  const match = wkt.match(/Point\(\s*([-+]?\d*\.?\d+)\s+([-+]?\d*\.?\d+)\s*\)/i);
  if (!match) return null;
  const lng = Number.parseFloat(match[1]);
  const lat = Number.parseFloat(match[2]);
  if (!isValidLatLng(lat, lng)) return null;
  return { latitude: lat, longitude: lng };
}

export function isValidCountryMatch(university, candidateCountryCode) {
  if (!university?.alpha_two_code || !candidateCountryCode) return false;
  return String(university.alpha_two_code).toUpperCase() === String(candidateCountryCode).toUpperCase();
}

/**
 * Validates an OSM Nominatim result so we never accept a city, province, or country centroid.
 */
export function isValidNominatimInstitution(result, university) {
  if (!result) return { valid: false, reason: 'empty_result' };

  const lat = Number.parseFloat(result.lat);
  const lng = Number.parseFloat(result.lon);
  if (!isValidLatLng(lat, lng)) {
    return { valid: false, reason: 'invalid_coordinates' };
  }

  const countryCode = result.address?.country_code;
  if (!isValidCountryMatch(university, countryCode)) {
    return { valid: false, reason: 'country_mismatch' };
  }

  const category = (result.category || result.class || '').toLowerCase();
  const type = (result.type || '').toLowerCase();
  const addresstype = (result.addresstype || '').toLowerCase();

  // Reject administrative boundaries, cities, states, countries
  if (REJECTED_OSM_CATEGORIES.has(category)) {
    return { valid: false, reason: `rejected_category:${category}` };
  }
  if (REJECTED_OSM_ADDRESSTYPES.has(addresstype)) {
    return { valid: false, reason: `rejected_addresstype:${addresstype}` };
  }

  // Must either be an educational amenity/building/landuse/office or have educational tag
  const isEducationalAmenity =
    (category === 'amenity' && ACCEPTED_OSM_AMENITIES.has(type)) ||
    (category === 'building' && ['university', 'college', 'school'].includes(type)) ||
    (category === 'landuse' && ['education', 'university'].includes(type)) ||
    (category === 'office' && type === 'educational_institution') ||
    ACCEPTED_OSM_AMENITIES.has(addresstype);

  if (!isEducationalAmenity) {
    return { valid: false, reason: `non_educational_osm_type:${category}/${type}/${addresstype}` };
  }

  return { valid: true, latitude: lat, longitude: lng };
}

export function normalizeLocation(location) {
  if (!location || !isValidLatLng(location.latitude, location.longitude)) {
    return {
      latitude: null,
      longitude: null,
      city: null,
      campus: null,
      address: null,
      source: null,
      verified: false,
      status: 'unmatched',
      needsManualVerification: true
    };
  }

  return {
    latitude: Number(location.latitude.toFixed(6)),
    longitude: Number(location.longitude.toFixed(6)),
    city: location.city || null,
    campus: location.campus || null,
    address: location.address || null,
    source: location.source || null,
    verified: Boolean(location.verified),
    status: location.status || 'matched',
    needsManualVerification: Boolean(location.needsManualVerification),
    ...(location.wikidataId ? { wikidataId: location.wikidataId } : {}),
    ...(location.osmId ? { osmId: location.osmId } : {}),
    ...(location.matchMethod ? { matchMethod: location.matchMethod } : {}),
    ...(location.matchConfidence ? { matchConfidence: location.matchConfidence } : {}),
    ...(Array.isArray(location.campuses) && location.campuses.length > 0
      ? { campuses: location.campuses }
      : {})
  };
}
