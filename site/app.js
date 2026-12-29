import { GISCUS } from './config.js';
import { TEXT } from './i18n.js';
import { readPackages } from './parse.js';
import { drawReceipt } from './receipt.js';

const SITE = 'puddingcrystal520.github.io/expired-packages';
const UPDATE_UTC = [22, 17]; // Same time as the schedule in .github/workflows/update.yml
const SAMPLE = JSON.stringify({
  name: 'my-shop',
  dependencies: { express: '^5.0.0', lodash: '^4.18.0', request: '^2.88.2', showdown: '^2.1.0', xlsx: '^0.18.5' },
  devDependencies: { 'extract-zip': '^2.0.1' },
}, null, 2);

const { updated, packages: DATA } = await (await fetch('data.json')).json();
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
for (const p of DATA) p.t = Math.floor((Date.now() - Date.parse(p.v[0][1] + 'T00:00:00Z')) / 864e5);
const minimum = new Map(DATA.map(p => [p.n, p.min]));
const longest = Math.max(...DATA.map(p => p.t));

const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const asked = new URLSearchParams(location.search).get('lang') ?? store.get('lang') ?? navigator.language;
let lang = asked.startsWith('zh') ? 'zh' : 'en';
let t = TEXT[lang];
let state = { text: SAMPLE, file: '' };
let hits = [], checked = 0;
const TOPIC = 'Replacement for '; // Discussion title, followed by the package name
const votes = new Map(); // package name -> [👍, 👎, comments]

const compact = n => new Intl.NumberFormat(t.locale, { notation: 'compact', maximumSignificantDigits: 3 }).format(n) + (lang === 'zh' ? ' ' : '');
const options = p => p.alt.map(esc).join(t.or);

// GitHub can start a scheduled run hours late, so the page shows the day and not the time.
function nextUpdate(now = new Date()) {
  const next = new Date(updated);
  next.setUTCHours(...UPDATE_UTC, 0, 0);
  if (next <= new Date(updated)) next.setUTCDate(next.getUTCDate() + 1);
  return next < now ? now : next;
}
// Shown in the visitor's own time zone.
const day = d => new Date(d).toLocaleDateString(t.locale, { year: 'numeric', month: 'long', day: 'numeric' });
const shortDay = d => d.toLocaleDateString(t.locale, { month: 'long', day: 'numeric' });

function renderPage() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  for (const el of document.querySelectorAll('[data-t]')) {
    const value = t[el.dataset.t];
    if (Array.isArray(value)) el.innerHTML = value.map(v => `<span style="display:inline-block">${esc(v)}</span>`).join(' ');
    else el.textContent = value;
  }
  $('lang').textContent = t.switchTo;
  $('lang').lang = lang === 'zh' ? 'en' : 'zh-Hant';
  $('find').placeholder = t.find;
  for (const id of ['find', 'sort', 'kind']) $(id).setAttribute('aria-label', t[id]);
  $('listTitle').textContent = t.listTitle(DATA.length);
  $('when').textContent = t.when(day(updated), shortDay(nextUpdate()));
  $('about').innerHTML = t.about(day(updated)).map(s => `<li>${esc(s)}</li>`).join('');
  $('cardImg').alt = t.cardAlt;
  renderSlip();
}

function message(title, body) {
  $('slip').innerHTML = `<h2>${title}</h2><p class="c" style="margin:10px 0 0">${body}</p>`;
  hits = [];
  renderList();
}

