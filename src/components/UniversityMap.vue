<template>
  <div ref="wrapperRef" :class="{ 'has-imagery': imagery }" class="relative h-full w-full select-none">
    <div ref="mapContainerRef" class="h-full w-full z-0"></div>

    <!-- Top-Right Map Action Controls -->
    <div class="pointer-events-auto absolute right-3 top-3 flex flex-col gap-2"
      :class="menuOpen ? 'z-[460]' : 'z-[400]'">
      <div class="relative" @keydown.esc="menuOpen = false"
        @focusout="!$event.currentTarget.contains($event.relatedTarget) && (menuOpen = false)">
        <button type="button" aria-label="Map layers" :title="'Map layers - ' + styleName"
          :aria-expanded="menuOpen" @click="menuOpen = !menuOpen"
          class="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-blue-700 shadow-md dark:border-slate-700 dark:bg-slate-900 dark:text-blue-300">
          <component :is="styles[styleName]" class="h-5 w-5" />
        </button>
        <div v-if="menuOpen" @mousedown.prevent class="absolute right-11 top-12 w-52 rounded-xl bg-white p-2 text-xs text-slate-800 shadow-xl dark:bg-slate-900 dark:text-white">
          <div class="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Map Style
          </div>
          <button v-for="(icon, name) in styles" :key="name" type="button"
            :aria-pressed="styleName === name" :disabled="isImagery(name) && !apiKey"
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold hover:bg-slate-100 disabled:opacity-50 aria-pressed:bg-green-100 aria-pressed:green dark:hover:bg-slate-700 dark:aria-pressed:bg-green-950 dark:aria-pressed:text-green-200"
            @click="switchStyle(name)">
            <component :is="icon" class="h-4 w-4" />{{ name }}
            <Check v-if="styleName === name" class="ml-auto h-4 w-4" />
          </button>
          <p v-if="!apiKey" class="px-2 pb-1 pt-1 text-[11px] text-slate-500 dark:text-slate-400">Satellite and Hybrid require a MapTiler key.</p>
          <div class="my-1.5 border-t border-slate-200 dark:border-slate-700"></div>
          <div class="px-2 pb-1 pt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Display Mode
          </div>
          <button v-for="mode in displayModes" :key="mode.id" type="button"
            :aria-pressed="displayMode === mode.id"
            class="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 font-semibold hover:bg-slate-100 aria-pressed:bg-blue-100 aria-pressed:text-blue-900 dark:hover:bg-slate-700 dark:aria-pressed:bg-blue-950 dark:aria-pressed:text-blue-200"
            @click="switchDisplayMode(mode.id)">
            <component :is="mode.icon" class="h-4 w-4" />{{ mode.label }}
            <Check v-if="displayMode === mode.id" class="ml-auto h-4 w-4" />
          </button>
        </div>
      </div>
      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
        :title="universities[0]?.campusPoint ? 'Show all locations' : 'Reset map to global view'"
        aria-label="Reset map view"
        @click="resetView"
      >
        <RotateCcw class="h-4 w-4" />
      </button>

      <button
        type="button"
        class="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200 dark:hover:bg-slate-800"
        :title="isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'"
        :aria-label="isFullscreen ? 'Exit fullscreen' : 'Fullscreen map'"
        @click="toggleFullscreen"
      >
        <Minimize2 v-if="isFullscreen" class="h-4 w-4" />
        <Maximize2 v-else class="h-4 w-4" />
      </button>
    </div>


    <div v-if="notice" role="status"
      class="absolute left-3 top-28 z-[390] max-w-[65%] rounded-lg bg-white px-3 py-2 text-xs text-slate-800 shadow dark:bg-slate-900 dark:text-slate-100">
      {{ notice }}
      <button v-if="notice" class="ml-2 underline" @click="notice = ''">Dismiss</button>
    </div>
    <a v-if="imagery" href="https://www.maptiler.com/" target="_blank" rel="noopener"
      class="absolute bottom-1 left-2 z-[390]">
      <img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler" width="100" />
    </a>
    <div class="pointer-events-none absolute left-3 z-[400] flex flex-col items-start gap-2"
      :class="styleName === 'Heatmap' ? 'bottom-8' : 'bottom-12'">
      <div role="group" aria-label="Map display mode"
        class="pointer-events-auto inline-flex items-center rounded-xl border border-slate-200/90 bg-white/95 p-0.5 text-[11px] font-semibold shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
        <button v-for="mode in displayModes" :key="mode.id" type="button"
          :aria-pressed="displayMode === mode.id"
          class="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition"
          :class="displayMode === mode.id
            ? 'bg-blue-600 text-white shadow-sm'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'"
          @click="switchDisplayMode(mode.id)">
          <component :is="mode.icon" class="h-3.5 w-3.5" />
          <span>{{ mode.shortLabel }}</span>
        </button>
      </div>

      <div v-if="styleName === 'Heatmap'" class="w-44 rounded-xl bg-white/95 px-3 py-2 text-[11px] text-slate-700 shadow-md dark:bg-slate-900/95 dark:text-white">
        <div class="flex justify-between font-semibold">
          <span>Density</span><span>{{ universities.length.toLocaleString() }} mapped</span>
        </div>
        <div class="my-1 h-1.5 rounded-full bg-gradient-to-r" :style="{ background: gradientBar }"></div>
        <div class="flex justify-between"><span>Low</span><span>Medium</span><span>High</span></div>
      </div>
      <div v-else
        class="pointer-events-auto hidden rounded-xl border border-slate-200/90 bg-white/92 px-3 py-2 text-[11px] shadow-md backdrop-blur-md lg:block dark:border-slate-700 dark:bg-slate-900/92"
      >
        <div class="flex items-center gap-3 font-medium text-slate-700 dark:text-slate-200">
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
            Verified
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full bg-blue-600"></span>
            Auto-Matched
          </span>
          <span class="inline-flex items-center gap-1.5">
            <span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
            Uncertain
          </span>
          <span class="border-l border-slate-200 pl-3 text-slate-500 dark:border-slate-700 dark:text-slate-400">
            {{ universities.length.toLocaleString() }} plotted
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import L from '../utils/leafletSetup.js';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.heat';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { isValidLatLng } from '../utils/coordinateValidator.js';
import { CircleDot, Flame, Layers, Map as MapIcon, Satellite, Check, Maximize2, Minimize2, RotateCcw, LayoutGrid } from 'lucide-vue-next';
import { escapeHtml, markerPlace, buildUniversityPopupHtml, createUniversityMarkerIcon } from './UniversityMarker.vue';

