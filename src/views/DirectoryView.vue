<template>
  <article id="directory-content" class="seo-content" v-html="content"></article>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import { buildCatalog } from '../utils/seoCatalog.js';
import { directoryContent, directoryDescription, directorySources, directoryTitle } from '../utils/directoryContent.js';

// Reuse the crawlable build output, or render the same content in development.
const staticArticle = document.getElementById('seo-content');
const canonical = document.querySelector('link[rel="canonical"]');
const hasDirectoryHtml = Boolean(staticArticle && canonical && new URL(canonical.href).pathname === '/universities');
const content = ref(hasDirectoryHtml && staticArticle ? staticArticle.innerHTML : '<h1>University Directory</h1><p>Loading country and continent listings…</p>');

onMounted(async () => {
  staticArticle?.remove();
  if (hasDirectoryHtml) return;
  try {
    const { default: data } = await import('../data/universities_enriched.json');
    const catalog = buildCatalog(data);
    content.value = `<nav aria-label="Breadcrumb"><a href="/">UniMap</a> / University Directory</nav>${directoryContent(catalog, data.length)}${directorySources}`;
    document.title = directoryTitle;
    const description = directoryDescription(catalog.countries.length);
    const url = new URL('/universities', canonical?.href || 'https://uni-map.dev').href;
    function meta(selector, attribute, value, attributes) {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
        Object.entries(attributes).forEach(([key, val]) => element.setAttribute(key,val));
        document.head.append(element);
      }
      element.setAttribute(attribute,value);
    }
    meta('link[rel="canonical"]','href',url,{rel:'canonical'});
    meta('meta[name="description"]','content',description,{name:'description'});
    for (const [property,value] of [['og:title',directoryTitle],['og:description',description],['og:url',url]]) meta(`meta[property="${property}"]`,'content',value,{property});
    for (const [name,value] of [['twitter:title',directoryTitle],['twitter:description',description]]) meta(`meta[name="${name}"]`,'content',value,{name});
  } catch {
    content.value = '<h1>University Directory</h1><p>Unable to load the directory. Please reload this page, or <a href="/">return to the interactive map</a>.</p>';
  }
});
</script>
