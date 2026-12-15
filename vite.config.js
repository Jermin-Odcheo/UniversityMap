import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [vue(), {
    name: 'unimap-profile-preview',
    apply: 'serve',
    async transformIndexHtml(html, { path, originalUrl }) {
      // Vite rewrites SPA requests to /index.html before running this hook.
      const match = new URL(originalUrl || path, 'http://localhost').pathname.replace(/\/$/, '');
      const legacy = /^\/university\/[^/]+$/.test(match);
      if (!legacy && !/^\/universities\/[^/]+\/[^/]+$/.test(match)) return html;
      const { loader, records, read } = await import('./scripts/data/profile-data.js');
      const rows = records();
      const { buildCatalog } = await import('./src/utils/seoCatalog.js');
      const row = legacy
        ? buildCatalog(rows,read('src/data/university-seo-slugs.json')).profiles.find(r=>'/university/'+r.slug===match)
        : rows.find(r => r.path === match);
      if (!row) return html;
      const data = JSON.stringify(loader()(row)).replace(/</g,'\\u003c');
      return html.replace('<!--seo-content-->', () => `<script id="profile-data" type="application/json">${data}</script>`);
    }
  }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    chunkSizeWarningLimit: 3500
  },
  server: {
    allowedHosts: ['.trycloudflare.com']
  }
});
