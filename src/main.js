import './assets/main.css';
import { enableAnalytics } from './analytics.js';
window.enableUniMapAnalytics = enableAnalytics;

try {
  const saved = localStorage.getItem('gue_theme');
  const dark = saved === 'dark' || (saved !== 'light' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', Boolean(dark));
} catch {
  // Storage may be unavailable.
}

let started = false;
async function startMap() {
  if (started) return;
  started = true;
  // Start the dataset request alongside Vue and Leaflet, only on map routes.
  const path = location.pathname.replace(/\/$/, '');
  const needsMap = !path || /^\/universities\/[^/]+(?:\/page\/[^/]+)?$/.test(path);
  const dataReady = needsMap
    ? import('./composables/useUniversities.js').then(({ useUniversities }) => useUniversities().init())
    : undefined;
  const [{ createApp }, { default: App }, { default: router }] = await Promise.all([import('vue'), import('./App.vue'), import('./router/index.js')]);
  const app = createApp(App).use(router);
  await Promise.all([router.isReady(), dataReady]);
  app.mount('#app');
  if (needsMap) document.getElementById('app').classList.add('map-ready');
}
// The homepage opens the map immediately; directory pages defer it until approached.
if (!document.getElementById('profile-data') && !['/', '/universities', '/universities/', '/statistics', '/statistics/'].includes(location.pathname) && 'IntersectionObserver' in window && document.getElementById('seo-content')) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) { observer.disconnect(); startMap(); }
  }, { rootMargin: '300px' });
  observer.observe(document.getElementById('app'));
} else startMap();
