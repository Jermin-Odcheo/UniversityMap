import { CONTINENTS } from './continents.js';
import { isValidLatLng } from './coordinateValidator.js';
import { slugify } from './seoCatalog.js';

export const directoryTitle = 'Global University Directory by Country and Continent | UniMap';
export const directoryDescription = count => `Browse universities by continent or country in UniMap’s global university directory. Compare mapped locations and find official websites across ${count} directories.`;
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
export const link = (path, label) => `<a href="${escape(path)}">${escape(label)}</a>`;
const list = items => `<ul>${items.map(item => `<li>${item}</li>`).join('')}</ul>`;
export const directorySources = `<section><h2>About the university data</h2><p>University names and listed official websites come from the <a href="https://github.com/Hipo/university-domains-list">HIPO University Domains List</a>. Location matches use <a href="https://www.wikidata.org/">Wikidata</a> and OpenStreetMap. Counts describe this dataset, which includes universities and other higher education institutions; they are not a complete national census or a ranking. Automated location matches may contain errors. Check the institution’s official website before making decisions.</p></section>`;
const number = n => n.toLocaleString('en');
const countryLink = c => link('/universities/' + c.slug, c.name);
const largestDirectories = countries =>
  [...countries].sort((a, b) => b.records.length - a.records.length).slice(0, 8);

export function homeContent({ countries }) {
  return `<h1>Interactive World University Map</h1>
    <p>Find universities around the world with UniMap. Search for a university or city, then zoom in to see individual locations. Switch to the heatmap to see where mapped institutions cluster.</p>
    <h2>Universities by continent</h2>
    <nav aria-label="University maps by continent">${CONTINENTS.map(name => link('/universities/' + slugify(name), name)).join(' · ')}</nav>
    <h2>Universities by country</h2>
    <p>Start with the eight largest directories by number of listings, or browse all ${countries.length} countries and territories in the ${link('/universities', 'global university directory')}.</p>
    ${list(largestDirectories(countries).map(countryLink))}`;
}

function continentRow(name, countries) {
  const region = countries.filter(c => c.continent === name);
  const records = region.flatMap(c => c.records);
  const mapped = records.filter(r => isValidLatLng(r.location?.latitude, r.location?.longitude));
  return `<tr><th scope="row">${link('/universities/' + slugify(name) + '#app', name)}</th>
    <td>${region.length}</td><td>${number(records.length)}</td><td>${number(mapped.length)}</td></tr>`;
}

export function directoryContent({ countries }, recordCount) {
  const listings = items => list(items.map(c => `${link('/universities/' + c.slug + '#app', c.name)} — ${number(c.records.length)} listed institutions`));
  return `<h1>Global University Directory</h1>
    <p>Browse universities by country and continent to find cities, university profiles and official websites. You can also ${link('/', 'open the interactive world university map')} to search by name or city.</p>
    <h2>Universities by continent</h2>
    <p>Choose a continent to see its university locations map and country listings. The mapped column counts listings with coordinates.</p>
    <div class="coverage"><table aria-label="University distribution by continent">
      <thead><tr><th scope="col">Continent</th><th scope="col">Directories</th><th scope="col">Listed</th><th scope="col">Mapped</th></tr></thead>
      <tbody>${CONTINENTS.map(name => continentRow(name, countries)).join('')}</tbody>
    </table></div>
    <h2>How to read the geographic distribution of universities</h2>
    <p>The heatmap shows where mapped institutions cluster at the current zoom level. A gap may mean that coordinates are missing. Listings without coordinates still appear in the directory.</p>
    <p>UniMap draws on ${number(recordCount)} source records. Each source record has a profile. Some institutions have more than one listing. Coverage varies by country, so these counts describe UniMap’s listings and cannot establish the total number of universities worldwide.</p>
    <h2>Countries with the most listed institutions</h2>${listings(largestDirectories(countries))}
    <h2>Universities by country and territory</h2>${listings(countries)}`;
}
