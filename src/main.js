import './assets/main.css';
import { enableAnalytics } from './analytics.js';
window.enableUniMapAnalytics = enableAnalytics;

let started = false;
async function startMap() {
  if (started) return;
  started = true;
  const [{ createApp }, { default: App }, { default: router }] = await Promise.all([import('vue'), import('./App.vue'), import('./router/index.js')]);
  const app = createApp(App).use(router);
  await router.isReady();
  app.mount('#app');
}
// The homepage opens the map immediately; directory pages defer it until approached.
if (!['/', '/universities', '/universities/'].includes(location.pathname) && 'IntersectionObserver' in window && document.getElementById('seo-content')) {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(e => e.isIntersecting)) { observer.disconnect(); startMap(); }
  }, { rootMargin: '300px' });
  observer.observe(document.getElementById('app'));
} else startMap();
