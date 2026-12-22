<template>
  <aside class="flex h-full flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
    <!-- Header -->
    <header class="flex items-start justify-between gap-4 px-5 pt-5">
      <div class="min-w-0">
        <p class="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span class="h-1.5 w-1.5 rounded-full" :class="status.dot" aria-hidden="true"></span>
          {{ status.label }}
        </p>
        <h2 class="mt-2 text-xl font-semibold leading-snug tracking-tight">
          {{ university.name }}
        </h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{{ locationLine }}</p>
      </div>

      <button
          type="button"
          class="-mr-1.5 -mt-1 rounded-md p-1.5 text-slate-400 transition hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:hover:text-white"
          aria-label="Close details"
          @click="$emit('close')"
      >
        <X class="h-4 w-4" />
      </button>
    </header>

    <!-- Body -->
    <div class="flex-1 space-y-7 overflow-y-auto px-5 pb-6 pt-5 text-sm">
      <a v-if="university.profilePath" :href="university.profilePath"
         class="block rounded-lg bg-blue-600 px-4 py-3 text-center font-semibold text-white hover:bg-blue-700">View university profile</a>
      <div v-if="primaryUrl || university.hasCoordinates" class="flex gap-2">
        <a
            v-if="primaryUrl"
            :href="primaryUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 dark:focus-visible:ring-offset-slate-900"
        >
          <ExternalLink class="h-3.5 w-3.5" />
          Visit website
        </a>
        <button
            v-if="university.hasCoordinates"
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:border-slate-700 dark:hover:bg-slate-800"
            @click="$emit('focus-map', university)"
        >
          <Crosshair class="h-3.5 w-3.5" />
          Center map
        </button>
      </div>

      <!-- Details -->
      <dl class="space-y-3">
        <div v-for="row in details" :key="row.label" class="grid grid-cols-[6rem_1fr] gap-3">
          <dt class="text-slate-500 dark:text-slate-400">{{ row.label }}</dt>
          <dd :class="row.mono ? 'font-mono text-[13px]' : ''">{{ row.value }}</dd>
        </div>

        <div v-if="university.location.source || wikidataId" class="grid grid-cols-[6rem_1fr] gap-3">
          <dt class="text-slate-500 dark:text-slate-400">Source</dt>
          <dd>
            {{ university.location.source || 'Wikidata' }}
            <a
                v-if="wikidataId"
                :href="wikidataUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="ml-1 text-slate-500 underline underline-offset-2 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              {{ wikidataId }}
            </a>
          </dd>
        </div>

        <div v-if="dataSourceLabels.length" class="grid grid-cols-[6rem_1fr] gap-3">
          <dt class="text-slate-500 dark:text-slate-400">Data Source</dt>
          <dd class="flex flex-wrap gap-1.5">
            <span
              v-for="src in dataSourceLabels"
              :key="src"
              class="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {{ src }}
            </span>
          </dd>
        </div>

        <div class="grid grid-cols-[6rem_1fr] gap-3">
          <dt class="text-slate-500 dark:text-slate-400">Website</dt>
          <dd>
            <a
                v-if="primaryUrl"
                :href="primaryUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="break-all text-slate-700 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-700 dark:text-slate-200 dark:decoration-slate-600 dark:hover:decoration-slate-200"
            >
              {{ displayUrl(primaryUrl) }}
            </a>
            <span v-else class="text-slate-400 dark:text-slate-500">N/A</span>
          </dd>
        </div>

        <div class="grid grid-cols-[6rem_1fr] gap-3">
          <dt class="text-slate-500 dark:text-slate-400">Domain</dt>
          <dd :class="primaryDomain !== 'N/A' ? 'font-mono text-[13px]' : 'text-slate-400 dark:text-slate-500'">
            {{ primaryDomain }}
          </dd>
        </div>
      </dl>

      <p
          v-if="!university.hasCoordinates"
          class="flex items-start gap-2 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400"
      >
        <AlertTriangle class="mt-0.5 h-3.5 w-3.5 shrink-0" />
        No reliable coordinates were found for this institution, so it isn't placed on the map.
      </p>

      <!-- Websites -->
      <section v-if="university.web_pages.length || university.domains.length">
        <h3 class="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">Websites</h3>
        <ul class="space-y-1">
          <li v-for="url in university.web_pages" :key="url">
            <a
                :href="url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 break-all text-slate-700 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-700 dark:text-slate-200 dark:decoration-slate-600 dark:hover:decoration-slate-200"
            >
              <Link2 class="h-3 w-3 shrink-0 text-slate-400" />
              {{ displayUrl(url) }}
            </a>
          </li>
        </ul>
        <p
            v-if="university.domains.length"
            class="mt-2 font-mono text-xs text-slate-500 dark:text-slate-400"
        >
          {{ university.domains.join(', ') }}
        </p>
      </section>

      <!-- Campuses -->
      <section v-if="campuses.length > 1">
        <h3 class="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          Campuses ({{ campuses.length }})
        </h3>
        <ul class="-mx-2">
          <li v-for="(campus, idx) in campuses" :key="idx">
            <button
                type="button"
                class="flex w-full items-center justify-between gap-3 rounded-md px-2 py-1.5 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:hover:bg-slate-800"
                @click="$emit('focus-coords', { latitude: campus.latitude, longitude: campus.longitude })"
            >
              <span class="min-w-0">
                <span class="block truncate">{{ campus.name || `Campus ${idx + 1}` }}</span>
                <span v-if="campus.city" class="block truncate text-xs text-slate-500 dark:text-slate-400">
                  {{ campus.city }}
                </span>
              </span>
              <MapPin class="h-3.5 w-3.5 shrink-0 text-slate-400" />
            </button>
          </li>
        </ul>
      </section>

      <!-- Verification -->
      <section class="border-t border-slate-200 pt-5 dark:border-slate-800">
        <div class="flex items-center justify-between gap-3">
          <h3 class="font-medium">Location</h3>
          <div class="flex items-center gap-4 text-[13px]">
            <button
                type="button"
                class="text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 dark:text-slate-400 dark:hover:text-white"
                @click="editingCoords = !editingCoords"
            >
              {{ editingCoords ? 'Cancel' : university.hasCoordinates ? 'Edit coordinates' : 'Add coordinates' }}
            </button>
            <button
                v-if="university.hasCoordinates"
                type="button"
                class="font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                :class="
                university.location.verified
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              "
                @click="toggleVerified"
            >
              {{ university.location.verified ? 'Remove verification' : 'Mark as verified' }}
            </button>
          </div>
        </div>
        <p class="mt-1.5 text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
          Matches are made automatically. Verify a location once you've confirmed it. Changes are saved in your browser.
        </p>

        <form
            v-if="editingCoords"
            class="mt-4 space-y-3"
            @submit.prevent="saveManualCoords"
        >
          <div class="grid grid-cols-2 gap-3">
            <label class="block text-xs text-slate-500 dark:text-slate-400">
              Latitude
              <input
                  v-model="manualLat"
                  type="number"
                  step="any"
                  required
                  placeholder="49.2802"
                  class="mt-1 w-full rounded-md border border-slate-200 bg-transparent px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:text-white dark:placeholder:text-slate-600 dark:focus:border-slate-500"
              />
            </label>
            <label class="block text-xs text-slate-500 dark:text-slate-400">
              Longitude
              <input
                  v-model="manualLng"
                  type="number"
                  step="any"
                  required
                  placeholder="-123.1026"
                  class="mt-1 w-full rounded-md border border-slate-200 bg-transparent px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-300 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:text-white dark:placeholder:text-slate-600 dark:focus:border-slate-500"
              />
            </label>
            <label class="block text-xs text-slate-500 dark:text-slate-400">
              City (optional)
              <input
                  v-model="manualCity"
                  type="text"
                  class="mt-1 w-full rounded-md border border-slate-200 bg-transparent px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:text-white dark:focus:border-slate-500"
              />
            </label>
            <label class="block text-xs text-slate-500 dark:text-slate-400">
              Campus (optional)
              <input
                  v-model="manualCampus"
                  type="text"
                  class="mt-1 w-full rounded-md border border-slate-200 bg-transparent px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:text-white dark:focus:border-slate-500"
              />
            </label>
          </div>

          <p v-if="coordError" class="text-xs text-red-600 dark:text-red-400" role="alert">
            {{ coordError }}
          </p>

          <button
              type="submit"
              class="w-full rounded-lg bg-slate-900 py-2 text-sm font-medium text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 dark:focus-visible:ring-offset-slate-900"
          >
            Save and verify
          </button>
        </form>
      </section>
    </div>
  </aside>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { AlertTriangle, Crosshair, ExternalLink, Link2, MapPin, X } from 'lucide-vue-next';