const props = defineProps({
  universities: { type: Array, default: () => [] },
  selectedUniversity: { type: Object, default: null },
  isDark: { type: Boolean, default: false },
  regionBounds: { type: Array, default: null },
  fitTriggerKey: { type: String, default: '' }
});

const emit = defineEmits(['select-university', 'view-details']);

const wrapperRef = ref(null);
const mapContainerRef = ref(null);
const isFullscreen = ref(false);

let map = null;
let tileLayer = null;
let clusterGroup = null;
let dotGroup = null;
let dotRenderer = null;
let hoveredDot = null;
let clusterDirty = true;
let dotDirty = true;
let lastDotZoomBucket = -1;
const markerById = new Map();
const dotById = new Map();

const styles = { Standard: MapIcon, Heatmap: Flame, Satellite, Hybrid: Layers };
const displayModes = [
  { id: 'cluster', label: 'Cluster View', shortLabel: 'Clusters', icon: LayoutGrid },
  { id: 'dots', label: 'Dot View', shortLabel: 'Dots', icon: CircleDot }
];
const displayMode = ref('cluster');
const apiKey = import.meta.env.VITE_MAPTILER_KEY?.trim();
const menuOpen = ref(false);
const styleName = ref('Standard');
const loadingTiles = ref(false);
const plotting = ref(false);
const notice = ref('');
const osmCredit = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const isImagery = name => name === 'Satellite' || name === 'Hybrid';
const imagery = computed(() => isImagery(styleName.value));
const gradient = { 0.15: '#2563eb', 0.38: '#10b981', 0.6: '#facc15', 0.78: '#f97316', 0.95: '#dc2626' };
const gradientBar = `linear-gradient(to right, ${Object.values(gradient).join(', ')})`;
let heatLayer;

