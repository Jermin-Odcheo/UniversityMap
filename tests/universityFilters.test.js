import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nextTick, shallowRef } from 'vue';
import { enrichClientRecord } from '@/services/universityService.js';
import { useUniversityFilters } from '@/composables/useUniversityFilters.js';

const data = new URL('../src/data/universities_enriched.json', import.meta.url);
const rows = JSON.parse(readFileSync(data, 'utf8')).map((raw, i) => enrichClientRecord(raw, i));

test('country queries restrict both the directory and map to that country', () => {
  const view = useUniversityFilters(shallowRef(rows));
  view.searchInput.value = ' australia ';
  const australia = rows.filter(u => u.country === 'Australia');
  assert.deepEqual(new Set(view.filteredUniversities.value), new Set(australia));
  assert.deepEqual(new Set(view.mappableUniversities.value), new Set(australia.filter(u => u.hasCoordinates)));
  view.filters.continent = 'Europe';
  assert.equal(view.mappableUniversities.value.length, 0);
  view.removeFilter('query');
  assert.equal(view.filteredUniversities.value.length, rows.filter(u => u.continent === 'Europe').length);
});

test('typos, missing metadata, cascading cities and reset', async () => {
  const view = useUniversityFilters(shallowRef(rows));
  view.searchInput.value = 'Univeristy of Sydney';
  assert.ok(view.filteredUniversities.value.some(u => u.name === 'University of Sydney'));
  view.clearAllFilters();
  Object.assign(view.filters, { country: 'Australia', city: 'City of Perth', website: true, wikidata: true, completeness: 'complete' });
  assert.ok(view.mappableUniversities.value.length);
  assert.ok(view.filteredUniversities.value.every(u => u.location.city === 'City of Perth' && u.location.wikidataId));
  view.filters.continent = 'Europe';
  await nextTick();
  assert.equal(view.filters.country, '');
  assert.equal(view.filters.city, '');
  view.clearAllFilters();
  view.filters.completeness = 'incomplete';
  const incomplete = view.filteredUniversities.value.length;
  view.filters.completeness = 'complete';
  assert.equal(view.filteredUniversities.value.length + incomplete, rows.length);
  view.clearAllFilters();
  assert.equal(view.filteredUniversities.value.length, rows.length);
  assert.equal(view.activeFilterCount.value, 0);
});
