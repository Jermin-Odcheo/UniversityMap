// Optional browser smoke test. Run node tests/directory-check.mjs after npm run build.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { productionServer } from '../scripts/serve.js';
import { technologyList } from '../src/utils/aboutContent.js';

const server = productionServer();
const profile = await mkdtemp(join(tmpdir(), 'unimap-directory-'));
const executable = process.env.BROWSER_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
let browser, socket;

async function waitFor(check, label) {
  for (let i = 0; i < 100; i++) {
    const value = await check();
    if (value) return value;
    await delay(150);
  }
  throw new Error('Timed out waiting for ' + label);
}

try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  browser = spawn(executable, [
    '--headless', '--no-first-run', '--disable-sync', '--disable-background-networking',
    '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
  ], { windowsHide: true, stdio: 'ignore' });
  await once(browser, 'spawn');
  const tab = await waitFor(async () => {
    const info = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '');
    const port = Number(info.split('\n')[0]);
    if (!port) return;
    const response = await fetch('http://127.0.0.1:' + port + '/json/list',
      { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response?.ok) return (await response.json()).find(t => t.type === 'page');
  }, 'a browser tab');
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await once(socket, 'open');
  let id = 0;
  const errors = [];
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
  };
  function send(method, params = {}) {
    const requestId = ++id;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('No reply for ' + method)), 10000);
      function receive({ data }) {
        const message = JSON.parse(data);
        if (message.id !== requestId) return;
        socket.removeEventListener('message', receive);
        clearTimeout(timeout);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
      socket.addEventListener('message', receive);
      socket.send(JSON.stringify({ id: requestId, method, params }));
    });
  }
  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (reply.exceptionDetails) throw new Error(reply.exceptionDetails.exception?.description || expression);
    return reply.result.value;
  }
  async function visit(path, selector) {
    const url = new URL(path, origin);
    assert.equal(url.origin, origin);
    await send('Page.navigate', { url: url.href });
    await waitFor(() => evaluate('location.href === ' + JSON.stringify(url.href) +
      ' && !document.getElementById("page-loader")' +
      ' && getComputedStyle(document.getElementById("app")).visibility === "visible"' +
      ' && !!document.querySelector(' + JSON.stringify(selector) + ')'), path);
  }
  await send('Runtime.enable');
  await send('Network.enable');
  // Hold the static shell on screen before Vue can mount.
  await send('Network.setBlockedURLs', { urls: ['https://*', '*.js'] });
  await send('Page.navigate', { url: origin + '/universities' });
  await waitFor(() => evaluate(`document.getElementById('seo-content') &&
    getComputedStyle(document.getElementById('page-loader')).position === 'fixed' &&
    getComputedStyle(document.getElementById('seo-content')).visibility === 'hidden' &&
    getComputedStyle(document.getElementById('app')).visibility === 'hidden'`), 'loading screen');
  await waitFor(() => evaluate(`!document.getElementById('page-loader') &&
    getComputedStyle(document.querySelector('#seo-content h1')).visibility === 'visible'`), 'fallback without JS bundle');
  await send('Network.setBlockedURLs', { urls: ['https://*'] });
  await send('Emulation.setDeviceMetricsOverride', {width: 360, height: 800, deviceScaleFactor: 2, mobile: true});
  for (const [path, selector] of [
    ['/about#corrections', '#app #corrections'],
    ['/statistics', '#app .geo-stats'],
    ['/universities', '.directory-tools input'],
    ['/universities/united-kingdom/university-of-oxford', '#app .profile']
  ]) {
    await visit(path, selector);
    assert.equal(await evaluate('document.querySelectorAll("h1").length'), 1, path);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile overflow at ' + path);
    assert.ok(await evaluate(`!performance.getEntriesByType('resource').some(r => r.name.includes('unimap-catalog'))`), path);
  }
  await evaluate("document.querySelector('#campuses').scrollIntoView()");
  await waitFor(() => evaluate("!!document.querySelector('#campuses .leaflet-container')"), 'lazy campus map');
  console.log('Mobile layout and deferred catalog checks passed');
  for (const path of ['/', '/universities/netherlands']) {
    await visit(path, '.leaflet-container');
    assert.equal(await evaluate('document.querySelectorAll("h1").length'), 1, path);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile overflow at ' + path);
  }
  await send('Emulation.clearDeviceMetricsOverride');
  await visit('/about#app', '#app .hero');
  assert.ok(await evaluate(`document.querySelector('#app').innerText.includes(${JSON.stringify(technologyList)})`));
  await visit('/statistics', '#app .geo-stats');
  const totals = await evaluate(`Array.from(document.querySelectorAll('#app .geo-count strong'),
    el => Number(el.textContent.replaceAll(',', '')))`);
  assert.ok(totals[0] > 0 && totals[1] > 0);
  assert.equal(totals[0], totals[1] + totals[2]);
  assert.equal(await evaluate(`document.querySelectorAll('#app .geo-grid .geo-row').length`), 6);
  await evaluate(`document.querySelectorAll('#app .geo-group summary')[1].click()`);
  await waitFor(() => evaluate(`document.querySelectorAll('#app .geo-group')[1]
    .querySelector('.geo-track i').offsetWidth > 0`),
    'expanded statistics charts');
  console.log('Statistics (listed, mapped, unmapped)', totals);
  await visit('/universities', '.directory-tools input');
  await evaluate(`document.querySelector('button[aria-controls=directory-filters]').click()`);
  await waitFor(() => evaluate(`!!document.querySelector('select[aria-label=Country]')`), 'country filter');
  await evaluate(`{
    const country = document.querySelector('select[aria-label=Country]');
    country.value = 'Australia';
    country.dispatchEvent(new Event('change'));
    const search = document.querySelector('.directory-tools input');
    search.value = 'Perth';
    search.dispatchEvent(new Event('input'));
  }`);
  const map = await waitFor(async () => {
    const href = await evaluate(`document.querySelector('.directory-map')?.href`);
    if (!href) return;
    const url = new URL(href);
    if (url.searchParams.get('country') === 'Australia' && url.searchParams.get('q') === 'Perth') return href;
  }, 'Australia and Perth in the map link');
  console.log(await evaluate(`document.querySelector('.directory-results').innerText.slice(0, 300)`));
  for (const path of [map, '/universities/europe#app', '/universities/netherlands#app']) {
    await visit(path, '.leaflet-container');
    await waitFor(() => evaluate(`!!document.querySelector('.leaflet-tile')`), 'map tiles on ' + path);
    if (path === '/universities/netherlands#app') {
      await waitFor(() => evaluate(`document.querySelector('[aria-live=polite]')?.textContent.trim().match(/^[1-9]/) &&
        !!document.querySelector('.leaflet-marker-pane .uni-custom-marker, .leaflet-marker-pane .marker-cluster-uni')`),
        'nonempty Netherlands results and visible map markers');
      assert.match(await evaluate(`document.querySelector('[aria-live=polite]').parentElement.innerText`), /Country \/ Netherlands/);
    }
    await delay(900);
    console.log(path, await evaluate(`document.querySelector('[aria-live=polite]')?.parentElement.innerText.slice(0, 200)`),
      await evaluate(`new URL(document.querySelector('.leaflet-tile').src).hostname`));
  }
  assert.deepEqual(errors, []);
} finally {
  if (browser?.pid && browser.exitCode === null && browser.signalCode === null) {
    const closed = once(browser, 'exit');
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ id: 0, method: 'Browser.close' }));
    }
    const fallback = setTimeout(() => browser.kill(), 5000);
    await closed;
    clearTimeout(fallback);
  }
  socket?.close();
  server.close();
  server.closeAllConnections();
  await rm(profile, { recursive: true, force: true, maxRetries: 10 });
}