import { isValidLatLng } from '../utils/coordinateValidator.js';

const props = defineProps({
  university: { type: Object, required: true }
});

const emit = defineEmits(['close', 'focus-map', 'focus-coords', 'update-verification']);

const editingCoords = ref(false);
const manualLat = ref('');
const manualLng = ref('');
const manualCity = ref('');
const manualCampus = ref('');
const coordError = ref('');

watch(
    () => props.university,
    (u) => {
      editingCoords.value = false;
      coordError.value = '';
      manualLat.value = u?.location?.latitude ?? '';
      manualLng.value = u?.location?.longitude ?? '';
      manualCity.value = u?.location?.city ?? '';
      manualCampus.value = u?.location?.campus ?? '';
    },
    { immediate: true }
);

const primaryUrl = computed(() => props.university.web_pages?.[0] || null);
const primaryDomain = computed(() => props.university.domains?.[0] || 'N/A');
const wikidataId = computed(() => props.university.wikidata_id || props.university.location?.wikidataId || null);
const wikidataUrl = computed(() => props.university.wikidata_url || (wikidataId.value ? `https://www.wikidata.org/wiki/${wikidataId.value}` : null));
const dataSourceLabels = computed(() => {
  const labels = [];
  if (wikidataId.value) labels.push('Wikidata');
  if (props.university.hipo?.matched) labels.push('Hipo');
  return labels;
});
const campuses = computed(() => props.university.location?.campuses ?? []);