function renderSlip() {
  if (!state.text.trim()) return message(t.emptyTitle, t.empty);
  let found;
  try { found = readPackages(state.text, minimum); } catch { return message(t.badTitle, t.bad); }
  hits = DATA.filter(p => found.has(p.n)).sort((a, b) => b.t - a.t);
  checked = found.size;
  const rows = hits.map(p => `<li><b>${esc(p.n)}</b><span>${t.days(p.t)}</span><small>${p.alt.length ? t.swap + options(p) : esc(p.how[lang])}${found.get(p.n) === 'indirect' ? t.indirect : ''}</small></li>`);
  $('slip').innerHTML = `<h2>${t.receipt}</h2><p class="c">${state.file ? esc(state.file) + '<br>' : ''}${t.checked(checked)}</p>
    <ul tabindex="0" aria-label="${t.receipt}">${rows.join('') || `<li>${t.none}<small>${t.noneNote}</small></li>`}</ul>${hits.some(p => found.get(p.n) === 'indirect') ? `<p class="small">${t.indirectTip}</p>` : ''}
    <div class="sum"><span>${t.total}</span><strong>${hits.length}</strong></div>
    <div style="text-align:center"><span class="stamp${hits.length ? '' : ' ok'}">${hits.length ? t.stampBad : t.stampOk}</span></div>
    <div class="share"><button id="makeImg" type="button">${t.makeImg}</button><button class="alt" id="copy" type="button">${t.copy}</button></div>`;
  $('makeImg').onclick = openCard;
  $('copy').onclick = copyText;
  renderList();
}

function renderList() {
  const q = $('find').value.trim().toLowerCase(), kind = $('kind').value, mine = new Set(hits.map(p => p.n));
  const by = { t: (a, b) => b.t - a.t, c: (a, b) => b.v.length - a.v.length || b.d - a.d, d: (a, b) => b.d - a.d }[$('sort').value];
  const sep = lang === 'zh' ? '，' : ', ';
  $('list').innerHTML = DATA.filter(p => p.n.toLowerCase().includes(q) && (!kind || p.st === kind)).sort(by).map(p => `<li class="it${mine.has(p.n) ? ' hit' : ''}">
    <div><h3>${esc(p.n)}</h3><p>${esc(p.q[lang])}</p><p class="m">${[t.downloads(compact(p.d)), t[p.st], t.last(p.last)].join(sep)}</p>${mine.has(p.n) ? `<p class="m"><b>${t.yours}</b></p>` : ''}</div>
    <div><div class="days">${p.t.toLocaleString()} <small>${t.unfixed}</small></div><div class="bar"><i style="width:${p.t / longest * 100}%"></i></div>
    <p class="m"><span class="tag">${t.severity[p.s]}</span>${sep}${t.vulns(p.v.length)}${sep}<a href="https://github.com/advisories/${esc(p.v[0][0])}" target="_blank" rel="noopener">${t.oldest}</a></p></div>
    <div class="swap"><p class="m">${t.advice}</p>${p.alt.length ? `<p>${t.swap}${p.alt.map(a => `<a href="https://www.npmjs.com/package/${esc(a)}" target="_blank" rel="noopener"><code>${esc(a)}</code></a>`).join(t.or)}</p>` : ''}${p.how[lang] ? `<p>${esc(p.how[lang])}</p>` : ''}<button class="link" type="button" data-opinion="${esc(p.n)}" aria-expanded="false">${opinionLabel(p.n)}</button></div></li>`).join('')
    || `<li class="it"><p>${t.noMatch}</p></li>`;
}

// Totals from GitHub's public API. If it can't be reached, the buttons just show no numbers.
async function loadVotes() {
  if (!GISCUS.categoryId) return;
  try {
    for (let page = 1, rows; page === 1 || rows.length === 100; page++) {
      const answer = await fetch(`https://api.github.com/repos/${GISCUS.repo}/discussions?per_page=100&page=${page}`);
      if (!answer.ok) return;
      rows = await answer.json();
      for (const d of rows) if (d.user?.login === 'giscus[bot]' && d.title.startsWith(TOPIC)) votes.set(d.title.slice(TOPIC.length), [d.reactions['+1'], d.reactions['-1'], d.comments]);
    }
  } catch { return; } finally {
    for (const b of document.querySelectorAll('[data-opinion][aria-expanded="false"]')) b.textContent = opinionLabel(b.dataset.opinion);
  }
}

