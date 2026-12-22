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