function heatOptions() {
  const zoom = map.getZoom();
  return {
    radius: Math.min(28, 10 + zoom),
    blur: Math.min(22, 10 + zoom),
    maxZoom: 6, max: 3, minOpacity: 0.18, gradient
  }
}

// Leaflet.heat draws in overlayPane, below the shared marker and cluster pane.
function syncHeatmap() {
  if (styleName.value !== 'Heatmap') {
    heatLayer?.remove();
    heatLayer = null;
    return;
  }

  const points = props.universities.filter(hasPoint).map(u => [u.location.latitude, u.location.longitude]);
  if (heatLayer) heatLayer.setLatLngs(points);
  else heatLayer = L.heatLayer(points, heatOptions()).addTo(map);
}

function switchStyle(name) {
  menuOpen.value = false;
  if (tileLayer && name === styleName.value) return;
  const standard = !isImagery(name);
  if (!standard && !apiKey) return;
  const reuseOSM = tileLayer && standard && !imagery.value;
  const changeOverlay = (name === 'Heatmap') !== (styleName.value === 'Heatmap');
  styleName.value = name;
  notice.value = '';
  if (changeOverlay) syncHeatmap();
  if (reuseOSM) return;
  const url = standard
    ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
    : `https://api.maptiler.com/maps/${name.toLowerCase()}-v4/256/{z}/{x}/{y}.jpg?key=${encodeURIComponent(apiKey)}`;
  tileLayer?.remove();
  const layer = L.tileLayer(url, {
    attribution: standard ? osmCredit : '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> ' + osmCredit,
    className: standard && props.isDark ? 'osm-dark-tiles' : '',
    maxZoom: 19,
    updateWhenIdle: true
  });
  tileLayer = layer;
  let failures = 0;
  layer.on('loading', () => {
    failures = 0;
    loadingTiles.value = true;
  });
  layer.on('tileerror', () => failures++);
  layer.on('load', () => {
    if (layer !== tileLayer) return;
    loadingTiles.value = false;
    if (failures && !standard) {
      // Leaflet still reads the layer's map after firing its load event.
      queueMicrotask(() => {
        if (!map || layer !== tileLayer) return;
        switchStyle('Standard');
        notice.value = `${name} unavailable. Showing Standard.`;
      });
    }
  });
  layer.addTo(map);
}

function getMarkerKey(uni) {
  return uni?.wikidata_id || uni?.id;
}

function getDotZoomBucket(zoom) {
  if (zoom >= 9) return 2;
  if (zoom >= 5) return 1;
  return 0;
}

function getDotBaseRadius(zoom = map?.getZoom() ?? 2) {
  const bucket = getDotZoomBucket(zoom);
  if (bucket === 2) return 5.5;
  if (bucket === 1) return 4;
  return 3;
}

function isUniSelected(uni) {
  const selectedId = props.selectedUniversity?.id;
  if (!selectedId || !uni) return false;
  return uni.id === selectedId || getMarkerKey(uni) === selectedId;
}

function getDotStyle({ selected = false, hovered = false } = {}) {
  const baseRadius = getDotBaseRadius();
  const bucket = getDotZoomBucket(map?.getZoom() ?? 2);
  const weight = bucket === 0 ? 1 : bucket === 1 ? 1.25 : 1.5;
  return {
    radius: selected ? Math.max(baseRadius + 3.5, 8) : hovered ? baseRadius + 2.5 : baseRadius,
    color: props.isDark ? '#d9a877' : '#8b5a36',
    weight: selected ? 3 : hovered ? 2.5 : weight,
    fill: false
  };
}

