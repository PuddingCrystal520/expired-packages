// Rebuilds site/data.json from public advisories (OSV.dev / GitHub Advisory Database) and npm.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { isAffected, firstAffected } from './affected.mjs';

const MIN_WEEKLY_DOWNLOADS = 100_000;
const MIN_DAYS_PUBLIC = 90;
const SEVERITIES = ['MODERATE', 'HIGH', 'CRITICAL'];
const DAY = 86_400_000;
const OSV_ZIP = 'https://osv-vulnerabilities.storage.googleapis.com/npm/all.zip';

const root = new URL('../', import.meta.url).pathname;
const readJson = (path, fallback) => (existsSync(root + path) ? JSON.parse(readFileSync(root + path, 'utf8')) : fallback);
const writeJson = (path, value) => writeFileSync(root + path, JSON.stringify(value, null, 1) + '\n');

async function fetchJson(url) {
  let last;
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await new Promise(r => setTimeout(r, 2000 * 2 ** (attempt - 1)));
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (res.status === 404 || res.status === 405) return null;
      if (res.ok) return await res.json();
      last = `HTTP ${res.status}`;
    } catch (error) {
      last = error.message;
    }
  }
  throw new Error(`${url}: ${last}`);
}

async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    while (queue.length) await work(queue.shift());
  }));
}

async function loadAdvisories() {
  const cache = root + '.cache/';
  rmSync(cache, { recursive: true, force: true });
  mkdirSync(cache + 'osv', { recursive: true });
  const res = await fetch(OSV_ZIP);
  if (!res.ok) throw new Error(`OSV download failed: HTTP ${res.status}`);
  writeFileSync(cache + 'all.zip', Buffer.from(await res.arrayBuffer()));
  // MAL-* entries are malicious packages, a different problem from unfixed vulnerabilities.
  execFileSync('unzip', ['-q', cache + 'all.zip', 'GHSA-*', '-d', cache + 'osv']);
  return readdirSync(cache + 'osv').map(f => JSON.parse(readFileSync(cache + 'osv/' + f, 'utf8')));
}

function byPackage(advisories) {
  const map = new Map();
  for (const a of advisories) {
    const meta = a.database_specific ?? {};
    if (a.withdrawn || !SEVERITIES.includes(meta.severity)) continue;
    if ((meta.cwe_ids ?? []).includes('CWE-506') || /malicious (package|code)|malware/i.test(a.summary ?? '')) continue;
    const pub = [a.published, meta.nvd_published_at].filter(Boolean).map(d => new Date(d)).sort((x, y) => x - y)[0];
    if (Date.now() - pub < MIN_DAYS_PUBLIC * DAY) continue;
    const names = new Set(a.affected.filter(x => x.package.ecosystem === 'npm').map(x => x.package.name));
    for (const name of names) {
      if (!map.has(name)) map.set(name, []);
      map.get(name).push({
        id: a.id, summary: a.summary, severity: SEVERITIES.indexOf(meta.severity),
        pub: pub.toISOString().slice(0, 10), affected: a.affected.filter(x => x.package.ecosystem === 'npm' && x.package.name === name),
      });
    }
  }
  return map;
}

const encode = name => name.replace('/', '%2f');

async function findUnfixed(packages) {
  const found = [];
  await pool(packages, 16, async ([name, advisories]) => {
    const doc = await fetchJson(`https://registry.npmjs.org/${encode(name)}`);
    const latest = doc?.['dist-tags']?.latest;
    const manifest = doc?.versions?.[latest];
    if (!manifest) return;
    const open = advisories.filter(a => isAffected(latest, a.affected));
    if (!open.length) return;
    const released = Object.keys(doc.versions).map(v => doc.time?.[v]).filter(Boolean).sort();
    found.push({ name, latest, deprecated: Boolean(manifest.deprecated), last: released.at(-1).slice(0, 10), open });
  });
  return found;
}

async function weeklyDownloads(names) {
  const base = 'https://api.npmjs.org/downloads/point/last-week/';
  const out = new Map();
  const plain = names.filter(n => !n.startsWith('@'));
  for (let i = 0; i < plain.length; i += 100) {
    const batch = plain.slice(i, i + 100);
    const data = await fetchJson(base + batch.join(','));
    for (const n of batch) out.set(n, (batch.length === 1 ? data : data?.[n])?.downloads ?? 0);
  }
  await pool(names.filter(n => n.startsWith('@')), 3, async n => {
    out.set(n, (await fetchJson(base + n))?.downloads ?? 0);
  });
  return out;
}

function status(p) {
  if (p.deprecated) return 'dep';
  const first = p.open.map(a => a.pub).sort()[0];
  const recent = Date.now() - new Date(p.last) < 730 * DAY;
  return p.last > first && recent ? 'live' : 'idle';
}

const notes = readJson('data/notes.json', {});
const excluded = readJson('data/excluded.json', {});
const previous = readJson('site/data.json', { packages: [] });

const unfixed = await findUnfixed(byPackage(await loadAdvisories()));
const downloads = await weeklyDownloads(unfixed.map(p => p.name));
const popular = unfixed.filter(p => downloads.get(p.name) > MIN_WEEKLY_DOWNLOADS && !(p.name in excluded));

const packages = popular.filter(p => p.name in notes).map(p => {
  p.open.sort((a, b) => a.pub.localeCompare(b.pub) || a.id.localeCompare(b.id));
  const note = notes[p.name];
  return {
    n: p.name, d: downloads.get(p.name), s: Math.max(...p.open.map(a => a.severity)), st: status(p), last: p.last,
    q: note.problem, alt: note.use, how: note.tip, min: firstAffected(p.open.map(a => a.affected)),
    v: p.open.map(a => [a.id, a.pub, a.severity]),
  };
}).sort((a, b) => b.d - a.d);

// A sudden collapse means an upstream problem, not 20 fixes in one day. Keep yesterday's list.
if (packages.length < previous.packages.length / 2) {
  throw new Error(`Only ${packages.length} packages found, was ${previous.packages.length}. Nothing written.`);
}

// New entries wait here until a person has checked them and written a note.
const pending = popular.filter(p => !(p.name in notes)).map(p => ({
  name: p.name, downloads: downloads.get(p.name), latest: p.latest,
  advisories: p.open.map(a => `https://github.com/advisories/${a.id}`), summary: p.open[0].summary,
})).sort((a, b) => a.name.localeCompare(b.name));

// Packages that left the list because their latest version is no longer affected.
const stillOpen = new Set(unfixed.map(p => p.name));
const today = new Date().toISOString().slice(0, 10);
const fixed = readJson('data/fixed.json', []);
for (const p of previous.packages) {
  if (!stillOpen.has(p.n) && !(p.n in excluded)) fixed.push({ name: p.n, date: today });
}

writeJson('site/data.json', { updated: new Date().toISOString(), packages });
writeJson('data/pending.json', pending);
writeJson('data/fixed.json', fixed);
console.log(`Listed ${packages.length}, waiting for review ${pending.length}, fixed so far ${fixed.length}.`);
