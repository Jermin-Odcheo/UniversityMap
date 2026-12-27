import { CONTINENTS } from './continents.js';
import { countrySlug, slugify } from './seoCatalog.js';

// A direct SPA load has no generated country/continent metadata.
export function regionQuery(slug, universities) {
  if (!slug) return {};
  const continent = CONTINENTS.find(name => slugify(name) === slug);
  if (continent) return { continent };
  const country = universities.find(u => (u.country ? countrySlug(u) : slugify(u.normalizedCountry)) === slug)?.normalizedCountry;
  return country ? { country } : {};
}

// Approximate camera frames, independent of missing or outlying campus matches.
const continentBounds = {
  Africa: [[-35, -18], [37, 52]],
  Asia: [[-11, 26], [62, 146]],
  Europe: [[35, -11], [71, 42]],
  'North America': [[8, -134], [66, -59]],
  'South America': [[-56, -82], [13, -34]],
  Oceania: [[-48, 111], [1, 180]]
};

const countryBounds = {
  BM: [[32.24, -64.9], [32.39, -64.64]],
  CY: [[34.5, 32.2], [35.7, 34.6]],
  GF: [[2, -55], [6, -51]],
  PF: [[-23, -155], [-8, -138]],
  GP: [[15.8, -61.9], [16.6, -61]],
  GU: [[13.2, 144.6], [13.7, 145]],
  VA: [[41.9, 12.444], [41.908, 12.46]],
  MO: [[22.1, 113.52], [22.23, 113.61]],
  MS: [[16.67, -62.25], [16.83, -62.14]],
  NL: [[50.7, 3.3], [53.6, 7.3]],
  NC: [[-23, 163], [-19, 168]],
  NU: [[-19.16, -169.96], [-18.94, -169.77]],
  RE: [[-21.4, 55.2], [-20.86, 55.86]],
  VG: [[18.3, -64.9], [18.8, -64.25]],
  BR: [[-34, -74], [6, -34]],
  CA: [[42, -141], [70, -52]],
  PK: [[23, 60], [37, 78]]
};

export function regionBounds(filters, universities, useMatches) {
  if (filters.country) {
    const rows = universities.filter(u => u.normalizedCountry === filters.country);
    return countryBounds[rows[0]?.alpha_two_code] ??
      (useMatches ? null : rows.filter(u => u.hasCoordinates).map(u => [u.location.latitude, u.location.longitude]));
  }
  return continentBounds[filters.continent] ?? null;
}
