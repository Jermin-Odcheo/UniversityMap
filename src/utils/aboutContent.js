export const aboutTitle = 'About UniMap | Interactive World University Map';
export const aboutDescription =
  'Learn about UniMap, an open-source interactive world map for discovering universities worldwide, its open data sources, and creator Jermin Odcheo.';

export const githubUrl = 'https://github.com/Jermin-Odcheo/';
export const portfolioUrl = 'https://jermin-odcheo.me/';
export const technologyList = 'Vue 3, Vue Router, Vite, Tailwind CSS, Leaflet, MarkerCluster, Leaflet.heat, and Lucide Icons';

export const corrections = 'To suggest a correction, contact Jermin Odcheo through the portfolio below. Include the UniMap profile URL, the detail to change and a link to the institution’s published information.';
export const aboutContent = `<h1>About UniMap</h1>
<p>UniMap is an open-source interactive world map for discovering universities and higher education institutions worldwide. Search by university name, city, country, region, or website domain, filter results, browse country directories, and explore geographic density with marker clustering and a heatmap overlay.</p>
<h2>Key Features</h2>
<ul>
  <li><strong>Interactive global map</strong> with marker clustering powered by Leaflet and OpenStreetMap tiles.</li>
  <li><strong>Search and combined filters</strong> across names, cities, countries, continents, regions, and domains.</li>
  <li><strong>Heatmap and map layers</strong> to visualize relative institution density and switch between standard, satellite, and hybrid views.</li>
  <li><strong>University directory and profiles</strong> organized by continent and country with official website links and dataset statistics.</li>
</ul>
<h2>Built With Open Data</h2>
<p>Built with ${technologyList}. Data comes from the <a href="https://github.com/Hipo/university-domains-list">Hipo University Domains List</a>, enriched with coordinates and entity metadata from <a href="https://www.wikidata.org/">Wikidata</a> and optional campus locations from <a href="https://www.openstreetmap.org/">OpenStreetMap</a> via Overpass.</p>
<h2>Created by Jermin Odcheo</h2>
<h3 id="corrections">Contact and data corrections</h3><p>${corrections}</p>
<ul>
  <li><a href="${githubUrl}" rel="noopener noreferrer">GitHub – Jermin-Odcheo</a></li>
  <li><a href="${portfolioUrl}" rel="noopener noreferrer">Portfolio – jermin-odcheo.me</a></li>
</ul>`;
