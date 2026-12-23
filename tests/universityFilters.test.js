import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextTick, shallowRef } from 'vue';
import { enrichClientRecord } from '../src/services/universityService.js';
import { useUniversityFilters } from '../src/composables/useUniversityFilters.js';
import { fetchCountryQidMap } from '../src/services/wikidataService.js';

const data = new URL('../src/data/universities_enriched.json', import.meta.url);
const rows = JSON.parse(readFileSync(data, 'utf8')).map((raw, i) => enrichClientRecord(raw, i));

const defaults = rows.filter(u => u.institution_type === 'university' && u.dataSources.length);
const ids = list => list.map(u => u.id).sort();

test('unclassified directory entries remain opt-in and survive map links', () => {
  const row = enrichClientRecord({ name:'Example', country:'Australia', alpha_two_code:'AU',
    domains:['example.edu'], web_pages:['https://example.edu'] }, 0);
  const view = useUniversityFilters(shallowRef([row]));
  assert.equal(view.filteredUniversities.value.length, 0);
  view.filters.institutionTypes = ['unclassified'];
  const query = view.mapQuery.value;
  view.applyMapQuery(query);
  assert.equal(view.filteredUniversities.value[0].name, row.name);
});

test('NL resolves to the Dutch institution country regardless of Wikidata result order', async t => {
  const countries = JSON.parse(readFileSync(new URL('../scripts/cache/country-qids-cache.json', import.meta.url), 'utf8'));
  assert.equal(countries.NL, 'Q55');
  const bindings = ['Q55', 'Q29999'].map(id => ({
    cc: { value: 'NL' }, country: { value: 'http://www.wikidata.org/entity/' + id }
  }));
  t.mock.method(globalThis, 'fetch', async () => Response.json({ results: { bindings } }));
  assert.equal((await fetchCountryQidMap()).NL, countries.NL);
  bindings.reverse();
  assert.equal((await fetchCountryQidMap()).NL, countries.NL);
});

test('Netherlands map includes Dutch universities with coordinates under default filters', () => {
  const view = useUniversityFilters(shallowRef(rows));
  view.applyMapQuery({ country: 'Netherlands' });
  const mapped = view.mappableUniversities.value;
  assert.ok(mapped.some(u => u.wikidata_id === 'Q214341')); // University of Amsterdam
  assert.ok(view.filteredUniversities.value.every(u => u.alpha_two_code === 'NL'));
  assert.ok(mapped.every(u => u.continent === 'Europe' && u.hasCoordinates));
});

test('country queries restrict both the directory and map to that country', () => {
  const view = useUniversityFilters(shallowRef(rows));
  view.searchInput.value = ' australia ';
  const australia = defaults.filter(u => u.country === 'Australia');
  assert.deepEqual(ids(view.filteredUniversities.value), ids(australia));
  assert.deepEqual(ids(view.mappableUniversities.value), ids(australia.filter(u => u.hasCoordinates)));
  view.filters.continent = 'Europe';
  assert.equal(view.mappableUniversities.value.length, 0);
  view.removeFilter('query');
  assert.equal(view.filteredUniversities.value.length, defaults.filter(u => u.continent === 'Europe').length);
});

test('typos, missing metadata, cascading cities and reset', async () => {
  const view = useUniversityFilters(shallowRef(rows));
  view.searchInput.value = 'Australian National Univeristy';
  assert.ok(view.filteredUniversities.value.some(u => u.name === 'Australian National University'));
  view.clearAllFilters();
  Object.assign(view.filters, { country: 'Australia', city: 'City of Perth', website: true, wikidata: true, completeness: 'complete' });
  assert.ok(view.mappableUniversities.value.length);
  assert.ok(view.filteredUniversities.value.every(u => u.location.city === 'City of Perth' && u.wikidata_id));
  view.filters.continent = 'Europe';
  await nextTick();
  assert.equal(view.filters.country, '');
  assert.equal(view.filters.city, '');
  view.clearAllFilters();
  view.filters.completeness = 'incomplete';
  const incomplete = view.filteredUniversities.value.length;
  view.filters.completeness = 'complete';
  assert.equal(view.filteredUniversities.value.length + incomplete, defaults.length);
  view.clearAllFilters();
  assert.equal(view.filteredUniversities.value.length, defaults.length);
  assert.equal(view.activeFilterCount.value, 0);
});

test('institution and source selections intersect and deduplicate a shared identity', () => {
  const first = defaults[0];
  const other = { ...first, wikidata_id: 'Q999999999', institution_type: 'higher_education', dataSources: ['hipo'] };
  const view = useUniversityFilters(shallowRef([
    { ...first, dataSources: ['wikidata'] },
    { ...first, dataSources: ['hipo'] },
    other
  ]));
  assert.equal(view.filteredUniversities.value.length, 1);
  view.filters.institutionTypes = ['university', 'higher_education'];
  assert.equal(view.filteredUniversities.value.length, 2);
  view.filters.dataSources = ['wikidata'];
  assert.deepEqual(view.filteredUniversities.value.map(u => u.wikidata_id), [first.wikidata_id]);
  view.filters.dataSources = [];
  assert.equal(view.filteredUniversities.value.length, 0);
  view.clearAllFilters();
  assert.deepEqual(view.filters.institutionTypes, ['university']);
  assert.deepEqual(view.filters.dataSources, ['wikidata', 'hipo']);
});