function openDotPopup(dot) {
  if (!dot.getPopup()) {
    dot.bindPopup(() => buildUniversityPopupHtml(dot.options.university), {
      maxWidth: 310,
      closeButton: true
    });
  }
  dot.openPopup();
}

function syncDotRadiiForZoom() {
  if (!map || !dotGroup || !dotRenderer) return;
  const bucket = getDotZoomBucket(map.getZoom());
  if (bucket === lastDotZoomBucket) return;
  lastDotZoomBucket = bucket;

  const selectedId = props.selectedUniversity?.id;
  dotGroup.eachLayer((dot) => {
    const uni = dot.options.university;
    const isSelected = Boolean(selectedId && (uni?.id === selectedId || getMarkerKey(uni) === selectedId));
    const isHovered = dot === hoveredDot;
    const style = getDotStyle({ selected: isSelected, hovered: isHovered });
    Object.assign(dot.options, style);
  });
  if (displayMode.value === 'dots' && typeof dotRenderer._redraw === 'function') {
    dotRenderer._redraw();
  }
}

function switchDisplayMode(mode) {
  menuOpen.value = false;
  if (mode !== 'cluster' && mode !== 'dots') return;
  if (displayMode.value === mode) return;

  cancelAnimationFrame(batchFrame);
  plotting.value = false;
  tip?.remove();
  map?.closePopup();
  if (hoveredDot) {
    hoveredDot.setStyle(getDotStyle({ selected: isUniSelected(hoveredDot.options.university) }));
    hoveredDot = null;
  }

  displayMode.value = mode;
  if (!map || !clusterGroup || !dotGroup) return;

  if (mode === 'dots') {
    map.removeLayer(clusterGroup);
    map.addLayer(dotGroup);
    if (dotDirty) {
      renderDots();
    } else {
      syncDotRadiiForZoom();
      if (props.selectedUniversity) {
        const selectedDot = dotById.get(getMarkerKey(props.selectedUniversity));
        if (selectedDot) {
          selectedDot.setStyle(getDotStyle({ selected: true }));
          selectedDot.bringToFront();
        }
      }
      dotRenderer?._redraw?.();
    }
  } else {
    map.removeLayer(dotGroup);
    map.addLayer(clusterGroup);
    if (clusterDirty) {
      renderClusterMarkers();
    }
  }
}

let tip;
function showTip({ layer }) {
  if (layer.isPopupOpen()) return;
  const cluster = Boolean(layer.getChildCount);
  const isDot = !cluster && layer instanceof L.CircleMarker;
  const projected = map.latLngToContainerPoint(layer.getLatLng());
  tip.options.direction = projected.y < 160 ? 'bottom' : 'top';
  const records = cluster ? layer.getAllChildMarkers().map(m => m.options.university) : [layer.options.university];
  const title = cluster ? markerPlace(records) : records[0].name || 'Unnamed university';
  const subtitle = cluster ? `${records.length.toLocaleString()} universities` : markerPlace(records);
  const yOffset = tip.options.direction === 'bottom'
    ? (cluster ? 32 : isDot ? 10 : 6)
    : (cluster ? -32 : isDot ? -10 : -45);
  tip.options.offset = L.point(0, yOffset);
  tip.setContent(`${escapeHtml(title)}<small>${escapeHtml(subtitle)}</small>`)
    .setLatLng(layer.getLatLng()).openOn(map);
}

