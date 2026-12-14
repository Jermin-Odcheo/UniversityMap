<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
        <SlidersHorizontal class="h-3.5 w-3.5" />
        <span>Filters</span>
        <span
          v-if="activeFilterCount > 0"
          class="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-bold text-white"
        >
          {{ activeFilterCount }}
        </span>
      </div>
      <button
        v-if="activeFilterCount > 0"
        type="button"
        class="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
        @click="$emit('clear-all')"
      >
        Clear all
      </button>
    </div>

    <div class="grid grid-cols-1 gap-2.5">
      <!-- Continent -->
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Continent
        </label>
        <select
          aria-label="Continent" v-model="filters.continent"
          class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">All Continents</option>
          <option v-for="c in continents" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>

      <!-- Country -->
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Country
        </label>
        <select
          aria-label="Country" v-model="filters.country"
          class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">All Countries ({{ countries.length }})</option>
          <option v-for="c in countries" :key="c" :value="c">{{ c }}</option>
        </select>
      </div>

      <!-- State / Province -->
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          State / Province
        </label>
        <select
          aria-label="State or province" v-model="filters.stateProvince"
          :disabled="statesProvinces.length === 0"
          class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">
            {{ statesProvinces.length ? `All States / Provinces (${statesProvinces.length})` : 'No state/province data in selection' }}
          </option>
          <option v-for="s in statesProvinces" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>

      <label class="text-xs font-medium text-slate-600 dark:text-slate-300">
        City
        <select aria-label="City" v-model="filters.city" :disabled="!cities.length"
          class="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
          <option value="">All cities ({{ cities.length }})</option>
          <option v-for="city in cities" :key="city">{{ city }}</option>
        </select>
      </label>
      <!-- University Name -->
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          University Name
        </label>
        <input
          aria-label="University name" v-model="filters.universityName"
          type="text"
          placeholder="Filter by exact or partial name..."
          class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500"
        />
      </div>

      <!-- Coordinate Verification Status -->
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          Coordinate Verification Status
        </label>
        <select
          aria-label="Coordinate verification status" v-model="filters.verificationStatus"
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
      <fieldset class="mt-1 space-y-2 border-t border-slate-200 pt-3 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-200">
        <legend class="pr-2 font-semibold">Data availability</legend>
        <label class="flex items-center gap-2 py-1">
          <input type="checkbox" v-model="filters.wikidata" /> Linked Wikidata record
        </label>
        <label class="flex items-center gap-2 py-1">
          <input type="checkbox" v-model="filters.website" /> Official website listed
        </label>
        <select v-model="filters.completeness" aria-label="Metadata completeness"
          class="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 dark:border-slate-700 dark:bg-slate-800">
          <option value="">Any metadata coverage</option>
          <option value="complete">Complete metadata</option>
          <option value="incomplete">Incomplete metadata</option>
        </select>
        <p class="leading-relaxed text-slate-500 dark:text-slate-400">
          Complete records include a name, country, city, coordinates, website and Wikidata ID.
        </p>
      </fieldset>
    </div>
  </div>
</template>

<script setup>
import { SlidersHorizontal } from 'lucide-vue-next';

defineProps({
  filters: { type: Object, required: true },
  cities: { type: Array, required: true },
  continents: { type: Array, default: () => [] },
  countries: { type: Array, default: () => [] },
  statesProvinces: { type: Array, default: () => [] },
  activeFilterCount: { type: Number, default: 0 }
});

defineEmits(['clear-all']);
</script>
