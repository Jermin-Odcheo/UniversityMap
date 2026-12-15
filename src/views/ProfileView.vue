<script setup>
import { ref, onMounted, defineAsyncComponent } from 'vue';
import { ArrowUpRight, MapPin, Landmark, CalendarDays, GraduationCap, ChartColumn, BookOpen, Trophy, History, ChevronRight, Globe2 } from 'lucide-vue-next';
import NotFound from './NotFound.vue';

defineProps({ isDark: Boolean });
const UniversityMap = defineAsyncComponent(() => import('../components/UniversityMap.vue'));
const map = ref(null);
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
  if (location.hash) document.getElementById(active.value)?.scrollIntoView();
});
</script>

<template>
  <NotFound v-if="!p" />
  <article v-else class="profile" :class="{ 'is-dark': isDark }">
    <div class="wrap">
      <nav aria-label="Breadcrumb" class="crumb">
        <a href="/universities">Directory</a><ChevronRight />
        <a :href="p.path.slice(0, p.path.lastIndexOf('/'))" class="shrink">{{ p.country }}</a><ChevronRight />
        <span aria-current="page" class="truncate">{{ p.name }}</span>
      </nav>

      <header class="hero">
        <img v-if="f.cover" :src="f.cover.value" :alt="p.name + ' campus photograph'" fetchpriority="high" class="cover" @error="$event.target.hidden = true">
        <div v-if="f.cover" class="scrim"></div>
        <template v-else><div class="ring" aria-hidden="true"></div><div class="ring2" aria-hidden="true"></div></template>
        <div class="logo">
          <img v-if="f.logo" :src="f.logo.value" :alt="p.name + ' logo'" @error="$event.target.hidden = true">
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
      </header>

      <nav aria-label="Profile sections" class="tabs">
        <a v-for="[id, label] of sections" :key="id" :href="'#' + id" :class="{ on: active === id }" @click="active = id">{{ label }}</a>
      </nav>

      <div class="cols">
        <div class="stack">
          <section id="overview" class="card">
            <h2>Overview</h2>
            <p v-if="f.description" class="cap">{{ f.description.value }}</p>
            <p v-else>{{ p.name }} · {{ p.place }}</p>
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
            <div class="map" role="region" :aria-label="p.name + ' location map'">
              <UniversityMap ref="map" :is-dark="isDark" :universities="campuses" fit-trigger-key="campuses" />
            </div>
            <div v-for="c in campuses" :key="c.id" class="campus">
              <button type="button" @click="map?.focusUniversity(c)"><MapPin />{{ c.name }}</button>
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
            <a href="https://github.com/Hipo/university-domains-list">HIPO University Domains List</a>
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
.profile {
  --ink: #0f172a; --body: #1e293b; --muted: #475569; --accent: #1d4ed8;
  --card: #fff; --line: #e2e8f0; --tint: #eff4ff; --track: #cfddf8; --chip: #f1f5f9;
  --hero: #0b1f4b; --ring: #14306e; --ring2: #1b3f8f;
  font-family: 'Inter', system-ui, sans-serif;
  color: var(--ink);
  overflow-wrap: anywhere;
}
.profile.is-dark {
  --ink: #f1f5f9; --body: #e2e8f0; --muted: #94a3b8; --accent: #93c5fd;
  --card: #0f172a; --line: #1e293b; --tint: #1e293b; --track: #334155; --chip: #1e293b;
}
.wrap { max-width: 1200px; margin: 0 auto; padding: 0 32px 64px; box-sizing: border-box; }
.profile svg { width: 16px; height: 16px; flex-shrink: 0; }
.profile a { color: var(--accent); text-decoration: none; }
.profile a:hover { text-decoration: underline; }
.profile a:focus-visible, .profile button:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 4px; }
.muted { color: var(--muted); }
.small { font-size: 13px; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.shrink { flex-shrink: 0; }

.crumb { display: flex; gap: 10px; align-items: center; padding: 22px 0; font-size: 13px; color: var(--muted); }

/* Hero */
.hero { position: relative; isolation: isolate; overflow: hidden; background: var(--hero); color: #fff; border-radius: 24px; padding: 48px; min-height: 260px; display: flex; flex-direction: column; justify-content: flex-end; align-items: flex-start; gap: 20px; }
.hero > * { position: relative; }
.hero > .cover, .hero > .scrim, .hero > .ring, .hero > .ring2 { position: absolute; }
.cover { inset: 0; width: 100%; height: 100%; object-fit: cover; }
.scrim { inset: 0; background: rgba(8, 18, 45, .72); }
.ring { right: -90px; top: -90px; width: 380px; height: 380px; border-radius: 50%; border: 56px solid var(--ring); }
.ring2 { right: 70px; top: 90px; width: 180px; height: 180px; border-radius: 50%; border: 28px solid var(--ring2); }
.logo { width: 64px; height: 64px; border-radius: 16px; background: #fff; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.logo img { max-width: 100%; max-height: 100%; padding: 8px; box-sizing: border-box; object-fit: contain; }
.profile .logo .logo-icon { width: 34px; height: 34px; color: var(--hero); }
.hero h1 { margin: 0; max-width: 720px; font-family: 'Space Grotesk', 'Inter', sans-serif; font-size: 52px; line-height: 1.08; letter-spacing: -.025em; font-weight: 700; }
.meta { display: flex; flex-wrap: wrap; gap: 10px 28px; font-size: 14px; font-weight: 500; color: #dce6f7; }
.meta span { display: inline-flex; align-items: center; gap: 8px; }
.profile .btn { display: inline-flex; align-items: center; gap: 8px; background: #fff; color: var(--hero); font-size: 14px; font-weight: 600; padding: 12px 18px; border-radius: 12px; }
.profile .btn:hover { background: #eff4ff; text-decoration: none; }

/* Tabs */
.tabs { display: flex; gap: 28px; overflow-x: auto; margin: 20px 0; border-bottom: 1px solid var(--line); }
.profile .tabs a { white-space: nowrap; padding: 14px 0; font-size: 14px; font-weight: 500; color: var(--muted); border-bottom: 2px solid transparent; }
.profile .tabs a:hover { text-decoration: none; color: var(--ink); }
.profile .tabs a.on { color: var(--accent); border-color: var(--accent); }

/* Layout */
.cols { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 20px; align-items: start; }
.stack { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
.card { scroll-margin-top: 80px; background: var(--card); border: 1px solid var(--line); border-radius: 20px; padding: 28px; box-shadow: 0 1px 2px rgba(15, 23, 42, .04); }
h2 { margin: 0 0 16px; font-family: 'Space Grotesk', 'Inter', sans-serif; font-size: 20px; font-weight: 600; letter-spacing: -.01em; }
h3 { margin: 20px 0 10px; font-size: 13px; font-weight: 600; color: var(--muted); }
.card p { margin: 0; font-size: 15px; line-height: 1.65; color: var(--body); }
.card p + p { margin-top: 10px; }
.cap::first-letter { text-transform: uppercase; }
.site { display: inline-flex; align-items: center; gap: 8px; padding-top: 14px; font-size: 14px; }
.profile .note { margin-top: 14px; font-size: 12px; color: var(--muted); }

/* Statistics */
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 12px; }
.stat { background: var(--tint); border-radius: 14px; padding: 16px; }
.stat .l { font-size: 13px; color: var(--muted); }
.stat strong { display: block; margin: 4px 0 10px; font-family: 'Space Grotesk', sans-serif; font-size: 28px; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.bar { height: 5px; border-radius: 3px; background: var(--track); overflow: hidden; }
.bar i { display: block; height: 100%; background: var(--accent); }
.stat small { display: block; margin-top: 10px; font-size: 12px; color: var(--muted); }

/* Location */
.map { position: relative; isolation: isolate; height: 320px; overflow: hidden; border-radius: 14px; }
.campus { margin-top: 16px; font-size: 14px; }
.campus button { display: flex; align-items: center; gap: 8px; padding: 0; background: none; border: 0; font: inherit; font-weight: 600; color: var(--ink); cursor: pointer; text-align: left; }
.campus button:hover { text-decoration: underline; }
.campus p { font-size: 14px; }

/* Academics */
.acad h3 { margin-top: 20px; }
.acad:first-of-type h3 { margin-top: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chip { background: var(--chip); border-radius: 999px; padding: 7px 14px; font-size: 13px; font-weight: 500; color: var(--body); }

/* Rankings */
.rank { display: flex; align-items: center; gap: 18px; padding: 14px 0; border-top: 1px solid var(--line); }
.rank:first-of-type { border-top: 0; padding-top: 0; }
.rank strong { min-width: 72px; font-family: 'Space Grotesk', sans-serif; font-size: 28px; color: var(--accent); }

/* History */
blockquote { margin: 14px 0 0; padding-left: 20px; border-left: 2px solid var(--track); font-size: 15px; line-height: 1.65; color: var(--body); }
blockquote footer { margin-top: 12px; font-size: 13px; color: var(--muted); }
.gap { margin-top: 10px; }

/* Sidebar */
dl { margin: 0; display: flex; flex-direction: column; gap: 16px; font-size: 14px; }
dt { margin-bottom: 3px; font-size: 12px; font-weight: 600; color: var(--muted); }
dd { margin: 0; }
.sources { font-size: 14px; }
.sources p { margin-top: 12px; }
.sources small { display: block; font-size: 12px; }

@media (max-width: 900px) {
  .cols { grid-template-columns: minmax(0, 1fr); }
  .wrap { padding: 0 16px 48px; }
  .hero { padding: 28px; }
  .hero h1 { font-size: 36px; }
}
@media (prefers-reduced-motion: no-preference) {
  .profile .btn, .profile .tabs a { transition: background-color .15s, color .15s; }
}
</style>