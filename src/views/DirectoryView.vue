<template>
  <div class="atlas">
    <div id="directory-content" class="sheet">
      <header class="atlas-content" v-html="heading"></header>
      <section @focusin="init()" @pointerdown="init()" @click="init()" class="directory-tools space-y-3" aria-label="Search and filter universities">
        <p v-if="error" role="alert">Search is unavailable. Please reload to try again.</p>
        <template v-else>
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative z-10 min-w-0 flex-[1_1_15rem]">
              <UniversitySearch :loading="loading" v-model="searchInput" :results="filteredUniversities" @select-university="openProfile" />
            </div>
            <FilterToggle :active-filter-count="activeFilterCount" :aria-expanded="filtersOpen"
              aria-controls="directory-filters" @click="filtersOpen = !filtersOpen" />
            <a v-if="activeFilterCount" :href="mapHref"
              class="directory-map inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 sm:w-auto">
              <MapPin class="h-4 w-4" /> View on map
            </a>
          </div>
          <ActiveFilters :active-filters="activeFilters" :count="filteredUniversities.length"
            @clear-all="clearAllFilters" @remove="removeFilter" />
          <p v-if="loading" role="status">Loading university search…</p>
          <div v-else-if="filtersOpen || activeFilterCount" class="flex flex-col gap-3 md:flex-row">
            <div v-if="filtersOpen" id="directory-filters"
              class="rounded-xl border border-slate-200 bg-white p-3.5 md:w-80 dark:border-slate-800 dark:bg-slate-900">
              <UniversityFilters :filters="filters" :continents="continents" :countries="countries"
                :states-provinces="statesProvinces" :cities="cities" :active-filter-count="activeFilterCount"
                @clear-all="clearAllFilters" />
            </div>
            <div class="directory-results flex h-[65vh] min-w-0 flex-col rounded-xl border border-slate-200 bg-white md:flex-1 dark:border-slate-800 dark:bg-slate-900">
              <UniversityResults :filtered-universities="filteredUniversities" :mappable-count="mappableUniversities.length"
                :active-filter-count="activeFilterCount" @select-university="openProfile" @clear-all="clearAllFilters" />
            </div>
          </div>
        </template>
      </section>
      <article v-show="loading || !activeFilterCount" class="atlas-content" v-html="listings"></article>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import FilterToggle from '../components/FilterToggle.vue';
import { MapPin } from 'lucide-vue-next';
import UniversitySearch from '../components/UniversitySearch.vue';
import UniversityFilters from '../components/UniversityFilters.vue';
import UniversityResults from '../components/UniversityResults.vue';
import ActiveFilters from '../components/ActiveFilters.vue';
import { useUniversities } from '../composables/useUniversities.js';
import { useUniversityFilters } from '../composables/useUniversityFilters.js';
import { buildCatalog } from '../utils/seoCatalog.js';
import { directoryContent, directoryDescription, directorySources, directoryTitle } from '../utils/directoryContent.js';

// Reuse the crawlable build output, or render the same content in development.
const staticArticle = document.getElementById('seo-content');
const canonical = document.querySelector('link[rel="canonical"]');
const hasDirectoryHtml = Boolean(staticArticle && canonical && new URL(canonical.href).pathname === '/universities');
const content = ref(hasDirectoryHtml ? staticArticle.innerHTML : '');

// Keep the pre-rendered breadcrumb and title above the interactive controls.
const headingEnd = computed(() => content.value.indexOf('</h1>') + 5);
const heading = computed(() => content.value.slice(0, headingEnd.value));
const listings = computed(() => content.value.slice(headingEnd.value));
const filtersOpen = ref(false);
const router = useRouter();
const { universities, error, init, loading } = useUniversities();
const {
  searchInput, filters, continents, countries, statesProvinces, cities, activeFilters,
  activeFilterCount, filteredUniversities, mappableUniversities, mapQuery, removeFilter, clearAllFilters
} = useUniversityFilters(universities);
const mapHref = computed(() => router.resolve({ name: 'map', query: mapQuery.value }).href);

function openProfile(university) {
  window.location.assign(university.profilePath);
}

const waitForPage = inject('waitForPage');
onMounted(() => waitForPage(loadContent()));

async function loadContent() {
  staticArticle?.remove();
  if (hasDirectoryHtml) return;
  try {
    const { default: data } = await import('virtual:unimap-catalog');
    const catalog = buildCatalog(data);
    content.value = `<nav aria-label="Breadcrumb"><a href="/">UniMap</a> / University Directory</nav>${directoryContent(catalog, data.length)}${directorySources}`;
    document.title = directoryTitle;
    const description = directoryDescription(catalog.countries.length);
    const url = new URL('/universities', canonical?.href || 'https://www.uni-map.dev').href;
    function meta(selector, attribute, value, attributes) {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
        Object.entries(attributes).forEach(([key, val]) => element.setAttribute(key,val));
        document.head.append(element);
      }
      element.setAttribute(attribute,value);
    }
    meta('link[rel="canonical"]','href',url,{rel:'canonical'});
    meta('meta[name="description"]','content',description,{name:'description'});
    for (const [property,value] of [['og:title',directoryTitle],['og:description',description],['og:url',url]]) meta(`meta[property="${property}"]`,'content',value,{property});
    for (const [name,value] of [['twitter:title',directoryTitle],['twitter:description',description]]) meta(`meta[name="${name}"]`,'content',value,{name});
  } catch {
    content.value = '<h1>University Directory</h1><p>Unable to load the directory. Please reload this page, or <a href="/">return to the interactive map</a>.</p>';
  }
}
</script>