function initMap() {
  if (!mapContainerRef.value) return;

  map = L.map(mapContainerRef.value, {
    center: [22, 12],
    zoom: 2,
    minZoom: 2,
    maxZoom: 18,
    zoomControl: false,
    worldCopyJump: true
  });

  L.control.zoom({ position: 'bottomright' }).addTo(map);

  map.attributionControl.setPrefix(false);
  switchStyle('Standard');
  tip = L.tooltip({ direction: 'top', className: 'uni-tip', opacity: 1 });
  map.on('movestart popupopen', () => tip.remove());
  map.on('click', () => { menuOpen.value = false; });

  clusterGroup = L.markerClusterGroup({
    chunkedLoading: true,
    chunkInterval: 100,
    chunkDelay: 25,
    removeOutsideVisibleBounds: true,
    zoomToBoundsOnClick: true,
    spiderfyDistanceMultiplier: 1.6,
    maxClusterRadius: zoom => zoom < 5 ? 66 : zoom < 10 ? 54 : 42,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    iconCreateFunction(cluster) {
      const count = cluster.getChildCount();
      let sizeClass = 'marker-cluster-uni-sm';
      let dim = 34;
      if (count >= 1000) {
        sizeClass = 'marker-cluster-uni-xl';
        dim = 54;
      } else if (count >= 100) {
        sizeClass = 'marker-cluster-uni-lg';
        dim = 46;
      } else if (count >= 20) {
        sizeClass = 'marker-cluster-uni-md';
        dim = 40;
      }
      return L.divIcon({
        html: `<span>${count}</span>`,
        className: `marker-cluster-uni ${sizeClass}`,
        iconSize: L.point(dim, dim)
      });
    }
  });

  clusterGroup.on('mouseover clustermouseover', showTip);
  clusterGroup.on('mouseout clustermouseout click clusterclick', () => tip.remove());

  dotRenderer = L.canvas({ padding: 0.5 });
  dotGroup = L.featureGroup();
  dotGroup.on('mouseover', (e) => {
    const dot = e.layer;
    if (!dot || dot === hoveredDot) return;
    if (hoveredDot) {
      hoveredDot.setStyle(getDotStyle({ selected: isUniSelected(hoveredDot.options.university) }));
    }
    hoveredDot = dot;
    dot.setStyle(getDotStyle({ selected: isUniSelected(dot.options.university), hovered: true }));
    dot.bringToFront();
    showTip(e);
  });
  dotGroup.on('mouseout', (e) => {
    const dot = e.layer;
    if (dot) {
      dot.setStyle(getDotStyle({ selected: isUniSelected(dot.options.university) }));
      if (hoveredDot === dot) hoveredDot = null;
    }
    tip.remove();
  });
  dotGroup.on('click', (e) => {
    const dot = e.layer;
    if (!dot) return;
    tip.remove();
    const uni = dot.options.university;
    emit('select-university', uni);
    openDotPopup(dot);
  });

  if (displayMode.value === 'dots') {
    map.addLayer(dotGroup);
  } else {
    map.addLayer(clusterGroup);
  }

  map.on('zoomend', () => {
    heatLayer?.setOptions(heatOptions());
    syncDotRadiiForZoom();
  });

  // Delegate clicks on "View Details" inside any Leaflet popup
  map.on('popupopen', (e) => {
    const popupEl = e.popup.getElement();
    if (!popupEl) return;
    const btn = popupEl.querySelector('[data-view-details-id]');
    if (btn) {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-view-details-id');
        if (id) emit('view-details', id);
      });
    }
  });

  renderMarkers();
}

let batchFrame;
function hasPoint(uni) {
  return uni?.hasCoordinates && isValidLatLng(uni.location?.latitude, uni.location?.longitude);
}

