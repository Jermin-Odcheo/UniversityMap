<template>
  <div class="atlas">
    <div class="sheet">
      <header class="hero">
        <div>
          <h1>About UniMap</h1>
          <p>UniMap is an open-source web application for discovering universities and higher education institutions across the globe. Search by name, city, country, region, or website domain, then explore clusters, map layers, and a density heatmap.</p>
          <nav>
            <a class="primary" href="/">Open Interactive Map</a>
            <a href="/universities">Browse Directory</a>
            <a href="/statistics">View Statistics</a>
          </nav>
        </div>

        <figure>
          <svg viewBox="-110 -110 220 220" role="group" aria-label="Globe showing sample university locations">
            <circle r="100" class="ocean" />
            <path :d="graticule" class="grid" />
            <g
                v-for="p in pins" :key="p.name" class="pin" :class="{ on: p.name === selected.name }"
                :transform="`translate(${p.x} ${p.y})`" tabindex="0" role="button" :aria-label="p.name"
                @click="selected = p" @focus="selected = p" @mouseenter="selected = p"
            >
              <circle r="9" class="hit" />
              <circle r="3.5" class="dot" />
            </g>
          </svg>
          <input v-model.number="lon" type="range" min="-180" max="180" aria-label="Rotate globe by longitude" />
          <figcaption aria-live="polite">
            <strong>{{ selected.name }}</strong>
            <span>{{ coords(selected) }}</span>
          </figcaption>
        </figure>
      </header>

      <section>
        <h2>Map legend</h2>
        <dl class="legend">
          <div v-for="f in features" :key="f.title">
            <span class="key" :class="f.key" aria-hidden="true"></span>
            <dt>{{ f.title }}</dt>
            <dd>{{ f.text }}</dd>
          </div>
        </dl>
      </section>

      <section class="notes">
        <div>
          <h2>Survey sources</h2>
          <p><a href="https://github.com/Hipo/university-domains-list" target="_blank" rel="noopener noreferrer">Hipo University Domains List</a>: university names, countries, and website domains.</p>
          <p><a href="https://www.wikidata.org/" target="_blank" rel="noopener noreferrer">Wikidata</a>: entity matching, coordinates, and institution metadata.</p>
          <p><a href="https://www.openstreetmap.org/" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> provides map tiles and optional campus locations via Overpass.</p>
          <small>Counts reflect this dataset rather than a complete census or ranking. Automated location matches may occasionally contain errors. Always verify details on the institution’s official website.</small>
        </div>
        <div>
          <h2>Instruments</h2>
          <p>{{ technologyList }}.</p>
          <p>Designed for light and dark modes, with build-time static HTML for university profiles, directories, and statistics.</p>
        </div>
      </section>

      <footer>
        <h2>Created by Jermin Odcheo</h2>
        <div id="corrections"><h3>Contact and data corrections</h3><p>{{ corrections }}</p></div>
        <nav>
          <a :href="githubUrl" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a :href="portfolioUrl" target="_blank" rel="noopener noreferrer">jermin-odcheo.me</a>
        </nav>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { aboutTitle, corrections, githubUrl, portfolioUrl, technologyList } from '../utils/aboutContent.js';

const places = [
  { name: 'University of Oxford', lat: 51.75, lng: -1.25 },
  { name: 'University of Bologna', lat: 44.5, lng: 11.35 },
  { name: 'University of al-Qarawiyyin', lat: 34.06, lng: -4.97 },
  { name: 'University of Cape Town', lat: -33.96, lng: 18.46 },
  { name: 'Harvard University', lat: 42.37, lng: -71.12 },
  { name: 'University of São Paulo', lat: -23.56, lng: -46.73 },
  { name: 'University of Tokyo', lat: 35.71, lng: 139.76 },
  { name: 'University of Western Australia', lat: -31.98, lng: 115.82 }
];

const lon = ref(10);
const selected = ref(places[0]);
const rad = (d) => (d * Math.PI) / 180;
const tilt = rad(15);

