import { createApp, nextTick } from 'vue';
import { useUniversities } from './composables/useUniversities.js';
import App from './App.vue';
import router from './router/index.js';

import { enableAnalytics } from './analytics.js';

window.enableUniMapAnalytics = enableAnalytics;

// Apply the saved theme before Vue renders.
try {
  const saved = localStorage.getItem('gue_theme');

  const dark =
      saved === 'dark' ||
      (
          saved !== 'light' &&
          window.matchMedia?.('(prefers-color-scheme: dark)').matches
      );

  document.documentElement.classList.toggle('dark', Boolean(dark));
} catch {
  // Storage may be unavailable.
}

async function startApp() {
  const app = createApp(App).use(router);
  const pending = [];
  app.provide('waitForPage', task => pending.push(task));

  const route = router.resolve(location.pathname);
  if (route.meta.needsUniversities) pending.push(useUniversities().init());
  await Promise.all([router.isReady(), ...pending]);

  app.mount('#app');
  // Mounted views register their remaining work before the first reveal.
  await Promise.all(pending);
  await nextTick();
}

startApp().catch(error => {
  console.error('Unable to start UniMap', error);
  document.getElementById('app').textContent = 'Unable to load this page. Please reload to try again.';
}).finally(() => document.getElementById('page-loader')?.remove());