const locationLine = computed(() => {
  const u = props.university;
  return [u.location.city, u['state-province'], u.country].filter(Boolean).join(', ');
});

// Only rows that have a value are shown, so the panel never lists "Unavailable".
const details = computed(() => {
  const u = props.university;
  const rows = [
    { label: 'Continent', value: u.continent },
    { label: 'Description', value: u.description },
    { label: 'Established', value: u.established ? String(u.established) : null },
    { label: 'Campus', value: u.location.campus },
    { label: 'Address', value: u.location.address }
  ];
  if (u.hasCoordinates) {
    rows.push({
      label: 'Coordinates',
      value: `${u.location.latitude.toFixed(5)}, ${u.location.longitude.toFixed(5)}`,
      mono: true
    });
  }
  return rows.filter((r) => r.value);
});

const status = computed(() => {
  const u = props.university;
  if (!u.hasCoordinates) return { label: 'No coordinates', dot: 'bg-slate-300 dark:bg-slate-600' };
  if (u.location.verified) return { label: 'Verified', dot: 'bg-emerald-500' };
  if (u.location.status === 'uncertain') return { label: 'Uncertain match', dot: 'bg-amber-500' };
  return { label: 'Auto-matched, not verified', dot: 'bg-slate-400' };
});

function displayUrl(url) {
  return url.replace(/^https?:\/\//, '').replace(/\/$/, '');
}

function toggleVerified() {
  emit('update-verification', props.university.id, {
    verified: !props.university.location.verified
  });
}

function saveManualCoords() {
  const lat = Number.parseFloat(manualLat.value);
  const lng = Number.parseFloat(manualLng.value);
  if (!isValidLatLng(lat, lng)) {
    coordError.value = 'Enter a latitude between -90 and 90 and a longitude between -180 and 180. (0, 0) isn\'t allowed.';
    return;
  }
  coordError.value = '';
  emit('update-verification', props.university.id, {
    latitude: lat,
    longitude: lng,
    city: manualCity.value.trim() || props.university.location.city || null,
    campus: manualCampus.value.trim() || props.university.location.campus || null,
    source: 'Manual Verification',
    verified: true
  });
  editingCoords.value = false;
  emit('focus-coords', { latitude: lat, longitude: lng });
}
</script>