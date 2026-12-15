import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { detailedProfiles, key, loader, read, records } from './profile-data.js';
import { isValidLatLng } from '../../src/utils/coordinateValidator.js';

const scripts = dirname(fileURLToPath(import.meta.url));
const root = resolve(scripts, '../..');
const stage = join(root, '.data-refresh');
const args = new Set(process.argv.slice(2));
for (const arg of args) {
  if (!['--offline', '--dry-run', '--osm'].includes(arg)) throw Error('Unknown option: ' + arg);
}
const offline = args.has('--offline');
if (offline && args.has('--osm')) throw Error('--osm requires network access');

function run(name, ...options) {
  console.log('Running', name, ...options);
  const command = name.endsWith('.py') ? process.env.PYTHON || 'python' : process.execPath;
  const result = spawnSync(command, [join(scripts, name), ...options], {
    cwd: stage,
    stdio: 'inherit',
    env: { ...process.env, UNIMAP_OFFLINE: offline ? '1' : '0' }
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(name + ' failed. Current data retained.');
}

function validate() {
  const rows = records();
  const load = loader();
  const byPath = new Map(rows.map((r) => [r.path, r]));
  for (const [path, profile] of Object.entries(detailedProfiles())) {
    const row = byPath.get(path);
    if (!row || profile.key !== key(row) || !profile.fields.wikidata?.value)
      throw Error('Review detailed profile identity: ' + path);
  }
  const previous = (file) => read(join(root, 'src/data', file + '.json'));
  const enriched = read('src/data/universities_enriched.json');
  const source = read('src/data/universities.json');
  if (
    !source.length ||
    source.length !== enriched.length ||
    source.some((r, i) => key(r) !== key(enriched[i]))
  )
    throw Error('Source and enriched university records differ');
  const current = new Map(enriched.map((r) => [key(r), r]));
  for (const old of previous('universities_enriched')) {
    const row = current.get(key(old));
    const lostCoordinates =
      isValidLatLng(old.location?.latitude, old.location?.longitude) &&
      !isValidLatLng(row?.location?.latitude, row?.location?.longitude);
    if (!row || lostCoordinates || (old.location?.verified && !row.location?.verified))
      throw Error('Review removed or changed university: ' + old.name);
  }
  for (const file of ['australia', 'ipeds']) {
    const next = read('src/data/' + file + '.json').institutions;
    for (const id of Object.keys(previous(file).institutions)) {
      if (!Object.hasOwn(next, id)) throw Error('Review removed ' + file + ' institution: ' + id);
    }
  }
  for (const row of rows) load(row);
  console.log('Validated', rows.length, 'university profiles');
}

// Keep originals until every staged replacement has succeeded.
function publish() {
  const backups = join(stage, 'originals');
  const changes = [];
  try {
    for (const directory of ['src/data', 'scripts/cache']) {
      for (const name of readdirSync(directory, { recursive: true })) {
        if (!/\.(json|xlsx|zip)$/.test(name)) continue;
        const file = join(directory, name);
        const dest = join(root, file);
        const backup = join(backups, file);
        const exists = existsSync(dest);
        // National archive timestamps control expiry and source attribution.
        const renewed =
          exists && !name.endsWith('.json') && statSync(file).mtimeMs > statSync(dest).mtimeMs + 1;
        if (exists && !renewed && readFileSync(dest).equals(readFileSync(file))) continue;
        mkdirSync(dirname(dest), { recursive: true });
        if (exists) {
          mkdirSync(dirname(backup), { recursive: true });
          renameSync(dest, backup);
        }
        changes.push({ dest, backup, exists });
        renameSync(file, dest);
      }
    }
  } catch (error) {
    for (const { dest, backup, exists } of changes.reverse()) {
      if (exists) renameSync(backup, dest);
      else rmSync(dest, { force: true });
    }
    throw error;
  }
}

// An exclusive directory also prevents two full refreshes running at once.
mkdirSync(stage);
let keepBackup = false;
try {
  for (const dir of ['src/data', 'scripts/cache']) {
    cpSync(join(root, dir), join(stage, dir), {
      recursive: true,
      preserveTimestamps: true,
      filter: (path) => !path.endsWith('.tmp')
    });
  }
  process.chdir(stage);
  if (!offline) {
    run('fetch-hipo.js');
    run('enrich-universities.js');
    run('profile-types.js');
    run('enrich-profiles.js', '--existing', ...(args.has('--osm') ? ['--osm'] : []));
    run('profile-bulk.js');
  }
  run('import-australia.py');
  run('import-ipeds.py');
  run('update-seo-slugs.js');
  validate();
  if (!args.has('--dry-run')) {
    keepBackup = true;
    publish();
    keepBackup = false;
    console.log('Data refreshed. Run npm run build to regenerate the site.');
  } else console.log('Dry run complete. No files published.');
} finally {
  process.chdir(root);
  if (keepBackup) console.error('Inspect backups under', relative(root, stage));
  else rmSync(stage, { recursive: true, force: true });
}
