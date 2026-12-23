import { CONTINENTS } from './continents.js';
import { slugify } from './seoCatalog.js';
import { isValidLatLng } from './coordinateValidator.js';
import { link } from './directoryContent.js';

export const statisticsTitle = 'World University Statistics by Country and Continent | UniMap';
export const statisticsDescription = 'Compare university listings by country and continent with UniMap charts. See how many institutions have mapped locations and explore regional coverage.';
const format = n => n.toLocaleString('en');
const percent = (part, total) => total ? (100 * part / total).toFixed(1) : '0.0';
const descending = (a, b) => b.total - a.total || a.name.localeCompare(b.name);

function chart(rows) {
  const max = Math.max(...rows.map(r => r.total), 1);
  return rows.map(({ name, slug, total, mapped }) => `<div class="geo-row">
    ${link('/universities/' + slug, name)}
    <div class="geo-track" aria-hidden="true"><i style="width:${100 * total / max}%"><b style="width:${percent(mapped, total)}%"></b></i></div>
    <span><strong>${format(mapped)}</strong> / ${format(total)}</span>
  </div>`).join('');
}

export function statisticsContent({ countries }) {
  const rows = countries.map(({ name, slug, continent, records }) => ({
    name, slug, continent, total: records.length,
    mapped: records.filter(r => isValidLatLng(r.location?.latitude, r.location?.longitude)).length
  })).sort(descending);
  const sum = (items, key) => items.reduce((n, row) => n + row[key], 0);
  const regions = CONTINENTS.map(name => {
    const items = rows.filter(r => r.continent === name);
    return { name, slug: slugify(name), total: sum(items, 'total'), mapped: sum(items, 'mapped') };
  }).sort(descending);
  const total = sum(rows, 'total');
  const mapped = sum(rows, 'mapped');
  const coverage = percent(mapped, total);
  const legend = '<div class="geo-key"><strong>Mapped</strong> / Total listed</div>';
  const groups = ['Worldwide', ...CONTINENTS].map((name, index) => {
    const items = index ? rows.filter(r => r.continent === name) : rows;
    return `<details class="geo-group" ${index ? '' : 'open'}>
      <summary>${name} · Top ${Math.min(items.length, 10)}</summary>
      ${chart(items.slice(0, 10))}
    </details>`;
  }).join('');
  return `<div class="geo-stats">
    <h1>World university statistics</h1>
    <p>Compare the geographic distribution of universities in UniMap’s ${countries.length} country and territory directories. Select a place to open its directory and map.</p>
    <p>UniMap lists ${format(total)} records worldwide. Of these, ${format(mapped)} have coordinates (${coverage}%).</p>
    <div class="geo-grid">
      <section class="geo-panel">
        <h2>Universities by continent</h2>${legend}
        ${chart(regions)}
      </section>
      <section class="geo-panel">
        <h2>Map coverage</h2>
        <div class="geo-ring" style="--share:${coverage}%"><strong>${coverage}%</strong></div>
        <div class="geo-count"><span>Listed institutions</span><strong>${format(total)}</strong></div>
        <div class="geo-count"><span>With coordinates</span><strong>${format(mapped)}</strong></div>
        <div class="geo-count"><span>Without coordinates</span><strong>${format(total - mapped)}</strong></div>
      </section>
    </div>
    <section class="geo-panel">
      <h2>Universities by country and territory</h2>
      <p>Expand a region to compare its largest directories. Each chart scales to the largest listing count in that group.</p>
      ${legend}${groups}
    </section>
    <h2>How the figures are calculated</h2>
    <p>Each source record counts as one listing. An institution can have multiple listings. A listing counts as mapped when it has valid latitude and longitude values. Historical records without a single continent are included in worldwide totals only. Coverage varies by region.</p>
  </div>`;
}
