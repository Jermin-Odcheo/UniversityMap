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
          v-model="filters.continent"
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
          v-model="filters.country"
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
          v-model="filters.stateProvince"
          :disabled="statesProvinces.length === 0"
          class="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <option value="">
            {{ statesProvinces.length ? `All States / Provinces (${statesProvinces.length})` : 'No state/province data in selection' }}
          </option>
          <option v-for="s in statesProvinces" :key="s" :value="s">{{ s }}</option>
        </select>
      </div>

      <!-- University Name -->
      <div>
        <label class="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
          University Name
        </label>
        <input
          v-model="filters.universityName"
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
          v-model="filters.verificationStatus"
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
    </div>
  </div>
</template>

<script setup>
import { SlidersHorizontal } from 'lucide-vue-next';

defineProps({
  filters: { type: Object, required: true },
  continents: { type: Array, default: () => [] },
  countries: { type: Array, default: () => [] },
  statesProvinces: { type: Array, default: () => [] },
  activeFilterCount: { type: Number, default: 0 }
});

defineEmits(['clear-all']);
</script>
