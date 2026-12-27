<script setup>
import { defineAsyncComponent, ref, onMounted, onBeforeUnmount } from 'vue';
import { ArrowUpRight, MapPin, Landmark, CalendarDays, GraduationCap, ChartColumn, BookOpen, Trophy, History, ChevronRight, Globe2 } from 'lucide-vue-next';
import NotFound from './NotFound.vue';

defineProps({ isDark: Boolean });
const UniversityMap = defineAsyncComponent(() => import('../components/UniversityMap.vue'));
const map = ref(null);
const mapContainer = ref(null);
const showMap = ref(false);
let observer;
onBeforeUnmount(() => observer?.disconnect());
const logoFailed = ref(false);
const p = JSON.parse(document.getElementById('profile-data')?.textContent || 'null');
const f = p?.fields || {};
const campuses = (p?.points || []).map((point, i) => ({
  id: String(i), name: point.name || p.name, country: p.country, location: point,
  hasCoordinates: true, campusPoint: true, web_pages: [p.website]
}));
const metrics = { students:'Total students', undergraduate:'Undergraduate', bachelor:'Bachelor’s students', postgraduate:'Postgraduate',
  domestic:'Domestic students', international:'International students', staff:'Academic staff', ratio:'Students per staff member',
  nonresident:'US nonresident students', instructional:'Full-time instructional staff', facultyRatio:'Student-to-faculty ratio' };
const stats = Object.keys(metrics).filter(k => f[k]);
const rankings = Object.keys(f).filter(k => k.startsWith('rank:'));
const academicLabels = { faculties:'Faculties and departments', disciplines:'Disciplines', degrees:'Degree levels', highest:'Highest degree offered', languages:'Languages of instruction', topics:'Research topics' };
const academics = Object.keys(academicLabels).filter(k => f[k]);
const facts = { official:'Official name', acronym:'Short name', type:'Institution type', ownership:'Ownership', founded:'Founding date', aliases:'Alternative names', ror:'ROR identifier', wikidata:'Wikidata', wikipedia:'Wikipedia' };
const sections = [
  ['overview','Overview',Landmark,true],['statistics','Statistics',ChartColumn,stats.length],
  ['campuses','Location',MapPin,campuses.length],['academics','Academics',GraduationCap,academics.length || f.works],
  ['rankings','Rankings',Trophy,rankings.length],['history','History',History,f.background || f.previous || f.milestones],
  ['sources','Sources',BookOpen,true]
].filter(s => s[3]);
const credits = Object.entries(f).filter(([, v]) => v.artist);
const sources = [...new Map(Object.values(f).filter(v => v.url && !v.artist).map(v => [v.url, v])).values()];
const display = v => Array.isArray(v) ? v.join(' · ') : typeof v === 'number' ? v.toLocaleString('en') : v;
const showBar = k => !['ratio','staff','instructional','facultyRatio'].includes(k) && f.students?.year === f[k].year && f.students.value >= f[k].value && f.students.value;
const active = ref(location.hash.slice(1) || 'overview');
onMounted(() => {
  if (!p) return;
  document.getElementById('seo-content')?.remove();
  document.title = p.title;
  if (mapContainer.value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      showMap.value = true;
      observer.disconnect();
    }, { rootMargin: '500px' });
    observer.observe(mapContainer.value);
  } else showMap.value = true;
  if (location.hash) document.getElementById(active.value)?.scrollIntoView();
});
</script>

