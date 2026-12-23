import { getContinent, normalizeCountryName } from './continents.js';
import { isValidLatLng } from './coordinateValidator.js';

export const slugify = value => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Retain existing links for the historical SU dataset while displaying its corrected label.
export function countrySlug(record) {
  const code = record.alpha_two_code;
  return slugify((code === 'SU' ? record.country : normalizeCountryName(record.country, code)) || code || 'unknown');
}
export const isWebsite = url => typeof url === 'string' && /^https?:\/\/[^\s<>"']+$/i.test(url);
export const safeWebsite = record => (record.web_pages || []).find(isWebsite);
export function profileEligible(record) {
  const l = record.location || {};
  const wid = record.wikidata_id || l.wikidataId || '';
  return Boolean(record.name && record.country && record.alpha_two_code && safeWebsite(record) && l.city && /^Q\d+$/.test(wid) && isValidLatLng(l.latitude, l.longitude) && !l.needsManualVerification && l.status !== 'uncertain' && (l.verified || (record.hipo?.matched) || (l.matchConfidence === 'high' && ['domain+name', 'base-domain+name'].includes(l.matchMethod))));
}
export function buildCatalog(data, slugRegistry = {}) {
  const countries = new Map();
  const profiles = new Map();
  const namesByIdentity = new Map();
  for (const r of data) {
    const id = r.wikidata_id || r.location?.wikidataId;
    if (!id) continue;
    if (!namesByIdentity.has(id)) namesByIdentity.set(id, new Set());
    namesByIdentity.get(id).add(`${r.alpha_two_code}:${slugify(r.name)}`);
  }
  // Preserve historic single-segment URLs only for unambiguous identities.
  for (const record of [...data].sort((a,b) => a.name.localeCompare(b.name) || JSON.stringify(a).localeCompare(JSON.stringify(b)))) {
    const country = normalizeCountryName(record.country, record.alpha_two_code);
    const key = countrySlug(record);
    if (!key || !record.name || !/^[A-Z]{2}$/.test(record.alpha_two_code || '')) continue;
    if (!countries.has(key)) countries.set(key, { slug: key, name: country, continent: getContinent(record.alpha_two_code), records: [] });
    const entry = { ...record, normalizedCountry: country };
    const identity = record.wikidata_id || record.location?.wikidataId;
    countries.get(key).records.push(entry);
    if (profileEligible(record) && namesByIdentity.get(identity)?.size === 1 && !profiles.has(identity)) {
      entry.slug = slugRegistry[identity] || `${slugify(record.name) || 'institution'}-${key}-${identity.toLowerCase()}`;
      profiles.set(identity, entry);
    }
  }
  return { countries: [...countries.values()].sort((a,b) => a.name.localeCompare(b.name)), profiles: [...profiles.values()] };
}