// Orthographic projection
function project(lat, lng) {
  const f = rad(lat);
  const d = rad(lng - lon.value);
  return {
    x: 100 * Math.cos(f) * Math.sin(d),
    y: -100 * (Math.cos(tilt) * Math.sin(f) - Math.sin(tilt) * Math.cos(f) * Math.cos(d)),
    visible: Math.sin(tilt) * Math.sin(f) + Math.cos(tilt) * Math.cos(f) * Math.cos(d) > 0
  };
}

function line(points) {
  let pen = false;
  return points.map(([lat, lng]) => {
    const p = project(lat, lng);
    if (!p.visible) { pen = false; return ''; }
    const cmd = `${pen ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    pen = true;
    return cmd;
  }).join('');
}

const range = (from, to, step) => Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);

const graticule = computed(() => [
  ...range(-180, 150, 30).map((lng) => line(range(-90, 90, 5).map((lat) => [lat, lng]))),
  ...range(-60, 60, 30).map((lat) => line(range(-180, 180, 5).map((lng) => [lat, lng])))
].join(''));

const pins = computed(() => places.map((p) => ({ ...p, ...project(p.lat, p.lng) })).filter((p) => p.visible));

const coords = ({ lat, lng }) =>
    `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? 'S' : 'N'}, ${Math.abs(lng).toFixed(2)}° ${lng < 0 ? 'W' : 'E'}`;

const features = [
  { key: 'cluster', title: 'Interactive map and clustering', text: 'Pan and zoom across thousands of geocoded institutions with responsive marker clustering.' },
  { key: 'search', title: 'Smart search and filters', text: 'Typo-tolerant search by name, city, country, region, or domain, with removable filter chips.' },
  { key: 'heat', title: 'Heatmap and map layers', text: 'See where universities concentrate at your zoom level, and switch map layers.' },
  { key: 'directory', title: 'Directory and profiles', text: 'Browse by continent and country, open university profiles, and inspect dataset statistics.' }
];

const staticArticle = document.getElementById('seo-content');
onMounted(() => {
  staticArticle?.remove();
  document.title = aboutTitle;
  if (location.hash === '#corrections') document.getElementById('corrections')?.scrollIntoView();
});
</script>

<style scoped>
.hero { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr)); gap: 2.5rem; align-items: center; }
nav { display: flex; flex-wrap: wrap; gap: .75rem 1.25rem; align-items: center; margin-top: 1.5rem; }
a { color: var(--mark); text-decoration: underline; text-underline-offset: 4px; }
a.primary { background: var(--accent); color: var(--surface); padding: .7rem 1.2rem; text-decoration: none; }
a.primary:hover { filter: brightness(1.12); }
a:focus-visible { outline: 2px solid var(--mark); outline-offset: 3px; }
figure { text-align: center; }
svg { width: 100%; max-width: 24rem; margin: auto; }
.ocean { fill: var(--sea); stroke: var(--line); }
.grid { fill: none; stroke: var(--line); stroke-width: .7; }
.pin { cursor: pointer; outline: none; }
.hit { fill: transparent; }
.dot { fill: var(--mark); }
.pin.on .hit { stroke: var(--mark); stroke-width: 1.5; }
input { width: min(100%, 18rem); accent-color: var(--mark); }
figcaption strong { display: block; color: var(--ink); }
figcaption span { font-variant-numeric: tabular-nums; }
section, footer { margin-top: 3rem; padding-top: 2rem; border-top: 1px solid var(--line); }
.legend, .notes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); gap: 1.5rem 3rem; }
.legend > div { display: grid; grid-template-columns: 2.5rem 1fr; column-gap: 1rem; }
dt { color: var(--ink); font-weight: 600; }
dd { grid-column: 2; }
.key { grid-row: span 2; width: 2.5rem; height: 2.5rem; border: 1px solid var(--line); }
.cluster { border-radius: 50%; background: radial-gradient(var(--mark) 35%, var(--sea) 40%); }
.search { border-radius: 50%; border: 3px solid var(--ink); }
.heat { background: radial-gradient(var(--mark), var(--sea) 70%); }
.directory { background: repeating-linear-gradient(var(--sea) 0 7px, var(--ink) 7px 9px); }
.notes p { margin-bottom: .75rem; }
footer { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 1rem; }
footer h2, footer nav { margin: 0; }
</style>