function renderClusterMarkers() {
  if (!clusterGroup) return;
  cancelAnimationFrame(batchFrame);
  tip.remove();
  clusterGroup.clearLayers();
  markerById.clear();
  clusterDirty = false;

  const rows = props.universities;
  let index = 0;

  // Keep both icon construction and clustering inside cancellable batches.
  function addBatch() {
    const markers = [];
    const selectedId = props.selectedUniversity?.id;
    const end = Math.min(index + 800, rows.length);
    for (; index < end; index++) {
      const uni = rows[index];
      const markerKey = getMarkerKey(uni);
      if (!hasPoint(uni) || !markerKey || markerById.has(markerKey)) continue;
      const { latitude, longitude } = uni.location;
      const isSelected = uni.id === selectedId || markerKey === selectedId;
      const marker = L.marker([latitude, longitude], {
        university: uni,
        title: uni.name,
        riseOnHover: true,
        zIndexOffset: isSelected ? 1000 : 0,
        icon: createUniversityMarkerIcon(uni, isSelected)
      });

      marker.bindPopup(() => buildUniversityPopupHtml(uni), {
        maxWidth: 310,
        closeButton: true
      });

      marker.on('click', () => {
        emit('select-university', uni);
      });

      markerById.set(markerKey, marker);
      markers.push(marker);
    }
    clusterGroup.addLayers(markers);
    plotting.value = index < rows.length;
    if (plotting.value) batchFrame = requestAnimationFrame(addBatch);
  }
  plotting.value = rows.length > 800;
  if (plotting.value) batchFrame = requestAnimationFrame(addBatch);
  else addBatch();
}

function renderDots() {
  if (!dotGroup || !dotRenderer) return;
  cancelAnimationFrame(batchFrame);
  tip.remove();
  hoveredDot = null;
  dotGroup.clearLayers();
  dotById.clear();
  dotDirty = false;
  lastDotZoomBucket = getDotZoomBucket(map?.getZoom() ?? 2);

  const rows = props.universities;
  let index = 0;
  const BATCH_SIZE = 2500;

  function addBatch() {
    const selectedId = props.selectedUniversity?.id;
    const end = Math.min(index + BATCH_SIZE, rows.length);
    let selectedDot = null;
    for (; index < end; index++) {
      const uni = rows[index];
      const markerKey = getMarkerKey(uni);
      if (!hasPoint(uni) || !markerKey || dotById.has(markerKey)) continue;
      const { latitude, longitude } = uni.location;
      const isSelected = Boolean(selectedId && (uni.id === selectedId || markerKey === selectedId));
      const dot = L.circleMarker([latitude, longitude], {
        renderer: dotRenderer,
        university: uni,
        interactive: true,
        bubblingMouseEvents: false,
        ...getDotStyle({ selected: isSelected })
      });

      dotById.set(markerKey, dot);
      dotGroup.addLayer(dot);
      if (isSelected) selectedDot = dot;
    }
    if (selectedDot) selectedDot.bringToFront();
    plotting.value = index < rows.length;
    if (plotting.value) batchFrame = requestAnimationFrame(addBatch);
  }
  plotting.value = rows.length > BATCH_SIZE;
  if (plotting.value) batchFrame = requestAnimationFrame(addBatch);
  else addBatch();
}

function renderMarkers() {
  clusterDirty = true;
  dotDirty = true;
  if (displayMode.value === 'dots') {
    renderDots();
  } else {
    renderClusterMarkers();
  }
}

function focusCoordinates(lat, lng, zoom = 14) {
  if (!map || !isValidLatLng(lat, lng)) return;
  map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), { duration: 0.75 });
}

function focusUniversity(uni) {
  if (!map || !hasPoint(uni)) return;
  const { latitude, longitude } = uni.location;
  const key = getMarkerKey(uni);

  if (displayMode.value === 'dots') {
    const dot = dotById.get(key) || dotById.get(uni.id);
    map.flyTo([latitude, longitude], Math.max(map.getZoom(), 14), { duration: 0.65 });
    if (dot) {
      dot.bringToFront();
      openDotPopup(dot);
    }
    return;
  }

  const marker = markerById.get(key) || markerById.get(uni.id);
  if (marker && clusterGroup.hasLayer(marker)) {
    clusterGroup.zoomToShowLayer(marker, () => {
      if (!map || (markerById.get(key) !== marker && markerById.get(uni.id) !== marker)) return;
      map.flyTo([latitude, longitude], Math.max(map.getZoom(), 14), { duration: 0.65 });
      marker.openPopup();
    });
  } else {
    focusCoordinates(latitude, longitude, 14);
  }
}

