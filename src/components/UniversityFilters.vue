<template>
  <div class="space-y-3.5">
    <!-- 2. Institution Type (Highlighted Primary Filter) -->
    <section
      class="rounded-xl border border-blue-200 bg-blue-50/70 p-3 shadow-sm dark:border-blue-800/70 dark:bg-blue-950/35"
      aria-labelledby="filter-institution-type-heading"
    >
      <div class="flex items-center justify-between gap-2">
        <h3
          id="filter-institution-type-heading"
          class="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200"
        >
          <GraduationCap class="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>Institution Type</span>
        </h3>
        <span class="text-[10px] font-medium uppercase tracking-wide text-blue-600/80 dark:text-blue-400">
          Primary
        </span>
      </div>
      <div class="mt-2.5 space-y-1.5">
        <label
          v-for="opt in institutionTypeOptions"
          :key="opt.value"
          class="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition"
          :class="
            filters.institutionTypes.includes(opt.value)
              ? 'border-blue-300 bg-white text-blue-900 shadow-sm dark:border-blue-700 dark:bg-slate-900 dark:text-blue-200'
              : 'border-transparent bg-white/60 text-slate-700 hover:bg-white dark:bg-slate-900/40 dark:text-slate-300 dark:hover:bg-slate-900/80'
          "
        >
          <span class="flex items-center gap-2">
            <input
              v-model="filters.institutionTypes"
              type="checkbox"
              :value="opt.value"
              class="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>{{ opt.label }}</span>
          </span>
          <span
            v-if="institutionTypeCounts"
            class="rounded-full bg-blue-100/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
          >
            {{ (institutionTypeCounts[opt.value] || 0).toLocaleString() }}
          </span>
        </label>
      </div>
      <p
        v-if="filters.institutionTypes.length === 0"
        class="mt-2 text-[11px] font-medium text-amber-700 dark:text-amber-300"
      >
        Select at least one institution type to display markers.
      </p>
    </section>

    <!-- 3. Data Source -->
    <section
      class="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
      aria-labelledby="filter-data-source-heading"
    >
      <h3
        id="filter-data-source-heading"
        class="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100"
      >
        <Database class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
        <span>Data Source</span>
      </h3>
      <div class="mt-2 space-y-1.5">
        <label
          v-for="opt in dataSourceOptions"
          :key="opt.value"
          class="flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition"
          :class="
            filters.dataSources.includes(opt.value)
              ? 'border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
              : 'border-transparent bg-transparent text-slate-600 hover:bg-white/70 dark:text-slate-400 dark:hover:bg-slate-900/50'
          "
        >
          <span class="flex items-center gap-2 min-w-0">
            <input
              v-model="filters.dataSources"
              type="checkbox"
              :value="opt.value"
              class="h-3.5 w-3.5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span class="truncate">{{ opt.label }}</span>
          </span>
          <span
            v-if="dataSourceCounts"
            class="shrink-0 text-[10px] font-medium tabular-nums text-slate-500 dark:text-slate-400"
          >
            {{ (dataSourceCounts[opt.value] || 0).toLocaleString() }}
          </span>
        </label>
      </div>
      <p class="mt-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
        Duplicates are automatically merged by Wikidata QID when both sources are enabled.
      </p>
      <p
        v-if="filters.dataSources.length === 0"
        class="mt-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
      >
        Enable at least one data source to show institutions.
      </p>
    </section>

    <!-- 4. Geographical Filters (Collapsible, expanded by default) -->
    <section class="rounded-xl border border-slate-200 dark:border-slate-800">
      <button
        type="button"
        class="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-100"
        :aria-expanded="geoOpen"
        @click="geoOpen = !geoOpen"
      >
        <span class="flex items-center gap-1.5">
          <Globe class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          <span>Geographical Filters</span>
        </span>
        <ChevronDown
          class="h-4 w-4 text-slate-400 transition-transform"
          :class="geoOpen ? 'rotate-180' : ''"
        />
      </button>
      <div v-if="geoOpen" class="space-y-2.5 border-t border-slate-200 p-3 dark:border-slate-800">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Continent
          </label>
          <select
            v-model="filters.continent"
            aria-label="Continent"
            class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">All Continents</option>
            <option v-for="c in continents" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Country
          </label>
          <select
            v-model="filters.country"
            aria-label="Country"
            class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">All Countries ({{ countries.length }})</option>
            <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            State / Province
          </label>
          <select
            v-model="filters.stateProvince"
            aria-label="State or province"
            :disabled="statesProvinces.length === 0"
            class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">
              {{ statesProvinces.length ? `All States / Provinces (${statesProvinces.length})` : 'No state/province data in selection' }}
            </option>
            <option v-for="s in statesProvinces" :key="s" :value="s">{{ s }}</option>
          </select>
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            City
          </label>
          <select
            v-model="filters.city"
            aria-label="City"
            :disabled="!cities.length"
            class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="">All cities ({{ cities.length }})</option>
            <option v-for="city in cities" :key="city">{{ city }}</option>
          </select>
        </div>
      </div>
    </section>

    <!-- 5. Other Existing Filters (Collapsible, collapsed by default) -->
    <section class="rounded-xl border border-slate-200 dark:border-slate-800">
      <button
        type="button"
        class="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-semibold text-slate-800 dark:text-slate-100"
        :aria-expanded="moreOpen"
        @click="moreOpen = !moreOpen"
      >
        <span class="flex items-center gap-1.5">
          <SlidersHorizontal class="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
          <span>More Filters</span>
        </span>
        <ChevronDown
          class="h-4 w-4 text-slate-400 transition-transform"
          :class="moreOpen ? 'rotate-180' : ''"
        />
      </button>
      <div v-if="moreOpen" class="space-y-3 border-t border-slate-200 p-3 dark:border-slate-800">
        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            University Name
          </label>
          <input
            v-model="filters.universityName"
            aria-label="University name"
            type="text"
            placeholder="Filter by exact or partial name..."
            class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
          />
        </div>

        <div>
          <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
            Coordinate Verification Status
          </label>
          <select
            v-model="filters.verificationStatus"
            aria-label="Coordinate verification status"
            class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">All Institutions</option>
            <option value="has-coords">With Coordinates (Mapped)</option>
            <option value="verified">Manually Verified Coordinates</option>
            <option value="auto-matched">Auto-Matched (Unverified)</option>
            <option value="uncertain">Uncertain (Needs Review)</option>
            <option value="unmatched">Unavailable Coordinates</option>
          </select>
        </div>

        <fieldset class="space-y-2 border-t border-slate-200 pt-2.5 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-200">
          <legend class="pr-2 font-semibold">Data availability</legend>
          <label class="flex items-center gap-2 py-0.5">
            <input v-model="filters.wikidata" type="checkbox" class="rounded border-slate-300 text-blue-600" />
            Linked Wikidata record
          </label>
          <label class="flex items-center gap-2 py-0.5">
            <input v-model="filters.website" type="checkbox" class="rounded border-slate-300 text-blue-600" />
            Official website listed
          </label>
          <select
            v-model="filters.completeness"
            aria-label="Metadata completeness"
            class="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="">Any metadata coverage</option>
            <option value="complete">Complete metadata</option>
            <option value="incomplete">Incomplete metadata</option>
          </select>
          <p class="leading-relaxed text-[11px] text-slate-500 dark:text-slate-400">
            Complete records include a name, country, city, coordinates, website and Wikidata ID.
          </p>
        </fieldset>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { ChevronDown, Database, Globe, GraduationCap, SlidersHorizontal } from 'lucide-vue-next';
import { DATA_SOURCE_OPTIONS, INSTITUTION_TYPE_OPTIONS } from '../composables/useUniversityFilters.js';

const institutionTypeOptions = INSTITUTION_TYPE_OPTIONS;
const dataSourceOptions = DATA_SOURCE_OPTIONS;

const geoOpen = ref(true);
const moreOpen = ref(false);

defineProps({
  filters: { type: Object, required: true },
  cities: { type: Array, required: true },
  continents: { type: Array, default: () => [] },
  countries: { type: Array, default: () => [] },
  statesProvinces: { type: Array, default: () => [] },
  institutionTypeCounts: { type: Object, default: null },
  dataSourceCounts: { type: Object, default: null },
  activeFilterCount: { type: Number, default: 0 }
});

defineEmits(['clear-all']);
</script>