function opinionLabel(name) {
  const icons = ['👍', '👎', '💬'];
  const totals = (votes.get(name) ?? []).map((n, i) => n ? `${icons[i]} ${n}` : '').filter(Boolean).join(' ');
  return totals ? `${t.opinion} ${totals}` : t.opinion;
}

// One discussion per package, loaded only when a reader opens it.
function toggleOpinion(button) {
  const open = button.getAttribute('aria-expanded') === 'true';
  document.querySelector('.opinion')?.remove();
  for (const b of document.querySelectorAll('[data-opinion]')) { b.setAttribute('aria-expanded', 'false'); b.textContent = opinionLabel(b.dataset.opinion); }
  if (open) return;
  button.setAttribute('aria-expanded', 'true');
  button.textContent = t.opinionClose;
  const panel = Object.assign(document.createElement('div'), { className: 'opinion' });
  panel.append(Object.assign(document.createElement('p'), { className: 'm', textContent: GISCUS.categoryId ? t.opinionHow : t.opinionSoon }));
  button.closest('.it').append(panel);
  if (!GISCUS.categoryId) return;
  const script = Object.assign(document.createElement('script'), { src: 'https://giscus.app/client.js', async: true, crossOrigin: 'anonymous' });
  Object.assign(script.dataset, {
    repo: GISCUS.repo, repoId: GISCUS.repoId, category: GISCUS.category, categoryId: GISCUS.categoryId,
    mapping: 'specific', term: TOPIC + button.dataset.opinion, strict: '1',
    reactionsEnabled: '1', emitMetadata: '0', inputPosition: 'top', theme: 'preferred_color_scheme', lang: lang === 'zh' ? 'zh-TW' : 'en',
  });
  panel.append(script);
}

async function copyText(event) {
  const button = event.currentTarget;
  const text = `${hits.length ? t.share(hits.length, hits[0].n, hits[0].t) : t.shareOk(checked)}\nhttps://${SITE}`;
  try { await navigator.clipboard.writeText(text); button.textContent = t.copied; }
  catch { $('slip').insertAdjacentHTML('beforeend', `<p class="small" style="user-select:all">${esc(text)}</p>`); }
}

let picture, pictureUrl;
async function openCard() {
  picture = await drawReceipt({ t, hits, checked, link: SITE });
  URL.revokeObjectURL(pictureUrl);
  pictureUrl = URL.createObjectURL(picture);
  $('cardImg').src = $('save').href = pictureUrl;
  $('copyImg').textContent = t.copyImg;
  $('card').showModal();
}

function check(text, file = '') { state = { text, file }; renderSlip(); }

async function load(file) {
  if (!file) return;
  const text = await file.text();
  $('src').value = text.length < 2e5 ? text : '';
  check(text, file.name);
}

$('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; t = TEXT[lang]; store.set('lang', lang); renderPage(); };
$('src').addEventListener('input', e => check(e.target.value));
$('clear').onclick = () => { $('src').value = ''; $('src').dispatchEvent(new Event('input', { bubbles: true })); $('src').focus(); };
$('file').onchange = e => { load(e.target.files[0]); e.target.value = ''; };
$('src').addEventListener('dragover', e => { e.preventDefault(); e.target.classList.add('over'); });
$('src').addEventListener('dragleave', e => e.target.classList.remove('over'));
$('src').addEventListener('drop', e => {
  e.target.classList.remove('over');
  if (e.dataTransfer.files[0]) { e.preventDefault(); load(e.dataTransfer.files[0]); }
});
for (const id of ['find', 'sort', 'kind']) $(id).addEventListener('input', renderList);
$('list').addEventListener('click', e => { const b = e.target.closest('[data-opinion]'); if (b) toggleOpinion(b); });
$('close').onclick = () => $('card').close();
$('copyImg').onclick = async e => {
  const button = e.currentTarget;
  try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture })]); button.textContent = t.copied; }
  catch { button.textContent = t.copyFail; }
};

for (const o of [...$('kind').options]) if (o.value && !DATA.some(p => p.st === o.value)) o.remove();
$('src').value = SAMPLE;
renderPage();
loadVotes();