function fitToCurrentUniversities() {
  if (!map) return;
  const latLngs = props.regionBounds ?? props.universities
    .filter(hasPoint)
    .map((u) => [u.location.latitude, u.location.longitude]);
  if (latLngs.length === 0) return;
  if (latLngs.length === 1) {
    map.flyTo(latLngs[0], 13, { duration: 0.65 });
    return;
  }
  const bounds = L.latLngBounds(latLngs);
  map.fitBounds(bounds, { padding: [48, 48], maxZoom: 12, animate: true });
}

function resetView() {
  if (!map) return;
  if (props.universities[0]?.campusPoint) return fitToCurrentUniversities();
  map.flyTo([22, 12], 2, { duration: 0.7 });
}

async function toggleFullscreen() {
  if (!wrapperRef.value) return;
  try {
    if (!document.fullscreenElement) {
      await wrapperRef.value.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {
    isFullscreen.value = !isFullscreen.value;
  }
}

function onFullscreenChange() {
  isFullscreen.value = Boolean(document.fullscreenElement);
  setTimeout(() => map?.invalidateSize(), 150);
}

watch(
  [() => props.universities, () => props.fitTriggerKey],
  ([rows, key], [previous, oldKey]) => {
    if (rows !== previous) {
      renderMarkers();
      syncHeatmap();
    }
    if (key !== oldKey || (key && !previous.length && rows.length)) {
      if (key) fitToCurrentUniversities();
      else resetView();
    }
  }
);

watch(
  () => props.selectedUniversity,
  (next, prev) => {
    const prevKey = getMarkerKey(prev);
    const nextKey = getMarkerKey(next);

    const prevMarker = markerById.get(prevKey) || markerById.get(prev?.id);
    if (prevMarker) {
      prevMarker.setZIndexOffset(0).setIcon(createUniversityMarkerIcon(prev, false));
    }
    const nextMarker = markerById.get(nextKey) || markerById.get(next?.id);
    if (nextMarker) {
      nextMarker.setZIndexOffset(1000).setIcon(createUniversityMarkerIcon(next, true));
    }

    const prevDot = dotById.get(prevKey) || dotById.get(prev?.id);
    if (prevDot) {
      prevDot.setStyle(getDotStyle({ hovered: prevDot === hoveredDot }));
    }
    const nextDot = dotById.get(nextKey) || dotById.get(next?.id);
    if (nextDot) {
      nextDot.setStyle(getDotStyle({ selected: true }));
      if (displayMode.value === 'dots') nextDot.bringToFront();
    }
  }
);

watch(
  () => props.isDark,
  (dark) => {
    if (tileLayer && !imagery.value) {
      const container = tileLayer.getContainer();
      if (container) {
        container.classList.toggle('osm-dark-tiles', dark);
      }
    }
    if (dotGroup && dotRenderer && !dotDirty) {
      const selectedId = props.selectedUniversity?.id;
      dotGroup.eachLayer((dot) => {
        const uni = dot.options.university;
        const isSelected = Boolean(selectedId && (uni?.id === selectedId || getMarkerKey(uni) === selectedId));
        Object.assign(dot.options, getDotStyle({ selected: isSelected, hovered: dot === hoveredDot }));
      });
      if (displayMode.value === 'dots') dotRenderer._redraw?.();
    }
  }
);

onMounted(() => {
  initMap();
  if (props.fitTriggerKey) fitToCurrentUniversities();
  document.addEventListener('fullscreenchange', onFullscreenChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFullscreenChange);
  cancelAnimationFrame(batchFrame);
  heatLayer = null;
  hoveredDot = null;
  dotGroup = null;
  dotRenderer = null;
  clusterGroup = null;
  markerById.clear();
  dotById.clear();
  map?.remove();
  map = null;
});

defineExpose({
  focusUniversity,
  focusCoordinates,
  fitToCurrentUniversities,
  resetView,
  setDisplayMode: switchDisplayMode,
  displayMode,
  invalidateSize: () => map?.invalidateSize()
});
</script>