<template>
  <NotFound v-if="!p" />
  <article v-else class="atlas profile">
    <div class="sheet">
      <nav aria-label="Breadcrumb" class="crumb">
        <a href="/universities">Directory</a><ChevronRight />
        <a :href="p.path.slice(0, p.path.lastIndexOf('/'))" class="shrink">{{ p.country }}</a><ChevronRight />
        <span aria-current="page" class="truncate">{{ p.name }}</span>
      </nav>

      <header class="hero">
        <img v-if="f.cover" :src="f.cover.value" :alt="p.name + ' campus photograph'" fetchpriority="high" decoding="async" class="cover" @error="$event.target.hidden = true">
        <div class="identity">
          <div class="logo">
            <img v-if="f.logo && !logoFailed" :src="f.logo.value" width="64" height="64" decoding="async" :alt="p.name + ' logo'" @error="logoFailed = true">
            <Landmark v-else class="logo-icon" />
          </div>
          <h1>{{ p.name }}</h1>
          <div class="meta">
            <span><MapPin />{{ p.place }}</span>
            <span v-if="f.type"><GraduationCap />{{ f.type.value[0] }}</span>
            <span v-if="f.founded"><CalendarDays />Founded {{ f.founded.value.slice(0, 4) }}</span>
          </div>
          <div v-if="p.website">
            <a :href="p.website" class="btn">Official website <ArrowUpRight /></a>
          </div>
        </div>
      </header>

      <nav aria-label="Profile sections" class="tabs">
        <a v-for="[id, label] of sections" :key="id" :href="'#' + id" :class="{ on: active === id }" @click="active = id">{{ label }}</a>
      </nav>

      <div class="cols">
        <div class="stack">
          <section id="overview" class="card">
            <h2>Overview</h2>
            <p v-if="f.description" class="cap">{{ f.description.value }}</p>
            <p v-else>{{ p.summary }}</p>
            <a v-if="p.website" :href="p.website" class="site"><Globe2 />{{ p.website.replace(/^https?:\/\//, '').replace(/\/$/, '') }}</a>
            <p v-if="!stats.length" class="note">Student statistics · Data unavailable</p>
          </section>

          <section v-if="stats.length" id="statistics" class="card">
            <h2>University statistics</h2>
            <div class="stats">
              <div v-for="k in stats" :key="k" class="stat">
                <div class="l">{{ metrics[k] }}</div>
                <strong>{{ display(f[k].value) }}{{ ['ratio', 'facultyRatio'].includes(k) ? ' : 1' : '' }}</strong>
                <div v-if="showBar(k)" class="bar"><i :style="{ width: f[k].value / f.students.value * 100 + '%' }"></i></div>
                <small>
                  {{ f[k].year }} · <a :href="f[k].url">{{ f[k].source }}</a>
                  <a v-if="f[k].reference" :href="f[k].reference"> · {{ f[k].reference.endsWith('.zip') ? 'Data (ZIP)' : 'Reference' }}</a>
                </small>
              </div>
            </div>
            <p v-if="f.bachelor" class="note">Postgraduate figures combine coursework and research. International figures combine both overseas student categories. Other course levels are included in the total.</p>
            <p v-if="f.facultyRatio || f.nonresident" class="note">IPEDS uses fall enrolment and US residency categories. Its faculty ratio excludes graduate and professional programs.</p>
            <p v-if="f.students?.note" class="note">{{ f.students.note }}</p>
          </section>

          <section v-if="campuses.length" id="campuses" class="card">
            <h2>Location and campuses</h2>
            <div ref="mapContainer" class="map" role="region" :aria-label="p.name + ' location map'">
              <UniversityMap v-if="showMap" ref="map" :is-dark="isDark" :universities="campuses" fit-trigger-key="campuses" />
            </div>
            <div v-for="c in campuses" :key="c.id" class="campus">
              <button type="button" :disabled="!map" @click="map?.focusUniversity(c)"><MapPin />{{ c.name }}</button>
              <p v-if="c.location.address">{{ c.location.address }} <a v-if="c.location.addressUrl" :href="c.location.addressUrl">OpenStreetMap</a></p>
              <p class="muted">
                <a :href="'https://www.openstreetmap.org/?mlat=' + c.location.latitude + '&mlon=' + c.location.longitude + '#map=16/' + c.location.latitude + '/' + c.location.longitude">
                  {{ c.location.latitude.toFixed(5) }}, {{ c.location.longitude.toFixed(5) }}
                </a> · {{ c.location.verified ? 'Verified' : 'Automated match' }}
                <a v-if="c.location.url" :href="c.location.url">{{ c.location.source }}</a>
                <template v-else>{{ c.location.source }}</template>
              </p>
            </div>
          </section>

          <section v-if="academics.length || f.works" id="academics" class="card">
            <h2>Academics and research</h2>
            <div v-for="k in academics" :key="k" class="acad">
              <h3>{{ academicLabels[k] }} {{ f[k].year }} · <a :href="f[k].url">{{ f[k].source }}</a></h3>
              <div v-if="Array.isArray(f[k].value)" class="chips"><span v-for="x in f[k].value" :key="x" class="chip">{{ x }}</span></div>
              <p v-else>{{ display(f[k].value) }}</p>
            </div>
            <p v-if="f.works" class="note"><a :href="f.works.url">OpenAlex</a> indexed {{ display(f.works.value) }} works and {{ display(f.citations?.value) }} citations as of {{ f.works.retrieved.slice(0, 10) }}.</p>
          </section>

          <section v-if="rankings.length" id="rankings" class="card">
            <h2>World university rankings</h2>
            <div v-for="k in rankings" :key="k" class="rank">
              <strong>#{{ f[k].value }}</strong>
              <div>{{ k.slice(5) }}<div class="muted small">{{ f[k].year }} · <a :href="f[k].reference || f[k].url">Source</a></div></div>
            </div>
          </section>

          <section v-if="f.background || f.previous || f.milestones" id="history" class="card">
            <h2>History and background</h2>
            <p v-if="f.previous">Former names · {{ display(f.previous.value) }}</p>
            <p v-if="f.milestones" class="gap">{{ display(f.milestones.value) }}</p>
            <blockquote v-if="f.background">
              {{ f.background.value }}
              <footer><a :href="f.background.url">Wikipedia contributors</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></footer>
            </blockquote>
          </section>
        </div>

        <aside class="stack">
          <section class="card">
            <h2>University information</h2>
            <dl>
              <div><dt>Location</dt><dd>{{ p.place }}</dd></div>
              <template v-for="(label, k) in facts" :key="k">
                <div v-if="f[k]"><dt>{{ label }}</dt><dd>
                  <a v-if="['ror', 'wikipedia', 'wikidata'].includes(k)" :href="f[k].url">{{ display(f[k].value) }} ↗</a>
                  <template v-else>{{ display(f[k].value) }}</template>
                </dd></div>
              </template>
              <div v-if="p.domains.length"><dt>Domains</dt><dd>{{ display(p.domains) }}</dd></div>
            </dl>
          </section>
          <section id="sources" class="card sources">
            <h2>Sources and credits</h2>
            <p><a href="/about#corrections">How to report a correction</a></p>
            <a v-if="p.domains.length" href="https://github.com/Hipo/university-domains-list">HIPO University Domains List</a>
            <p v-for="s in sources" :key="s.url"><a :href="s.url">{{ s.source }}{{ s.url.includes('#') ? ' · ' + s.url.split('#')[1] : '' }}</a>
              <small v-if="s.retrieved" class="muted">Retrieved {{ s.retrieved.slice(0, 10) }}</small>
            </p>
            <p v-for="[k, s] in credits" :key="k"><a :href="s.url">{{ k === 'cover' ? 'Photograph' : 'Logo' }}</a> · {{ s.artist }} ·
              <a v-if="s.licenseUrl" :href="s.licenseUrl">{{ s.license }}</a><template v-else>{{ s.license }}</template>
            </p>
            <p v-if="campuses.length"><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></p>
            <p class="muted small">Automated matches may contain errors. Check the university’s own publications for current information.</p>
          </section>
        </aside>
      </div>
    </div>
  </article>
</template>

<style scoped>
.profile { overflow-wrap: anywhere; }
.profile svg { width: 16px; height: 16px; flex-shrink: 0; }
.profile a { color: var(--accent); text-decoration: underline; text-underline-offset: 4px; }
.profile a:hover { color: var(--ink); }
.profile a:focus-visible, .profile button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 4px; }
.muted { color: var(--muted); }
.small { font-size: 13px; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.crumb a { flex-shrink: 0; max-width: 40%; overflow-wrap: break-word; }
.crumb .shrink { flex-shrink: 1; min-width: 0; }

.crumb { display: flex; gap: 10px; align-items: center; margin-bottom: 2rem; font-size: 13px; color: var(--muted); }

/* Hero */
.hero { display: grid; gap: 2rem; align-items: center; }
.identity { grid-area: 1 / 1; min-width: 0; }
.cover { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border: 1px solid var(--line); }
.logo { width: 4rem; height: 4rem; border: 1px solid var(--line); background: var(--soft); display: grid; place-items: center; margin-bottom: 1rem; }
.logo img { width: 100%; height: 100%; min-height: 0; padding: .4rem; object-fit: contain; background: #fffdf9; }
.profile .logo .logo-icon { width: 2rem; height: 2rem; color: var(--mark); }
.meta { display: flex; flex-wrap: wrap; gap: .5rem 1.5rem; font-size: .9rem; }
.meta span { display: inline-flex; align-items: center; gap: .5rem; }
.profile .btn { display: inline-flex; align-items: center; gap: .5rem; margin-top: 1.5rem; background: var(--mark); color: var(--surface); padding: .7rem 1.2rem; text-decoration: none; }
.profile .btn:hover { filter: brightness(1.12); }

.tabs { display: flex; flex-wrap: wrap; gap: .75rem 1.25rem; margin: 2rem 0; padding: 1rem 0; border-block: 1px solid var(--line); }
.profile .tabs a.on { color: var(--ink); text-decoration-thickness: 2px; }
.cols { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 2rem; align-items: start; }
aside { border-left: 1px solid var(--line); padding-left: 2rem; }
.stack { min-width: 0; }
.card { scroll-margin-top: 5rem; }
.card + .card { margin-top: 3rem; padding-top: 2rem; border-top: 1px solid var(--line); }
h3 { margin: 1.25rem 0 .6rem; font-size: .9rem; font-weight: 600; color: var(--ink); }
.card p + p { margin-top: .75rem; }
.cap::first-letter { text-transform: uppercase; }
.site { display: inline-flex; max-width: 100%; align-items: center; gap: .5rem; padding-top: 1rem; font-size: .9rem; }
.profile .note { margin-top: 1rem; font-size: .85rem; }

/* Statistics */
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 12px; }
.stat { border: 1px solid var(--line); padding: 16px; }
.stat .l { font-size: 13px; color: var(--muted); }
.stat strong { display: block; margin: 4px 0 10px; font-family: 'Palatino Linotype', Palatino, serif; font-size: 28px; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.bar { height: 5px; border-radius: 3px; background: var(--latte); overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--accent); }
.stat small { display: block; margin-top: 10px; font-size: 12px; color: var(--muted); }

/* Location */
.map { position: relative; isolation: isolate; height: 320px; overflow: hidden; border: 1px solid var(--line); }
.campus { margin-top: 16px; font-size: 14px; }
.campus button { display: flex; align-items: center; gap: 8px; padding: 0; background: none; border: 0; font: inherit; font-weight: 600; color: var(--ink); cursor: pointer; text-align: left; }
.campus button:hover { text-decoration: underline; }
.campus p { font-size: 14px; }

/* Academics */
.acad h3 { margin-top: 20px; }
.acad:first-of-type h3 { margin-top: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { background: var(--soft); padding: 7px 14px; font-size: 13px; font-weight: 500; color: var(--ink); }

/* Rankings */
.rank { display: flex; align-items: center; gap: 18px; padding: 14px 0; border-top: 1px solid var(--line); }
.rank:first-of-type { border-top: 0; padding-top: 0; }
.rank strong { min-width: 72px; font-family: 'Palatino Linotype', Palatino, serif; font-size: 28px; color: var(--accent); }

/* History */
blockquote { margin: 14px 0 0; padding-left: 20px; border-left: 2px solid var(--latte); font-size: 15px; line-height: 1.65; color: var(--ink); }
blockquote footer { margin-top: 12px; font-size: 13px; color: var(--muted); }
.gap { margin-top: 10px; }

/* Sidebar */
dl { margin: 0; display: flex; flex-direction: column; gap: 16px; font-size: 14px; }
dt { margin-bottom: 3px; font-size: 12px; font-weight: 600; color: var(--muted); }
dd { margin: 0; }
.sources { font-size: 14px; }
.sources p { margin-top: 12px; }
.sources small { display: block; font-size: 12px; }

@media (min-width: 901px) {
  .cover:not([hidden]) { grid-column: 2; }
  .hero:has(.cover:not([hidden])) { grid-template-columns: 3fr 2fr; }
}
@media (max-width: 900px) {
  .cols { grid-template-columns: minmax(0, 1fr); gap: 3rem; }
  aside { padding: 2rem 0 0; border-left: none; border-top: 1px solid var(--line); }
}
@media (max-width: 540px) {
  .crumb { flex-wrap: wrap; gap: .4rem; }
  .crumb .truncate { flex-basis: 100%; }
  .crumb .shrink { max-width: calc(100% - 8rem); }
}
@media (prefers-reduced-motion: no-preference) {
  .profile .btn, .profile .tabs a { transition: background-color .15s, color .15s; }
}
</style>
