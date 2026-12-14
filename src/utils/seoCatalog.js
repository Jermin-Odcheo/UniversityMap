import { getContinent, normalizeCountryName } from './continents.js';
import { isValidLatLng } from './coordinateValidator.js';

export const slugify = value => String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const safeWebsite = record => (record.web_pages || []).find(url => /^https?:\/\/[^\s<>"']+$/i.test(url));
export function profileEligible(record) {
  const l = record.location || {};
  return Boolean(record.name && record.country && record.alpha_two_code && safeWebsite(record) && l.city && /^Q\d+$/.test(l.wikidataId || '') && isValidLatLng(l.latitude, l.longitude) && !l.needsManualVerification && l.status !== 'uncertain' && (l.verified || (l.matchConfidence === 'high' && ['domain+name', 'base-domain+name'].includes(l.matchMethod))));
}
export function buildCatalog(data, slugRegistry = {}) {
  const countries = new Map();
  const profiles = new Map();
  const namesByIdentity = new Map();
  for (const r of data) {
    const id = r.location?.wikidataId;
    if (!id) continue;
    if (!namesByIdentity.has(id)) namesByIdentity.set(id, new Set());
    namesByIdentity.get(id).add(`${r.alpha_two_code}:${slugify(r.name)}`);
  }
  // Conflicting identities need editorial review before publishing a profile.
  for (const record of [...data].sort((a,b) => a.name.localeCompare(b.name) || JSON.stringify(a).localeCompare(JSON.stringify(b)))) {
    const country = normalizeCountryName(record.country, record.alpha_two_code);
    const key = slugify(country);
    if (!key || !record.name || !/^[A-Z]{2}$/.test(record.alpha_two_code || '')) continue;
    if (!countries.has(key)) countries.set(key, { slug: key, name: country, continent: getContinent(record.alpha_two_code), records: [] });
    const entry = { ...record, normalizedCountry: country };
    // Deduplicate HIPO aliases by Wikidata identity, otherwise by name and country.
    const identity = record.location?.wikidataId || `${key}:${record.name.toLowerCase()}`;
    const group = countries.get(key);
    if (!group.records.some(r => (r.location?.wikidataId || `${key}:${r.name.toLowerCase()}`) === identity)) group.records.push(entry);
    if (profileEligible(record) && namesByIdentity.get(identity)?.size === 1 && !profiles.has(identity)) {
      entry.slug = slugRegistry[identity] || `${slugify(record.name) || 'institution'}-${key}-${record.location.wikidataId.toLowerCase()}`;
      profiles.set(identity, entry);
    }
  }
  const eligibleCountries = [...countries.values()].filter(c => c.records.length >= 2 && c.records.some(r => isValidLatLng(r.location?.latitude, r.location?.longitude)));
  const allowed = new Set(eligibleCountries.map(c => c.slug));
  return { countries: eligibleCountries.sort((a,b) => a.name.localeCompare(b.name)), profiles: [...profiles.values()].filter(p => allowed.has(slugify(p.normalizedCountry))) };
}
