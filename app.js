// ---------- Sprache (Deutsch / Englisch) ----------
// Die App ist auf Deutsch geschrieben. Für Englisch übersetzt ein Wörterbuch (i18n-en.js, wird nur dann geladen)
// alle sichtbaren Texte: ganze Texte direkt, Texte mit Zahlen/Namen über Muster wie „{0} von {1} gepackt“.
// Eigene Inhalte (Notizen, Tagebuch, Eingabefelder) werden nie verändert.
const LANG = (() => { try { return localStorage.getItem('reiseplaner.lang') === 'en' ? 'en' : 'de'; } catch { return 'de'; } })();
const LOC = LANG === 'en' ? 'en-GB' : 'de-DE';
document.documentElement.lang = LANG;
const I18N = (() => {
  const D = window.I18N_EN;
  if (LANG !== 'en' || !D) return null;
  const exact = new Map(Object.entries(D.exact || {}));
  const norm = s => s.replace(/\s+/g, ' ').trim();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const byWord = new Map(), loose = [];
  for (const [de, en] of D.pats || []) {
    const parts = de.split(/(\{\d+\})/), order = [];
    const re = new RegExp('^' + parts.map(p => { const m = /^\{(\d+)\}$/.exec(p); if (m) { order.push(+m[1]); return '([\\s\\S]*?)'; } return esc(p); }).join('') + '$');
    const statics = parts.filter(p => !/^\{\d+\}$/.test(p)).join(' ');
    const word = (statics.match(/[A-Za-zÄÖÜäöüß]{3,}/g) || []).sort((a, b) => b.length - a.length)[0];
    const P = { re, en, order, len: statics.length };
    if (word) { const k = word.toLowerCase(); if (!byWord.has(k)) byWord.set(k, []); byWord.get(k).push(P); } else loose.push(P);
  }
  for (const l of byWord.values()) l.sort((a, b) => b.len - a.len);
  const cache = new Map(), made = new Set();
  function tr(s, depth = 0){
    const key = norm(s);
    if (!key || depth > 3 || made.has(key)) return s;
    if (cache.has(key)) { const v = cache.get(key); return v == null ? s : s.replace(key.length === s.length ? s : s.trim(), v); }
    let out = exact.get(key);
    if (out == null && /[A-Za-zÄÖÜäöüß]/.test(key)) {
      const words = new Set((key.match(/[A-Za-zÄÖÜäöüß]{3,}/g) || []).map(w => w.toLowerCase()));
      const cands = [...[...words].flatMap(w => byWord.get(w) || []), ...loose];
      // Ein Muster gilt nur, wenn in den Lücken kein unübersetzter deutscher Satzrest übrig bleibt
      const GW = /\b(der|die|das|und|oder|mit|für|nicht|noch|eine?n?|ist|im|zum|zur|auf|zwischen|den|dem|des|zu|von|dann|wenn|sie|du|dich|deine?n?)\b/i;
      for (const P of cands) {
        const m = P.re.exec(key); if (!m) continue;
        const gs = m.slice(1).map(g => [g, tr(g, depth + 1)]);
        if (gs.some(([g, t]) => t === g && g.length > 18 && GW.test(g))) continue;
        out = P.en.replace(/\{(\d+)\}/g, (_, i) => gs[P.order.indexOf(+i)]?.[1] ?? '');
        break;
      }
    }
    cache.set(key, out ?? null);
    if (out == null) return s;
    made.add(norm(out));
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0];
    return lead + out + trail;
  }
  const SKIP = 'script,style,textarea,[contenteditable],[contenteditable] *,.notr,.notr *,.help-body,.help-body *';
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  const doText = n => { const p = n.parentElement; if (!p || p.closest(SKIP)) return; const v = n.nodeValue, t = tr(v); if (t !== v) n.nodeValue = t; };
  const doEl = el => {
    if (el.closest?.(SKIP)) return;
    for (const a of ATTRS) { const v = el.getAttribute?.(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } }
    if (el.tagName === 'OPTION' || el.tagName === 'OPTGROUP') { const l = el.getAttribute('label'); if (l) el.setAttribute('label', tr(l)); }
  };
  const walk = root => {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? doText(n) : doEl(n);
  };
  walk(document.body);
  document.title = tr(document.title);
  new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else m.addedNodes.forEach(walk);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  new MutationObserver(() => { const t = tr(document.title); if (t !== document.title) document.title = t; }).observe(document.querySelector('title'), { childList: true });
  // Rückfragen und Eingabefenster
  const _c = window.confirm.bind(window), _p = window.prompt.bind(window), _a = window.alert.bind(window);
  window.confirm = m => _c(tr(String(m ?? '')));
  window.prompt = (m, d) => _p(tr(String(m ?? '')), d == null ? d : tr(String(d)));
  window.alert = m => _a(tr(String(m ?? '')));
  // ganze HTML-Seiten (Druck, Fotobuch) übersetzen
  const html = s => { const tpl = document.createElement('template'); tpl.innerHTML = s; const w = document.createTreeWalker(tpl.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeType === 3) { if (!n.parentElement?.closest('script,style')) n.nodeValue = tr(n.nodeValue); } else for (const a of ATTRS) { const v = n.getAttribute(a); if (v) n.setAttribute(a, tr(v)); } }
    return tpl.innerHTML; };
  return { tr, html };
})();
const T = s => I18N ? I18N.tr(s) : s;                        // für Texte außerhalb der Seite (Dateinamen, Kalender …)
const trPage = s => { if (!I18N) return s; const m = /^([\s\S]*?<body[^>]*>)([\s\S]*)(<\/body>[\s\S]*)$/i.exec(s); return m ? m[1].replace(/lang="de"/, 'lang="en"').replace(/<title>([^<]*)<\/title>/, (_, t) => `<title>${I18N.tr(t)}</title>`) + I18N.html(m[2]) + m[3] : I18N.html(s); };
document.documentElement.classList.remove('i18n-wait');

const NOM = 'https://nominatim.openstreetmap.org';
const KEY = 'reiseplaner.v1';
// Tagesfarben, abgestimmt auf den dunklen Hintergrund (Tag 1 = Gold)
const COLORS = ['#d4b06a','#7fb2ff','#f08a6c','#b69cff','#ff7aa2','#6fd3a0','#f2b35e','#5fd0e0','#e88bf0','#a8d46f'];
const IDEA_COLOR = '#6b7489';
// Eigene, gezeichnete Symbole (Sammeln): werden wie Tabler-Symbole über ti() eingesetzt und nehmen die Schriftfarbe an
const SVG_ICONS = {
  'x-goshuin': '<rect x="5.2" y="2.4" width="13.6" height="19.2" rx="2.4" stroke-width="1.7"/><text x="12" y="10.4" font-size="6.6" font-family="Yu Mincho,YuMincho,Hiragino Mincho ProN,Noto Serif JP,Noto Serif CJK JP,MS Mincho,serif" font-weight="700" fill="currentColor" stroke="none" text-anchor="middle">御</text><text x="12" y="17.4" font-size="5.6" font-family="Yu Mincho,YuMincho,Hiragino Mincho ProN,Noto Serif JP,Noto Serif CJK JP,MS Mincho,serif" font-weight="700" fill="currentColor" stroke="none" text-anchor="middle">朱印</text>',
  'x-pokefuta': '<circle cx="12" cy="12" r="10.4" stroke-width="1.7"/><circle cx="12" cy="12" r="7.6" stroke-width="1"/><path d="M19.90 12.00L21.75 13.72L19.42 14.70L20.57 16.95L18.05 17.08L18.36 19.58L15.95 18.84L15.39 21.30L13.37 19.78L12.00 21.90L10.63 19.78L8.61 21.30L8.05 18.84L5.64 19.58L5.95 17.08L3.43 16.95L4.58 14.70L2.25 13.72L4.10 12.00L2.25 10.28L4.58 9.30L3.43 7.05L5.95 6.92L5.64 4.42L8.05 5.16L8.61 2.70L10.63 4.22L12.00 2.10L13.37 4.22L15.39 2.70L15.95 5.16L18.36 4.42L18.05 6.92L20.57 7.05L19.42 9.30L21.75 10.28Z" stroke-width=".9"/><g transform="translate(12 12) scale(0.97) translate(-12 -12)"><path d="M6.58 10.6A5.6 5.6 0 0 1 17.42 10.6H14.88A3.2 3.2 0 0 0 9.12 10.6z" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="5.6"/><path d="M6.4 12h3.9M13.7 12h3.9"/><circle cx="12" cy="12" r="1.7"/></g>',
  'x-ekistamp': '<rect x="2.4" y="2.4" width="19.2" height="19.2" rx="4.2" stroke-width="1.8"/><rect x="4.4" y="4.4" width="15.2" height="15.2" rx="2.6" stroke-width=".8"/><g transform="translate(12 12) scale(0.9) translate(-12 -12)"><rect x="8" y="6.3" width="8" height="9.2" rx="2.2"/><rect x="9.5" y="7.9" width="5" height="3.1" rx=".7"/><circle cx="10.1" cy="13.4" r=".55" fill="currentColor"/><circle cx="13.9" cy="13.4" r=".55" fill="currentColor"/><path d="M9.6 15.5 8.5 17.7M14.4 15.5l1.1 2.2M8.9 16.9h6.2"/></g>',
  'x-castlestamp': '<rect x="2.4" y="2.4" width="19.2" height="19.2" rx="4.2" stroke-width="1.8"/><rect x="4.4" y="4.4" width="15.2" height="15.2" rx="2.6" stroke-width=".8"/><g transform="translate(12 12) scale(0.9) translate(-12 -12)"><path d="M9 9.3Q12 6.1 15 9.3"/><path d="M12 7.5v-1"/><rect x="10.1" y="9.3" width="3.8" height="2.2"/><path d="M7.4 12.6Q12 9.7 16.6 12.6"/><rect x="9" y="12.6" width="6" height="2.2"/><path d="M8.1 14.8h7.8l1.3 2.9H6.8z"/></g>',
  'x-manholecard': '<rect x="4.6" y="2.4" width="14.8" height="19.2" rx="2.2" stroke-width="1.7"/><circle cx="12" cy="10.4" r="5.5" stroke-width="1.3"/><path d="M15.85 10.40L16.78 11.68L15.33 12.32L15.50 13.90L13.93 13.73L13.28 15.18L12.00 14.25L10.72 15.18L10.08 13.73L8.50 13.90L8.67 12.32L7.22 11.68L8.15 10.40L7.22 9.12L8.67 8.47L8.50 6.90L10.07 7.07L10.72 5.62L12.00 6.55L13.28 5.62L13.93 7.07L15.50 6.90L15.33 8.47L16.78 9.12Z" stroke-width=".7"/><circle cx="12" cy="10.4" r="3.6" stroke-width=".8"/><path d="M10.9 8.4v4M13.1 8.4v4M10 9.3h4M10 11.5h4" stroke-width=".85"/><path d="M8.4 18.4h7.2" stroke-width="1.3"/>',
  'x-manhole': '<circle cx="12" cy="12" r="10.4" stroke-width="1.7"/><circle cx="12" cy="12" r="7.6" stroke-width="1"/><path d="M19.90 12.00L21.75 13.72L19.42 14.70L20.57 16.95L18.05 17.08L18.36 19.58L15.95 18.84L15.39 21.30L13.37 19.78L12.00 21.90L10.63 19.78L8.61 21.30L8.05 18.84L5.64 19.58L5.95 17.08L3.43 16.95L4.58 14.70L2.25 13.72L4.10 12.00L2.25 10.28L4.58 9.30L3.43 7.05L5.95 6.92L5.64 4.42L8.05 5.16L8.61 2.70L10.63 4.22L12.00 2.10L13.37 4.22L15.39 2.70L15.95 5.16L18.36 4.42L18.05 6.92L20.57 7.05L19.42 9.30L21.75 10.28Z" stroke-width=".9"/><path d="M9.6 6.6v10.8M14.4 6.6v10.8M6.6 9.6h10.8M6.6 14.4h10.8" stroke-width="1.1"/><circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none"/>',
};
const ti = (name, label = '') => SVG_ICONS[name]
  ? `<i class="ti ti-svg" aria-hidden="true"><svg viewBox="0 0 24 24" style="width:1em;height:1em;display:block" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${SVG_ICONS[name]}</svg></i>${label}`
  : `<i class="ti ti-${name}" aria-hidden="true"></i>${label}`;
const $ = s => document.querySelector(s);
// Versionsnummer der App – bei jeder Fassung mit sw.js (CACHE) und index.html (?v=) erhöhen.
// Wird gleich am Anfang angezeigt, damit man sie auch sieht, wenn später etwas nicht lädt.
const APP_VER = 71;
try {
  const vt = (localStorage.getItem('reiseplaner.lang') === 'en' ? `Version ${APP_VER}` : `Fassung ${APP_VER}`) + (location.protocol === 'file:' ? (localStorage.getItem('reiseplaner.lang') === 'en' ? ' · PC file' : ' · PC-Datei') : '');
  if ($('#appVer')) $('#appVer').textContent = 'Reiseplaner ' + vt;
  if ($('#hmVer')) $('#hmVer').textContent = vt;
} catch {}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- Reisen ----------
// Alle Reisen liegen als Liste im Browser-Speicher; "state" ist die gerade geöffnete Reise.
const TRIPS = 'reiseplaner.trips';
let trips = [];
try { trips = JSON.parse(localStorage.getItem(TRIPS)) || []; } catch {}
let state = null;

// Für den Google-Drive-Abgleich
const SYNC = 'reiseplaner.sync', TOMB = 'reiseplaner.deleted', IMGHAVE = 'reiseplaner.imgHave';
const readJson = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
let sync = readJson(SYNC, {});          // { url, key, last, err }
let tomb = readJson(TOMB, {});          // gelöschte Reisen: id → Zeitpunkt
let imgHave = readJson(IMGHAVE, {});    // welche Bild-Version hier im Browser liegt
function setImgHave(id, ver){ if (ver) imgHave[id] = ver; else delete imgHave[id]; localStorage.setItem(IMGHAVE, JSON.stringify(imgHave)); }

// changed =die Reise, die gerade geändert wurde (bekommt einen Zeitstempel für den Abgleich)
function save(changed = state){
  if (changed) { changed.updated = Date.now(); changed.by = deviceName(); }
  persist();
  localStorage.setItem('reiseplaner.lastChange', Date.now());
  scheduleSync();
}
const persist = () => localStorage.setItem(TRIPS, JSON.stringify(trips));
// Name dieses Geräts – erscheint bei den anderen Geräten als „geändert auf …“
const DEVICE_KEY = 'reiseplaner.device';
const deviceName = () => localStorage.getItem(DEVICE_KEY) || (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'Handy' : 'PC');

// Titelbilder sind zu groß für den normalen Speicher – sie liegen in IndexedDB
const idb = (() => {
  let dbp;
  const open = () => dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('reiseplaner', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('images');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('images', mode);
      const req = fn(t.objectStore('images'));
      t.oncomplete = () => res(req.result);
      t.onerror = () => rej(t.error);
    });
  };
  return { get: k => run('readonly', s => s.get(k)), set: (k, v) => run('readwrite', s => s.put(v, k)), del: k => run('readwrite', s => s.delete(k)),
    keys: () => run('readonly', s => s.getAllKeys()) };
})();
const imgCache = {};
async function tripImage(id){
  if (id in imgCache) return imgCache[id];
  let blob = null;
  try { blob = await idb.get(id); } catch {}
  return imgCache[id] = blob ? URL.createObjectURL(blob) : null;
}
async function setTripImage(id, blob){
  if (imgCache[id]) URL.revokeObjectURL(imgCache[id]);
  delete imgCache[id];
  if (blob) await idb.set(id, blob); else await idb.del(id);
}
// Großes Foto vom Desktop auf handliche Größe bringen (max. 1600 px, JPEG)
async function shrinkImage(file){
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
}

// ---------- Tage ----------
function days(){
  if (!state.start || !state.end) return [];
  const out = [], e = new Date(state.end + 'T12:00');
  for (let d = new Date(state.start + 'T12:00'), i = 1; d <= e && i <= 120; d.setDate(d.getDate() + 1), i++)
    out.push({ i, label: `Tag ${i}`, date: d.toLocaleDateString(LOC, { weekday: 'short', day: '2-digit', month: '2-digit' }) });
  return out;
}
// Tag eines Stopps, wie er aktuell gilt ('' = Merkliste). Zuordnungen bleiben gespeichert,
// auch wenn der Zeitraum kurzzeitig kürzer wird.
const effDay = (s, n) => (n && +s.day >= 1 && +s.day <= n) ? +s.day : '';
const dayColor = d => d ? COLORS[(d - 1) % COLORS.length] : IDEA_COLOR;

// Stopps in Reihenfolge der Route (Tag 1, Tag 2, …). Ohne Zeitraum: alle Stopps.
function routed(){
  const ds = days();
  if (!ds.length) return state.stops.slice();
  return ds.flatMap(d => state.stops.filter(s => effDay(s, ds.length) === d.i));
}

// Ältere Reisedaten nachrüsten: Stopps ohne Tag kommen auf Tag 1
function upgradeTrip(){
  if (state.v) return;
  if (days().length) state.stops.forEach(s => { if (!s.day) s.day = 1; });
  state.activeDay = days().length ? 1 : '';
  state.v = 2; save();
}

function activeDay(){
  const n = days().length;
  if (!n) return null;
  const a = state.activeDay;
  return a === '' || (a >= 1 && a <= n) ? a : 1;
}
const targetLabel = () => { const a = activeDay(); return a === null ? 'Route' : a === '' ? 'Merkliste' : `Tag ${a}`; };

// ---------- Länder ----------
const CODES = 'AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW'.split(' ');
const dn = new Intl.DisplayNames([LANG], { type: 'region' });
const countries = CODES.map(c => ({ c, n: dn.of(c) })).sort((a, b) => a.n.localeCompare(b.n, 'de'));
const sel = $('#country');
sel.innerHTML = countries.map(x => `<option value="${x.c}">${esc(x.n)}</option>`).join('');
$('#fCountry').innerHTML = sel.innerHTML;

// Die bisherige Einzelreise (vor dem Startbildschirm) wird zur ersten Kachel
if (!localStorage.getItem(TRIPS)) {
  try {
    const old = JSON.parse(localStorage.getItem(KEY));
    if (old && old.stops) { old.id = uid(); old.title = `${dn.of(old.country)}reise`; trips.push(old); }
  } catch {}
  save();
}

sel.onchange = () => { state.country = sel.value; save(); focusCountry(); };

// ---------- Karte ----------
const map = L.map('map').setView([48, 10], 5);
// Kartenansichten – alle kostenlos und ohne Schlüssel, in Originalfarben
const OSM_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende';
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const MAP_STYLES = {
  // Deutsche Beschriftung, wo vorhanden; fremde Schriften zusätzlich in lateinischen Buchstaben
  'Standard (deutsch)': L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', {
    maxZoom: 19, crossOrigin: true, attribution: OSM_ATTR + ', Kacheln: <a href="https://www.openstreetmap.de">openstreetmap.de</a>' }),
  'Standard (Landessprache)': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, crossOrigin: true, attribution: OSM_ATTR }),
  'Satellit': L.layerGroup([
    L.tileLayer(ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19, maxNativeZoom: 18, attribution: 'Luftbilder &copy; Esri, Maxar, Earthstar Geographics' }),
    L.tileLayer(ESRI + 'Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18 })
  ]),
  'Gelände': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17, subdomains: 'abc', crossOrigin: true,
    attribution: OSM_ATTR + ', <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)' })
};
const MAP_KEY = 'reiseplaner.mapStyle';
const startStyle = MAP_STYLES[localStorage.getItem(MAP_KEY)] ? localStorage.getItem(MAP_KEY) : 'Standard (deutsch)';
MAP_STYLES[startStyle].addTo(map);
const layerCtl = L.control.layers(MAP_STYLES, null, { position: 'topright', collapsed: true }).addTo(map);
const tgl = layerCtl.getContainer().querySelector('.leaflet-control-layers-toggle');
tgl.innerHTML = ti('stack-2'); tgl.title = 'Kartenansicht wählen';
map.on('baselayerchange', e => localStorage.setItem(MAP_KEY, e.name));   // Auswahl merken
// Kartennachweis: ohne „Leaflet“-Zusatz. Auf dem Handy oben rechts unter dem Kartenumschalter, nach kurzer Zeit
// zu einem kleinen i-Knopf eingeklappt (antippen = ausklappen). Der OSM-Nachweis bleibt so erreichbar, wie OSM es verlangt.
map.attributionControl.setPrefix(false);
(() => {
  const mq = matchMedia('(max-width:800px)'), ac = map.attributionControl;
  let timer = null;
  const el = () => ac.getContainer();
  const fold = () => { clearTimeout(timer); if (mq.matches) el().classList.add('mini'); };
  const place = () => {
    ac.setPosition(mq.matches ? 'topright' : 'bottomright');
    el().classList.remove('mini');
    if (mq.matches) { clearTimeout(timer); timer = setTimeout(fold, 5000); }
  };
  place();
  mq.addEventListener?.('change', place);
  map.on('movestart', () => { if (mq.matches && !el().classList.contains('mini')) timer = setTimeout(fold, 1200); });
  // Klick-Handler am Element selbst (Leaflet ersetzt das Element beim Umsetzen nicht)
  document.addEventListener('click', e => {
    const a = e.target.closest('.leaflet-control-attribution');
    if (!a || !mq.matches) return;
    if (a.classList.contains('mini')) { e.preventDefault(); a.classList.remove('mini'); clearTimeout(timer); timer = setTimeout(fold, 6000); }
  }, true);
})();
const markerLayer = L.layerGroup().addTo(map);
const searchLayer = L.layerGroup().addTo(map);
const routeLayer = L.layerGroup().addTo(map);
let routeToken = 0, routeTimer = null;

// Beim Einpassen den Bereich aussparen, den auf dem Handy das Panel verdeckt
function fitOpts(maxZoom = 18){
  const mobile = matchMedia('(max-width:800px)').matches;
  const h = mobile ? $('#sheet').getBoundingClientRect().height : 0;
  return { maxZoom, paddingTopLeft: [20, 20], paddingBottomRight: [20, h + 20] };
}

async function focusCountry(){
  try {
    const r = await fetch(`${NOM}/search?format=jsonv2&limit=1&accept-language=${LANG}&country=${state.country}`);
    const d = (await r.json())[0];
    if (!d) return;
    const b = d.boundingbox.map(Number);              // [südl, nördl, westl, östl]
    if (b[3] - b[2] > 40) map.setView([+d.lat, +d.lon], 5); // Länder mit Überseegebieten
    else map.fitBounds([[b[0], b[2]], [b[1], b[3]]], fitOpts());
  } catch {}
}

async function reverse(lat, lon){
  try {
    const r = await fetch(`${NOM}/reverse?format=jsonv2&zoom=17&accept-language=${LANG}&lat=${lat}&lon=${lon}`);
    const d = await r.json();
    return d.name || (d.display_name || '').split(',').slice(0, 2).join(',').trim() || null;
  } catch { return null; }
}

map.on('click', e => mapTap(e));


// ---------- Datum ----------
['start', 'end'].forEach(k => $('#' + k).onchange = e => {
  state[k] = e.target.value;
  if (state.start && state.end && state.end < state.start) state.end = state.start, $('#end').value = state.end;
  // Erstmals Zeitraum gesetzt: vorhandene Stopps auf Tag 1 legen, damit die Route bleibt
  const n = days().length;
  if (n && !state.stops.some(s => effDay(s, n))) state.stops.forEach(s => s.day = 1);
  save(); render();
});

// ---------- TikTok ----------
const isTikTok = u => /^https?:\/\/([\w-]+\.)*tiktok\.com\//i.test(String(u).trim());
const videoIdFromUrl = u => (u.match(/\/video\/(\d+)/) || [])[1] || null;

// Holt Titel, Autor, Vorschaubild und Video-ID über TikToks offizielle oEmbed-Schnittstelle.
// Klappt das nicht (z. B. bei manchen Kurzlinks), bleibt der Link trotzdem gespeichert.
async function tiktokMeta(url){
  url = url.trim();
  const v = { url, id: videoIdFromUrl(url), title: '', author: '', thumb: '' };
  try {
    const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url));
    if (r.ok) {
      const d = await r.json();
      v.id = d.embed_product_id || v.id || ((d.html || '').match(/player\/v1\/(\d+)/) || [])[1] || null;
      v.title = d.title || '';
      v.author = d.author_name || '';
      v.thumb = d.thumbnail_url || '';
    }
  } catch {}
  return v;
}

function attachVideo(s, v){
  s.videos ||= [];
  if (s.videos.some(x => x.url === v.url || (v.id && x.id === v.id))) return false;
  s.videos.push(v);
  save();
  return true;
}

// Vorschaubilder von TikTok laufen nach einiger Zeit ab – dann einmal neu holen
const refreshed = new Set();
function refreshThumb(v){
  if (refreshed.has(v.url)) return;
  refreshed.add(v.url);
  tiktokMeta(v.url).then(n => { if (n.thumb && n.thumb !== v.thumb) { v.thumb = n.thumb; save(); render(); } });
}

function openVideo(v){
  if (!v.id) { window.open(v.url, '_blank', 'noopener'); return; }
  $('#player').src = `https://www.tiktok.com/player/v1/${v.id}?description=1&music_info=1&autoplay=1`;
  $('#mtitle').textContent = [v.author && '@' + v.author, v.title].filter(Boolean).join(' · ');
  $('#mopen').href = v.url;
  $('#modal').hidden = false;
}
function closeVideo(){ $('#modal').hidden = true; $('#player').src = 'about:blank'; }
$('#mclose').onclick = closeVideo;
$('#modal').onclick = e => { if (e.target.id === 'modal') closeVideo(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeVideo(); });

// Ein Video, das noch auf seinen Ort wartet (TikTok-Link in die Suche eingefügt)
let pendingVideo = null;
function renderPending(){
  const box = $('#pending'), hb = $('#homePending');
  if (!pendingVideo) { box.innerHTML = ''; hb.innerHTML = ''; return; }
  const t = pendingVideo.title || (pendingVideo.author ? '@' + pendingVideo.author : 'TikTok-Video');
  hb.innerHTML = `<div class="pending">${ti('brand-tiktok')}<span style="flex:1">„${esc(t.length > 70 ? t.slice(0, 70) + '…' : t)}“ ist angekommen.
    ${trips.length ? 'Öffne die passende Reise und wähle den Ort dazu.' : 'Lege zuerst eine Reise an.'}</span><button>Verwerfen</button></div>`;
  hb.querySelector('button').onclick = () => { pendingVideo = null; renderPending(); };
  box.innerHTML = `<div class="pending">${ti('brand-tiktok')}<span style="flex:1">„${esc(t.length > 70 ? t.slice(0, 70) + '…' : t)}“ wartet auf seinen Ort.
    Suche den Ort oder tippe auf die Karte – oder bei einem Stopp auf „Video“.</span><button>Abbrechen</button></div>`;
  box.querySelector('button').onclick = () => { pendingVideo = null; renderPending(); };
}
// Aus dem Videotitel einen Suchbegriff machen: Hashtags und Emojis weg
const titleToQuery = t => t.replace(/https?:\/\/\S+/g, '').replace(/#/g, ' ').replace(/[^\p{L}\p{N}\s'’.-]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

// ---------- Suche ----------
$('#searchForm').onsubmit = async e => {
  e.preventDefault();
  const q = $('#q').value.trim(); if (!q) return;
  const ul = $('#results');
  if (isTikTok(q)) {
    ul.innerHTML = '<li>TikTok-Video wird geladen …</li>';
    pendingVideo = await tiktokMeta(q);
    ul.innerHTML = '';
    $('#q').value = titleToQuery(pendingVideo.title);
    $('#q').select();
    renderPending();
    return;
  }
  ul.innerHTML = '<li>Suche …</li>';
  searchLayer.clearLayers();
  // Koordinaten statt Ortsname? (z. B. „41.8902, 12.4922“ oder „41°53'24.7"N 12°29'32.0"E“)
  const co = parseCoords(q);
  if (co) { showCoordResult(co, ul); return; }
  const gm = parseMapsLink(q);
  if (gm) {
    if (gm.coords) { showCoordResult(gm.coords, ul); return; }
    if (gm.query) { $('#q').value = gm.query; ul.innerHTML = ''; $('#searchForm').requestSubmit(); return; }
  }
  try {
    const r = await fetch(`${NOM}/search?format=jsonv2&limit=8&namedetails=1&extratags=1&accept-language=${LANG}&countrycodes=${state.country.toLowerCase()}&q=${encodeURIComponent(q)}`);
    const d = await r.json();
    if (!d.length) { ul.innerHTML = `<li>Nichts gefunden in ${esc(dn.of(state.country))}.</li>`; return; }
    ul.innerHTML = '';
    d.forEach(p => {
      // Bahnhöfe heißen in OpenStreetMap oft nur wie die Stadt („Osaka“) – dann „Bahnhof“ dazuschreiben
      const isStation = (p.category === 'railway' && /^(station|halt)$/.test(p.type)) || (p.category === 'building' && p.type === 'train_station') || (p.category === 'public_transport' && p.type === 'station');
      const stName = n => isStation && n && !/bahnhof|hbf|station|stazione|estaci|gare|駅|역|站/i.test(n) ? L2(`Bahnhof ${n}`, `${n} Station`) : n;
      let name = stName(p.name || p.display_name.split(',')[0]);
      // Übersetzung: deutscher Name + Name in Landessprache (bzw. umgekehrt, wenn es keinen deutschen gibt)
      const nd = p.namedetails || {}, local = (nd.name || '').trim(), de = (nd['name:de'] || '').trim();
      let other = local && local.toLowerCase() !== name.toLowerCase() ? local : (de && de.toLowerCase() !== name.toLowerCase() ? de : '');
      // Originalname (Landessprache) merken – wird beim Stopp unter dem deutschen Namen angezeigt
      let original = local && local.toLowerCase() !== name.toLowerCase() ? local : '';
      const same = x => [name, other, local, de].some(v => v && v.toLowerCase() === x.toLowerCase());
      const where = p.display_name.split(',').map(x => x.trim()).filter(x => x && !same(x)).slice(0, 3).join(', ');
      const ll = [+p.lat, +p.lon];
      const cm = L.circleMarker(ll, { radius: 7, color: '#ff7aa2', fillColor: '#ff7aa2', fillOpacity: .35, weight: 2 }).addTo(searchLayer).bindTooltip(name + (other ? ` (${other})` : ''));
      const sym = osmIcon(p.category, p.type, { ...(p.extratags || {}), name }), oh = p.extratags?.opening_hours;
      const li = document.createElement('li');
      li.innerHTML = `<span><b style="font-weight:500">${esc(name)}</b><small class="trl"${other ? '' : ' hidden'}>${ti('language')} <em>${other ? 'Original: ' + esc(other) : ''}</em></small><small>${esc(where || p.display_name)}</small></span>
        <button type="button" class="mk" title="Auf die Merkliste" aria-label="Auf die Merkliste">${ti('bookmark')}</button><button type="button" class="add">${ti('plus', esc(targetLabel()))}</button>`;
      if (sym) li.querySelector('span b').insertAdjacentHTML('beforebegin', `<span class="res-sym" title="${STOP_ICONS[sym].label}">${ti(STOP_ICONS[sym].icon)}</span>`);
      // Vorschlag in der Karte hervorheben: Maus darüber bzw. antippen
      const hl = on => { cm.setStyle(on ? { radius: 13, weight: 4, fillOpacity: .7, color: '#fff', fillColor: '#ff2e6a' } : { radius: 7, weight: 2, fillOpacity: .35, color: '#ff7aa2', fillColor: '#ff7aa2' }); if (on) { cm.bringToFront(); cm.openTooltip(); } else cm.closeTooltip(); li.classList.toggle('hl', on); };
      li.addEventListener('mouseenter', () => hl(true));
      li.addEventListener('mouseleave', () => hl(false));
      li.querySelector('span').onclick = () => { ul.querySelectorAll('li.hl').forEach(x => x.dispatchEvent(new Event('mouseleave'))); hl(true); map.flyTo(ll, 15); };
      // Kein deutscher Name in OpenStreetMap? Dann übersetzen: deutscher Name oben, Original darunter
      if (!de && !GERMAN.includes(state.country)) translateDe(local || name).then(t => {
        if (!t || !li.isConnected) return;
        original = local || name; name = stName(t); other = original;
        li.querySelector('span b').textContent = name;
        const tr = li.querySelector('.trl'); tr.hidden = false; tr.querySelector('em').textContent = 'Original: ' + original;
        cm.setTooltipContent(esc(name) + ' (' + esc(original) + ')');
      });
      li.querySelector('.mk').onclick = () => remember(name, ll[0], ll[1], where.split(',')[0] || '', sym, original);
      li.querySelector('.add').onclick = () => {
        const a = activeDay(), ref = state.start ? new Date(addDaysIso(state.start, a ? a - 1 : 0) + 'T12:00') : new Date();
        const ph = oh && parseOsmHours(oh, ref);
        addStop(name, ll[0], ll[1], { ...(original ? { local: original } : { trans: '' }), ...(sym ? { icon: sym } : {}), ...(ph ? { hours: { days: ph.days, raw: String(oh).slice(0, 300), src: 'osm' } } : {}) });
        ul.innerHTML = ''; searchLayer.clearLayers(); $('#q').value = '';
      };
      ul.appendChild(li);
    });
    map.fitBounds(L.featureGroup(searchLayer.getLayers()).getBounds().pad(0.3), fitOpts(14));
  } catch { ul.innerHTML = '<li>Suche fehlgeschlagen – Internetverbindung?</li>'; }
};

// ---------- Übersetzung von Ortsnamen ins Deutsche ----------
// Dienst: MyMemory (kostenlos, ohne Schlüssel). Es werden nur Ortsnamen gesendet. Ergebnisse bleiben im Speicher.
const LANG_OF = { IT: 'it', FR: 'fr', ES: 'es', PT: 'pt', NL: 'nl', BE: 'nl', GR: 'el', CY: 'el', TR: 'tr', HR: 'hr', SI: 'sl', RS: 'sr', BA: 'bs', ME: 'sr', AL: 'sq', MK: 'mk',
  PL: 'pl', CZ: 'cs', SK: 'sk', HU: 'hu', RO: 'ro', BG: 'bg', SE: 'sv', NO: 'no', DK: 'da', FI: 'fi', IS: 'is', EE: 'et', LV: 'lv', LT: 'lt', MT: 'mt', IE: 'en', GB: 'en',
  US: 'en', CA: 'en', AU: 'en', NZ: 'en', ZA: 'en', IN: 'en', SG: 'en', JP: 'ja', CN: 'zh-CN', TW: 'zh-TW', KR: 'ko', TH: 'th', VN: 'vi', ID: 'id', MY: 'ms', PH: 'en',
  MX: 'es', AR: 'es', CL: 'es', PE: 'es', CO: 'es', CR: 'es', CU: 'es', DO: 'es', UY: 'es', BR: 'pt', MA: 'fr', TN: 'fr', EG: 'ar', AE: 'ar', JO: 'ar', QA: 'ar', SA: 'ar',
  IL: 'he', RU: 'ru', UA: 'uk', GE: 'ka', HK: 'zh-TW', LK: 'en', MV: 'en', KE: 'en', TZ: 'en', MU: 'en', SC: 'en', LU: 'fr', MC: 'fr' };
const GERMAN = ['DE', 'AT', 'CH', 'LI'];
const TRANS_KEY = 'reiseplaner.trans';
const transCache = readJson(TRANS_KEY, {});
const transBusy = new Map();
const decodeHtml = s => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };
const translateDe = (text, cc = state?.country) => GERMAN.includes(cc) ? Promise.resolve(null) : translateText(text, LANG_OF[cc] || 'en', 'de');
// Deutscher Name → Landessprache (z. B. „Kolosseum“ → „Colosseo“), damit man das Schild vor Ort erkennt
const translateLocal = (text, cc = state?.country) => GERMAN.includes(cc) || (LANG_OF[cc] || 'en') === 'de' ? Promise.resolve(null) : translateText(text, 'de', LANG_OF[cc] || 'en');
const langName = cc => { try { return new Intl.DisplayNames([LANG], { type: 'language' }).of(LANG_OF[cc] || 'en'); } catch { return 'Landessprache'; } };
async function translateText(text, from, to){
  text = String(text || '').trim();
  if (!text) return null;
  const key = from + '|' + (to === 'de' ? '' : to + '|') + text;
  if (key in transCache) return transCache[key];
  if (transBusy.has(key)) return transBusy.get(key);
  const job = (async () => {
    try {
      const c = new AbortController(), tm = setTimeout(() => c.abort(), 8000);
      const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 200))}&langpair=${encodeURIComponent(from)}|${encodeURIComponent(to)}`, { signal: c.signal });
      clearTimeout(tm);
      const d = await r.json();
      let out = d?.responseStatus == 200 ? decodeHtml(String(d.responseData?.translatedText || '')).trim() : '';
      if (!out || /MYMEMORY|QUERY LENGTH|INVALID|LIMIT/i.test(out)) return null;   // Fehler-/Kontingent-Meldungen nicht übernehmen
      if (out === out.toUpperCase() && text !== text.toUpperCase()) out = out.charAt(0) + out.slice(1).toLowerCase();
      // gleiche Wörter (nur andere Schreibweise) → keine echte Übersetzung
      const same = out.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
      transCache[key] = same ? '' : out;
      try { localStorage.setItem(TRANS_KEY, JSON.stringify(transCache)); } catch {}
      return transCache[key];
    } catch { return null; }
    finally { transBusy.delete(key); }
  })();
  transBusy.set(key, job);
  return job;
}
// Bestehende Stopps ohne Übersetzung im Hintergrund übersetzen (nacheinander, schonend)
let transQueueRunning = false;
async function translateStops(){
  if (transQueueRunning || !state || GERMAN.includes(state.country) || !navigator.onLine) return;
  transQueueRunning = true;
  const trip = state;
  try {
    // Stopps, Unterkünfte und Orte der Merkliste (eigene Notizen/Ideen ohne Ort werden nicht übersetzt)
    const items = [...trip.stops.map(x => ['stop', x]), ...(trip.stays || []).map(x => ['stay', x]), ...(trip.ideas || []).filter(x => x.lat != null).map(x => ['idea', x])];
    let staysChanged = false, ideasChanged = false;
    for (const [kind, s] of items) {
      if (state !== trip) break;
      if (s.local || s.trans != null) continue;                 // schon übersetzt oder Original bekannt
      const t = await translateDe(s.name, trip.country);
      if (t === null) continue;                                // Dienst nicht erreichbar – später erneut
      if (t === '') {                                          // Name ist schon deutsch → Name in Landessprache dazu
        const l = await translateLocal(s.name, trip.country);
        if (l === null) continue;
        if (l) s.localMt = l;
      }
      s.trans = t;                                             // '' = Name braucht keine Übersetzung
      const el = document.querySelector(`[data-tr="${s.id}"]`);
      if (el) { el.innerHTML = transLine(s); el.hidden = !el.innerHTML; }
      else if (kind === 'stay') staysChanged = true; else if (kind === 'idea') ideasChanged = true;
      persist();
    }
    if (state === trip && staysChanged) renderStays();
    if (state === trip && ideasChanged) renderIdeas();
  } finally { transQueueRunning = false; }
}
// Zeile unter dem Stoppnamen: Original (wenn der Name deutsch ist) bzw. deutsche Übersetzung
const transLine = s => s.local && s.local.toLowerCase() !== s.name.toLowerCase() ? `${ti('language')} <span>Original: ${esc(s.local)}</span>`
  : s.trans ? `${ti('language')} <span>Deutsch: ${esc(s.trans)}</span>`
  : s.localMt ? `${ti('language')} <span>${esc(langName(state.country))}: ${esc(s.localMt)}</span>` : '';

// ---------- Koordinaten in der Suche ----------
// Dezimal („41.8902, 12.4922“, „41,8902 12,4922“) oder Grad/Minuten/Sekunden mit N/S/O/W (wie aus Google Maps kopiert)
function parseCoords(q){
  const t = String(q).trim().replace(/[′’']/g, "'").replace(/[″”]/g, '"');
  let m = /^(-?\d{1,2}(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:[.,]\d+)?)$/.exec(t);
  if (m) {
    const lat = parseFloat(m[1].replace(',', '.')), lon = parseFloat(m[2].replace(',', '.'));
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (String(m[1]).match(/[.,]/) || String(m[2]).match(/[.,]/)) ? { lat, lon } : null;
  }
  const part = '(\\d{1,3})\\s*°\\s*(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*\'\\s*)?(?:(\\d{1,2}(?:[.,]\\d+)?)\\s*"\\s*)?([NSEOW])';
  m = new RegExp('^' + part + '[\\s,;]+' + part + '$', 'i').exec(t);
  if (m) {
    const v = (d, mi, se, h) => { let x = +d + (parseFloat((mi || '0').replace(',', '.')) / 60) + (parseFloat((se || '0').replace(',', '.')) / 3600); return /[SW]/i.test(h) ? -x : x; };
    let a = v(m[1], m[2], m[3], m[4]), b = v(m[5], m[6], m[7], m[8]);
    if (/[EOW]/i.test(m[4])) [a, b] = [b, a];                                       // Reihenfolge „Länge, Breite“
    return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: a, lon: b } : null;
  }
  return null;
}
async function showCoordResult(co, ul){
  const ll = [Math.round(co.lat * 1e6) / 1e6, Math.round(co.lon * 1e6) / 1e6];
  const cm = L.circleMarker(ll, { radius: 11, color: '#fff', fillColor: '#ff2e6a', fillOpacity: .75, weight: 3 }).addTo(searchLayer);
  map.flyTo(ll, 16);
  ul.innerHTML = '';
  const li = document.createElement('li');
  li.innerHTML = `<span><b style="font-weight:500">${ti('map-pin')} ${ll[0].toFixed(5)}, ${ll[1].toFixed(5)}</b><small class="co-name">Ort wird bestimmt …</small></span>
    <button type="button" class="mk" title="Auf die Merkliste" aria-label="Auf die Merkliste">${ti('bookmark')}</button><button type="button" class="add">${ti('plus', esc(targetLabel()))}</button>`;
  ul.appendChild(li);
  let name = `Punkt ${ll[0].toFixed(4)}, ${ll[1].toFixed(4)}`, where = '', sym = null;
  try {
    const d = await (await fetch(`${NOM}/reverse?format=jsonv2&zoom=18&namedetails=1&accept-language=${LANG}&lat=${ll[0]}&lon=${ll[1]}`)).json();
    if (d && !d.error) {
      if (d.name) name = d.name;
      where = (d.display_name || '').split(',').map(x => x.trim()).filter(x => x && x !== d.name).slice(0, 3).join(', ');
      sym = osmIcon(d.category, d.type);
    }
  } catch {}
  if (!li.isConnected) return;
  li.querySelector('.co-name').textContent = (name.startsWith('Punkt ') ? 'Kein benannter Ort – ' : name + ' · ') + (where || 'Koordinaten');
  cm.bindTooltip(esc(name)).openTooltip();
  li.querySelector('.mk').onclick = () => remember(name, ll[0], ll[1], where.split(',')[0] || '', sym);
  li.querySelector('.add').onclick = () => { addStop(name, ll[0], ll[1], sym ? { icon: sym } : {}); ul.innerHTML = ''; searchLayer.clearLayers(); $('#q').value = ''; };
}

// ---------- Zeitplan pro Tag ----------
// Ankunft = Abfahrt am vorigen Stopp + Wegzeit (aus der Route) – oder die feste Ankunftszeit, falls eingetragen.
// Aufenthalt pro Stopp (Standard 60 Min). Start des Tages einstellbar (Standard 9:00).
const toMin = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
const fromMin = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const fmtClock = m => fromMin(m).replace(/^0(\d)/, '$1');
const dayStart = i => (state.dayStart || {})[i] || '09:00';
function legFor(s){
  const l = lastLegs.find(x => x.b === s || x.b?.id === s.id);
  if (l?.dur != null) return l;
  const route = routed(), k = route.indexOf(s); if (k < 1) return null;
  const a = route[k - 1], air = airDist(a, s), mode = legMode(s), m = MODES[mode];
  const dist = mode === 'train' ? air * (m.detour || 1.25) : mode === 'plane' ? air : air * 1.3;
  const dur = mode === 'plane' ? air / 1000 / m.speed * 3600 + (m.extra || 0) : mode === 'train' ? dist / 1000 / m.speed * 3600 : dist / 1000 / ({ car: 70, bus: 45, walk: 4.5 }[mode] || 40) * 3600;
  return { a, b: s, mode, dist, dur, est: true };
}
function daySchedule(i){
  const n = days().length, route = routed(), stops = route.filter(s => effDay(s, n) === i);
  const out = {};
  let t = toMin(dayStart(i));
  const date = addDaysIso(state.start, i - 1), w = (new Date(date + 'T12:00').getDay() + 6) % 7;
  stops.forEach((s, k) => {
    const lg = legFor(s), prev = route[route.indexOf(s) - 1];
    // erster Stopp des Tages: Anreise vom Vortag zählt nur, wenn der vorige Stopp am Vortag liegt
    const travel = lg ? Math.round(lg.dur / 60) : 0;
    let arr = k === 0 && !(prev && effDay(prev, n) !== i) ? t : t + travel;
    const fixed = toMin(s.time);
    if (fixed != null) arr = Math.max(fixed, k === 0 ? 0 : arr);
    const stay = Number.isInteger(s.stay) ? s.stay : 60, dep = arr + stay;
    // Öffnungszeiten prüfen
    let warn = '', level = '';
    const r = s.hours?.days?.[w];
    if (s.hours?.days) {
      if (!r?.length) { warn = `${WD[w]} geschlossen`; level = 'bad'; }
      else {
        const rs = r.map(([a, b]) => [toMin(a), toMin(b) === 0 ? 1440 : toMin(b)]);
        const inR = rs.find(([a, b]) => arr >= a && arr < b);
        if (!inR) {
          const later = rs.find(([a]) => a > arr);
          if (later) { warn = `öffnet erst ${fmtClock(later[0])}`; level = 'warn'; }
          else { warn = `schon geschlossen (bis ${fmtClock(rs[rs.length - 1][1])})`; level = 'bad'; }
        } else if (dep > inR[1]) { warn = `schließt ${fmtClock(inR[1])} – nur ${inR[1] - arr} Min`; level = 'warn'; }
      }
    }
    out[s.id] = { arr, dep, stay, travel, warn, level, fixed: fixed != null };
    t = dep;
  });
  return out;
}
function updateSchedule(){
  if (!state) return;
  const n = days().length; if (!n) return;
  const cache = {};
  document.querySelectorAll('.tbtn[data-sid]').forEach(b => {
    const s = state.stops.find(x => x.id === b.dataset.sid); if (!s) return;
    const i = effDay(s, n); if (!i) return;
    const sc = (cache[i] ||= daySchedule(i))[s.id]; if (!sc) return;
    b.classList.toggle('set', true);
    b.classList.toggle('warn', sc.level === 'warn'); b.classList.toggle('closed', sc.level === 'bad');
    b.innerHTML = `${ti(sc.level ? 'clock-exclamation' : 'calendar-time')}<span>${fmtClock(sc.arr)}–${fmtClock(sc.dep)}${sc.warn ? ' · ' + esc(sc.warn) : ''}</span>`;
    b.title = `${sc.fixed ? 'Feste Ankunft' : 'Geplante Ankunft'} ${fmtClock(sc.arr)} Uhr, Aufenthalt ${sc.stay} Min${sc.travel ? `, Weg dorthin ca. ${sc.travel} Min` : ''}${sc.warn ? ' – Achtung: ' + sc.warn : ''}`;
  });
}
// Kleines Auswahlfeld: Ankunft (leer = automatisch) und Aufenthalt
function openTimePicker(btn, s){
  closeModePicker();
  const menu = document.createElement('div');
  menu.className = 'mode-pick time-pick'; menu.id = 'modePick';
  const stays = [15, 30, 45, 60, 90, 120, 180, 240, 300, 480];
  const cur = Number.isInteger(s.stay) ? s.stay : 60;
  menu.innerHTML = `<div class="wp-h">Zeit für „${esc(s.name)}“</div>
    <label class="tp-row">Ankunft<input type="time" class="tp-arr" value="${s.time || ''}"><small>leer = automatisch</small></label>
    <div class="tp-row">Aufenthalt<div class="tp-stays">${stays.map(m => `<button type="button" data-m="${m}" class="${m === cur ? 'on' : ''}">${m < 60 ? m + ' Min' : (m / 60) + ' Std'}</button>`).join('')}</div></div>
    <button type="button" class="primary tp-ok">${ti('check', 'Fertig')}</button>`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left)) + 'px';
  menu.style.top = (r.bottom + 6 + menu.offsetHeight > innerHeight ? Math.max(8, r.top - menu.offsetHeight - 6) : r.bottom + 6) + 'px';
  menu.querySelector('.tp-arr').onchange = e => { if (e.target.value) s.time = e.target.value; else delete s.time; save(); updateSchedule(); };
  menu.querySelectorAll('.tp-stays button').forEach(b => b.onclick = () => { s.stay = +b.dataset.m; menu.querySelectorAll('.tp-stays button').forEach(x => x.classList.toggle('on', x === b)); save(); updateSchedule(); });
  menu.querySelector('.tp-ok').onclick = () => closeModePicker();
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}
function openDayStart(btn, i){
  closeModePicker();
  const menu = document.createElement('div');
  menu.className = 'mode-pick time-pick'; menu.id = 'modePick';
  menu.innerHTML = `<div class="wp-h">Tag ${i}: Start um</div><label class="tp-row">Los geht's<input type="time" class="tp-arr" value="${dayStart(i)}"></label><button type="button" class="primary tp-ok">${ti('check', 'Fertig')}</button>`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left)) + 'px';
  menu.style.top = (r.bottom + 6) + 'px';
  menu.querySelector('.tp-arr').onchange = e => { (state.dayStart ||= {})[i] = e.target.value || '09:00'; btn.querySelector('span').textContent = dayStart(i); save(); updateSchedule(); };
  menu.querySelector('.tp-ok').onclick = () => closeModePicker();
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}

// ---------- Route eines Tages optimieren ----------
// Start: letzter Stopp des Vortags (sonst der erste Stopp des Tages, der bleibt dann vorn). Nächster-Nachbar + 2-opt.
function optimizeDay(i){
  const n = days().length, route = routed(), stops = route.filter(s => effDay(s, n) === i);
  if (stops.length < 3) return;
  const firstIdx = route.indexOf(stops[0]), prev = firstIdx > 0 ? route[firstIdx - 1] : null;
  const anchor = prev && effDay(prev, n) !== i ? prev : null;
  const fixedFirst = anchor ? null : stops[0];
  let rest = fixedFirst ? stops.slice(1) : stops.slice();
  const start = anchor || fixedFirst;
  const d = (a, b) => airDist(a, b);
  const len = order => order.reduce((sum, s, k) => sum + d(k ? order[k - 1] : start, s), 0);
  // Nächster Nachbar
  let order = [], cur = start, pool = rest.slice();
  while (pool.length) { pool.sort((a, b) => d(cur, a) - d(cur, b)); cur = pool.shift(); order.push(cur); }
  // 2-opt (offener Weg, Start fest)
  for (let improved = true, guard = 0; improved && guard < 50; guard++) {
    improved = false;
    for (let a = 0; a < order.length - 1; a++) for (let b = a + 1; b < order.length; b++) {
      const cand = order.slice(0, a).concat(order.slice(a, b + 1).reverse(), order.slice(b + 1));
      if (len(cand) + 1 < len(order)) { order = cand; improved = true; }
    }
  }
  const before = len(rest), after = len(order);
  if (before - after < Math.max(50, before * .01)) { toast('Die Reihenfolge ist schon (fast) optimal.'); return; }
  const newDay = fixedFirst ? [fixedFirst, ...order] : order;
  const oldIds = state.stops.map(s => s.id);
  // Plätze der Tages-Stopps im Gesamtarray in neuer Reihenfolge belegen
  const slots = state.stops.map((s, k) => stops.includes(s) ? k : -1).filter(k => k >= 0);
  const arr = state.stops.slice(); slots.forEach((k, j) => { arr[k] = newDay[j]; });
  state.stops = arr; save(); render();
  toast(`Tag ${i} umsortiert – ca. ${km(before - after)} kürzer (Luftlinie).`, false, { label: 'Rückgängig', fn: () => { state.stops = oldIds.map(id => arr.find(s => s.id === id)); save(); render(); } });
}

// ---------- Stopps ----------
function addStop(name, lat, lon, extra = {}){
  const a = activeDay();
  if (a === '' && extra.day == null && !pendingVideo && !extra.videos?.length) { remember(name, lat, lon, '', extra.icon, extra.local); return; }
  const s = { id: uid(), name, lat, lon, note: '', day: a === null ? '' : a, videos: [], ...extra };
  if (pendingVideo) { s.videos.push(pendingVideo); pendingVideo = null; renderPending(); }
  state.stops.push(s);
  save(); render();
}

// Stecknadel mit Spitze unten links (wird um 45° gedreht, Spitze zeigt auf den Ort)
const icon = (txt, color, dim, sym, more = 0) => L.divIcon({
  className: '', iconSize: [32, 32], iconAnchor: [16, 38], tooltipAnchor: [0, -38],
  html: `<div class="pin${dim ? ' dim' : ''}" style="--c:${color}"><div class="b"></div><div class="t">${txt}</div>${sym ? `<span class="pin-sym">${ti(sym)}</span>` : ''}${more > 0 ? `<span class="pin-more">+${more}</span>` : ''}</div>`
});
// Stecknadeln der Stopps (für das Hervorheben aus der Liste)
const stopMarkers = new Map();
let hlId = null;
function highlightStop(id, on, pan){
  if (!on && hlId !== id) return;
  if (hlId && hlId !== id) stopMarkers.get(hlId)?.getElement()?.querySelector('.pin')?.classList.remove('hl');
  const m = stopMarkers.get(id), el = m?.getElement()?.querySelector('.pin');
  document.querySelectorAll('.stop.hl').forEach(c => c.classList.remove('hl'));
  if (!m || !el) { hlId = null; return; }
  el.classList.toggle('hl', on);
  m.setZIndexOffset(on ? 5000 : (el.classList.contains('dim') ? 0 : 1000));
  hlId = on ? id : null;
  if (on) {
    document.querySelector(`[data-id="${id}"] > .stop`)?.classList.add('hl');
    if (pan) { const o = fitOpts(); map.panInside(m.getLatLng(), { paddingTopLeft: [40, 60], paddingBottomRight: [40, o.paddingBottomRight[1] + 40] }); m.openTooltip(); }
  }
}
// ---------- Lauftext für zu lange Namen ----------
// PC: Maus kurz darauf halten → der Name läuft von links nach rechts durch (und zurück). Handy: Antippen der Karte.
const MQ_SEL = '.stop input.name, .tr-line span, .idea .tx b, .idea .tx small, .stay .nm, .day-stay';
const mqFull = el => el.matches('input') ? el.value : el.textContent.trim();
function stopMarquee(el){
  if (!el?._mq) return;
  cancelAnimationFrame(el._mq.raf); clearTimeout(el._mq.t);
  el._mq = null; el.scrollLeft = 0; el.classList.remove('mq-run');
}
function runMarquee(el){
  if (!el || el._mq) return;
  if (el.matches('input') && document.activeElement === el) return;      // beim Tippen nicht stören
  const dist = el.scrollWidth - el.clientWidth;
  if (dist < 4) return;                                                  // passt komplett – nichts zu tun
  el.classList.add('mq-run');
  const speed = 55, there = dist / speed * 1000, back = Math.min(1200, there * .5);
  const st = el._mq = { raf: 0, t: 0 };
  const anim = (from, to, ms, done) => {
    const t0 = performance.now();
    const step = now => {
      if (el._mq !== st) return;
      const k = Math.min(1, (now - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      el.scrollLeft = from + (to - from) * e;
      if (k < 1) st.raf = requestAnimationFrame(step); else done?.();
    };
    st.raf = requestAnimationFrame(step);
  };
  st.t = setTimeout(() => anim(0, dist, there, () => { st.t = setTimeout(() => anim(dist, 0, back, () => stopMarquee(el)), 1100); }), 250);
}
// PC: beim Darüberhalten
let mqTimer = null;
document.addEventListener('mouseover', e => {
  const el = e.target.closest?.(MQ_SEL); if (!el) return;
  if (!el.title || el._mqTitle) { el.title = mqFull(el); el._mqTitle = true; }    // ganzer Name auch als Hinweis
  clearTimeout(mqTimer); mqTimer = setTimeout(() => runMarquee(el), 450);
});
document.addEventListener('mouseout', e => {
  const el = e.target.closest?.(MQ_SEL); if (!el || el.contains(e.relatedTarget)) return;
  clearTimeout(mqTimer); stopMarquee(el);
});
document.addEventListener('focusin', e => { if (e.target.matches?.('.stop input.name')) stopMarquee(e.target); });
// Handy: Antippen von Übersetzung, Merkliste oder Unterkunftszeile
document.addEventListener('click', e => {
  if (!matchMedia('(hover:none)').matches) return;
  const el = e.target.closest?.(MQ_SEL); if (el && !el.matches('input')) runMarquee(el);
}, true);
const marqueeCard = card => card?.querySelectorAll('input.name, .tr-line span').forEach((el, i) => setTimeout(() => runMarquee(el), i * 300));

// Klick in die Karte hebt die Hervorhebung wieder auf
map.on('click', () => { if (hlId) highlightStop(hlId, false); });

function gmapsUrl(list){
  if (list.length < 2) return null;
  const f = s => `${s.lat.toFixed(6)},${s.lon.toFixed(6)}`;
  const wp = list.slice(1, -1).slice(0, 9);
  // Nur Fußwege? Dann Google Maps im Fußgänger-Modus öffnen, sonst Auto
  const walking = list.slice(1).every(s => legMode(s) === 'walk');
  return `https://www.google.com/maps/dir/?api=1&origin=${f(list[0])}&destination=${f(list[list.length - 1])}`
    + (wp.length ? `&waypoints=${encodeURIComponent(wp.map(f).join('|'))}` : '') + `&travelmode=${walking ? 'walking' : 'driving'}`;
}

let sortables = [];

function render(){
  const ds = days(), n = ds.length, act = activeDay();
  const route = routed();
  const numOf = Object.fromEntries(route.map((s, i) => [s.id, i + 1]));
  const ideas = n ? state.stops.filter(s => effDay(s, n) === '') : [];

  renderHero(n);
  $('#summary').textContent = ideas.length ? `${ideas.length} gemerkt` : '';
  const tc = act === null ? 'var(--gold)' : dayColor(act);
  $('#target').innerHTML = `${ti('map-pin-plus')}<span>Neue Orte kommen in <b style="--tc:${tc}">${esc(targetLabel())}</b>${n ? ' · Tag antippen zum Wechseln' : ''}</span>`;

  // Marker
  markerLayer.clearLayers(); stopMarkers.clear(); hlId = null;
  state.stops.forEach(s => {
    const d = effDay(s, n);
    const color = n ? dayColor(d) : COLORS[0];
    const dim = n && act !== null && d !== act;
    const m = L.marker([s.lat, s.lon], { draggable: true, icon: icon(numOf[s.id] ?? '☆', color, dim, stopIcon(s), stopIcons(s).length - 1), zIndexOffset: dim ? 0 : 1000 });
    stopMarkers.set(s.id, m);
    m.on('mouseover', () => document.querySelector(`[data-id="${s.id}"] > .stop`)?.classList.add('hl'));
    m.on('mouseout', () => { if (hlId !== s.id) document.querySelector(`[data-id="${s.id}"] > .stop`)?.classList.remove('hl'); });
    m
      .addTo(markerLayer).bindTooltip(esc(s.name) + (n ? ` · ${d ? 'Tag ' + d : 'ohne Tag'}` : '') + (s.videos?.length ? ` · ${ti('brand-tiktok')} ${s.videos.length}` : ''), { direction: 'top' });
    m.on('dragend', () => { const p = m.getLatLng(); s.lat = p.lat; s.lon = p.lng; save(); render(); });
  });
  // Unterkünfte als Bett-Symbol
  (state.stays || []).filter(y => y.lat != null).forEach(y => {
    L.marker([y.lat, y.lon], { icon: L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], tooltipAnchor: [0, -16],
      html: `<div class="bedpin${y.booked ? '' : ' plan'}">${ti(stayIcon(y))}</div>` }), zIndexOffset: 500 })
      .addTo(markerLayer)
      .bindTooltip(`${esc(y.name)}${STAY_KINDS[y.kind] ? ` (${STAY_KINDS[y.kind].label})` : ''} · ${dm(y.from)} – ${dm(y.to)} · ${y.booked ? 'gebucht' : 'noch nicht gebucht'}`, { direction: 'top' })
      .on('click', () => openStay(y));
  });
  renderStays();
  renderJournal();
  renderPhotoMarkers();
  renderBudget();
  renderPack();

  // Gruppen
  const groups = n
    ? [...ds.map(d => ({ key: d.i, title: d.label, sub: d.date, color: dayColor(d.i), stops: state.stops.filter(s => effDay(s, n) === d.i) })),
       { key: '', title: 'Ohne Tag', sub: 'Stopps ohne festen Tag', color: IDEA_COLOR, stops: ideas, ideas: true }]
    : [{ key: 'all', title: null, color: COLORS[0], stops: state.stops }];

  const plan = $('#plan');
  plan.innerHTML = n ? '' : `<div class="hint">${ti('calendar')} Wähle oben einen Zeitraum – dann bekommt jeder Reisetag seine eigene Liste und Farbe.</div>`;

  groups.forEach(g => {
    const box = document.createElement('div');
    box.className = 'day' + (g.ideas ? ' ideas' : '') + (n && g.key === act ? ' active' : '');
    box.style.setProperty('--c', g.color);
    if (g.title) {
      // Tagesnavigation: ab dem letzten Stopp des Vortags
      let navList = [];
      if (!g.ideas) {
        const first = route.indexOf(g.stops[0]);
        navList = first > 0 ? [route[first - 1], ...g.stops] : g.stops;
      }
      const nav = gmapsUrl(navList);
      box.innerHTML = `<div class="day-head">
          <button class="day-title" title="Als Ziel für neue Orte wählen"><span class="dot"></span><span class="dn">${esc(g.title)}</span><span class="dd">${esc(g.sub)}</span></button>
          ${!g.ideas && state.start ? `<span class="hol" data-date="${addDaysIso(state.start, g.key - 1)}"></span><button type="button" class="evc" data-date="${addDaysIso(state.start, g.key - 1)}" hidden></button>` : ''}
          <span class="daystats" data-day="${g.key}">${g.stops.length ? g.stops.length + (g.stops.length === 1 ? ' Stopp' : ' Stopps') : ''}</span>
          ${!g.ideas && g.stops.length ? `<button class="dstart" type="button" data-day="${g.key}" title="Startzeit des Tages">${ti('sun')}<span>${dayStart(g.key)}</span></button>` : ''}
          ${!g.ideas && g.stops.length > 2 ? `<button class="opt-btn" type="button" title="Reihenfolge der Stopps dieses Tages optimieren (kürzester Weg)" aria-label="Route optimieren">${ti('route')}</button>` : ''}
          ${!g.ideas && n > 1 ? `<button class="swap-btn" type="button" title="Ganzen Tag mit einem anderen tauschen" aria-label="Tag tauschen">${ti('arrows-exchange')}</button>` : ''}
          ${nav ? `<a class="btn" target="_blank" rel="noopener" href="${nav}" title="Diesen Tag in Google Maps navigieren">${ti('navigation', 'Navi')}</a>` : ''}
        </div>`;
      const sw = box.querySelector('.swap-btn');
      if (sw) sw.onclick = () => openSwap(g.key);
      box.querySelector('.opt-btn')?.addEventListener('click', () => optimizeDay(g.key));
      box.querySelector('.dstart')?.addEventListener('click', e => openDayStart(e.currentTarget, g.key));
      box.querySelector('.day-title').onclick = () => {
        state.activeDay = g.key; save(); render();
        if (g.stops.length) map.fitBounds(L.latLngBounds(g.stops.map(s => [s.lat, s.lon])).pad(0.3), fitOpts(14));
      };
      if (!g.ideas) {
        box.insertAdjacentHTML('beforeend', `<div class="day-wx" data-day="${g.key}"></div>${sunLine(g.key)}`);
        const line = dayStayLine(g.key, n); if (line) box.appendChild(line);
      }
    }
    const list = document.createElement('div');
    list.className = 'day-list';
    list.dataset.day = g.key;
    g.stops.forEach(s => list.appendChild(stopCard(s, numOf[s.id], ds, n ? dayColor(effDay(s, n)) : COLORS[0])));
    box.appendChild(list);
    plan.appendChild(box);
  });

  if (!state.stops.length && !n)
    plan.insertAdjacentHTML('beforeend', `<div class="hint">${ti('map-search')} Noch keine Stopps. Suche oben einen Ort oder tippe auf die Karte.</div>`);

  // Drag & Drop zwischen allen Listen
  sortables.forEach(s => s.destroy());
  sortables = [...document.querySelectorAll('.day-list')].map(l => Sortable.create(l, {
    group: 'stops', handle: '.handle', animation: 150, ghostClass: 'sortable-ghost', onEnd: onDrop
  }));

  // Wetter: sofort aus dem Speicher, dann im Hintergrund auffrischen
  renderWeather();
  scheduleWeather();

  // Verkehrsmittel-Knopf gleich anzeigen; Strecke und Zeit folgen, sobald die Route berechnet ist
  for (let i = 1; i < route.length; i++) {
    const el = document.querySelector(`[data-leg="${route[i - 1].id}"]`);
    if (!el) continue;
    el.innerHTML = `${legButton(legMode(route[i]))}<span class="leg-info">…</span>`;
    el.querySelector('.leg-mode').onclick = e => openModePicker(e.currentTarget, route[i]);
  }

  scheduleRoute();
}

// ---------- Symbole für Stopps ----------
// g = Gruppe in der Auswahl. Schlüssel bleiben dauerhaft gleich (sie stehen in den gespeicherten Reisen).
const ICON_GROUPS = { sight: 'Sehenswertes & Kultur', collect: 'Sammeln', shop: 'Einkaufen', food: 'Essen & Trinken', fun: 'Freizeit & Natur', travel: 'Unterwegs & Service' };
const STOP_ICONS = {
  sight:      { g: 'sight', label: 'Sehenswürdigkeit', icon: 'building-monument' },
  museum:     { g: 'sight', label: 'Museum',           icon: 'building-bank' },
  temple:     { g: 'sight', label: 'Tempel',           icon: 'building-pavilion' },
  shrine:     { g: 'sight', label: 'Schrein',          icon: 'torii' },
  church:     { g: 'sight', label: 'Kirche',           icon: 'building-church' },
  castle:     { g: 'sight', label: 'Burg & Schloss',   icon: 'building-castle' },
  samurai:    { g: 'sight', label: 'Samurai & Geschichte', icon: 'swords' },
  bridge:     { g: 'sight', label: 'Brücke',           icon: 'building-bridge' },
  lighthouse: { g: 'sight', label: 'Leuchtturm',       icon: 'building-lighthouse' },
  view:       { g: 'sight', label: 'Aussicht',         icon: 'binoculars' },
  manhole:    { g: 'collect', label: 'Gullideckel',          icon: 'x-manhole' },
  manholecard:{ g: 'collect', label: 'Gullideckel-Karte',    icon: 'x-manholecard' },
  pokefuta:   { g: 'collect', label: 'Poké-Deckel',          icon: 'x-pokefuta' },
  ekistamp:   { g: 'collect', label: 'Eki-Stempel',          icon: 'x-ekistamp' },
  goshuin:    { g: 'collect', label: 'Goshuin',              icon: 'x-goshuin' },
  castlestamp:{ g: 'collect', label: 'Burgen-Stempel',       icon: 'x-castlestamp' },
  roadstation:{ g: 'collect', label: 'Michi-no-Eki',         icon: 'road' },
  damcard:    { g: 'collect', label: 'Damm-Karte',           icon: 'droplet' },
  omamori:    { g: 'collect', label: 'Omamori',              icon: 'heart' },
  stampspot:  { g: 'collect', label: 'Stempelstelle',        icon: 'rubber-stamp' },
  hikestamp:  { g: 'collect', label: 'Wanderstempel',        icon: 'trekking' },
  photo:      { g: 'sight', label: 'Fotospot',         icon: 'camera' },
  mall:       { g: 'shop',  label: 'Mall',             icon: 'building-store' },
  shop:       { g: 'shop',  label: 'Shopping',         icon: 'shopping-bag' },
  market:     { g: 'shop',  label: 'Supermarkt',       icon: 'shopping-cart' },
  bazaar:     { g: 'shop',  label: 'Markt',            icon: 'basket' },
  flea:       { g: 'shop',  label: 'Flohmarkt',        icon: 'hanger' },
  anime:      { g: 'shop',  label: 'Anime-Shop',       icon: 'robot' },
  records:    { g: 'shop',  label: 'Plattenladen',     icon: 'vinyl' },
  books:      { g: 'shop',  label: 'Buchladen',        icon: 'books' },
  souvenir:   { g: 'shop',  label: 'Souvenirs',        icon: 'gift' },
  restaurant: { g: 'food',  label: 'Restaurant',       icon: 'tools-kitchen-2' },
  ramen:      { g: 'food',  label: 'Ramen & Nudeln',   icon: 'bowl-chopsticks' },
  sushi:      { g: 'food',  label: 'Sushi & Fisch',    icon: 'fish' },
  pizza:      { g: 'food',  label: 'Pizza',            icon: 'pizza' },
  cafe:       { g: 'food',  label: 'Café',             icon: 'coffee' },
  bakery:     { g: 'food',  label: 'Bäckerei',         icon: 'bread' },
  icecream:   { g: 'food',  label: 'Eis',              icon: 'ice-cream' },
  sweets:     { g: 'food',  label: 'Süßes',            icon: 'candy' },
  beer:       { g: 'food',  label: 'Bier & Brauerei',  icon: 'beer' },
  bar:        { g: 'food',  label: 'Bar & Nachtleben', icon: 'glass-cocktail' },
  park:       { g: 'fun',   label: 'Park & Garten',    icon: 'trees' },
  blossom:    { g: 'fun',   label: 'Kirschblüte',      icon: 'cherry' },
  beach:      { g: 'fun',   label: 'Strand',           icon: 'beach' },
  mountain:   { g: 'fun',   label: 'Berg & Gipfel',    icon: 'mountain' },
  hike:       { g: 'fun',   label: 'Wandern',          icon: 'trekking' },
  sunset:     { g: 'fun',   label: 'Sonnenuntergang',  icon: 'sunset-2' },
  pool:       { g: 'fun',   label: 'Baden',            icon: 'swimming' },
  onsen:      { g: 'fun',   label: 'Onsen & Therme',   icon: 'bath' },
  boat:       { g: 'fun',   label: 'Bootstour',        icon: 'sailboat' },
  bike:       { g: 'fun',   label: 'Fahrradverleih',   icon: 'bike' },
  zoo:        { g: 'fun',   label: 'Zoo & Tiere',      icon: 'paw' },
  animalcafe: { g: 'fun',   label: 'Tier-Café',        icon: 'cat' },
  fun:        { g: 'fun',   label: 'Freizeitpark',     icon: 'carousel-horizontal' },
  arcade:     { g: 'fun',   label: 'Arcade-Halle',     icon: 'device-gamepad-2' },
  karaoke:    { g: 'fun',   label: 'Karaoke',          icon: 'microphone-2' },
  theater:    { g: 'fun',   label: 'Theater & Show',   icon: 'masks-theater' },
  concert:    { g: 'fun',   label: 'Konzert',          icon: 'music' },
  festival:   { g: 'fun',   label: 'Fest & Veranstaltung', icon: 'confetti' },
  cinema:     { g: 'fun',   label: 'Kino',             icon: 'movie' },
  stadium:    { g: 'fun',   label: 'Stadion',          icon: 'ball-football' },
  planetarium:{ g: 'fun',   label: 'Planetarium',      icon: 'planet' },
  info:       { g: 'travel', label: 'Touristen-Info',  icon: 'info-square-rounded' },
  station:    { g: 'travel', label: 'Bahnhof',         icon: 'train' },
  airport:    { g: 'travel', label: 'Flughafen',       icon: 'plane' },
  harbor:     { g: 'travel', label: 'Hafen & Fähre',   icon: 'anchor' },
  hotel:      { g: 'travel', label: 'Unterkunft',      icon: 'bed' },
  tickets:    { g: 'travel', label: 'Tickets abholen', icon: 'ticket' },
  atm:        { g: 'travel', label: 'Geldautomat',     icon: 'cash' },
  pharmacy:   { g: 'travel', label: 'Apotheke',        icon: 'pill' },
  parking:    { g: 'travel', label: 'Parken',          icon: 'parking' },
  fuel:       { g: 'travel', label: 'Tankstelle',      icon: 'gas-station' },
  other:      { g: 'travel', label: 'Sonstiges',       icon: 'map-pin' }
};
// Ortsart aus OpenStreetMap (Nominatim „category“/„type“, dazu Zusatzangaben wie religion/cuisine) → passendes Symbol
function osmIcon(cat, type, extra = {}){
  const t = type || '', c = cat || '', rel = extra.religion || '', cui = String(extra.cuisine || '');
  if (t === 'place_of_worship' || t === 'temple' || t === 'shrine') {
    if (rel === 'shinto' || t === 'shrine') return 'shrine';
    if (['buddhist', 'hindu', 'jain', 'sikh', 'taoist'].includes(rel) || t === 'temple') return 'temple';
    return 'church';
  }
  if ((t === 'restaurant' || t === 'fast_food') && /ramen|noodle/.test(cui)) return 'ramen';
  if ((t === 'restaurant' || t === 'fast_food') && /sushi|seafood|fish/.test(cui)) return 'sushi';
  if ((t === 'restaurant' || t === 'fast_food') && /pizza/.test(cui)) return 'pizza';
  if (t === 'cafe' && /cat|animal/.test(cui + String(extra.name || ''))) return 'animalcafe';
  const M = { museum: 'museum', gallery: 'museum', artwork: 'sight', attraction: 'sight', monument: 'sight', memorial: 'sight', ruins: 'sight', archaeological_site: 'sight',
    castle: 'castle', fort: 'castle', palace: 'castle', cathedral: 'church', church: 'church', chapel: 'church', basilica: 'church', mosque: 'church',
    bridge: 'bridge', lighthouse: 'lighthouse', viewpoint: 'view', park: 'park', garden: 'park', nature_reserve: 'park', beach: 'beach', peak: 'mountain', volcano: 'mountain',
    swimming_pool: 'pool', water_park: 'pool', public_bath: 'onsen', hot_spring: 'onsen', spa: 'onsen', zoo: 'zoo', aquarium: 'zoo', theme_park: 'fun', amusement_arcade: 'arcade',
    karaoke_box: 'karaoke', theatre: 'theater', arts_centre: 'theater', music_venue: 'concert', concert_hall: 'concert', cinema: 'cinema', stadium: 'stadium', planetarium: 'planetarium',
    restaurant: 'restaurant', fast_food: 'restaurant', food_court: 'restaurant', cafe: 'cafe', bakery: 'bakery', pastry: 'bakery', ice_cream: 'icecream', confectionery: 'sweets', chocolate: 'sweets',
    brewery: 'beer', biergarten: 'beer', pub: 'beer', bar: 'bar', nightclub: 'bar', supermarket: 'market', convenience: 'market', marketplace: 'bazaar', greengrocer: 'bazaar',
    mall: 'mall', department_store: 'mall', second_hand: 'flea', anime: 'anime', games: 'anime', video_games: 'anime', music: 'records', books: 'books', gift: 'souvenir',
    clothes: 'shop', shoes: 'shop', boutique: 'shop', hotel: 'hotel', hostel: 'hotel', guest_house: 'hotel', apartment: 'hotel', camp_site: 'hotel',
    information: 'info', station: 'station', halt: 'station', aerodrome: 'airport', ferry_terminal: 'harbor', marina: 'harbor', harbour: 'harbor',
    bicycle_rental: 'bike', boat_rental: 'boat', atm: 'atm', bank: 'atm', bureau_de_change: 'atm', pharmacy: 'pharmacy', parking: 'parking', fuel: 'fuel' };
  if (M[t]) return M[t];
  if (c === 'shop') return 'shop';
  if (c === 'historic') return 'sight';
  if (c === 'tourism') return 'sight';
  if (c === 'leisure') return 'park';
  if (c === 'railway') return 'station';
  return null;
}
// Ein Stopp kann mehrere Symbole haben (z. B. Schrein + Gullideckel + Goshuin); das erste ist das Hauptsymbol (Karte)
const stopIcons = s => [...new Set((Array.isArray(s.icons) && s.icons.length ? s.icons : s.icon ? [s.icon] : []).filter(k => STOP_ICONS[k]))];
const setStopIcons = (s, list) => { list = [...new Set(list)].filter(k => STOP_ICONS[k]).slice(0, 8); if (list.length) { s.icons = list; s.icon = list[0]; } else { delete s.icons; delete s.icon; } };
const stopIcon = s => STOP_ICONS[stopIcons(s)[0]]?.icon || null;
// Art der Unterkunft (eigene Auswahl, in Gruppen). Schlüssel bleiben dauerhaft gleich.
const STAY_GROUPS = { hotel: 'Hotels', home: 'Wohnen', local: 'Landestypisch', nature: 'Natur & Outdoor', move: 'Unterwegs & Sonstiges' };
const STAY_KINDS = {
  hotel:     { g: 'hotel', label: 'Hotel',            icon: 'building' },
  boutique:  { g: 'hotel', label: 'Boutique-Hotel',   icon: 'sparkles' },
  luxury:    { g: 'hotel', label: 'Luxushotel',       icon: 'crown' },
  resort:    { g: 'hotel', label: 'Resort',           icon: 'beach' },
  motel:     { g: 'hotel', label: 'Motel',            icon: 'car' },
  capsule:   { g: 'hotel', label: 'Kapselhotel',      icon: 'capsule' },
  hostel:    { g: 'hotel', label: 'Hostel',           icon: 'users-group' },
  apartment: { g: 'home',  label: 'Ferienwohnung',    icon: 'building-community' },
  house:     { g: 'home',  label: 'Ferienhaus',       icon: 'home' },
  villa:     { g: 'home',  label: 'Villa',            icon: 'building-estate' },
  room:      { g: 'home',  label: 'Privatzimmer',     icon: 'door' },
  bnb:       { g: 'home',  label: 'B&B / Pension',    icon: 'coffee' },
  friends:   { g: 'home',  label: 'Bei Freunden',     icon: 'heart-handshake' },
  couch:     { g: 'home',  label: 'Couchsurfing',     icon: 'sofa' },
  swap:      { g: 'home',  label: 'Haustausch',       icon: 'home-move' },
  ryokan:    { g: 'local', label: 'Ryokan / Minshuku', icon: 'building-pavilion' },
  templestay:{ g: 'local', label: 'Tempel / Kloster', icon: 'torii' },
  farm:      { g: 'local', label: 'Agriturismo / Hof', icon: 'tractor' },
  castle:    { g: 'local', label: 'Schlosshotel',     icon: 'building-castle' },
  chalet:    { g: 'nature', label: 'Chalet / Hütte',  icon: 'building-cottage' },
  mountainhut:{ g: 'nature', label: 'Berghütte',      icon: 'mountain' },
  camping:   { g: 'nature', label: 'Camping',         icon: 'tent' },
  glamping:  { g: 'nature', label: 'Glamping',        icon: 'campfire' },
  camper:    { g: 'nature', label: 'Wohnmobil',       icon: 'caravan' },
  treehouse: { g: 'nature', label: 'Baumhaus',        icon: 'tree' },
  bungalow:  { g: 'nature', label: 'Strandbungalow',  icon: 'umbrella' },
  houseboat: { g: 'nature', label: 'Hausboot',        icon: 'sailboat' },
  igloo:     { g: 'nature', label: 'Iglu / Schneehotel', icon: 'snowflake' },
  ship:      { g: 'move',  label: 'Schiff / Fähre',   icon: 'ship' },
  nighttrain:{ g: 'move',  label: 'Nachtzug',         icon: 'train' },
  nightflight:{ g: 'move', label: 'Nachtflug',        icon: 'plane' },
  other:     { g: 'move',  label: 'Sonstiges',        icon: 'bed' }
};
const stayIcon = y => STAY_KINDS[y?.kind]?.icon || 'bed';
// Art aus dem Namen erraten, solange man nichts gewählt hat
function guessStayKind(name){
  const n = String(name || '').toLowerCase();
  const R = [[/kapsel|capsule|cabin hotel|pod hotel/, 'capsule'], [/ryokan|minshuku|旅館|民宿/, 'ryokan'], [/shukubo|宿坊|kloster|monast|abbey|abtei|convent|temple stay|templestay/, 'templestay'],
    [/glamping|safari tent|lodge tent/, 'glamping'], [/baumhaus|treehouse|tree house/, 'treehouse'], [/hausboot|houseboat|house boat|woonboot/, 'houseboat'],
    [/iglu|igloo|ice hotel|eishotel|snow hotel/, 'igloo'], [/berghütte|rifugio|refuge|refugio|alm\b|alpe\b|mountain hut/, 'mountainhut'], [/chalet|hütte|cabin|blockhaus|log house/, 'chalet'],
    [/bungalow|beach hut|strandhütte/, 'bungalow'], [/couchsurfing/, 'couch'], [/haustausch|home ?exchange|house ?swap/, 'swap'],
    [/schloss|castello|château|chateau|castle|burg\b|parador/, 'castle'], [/hostel|jugendherberge|youth hostel|backpacker/, 'hostel'],
    [/agriturismo|bauernhof|farm|masseria|finca|quinta|cortijo/, 'farm'], [/camping|campground|campsite|zeltplatz/, 'camping'], [/wohnmobil|camper|stellplatz|rv park/, 'camper'],
    [/b&b|b & b|bed and breakfast|bed & breakfast|pension|guesthouse|guest house|gästehaus|locanda|affittacamere|chambre d'hôte/, 'bnb'],
    [/privatzimmer|private room|zimmer bei/, 'room'], [/villa/, 'villa'], [/ferienhaus|cottage|casa\b|haus\b|landhaus/, 'house'],
    [/apartment|appartement|aparthotel|ferienwohnung|wohnung|flat|suite|loft|studio|residence|residenza/, 'apartment'],
    [/motel|motor inn/, 'motel'], [/resort|all inclusive|club hotel/, 'resort'], [/boutique|design hotel/, 'boutique'],
    [/luxury|luxus|grand hotel|palace|palazzo|ritz|four seasons|mandarin|kempinski|★★★★★|5\*|5 sterne/, 'luxury'],
    [/fähre|faehre|ferry|schiff|kabine|kreuzfahrt|cruise/, 'ship'], [/nachtzug|nightjet|sleeper|schlafwagen/, 'nighttrain'], [/nachtflug|red.?eye|overnight flight/, 'nightflight'],
    [/hotel|inn\b|albergo|hôtel|hostal|ryokan/, 'hotel']];
  return R.find(([re]) => re.test(n))?.[1] || null;
}

// ---------- Öffnungszeiten ----------
// s.hours = { days: [Mo..So] je [[von, bis], …] (leer = geschlossen), raw: OSM-Text, src: 'osm' | '' }
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const OSM_WD = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
// OSM-Format wie „Mo-Fr 09:00-18:00; Sa 10:00-14:00; Su off“ → 7 Tage. Unklares (Saisonzeiten, Feiertage) → partial.
const OSM_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// ref = Datum (Date), für das Saisonzeiten („Mar 29-Sep 30 08:30-19:15“) ausgewählt werden – i. d. R. der Besuchstag
function parseOsmHours(raw, ref = new Date()){
  const days = Array.from({ length: 7 }, () => null);
  let partial = false, season = '';
  const txt = String(raw || '').trim();
  if (!txt) return null;
  if (/^24\/7$/.test(txt)) return { days: days.map(() => [['00:00', '24:00']]), partial: false };
  const md = (m, d) => m * 100 + d, refMd = md(ref.getMonth() + 1, ref.getDate());
  for (let rule of txt.split(/\s*;\s*|\s*\|\|\s*/)) {
    rule = rule.trim(); if (!rule) continue;
    // Saison/Datum vorne: „Mar 29-Sep 30 …“, „Apr-Oct …“, „Dec 25 off“
    const sm = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s+(\d{1,2}))?(?:\s*-\s*(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)?\s*(\d{1,2})?)?\s*:?\s+(.*)$/.exec(rule);
    if (sm) {
      const m1 = OSM_MON.indexOf(sm[1]) + 1, d1 = sm[2] ? +sm[2] : 1;
      const single = sm[2] && !sm[3] && !sm[4];                       // einzelner Tag, z. B. Feiertag
      if (single) { partial = true; continue; }
      const m2 = sm[3] ? OSM_MON.indexOf(sm[3]) + 1 : m1, d2 = sm[4] ? +sm[4] : (sm[3] || !sm[2] ? 31 : d1);
      const a = md(m1, d1), b = md(m2, d2);
      const inside = a <= b ? refMd >= a && refMd <= b : refMd >= a || refMd <= b;
      partial = true;
      if (!inside) continue;
      season = `${String(d1).padStart(2, '0')}.${String(m1).padStart(2, '0')}. – ${String(Math.min(d2, 31)).padStart(2, '0')}.${String(m2).padStart(2, '0')}.`;
      rule = sm[5].trim();
    }
    if (/^(PH|SH)\b/.test(rule) || /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week|easter|sunrise|sunset)\b/i.test(rule)) { partial = true; continue; }
    const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?(?:,PH)?\s*(.*)$/.exec(rule);
    if (!m) { partial = true; continue; }
    const sel = new Set();
    if (m[1]) m[1].split(',').forEach(part => {
      const [a, b] = part.split('-').map(x => OSM_WD.indexOf(x));
      if (a < 0) return;
      if (b == null || b < 0) sel.add(a); else for (let i = a; ; i = (i + 1) % 7) { sel.add(i); if (i === b) break; }
    }); else for (let i = 0; i < 7; i++) sel.add(i);
    const tp = m[2].replace(/"[^"]*"/g, '').trim();
    let ranges;
    if (/^(off|closed)$/i.test(tp)) ranges = [];
    else {
      ranges = [];
      for (const r of tp.split(/\s*,\s*/)) {
        const t = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})\+?$/.exec(r);
        if (!t) { partial = true; ranges = null; break; }
        ranges.push([`${t[1].padStart(2, '0')}:${t[2]}`, `${t[3].padStart(2, '0')}:${t[4]}`]);
      }
      if (!ranges) continue;
    }
    sel.forEach(i => days[i] = ranges.slice(0, 2));
  }
  if (days.every(d => d === null)) return null;
  return { days: days.map(d => d || []), partial, season };          // nicht genannte Tage = geschlossen (OSM-Regel)
}
const fmtT = t => t.replace(/^0(\d)/, '$1').replace(/:00$/, '');
const dayHoursText = r => !r?.length ? 'geschlossen' : r.map(([a, b]) => `${fmtT(a)}–${fmtT(b)}`).join(', ') + ' Uhr';
// Wochentag (0 = Mo) für den Besuchstag des Stopps, sonst heute
function visitDate(s){
  const n = days().length, d = n ? effDay(s, n) : '';
  return d ? new Date(addDaysIso(state.start, d - 1) + 'T12:00') : (state.start ? new Date(state.start + 'T12:00') : new Date());
}
const visitWeekday = s => (visitDate(s).getDay() + 6) % 7;
function hoursChip(s){
  if (!s.hours?.days) return { html: `${ti('clock')}<span>Öffnungszeiten</span>`, cls: '' };
  const w = visitWeekday(s), r = s.hours.days[w];
  return { html: `${ti('clock')}<span>${WD[w]} ${dayHoursText(r)}</span>`, cls: r?.length ? ' set' : ' closed' };
}

// Symbol wählen (kleines Auswahlfeld am Knopf)
function openIconPicker(btn, s, opts = {}){
  const multi = !!opts.multi, chosen = () => multi ? stopIcons(s) : (s.icon ? [s.icon] : []);
  closeModePicker();
  const menu = document.createElement('div');
  menu.className = 'mode-pick icon-pick'; menu.id = 'modePick';
  menu.innerHTML = `<div class="wp-h">Was ist „${esc(s.name)}“?${multi ? ' – mehrere möglich' : ''}</div>
    ${multi ? '<div class="ip-chosen"></div>' : ''}
    <div class="ip-search">${ti('search')}<input type="search" placeholder="Symbol suchen, z. B. Tempel" aria-label="Symbol suchen"></div>`
    + Object.entries(ICON_GROUPS).map(([g, gl]) => `<div class="wp-h ip-g" data-g="${g}">${gl}</div>` + Object.entries(STOP_ICONS).filter(([, v]) => v.g === g).map(([k, v]) =>
      `<button type="button" data-k="${k}" data-g="${g}" data-q="${esc((v.label + ' ' + k).toLowerCase())}" class="${chosen().includes(k) ? 'on' : ''}">${ti(v.icon)}<span>${v.label}</span></button>`).join('')).join('')
    + `<div class="ip-none" hidden>Nichts gefunden – „Sonstiges“ passt immer.</div>`
    + `<div class="ip-foot">${chosen().length || !multi ? `<button type="button" data-k="" class="ip-clear">${ti('x')}<span>Kein Symbol</span></button>` : ''}${multi ? `<button type="button" class="primary ip-done">${ti('check')}<span>Fertig</span></button>` : ''}</div>`;
  if (!chosen().length && !multi) menu.querySelector('.ip-clear')?.remove();
  document.body.appendChild(menu);
  // Mehrfachauswahl: gewählte Symbole oben als Chips (erstes = Hauptsymbol auf der Karte)
  const showChosen = () => {
    const box = menu.querySelector('.ip-chosen'); if (!box) return;
    const l = chosen();
    box.innerHTML = l.length ? l.map((k, i) => `<span class="ipc${i ? '' : ' main'}" title="${i ? 'Antippen = als Hauptsymbol setzen' : 'Hauptsymbol (auf der Karte)'}" data-k="${k}">${ti(STOP_ICONS[k].icon)}${esc(STOP_ICONS[k].label)}${i ? '' : ' ★'}</span>`).join('') : '<span class="ipc-none">Noch kein Symbol gewählt – tippe mehrere an.</span>';
    box.querySelectorAll('.ipc[data-k]').forEach(c => c.onclick = () => { const k = c.dataset.k; setStopIcons(s, [k, ...chosen().filter(x => x !== k)]); save(); render(); showChosen(); });
    menu.querySelectorAll('button[data-q]').forEach(b => b.classList.toggle('on', l.includes(b.dataset.k)));
  };
  showChosen();
  menu.querySelector('.ip-done')?.addEventListener('click', () => closeModePicker());
  // Suchfeld: Symbole filtern, leere Gruppen ausblenden
  const si = menu.querySelector('.ip-search input');
  si.oninput = () => {
    const q = si.value.trim().toLowerCase();
    menu.querySelectorAll('button[data-q]').forEach(b => b.hidden = !!q && !b.dataset.q.includes(q));
    menu.querySelectorAll('.ip-g').forEach(h => h.hidden = ![...menu.querySelectorAll(`button[data-g="${h.dataset.g}"]`)].some(b => !b.hidden));
    menu.querySelector('.ip-none').hidden = [...menu.querySelectorAll('button[data-q]')].some(b => !b.hidden);
  };
  si.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); [...menu.querySelectorAll('button[data-q]')].find(b => !b.hidden)?.click(); } if (e.key === 'Escape') closeModePicker(); };
  if (matchMedia('(hover:hover)').matches) setTimeout(() => si.focus(), 30);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left)) + 'px';
  menu.style.top = (r.bottom + 6 + menu.offsetHeight > innerHeight ? Math.max(8, r.top - menu.offsetHeight - 6) : r.bottom + 6) + 'px';
  menu.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k;
    if (multi) {
      if (!k) setStopIcons(s, []);
      else { const l = chosen(); setStopIcons(s, l.includes(k) ? l.filter(x => x !== k) : [...l, k]); }
      save(); render(); showChosen();
      return;
    }
    if (k) s.icon = k; else delete s.icon;
    closeModePicker(); save(); render();
  });
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}

// Notiz-Fenster
let noteStop = null;
let notePh = [], notePending = null;
const NOTE_PH_MAX = 12;
async function renderNotePhotos(){
  const box = $('#notePhotos'), list = notePh.slice();
  box.innerHTML = list.map((id, k) => `<div class="np-th" data-k="${k}"><img alt=""><button type="button" class="x" title="${L2('Foto entfernen', 'Remove photo')}" aria-label="${L2('Foto entfernen', 'Remove photo')}">${ti('x')}</button></div>`).join('')
    + (list.length < NOTE_PH_MAX ? `<label class="np-add" title="${L2('Fotos hinzufügen', 'Add photos')}">${ti('camera-plus')}<span>${L2('Foto', 'Photo')}</span><input type="file" accept="image/*" multiple hidden></label>` : '');
  box.querySelectorAll('.np-th').forEach(async el => {
    const k = +el.dataset.k, u = await photoUrl(list[k]);
    if (u) el.querySelector('img').src = u; else el.classList.add('missing');
    el.querySelector('img').onclick = () => openNotePhotos(notePh, k);
    el.querySelector('.x').onclick = () => { notePh.splice(k, 1); renderNotePhotos(); };
  });
  const inp = box.querySelector('.np-add input');
  if (inp) inp.onchange = e => {
    const files = [...e.target.files].slice(0, NOTE_PH_MAX - notePh.length); e.target.value = '';
    if (!files.length) return;
    const add = box.querySelector('.np-add'); add.classList.add('busy'); add.querySelector('span').textContent = '…';
    const run = (async () => {
      let bad = 0;
      for (const f of files) {
        try { const blob = await shrinkImage(f), id = uid(); await idb.set('ph-' + id, blob); photoUrls[id] = URL.createObjectURL(blob); notePh.push(id); }
        catch { bad++; }
      }
      return bad;
    })();
    notePending = Promise.all([notePending, run]);
    run.then(bad => {
      if (bad) toast(L2('Ein Foto ließ sich nicht öffnen (z. B. HEIC – in der Kamera „Kompatibel/JPEG“ wählen).', 'A photo could not be opened (e.g. HEIC – choose “Most compatible/JPEG” in the camera).'), true);
      renderNotePhotos();
    });
  };
}
// Fotos groß ansehen (Wischen bzw. Pfeiltasten)
let npList = [], npK = 0;
async function npShow(){
  const id = npList[npK]; $('#npImg').src = (await photoUrl(id)) || '';
  $('#npCount').textContent = npList.length > 1 ? `${npK + 1} / ${npList.length}` : '';
  $('#npPrev').hidden = $('#npNext').hidden = npList.length < 2;
}
function openNotePhotos(list, k = 0){ if (!list?.length) return; npList = list.slice(); npK = k; $('#npView').hidden = false; npShow(); }
const npStep = d => { npK = (npK + d + npList.length) % npList.length; npShow(); };
$('#npPrev').onclick = () => npStep(-1);
$('#npNext').onclick = () => npStep(1);
$('#npClose').onclick = () => { $('#npView').hidden = true; };
$('#npView').onclick = e => { if (e.target.id === 'npView') $('#npView').hidden = true; };
addEventListener('keydown', e => { if ($('#npView').hidden) return; if (e.key === 'Escape') $('#npView').hidden = true; if (e.key === 'ArrowLeft') npStep(-1); if (e.key === 'ArrowRight') npStep(1); });
{ let x0 = null; $('#npView').addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  $('#npView').addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50 && npList.length > 1) npStep(dx < 0 ? 1 : -1); }); }
// Kleine Vorschaubilder unter der Notiz eines Stopps bzw. Orts
function notePhotoStrip(wrap, s){
  const row = wrap.querySelector('.np-strip'); if (!row) return;
  const l = s.photos || [];
  row.hidden = !l.length;
  row.innerHTML = l.slice(0, 6).map((id, k) => `<button type="button" class="np-mini" data-k="${k}" aria-label="${L2('Foto ansehen', 'View photo')}"><img alt=""></button>`).join('') + (l.length > 6 ? `<button type="button" class="np-mini more" data-k="6">+${l.length - 6}</button>` : '');
  row.querySelectorAll('.np-mini').forEach(async b => {
    const k = +b.dataset.k; b.onclick = () => openNotePhotos(l, k);
    const img = b.querySelector('img'); if (img) { const u = await photoUrl(l[k]); if (u) img.src = u; else b.classList.add('missing'); }
  });
}
function openNote(s){
  noteStop = s;
  notePh = (s.photos || []).slice(); notePending = null; renderNotePhotos();
  $('#noteFor').textContent = s.name;
  $('#noteText').value = s.note || '';
  $('#noteDlg').hidden = false;
  setTimeout(() => { const t = $('#noteText'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }, 50);
}
const closeNote = () => { $('#noteDlg').hidden = true; noteStop = null; };
$('#noteMic').onclick = e => dictate(e.currentTarget, appendTo($('#noteText')));
$('#noteSave').onclick = async () => {
  if (notePending) { const b = $('#noteSave'); b.disabled = true; try { await notePending; } catch {} b.disabled = false; notePending = null; }
  if (noteStop) { noteStop.note = $('#noteText').value.trim(); if (notePh.length) noteStop.photos = notePh.slice(); else delete noteStop.photos; save(); render(); }
  closeNote();
};
$('#noteDel').onclick = () => { $('#noteText').value = ''; $('#noteText').focus(); };
$('#noteClose').onclick = closeNote;
$('#noteDlg').onclick = e => { if (e.target.id === 'noteDlg') closeNote(); };
$('#noteText').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) $('#noteSave').click(); if (e.key === 'Escape') closeNote(); };

// Öffnungszeiten-Fenster: Mo–So vorbereitet, je Tag bis zu 2 Zeiträume (z. B. Mittagspause)
let hoursStop = null, ohDraft = null, ohRaw = '', ohSrc = '';
function renderOhGrid(){
  const g = $('#ohGrid'); g.innerHTML = '';
  ohDraft.forEach((r, i) => {
    const closed = r.closed;
    const row = (k, a, b) => `<div class="oh-row${closed ? ' closed' : ''}${k ? ' second' : ''}" data-i="${i}" data-k="${k}">
      <b>${WD[i]}</b><input type="time" class="f" value="${a || ''}" aria-label="${WD[i]} ab"><span class="dash">–</span><input type="time" class="t" value="${b || ''}" aria-label="${WD[i]} bis">
      ${k ? `<button type="button" class="plus rm" title="Zweiten Zeitraum entfernen" aria-label="Zweiten Zeitraum entfernen">${ti('minus')}</button><span></span>`
          : `<button type="button" class="plus add" title="Zweiten Zeitraum (z. B. nach der Mittagspause)" aria-label="Zweiten Zeitraum hinzufügen" ${r.r.length > 1 ? 'style="visibility:hidden"' : ''}>${ti('plus')}</button>
             <label class="check"><input type="checkbox" class="cl" ${closed ? 'checked' : ''}> zu</label>`}</div>`;
    g.insertAdjacentHTML('beforeend', row(0, r.r[0]?.[0], r.r[0]?.[1]) + (r.r.length > 1 && !closed ? row(1, r.r[1][0], r.r[1][1]) : ''));
  });
  g.querySelectorAll('.oh-row').forEach(el => {
    const i = +el.dataset.i, k = +el.dataset.k;
    el.querySelector('.f').onchange = e => { (ohDraft[i].r[k] ||= ['', ''])[0] = e.target.value; };
    el.querySelector('.t').onchange = e => { (ohDraft[i].r[k] ||= ['', ''])[1] = e.target.value; };
    el.querySelector('.cl')?.addEventListener('change', e => { ohDraft[i].closed = e.target.checked; renderOhGrid(); });
    el.querySelector('.add')?.addEventListener('click', () => { ohDraft[i].r[0] ||= ['', '']; ohDraft[i].r[1] = ['', '']; renderOhGrid(); });
    el.querySelector('.rm')?.addEventListener('click', () => { ohDraft[i].r.length = 1; renderOhGrid(); });
  });
}
function setOhInfo(){
  $('#ohInfo').innerHTML = ohSrc === 'osm' ? `${ti('circle-check')} Aus OpenStreetMap übernommen – ohne Gewähr, vor Ort ggf. abweichend (z. B. Feiertage).${ohRaw ? `<br><code>${esc(ohRaw)}</code>` : ''}` : 'Sucht die Zeiten in OpenStreetMap. Nicht gefunden? Einfach selbst eintragen.';
}
function openHours(s){
  hoursStop = s;
  const d = s.hours?.days;
  ohDraft = WD.map((_, i) => ({ r: d ? (d[i] || []).map(x => x.slice()) : [], closed: d ? !(d[i] || []).length : false }));
  ohDraft.forEach(x => { if (!x.r.length) x.r = [['', '']]; });
  ohRaw = s.hours?.raw || ''; ohSrc = s.hours?.src || '';
  $('#hoursFor').textContent = s.name;
  $('#ohErr').textContent = '';
  $('#ohDel').hidden = !s.hours;
  setOhInfo(); renderOhGrid();
  $('#hoursDlg').hidden = false;
}
const closeHours = () => { $('#hoursDlg').hidden = true; hoursStop = null; };
$('#ohClose').onclick = closeHours;
$('#hoursDlg').onclick = e => { if (e.target.id === 'hoursDlg') closeHours(); };
$('#ohCopy').onclick = () => { const m = ohDraft[0]; ohDraft = ohDraft.map(() => ({ r: m.r.map(x => x.slice()), closed: m.closed })); ohSrc = ''; setOhInfo(); renderOhGrid(); };
$('#ohDel').onclick = () => { if (!hoursStop) return; delete hoursStop.hours; save(); render(); closeHours(); };
$('#ohSave').onclick = () => {
  const out = [];
  for (const [i, x] of ohDraft.entries()) {
    if (x.closed) { out.push([]); continue; }
    const r = x.r.filter(([a, b]) => a || b);
    for (const [a, b] of r) if (!a || !b) { $('#ohErr').textContent = `${WD[i]}: bitte „ab“ und „bis“ ausfüllen – oder „zu“ ankreuzen.`; return; }
    out.push(r.map(([a, b]) => [a, b === '00:00' ? '24:00' : b]));
  }
  // nichts eingetragen und nichts geschlossen → als „keine Angabe“ behandeln
  if (out.every((r, i) => !r.length && !ohDraft[i].closed)) { delete hoursStop.hours; }
  else if (out.some((r, i) => !r.length && !ohDraft[i].closed)) { $('#ohErr').textContent = 'Bitte für jeden Tag Zeiten eintragen oder „zu“ ankreuzen (oder „Montag für alle Tage übernehmen“).'; return; }
  else hoursStop.hours = { days: out, raw: ohSrc === 'osm' ? ohRaw : '', src: ohSrc };
  save(); render(); closeHours();
};
// Automatisch: Ort mit Öffnungszeiten in OpenStreetMap (Overpass) in der Nähe suchen, Name möglichst passend
const normName = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
async function fetchOsmHours(s){
  // 1. Nominatim (zuverlässig): Ort per Name im Umkreis suchen + Objekt genau am Punkt – jeweils mit „extratags“ (enthält opening_hours)
  const r = .008, vb = [s.lon - r, s.lat + r, s.lon + r, s.lat - r].join(','), toEl = x => ({ tags: { ...(x.namedetails || {}), name: x.namedetails?.name || x.name || '', opening_hours: x.extratags.opening_hours }, lat: +x.lat, lon: +x.lon });
  let els = [], nomOk = false;
  for (const q of [...new Set([s.name, s.local, s.localMt].filter(Boolean))]) {
    try { const d = await (await fetch(`${NOM}/search?format=jsonv2&limit=8&extratags=1&namedetails=1&bounded=1&viewbox=${vb}&q=${encodeURIComponent(q)}`)).json(); nomOk = true; els.push(...d.filter(x => x.extratags?.opening_hours).map(toEl)); } catch {}
    if (els.length) break;
  }
  try { const d = await (await fetch(`${NOM}/reverse?format=jsonv2&zoom=18&extratags=1&namedetails=1&lat=${s.lat}&lon=${s.lon}`)).json(); nomOk = true; if (d?.extratags?.opening_hours) els.push(toEl(d)); } catch {}
  // 2. Nur wenn Nominatim nichts kennt: Overpass (alles mit Öffnungszeiten im Umkreis von 150 m). Die Server sind oft überlastet –
  //    Fehlerseiten (z. B. „at capacity“ oder HTML statt JSON) werden erkannt und übersprungen.
  if (!els.length) {
    const q = `[out:json][timeout:15];nwr(around:150,${s.lat.toFixed(6)},${s.lon.toFixed(6)})["opening_hours"];out tags center 40;`;
    for (const url of ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']) {
      try {
        const c = new AbortController(), tm = setTimeout(() => c.abort(), 12000);
        const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: c.signal });
        clearTimeout(tm);
        if (!res.ok) continue;
        const txt = await res.text(); if (!txt.trim().startsWith('{')) continue;
        els = JSON.parse(txt).elements || []; nomOk = true; break;
      } catch {}
    }
  }
  if (!els.length && !nomOk) throw new Error('keine Verbindung');
  const want = normName(s.name), words = want.split(' ').filter(w => w.length > 2);
  const dist = e => { const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon; return la == null ? 1e9 : kmBetween(s, { lat: la, lon: lo }) * 1000; };
  const score = e => {
    const names = Object.entries(e.tags || {}).filter(([k]) => k === 'name' || k.startsWith('name:') || k === 'alt_name' || k === 'official_name').map(([, v]) => normName(v));
    let best = 0;
    for (const nm of names) {
      if (!nm) continue;
      if (nm === want) best = Math.max(best, 100);
      else if (nm.includes(want) || want.includes(nm)) best = Math.max(best, 70);
      else { const hit = words.filter(w => nm.includes(w)).length; if (hit) best = Math.max(best, 30 + 30 * hit / words.length); }
    }
    return best - dist(e) / 15;
  };
  const ranked = els.map(e => ({ e, sc: score(e), d: dist(e) })).sort((a, b) => b.sc - a.sc);
  const pick = ranked.find(x => x.sc > 20) || (ranked.length === 1 && ranked[0].d < 40 ? ranked[0] : null);
  return pick ? { raw: pick.e.tags.opening_hours, name: pick.e.tags.name || '' } : null;
}
$('#ohAuto').onclick = async () => {
  const s = hoursStop; if (!s) return;
  const b = $('#ohAuto'); b.disabled = true; $('#ohInfo').textContent = 'Suche in OpenStreetMap …';
  try {
    const f = await fetchOsmHours(s);
    if (hoursStop !== s) return;
    if (!f) { $('#ohInfo').textContent = 'Für diesen Ort sind in OpenStreetMap keine Öffnungszeiten hinterlegt – bitte selbst eintragen.'; return; }
    const p = parseOsmHours(f.raw, visitDate(s));
    if (!p) { ohRaw = f.raw; $('#ohInfo').innerHTML = `Gefunden, aber in einem Format, das ich nicht in Tage aufteilen kann:<br><code>${esc(f.raw)}</code><br>Bitte danach selbst eintragen.`; return; }
    ohDraft = p.days.map(r => ({ r: r.length ? r.map(x => x.slice()) : [['', '']], closed: !r.length }));
    ohRaw = f.raw; ohSrc = 'osm';
    setOhInfo();
    if (f.name && normName(f.name) !== normName(s.name)) $('#ohInfo').insertAdjacentHTML('afterbegin', `Gefunden für „${esc(f.name)}“. `);
    if (p.season) $('#ohInfo').insertAdjacentHTML('beforeend', `<br><b style="color:var(--gold2)">Saisonzeiten: eingetragen sind die Zeiten für ${p.season}, passend zu deinem Besuchstag ${visitDate(s).toLocaleDateString(LOC, { day: '2-digit', month: '2-digit', year: 'numeric' })}.</b>`);
    if (p.partial) $('#ohInfo').insertAdjacentHTML('beforeend', '<br>Achtung: Es gibt Sonderzeiten (Saison/Feiertage) – bitte prüfen.');
    renderOhGrid();
  } catch { $('#ohInfo').textContent = 'Die Suche hat nicht geklappt – Internetverbindung? Später noch einmal versuchen.'; }
  finally { b.disabled = false; }
};

// Notiz-Knopf eines Stopps/Orts (mit Zahl der Fotos)
const noteChip = s => { const t = s.note?.trim(), n = s.photos?.length || 0;
  return `<button type="button" class="chip nbtn${t || n ? ' set' : ''}" title="${t ? esc(s.note) : 'Notiz eintragen'}">${ti('notes')}<span>${t ? esc(t.split('\n')[0]) : n ? L2('Fotos', 'Photos') : 'Notiz'}</span>${n ? `<em class="np-n">${ti('photo')}${n}</em>` : ''}</button>`; };
// Diese Angaben wandern beim Verschieben zwischen Reiseplan und Merkliste mit
const placeCarry = x => {
  const o = {};
  for (const k of ['icon', 'icons', 'hours', 'local', 'trans', 'localMt', 'wiki']) if (x[k] != null && x[k] !== '') o[k] = JSON.parse(JSON.stringify(x[k]));
  if (typeof x.trans === 'string') o.trans = x.trans;
  if (x.videos?.length) o.videos = JSON.parse(JSON.stringify(x.videos));
  if (x.photos?.length) o.photos = x.photos.slice();
  return o;
};
function stopCard(s, num, ds, color){
  const n = ds.length;
  const wrap = document.createElement('div');
  wrap.dataset.id = s.id;
  wrap.style.setProperty('--c', color);
  wrap.innerHTML = `
    <div class="stop">
      <div class="stop-top">
        <span class="handle" title="Ziehen zum Sortieren oder auf einen anderen Tag">${ti('grip-vertical')}</span>
        <button type="button" class="sicon${stopIcons(s).length ? ' set' : ''}${stopIcons(s).length > 1 ? ' multi' : ''}" title="${stopIcons(s).length ? esc(stopIcons(s).map(k => STOP_ICONS[k].label).join(', ')) + ' – Symbole ändern' : 'Symbole wählen (Museum, Schrein, Gullideckel …)'}" aria-label="Symbole wählen">${stopIcons(s).length ? stopIcons(s).slice(0, 3).map(k => ti(STOP_ICONS[k].icon)).join('') + (stopIcons(s).length > 3 ? `<em>+${stopIcons(s).length - 3}</em>` : '') : ti('category-plus')}</button>
        <span class="num">${num ?? '☆'}</span>
        <input class="name" value="${esc(s.name)}" aria-label="Name">
        <button class="del" title="Entfernen" aria-label="Entfernen">${ti('x')}</button>
      </div>
      <div class="tr-line" data-tr="${s.id}"${transLine(s) ? '' : ' hidden'}>${transLine(s)}</div>
      <div class="row stop-row">
        ${n ? `<select class="daysel" aria-label="Tag"><option value="idea">→ Merkliste</option><option value="" ${effDay(s, n) ? '' : 'selected'}>Ohne Tag</option>${ds.map(d => `<option value="${d.i}" ${effDay(s, n) === d.i ? 'selected' : ''}>${d.label} · ${d.date.replace(/\.$/, '')}</option>`).join('')}</select>` : ''}
        ${noteChip(s)}
        <button type="button" class="chip hbtn${hoursChip(s).cls}" title="Öffnungszeiten">${hoursChip(s).html}</button>
        ${n && effDay(s, n) ? `<button type="button" class="chip tbtn" data-sid="${s.id}" title="Ankunft und Aufenthalt planen">${ti('calendar-time')}<span>Zeit</span></button>` : ''}
      </div>
      <div class="np-strip" hidden></div>
      <div class="actions">
        <button class="show" title="Auf der Karte zeigen">${ti('focus-2', 'Zeigen')}</button>
        <button class="guide-btn" title="Reiseführer: Infos, Fotos und Sehenswertes in der Nähe">${ti('book-2', 'Infos')}</button>
        <a class="btn" target="_blank" rel="noopener" title="In Google Maps öffnen" href="https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}">${ti('brand-google-maps', 'Maps')}</a>
        <a class="btn" target="_blank" rel="noopener" title="TikTok-Videos zu diesem Ort suchen" href="https://www.tiktok.com/search?q=${encodeURIComponent(s.name)}">${ti('brand-tiktok', 'Suchen')}</a>
        <button class="tt-add tt" title="TikTok-Video an diesen Ort heften">${ti('video-plus', 'Video')}</button>
      </div>
      <div class="vids"></div>
      <div class="addvid" hidden>
        <input placeholder="TikTok-Link hier einfügen …" inputmode="url">
        <button class="primary">Anheften</button>
      </div>
      <div class="vid-err"></div>
    </div>
    <div class="leg" data-leg="${s.id}"></div>`;
  wrap.querySelector('.name').onchange = e => { s.name = e.target.value; if (!s.local) { delete s.trans; delete s.localMt; } save(); render(); };
  wrap.querySelector('.nbtn').onclick = () => openNote(s);
  notePhotoStrip(wrap, s);
  wrap.querySelector('.hbtn').onclick = () => openHours(s);
  wrap.querySelector('.tbtn')?.addEventListener('click', e => openTimePicker(e.currentTarget, s));
  wrap.querySelector('.sicon').onclick = e => openIconPicker(e.currentTarget, s, { multi: true });
  // Hervorheben auf der Karte: Maus darüber (PC) bzw. Antippen der Karte (Handy)
  const card = wrap.querySelector('.stop');
  card.addEventListener('mouseenter', () => highlightStop(s.id, true));
  card.addEventListener('mouseleave', () => highlightStop(s.id, false));
  card.addEventListener('click', e => {
    if (e.target.closest('button,a,input,select,textarea,.handle,.vid')) return;
    highlightStop(s.id, true, true);
    marqueeCard(card);
  });
  const daySel = wrap.querySelector('.daysel');
  if (daySel) daySel.onchange = e => {
    if (e.target.value === 'idea') {
      if (s.time && !confirm(L2(`„${s.name}“ auf die Merkliste verschieben? Die geplante Uhrzeit geht dabei verloren.`, `Move “${s.name}” to the wishlist? The planned time will be lost.`))) { e.target.value = effDay(s, days().length) || ''; return; }
      state.stops = state.stops.filter(x => x !== s);
      (state.ideas ||= []).unshift({ id: uid(), name: s.name, note: s.note || '', lat: s.lat, lon: s.lon, ...placeCarry(s), done: false });
      save(); render(); renderIdeas(); updateRail();
      toast(`„${s.name}“ ist jetzt auf der Merkliste.`, false, { label: 'Merkliste', fn: () => showPane('ideas') });
      return;
    }
    s.day = e.target.value === '' ? '' : +e.target.value;
    // ans Ende des neuen Tages setzen
    state.stops = state.stops.filter(x => x !== s).concat(s);
    save(); render();
  };
  wrap.querySelector('.del').onclick = () => { state.stops = state.stops.filter(x => x.id !== s.id); save(); render(); };
  wrap.querySelector('.show').onclick = () => map.flyTo([s.lat, s.lon], 15);
  wrap.querySelector('.guide-btn').onclick = () => openGuide(s);

  bindVideos(wrap, s);
  return wrap;
}

// Angeheftete TikTok-Videos (Stopps und Orte der Merkliste)
function bindVideos(wrap, s){
  // Angeheftete Videos
  const vids = wrap.querySelector('.vids');
  (s.videos || []).forEach((v, i) => {
    const tile = document.createElement('div');
    tile.className = 'vid';
    tile.title = [v.author && '@' + v.author, v.title].filter(Boolean).join(' · ') || v.url;
    tile.innerHTML = `${v.thumb ? `<img alt="" loading="lazy" src="${esc(v.thumb)}">` : ''}<span class="play">${ti('player-play')}</span>
      <span class="cap">${esc(v.author ? '@' + v.author : (v.title || 'TikTok'))}</span><button class="x" title="Video entfernen" aria-label="Video entfernen">${ti('x')}</button>`;
    const img = tile.querySelector('img');
    if (img) img.onerror = () => { img.remove(); refreshThumb(v); };
    tile.onclick = e => {
      if (e.target.closest('.x')) { s.videos.splice(i, 1); save(); render(); return; }
      openVideo(v);
    };
    vids.appendChild(tile);
  });

  // Video anheften
  const box = wrap.querySelector('.addvid'), inp = box.querySelector('input'), ok = box.querySelector('button'), err = wrap.querySelector('.vid-err');
  wrap.querySelector('.tt-add').onclick = () => {
    if (pendingVideo) {                       // wartendes Video aus der Suche direkt hier anheften
      const v = pendingVideo; pendingVideo = null; renderPending();
      if (!attachVideo(s, v)) err.textContent = 'Dieses Video hängt hier schon.';
      render(); return;
    }
    box.hidden = !box.hidden; err.textContent = '';
    if (!box.hidden) inp.focus();
  };
  const submit = async () => {
    const u = inp.value.trim();
    if (!isTikTok(u)) { err.textContent = 'Das ist kein TikTok-Link (er muss mit https://…tiktok.com/ beginnen).'; return; }
    ok.disabled = true; ok.textContent = 'Lade …';
    const v = await tiktokMeta(u);
    if (!attachVideo(s, v)) { ok.disabled = false; ok.textContent = 'Anheften'; err.textContent = 'Dieses Video hängt hier schon.'; return; }
    render();
  };
  ok.onclick = submit;
  inp.onkeydown = e => { if (e.key === 'Enter') submit(); };
  inp.onpaste = () => setTimeout(() => { if (isTikTok(inp.value)) submit(); }, 0);
}

function onDrop(){
  const byId = Object.fromEntries(state.stops.map(s => [s.id, s]));
  const order = [];
  document.querySelectorAll('.day-list').forEach(l => {
    [...l.children].forEach(el => {
      const s = byId[el.dataset.id]; if (!s) return;
      if (l.dataset.day !== 'all') s.day = l.dataset.day === '' ? '' : +l.dataset.day;
      order.push(s);
    });
  });
  state.stops = order;
  save();
  setTimeout(render, 0); // Sortable erst fertig werden lassen
}

// ---------- Route ----------
const km = m => `${(m / 1000).toLocaleString(LOC, { maximumFractionDigits: m < 10000 ? 1 : 0 })} km`;
const dur = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h} Std ${m} Min` : `${m} Min`; };

const durShort = s => { const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60); return h ? `${h}:${String(m).padStart(2, '0')} h` : `${m} min`; };

function scheduleRoute(){ clearTimeout(routeTimer); routeTimer = setTimeout(drawRoute, 400); }

// ---------- Verkehrsmittel ----------
// Das Verkehrsmittel gehört zum Weg *zu* einem Stopp (gespeichert am Ziel-Stopp als s.mode).
// Auto und Fußweg: echte Routen von routing.openstreetmap.de. Bus: Straßenroute, Zeit geschätzt.
// Bahn und Flugzeug: kein freier Fahrplandienst – Strecke und Zeit geschätzt, mit Link zu Google.
const MODES = {
  car:   { label: 'Auto',     icon: 'car',   router: 'car',  line: null },
  walk:  { label: 'Zu Fuß',   icon: 'walk',  router: 'foot', line: '1 9', weight: 5, cap: 'round' },
  bus:   { label: 'Bus',      icon: 'bus',   router: 'car',  line: '12 7', factor: 1.5 },
  train: { label: 'Bahn',     icon: 'train', router: null,   line: '16 6 3 6', speed: 100, detour: 1.25 },
  plane: { label: 'Flugzeug', icon: 'plane', router: null,   line: '3 10', weight: 3, speed: 750, extra: 45 * 60 }
};
const legMode = s => MODES[s.mode] ? s.mode : (MODES[state.mode] ? state.mode : 'car');
const airDist = (a, b) => {                       // Luftlinie in Metern
  const R = 6371e3, r = x => x * Math.PI / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
// Flugbogen: leicht gekrümmte Linie zwischen zwei Orten
function arc(a, b){
  const pts = [], dx = b.lon - a.lon, dy = b.lat - a.lat, bend = 0.18;
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const k = 4 * t * (1 - t) * bend;
    pts.push([a.lat + dy * t + dx * k, a.lon + dx * t - dy * k]);
  }
  return pts;
}
const placeLL = s => `${s.lat.toFixed(6)},${s.lon.toFixed(6)}`;
function legLink(l){
  if (l.mode === 'bus' || l.mode === 'train')
    return `<a class="leg-link" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=${placeLL(l.a)}&destination=${placeLL(l.b)}&travelmode=transit">${ti('clock')}Fahrplan</a>`;
  if (l.mode === 'plane')
    return `<a class="leg-link" target="_blank" rel="noopener" href="https://www.google.com/travel/flights?q=${encodeURIComponent(`Flüge von ${l.a.name} nach ${l.b.name}`)}">${ti('ticket')}Flüge</a>`;
  return '';
}
const legButton = mode => `<button type="button" class="leg-mode" title="Verkehrsmittel ändern">${ti(MODES[mode].icon)}${MODES[mode].label}${ti('chevron-down')}</button>`;

async function drawRoute(){
  const token = ++routeToken;
  const n = days().length;
  const pts = routed();
  const colorOf = s => n ? dayColor(effDay(s, n)) : COLORS[0];
  $('#total').textContent = '';
  setTravelStats(null);
  routeLayer.clearLayers();
  if (pts.length < 2) return;

  const legs = [];
  for (let i = 1; i < pts.length; i++) legs.push({ a: pts[i - 1], b: pts[i], mode: legMode(pts[i]) });

  // 1. Echte Routen für Auto/Bus (Straße) und Fußwege – zusammenhängende Abschnitte gleicher Art in einer Abfrage
  if (state.roads) {
    for (let k = 0; k < legs.length;) {
      const router = MODES[legs[k].mode].router;
      if (!router) { k++; continue; }
      let j = k;
      while (j + 1 < legs.length && MODES[legs[j + 1].mode].router === router) j++;
      const run = legs.slice(k, j + 1);
      const coords = [run[0].a, ...run.map(l => l.b)].map(s => `${s.lon.toFixed(6)},${s.lat.toFixed(6)}`).join(';');
      try {
        const r = await fetch(`https://routing.openstreetmap.de/routed-${router}/route/v1/driving/${coords}?overview=false&steps=true&geometries=geojson`);
        const d = await r.json();
        if (token !== routeToken) return;                       // neuere Berechnung läuft schon
        if (d.code === 'Ok') d.routes[0].legs.forEach((lg, q) => {
          const l = run[q], f = MODES[l.mode].factor || 1;
          l.dist = lg.distance; l.dur = lg.duration * f; l.est = f !== 1;
          l.geom = lg.steps.flatMap(st => st.geometry.coordinates).map(([x, y]) => [y, x]);
        });
      } catch { if (token !== routeToken) return; }
      k = j + 1;
    }
  }

  // 2. Bahn, Flug und alles ohne Route: schätzen
  let fallback = false;
  legs.forEach(l => {
    if (l.geom) return;
    const air = airDist(l.a, l.b), m = MODES[l.mode];
    l.est = true;
    if (l.mode === 'plane') { l.dist = air; l.dur = air / 1000 / m.speed * 3600 + m.extra; l.geom = arc(l.a, l.b); return; }
    if (l.mode === 'train') { l.dist = air * m.detour; l.dur = l.dist / 1000 / m.speed * 3600; }
    else { l.dist = air * 1.3; l.dur = l.dist / 1000 / ({ car: 70, bus: 45, walk: 4.5 }[l.mode]) * 3600; if (state.roads) fallback = true; l.straight = true; }
    l.geom = [[l.a.lat, l.a.lon], [l.b.lat, l.b.lon]];
  });
  if (token !== routeToken) return;

  lastLegs = legs;                                   // für den GPX-Export (echte Straßen-/Fußwege)
  // 3. Zeichnen und beschriften
  routeLayer.clearLayers();
  const perDay = {};
  let sumM = 0, sumS = 0;
  legs.forEach(l => {
    const m = MODES[l.mode];
    L.polyline(l.geom, { color: colorOf(l.b), weight: m.weight || 5, opacity: .9, dashArray: l.straight && !m.line ? '6 8' : m.line, lineCap: m.cap || 'round' })
      .addTo(routeLayer).bindTooltip(`${m.label}: ${l.a.name} → ${l.b.name}`, { sticky: true });
    const el = document.querySelector(`[data-leg="${l.a.id}"]`);
    if (el) {
      el.innerHTML = `${legButton(l.mode)}<span class="leg-info">${km(l.dist)} · ${l.est ? 'ca. ' : ''}${dur(l.dur)}</span>${legLink(l)}`;
      el.querySelector('.leg-mode').onclick = e => openModePicker(e.currentTarget, l.b);
    }
    const key = n ? effDay(l.b, n) : 'all';
    (perDay[key] ||= { m: 0, s: 0 }); perDay[key].m += l.dist; perDay[key].s += l.dur;
    sumM += l.dist; sumS += l.dur;
  });
  // Strecke pro Tag (inkl. Anreise vom Vortag)
  document.querySelectorAll('.daystats').forEach(el => {
    const p = perDay[el.dataset.day === '' ? '' : +el.dataset.day];
    if (p) el.textContent += ` · ${km(p.m)} · ${durShort(p.s)}`;
  });
  setTravelStats(sumM, sumS);
  updateSchedule();
  if (fallback) $('#total').textContent = 'Für einige Wege war keine Route verfügbar – dort ist die Luftlinie eingezeichnet.';
}

// Kleines Auswahlmenü direkt am Wegstück
function openModePicker(btn, stop){
  closeModePicker();
  const menu = document.createElement('div');
  menu.className = 'mode-pick'; menu.id = 'modePick';
  menu.innerHTML = Object.entries(MODES).map(([k, m]) =>
    `<button type="button" data-m="${k}" class="${legMode(stop) === k ? 'on' : ''}">${ti(m.icon)}<span>${m.label}</span></button>`).join('');
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  menu.style.top = (r.bottom + h + 8 > innerHeight ? r.top - h - 6 : r.bottom + 6) + 'px';
  menu.onclick = e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    stop.mode = b.dataset.m === (MODES[state.mode] ? state.mode : 'car') ? undefined : b.dataset.m;   // Standard = nichts extra speichern
    closeModePicker(); save(); render();
  };
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}
function outsidePick(e){ if (!e.target.closest('#modePick')) closeModePicker(); }
function closeModePicker(){ $('#modePick')?.remove(); document.removeEventListener('pointerdown', outsidePick); }

$('#roads').onchange = e => { state.roads = e.target.checked; save(); render(); };
$('#defMode').innerHTML = Object.entries(MODES).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join('');
$('#defMode').onchange = e => { state.mode = e.target.value; save(); render(); };

// ---------- Werkzeuge ----------
function fitAll(){
  const pts = state.stops.map(s => [s.lat, s.lon]).concat((state.stays || []).filter(y => y.lat != null).map(y => [y.lat, y.lon]));
  if (!pts.length) return focusCountry();
  map.fitBounds(L.latLngBounds(pts).pad(0.2), fitOpts(14));
}
$('#fit').onclick = fitAll;

$('#gmaps').onclick = () => {
  const p = routed();
  if (p.length < 2) { alert('Bitte mindestens 2 eingeplante Stopps anlegen.'); return; }
  if (p.length > 11) alert('Google Maps übernimmt per Link maximal 9 Zwischenstopps – es werden die ersten 9 verwendet. Tipp: Nutze den „Navi“-Knopf pro Tag.');
  window.open(gmapsUrl(p), '_blank', 'noopener');
};

// ---------- Unterkünfte ----------
// Eine Unterkunft gilt von der Anreise (von) bis zur Abreise (bis): die Nächte dazwischen.
// Beispiel: von 01.05. bis 04.05. = Nächte vom 1., 2. und 3. Mai.
const pad2 = n => String(n).padStart(2, '0');
const isoOf = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const addDaysIso = (iso, k) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + k); return isoOf(d); };
const nightsBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
const dm = iso => { const d = new Date(iso + 'T12:00'); return LANG === 'en' ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}` : `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.`; };
const wd = iso => new Date(iso + 'T12:00').toLocaleDateString(LOC, { weekday: 'short' }).replace('.', '');
const euro = v => v.toLocaleString(LOC, { style: 'currency', currency: 'EUR', maximumFractionDigits: v % 1 ? 2 : 0 });
const staysOn = date => (state.stays || []).filter(y => y.from <= date && date < y.to);

// Alle Nächte der Reise (jeder Tag außer dem Abreisetag) mit den Unterkünften dafür
function nightList(){
  const ds = days();
  if (ds.length < 2) return [];
  return ds.slice(0, -1).map(d => { const date = addDaysIso(state.start, d.i - 1); return { i: d.i, date, stays: staysOn(date) }; });
}

// ---------- Unterkunftssuche (Booking.com, Airbnb) ----------
// Links mit Ort, Anreise, Abreise und Personenzahl – gebucht wird auf der jeweiligen Seite.
const searchPeople = () => state.travelers?.length ? state.travelers.length : (state.budget?.people > 1 ? state.budget.people : 2);
const bookingUrl = (place, checkin, checkout, adults = searchPeople()) => 'https://www.booking.com/searchresults.de.html?' +
  new URLSearchParams({ ss: place, checkin, checkout, group_adults: adults, no_rooms: 1, group_children: 0, lang: LANG === 'en' ? 'en-gb' : 'de', selected_currency: 'EUR' });
const airbnbUrl = (place, checkin, checkout, adults = searchPeople()) =>
  `https://www.airbnb.de/s/${encodeURIComponent(place)}/homes?` + new URLSearchParams({ checkin, checkout, adults });

// Stadt zu einem Ort (für die Suche ist „Florenz“ besser als „Dom Florenz“) – einmal ermittelt, dann gespeichert
const cityCache = readJson('reiseplaner.city', {});
const cityKey = p => `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`;
const cityLoading = new Set();
function cityOf(p){
  const k = cityKey(p);
  if (cityCache[k]) return cityCache[k];
  if (!cityLoading.has(k) && navigator.onLine) {
    cityLoading.add(k);
    fetch(`${NOM}/reverse?format=jsonv2&zoom=10&accept-language=${LANG}&lat=${p.lat}&lon=${p.lon}`).then(r => r.json()).then(d => {
      const a = d.address || {};
      const c = a.city || a.town || a.village || a.municipality || a.county || a.state;
      if (c) { cityCache[k] = c; try { localStorage.setItem('reiseplaner.city', JSON.stringify(cityCache)); } catch {} if (state && $('#home').hidden) renderStays(); }
    }).catch(() => {}).finally(() => cityLoading.delete(k));
  }
  return null;
}
// Wo übernachtet man nach Tag i? Am letzten Stopp des Tages (sonst Ort des Tages)
function nightPlace(i, n){
  // der zuletzt besuchte Ort bis einschließlich Tag i (nicht das Hotel, aus dem man an dem Tag auscheckt)
  const upto = routed().filter(s => effDay(s, n) <= i);
  return upto.length ? upto[upto.length - 1] : dayPlace(i, n);
}
// Zusammenhängende Nächte ohne Unterkunft, getrennt nach Ort
function stayGaps(){
  const n = days().length, gaps = [];
  nightList().forEach(nt => {
    if (nt.stays.length) return;
    const p = nightPlace(nt.i, n);
    const place = p ? (cityOf(p) || p.name) : dn.of(state.country);
    const last = gaps[gaps.length - 1];
    if (last && last.place === place && addDaysIso(last.from, last.nights) === nt.date) last.nights++;
    else gaps.push({ from: nt.date, nights: 1, place, p });
  });
  return gaps.map(g => ({ ...g, to: addDaysIso(g.from, g.nights) }));
}

function renderStays(){
  state.stays ||= [];
  const nl = nightList();
  const box = $('#nights');
  box.innerHTML = '';
  nl.forEach(n => {
    const b = document.createElement('button');
    b.type = 'button';
    const cls = !n.stays.length ? 'miss' : n.stays.length > 1 ? 'dbl' : n.stays[0].booked ? 'ok' : 'plan';
    b.className = 'night ' + cls;
    b.innerHTML = `<span>${wd(n.date)}</span><b>${new Date(n.date + 'T12:00').getDate()}</b>`;
    b.title = `Nacht ${dm(n.date)} → ${dm(addDaysIso(n.date, 1))}: ` +
      (!n.stays.length ? 'noch keine Unterkunft' : n.stays.map(y => y.name + (y.booked ? ' (gebucht)' : ' (geplant)')).join(', ') + (n.stays.length > 1 ? ' – doppelt!' : ''));
    b.onclick = () => n.stays.length ? openStay(n.stays[0]) : openStay(null, n.date);
    box.appendChild(b);
  });

  const missing = nl.filter(n => !n.stays.length).length, dbl = nl.filter(n => n.stays.length > 1).length;
  $('#staySum').textContent = nl.length ? `${nl.length - missing} von ${nl.length} Nächten` : (state.stays.length ? `${state.stays.length}` : '');

  const list = $('#stays');
  list.innerHTML = '';
  if (missing || dbl) list.insertAdjacentHTML('beforeend',
    `<div class="stay-hint">${ti('alert-triangle')}${[missing && `${missing} ${missing === 1 ? 'Nacht' : 'Nächte'} ohne Unterkunft`, dbl && `${dbl} ${dbl === 1 ? 'Nacht' : 'Nächte'} doppelt belegt`].filter(Boolean).join(' · ')}</div>`);
  if (!nl.length && !state.stays.length)
    list.insertAdjacentHTML('beforeend', `<div class="hint">${ti('calendar')} Mit einem Zeitraum siehst du hier, für welche Nächte schon eine Unterkunft feststeht.</div>`);
  // Für jede Lücke: fertige Suche auf Booking.com / Airbnb und „Eintragen“, wenn gebucht
  stayGaps().forEach(g => {
    const el = document.createElement('div');
    el.className = 'stay-gap';
    el.innerHTML = `<div class="sg-h">${ti('bed')}<span><b>${esc(g.place)}</b> · ${g.nights} ${g.nights === 1 ? 'Nacht' : 'Nächte'}<small>${wd(g.from)} ${dm(g.from)} – ${wd(g.to)} ${dm(g.to)} · ${searchPeople()} Pers.</small></span></div>
      <div class="sg-btns">
        <a class="btn booking" target="_blank" rel="noopener" href="${esc(bookingUrl(g.place, g.from, g.to))}">${ti('search')}Booking.com</a>
        <a class="btn" target="_blank" rel="noopener" href="${esc(airbnbUrl(g.place, g.from, g.to))}">Airbnb</a>
        <button type="button" class="sg-add" title="Gebucht? Unterkunft eintragen">${ti('plus')}Eintragen</button>
      </div>`;
    el.querySelector('.sg-add').onclick = () => openStay(null, g.from, g);
    list.appendChild(el);
  });

  state.stays.slice().sort((a, b) => a.from.localeCompare(b.from)).forEach(y => {
    const k = nightsBetween(y.from, y.to);
    const outside = state.start && state.end && (y.to <= state.start || y.from >= state.end);
    const el = document.createElement('div');
    el.className = 'stay' + (outside ? ' past-range' : '');
    el.innerHTML = `<div class="ic" title="${esc(STAY_KINDS[y.kind]?.label || 'Unterkunft')}">${ti(stayIcon(y))}</div>
      <div class="body">
        <div class="nm">${esc(y.name)}<span class="st${y.booked ? '' : ' plan'}">${y.booked ? 'gebucht' : 'geplant'}</span></div>
        <div class="tr-line tr-sm" data-tr="${y.id}"${transLine(y) ? '' : ' hidden'}>${transLine(y)}</div>
        <div class="meta">${dm(y.from)} – ${dm(y.to)} · ${k} ${k === 1 ? 'Nacht' : 'Nächte'}${y.price != null ? ` · ${euro(y.price)}${k > 1 ? ` (${euro(y.price / k)}/Nacht)` : ''}` : ''}${outside ? ' · außerhalb des Reisezeitraums' : ''}</div>
        ${y.addr ? `<div class="note2">${ti('map-pin')} ${esc(y.addr)}</div>` : ''}
        ${y.note ? `<div class="note2">${esc(y.note)}</div>` : ''}
        ${y.info?.cin || y.info?.cout ? `<div class="note2">${ti('clock')} ${[y.info.cin && L2('Check-in ab ', 'Check-in from ') + y.info.cin, y.info.cout && L2('Check-out bis ', 'Check-out by ') + y.info.cout].filter(Boolean).join(' · ')}</div>` : ''}
        <div class="actions">
          ${y.lat != null ? `<button class="show">${ti('focus-2', 'Zeigen')}</button><a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${y.lat},${y.lon}">${ti('brand-google-maps', 'Maps')}</a>` : ''}
          ${y.link ? `<a class="btn" target="_blank" rel="noopener" href="${esc(y.link)}">${ti('external-link', 'Buchung')}</a>` : ''}
          ${y.lat != null || y.addr ? `<button class="taxi-b">${ti('car', 'Taxi-Karte')}</button>` : ''}
          ${y.info ? `<button class="yi-b">${ti('key', L2('Infos', 'Info'))}</button>` : ''}
        </div>
      </div>`;
    el.onclick = e => { if (e.target.closest('a,button')) return; openStay(y); };
    const sh = el.querySelector('.show');
    if (sh) sh.onclick = () => map.flyTo([y.lat, y.lon], 15);
    el.querySelector('.taxi-b')?.addEventListener('click', () => openTaxi(y));
    el.querySelector('.yi-b')?.addEventListener('click', () => openStayInfo(y));
    list.appendChild(el);
  });
}

// Zeile unter dem Tageskopf: wo wird in dieser Nacht geschlafen?
function dayStayLine(i, n){
  if (i >= n) return null;                               // Abreisetag: keine Nacht mehr
  const date = addDaysIso(state.start, i - 1);
  const ys = staysOn(date);
  const el = document.createElement('div');
  el.className = 'day-stay' + (ys.length ? '' : ' miss');
  el.innerHTML = ys.length ? `${ti(stayIcon(ys[0]))} ${ys.map(y => `${esc(y.name)}<span class="bk ${y.booked ? 'ok' : 'no'}">${y.booked ? 'gebucht' : 'noch nicht gebucht'}</span>`).join(' + ')}` : `${ti('alert-triangle')} Übernachtung fehlt – antippen zum Eintragen`;
  el.onclick = () => ys.length ? openStay(ys[0]) : openStay(null, date);
  return el;
}

// ---------- Infos zur Unterkunft (WLAN, Türcode, Check-in/-out) ----------
function stayInfoClean(v){
  if (!v || typeof v !== 'object') return {};
  const tm = x => /^([01]\d|2[0-3]):[0-5]\d$/.test(x || '') ? x : '';
  const o = { wifi: str(v.wifi, 80).trim(), pw: str(v.pw, 80).trim(), door: str(v.door, 80).trim(), tel: str(v.tel, 40).trim(), cin: tm(v.cin), cout: tm(v.cout) };
  Object.keys(o).forEach(k => { if (!o[k]) delete o[k]; });
  return Object.keys(o).length ? { info: o } : {};
}
const wifiEsc = x => String(x).replace(/([\\;,:"])/g, '\\$1');
async function qrSvg(text){
  if (!window.qrcode) await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js');
  const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make();
  return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
}
let yiStay = null;
function openStayInfo(y){
  yiStay = y; const f = y.info || {};
  const row = (icon, label, val, copy) => val ? `<div class="yi-row">${ti(icon)}<div><small>${label}</small><b class="notr">${esc(val)}</b></div>${copy ? `<button type="button" class="yi-copy" data-v="${esc(val)}" title="${L2('Kopieren', 'Copy')}">${ti('copy')}</button>` : ''}</div>` : '';
  $('#yiTitle').innerHTML = `${ti(stayIcon(y))} ${esc(y.name)}`;
  $('#yiBody').innerHTML = (Object.keys(f).length ? '' : `<p class="dlg-text">${L2('Noch keine Infos eingetragen.', 'No info added yet.')}</p>`)
    + row('wifi', L2('WLAN', 'Wi-Fi'), f.wifi, true) + row('password', L2('WLAN-Passwort', 'Wi-Fi password'), f.pw, true)
    + (f.wifi ? `<div class="yi-qr" id="yiQr"><span class="hint-small">${L2('QR-Code wird erstellt …', 'Creating QR code …')}</span></div>` : '')
    + row('lock-open', L2('Türcode / Schlüsselbox', 'Door code / key box'), f.door, true)
    + row('login', 'Check-in', f.cin && L2('ab ', 'from ') + f.cin) + row('logout', 'Check-out', f.cout && L2('bis ', 'by ') + f.cout)
    + (f.tel ? `<div class="yi-row">${ti('phone')}<div><small>${L2('Telefon', 'Phone')}</small><b class="notr">${esc(f.tel)}</b></div><a class="btn" href="tel:${esc(f.tel.replace(/[^\d+]/g, ''))}">${ti('phone-call')}</a></div>` : '');
  $('#yiBody').querySelectorAll('.yi-copy').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.v); toast(L2('Kopiert.', 'Copied.')); } catch { toast(L2('Kopieren nicht möglich.', 'Could not copy.'), true); } });
  $('#yiDlg').hidden = false;
  if (f.wifi) qrSvg(`WIFI:T:${f.pw ? 'WPA' : 'nopass'};S:${wifiEsc(f.wifi)};${f.pw ? `P:${wifiEsc(f.pw)};` : ''};`)
    .then(svg => { const el = $('#yiQr'); if (el) el.innerHTML = svg + `<span class="hint-small">${L2('Mit der Handykamera scannen, um ins WLAN zu kommen.', 'Scan with a phone camera to join the Wi-Fi.')}</span>`; })
    .catch(() => { const el = $('#yiQr'); if (el) el.remove(); });
}
$('#yiClose').onclick = () => { $('#yiDlg').hidden = true; };
$('#yiDlg').onclick = e => { if (e.target.id === 'yiDlg') $('#yiDlg').hidden = true; };
$('#yiEdit').onclick = () => { $('#yiDlg').hidden = true; openStay(yiStay); };

// Dialog
let stayEdit = null, stayLoc = null;
function openStay(y, presetFrom, gap){
  stayEdit = y;
  const firstFree = nightList().find(n => !n.stays.length)?.date;
  const from = y?.from || presetFrom || firstFree || state.start || '';
  $('#yName').value = y?.name || '';
  $('#yFrom').value = from;
  $('#yTo').value = y?.to || gap?.to || (from ? addDaysIso(from, 1) : '');
  $('#yAddr').value = y?.addr || '';
  $('#yPrice').value = y?.price != null ? String(y.price).replace('.', ',') : '';
  $('#yLink').value = y?.link || '';
  $('#yNote').value = y?.note || '';
  $('#yBooked').checked = !!y?.booked;
  $('#yCancel2').value = y?.cancelUntil || '';
  const inf = y?.info || {};
  $('#yWifi').value = inf.wifi || ''; $('#yWifiPw').value = inf.pw || ''; $('#yDoor').value = inf.door || '';
  $('#yTel').value = inf.tel || ''; $('#yCin').value = inf.cin || ''; $('#yCout').value = inf.cout || '';
  $('#yInfoBox').open = !!Object.keys(inf).length;
  stayKind = y?.kind || null; stayKindPicked = !!y?.kind; renderStayKinds();
  stayLoc = y?.lat != null ? { lat: y.lat, lon: y.lon } : null;
  $('#yLoc').innerHTML = stayLoc ? `${ti('circle-check')} Auf der Karte eingetragen` : '';
  $('#yDelete').hidden = !y;
  $('#yErr').textContent = '';
  updateNightInfo();
  updateStaySearch();
  $('#stayDlg').hidden = false;
  setTimeout(() => $('#yName').focus(), 50);
}
const parsePrice = v => { const x = parseFloat(String(v).replace(/\s|€/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
function updateNightInfo(){
  const a = $('#yFrom').value, b = $('#yTo').value;
  if (!a || !b || b <= a) { $('#yNights').textContent = ''; return; }
  const k = nightsBetween(a, b), p = parsePrice($('#yPrice').value);
  $('#yNights').textContent = `${k} ${k === 1 ? 'Nacht' : 'Nächte'}: ${wd(a)} ${dm(a)} bis ${wd(b)} ${dm(b)}` + (p != null && k ? ` · ${euro(p / k)} pro Nacht` : '');
}
['yFrom', 'yTo', 'yPrice'].forEach(id => $('#' + id).addEventListener('input', updateNightInfo));
// Suchlinks im Dialog: Ort = Adresse (falls eingetragen), sonst die Stadt, in der man in dieser Nacht ist
function staySearchPlace(){
  const addr = $('#yAddr').value.trim();
  if (addr) return addr;
  const from = $('#yFrom').value, n = days().length;
  if (from && state.start && n) {
    const i = Math.min(n, Math.max(1, nightsBetween(state.start, from) + 1));
    const p = nightPlace(i, n);
    if (p) return cityOf(p) || p.name;
  }
  return dn.of(state.country);
}
function updateStaySearch(){
  const a = $('#yFrom').value, b = $('#yTo').value, box = $('#ySearch');
  if (!a || !b || b <= a) { box.hidden = true; return; }
  const place = staySearchPlace();
  box.hidden = false;
  $('#ySearchTxt').textContent = `${place} · ${nightsBetween(a, b)} ${nightsBetween(a, b) === 1 ? 'Nacht' : 'Nächte'} · ${searchPeople()} Pers.`;
  $('#yBooking').href = bookingUrl(place, a, b);
  $('#yAirbnb').href = airbnbUrl(place, a, b);
}
['yFrom', 'yTo', 'yAddr'].forEach(id => $('#' + id).addEventListener('input', updateStaySearch));
$('#yFrom').addEventListener('change', updateStaySearch);
// Anreise verschoben → Abreise mitschieben, wenn sie sonst davor läge
$('#yFrom').addEventListener('change', () => { const a = $('#yFrom').value; if (a && (!$('#yTo').value || $('#yTo').value <= a)) { $('#yTo').value = addDaysIso(a, 1); updateNightInfo(); } });

$('#yFind').onclick = async () => {
  const q = ($('#yAddr').value.trim() || $('#yName').value.trim());
  if (!q) { $('#yLoc').textContent = 'Bitte zuerst Name oder Adresse eintragen.'; return; }
  $('#yLoc').textContent = 'Suche …';
  try {
    const r = await fetch(`${NOM}/search?format=jsonv2&limit=1&accept-language=${LANG}&countrycodes=${state.country.toLowerCase()}&q=${encodeURIComponent(q)}`);
    const d = (await r.json())[0];
    if (!d) { $('#yLoc').innerHTML = `${ti('alert-triangle')} Nicht gefunden – Adresse genauer angeben (Straße, Ort).`; return; }
    stayLoc = { lat: +d.lat, lon: +d.lon };
    $('#yLoc').innerHTML = `${ti('circle-check')} Gefunden: ${esc(d.display_name.split(',').slice(0, 3).join(','))}`;
    if (!$('#yAddr').value.trim()) $('#yAddr').value = d.display_name.split(',').slice(0, 3).join(',').trim();
  } catch { $('#yLoc').textContent = 'Suche fehlgeschlagen – Internetverbindung?'; }
};

// Art der Unterkunft im Dialog
let stayKind = null, stayKindPicked = false;
function renderStayKinds(){
  $('#yKinds').innerHTML = Object.entries(STAY_GROUPS).map(([g, gl]) => `<div class="kind-g">${gl}</div>` + Object.entries(STAY_KINDS).filter(([, v]) => v.g === g).map(([k, v]) =>
    `<button type="button" role="radio" aria-checked="${stayKind === k}" data-k="${k}" class="${stayKind === k ? 'on' : ''}" title="${v.label}">${ti(v.icon)}<span>${v.label}</span></button>`).join('')).join('');
  $('#yKinds').querySelectorAll('button').forEach(b => b.onclick = () => {
    stayKind = stayKind === b.dataset.k ? null : b.dataset.k; stayKindPicked = !!stayKind; renderStayKinds();
  });
}
$('#yName').addEventListener('input', () => { if (!stayKindPicked) { const g = guessStayKind($('#yName').value); if (g !== stayKind) { stayKind = g; renderStayKinds(); } } });
const closeStay = () => { $('#stayDlg').hidden = true; };
$('#yCancel').onclick = closeStay;
$('#stayDlg').onclick = e => { if (e.target.id === 'stayDlg') closeStay(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#stayDlg').hidden) closeStay(); });
$('#addStay').onclick = () => openStay(null);

$('#stayForm').onsubmit = e => {
  e.preventDefault();
  const name = $('#yName').value.trim(), from = $('#yFrom').value, to = $('#yTo').value;
  const link = $('#yLink').value.trim(), priceRaw = $('#yPrice').value.trim();
  const err = t => { $('#yErr').textContent = t; };
  if (!name) return err('Bitte einen Namen eintragen.');
  if (!from || !to) return err('Bitte Anreise und Abreise wählen.');
  if (to <= from) return err('Die Abreise muss nach der Anreise liegen.');
  if (link && !/^https?:\/\//i.test(link)) return err('Der Buchungslink muss mit https:// beginnen.');
  const price = priceRaw ? parsePrice(priceRaw) : null;
  if (priceRaw && price == null) return err('Den Preis bitte als Zahl eintragen, z. B. 480 oder 129,50.');
  const y = stayEdit || { id: uid() };
  if (y.name !== name) { delete y.trans; delete y.localMt; delete y.local; }
  Object.assign(y, { name, from, to, addr: $('#yAddr').value.trim(), lat: stayLoc?.lat ?? null, lon: stayLoc?.lon ?? null,
    link, price, booked: $('#yBooked').checked, note: $('#yNote').value.trim() });
  if (stayKind) y.kind = stayKind; else delete y.kind;
  if ($('#yCancel2').value) y.cancelUntil = $('#yCancel2').value; else delete y.cancelUntil;
  const info = stayInfoClean({ wifi: $('#yWifi').value, pw: $('#yWifiPw').value, door: $('#yDoor').value, tel: $('#yTel').value, cin: $('#yCin').value, cout: $('#yCout').value }).info;
  if (info) y.info = info; else delete y.info;
  state.stays ||= [];
  if (!stayEdit) state.stays.push(y);
  save(); closeStay(); render();
};
$('#yDelete').onclick = () => {
  if (!stayEdit || !confirm(`Unterkunft „${stayEdit.name}“ löschen?`)) return;
  state.stays = state.stays.filter(y => y !== stayEdit);
  save(); closeStay(); render();
};

// ---------- Budget ----------
// Ausgaben werden in Euro gespeichert. Beträge in Landeswährung rechnet die App mit dem Tageskurs der
// Europäischen Zentralbank um (frankfurter.dev, kostenlos). Unterkunftspreise kommen automatisch dazu.
const BUD_CATS = {
  stay:   { label: 'Unterkunft',          icon: 'bed' },
  travel: { label: 'Anreise & Flüge',     icon: 'plane' },
  local:  { label: 'Transport vor Ort',   icon: 'bus' },
  food:   { label: 'Essen & Trinken',     icon: 'tools-kitchen-2' },
  fun:    { label: 'Aktivitäten & Eintritt', icon: 'ticket' },
  shop:   { label: 'Einkaufen',           icon: 'shopping-bag' },
  misc:   { label: 'Sonstiges',           icon: 'dots' }
};
const COUNTRY_CUR = {
  CH: 'CHF', GB: 'GBP', TR: 'TRY', US: 'USD', CA: 'CAD', MX: 'MXN', JP: 'JPY', TH: 'THB', ID: 'IDR', IN: 'INR', CN: 'CNY',
  AU: 'AUD', NZ: 'NZD', ZA: 'ZAR', BR: 'BRL', IS: 'ISK', NO: 'NOK', SE: 'SEK', DK: 'DKK', CZ: 'CZK', HU: 'HUF', PL: 'PLN',
  KR: 'KRW', SG: 'SGD', MY: 'MYR', PH: 'PHP', IL: 'ILS', RO: 'RON', HK: 'HKD'
};
$('#budCat').innerHTML = Object.entries(BUD_CATS).filter(([k]) => k !== 'stay').map(([k, c]) => `<option value="${k}">${c.label}</option>`).join('');
$('#budCat').value = 'food';

// Wechselkurse: einmal am Tag holen, offline den letzten Stand verwenden
let rates = readJson('reiseplaner.rates', null);          // { date, rates: { USD: 1.08, … } } (1 € = x)
async function loadRates(){
  const today = new Date().toISOString().slice(0, 10);
  if (rates?.fetched === today) return rates;
  try {
    const d = await (await fetch('https://api.frankfurter.dev/v1/latest?base=EUR')).json();
    if (d.rates) { rates = { date: d.date, fetched: today, rates: d.rates }; localStorage.setItem('reiseplaner.rates', JSON.stringify(rates)); }
  } catch {}
  return rates;
}
const fmtCur = (v, cur) => v.toLocaleString(LOC, { style: 'currency', currency: cur, maximumFractionDigits: Math.abs(v) >= 1000 || cur === 'JPY' || cur === 'KRW' || cur === 'IDR' || cur === 'HUF' || cur === 'ISK' ? 0 : 2 });
const fmtEur = v => fmtCur(v, 'EUR');

function budgetCurrencies(){
  const local = COUNTRY_CUR[state.country];
  const list = ['EUR'];
  if (local && (rates?.rates?.[local])) list.push(local);
  if (rates?.rates?.USD && !list.includes('USD')) list.push('USD');
  return list;
}
let budCurFor = '';                                        // für welche Reise/welches Land die Auswahl gilt
function renderBudgetCurrencies(){
  const sel = $('#budCur'), cur = sel.value;
  const list = budgetCurrencies(), local = COUNTRY_CUR[state.country];
  const key = state.id + state.country + list.join();
  sel.innerHTML = list.map(c => `<option value="${c}">${c === 'EUR' ? '€' : c}</option>`).join('');
  // Neue Reise oder neues Land: Landeswährung vorauswählen, sonst die letzte Wahl behalten
  sel.value = key !== budCurFor ? (list.includes(local) ? local : 'EUR') : (list.includes(cur) ? cur : 'EUR');
  budCurFor = key;
  updateRateHint();
}
function updateRateHint(){
  const c = $('#budCur').value, el = $('#budRate');
  const local = COUNTRY_CUR[state.country];
  if (c !== 'EUR' && rates?.rates?.[c]) {
    el.textContent = `Kurs ${new Date(rates.date).toLocaleDateString(LOC)}: 1 € = ${rates.rates[c].toLocaleString(LOC)} ${c} (EZB) – wird beim Eintragen in € umgerechnet.`;
  } else if (local && !rates?.rates?.[local]) {
    el.textContent = navigator.onLine ? '' : 'Offline – Beträge bitte in € eintragen.';
  } else el.textContent = '';
}
$('#budCur').onchange = updateRateHint;

const budgetOf = t => (t.budget ||= { total: null, people: 1, items: [] });
// Alle Posten inkl. der Unterkünfte (automatisch aus dem Abschnitt „Unterkünfte“)
function budgetItems(t = state){
  const b = budgetOf(t);
  const auto = (t.stays || []).filter(y => y.price != null).map(y => ({ auto: true, stay: y, id: 'stay-' + y.id, text: y.name, cat: 'stay', eur: y.price, note: `${dm(y.from)} – ${dm(y.to)} · aus Unterkünfte` }));
  const fl = (t.flights || []).filter(f => f.price != null).map(f => ({ auto: true, flight: f, id: 'fl-' + f.id, text: flightTitle(f), cat: 'travel', eur: f.price, note: (f.date ? dm(f.date) + ' · ' : '') + 'aus Flug' }));
  return auto.concat(fl, b.items);
}
const budgetSpent = (t = state) => budgetItems(t).reduce((s, i) => s + (i.eur || 0), 0);

function renderBudget(){
  const b = budgetOf(state), items = budgetItems(), spent = budgetSpent();
  const total = b.total, people = peopleCount(), n = days().length;
  if (document.activeElement !== $('#budTotal')) $('#budTotal').value = total != null ? String(total).replace('.', ',') : '';
  const tv = travelers().length;
  $('#budPeople').disabled = tv > 0;                         // ergibt sich dann aus den Mitreisenden
  $('#budPeople').title = tv ? 'Ergibt sich aus den Mitreisenden unten' : '';
  if (document.activeElement !== $('#budPeople')) $('#budPeople').value = tv ? tv : (b.people > 1 ? b.people : '');
  $('#budSum').textContent = total ? `${fmtEur(spent)} von ${fmtEur(total)}` : (spent ? fmtEur(spent) : '');
  const ratio = total ? spent / total : 0;
  const bar = $('.bud-bar');
  bar.classList.toggle('warn', ratio > .85 && ratio <= 1); bar.classList.toggle('over', ratio > 1);
  $('#budProg').style.width = total ? Math.min(100, ratio * 100) + '%' : '0';
  const rest = total != null ? total - spent : null;
  $('#budStats').innerHTML = `
    <div><b>${fmtEur(spent)}</b><span>Geplant</span></div>
    <div><b class="${rest != null && rest < 0 ? 'neg' : ''}">${rest != null ? fmtEur(rest) : '–'}</b><span>${rest != null && rest < 0 ? 'Drüber' : 'Übrig'}</span></div>
    <div><b>${n ? fmtEur(spent / n) : '–'}</b><span>pro Tag</span></div>
    <div><b>${people > 1 ? fmtEur(spent / people) : '–'}</b><span>pro Person</span></div>`;
  // Aufteilung nach Kategorien
  const sums = {};
  items.forEach(i => { sums[i.cat] = (sums[i.cat] || 0) + i.eur; });
  const max = Math.max(1, ...Object.values(sums));
  $('#budCats').innerHTML = Object.entries(BUD_CATS).filter(([k]) => sums[k]).map(([k, c]) =>
    `<div class="bud-cat">${ti(c.icon)}<span>${c.label}</span><b>${fmtEur(sums[k])}</b><i class="bar"><u style="width:${sums[k] / max * 100}%"></u></i></div>`).join('');
  // Einzelposten
  const list = $('#budList');
  list.innerHTML = items.length ? '' : `<div class="bud-empty">${ti('pig-money')} Trag oben dein Gesamtbudget ein und unten deine Ausgaben – geplante wie bezahlte. Preise von Unterkünften werden automatisch übernommen.</div>`;
  items.forEach(i => {
    const row = document.createElement('div');
    row.className = 'bud-item' + (i.auto ? ' auto' : '');
    const orig = i.cur && i.cur !== 'EUR' ? `<small>${fmtCur(i.amt, i.cur)}</small>` : '';
    const src = i.auto ? (i.stay || i.flight) : i;                         // Zahler steht bei Unterkünften an der Unterkunft
    const who = travelers().length > 1 ? `<button type="button" class="who${src.paidBy ? '' : ' open'}">${esc(whoText(src))}${ti('chevron-down')}</button>` : '';
    row.innerHTML = `${ti(BUD_CATS[i.cat]?.icon || 'dots')}<div class="bt">${esc(i.text)}<small>${esc(i.note || BUD_CATS[i.cat]?.label || '')}</small>${who}</div>
      <div class="ba">${fmtEur(i.eur)}${orig}</div>${i.auto ? '' : `<button type="button" class="rc${i.receipt ? ' has' : ''}" title="${i.receipt ? 'Beleg ansehen' : 'Kassenzettel fotografieren'}" aria-label="Beleg">${ti(i.receipt ? 'receipt' : 'camera-plus')}</button><button type="button" class="pd" title="Entfernen" aria-label="Entfernen">${ti('x')}</button>`}`;
    const wb = row.querySelector('.who');
    if (wb) wb.onclick = e => { e.stopPropagation(); openWhoPicker(wb, src); };
    if (i.auto) { row.title = i.flight ? 'Preis kommt aus „Flug“ – dort ändern' : 'Preis kommt aus „Unterkünfte“ – dort ändern'; row.style.cursor = 'pointer'; row.onclick = e => { if (!e.target.closest('.who')) { if (i.flight) { showPane('flight'); openFlight(i.flight); } else openStay(i.stay); } }; }
    else {
      row.querySelector('.pd').onclick = () => { b.items = b.items.filter(x => x !== i); save(); renderBudget(); if (i.receipt) cleanupPhotos(); };
      row.querySelector('.rc').onclick = e => { e.stopPropagation(); if (i.receipt) showReceipt(i); else pickReceipt(id => { i.receipt = id; save(); renderBudget(); toast('Beleg gespeichert.'); }); };
    }
    list.appendChild(row);
  });
  renderBudgetCurrencies();
  renderSplit();
  renderBudgetDaily();
}

$('#budTotal').onchange = e => { const v = parsePrice(e.target.value); budgetOf(state).total = v != null && v > 0 ? v : null; save(); renderBudget(); };
$('#budPeople').onchange = e => { const v = parseInt(e.target.value, 10); budgetOf(state).people = v > 0 ? Math.min(v, 20) : 1; save(); renderBudget(); };
$('#budAdd').onclick = async () => {
  const text = $('#budText').value.trim(), amt = parsePrice($('#budAmt').value), cur = $('#budCur').value;
  if (!text) { toast('Bitte eine Bezeichnung eintragen, z. B. „Mietwagen“.', true); $('#budText').focus(); return; }
  if (amt == null || amt <= 0) { toast('Bitte einen Betrag eintragen, z. B. 89,50.', true); $('#budAmt').focus(); return; }
  let eur = amt;
  if (cur !== 'EUR') {
    const r = (await loadRates())?.rates?.[cur];
    if (!r) { toast('Kein Wechselkurs verfügbar – bitte in € eintragen.', true); return; }
    eur = Math.round(amt / r * 100) / 100;
  }
  const payer = travelers().length > 1 ? $('#budPayer').value : (travelers()[0]?.id || undefined);
  if (payer) state.lastPayer = payer;
  budgetOf(state).items.push({ id: uid(), text, cat: $('#budCat').value, eur, amt, cur, date: new Date().toISOString().slice(0, 10), ...(payer ? { paidBy: payer } : {}), ...(budRcPending ? { receipt: budRcPending } : {}) });
  budRcPending = null; $('#budRc').classList.remove('on');
  $('#budText').value = ''; $('#budAmt').value = '';
  save(); renderBudget(); renderHomeIfVisible();
  $('#budText').focus();
};
['budText', 'budAmt'].forEach(id => $('#' + id).addEventListener('keydown', e => { if (e.key === 'Enter') $('#budAdd').click(); }));

// ---------- Reisetagebuch ----------
// Einträge hängen am Kalenderdatum (nicht an „Tag 3“) – so bleiben sie richtig, auch wenn Tage getauscht werden.
// Fotos liegen verkleinert in IndexedDB („ph-<id>“) und werden über Google Drive abgeglichen.
const MOODS = ['😍', '🙂', '😐', '😕', '😫'];
const journal = () => (state.journal ||= {});
const jEntry = date => (journal()[date] ||= { text: '', mood: '', photos: [] });
const jHasContent = e => e && (e.text?.trim() || e.mood || e.photos?.length || e.videos?.length || e.audio?.length);
const photoUrls = {};
// Alle Fotos einer Reise: Tagebuch + Sammlung (Gullideckel-Karten, Stempel …)
const tripPhotoIds = t => [...Object.values(t.journal || {}).flatMap(e => (e.photos || []).map(p => p.id)), ...(t.collect || []).flatMap(c => c.photo ? [c.photo] : []),
  ...(t.budget?.items || []).flatMap(i => i.receipt ? [i.receipt] : []),
  ...(t.notes || []).flatMap(n => [...String(n.html || '').matchAll(/data-ph="([\w-]{1,40})"/g)].map(m => m[1])),
  ...(t.stops || []).flatMap(s => s.photos || []), ...(t.ideas || []).flatMap(i => i.photos || [])];
async function photoUrl(id){
  if (photoUrls[id]) return photoUrls[id];
  let b = null; try { b = await idb.get('ph-' + id); } catch {}
  return b ? (photoUrls[id] = URL.createObjectURL(b)) : null;
}

// Aufnahmedatum und GPS-Standort aus den EXIF-Daten eines JPEG-Fotos lesen (Handykamera) – ohne Zusatzbibliothek.
// Wichtig: beim Verkleinern gehen die EXIF-Daten verloren, darum wird alles vorher gelesen und am Foto gespeichert.
async function exifInfo(file){
  const out = { date: null, time: null, lat: null, lon: null };
  try {
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.getUint16(0) !== 0xFFD8) return out;
    for (let o = 2; o < v.byteLength - 10;) {
      const marker = v.getUint16(o), len = v.getUint16(o + 2);
      if (marker === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, le = v.getUint16(t) === 0x4949;
        const g16 = p => v.getUint16(p, le), g32 = p => v.getUint32(p, le);
        const text = e => { const cnt = g32(e + 4); if (cnt <= 4) { let s = ''; for (let k = 0; k < cnt - 1; k++) s += String.fromCharCode(v.getUint8(e + 8 + k)); return s; }
          const off = g32(e + 8); let s = ''; for (let k = 0; k < cnt - 1 && t + off + k < v.byteLength; k++) s += String.fromCharCode(v.getUint8(t + off + k)); return s; };
        const dms = e => { const off = t + g32(e + 8); const r = i => g32(off + i * 8) / (g32(off + i * 8 + 4) || 1); return r(0) + r(1) / 60 + r(2) / 3600; };
        const ifd = (start, want) => { const n = g16(t + start); for (let i = 0; i < n; i++) { const e = t + start + 2 + i * 12; want[g16(e)]?.(e); } };
        let sub = 0, gps = 0, date = '', latRef = 'N', lonRef = 'E', lat = null, lon = null;
        ifd(g32(t + 4), { 0x8769: e => sub = g32(e + 8), 0x8825: e => gps = g32(e + 8), 0x0132: e => date = date || text(e) });
        if (sub) ifd(sub, { 0x9003: e => date = text(e) });                  // DateTimeOriginal = Aufnahmezeit
        if (gps) ifd(gps, { 1: e => latRef = text(e), 2: e => lat = dms(e), 3: e => lonRef = text(e), 4: e => lon = dms(e) });
        const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/.exec(date) || /^(\d{4}):(\d{2}):(\d{2})/.exec(date);
        if (m) { out.date = `${m[1]}-${m[2]}-${m[3]}`; if (m[4]) out.time = `${m[4]}:${m[5]}`; }
        if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)) {
          out.lat = Math.round((latRef === 'S' ? -lat : lat) * 1e6) / 1e6;
          out.lon = Math.round((lonRef === 'W' ? -lon : lon) * 1e6) / 1e6;
        }
        return out;
      }
      if ((marker & 0xFF00) !== 0xFF00) break;
      o += 2 + len;
    }
  } catch {}
  return out;
}
const exifDate = async f => (await exifInfo(f)).date;

// Fotos hinzufügen – entweder fest zu einem Tag (date) oder automatisch nach Aufnahmedatum
async function addPhotos(files, date){
  const list = [...files].filter(f => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
  if (!list.length) return;
  let added = 0, outside = 0, failed = 0;
  toast(`${list.length} ${list.length === 1 ? 'Foto wird' : 'Fotos werden'} hinzugefügt …`);
  let located = 0;
  for (const f of list) {
    const ex = await exifInfo(f);
    let d = date;
    if (!d) {
      d = ex.date || isoOf(new Date(f.lastModified));
      if (!state.start || d < state.start || d > state.end) { outside++; continue; }
    }
    try {
      const blob = await shrinkImage(f);
      const id = uid();
      await idb.set('ph-' + id, blob);
      const ph = { id, ts: Date.now() };
      if (ex.time) ph.time = ex.time;
      if (ex.lat != null) { ph.lat = ex.lat; ph.lon = ex.lon; located++; }
      jEntry(d).photos.push(ph);
      added++;
    } catch { failed++; }
  }
  if (located) renderPhotoMarkers();
  save(); renderJournal(); renderHomeIfVisible();
  const parts = [`${added} ${added === 1 ? 'Foto' : 'Fotos'} hinzugefügt${located ? ` (${located} mit Standort auf der Karte)` : ''}`];
  if (outside) parts.push(`${outside} außerhalb des Reisezeitraums übersprungen`);
  if (failed) parts.push(`${failed} ließen sich nicht öffnen (z. B. HEIC – in der Kamera „Kompatibel/JPEG“ wählen)`);
  toast(parts.join(' · ') + '.', !added);
}
$('#jAuto').onchange = e => { const f = e.target.files; addPhotos(f); e.target.value = ''; };

const openJDays = new Set();                         // leere Tage, die gerade aufgeklappt sind
function renderJournal(){
  const ds = days(), n = ds.length, box = $('#jDays');
  $('#journalSec').classList.toggle('no-dates', !n);
  if (!n) { $('#jSum').textContent = ''; return; }
  let texts = 0, photos = 0;
  let vids = 0;
  Object.values(journal()).forEach(e => { if (e.text?.trim()) texts++; photos += e.photos?.length || 0; vids += e.videos?.length || 0; });
  $('#jSum').textContent = texts || photos || vids ? `${texts} ${texts === 1 ? 'Eintrag' : 'Einträge'} · ${photos} ${photos === 1 ? 'Foto' : 'Fotos'}${vids ? ` · ${vids} ${vids === 1 ? 'Video' : 'Videos'}` : ''}` : '';
  box.innerHTML = '';
  ds.forEach(d => {
    const date = addDaysIso(state.start, d.i - 1), e = journal()[date];
    const card = document.createElement('div');
    const full = jHasContent(e) || openJDays.has(date);
    card.className = 'jday' + (full ? '' : ' empty');
    card.style.setProperty('--c', dayColor(d.i));
    const p = dayPlace(d.i, n), wxe = p && wxCache[wxKey(p, date)], w = wxe && wxText(wxe);
    const places = state.stops.filter(s => effDay(s, n) === d.i).map(s => s.name);
    card.innerHTML = `<div class="jd-h"><b>Tag ${d.i}</b><span class="d">${esc(d.date)}${places.length ? ' · ' + esc(places.slice(0, 3).join(', ')) : ''}</span>
      ${w ? `<span class="w">${w.icon} ${w.main}</span>` : ''}${full ? '' : `<span class="jd-empty">${ti('pencil')} Schreiben</span>`}</div>`;
    if (!full) { card.onclick = () => { openJDays.add(date); renderJournal(); card.isConnected && setTimeout(() => $(`.jday[data-date="${date}"] textarea`)?.focus(), 30); }; }
    else {
      const en = jEntry(date);
      card.insertAdjacentHTML('beforeend', `<div class="moods">${MOODS.map(m => `<button type="button" class="${en.mood === m ? 'on' : ''}">${m}</button>`).join('')}</div>
        <div class="jd-tw"><textarea class="jd-text" placeholder="Wie war der Tag? Was habt ihr erlebt, gegessen, entdeckt …">${esc(en.text)}</textarea>${micBtn()}</div>
        <div class="jd-photos"></div>`);
      card.querySelectorAll('.moods button').forEach(b => b.onclick = () => { en.mood = en.mood === b.textContent ? '' : b.textContent; save(); renderJournal(); });
      let tm;
      card.querySelector('textarea').oninput = ev => { en.text = ev.target.value.slice(0, 5000); clearTimeout(tm); tm = setTimeout(() => { save(); }, 600); };
      card.querySelector('textarea').onblur = () => { clearTimeout(tm); save(); renderJSum(); };
      card.querySelector('.jd-tw .mic').onclick = e => dictate(e.currentTarget, appendTo(card.querySelector('textarea')));
      const grid = card.querySelector('.jd-photos');
      en.photos.forEach((ph, k) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ph'; b.title = ph.caption || '';
        b.innerHTML = '<img alt="" loading="lazy">';
        photoUrl(ph.id).then(u => { if (u) b.querySelector('img').src = u; else b.innerHTML = `<span style="color:var(--faint);font-size:11px">${navigator.onLine ? 'lädt …' : 'offline'}</span>`; });
        b.onclick = () => openPhoto(date, k);
        grid.appendChild(b);
      });
      grid.insertAdjacentHTML('beforeend', `<label class="addph"><input type="file" accept="image/*" multiple hidden><span>${ti('camera-plus')}Fotos</span></label>`);
      grid.querySelector('.addph input').onchange = ev => { addPhotos(ev.target.files, date); ev.target.value = ''; };
      // Videos: Datei bleibt auf diesem Gerät, dazu optional ein Link (z. B. Google Fotos/YouTube) für alle Geräte
      const vb = document.createElement('div'); vb.className = 'jd-videos';
      (en.videos || []).forEach((v, k) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'vd'; b.title = v.name || 'Video';
        if (v.thumb) b.style.backgroundImage = `url("${v.thumb}")`;
        b.innerHTML = `${ti('player-play')}${v.link ? `<span class="lk">${ti('link')}</span>` : ''}<small>${esc(v.name || 'Video')}${v.dur ? ' · ' + fmtDur(v.dur) : ''}</small>`;
        idb.get('vd-' + v.id).then(bl => { if (!bl && !v.link) b.classList.add('away'); }).catch(() => {});
        b.onclick = () => openVideoItem(date, k);
        vb.appendChild(b);
      });
      vb.insertAdjacentHTML('beforeend', `<label class="addvd"><input type="file" accept="video/*" multiple hidden>${ti('video-plus')}Video</label><button type="button" class="addvd lnk">${ti('link-plus')}Video-Link</button>`);
      vb.querySelector('.addvd input').onchange = ev => { addVideos(ev.target.files, date); ev.target.value = ''; };
      vb.querySelector('.addvd.lnk').onclick = () => addVideoLink(date);
      card.appendChild(vb);
      card.appendChild(audioRow(date, en));
    }
    card.dataset.date = date;
    box.appendChild(card);
  });
}
const renderJSum = () => { const n = days().length; if (n) { let t = 0, p = 0; Object.values(journal()).forEach(e => { if (e.text?.trim()) t++; p += e.photos?.length || 0; }); $('#jSum').textContent = t || p ? `${t} ${t === 1 ? 'Eintrag' : 'Einträge'} · ${p} ${p === 1 ? 'Foto' : 'Fotos'}` : ''; } };

// ---------- Videos im Tagebuch ----------
const fmtDur = s => { s = Math.round(s); return s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
// Vorschaubild (kleines JPEG) aus dem Video – wird mit abgeglichen, damit andere Geräte es sehen
function videoThumb(file){
  return new Promise(res => {
    const v = document.createElement('video'), u = URL.createObjectURL(file);
    let done = false; const fin = r => { if (done) return; done = true; URL.revokeObjectURL(u); res(r); };
    v.muted = true; v.playsInline = true; v.preload = 'metadata'; v.src = u;
    v.onloadedmetadata = () => { try { v.currentTime = Math.min(1, (v.duration || 2) / 3); } catch { fin({ dur: v.duration }); } };
    v.onseeked = () => {
      try {
        const w = 240, h = Math.round(w * (v.videoHeight || 9) / (v.videoWidth || 16)), c = document.createElement('canvas');
        c.width = w; c.height = h; c.getContext('2d').drawImage(v, 0, 0, w, h);
        fin({ thumb: c.toDataURL('image/jpeg', .7), dur: v.duration });
      } catch { fin({ dur: v.duration }); }
    };
    v.onerror = () => fin({});
    setTimeout(() => fin({}), 10000);
  });
}
async function addVideos(files, date){
  const list = [...files].filter(f => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|3gp)$/i.test(f.name));
  if (!list.length) return;
  toast(`${list.length} ${list.length === 1 ? 'Video wird' : 'Videos werden'} hinzugefügt …`);
  let added = 0;
  for (const f of list) {
    try {
      const id = uid(), info = await videoThumb(f);
      await idb.set('vd-' + id, f);
      const en = jEntry(date); (en.videos ||= []).push({ id, name: f.name.replace(/\.[^.]+$/, '').slice(0, 60), size: f.size, ts: Date.now(), ...(info.thumb && info.thumb.length < 90000 ? { thumb: info.thumb } : {}), ...(Number.isFinite(info.dur) ? { dur: Math.round(info.dur) } : {}) });
      added++;
    } catch (e) { toast(e?.name === 'QuotaExceededError' ? 'Kein Speicherplatz mehr für dieses Video auf dem Gerät.' : 'Ein Video ließ sich nicht speichern.', true); }
  }
  save(); renderJournal(); renderHomeIfVisible();
  if (added) toast(`${added} ${added === 1 ? 'Video' : 'Videos'} hinzugefügt – liegt nur auf diesem Gerät. Tipp: Link (z. B. Google Fotos) ergänzen, dann klappt es überall.`);
}
const ytThumb = u => { const m = /(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/.exec(u || ''); return m ? `https://img.youtube.com/vi/${m[1]}/mqdefault.jpg` : ''; };
function addVideoLink(date){
  const link = prompt('Link zum Video (z. B. Google Fotos, YouTube, Dropbox):', 'https://');
  if (!link || !/^https:\/\/\S+$/i.test(link.trim()) || link.trim() === 'https://') { if (link && link !== 'https://') toast('Bitte einen Link eingeben, der mit https:// beginnt.', true); return; }
  const name = (prompt('Titel des Videos (optional):', '') || '').trim().slice(0, 60);
  const en = jEntry(date); (en.videos ||= []).push({ id: uid(), name: name || 'Video', link: link.trim().slice(0, 500), ts: Date.now(), ...(ytThumb(link) ? { thumb: ytThumb(link) } : {}) });
  save(); renderJournal();
}
let vdView = null;
async function openVideoItem(date, k){
  const v = jEntry(date).videos?.[k]; if (!v) return;
  vdView = { date, k, v };
  $('#vdFor').textContent = `${v.name || 'Video'}${v.dur ? ' · ' + fmtDur(v.dur) : ''}`;
  $('#vdLink').value = v.link || '';
  let bl = null; try { bl = await idb.get('vd-' + v.id); } catch {}
  const box = $('#vdBox');
  if (box.dataset.url) { URL.revokeObjectURL(box.dataset.url); delete box.dataset.url; }
  if (bl) {
    const u = URL.createObjectURL(bl); box.dataset.url = u;
    box.innerHTML = `<video id="vdPlayer" controls playsinline src="${u}"></video>`;
    $('#vdDown').hidden = false; $('#vdDown').href = u; $('#vdDown').download = (v.name || 'Video') + (bl.type.includes('quicktime') ? '.mov' : '.mp4');
  } else {
    box.innerHTML = `<div class="vd-away">${v.thumb ? `<img src="${esc(v.thumb)}" alt="" style="max-width:100%;border-radius:10px;margin-bottom:10px">` : ''}${v.link
      ? `${ti('link')} Dieses Video ist als Link gespeichert.<br><a class="btn gold-btn" style="margin-top:10px" href="${esc(v.link)}" target="_blank" rel="noopener">${ti('player-play')} Video öffnen</a>`
      : `${ti('device-mobile')} Das Video liegt auf dem Gerät, auf dem es hinzugefügt wurde.<br>Trag dort einen Link ein (z. B. Google Fotos), dann kannst du es hier ansehen.`}</div>`;
    $('#vdDown').hidden = true;
  }
  $('#vdDlg').hidden = false;
}
const closeVideoItem = () => { $('#vdBox').querySelector('video')?.pause(); $('#vdDlg').hidden = true; vdView = null; };
$('#vdClose').onclick = closeVideoItem;
$('#vdDlg').onclick = e => { if (e.target.id === 'vdDlg') closeVideoItem(); };
$('#vdSave').onclick = () => {
  if (!vdView) return;
  const l = $('#vdLink').value.trim();
  if (l && !/^https:\/\/\S+$/i.test(l)) { toast('Der Link muss mit https:// beginnen.', true); return; }
  if (l) { vdView.v.link = l.slice(0, 500); if (!vdView.v.thumb && ytThumb(l)) vdView.v.thumb = ytThumb(l); } else delete vdView.v.link;
  save(); closeVideoItem(); renderJournal();
};
$('#vdDel').onclick = async () => {
  if (!vdView || !confirm('Dieses Video aus dem Tagebuch entfernen?')) return;
  const en = jEntry(vdView.date); en.videos = en.videos.filter(x => x !== vdView.v);
  try { await idb.del('vd-' + vdView.v.id); } catch {}
  save(); closeVideoItem(); renderJournal();
};

// Fotoansicht – zeigt eine Liste von Fotos (aus einem Tag oder einer Gruppe auf der Karte)
let phView = null;                                   // { items: [{ date, id }], k }
const phRef = it => jEntry(it.date).photos.find(p => p.id === it.id);
const openPhoto = (date, k) => openPhotoList(jEntry(date).photos.map(p => ({ date, id: p.id })), k);
async function openPhotoList(items, k){
  items = items.filter(phRef);
  if (!items.length) { closePhoto(); return; }
  k = (k + items.length) % items.length;
  phView = { items, k };
  const it = items[k], ph = phRef(it), url = await photoUrl(ph.id);
  const n = days().length, i = state.start ? nightsBetween(state.start, it.date) + 1 : 0;
  $('#phImg').src = url || '';
  $('#phCap').value = ph.caption || '';
  $('#phPos').textContent = `${i >= 1 && i <= n ? `Tag ${i}` : dm(it.date)}${ph.time ? ' · ' + ph.time : ''} · ${k + 1}/${items.length}`;
  $('#phSave').href = url || '#'; $('#phSave').download = `${fileName(tripTitle(state))}-${it.date}-${k + 1}.jpg`;
  $('#phPrev').hidden = $('#phNext').hidden = items.length < 2;
  $('#phMap').hidden = ph.lat == null;
  $('#phLoc').classList.toggle('warn', ph.lat == null);
  $('#phLocMenu').hidden = true;
  $('#phDlg').hidden = false;
}
function closePhoto(){ $('#phDlg').hidden = true; phView = null; renderJournal(); renderPhotoMarkers(); }
$('#phClose').onclick = closePhoto;
$('#phDlg').onclick = e => { if (e.target.id === 'phDlg') closePhoto(); };
$('#phPrev').onclick = () => openPhotoList(phView.items, phView.k - 1);
$('#phNext').onclick = () => openPhotoList(phView.items, phView.k + 1);
document.addEventListener('keydown', e => {
  if ($('#phDlg').hidden || e.target.id === 'phCap') return;
  if (e.key === 'Escape') closePhoto();
  if (e.key === 'ArrowLeft') $('#phPrev').click();
  if (e.key === 'ArrowRight') $('#phNext').click();
});
$('#phCap').onchange = e => { const ph = phRef(phView.items[phView.k]); ph.caption = e.target.value.trim().slice(0, 200) || undefined; save(); };
$('#phDel').onclick = async () => {
  if (!confirm('Dieses Foto aus dem Tagebuch löschen?')) return;
  const it = phView.items[phView.k], list = jEntry(it.date).photos;
  const ph = list.splice(list.findIndex(p => p.id === it.id), 1)[0];
  try { await idb.del('ph-' + ph.id); } catch {}
  if (photoUrls[ph.id]) { URL.revokeObjectURL(photoUrls[ph.id]); delete photoUrls[ph.id]; }
  save();
  const rest = phView.items.filter(x => x !== it);
  rest.length ? openPhotoList(rest, Math.min(phView.k, rest.length - 1)) : closePhoto();
};
// Aufnahmeort festlegen: einen Ort des Tages wählen oder auf der Karte antippen (für Fotos ohne GPS)
let photoPick = null;                                 // { date, id } – nächstes Antippen der Karte setzt den Ort
$('#phLoc').onclick = () => {
  const it = phView.items[phView.k], ph = phRef(it), menu = $('#phLocMenu');
  if (!menu.hidden) { menu.hidden = true; return; }
  const n = days().length, i = state.start ? nightsBetween(state.start, it.date) + 1 : 0;
  const places = [...routed().filter(s => effDay(s, n) === i), ...staysOn(it.date).filter(y => y.lat != null)];
  menu.innerHTML = `<div class="pl-h">${L2('Wo wurde das Foto aufgenommen?', 'Where was this photo taken?')}</div>`
    + places.map((p, k) => `<button type="button" data-k="${k}">${ti(p.from ? 'bed' : 'map-pin')}${esc(p.name)}</button>`).join('')
    + `<button type="button" data-pick="1">${ti('hand-finger')}${L2('Auf der Karte antippen …', 'Tap on the map …')}</button>`
    + (ph.lat != null ? `<button type="button" data-clear="1" class="pl-clear">${ti('map-pin-off')}${L2('Ort entfernen', 'Remove location')}</button>` : '');
  menu.querySelectorAll('button').forEach(b => b.onclick = () => {
    if (b.dataset.clear) { delete ph.lat; delete ph.lon; save(); toast(L2('Ort entfernt.', 'Location removed.')); openPhotoList(phView.items, phView.k); return; }
    if (b.dataset.pick) {
      photoPick = { date: it.date, id: it.id }; closePhoto();
      if (matchMedia('(max-width:800px)').matches) document.documentElement.style.setProperty('--sheet', '18vh');
      toast(L2('Tippe jetzt auf die Stelle in der Karte, wo das Foto entstanden ist.', 'Now tap the spot on the map where the photo was taken.'), false, { label: L2('Abbrechen', 'Cancel'), fn: () => { photoPick = null; } });
      return;
    }
    const p = places[+b.dataset.k]; ph.lat = p.lat; ph.lon = p.lon; save(); renderPhotoMarkers();
    toast(L2(`Ort gesetzt: ${p.name}`, `Location set: ${p.name}`)); openPhotoList(phView.items, phView.k);
  });
  menu.hidden = false;
};
// Zum Aufnahmeort auf der Karte springen
$('#phMap').onclick = () => {
  const ph = phRef(phView.items[phView.k]); if (ph?.lat == null) return;
  closePhoto();
  if (matchMedia('(max-width:800px)').matches) document.documentElement.style.setProperty('--sheet', '18vh');   // Handy: Panel klein, Karte groß
  map.flyTo([ph.lat, ph.lon], 17);
};
$('#phCover').onclick = async () => {
  const ph = phRef(phView.items[phView.k]);
  const blob = await idb.get('ph-' + ph.id); if (!blob) return;
  await setTripImage(state.id, blob);
  state.img = Date.now(); state.imgCredit = null; setImgHave(state.id, state.img);
  save(); renderHero(days().length); renderHomeIfVisible();
  toast('Als Titelbild der Reise übernommen.');
};

// ---------- Fotos auf der Karte ----------
// Fotos mit GPS-Standort erscheinen genau dort als Vorschaubild. Fotos ohne Standort zeigt die App beim Ort
// des jeweiligen Tages (gestrichelter Rahmen = „ungefähr“). Nahe beieinanderliegende Fotos werden gebündelt.
const photoLayer = L.layerGroup().addTo(map);
let mapPhotos = localStorage.getItem('reiseplaner.mapPhotos') !== '0';
function photoPoints(){
  const n = days().length, pts = [];
  Object.entries(journal()).forEach(([date, e]) => (e.photos || []).forEach(p => {
    if (p.lat != null) { pts.push({ date, id: p.id, lat: p.lat, lon: p.lon, exact: true }); return; }
    const i = state.start ? nightsBetween(state.start, date) + 1 : 0;
    const pl = i >= 1 && i <= n ? dayPlace(i, n) : null;
    if (pl) pts.push({ date, id: p.id, lat: pl.lat, lon: pl.lon, exact: false });
  }));
  return pts;
}
function renderPhotoMarkers(){
  photoLayer.clearLayers();
  if (!state || !mapPhotos || !state.journal) return;
  const pts = photoPoints();
  $('.photo-ctl')?.classList.toggle('has', pts.length > 0);
  if (!pts.length) return;
  // Bündeln: alles, was auf dem Bildschirm in dasselbe 64-px-Feld fällt
  const groups = new Map();
  pts.forEach(p => {
    const lp = map.latLngToLayerPoint([p.lat, p.lon]);
    const k = `${Math.floor(lp.x / 64)}:${Math.floor(lp.y / 64)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(p);
  });
  const n = days().length;
  groups.forEach(g => {
    const exact = g.filter(p => p.exact), base = exact.length ? exact : g;
    const lat = base.reduce((s, p) => s + p.lat, 0) / base.length, lon = base.reduce((s, p) => s + p.lon, 0) / base.length;
    const icon = L.divIcon({ className: '', iconSize: [52, 52], iconAnchor: [26, 61], tooltipAnchor: [0, -60],
      html: `<div class="phpin${exact.length ? '' : ' approx'}"><img alt=""><span class="cnt">${g.length > 1 ? g.length : ''}</span></div>` });
    const m = L.marker([lat, lon], { icon, zIndexOffset: 900 }).addTo(photoLayer);
    photoUrl(g[0].id).then(u => { const img = m.getElement()?.querySelector('img'); if (img && u) img.src = u; });
    const dayNos = [...new Set(g.map(p => nightsBetween(state.start, p.date) + 1))].filter(i => i >= 1 && i <= n).sort((a, b) => a - b);
    m.bindTooltip(`${g.length} ${g.length === 1 ? 'Foto' : 'Fotos'}${dayNos.length ? ' · Tag ' + dayNos.join(', ') : ''}${exact.length ? '' : ' · Ort ungefähr (Foto ohne GPS)'}`, { direction: 'top' });
    m.on('click', () => openPhotoList(g.sort((a, b) => a.date.localeCompare(b.date)).map(p => ({ date: p.date, id: p.id })), 0));
  });
}
map.on('zoomend', renderPhotoMarkers);
// Schalter auf der Karte: Fotos ein/aus
const PhotoCtl = L.Control.extend({
  options: { position: 'topright' },
  onAdd(){
    const b = L.DomUtil.create('button', 'photo-ctl');
    b.type = 'button'; b.title = 'Tagebuchfotos auf der Karte ein-/ausblenden'; b.innerHTML = ti('photo');
    b.classList.toggle('off', !mapPhotos);
    L.DomEvent.disableClickPropagation(b);
    b.onclick = () => {
      mapPhotos = !mapPhotos; localStorage.setItem('reiseplaner.mapPhotos', mapPhotos ? '1' : '0');
      b.classList.toggle('off', !mapPhotos); renderPhotoMarkers();
      toast(mapPhotos ? 'Tagebuchfotos auf der Karte eingeblendet.' : 'Tagebuchfotos ausgeblendet.');
    };
    return b;
  }
});
new PhotoCtl().addTo(map);

// ---------- Reise als Film abspielen ----------
// Vorspann → je Tag: Titel, Kamera fliegt hin, Route wird gezeichnet (mit Verkehrsmittel-Symbol), Stopps
// erscheinen, Tagebuchfotos und -text werden eingeblendet → Abspann mit Zahlen.
const MODE_EMOJI = { car: '🚗', walk: '🚶', bus: '🚌', train: '🚆', plane: '✈️' };
const P = { run: 0, paused: false, speed: 1, skip: false, layer: null, rec: null };
class PlayStop extends Error {}
// Warten, das Pause, Tempo, „Nächster Tag“ und Abbrechen beachtet
async function pwait(ms, token){
  for (let t = 0; t < ms;) {
    if (token !== P.run) throw new PlayStop();
    if (P.skip) return;
    await new Promise(r => setTimeout(r, 40));
    if (!P.paused) t += 40 * P.speed;
  }
}
const plShow = (sel, on) => $(sel).classList.toggle('show', on);
function plBanner(h, s, q){
  $('#plBanner').innerHTML = `<div class="h">${h}</div>${s ? `<div class="s">${s}</div>` : ''}${q ? `<div class="q">„${q}“</div>` : ''}`;
  plShow('#plBanner', true);
}
async function plFly(bounds, token, maxZoom = 13){
  if (!bounds.isValid()) return;
  const mob = matchMedia('(max-width:800px)').matches;
  map.flyToBounds(bounds, { paddingTopLeft: [60, mob ? 150 : 140], paddingBottomRight: [60, mob ? 260 : 220], maxZoom, duration: 1.6 / P.speed });
  await pwait(1700, token);
}
// Ein Wegstück Stück für Stück zeichnen, das Verkehrsmittel-Symbol fährt vorne mit
// Sternenhimmel einmal zufällig erzeugen (viele Schatten eines winzigen Punkts)
function plMakeStars(){
  const w = innerWidth, h = innerHeight, sh = [];
  for (let i = 0; i < 140; i++) sh.push(`${Math.round(Math.random() * w)}px ${Math.round(Math.random() * h * .75)}px 0 ${Math.random() < .15 ? 1 : 0}px rgba(255,255,255,${(.4 + Math.random() * .6).toFixed(2)})`);
  $('#plStars').style.boxShadow = sh.join(',');
}
function plResetFx(){
  ['#plNight', '#plDawn', '#plTitle'].forEach(s => $(s).className = $(s).className.split(' ')[0]);
  $('#plTitle').innerHTML = '';
}
// Leiser Glockenklang beim Tageswechsel (nur wenn Musik läuft)
function musicChime(){
  if (!M.ctx || !M.on || M.ctx.state !== 'running') return;
  const t = M.ctx.currentTime + .02;
  [[1318.5, .07, 0], [1975.5, .04, 0], [1760, .05, .18], [2637, .025, .18]].forEach(([f, v, d]) =>
    tone(f, t + d, .05, { vol: v * musicVol * 1.4, attack: .005, release: 2.2, send: .7 }));
}
// Übergang zum nächsten Tag: Nacht (mit Unterkunft) → großer Tagestitel während die Kamera fliegt → Sonnenaufgang
async function plDayTransition(g, gi, groups, bounds, token){
  const t = state, n = days().length, date = addDaysIso(t.start, g.d.i - 1);
  const long = new Date(date + 'T12:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' });
  const p = dayPlace(g.d.i, n), wxe = p && wxCache[wxKey(p, date)], w = wxe && wxText(wxe);
  const places = g.stops.slice(0, 3).map(s => esc(s.name) + (filmTr(s) ? ` <span class="pl-tr">${esc(filmTr(s))}</span>` : '')).join(' · ');
  let night = '';
  if (gi > 0) {
    const prevI = groups[gi - 1].d.i, nights = g.d.i - prevI;
    const stay = staysOn(addDaysIso(t.start, g.d.i - 2))[0], np = nightPlace(g.d.i - 1, n);
    const city = (stay?.lat != null && cityOf(stay)) || (np && cityOf(np));               // Stadtname (bereits bekannt / gespeichert)
    const where = city ? `in ${esc(city)}` : np ? `bei ${esc(np.name)}` : '';
    night = `🌙 ${nights > 1 ? `${nights} Nächte` : 'Gute Nacht'} ${where}${stay ? `<small>${esc(stay.name)}</small>` : ''}`;
  }
  const T = $('#plTitle');
  T.className = 'pl-title';
  T.innerHTML = `<div>${night ? `<div class="nt">${night}</div>` : ''}<div class="dy"><div class="k">Tag</div><div class="big">${g.d.i}</div>
    <div class="dt">${esc(long)}</div><div class="rule"></div><div class="pl">${[places, w ? `${w.icon} ${w.main}` : ''].filter(Boolean).join(' &nbsp; ')}</div></div></div>`;
  if (night) {
    $('#plNight').classList.add('show');
    await pwait(700, token);
    T.classList.add('show', 'is-night');
    await pwait(1700, token);
  } else T.classList.add('show');
  // Tagestitel einblenden, Glocke, Kamera fliegt im Hintergrund zum neuen Tag
  T.classList.remove('is-night'); T.classList.add('is-day');
  musicChime();
  const fly = bounds ? plFly(bounds, token, g.stops.length > 1 ? 15 : 12) : Promise.resolve();
  await pwait(1300, token);
  // Sonnenaufgang: Nacht weg, warmes Licht kurz an und langsam wieder aus
  $('#plDawn').classList.add('show');
  $('#plNight').classList.remove('show');
  await fly;
  await pwait(500, token);
  T.classList.add('out');
  $('#plDawn').classList.remove('show');
  await pwait(500, token);
  T.className = 'pl-title'; T.innerHTML = '';
}

async function plLeg(leg, color, token, layer = P.layer){
  const pts = leg.geom?.length ? leg.geom : [[leg.a.lat, leg.a.lon], [leg.b.lat, leg.b.lon]];
  const m = MODES[leg.mode];
  // dunkle Kontur darunter, damit die Linie auch auf orangen Straßen der Karte gut zu sehen ist
  const casing = L.polyline([pts[0]], { color: '#0b1120', weight: (m.weight || 5) + 5, opacity: .55, lineCap: 'round', lineJoin: 'round', plCasing: true }).addTo(layer);
  const line = L.polyline([pts[0]], { color, weight: (m.weight || 5) + 1, opacity: 1, dashArray: m.line, lineCap: 'round' }).addTo(layer);
  const mover = L.marker(pts[0], { icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="pl-mover">${MODE_EMOJI[leg.mode] || '•'}</div>` }), zIndexOffset: 2000, interactive: false }).addTo(layer);
  // Dauer nach Strecke: kurze Fußwege schnell, lange Strecken etwas länger (1,4–3,2 s)
  const dur = Math.min(3200, 1400 + Math.sqrt((leg.dist || 1000) / 1000) * 120);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1] || 1;
  for (let t = 0; t <= dur;) {
    if (token !== P.run) throw new PlayStop();
    if (P.skip) break;
    const target = total * Math.min(1, t / dur);
    let i = cum.findIndex(c => c >= target); if (i < 1) i = 1;
    const f = (target - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
    const head = [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f];
    const part = pts.slice(0, i).concat([head]);
    line.setLatLngs(part); casing.setLatLngs(part);
    mover.setLatLng(head);
    await new Promise(r => setTimeout(r, 30));
    if (!P.paused) t += 30 * P.speed;
  }
  line.setLatLngs(pts); casing.setLatLngs(pts);
  layer.removeLayer(mover);
}
// Übersetzung zum Ortsnamen für den Film: Originalname (Landessprache), sonst deutsche Übersetzung bzw. Name in Landessprache
const filmTr = s => { const n = String(s.name || '').toLowerCase(); const t = [s.local, s.trans, s.localMt].find(x => x && x.toLowerCase() !== n); return t || ''; };
function plStopPin(s, num, color){
  L.marker([s.lat, s.lon], { interactive: false, zIndexOffset: 1500, icon: L.divIcon({ className: '', iconSize: [0, 0], iconAnchor: [14, 14],
    html: `<div class="pl-stop" style="--c:${color}"><span class="n">${num}</span><span class="t">${esc(s.name)}${filmTr(s) ? `<small>${esc(filmTr(s))}</small>` : ''}</span></div>` }) }).addTo(P.layer);
}
async function plPhotos(date, token){
  const ps = (journal()[date]?.photos || []).slice(0, 4);
  const box = $('#plPhotos'); box.innerHTML = '';
  await plExtras(date, token);                                    // Stempelheft und Videos dieses Tages
  if (!ps.length) return false;
  for (const [k, p] of ps.entries()) {
    const u = await photoUrl(p.id); if (!u) continue;
    const el = document.createElement('div');
    el.className = 'pl-photo'; el.style.setProperty('--r', `${(k % 2 ? 1 : -1) * (2 + k * 1.5)}deg`);
    el.innerHTML = `<img alt="" src="${u}">${p.caption ? `<span>${esc(p.caption)}</span>` : ''}`;
    box.appendChild(el);
    setTimeout(() => el.classList.add('show'), 60 + k * 220);
  }
  await pwait(3200, token);
  box.querySelectorAll('.pl-photo').forEach(el => el.classList.remove('show'));
  await pwait(500, token);
  box.innerHTML = '';
  return true;
}
// Reisefilm-Extras: an diesem Tag gesammelte Stempel/Karten (als Stempel mit rotem Siegel) und das erste Video des Tages
async function plExtras(date, token){
  const box = $('#plPhotos');
  const col = (state.collect || []).filter(c => c.done && c.date === date).slice(0, 4);
  if (col.length) {
    box.innerHTML = '';
    for (const [k, c] of col.entries()) {
      const u = c.photo ? await photoUrl(c.photo) : null;
      const el = document.createElement('div');
      el.className = 'pl-photo pl-stamp'; el.style.setProperty('--r', `${(k % 2 ? -1 : 1) * (3 + k * 2)}deg`);
      el.innerHTML = `${u ? `<img alt="" src="${u}">` : `<div class="pl-st-ic">${ti(colIcon(c))}</div>`}<i class="pl-seal">✓</i><span>${esc(c.name)}</span>`;
      box.appendChild(el);
      setTimeout(() => el.classList.add('show'), 60 + k * 260);
    }
    await pwait(3000, token);
    box.querySelectorAll('.pl-photo').forEach(el => el.classList.remove('show'));
    await pwait(500, token); box.innerHTML = '';
  }
  const vids = journal()[date]?.videos || [];
  for (const v of vids) {
    let bl = null; try { bl = await idb.get('vd-' + v.id); } catch {}
    if (!bl) continue;
    const u = URL.createObjectURL(bl), el = document.createElement('div');
    el.className = 'pl-video';
    el.innerHTML = `<video muted playsinline autoplay src="${u}"></video><span>${ti('movie')} ${esc(v.name || 'Video')}</span>`;
    box.innerHTML = ''; box.appendChild(el);
    const vd = el.querySelector('video'); vd.playbackRate = Math.min(2, P.speed);
    try { await vd.play(); } catch {}
    setTimeout(() => el.classList.add('show'), 40);
    await pwait(Math.min(7000, Math.max(3000, (v.dur || 6) * 1000)), token);
    el.classList.remove('show'); await pwait(400, token);
    vd.pause(); URL.revokeObjectURL(u); box.innerHTML = '';
    break;                                                         // ein Video pro Tag reicht für den Film
  }
}
function plDots(i, n){ $('#plDots').innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join(''); }

async function playTrip(){
  const token = ++P.run;
  P.paused = false; P.skip = false; P.ended = false;
  $('#plPause').innerHTML = ti('player-pause');
  musicStart().catch(e => console.warn('Musik', e));                     // sofort (der Klick erlaubt dem Browser den Ton)
  plResetFx(); plMakeStars();
  const ds = days(), n = ds.length, route = routed(), t = state;
  if (route.length < 1) { toast('Zum Abspielen braucht die Reise mindestens einen Stopp.', true); stopPlayer(); return; }
  if (!lastLegs.length && route.length > 1) await drawRoute();            // Wege mit echten Straßen-/Fußwegen
  const legs = lastLegs.length ? lastLegs : route.slice(1).map((b, i) => ({ a: route[i], b, mode: legMode(b) }));
  [routeLayer, markerLayer, photoLayer, searchLayer].forEach(l => map.removeLayer(l));
  P.layer?.remove(); P.layer = L.layerGroup().addTo(map);
  document.body.classList.add('playing');
  $('#tripPlayer').hidden = false;
  setTimeout(() => map.invalidateSize(), 50);
  try {
    // Vorspann
    const cover = await tripImage(t.id);
    $('#plCard').innerHTML = `<div class="in">${cover ? `<div class="cov" style="--img:url('${cover}')"></div>` : ''}<div class="k">${ti('plane-departure')} Reiseplaner</div><h2>${esc(tripTitle(t))}</h2><div class="d">${esc(dn.of(t.country))} · ${esc(rangeShort(t))}</div></div>`;
    plShow('#plCard', true);
    map.fitBounds(L.latLngBounds(route.map(s => [s.lat, s.lon])).pad(.4));
    await pwait(3000, token);
    plShow('#plCard', false);
    await pwait(600, token);
    const numOf = Object.fromEntries(route.map((s, i) => [s.id, i + 1]));
    const colorOf = s => n ? dayColor(effDay(s, n)) : COLORS[0];
    plStopPin(route[0], 1, colorOf(route[0]));
    const dayLayers = [];
    // Tage (ohne Zeitraum: alles als ein Abschnitt)
    const groups = n ? ds.map(d => ({ d, stops: route.filter(s => effDay(s, n) === d.i) })).filter(g => g.stops.length || jHasContent(journal()[addDaysIso(t.start, g.d.i - 1)]))
                     : [{ d: null, stops: route }];
    for (const [gi, g] of groups.entries()) {
      P.skip = false;
      plDots(gi, groups.length);
      const date = g.d ? addDaysIso(t.start, g.d.i - 1) : null;
      const e = date ? journal()[date] : null;
      const p = g.d ? dayPlace(g.d.i, n) : null, wxe = p && date && wxCache[wxKey(p, date)], w = wxe && wxText(wxe);
      const quote = e?.text?.trim() ? (e.text.trim().length > 110 ? e.text.trim().slice(0, 110).replace(/\s\S*$/, '') + ' …' : e.text.trim()) : '';
      // Wege der Vortage etwas zurücknehmen, damit der neue Tag hervorsticht
      dayLayers.forEach(dl => dl.eachLayer(l => l.setStyle?.({ opacity: l.options.plCasing ? .25 : .45 })));
      const dayLayer = L.layerGroup().addTo(P.layer); dayLayers.push(dayLayer);
      // Kamera auf den Tag (inkl. Anreise vom Vortag)
      const first = route.indexOf(g.stops[0]);
      const view = (first > 0 ? [route[first - 1]] : []).concat(g.stops);
      const bounds = view.length ? L.latLngBounds(view.map(s => [s.lat, s.lon])) : null;
      if (g.d) await plDayTransition(g, gi, groups, bounds, token);       // Nacht → Tagestitel → Sonnenaufgang
      else if (bounds) await plFly(bounds, token, 13);
      P.skip = false;
      plBanner(g.d ? `Tag ${g.d.i} <span style="font-size:.6em;color:var(--gold2)">${esc(g.d.date)}</span> ${e?.mood || ''}` : esc(tripTitle(t)),
        [g.stops.map(s => esc(s.name)).slice(0, 4).join(' · '), w ? `${w.icon} ${w.main}` : ''].filter(Boolean).join(' &nbsp; '), quote && esc(quote));
      // Wege des Tages zeichnen, Stopps nacheinander „aufploppen“ lassen
      for (const s of g.stops) {
        const leg = legs.find(l => l.b === s || l.b?.id === s.id);
        if (leg) await plLeg(leg, colorOf(s), token, dayLayer);
        if (route.indexOf(s) > 0) plStopPin(s, numOf[s.id], colorOf(s));
        await pwait(500, token);
      }
      if (date) await plPhotos(date, token);
      await pwait(900, token);
      plShow('#plBanner', false);
      await pwait(400, token);
    }
    // Abspann
    plResetFx();
    dayLayers.forEach(dl => dl.eachLayer(l => l.setStyle?.({ opacity: l.options.plCasing ? .55 : 1 })));   // ganze Route wieder kräftig
    plDots(groups.length, groups.length);
    map.flyToBounds(L.latLngBounds(route.map(s => [s.lat, s.lon])), { padding: [80, 80], duration: 1.6 / P.speed });
    const km = legs.reduce((sum, l) => sum + (l.dist || 0), 0);
    const nPh = Object.values(t.journal || {}).reduce((s, e) => s + (e.photos?.length || 0), 0);
    await pwait(1800, token);
    $('#plCard').innerHTML = `<div class="in"><div class="k">Was für eine Reise</div><h2>${esc(tripTitle(t))}</h2>
      <div class="stats"><div><b>${n || '–'}</b><span>Tage</span></div><div><b>${route.length}</b><span>Stopps</span></div>
      <div><b>${km ? Math.round(km / 1000).toLocaleString(LOC) : '–'}</b><span>km</span></div>${nPh ? `<div><b>${nPh}</b><span>Fotos</span></div>` : ''}</div></div>`;
    plShow('#plCard', true);
    await pwait(1500, token);
    musicFade(3.5 / P.speed);                                              // Musik zum Schluss ausblenden
    await pwait(3000, token);
    if (P.rec) { P.rec.stop(); return; }                                  // Aufnahme läuft: danach automatisch beenden
    $('#plPause').innerHTML = ti('player-play');                          // am Ende: Play = nochmal
    P.paused = true; P.ended = true;
  } catch (e) {
    if (!(e instanceof PlayStop)) { console.error(e); stopPlayer(); }
  }
}
function stopPlayer(){
  P.run++; P.ended = false;
  if (P.rec && P.rec.state !== 'inactive') P.rec.stop();
  musicStop(true);
  plResetFx();
  $('#tripPlayer').hidden = true;
  ['#plBanner', '#plCard'].forEach(s => plShow(s, false));
  $('#plPhotos').innerHTML = '';
  document.body.classList.remove('playing');
  P.layer?.remove(); P.layer = null;
  [routeLayer, markerLayer, searchLayer].forEach(l => l.addTo(map));
  photoLayer.addTo(map);
  setTimeout(() => { map.invalidateSize(); if (state) { renderPhotoMarkers(); fitAll(); } }, 80);
}
$('#playBtn').onclick = () => { if (matchMedia('(max-width:800px)').matches) closeModePicker(); playTrip(); };
$('#plClose').onclick = stopPlayer;
$('#plPause').onclick = () => {
  if (P.ended) { $('#plCard').classList.remove('show'); playTrip(); return; }
  P.paused = !P.paused; $('#plPause').innerHTML = ti(P.paused ? 'player-play' : 'player-pause');
  musicPause(P.paused);
};
$('#plNext').onclick = () => { P.skip = true; };
$('#plRestart').onclick = () => { ['#plBanner', '#plCard'].forEach(s => plShow(s, false)); $('#plPhotos').innerHTML = ''; playTrip(); };
$('#plSpeed').onclick = () => { P.speed = P.speed === 1 ? 2 : P.speed === 2 ? 0.5 : 1; $('#plSpeed').textContent = (P.speed === .5 ? '½' : P.speed) + '×'; };
document.addEventListener('keydown', e => {
  if ($('#tripPlayer').hidden) return;
  if (e.key === 'Escape') stopPlayer();
  if (e.key === ' ') { e.preventDefault(); $('#plPause').click(); }
  if (e.key === 'ArrowRight') $('#plNext').click();
});

// Als Video aufnehmen (PC-Browser): der Browser fragt, welcher Tab aufgenommen wird → diesen Tab wählen.
// Danach läuft der Film einmal durch und wird als .webm gespeichert. Auf Handys bieten Browser das nicht an.
$('#plRec').hidden = !(navigator.mediaDevices?.getDisplayMedia && window.MediaRecorder);
$('#plRec').onclick = async () => {
  if (P.rec) { P.rec.stop(); return; }
  let stream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: 'include' });
  } catch { toast('Aufnahme abgebrochen.'); return; }
  // Musik direkt ins Video mischen (Bild vom Tab + Ton aus dem Musik-Erzeuger)
  let tracks = stream.getVideoTracks();
  if (musicChoice !== 'none') { try { musicCtx(); tracks = tracks.concat(M.dest.stream.getAudioTracks()); } catch {} }
  const mixed = new MediaStream(tracks), withAudio = tracks.length > 1;
  const type = (withAudio ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus'] : []).concat(['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']).find(t => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(mixed, type ? { mimeType: type, videoBitsPerSecond: 6e6 } : undefined), chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.onstop = () => {
    stream.getTracks().forEach(tr => tr.stop());
    P.rec = null; $('#plRec').classList.remove('on'); $('#tripPlayer').classList.remove('rec');
    const blob = new Blob(chunks, { type: 'video/webm' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = fileName(tripTitle(state)) + '.webm'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast(`Video gespeichert (${(blob.size / 1048576).toFixed(1)} MB) – liegt in deinen Downloads.`);
  };
  stream.getVideoTracks()[0].onended = () => { if (rec.state !== 'inactive') rec.stop(); };
  P.rec = rec; $('#plRec').classList.add('on'); $('#tripPlayer').classList.add('rec');   // Bedienleiste wird ausgeblendet, damit sie nicht im Video ist
  P.speed = 1; $('#plSpeed').textContent = '1×';
  rec.start(500);
  ['#plBanner', '#plCard'].forEach(s => plShow(s, false)); $('#plPhotos').innerHTML = '';
  playTrip();
};

// ---------- Musik zum Reisefilm ----------
// Die eingebaute Musik wird live im Browser erzeugt (Web Audio) – frei von Rechten, ohne Datei, auch offline.
// Pro Reise immer dieselbe Melodie (Zufall mit der Reise als „Startwert“). Alternativ eigene Musikdatei.
const MUSIC_STYLES = {
  relax:     { label: 'Entspannt',  bpm: 74,  chords: [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]], icon: 'sun' },
  adventure: { label: 'Abenteuer',  bpm: 112, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], icon: 'mountain' },
  romance:   { label: 'Romantisch', bpm: 64,  chords: [[62, 66, 69], [59, 62, 66], [55, 59, 62], [57, 61, 64]], icon: 'heart' }
};
let musicChoice = localStorage.getItem('reiseplaner.music') || 'relax';
let musicVol = +(localStorage.getItem('reiseplaner.musicVol') || .7);
const M = { ctx: null, master: null, dest: null, delay: null, noise: null, timer: null, next: 0, step: 0, style: null, rng: Math.random, audio: null, on: false };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function seeded(str){ let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
function musicCtx(){
  if (M.ctx) return M.ctx;
  const c = M.ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = c.createDynamicsCompressor();
  M.master = c.createGain(); M.master.gain.value = 0;
  M.master.connect(comp); comp.connect(c.destination);
  M.dest = c.createMediaStreamDestination(); comp.connect(M.dest);           // für die Video-Aufnahme
  // Echo für mehr Raum
  M.delay = c.createDelay(); M.delay.delayTime.value = .36;
  const fb = c.createGain(), wet = c.createGain(); fb.gain.value = .32; wet.gain.value = .3;
  M.delay.connect(fb); fb.connect(M.delay); M.delay.connect(wet); wet.connect(M.master);
  const nb = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  M.noise = nb;
  return c;
}
function tone(freq, t, dur, { type = 'sine', vol = .1, attack = .01, release = .3, filter = 0, send = 0, detune = 0 } = {}){
  const c = M.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq; o.detune.value = detune;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.setTargetAtTime(0, t + Math.max(attack, dur), release / 3);
  let n = o;
  if (filter) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); n = f; }
  n.connect(g); g.connect(M.master);
  if (send) { const s = c.createGain(); s.gain.value = send; g.connect(s); s.connect(M.delay); }
  o.start(t); o.stop(t + dur + release + .2);
}
function kick(t){ const c = M.ctx, o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .14);
  g.gain.setValueAtTime(.45, t); g.gain.exponentialRampToValueAtTime(.001, t + .28);
  o.connect(g); g.connect(M.master); o.start(t); o.stop(t + .3); }
function hat(t, vol = .05){ const c = M.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = M.noise; f.type = 'highpass'; f.frequency.value = 7500;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .06);
  s.connect(f); f.connect(g); g.connect(M.master); s.start(t); s.stop(t + .08); }

// Ein Achtel-Schritt der Musik: Flächen, Bass, Arpeggio, Melodie (und bei „Abenteuer“ Schlagzeug)
function musicStep(t){
  const st = M.style, e = 60 / st.bpm / 2, bar = Math.floor(M.step / 8), pos = M.step % 8;
  const ch = st.chords[bar % st.chords.length], r = M.rng, key = M.key;
  if (pos === 0) {
    ch.forEach(n => { tone(mtof(n), t, e * 7.6, { type: 'triangle', vol: .035, attack: .7, release: 1.4, filter: 1400 });
                      tone(mtof(n), t, e * 7.6, { type: 'sawtooth', vol: .012, attack: .9, release: 1.4, filter: 900, detune: 7 }); });
  }
  if (pos === 0 || pos === 4) tone(mtof(ch[0] - 12), t, e * 3, { type: 'sine', vol: key === 'adventure' ? .2 : .14, release: .25 });
  if (key === 'relax' && pos % 2 === 0) tone(mtof(ch[(pos / 2) % 3] + 12), t, e * 1.6, { vol: .07, release: .5, send: .55 });
  if (key === 'adventure') {
    const up = [0, 1, 2, 1, 0, 1, 2, 1][pos];
    tone(mtof(ch[up] + 12 + (pos > 3 ? 12 : 0)), t, e * .8, { type: 'triangle', vol: .055, release: .12, filter: 2600, send: .35 });
    if (pos === 0 || pos === 4 || (pos === 6 && r() < .5)) kick(t);
    if (pos % 2 === 1) hat(t); else if (r() < .3) hat(t, .025);
  }
  if (key === 'romance' && [0, 3, 6].includes(pos)) {
    const n = ch[[0, 2, 1][[0, 3, 6].indexOf(pos)]] + 12;
    tone(mtof(n), t, e * 2.6, { vol: .08, release: 1.1, send: .45 });
    tone(mtof(n), t, e * 2.6, { type: 'triangle', vol: .025, release: .9 });
  }
  // Melodie: ab und zu ein Ton aus dem Akkord (bzw. ein Nachbarton) – bei „Abenteuer“ seltener
  if (key !== 'adventure' ? r() < .32 : r() < .12) {
    const scale = [0, 2, 4, 5, 7, 9, 11], root = ch[0] % 12;
    const pick = r() < .7 ? ch[Math.floor(r() * 3)] % 12 : (root + scale[Math.floor(r() * 7)]) % 12;
    tone(mtof(72 + pick), t, e * (1 + Math.floor(r() * 3)), { type: key === 'romance' ? 'sine' : 'triangle', vol: .05, attack: .03, release: .6, send: .6 });
  }
  M.step++;
}

async function musicStart(){
  musicStop(true);
  if (musicChoice === 'none') return;
  const c = musicCtx();
  if (c.state === 'suspended') await c.resume();
  M.on = true;
  let own = null;
  if (musicChoice === 'own') { try { own = await idb.get('mu-' + state.id); } catch {} }
  if (musicChoice === 'own' && own) {
    M.audio = new Audio(URL.createObjectURL(own)); M.audio.loop = true;
    c.createMediaElementSource(M.audio).connect(M.master);
    try { await M.audio.play(); } catch {}
  } else {
    M.key = MUSIC_STYLES[musicChoice] ? musicChoice : 'relax'; M.style = MUSIC_STYLES[M.key];
    M.rng = seeded(state.id + musicChoice); M.step = 0; M.next = c.currentTime + .1;
    M.timer = setInterval(() => { while (M.next < c.currentTime + .25) { musicStep(M.next); M.next += 60 / M.style.bpm / 2; } }, 50);
  }
  const g = M.master.gain; g.cancelScheduledValues(c.currentTime); g.setValueAtTime(0, c.currentTime); g.linearRampToValueAtTime(musicVol, c.currentTime + 2.5);   // einblenden
}
function musicFade(sec = 3){
  if (!M.ctx || !M.on) return;
  const g = M.master.gain, t = M.ctx.currentTime, gen = M.gen;
  g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + sec);
  setTimeout(() => { if (gen === M.gen) musicStop(true); }, sec * 1000 + 100);   // nicht stoppen, wenn inzwischen neu gestartet
}
function musicStop(now){
  M.gen = (M.gen || 0) + 1;
  clearInterval(M.timer); M.timer = null;
  if (M.audio) { M.audio.pause(); URL.revokeObjectURL(M.audio.src); M.audio = null; }
  if (M.ctx && now) { M.master.gain.cancelScheduledValues(M.ctx.currentTime); M.master.gain.setValueAtTime(0, M.ctx.currentTime); }
  M.on = false;
}
function musicPause(p){
  if (!M.ctx || !M.on) return;
  if (p) { M.ctx.suspend(); M.audio?.pause(); } else { M.ctx.resume(); M.audio?.play().catch(() => {}); }
}

// Auswahl-Menü am Musik-Knopf
async function openMusicMenu(btn){
  closeModePicker();
  let ownName = '';
  try { ownName = (await idb.get('mu-' + state.id)) ? (state.musicName || 'Eigene Musik') : ''; } catch {}
  const menu = document.createElement('div');
  menu.className = 'mode-pick music-pick'; menu.id = 'modePick';
  const item = (k, label, icon) => `<button type="button" data-k="${k}" class="${musicChoice === k ? 'on' : ''}">${ti(icon)}<span>${label}</span></button>`;
  menu.innerHTML = `<div class="wp-h">Musik zum Film</div>
    ${Object.entries(MUSIC_STYLES).map(([k, s]) => item(k, s.label, s.icon)).join('')}
    ${ownName ? item('own', esc(ownName.length > 22 ? ownName.slice(0, 22) + '…' : ownName), 'music') : ''}
    <label class="mu-file">${ti('upload')}<span>${ownName ? 'Andere eigene Musik …' : 'Eigene Musik wählen …'}</span><input type="file" accept="audio/*" hidden></label>
    ${item('none', 'Keine Musik', 'volume-off')}
    <div class="wp-h">Lautstärke</div><input type="range" min="0" max="1" step=".05" value="${musicVol}" class="mu-vol">`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left - menu.offsetWidth / 2 + 20)) + 'px';
  menu.style.top = Math.max(8, r.top - menu.offsetHeight - 10) + 'px';
  const choose = k => {
    musicChoice = k; localStorage.setItem('reiseplaner.music', k);
    $('#plMusic').classList.toggle('off', k === 'none');
    closeModePicker();
    if (!$('#tripPlayer').hidden && !P.paused) musicStart();               // läuft der Film: sofort wechseln
    toast(k === 'none' ? 'Musik aus.' : `Musik: ${k === 'own' ? (state.musicName || 'eigene Musik') : MUSIC_STYLES[k].label}`);
  };
  menu.querySelectorAll('[data-k]').forEach(b => b.onclick = () => choose(b.dataset.k));
  menu.querySelector('.mu-file input').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 40 * 1048576) { toast('Die Datei ist größer als 40 MB – bitte eine kürzere/kleinere wählen.', true); return; }
    await idb.set('mu-' + state.id, f);
    state.musicName = f.name.replace(/\.[^.]+$/, '').slice(0, 60); persist();
    choose('own');
  };
  menu.querySelector('.mu-vol').oninput = e => {
    musicVol = +e.target.value; localStorage.setItem('reiseplaner.musicVol', musicVol);
    if (M.ctx && M.on) M.master.gain.setTargetAtTime(musicVol, M.ctx.currentTime, .1);
  };
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}
$('#plMusic').onclick = e => { e.stopPropagation(); openMusicMenu($('#plMusic')); };
$('#plMusic').classList.toggle('off', musicChoice === 'none');

// Tagebuch als schöne Seite (zum Lesen, Teilen als PDF oder Drucken)
$('#jView').onclick = async () => {
  const ds = days(), n = ds.length, t = state;
  const win = window.open('', '_blank');
  if (!win) { toast('Bitte Pop-ups für diese Seite erlauben.', true); return; }
  const cover = await tripImage(t.id);
  let body = `<header>${cover ? `<img class="cover" src="${cover}" alt="">` : ''}<h1>${esc(tripTitle(t))}</h1><p class="sub">${esc(dn.of(t.country))} · ${esc(rangeShort(t))}</p></header>`;
  let any = false;
  for (const d of ds) {
    const date = addDaysIso(t.start, d.i - 1), e = journal()[date];
    if (!jHasContent(e)) continue;
    any = true;
    const p = dayPlace(d.i, n), wxe = p && wxCache[wxKey(p, date)], w = wxe && wxText(wxe);
    const places = t.stops.filter(s => effDay(s, n) === d.i).map(s => s.name);
    const imgs = [];
    for (const ph of e.photos || []) { const u = await photoUrl(ph.id); if (u) imgs.push(`<figure><img src="${u}" alt="">${ph.caption ? `<figcaption>${esc(ph.caption)}</figcaption>` : ''}</figure>`); }
    body += `<section><h2>Tag ${d.i} <small>${esc(d.date)}</small> ${e.mood || ''}</h2>
      <p class="meta">${places.length ? esc(places.join(' · ')) : ''}${w ? ` &nbsp;${w.icon} ${w.main}` : ''}</p>
      ${e.text?.trim() ? e.text.trim().split(/\n{2,}/).map(par => `<p>${esc(par).replace(/\n/g, '<br>')}</p>`).join('') : ''}
      ${imgs.length ? `<div class="photos">${imgs.join('')}</div>` : ''}</section>`;
  }
  if (!any) body += '<p class="sub">Noch keine Tagebucheinträge.</p>';
  win.document.write(trPage(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Tagebuch – ${esc(tripTitle(t))}</title>
    <style>body{font-family:Georgia,'Playfair Display',serif;max-width:820px;margin:0 auto;padding:28px 22px 60px;color:#222;line-height:1.65;background:#fbf8f2}
    h1{font-size:40px;margin:18px 0 4px;font-weight:500}h2{font-size:24px;font-weight:500;margin:0}h2 small{font-size:15px;color:#8a7a5a;font-weight:400}
    .sub{color:#8a7a5a;margin:0}.meta{color:#8a7a5a;font-size:14px;margin:2px 0 10px}
    .cover{width:100%;max-height:420px;object-fit:cover;border-radius:12px}
    section{border-top:1px solid #e3d9c6;padding-top:22px;margin-top:26px;break-inside:avoid-page}
    .photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin-top:12px}
    figure{margin:0;break-inside:avoid}figure img{width:100%;border-radius:8px;display:block}figcaption{font-size:13px;color:#6b5f48;margin-top:4px}
    .bar{position:sticky;top:0;background:#fbf8f2;padding:8px 0;text-align:right}.bar button{font:inherit;padding:7px 14px;border-radius:999px;border:1px solid #c9a55c;background:#fff;cursor:pointer}
    @media print{.bar{display:none}body{background:#fff}}</style></head>
    <body><div class="bar"><button onclick="print()">Drucken / als PDF speichern</button></div>${body}</body></html>`));
  win.document.close();
};

// Fotos aufräumen, die zu keiner Reise mehr gehören (z. B. nach dem Löschen einer Reise)
async function cleanupPhotos(){
  const used = new Set();
  trips.forEach(t => tripPhotoIds(t).forEach(id => used.add(id)));
  const vids = new Set(trips.flatMap(t => Object.values(t.journal || {}).flatMap(e => (e.videos || []).map(v => v.id))));
  const auds = new Set(trips.flatMap(t => Object.values(t.journal || {}).flatMap(e => (e.audio || []).map(a => a.id))));
  try { for (const k of await idb.keys()) {
    if (String(k).startsWith('ph-') && !used.has(k.slice(3))) await idb.del(k);
    if (String(k).startsWith('vd-') && !vids.has(k.slice(3))) await idb.del(k);
    if (String(k).startsWith('au-') && !auds.has(k.slice(3))) await idb.del(k);
  } } catch {}
}

// ---------- Kostenaufteilung zwischen Mitreisenden ----------
// Jede Ausgabe (und jede Unterkunft) kann einen Zahler und die Beteiligten haben (Standard: alle).
// Saldo je Person = bezahlt − eigener Anteil. Daraus werden möglichst wenige Ausgleichszahlungen berechnet.
const travelers = () => (state.travelers ||= []);
const tName = id => travelers().find(t => t.id === id)?.name || '?';
const peopleCount = () => travelers().length || Math.max(1, budgetOf(state).people || 1);
const amongOf = src => { const ids = travelers().map(t => t.id); const a = (src.among || []).filter(id => ids.includes(id)); return a.length ? a : ids; };
function whoText(src){
  if (!src.paidBy || !travelers().some(t => t.id === src.paidBy)) return 'Wer hat bezahlt?';
  const a = amongOf(src);
  const forWhom = a.length === travelers().length ? 'für alle' : a.length === 1 ? `nur für ${tName(a[0])}` : `für ${a.map(tName).join(', ')}`;
  return `${tName(src.paidBy)} zahlte · ${forWhom}`;
}
function balances(){
  const b = Object.fromEntries(travelers().map(t => [t.id, { paid: 0, share: 0 }]));
  let open = 0;
  budgetItems().forEach(i => {
    const src = i.auto ? (i.stay || i.flight) : i;
    if (!src.paidBy || !b[src.paidBy]) { open++; return; }
    b[src.paidBy].paid += i.eur;
    const a = amongOf(src); a.forEach(id => b[id].share += i.eur / a.length);
  });
  // erledigte Ausgleichszahlungen: „von“ hat gezahlt, „an“ hat Geld bekommen
  (state.settles || []).forEach(s => { if (b[s.from]) b[s.from].paid += s.amount; if (b[s.to]) b[s.to].paid -= s.amount; });
  return { b, open };
}
function settlePlan(b){
  const r2 = v => Math.round(v * 100) / 100;
  const list = Object.entries(b).map(([id, v]) => ({ id, bal: r2(v.paid - v.share) }));
  const cred = list.filter(x => x.bal > .009).sort((p, q) => q.bal - p.bal), debt = list.filter(x => x.bal < -.009).sort((p, q) => p.bal - q.bal);
  const out = [];
  for (let i = 0, j = 0; i < debt.length && j < cred.length;) {
    const amt = r2(Math.min(-debt[i].bal, cred[j].bal));
    if (amt > 0) out.push({ from: debt[i].id, to: cred[j].id, amount: amt });
    debt[i].bal = r2(debt[i].bal + amt); cred[j].bal = r2(cred[j].bal - amt);
    if (debt[i].bal > -.009) i++;
    if (cred[j].bal < .009) j++;
  }
  return out;
}

function renderSplit(){
  const tv = travelers(), box = $('#splitBox');
  // Zahler-Auswahl im Formular
  const ps = $('#budPayer');
  ps.hidden = tv.length < 2;
  if (tv.length > 1) {
    const cur = ps.value || state.lastPayer;
    ps.innerHTML = tv.map(t => `<option value="${t.id}">${esc(t.name)} zahlt</option>`).join('');
    ps.value = tv.some(t => t.id === cur) ? cur : tv[0].id;
  }
  let h = `<div class="split-h">${ti('users')}Mitreisende & Abrechnung</div>
    <div class="trav">${tv.map(t => `<span class="tchip">${esc(t.name)}<button type="button" data-id="${t.id}" aria-label="${esc(t.name)} entfernen">${ti('x')}</button></span>`).join('')}
      <input id="travNew" placeholder="${tv.length ? '+ Name' : 'Namen der Mitreisenden, z. B. Anna'}" maxlength="30"></div>`;
  if (tv.length < 2) {
    h += `<p class="split-note">Trag mindestens zwei Personen ein (dich selbst auch). Dann kannst du bei jeder Ausgabe festhalten, wer bezahlt hat – die App rechnet aus, wer wem wie viel schuldet.</p>`;
  } else {
    const { b, open } = balances(), plan = settlePlan(b);
    h += `<div class="bal">${tv.map(t => { const v = b[t.id], bal = Math.round((v.paid - v.share) * 100) / 100;
      return `<div><b>${esc(t.name)}</b><span>bezahlt ${fmtEur(v.paid)} · Anteil ${fmtEur(v.share)}</span><em class="${bal > .009 ? 'pos' : bal < -.009 ? 'neg' : ''}">${bal > .009 ? '+' : ''}${fmtEur(bal)}</em></div>`; }).join('')}</div>`;
    if (open) h += `<p class="split-note warn">${ti('alert-triangle')} ${open} ${open === 1 ? 'Ausgabe hat' : 'Ausgaben haben'} noch keinen Zahler und ${open === 1 ? 'zählt' : 'zählen'} nicht zur Abrechnung – oben bei der Ausgabe auf „Wer hat bezahlt?“ tippen.</p>`;
    h += `<div class="settle-h">Ausgleich</div>` + (plan.length
      ? plan.map((p, k) => `<div class="settle"><span><b>${esc(tName(p.from))}</b> zahlt <b>${esc(tName(p.to))}</b></span><strong>${fmtEur(p.amount)}</strong><button type="button" data-k="${k}" title="Als bezahlt markieren">${ti('check')}Erledigt</button></div>`).join('')
      : `<p class="split-note ok">${ti('circle-check')} Alles ausgeglichen.</p>`);
    if (state.settles?.length) h += `<div class="settled">${state.settles.map((s, k) => `<span>${ti('check')} ${esc(tName(s.from))} → ${esc(tName(s.to))} ${fmtEur(s.amount)} <small>(${new Date(s.at).toLocaleDateString(LOC)})</small><button type="button" data-u="${k}" title="Rückgängig">${ti('arrow-back-up')}</button></span>`).join('')}</div>`;
    h += `<button type="button" class="split-share" id="splitShare">${ti('share')}Abrechnung teilen</button>`;
    box.dataset.plan = JSON.stringify(plan);
  }
  box.innerHTML = h;

  const add = () => {
    const name = $('#travNew').value.trim(); if (!name) return;
    if (tv.some(t => t.name.toLowerCase() === name.toLowerCase())) { toast(`„${name}“ ist schon dabei.`); return; }
    tv.push({ id: uid(), name: name.slice(0, 30) });
    save(); renderBudget(); $('#travNew').focus();
  };
  $('#travNew').onkeydown = e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } };
  $('#travNew').onblur = () => { if ($('#travNew').value.trim()) add(); };
  box.querySelectorAll('.tchip button').forEach(btn => btn.onclick = () => {
    const t = tv.find(x => x.id === btn.dataset.id);
    const used = budgetItems().some(i => { const s = i.auto ? (i.stay || i.flight) : i; return s.paidBy === t.id || (s.among || []).includes(t.id); }) || (state.settles || []).some(s => s.from === t.id || s.to === t.id);
    if (used && !confirm(`${t.name} entfernen? Ausgaben, die ${t.name} bezahlt hat, haben dann keinen Zahler mehr.`)) return;
    state.travelers = tv.filter(x => x !== t); save(); renderBudget();
  });
  box.querySelectorAll('.settle button').forEach(btn => btn.onclick = () => {
    const p = JSON.parse(box.dataset.plan)[+btn.dataset.k];
    (state.settles ||= []).push({ ...p, at: Date.now() }); save(); renderBudget();
    toast(`${tName(p.from)} hat ${tName(p.to)} ${fmtEur(p.amount)} gezahlt – eingetragen.`);
  });
  box.querySelectorAll('.settled button').forEach(btn => btn.onclick = () => { state.settles.splice(+btn.dataset.u, 1); save(); renderBudget(); });
  const sh = $('#splitShare');
  if (sh) sh.onclick = shareSettlement;
}

// Abrechnung als Text – zum Verschicken per WhatsApp, E-Mail usw.
async function shareSettlement(){
  const tv = travelers(), { b, open } = balances(), plan = settlePlan(b);
  const lines = [`Abrechnung ${tripTitle(state)}`, `Gesamt: ${fmtEur(budgetSpent())} · ${tv.length} Personen`, ''];
  tv.forEach(t => { const v = b[t.id], bal = v.paid - v.share;
    lines.push(`${t.name}: bezahlt ${fmtEur(v.paid)}, Anteil ${fmtEur(v.share)} → ${bal > .009 ? 'bekommt ' + fmtEur(bal) : bal < -.009 ? 'zahlt ' + fmtEur(-bal) : 'ausgeglichen'}`); });
  lines.push('', plan.length ? 'Ausgleich:' : 'Alles ausgeglichen.');
  plan.forEach(p => lines.push(`• ${tName(p.from)} zahlt ${tName(p.to)} ${fmtEur(p.amount)}`));
  if (open) lines.push('', `(${open} Ausgabe(n) ohne Zahler nicht berücksichtigt)`);
  const text = lines.join('\n');
  if (navigator.share) { try { await navigator.share({ title: 'Abrechnung ' + tripTitle(state), text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('Abrechnung kopiert – zum Einfügen z. B. in WhatsApp.'); }
  catch { prompt('Abrechnung zum Kopieren:', text); }
}

// Kleines Menü an einer Ausgabe: wer hat bezahlt, wer ist beteiligt?
function openWhoPicker(btn, src){
  closeModePicker();
  const tv = travelers(), among = amongOf(src);
  const menu = document.createElement('div');
  menu.className = 'mode-pick who-pick'; menu.id = 'modePick';
  menu.innerHTML = `<div class="wp-h">Bezahlt von</div>${tv.map(t => `<label class="check"><input type="radio" name="wpPay" value="${t.id}" ${src.paidBy === t.id ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}
    <div class="wp-h">Geteilt durch</div>${tv.map(t => `<label class="check"><input type="checkbox" value="${t.id}" ${among.includes(t.id) ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}
    <button type="button" class="primary" id="wpOk">Übernehmen</button>`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  menu.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  $('#wpOk').onclick = () => {
    const pay = menu.querySelector('input[name="wpPay"]:checked')?.value;
    const sel = [...menu.querySelectorAll('input[type="checkbox"]:checked')].map(x => x.value);
    if (!sel.length) { toast('Mindestens eine Person muss beteiligt sein.', true); return; }
    if (pay) src.paidBy = pay;
    if (sel.length === tv.length) delete src.among; else src.among = sel;
    if (pay) state.lastPayer = pay;
    closeModePicker(); save(); renderBudget();
  };
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}

// ---------- Offline & Navi-Apps ----------
// Ganze Gebiete vorab herunterladen ist auf den OpenStreetMap-Servern verboten. Deshalb:
//  1. Der Service Worker merkt sich Kartenteile, die man sich ansieht (sw.js).
//  2. Für vollständige Offline-Karten: Reise als GPX-Datei für Organic Maps, OsmAnd, Google My Maps usw.
let lastLegs = [];
const xmlEsc = s => String(s ?? '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
function buildGpx(){
  const n = days().length, route = routed(), t = state;
  const pt = (tag, lat, lon, inner = '') => `<${tag} lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}">${inner}</${tag}>`;
  const ds = days();
  const out = ['<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Reiseplaner" xmlns="http://www.topografix.com/GPX/1/1">',
    `<metadata><name>${xmlEsc(tripTitle(t))}</name><desc>${xmlEsc(dn.of(t.country) + ' · ' + rangeShort(t))}</desc></metadata>`];
  // Stopps als Wegpunkte (in Organic Maps: Lesezeichen)
  t.stops.forEach(s => {
    const d = effDay(s, n), num = route.indexOf(s) + 1;
    const when = d ? `Tag ${d} · ${ds[d - 1].date}` : 'ohne Tag';
    out.push(pt('wpt', s.lat, s.lon, `<name>${xmlEsc((num ? num + '. ' : '☆ ') + s.name)}</name><desc>${xmlEsc(when + (s.note ? ' · ' + s.note : ''))}</desc><type>${d ? 'Stopp' : 'Merkliste'}</type>`));
  });
  (t.stays || []).filter(y => y.lat != null).forEach(y => {
    out.push(pt('wpt', y.lat, y.lon, `<name>${xmlEsc('Unterkunft: ' + y.name)}</name><desc>${xmlEsc(`${dm(y.from)}–${dm(y.to)}${y.addr ? ' · ' + y.addr : ''}${y.note ? ' · ' + y.note : ''}`)}</desc><type>Unterkunft</type>`));
  });
  // Wege als Tracks – je Tag einer, mit den berechneten Straßen-/Fußwegen (sonst Luftlinie)
  const legOf = (a, b) => lastLegs.find(l => l.a === a && l.b === b);
  const groups = n ? ds.map(d => ({ name: `Tag ${d.i} · ${d.date}`, stops: route.filter(s => effDay(s, n) === d.i) })) : [{ name: 'Route', stops: route }];
  groups.forEach(g => {
    if (!g.stops.length) return;
    const first = route.indexOf(g.stops[0]);
    const chain = first > 0 ? [route[first - 1], ...g.stops] : g.stops;
    if (chain.length < 2) return;
    const pts = [];
    for (let i = 1; i < chain.length; i++) {
      const l = legOf(chain[i - 1], chain[i]);
      const geom = l?.geom?.length ? l.geom : [[chain[i - 1].lat, chain[i - 1].lon], [chain[i].lat, chain[i].lon]];
      geom.forEach(([la, lo]) => pts.push(pt('trkpt', la, lo)));
    }
    out.push(`<trk><name>${xmlEsc(tripTitle(t) + ' · ' + g.name)}</name><trkseg>${pts.join('')}</trkseg></trk>`);
  });
  out.push('</gpx>');
  return out.join('\n');
}

let tileCount = null;
navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.type === 'tile-count') { tileCount = e.data.n; renderOfflineInfo(); } });
const askTiles = msg => navigator.serviceWorker?.controller?.postMessage(msg);
async function renderOfflineInfo(){
  let quota = '';
  try { const est = await navigator.storage.estimate(); quota = ` · insgesamt belegt: ${(est.usage / 1048576).toFixed(0)} MB`; } catch {}
  $('#offTiles').textContent = tileCount == null ? 'Kartenspeicher wird geprüft …'
    : `${tileCount.toLocaleString(LOC)} Kartenteile gespeichert${quota}`;
}
function openOffline(){
  $('#offDlg').hidden = false;
  tileCount = null; renderOfflineInfo(); askTiles('tile-count');
  checkTripOffline();
  if (!navigator.serviceWorker?.controller) $('#offTiles').textContent = 'Kartenspeicher steht erst nach einmaligem Neuladen der App bereit.';
}
$('#offBtn').onclick = openOffline;

// ---------- Offline-Check für die geöffnete Reise ----------
// Prüft im Kartenspeicher, ob rund um jeden Ort der Reise die Kartenteile in Zoomstufe 16 schon liegen.
// Fehlende Orte zeigt die App nacheinander an – beim Ansehen speichert der Service Worker die Teile
// (das erlauben die OpenStreetMap-Regeln; Vorab-Downloads ganzer Gebiete nicht).
const OFF_Z = 16;
const tileXY = (lat, lon, z) => { const n = 2 ** z, r = lat * Math.PI / 180;
  return [Math.floor((lon + 180) / 360 * n), Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)]; };
function tripPlaces(){
  if (!state) return [];
  const n = days().length, out = [], seen = new Set();
  const add = (p, kind, day) => { const [x, y] = tileXY(p.lat, p.lon, OFF_Z), k = x + ':' + y; if (seen.has(k)) return; seen.add(k); out.push({ name: p.name, lat: p.lat, lon: p.lon, kind, day, x, y }); };
  (state.stays || []).filter(y => y.lat != null).sort((a, b) => a.from.localeCompare(b.from)).forEach(y => add(y, 'stay', 0));
  routed().filter(s => effDay(s, n)).forEach(s => add(s, 'stop', effDay(s, n)));
  return out;
}
async function placeOffline(p){
  let c; try { c = await caches.open('reiseplaner-karten-v1'); } catch { return null; }
  const hosts = ['https://tile.openstreetmap.de', 'https://tile.openstreetmap.org'];
  const need = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const h of hosts) {
    let have = 0;
    for (const [dx, dy] of need) if (await c.match(`${h}/${OFF_Z}/${p.x + dx}/${p.y + dy}.png`)) have++;
    if (have === need.length) return true;
  }
  return false;
}
let offMissing = [];
async function checkTripOffline(){
  const box = $('#offTrip');
  if (!state || !$('#home').hidden || !('caches' in window)) { box.hidden = true; return; }
  const places = tripPlaces();
  box.hidden = false;
  if (!places.length) { $('#offTripSum').textContent = L2('Diese Reise hat noch keine Orte auf der Karte.', 'This trip has no places on the map yet.'); $('#offTripList').innerHTML = ''; $('#offGuideBtn').hidden = true; $('#offTripBar').style.width = '0'; return; }
  $('#offTripSum').textContent = L2('Diese Reise wird geprüft …', 'Checking this trip …');
  offMissing = [];
  for (const p of places) if (!(await placeOffline(p))) offMissing.push(p);
  const ok = places.length - offMissing.length;
  $('#offTripSum').innerHTML = `<b>${esc(tripTitle(state))}</b>: ` + (offMissing.length
    ? L2(`${ok} von ${places.length} Orten offline bereit`, `${ok} of ${places.length} places ready offline`)
    : L2(`alle ${places.length} Orte offline bereit ✓`, `all ${places.length} places ready offline ✓`));
  $('#offTripBar').style.width = (ok / places.length * 100) + '%';
  $('#offTripList').innerHTML = offMissing.slice(0, 8).map(p => `<li>${ti(p.kind === 'stay' ? 'bed' : 'map-pin')}<span>${esc(p.name)}${p.day ? ` <small>${L2('Tag', 'Day')} ${p.day}</small>` : ''}</span></li>`).join('')
    + (offMissing.length > 8 ? `<li class="more">${L2(`und ${offMissing.length - 8} weitere`, `and ${offMissing.length - 8} more`)}</li>` : '');
  $('#offGuideBtn').hidden = !offMissing.length;
}
let offGuide = null;                                  // { list, k }
function offGuideShow(){
  const g = offGuide, p = g.list[g.k];
  $('#offGuideTxt').innerHTML = `${L2('Offline vorbereiten', 'Preparing offline')} · ${g.k + 1}/${g.list.length}: <b>${esc(p.name)}</b>`;
  $('#offGuideNext').innerHTML = g.k + 1 < g.list.length ? `${L2('Nächster Ort', 'Next place')}${ti('chevron-right')}` : `${L2('Fertig', 'Done')}${ti('check')}`;
  if (matchMedia('(max-width:800px)').matches) document.documentElement.style.setProperty('--sheet', '18vh');
  map.setView([p.lat, p.lon], OFF_Z);
}
$('#offGuideBtn').onclick = () => {
  if (!offMissing.length) return;
  if (!navigator.onLine) { toast(L2('Dafür braucht es Internet (am besten WLAN).', 'This needs internet (ideally Wi-Fi).'), true); return; }
  $('#offDlg').hidden = true;
  offGuide = { list: offMissing.slice(), k: 0 }; $('#offGuide').hidden = false; offGuideShow();
};
$('#offGuideNext').onclick = () => {
  if (offGuide.k + 1 < offGuide.list.length) { offGuide.k++; offGuideShow(); return; }
  $('#offGuideEnd').click();
};
$('#offGuideEnd').onclick = () => {
  $('#offGuide').hidden = true; offGuide = null;
  setTimeout(() => { openOffline(); }, 600);           // kurz warten, bis die letzten Kartenteile gespeichert sind
};
$('#offClose').onclick = () => { $('#offDlg').hidden = true; };
$('#offDlg').onclick = e => { if (e.target.id === 'offDlg') $('#offDlg').hidden = true; };
$('#offClear').onclick = () => { if (confirm('Alle gespeicherten Kartenteile löschen? Ohne Internet ist die Karte dann leer, bis du sie dir wieder ansiehst.')) askTiles('tile-clear'); };
$('#offGpx').onclick = async () => {
  if (!state.stops.length && !(state.stays || []).some(y => y.lat != null)) { toast('Noch keine Orte – lege zuerst Stopps an.', true); return; }
  const blob = new Blob([buildGpx()], { type: 'application/gpx+xml' }), name = fileName(tripTitle(state)) + '.gpx';
  try {
    if (window.showSaveFilePicker) {
      try {
        const h = await showSaveFilePicker({ suggestedName: name, id: 'reiseplaner-gpx', types: [{ description: 'GPX-Datei', accept: { 'application/gpx+xml': ['.gpx'] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        toast(`Reise als „${h.name}“ gespeichert.`); return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    // Handy: wenn möglich direkt an eine App teilen (z. B. Organic Maps), sonst herunterladen
    const file = new File([blob], name, { type: 'application/gpx+xml' });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: tripTitle(state) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('GPX-Datei gespeichert – sie liegt in deinen Downloads.');
  } catch { toast('Die Datei konnte nicht gespeichert werden.', true); }
};
// Hinweis auf der Karte, wenn kein Netz da ist
function renderOnline(){ $('#offlineBadge').hidden = navigator.onLine; }
addEventListener('online', renderOnline); addEventListener('offline', renderOnline);
renderOnline();

// ---------- Wetter pro Reisetag ----------
// Open-Meteo (kostenlos, ohne Schlüssel). Je nach Datum:
//  • bis 16 Tage voraus (und kürzlich vergangen): echte Vorhersage bzw. Werte
//  • weiter in der Zukunft: „typisch“ = Mittel aus denselben Kalendertagen der letzten 3 Jahre (echte Messwerte)
//  • länger vergangen: das tatsächliche Wetter
const WX = { 0: ['☀️', 'Sonnig'], 1: ['🌤️', 'Meist sonnig'], 2: ['⛅', 'Teils bewölkt'], 3: ['☁️', 'Bewölkt'], 45: ['🌫️', 'Nebel'], 48: ['🌫️', 'Nebel'] };
const wxInfo = c => WX[c] || (c >= 51 && c <= 57 ? ['🌦️', 'Nieselregen'] : c >= 61 && c <= 67 ? ['🌧️', 'Regen'] : c >= 71 && c <= 77 ? ['❄️', 'Schnee']
  : c >= 80 && c <= 82 ? ['🌦️', 'Schauer'] : c >= 85 && c <= 86 ? ['🌨️', 'Schneeschauer'] : c >= 95 ? ['⛈️', 'Gewitter'] : ['🌡️', '']);
const wxCache = readJson('reiseplaner.weather', {});      // "lat,lon:datum" → { kind, max, min, rain, code, at, … }
function saveWxCache(){
  const keys = Object.keys(wxCache);
  if (keys.length > 600) keys.sort((a, b) => wxCache[a].at - wxCache[b].at).slice(0, keys.length - 600).forEach(k => delete wxCache[k]);
  try { localStorage.setItem('reiseplaner.weather', JSON.stringify(wxCache)); } catch {}
}
const isoToday = () => isoOf(new Date());
// Wo ist man an diesem Tag? Erster Stopp des Tages, sonst die Unterkunft der Nacht, sonst der letzte Ort davor
function dayPlace(i, n){
  const date = addDaysIso(state.start, i - 1);
  const s = state.stops.find(x => effDay(x, n) === i);
  if (s) return s;
  const y = (state.stays || []).find(y => y.lat != null && y.from <= date && date <= y.to);
  if (y) return y;
  const before = routed().filter(x => effDay(x, n) < i).pop();
  return before || routed()[0] || (state.stays || []).find(y => y.lat != null) || null;
}
const wxKey = (p, date) => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}:${date}`;
function wxFresh(e){
  if (!e) return false;
  const age = Date.now() - e.at;
  return e.kind === 'forecast' ? age < 3 * 3600e3 : age < 30 * 864e5;
}

let wxTimer = null, wxToken = 0;
const scheduleWeather = () => { clearTimeout(wxTimer); wxTimer = setTimeout(loadWeather, 600); };

async function loadWeather(){
  const n = days().length;
  if (!n) return;
  const token = ++wxToken, today = isoToday();
  const fcFrom = addDaysIso(today, -60), fcTo = addDaysIso(today, 15);
  const need = { forecast: [], archive: [], climate: [] };
  days().forEach(d => {
    const p = dayPlace(d.i, n); if (!p) return;
    const date = addDaysIso(state.start, d.i - 1), key = wxKey(p, date);
    if (wxFresh(wxCache[key])) return;
    const kind = date >= fcFrom && date <= fcTo ? 'forecast' : date < fcFrom ? 'archive' : 'climate';
    need[kind].push({ p, date, key });
  });
  const coordsOf = list => { const m = new Map(); list.forEach(x => m.set(`${x.p.lat.toFixed(2)},${x.p.lon.toFixed(2)}`, x.p)); return [...m.entries()]; };
  const query = async (base, list, from, to, daily) => {
    const cs = coordsOf(list);
    const url = `${base}?latitude=${cs.map(c => c[1].lat.toFixed(3)).join(',')}&longitude=${cs.map(c => c[1].lon.toFixed(3)).join(',')}`
      + `&daily=${daily}&timezone=auto&start_date=${from}&end_date=${to}`;
    let d = await (await fetch(url)).json();
    if (!Array.isArray(d)) d = [d];
    if (d[0]?.error) throw new Error(d[0].reason);
    const res = {};                                          // "lat,lon" → { datum → Werte }
    cs.forEach(([k], i) => {
      const dd = d[i]?.daily; if (!dd) return;
      res[k] = {};
      dd.time.forEach((t, j) => res[k][t] = { max: dd.temperature_2m_max[j], min: dd.temperature_2m_min[j], code: dd.weather_code[j],
        rain: dd.precipitation_sum?.[j], pop: dd.precipitation_probability_max?.[j] });
    });
    return res;
  };
  const span = list => [list.map(x => x.date).sort()[0], list.map(x => x.date).sort().pop()];
  try {
    if (need.forecast.length) {
      const [a, b] = span(need.forecast);
      const r = await query('https://api.open-meteo.com/v1/forecast', need.forecast, a, b, 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max');
      need.forecast.forEach(x => { const v = r[x.key.split(':')[0]]?.[x.date]; if (v && v.max != null) wxCache[x.key] = { kind: x.date < today ? 'actual' : 'forecast', ...v, at: Date.now() }; });
    }
    if (need.archive.length) {
      const [a, b] = span(need.archive);
      const r = await query('https://archive-api.open-meteo.com/v1/archive', need.archive, a, b, 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum');
      need.archive.forEach(x => { const v = r[x.key.split(':')[0]]?.[x.date]; if (v && v.max != null) wxCache[x.key] = { kind: 'actual', ...v, at: Date.now() }; });
    }
    if (need.climate.length) {
      // dieselben Kalendertage in den letzten 3 Jahren, deren Messwerte schon vorliegen
      const [a, b] = span(need.climate), limit = addDaysIso(today, -6);
      const shift = (iso, y) => `${+iso.slice(0, 4) - y}${iso.slice(4)}`;
      let off = 1; while (shift(b, off) > limit) off++;
      const years = [off, off + 1, off + 2];
      const runs = await Promise.all(years.map(y => query('https://archive-api.open-meteo.com/v1/archive', need.climate, shift(a, y), shift(b, y),
        'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum').catch(() => null)));
      need.climate.forEach(x => {
        const k = x.key.split(':')[0];
        const vals = runs.map((r, i) => r?.[k]?.[shift(x.date, years[i])]).filter(v => v && v.max != null);
        if (!vals.length) return;
        const avg = f => Math.round(vals.reduce((s, v) => s + v[f], 0) / vals.length * 10) / 10;
        // Symbol aus den tatsächlichen Regentagen (ab 1 mm), sonst das häufigste trockene Wetterbild.
        // (Leichter Niesel zählt nicht als Regentag – sonst stünde oft ein Regensymbol bei trockenen Tagen.)
        const rainy = vals.filter(v => v.rain >= 1).length;
        let code;
        if (rainy && rainy >= vals.length / 2) code = rainy === vals.length ? 61 : 80;
        else {
          const dry = c => c <= 1 ? 0 : c === 2 ? 2 : c <= 3 ? 3 : c <= 48 ? 45 : c >= 71 && c <= 77 ? 71 : 2;   // Niesel/Schauer ohne Menge → „teils bewölkt“
          const counts = {}; vals.forEach(v => { const g = dry(v.code); counts[g] = (counts[g] || 0) + 1; });
          code = +Object.entries(counts).sort((p, q) => q[1] - p[1] || p[0] - q[0])[0][0];
        }
        wxCache[x.key] = { kind: 'climate', max: avg('max'), min: avg('min'), code, rainy, years: vals.length, at: Date.now() };
      });
    }
    saveWxCache();
  } catch { /* offline: dann eben nur, was schon gespeichert ist */ }
  if (token === wxToken) {
    renderWeather();
    if (!document.activeElement?.closest?.('#journalSec')) renderJournal();   // Wetter auch im Tagebuch – aber nicht beim Schreiben stören
    renderPackWx();
  }
}

function wxText(e){
  const [icon, label] = wxInfo(e.code);
  const t = `${Math.round(e.max)}° / ${Math.round(e.min)}°`;
  if (e.kind === 'climate') {
    const q = e.years ? e.rainy / e.years : 0, risk = !e.rainy ? 'kaum Regen' : q <= .34 ? 'Regenrisiko gering' : q < .67 ? 'Regenrisiko mittel' : 'oft Regen';
    return { icon, main: `Ø ${t}`, sub: `typisch · ${risk} (${e.rainy} von ${e.years} Jahren)`,
      tip: `Für diesen Tag gibt es noch keine Vorhersage. Typisches Wetter = so war es an diesem Kalendertag in den letzten ${e.years} Jahren: Ø ${t}, meist ${label}. In ${e.rainy} von ${e.years} Jahren hat es an diesem Tag geregnet.` };
  }
  if (e.kind === 'actual') return { icon, main: t, sub: `${label}${e.rain >= .1 ? ` · ${String(Math.round(e.rain * 10) / 10).replace('.', ',')} mm Regen` : ''} · gemessen`, tip: 'Tatsächliches Wetter an diesem Tag' };
  return { icon, main: t, sub: `${label}${e.pop != null ? ` · ${e.pop} % Regen` : ''} · Vorhersage`, tip: 'Wettervorhersage (Open-Meteo)' };
}
function renderWeather(){
  const n = days().length;
  document.querySelectorAll('.day-wx').forEach(el => {
    const i = +el.dataset.day, p = dayPlace(i, n);
    const e = p && wxCache[wxKey(p, addDaysIso(state.start, i - 1))];
    if (!e) { el.innerHTML = p ? `<span class="wx-sub">${ti('cloud')} Wetter wird geladen …</span>` : ''; return; }
    const w = wxText(e);
    el.title = w.tip + (p.name ? ` – ${p.name}` : '');
    el.innerHTML = `<span class="wx-ic">${w.icon}</span><span class="wx-main">${w.main}</span><span class="wx-sub">${w.sub}</span>${isRainy(e) ? `<button type="button" class="planb" title="Ideen für drinnen">☔ Plan B</button>` : ''}`;
    el.querySelector('.planb')?.addEventListener('click', ev => { ev.stopPropagation(); openPlanB(ev.currentTarget, i); });
  });
}
// für die Packliste: Wird es irgendwo nass, heiß oder kalt?
function tripWeatherSummary(){
  const n = days().length, list = [];
  days().forEach(d => { const p = dayPlace(d.i, n); const e = p && wxCache[wxKey(p, addDaysIso(state.start, d.i - 1))]; if (e) list.push(e); });
  if (!list.length) return null;
  return {
    rain: list.some(e => e.kind === 'climate' ? e.rainy >= Math.ceil(e.years / 2) : (e.pop ?? 0) >= 50 || (e.rain ?? 0) >= 2),
    hot: list.some(e => e.max >= 27), cold: list.some(e => e.min <= 5)
  };
}

// ---------- Reiseführer pro Stopp ----------
// Wikipedia (Beschreibung + Foto), Wikivoyage (Reiseführer der Stadt mit Kapiteln) und Sehenswürdigkeiten
// im Umkreis. Ergebnisse werden im Browser gespeichert – so sind sie unterwegs auch offline lesbar.
const WP = `https://${LANG}.wikipedia.org`, WV = `https://${LANG}.wikivoyage.org`;
const GUIDE_KEY = LANG === 'en' ? 'reiseplaner.guide.en' : 'reiseplaner.guide';
const guideCache = readJson(GUIDE_KEY, {});
function saveGuideCache(){
  const keys = Object.keys(guideCache);
  if (keys.length > 150) keys.sort((a, b) => guideCache[a].at - guideCache[b].at).slice(0, keys.length - 150).forEach(k => delete guideCache[k]);
  try { localStorage.setItem(GUIDE_KEY, JSON.stringify(guideCache)); } catch {}
}
const STOP_WORDS = new Set(['zu', 'von', 'der', 'die', 'das', 'in', 'am', 'im', 'de', 'di', 'del', 'della', 'la', 'le', 'il', 'the', 'of']);
const tokens = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9ß ]/g, ' ').split(/\s+/).filter(w => w && !STOP_WORDS.has(w));
// Wie gut passt ein Artikeltitel zum Stoppnamen? 1 = alle Wörter des Namens kommen im Titel vor
function nameScore(name, title){
  const a = tokens(name), b = new Set(tokens(title.replace(/\(.*\)/, '')));
  if (!a.length) return 0;
  return a.filter(w => b.has(w) || [...b].some(x => x.length > 4 && (x.startsWith(w) || w.startsWith(x)))).length / a.length;
}
async function wikiSummary(base, title){
  const r = await fetch(`${base}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
  if (!r.ok) return null;
  const d = await r.json();
  if (d.type === 'disambiguation') return null;
  return { title: d.title, desc: d.description || '', extract: d.extract || '', thumb: d.thumbnail?.source || '',
    url: d.content_urls?.desktop?.page || `${base}/wiki/${encodeURIComponent(d.title)}` };
}
const geoSearch = async (lat, lon, radius = 1500, limit = 30) =>
  ((await (await fetch(`${WP}/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=${radius}&gslimit=${limit}&format=json&origin=*`)).json()).query?.geosearch || []);

async function findArticle(s, geo){
  // 1. Artikel ganz in der Nähe, deren Titel zum Namen passt (z. B. „Dom Florenz“ → „Dom zu Florenz“)
  const scored = geo.map(g => ({ ...g, sc: nameScore(s.name, g.title) })).filter(g => g.sc >= .6)
    .sort((a, b) => b.sc - a.sc || a.dist - b.dist);
  if (scored.length) return scored[0].title;
  // 2. Volltextsuche nach dem Namen, aber nur Treffer in der Nähe (max. 40 km) – sonst landet man woanders
  try {
    const d = await (await fetch(`${WP}/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(s.name)}&gsrlimit=6&prop=coordinates&format=json&formatversion=2&origin=*`)).json();
    const near = (d.query?.pages || []).sort((a, b) => a.index - b.index)
      .find(p => p.coordinates && airDist(s, { lat: p.coordinates[0].lat, lon: p.coordinates[0].lon }) < 40000);
    if (near) return near.title;
  } catch {}
  // 3. Sonst der allernächste Artikel, falls direkt am Ort (unter 60 m)
  return geo[0] && geo[0].dist < 60 ? geo[0].title : null;
}

async function findVoyage(s){
  const names = [s.name];
  try {
    const d = await (await fetch(`${NOM}/reverse?format=jsonv2&zoom=10&accept-language=${LANG}&lat=${s.lat}&lon=${s.lon}`)).json();
    const a = d.address || {};
    [a.city, a.town, a.village, a.municipality, a.county, a.state].filter(Boolean).forEach(x => names.push(x));
  } catch {}
  for (const n of [...new Set(names)]) {
    const r = await wikiSummary(WV, n).catch(() => null);
    if (!r) continue;
    // Einleitung etwas ausführlicher holen (die Kurzfassung ist bei Wikivoyage oft nur ein Motto)
    try {
      const d = await (await fetch(`${WV}/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=700&titles=${encodeURIComponent(r.title)}&format=json&formatversion=2&origin=*`)).json();
      const ex = d.query?.pages?.[0]?.extract;
      if (ex && ex.length > r.extract.length) r.extract = ex;
    } catch {}
    try {
      const d = await (await fetch(`${WV}/w/api.php?action=parse&page=${encodeURIComponent(r.title)}&prop=sections&format=json&origin=*&redirects=1`)).json();
      r.sections = (d.parse?.sections || []).filter(x => x.toclevel === 1).map(x => ({ name: stripTags(x.line), anchor: x.anchor })).slice(0, 16);
    } catch { r.sections = []; }
    return r;
  }
  return null;
}

async function loadGuide(s, force){
  const key = `${s.id}:${s.lat.toFixed(4)},${s.lon.toFixed(4)}:${s.wiki || ''}`;
  if (!force && guideCache[key]) return guideCache[key];
  const geo = await geoSearch(s.lat, s.lon).catch(() => []);
  const title = s.wiki || await findArticle(s, geo);
  let [wp, wv] = await Promise.all([title ? wikiSummary(WP, title).catch(() => null) : null, findVoyage(s)]);
  // Selbst eingegebener Titel nicht exakt vorhanden? Dann den besten Suchtreffer nehmen
  if (!wp && s.wiki) {
    try {
      const d = await (await fetch(`${WP}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(s.wiki)}&srlimit=1&format=json&origin=*`)).json();
      const t = d.query?.search?.[0]?.title;
      if (t) wp = await wikiSummary(WP, t);
    } catch {}
  }
  // Sehenswertes in der Nähe (ohne den Hauptartikel), mit kleinem Bild
  const near = geo.filter(g => g.title !== wp?.title).slice(0, 8);
  if (near.length) {
    try {
      const d = await (await fetch(`${WP}/w/api.php?action=query&titles=${encodeURIComponent(near.map(g => g.title).join('|'))}&prop=pageimages|description&piprop=thumbnail&pithumbsize=160&format=json&formatversion=2&origin=*`)).json();
      const info = Object.fromEntries((d.query?.pages || []).map(p => [p.title, p]));
      near.forEach(g => { g.thumb = info[g.title]?.thumbnail?.source || ''; g.desc = info[g.title]?.description || ''; });
    } catch {}
  }
  const res = { at: Date.now(), wp, wv, near: near.map(g => ({ title: g.title, lat: g.lat, lon: g.lon, dist: Math.round(g.dist), thumb: g.thumb || '', desc: g.desc || '' })) };
  guideCache[key] = res; saveGuideCache();
  return res;
}

let guideStop = null;
async function openGuide(s, force){
  guideStop = s;
  $('#gHero').innerHTML = ''; $('#gHero').className = 'guide-hero';
  $('#gBody').innerHTML = `<h2>${esc(s.name)}</h2><div class="guide-load">${ti('loader-2')} Reiseführer wird geladen …</div>`;
  $('#guideDlg').hidden = false;
  let g;
  try { g = await loadGuide(s, force); }
  catch { $('#gBody').innerHTML = `<h2>${esc(s.name)}</h2><p class="dlg-err">Keine Verbindung – Reiseführer-Infos brauchen beim ersten Öffnen Internet.</p>${guideFoot()}`; bindGuideFoot(); return; }
  if (guideStop !== s) return;                                     // inzwischen anderer Stopp geöffnet
  const { wp, wv, near } = g;
  if (wp?.thumb) { $('#gHero').style.backgroundImage = `url("${wp.thumb.replace(/\/\d+px-/, '/800px-')}"), url("${wp.thumb}")`; $('#gHero').classList.add('has-img'); }
  let h = `<h2>${esc(wp?.title || s.name)}</h2>`;
  if (wp?.desc) h += `<div class="guide-desc">${esc(wp.desc)}</div>`;
  h += wp ? `<p class="guide-text">${esc(wp.extract)}</p><a class="guide-link" href="${esc(wp.url)}" target="_blank" rel="noopener">${ti('brand-wikipedia')}Weiterlesen auf Wikipedia</a>`
          : `<p class="guide-text muted">Zu diesem Ort wurde kein Wikipedia-Artikel gefunden.</p>`;
  if (wv) {
    h += `<div class="guide-sec"><div class="guide-sec-h">${ti('book-2')}Reiseführer: ${esc(wv.title)} <small>Wikivoyage</small></div>
      <p class="guide-text">${esc(wv.extract.length > 600 ? wv.extract.slice(0, 600).replace(/\s\S*$/, '') + ' …' : wv.extract)}</p>
      ${wv.sections?.length ? `<div class="guide-chips">${wv.sections.map(x => `<a href="${esc(wv.url)}#${encodeURIComponent(x.anchor)}" target="_blank" rel="noopener">${esc(x.name)}</a>`).join('')}</div>` : ''}
      <a class="guide-link" href="${esc(wv.url)}" target="_blank" rel="noopener">${ti('external-link')}Ganzen Reiseführer öffnen</a></div>`;
  }
  if (near.length) {
    h += `<div class="guide-sec"><div class="guide-sec-h">${ti('map-pin-search')}In der Nähe</div><div class="guide-near">` +
      near.map((x, i) => `<div class="gn">${x.thumb ? `<img src="${esc(x.thumb)}" alt="" loading="lazy">` : `<span class="gn-ph">${ti('photo')}</span>`}
        <div class="gn-t"><a href="${WP}/wiki/${encodeURIComponent(x.title)}" target="_blank" rel="noopener">${esc(x.title)}</a><small>${x.dist < 1000 ? x.dist + ' m' : (x.dist / 1000).toFixed(1).replace('.', ',') + ' km'}${x.desc ? ' · ' + esc(x.desc) : ''}</small></div>
        <button type="button" data-i="${i}" title="Auf die Merkliste">${ti('star')}Merken</button></div>`).join('') + `</div></div>`;
  }
  h += guideFoot(g);
  $('#gBody').innerHTML = h;
  $('#gBody').querySelectorAll('.gn button').forEach(b => b.onclick = () => {
    const x = near[+b.dataset.i];
    if (state.stops.some(st => st.name === x.title)) { toast('Steht schon in deinem Reiseplan.'); return; }
    remember(x.title, x.lat, x.lon, '', null);
    b.disabled = true; b.innerHTML = ti('check', 'Gemerkt');
  });
  bindGuideFoot();
}
const guideFoot = g => `<div class="guide-foot">
    <div class="row"><input id="gWiki" placeholder="Falscher Artikel? Richtigen Titel eingeben, z. B. Dom zu Florenz" value="${esc(guideStop?.wiki || '')}"><button type="button" id="gWikiGo">${ti('check')}</button></div>
    <div class="guide-src">${g ? `Stand: ${new Date(g.at).toLocaleDateString(LOC)} · ` : ''}Texte: Wikipedia & Wikivoyage (CC BY-SA) · <button type="button" class="linklike" id="gReload">Neu laden</button></div>
  </div>`;
function bindGuideFoot(){
  const go = () => { const t = $('#gWiki').value.trim(); guideStop.wiki = t || undefined; save(); openGuide(guideStop, true); };
  $('#gWikiGo').onclick = go;
  $('#gWiki').onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#gReload').onclick = () => openGuide(guideStop, true);
}
$('#guideClose').onclick = () => { $('#guideDlg').hidden = true; guideStop = null; };
$('#guideDlg').onclick = e => { if (e.target.id === 'guideDlg') { $('#guideDlg').hidden = true; guideStop = null; } };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#guideDlg').hidden) { $('#guideDlg').hidden = true; guideStop = null; } });

// ---------- Kalender-Export ----------
// Alle Einträge sind ganztägig (keine Zeitzonen-Probleme). Ende ist jeweils der Tag NACH dem letzten Tag,
// wie es Kalender bei ganztägigen Einträgen erwarten.
function calEvents(opt){
  const t = state, title = tripTitle(t), n = days().length, ev = [];
  const mapsLink = s => `https://www.google.com/maps/search/?api=1&query=${s.lat.toFixed(6)},${s.lon.toFixed(6)}`;
  if (opt.trip && t.start && t.end) {
    const lines = [`${dn.of(t.country)} · ${rangeShort(t)} · ${n} Tage`];
    const route = routed();
    if (route.length) lines.push('', 'Stopps:', ...route.map((s, i) => `${i + 1}. ${s.name}`));
    if (t.stays?.length) lines.push('', 'Unterkünfte:', ...t.stays.slice().sort((a, b) => a.from.localeCompare(b.from)).map(y => `• ${y.name} (${dm(y.from)}–${dm(y.to)})`));
    if (t.budget?.total) lines.push('', `Budget: ${fmtEur(t.budget.total)} (geplant: ${fmtEur(budgetSpent(t))})`);
    ev.push({ key: 'trip', title: `✈️ ${title}`, start: t.start, end: addDaysIso(t.end, 1), desc: lines.join('\n'), location: dn.of(t.country) });
  }
  if (opt.days && n) {
    days().forEach(d => {
      const stops = t.stops.filter(s => effDay(s, n) === d.i);
      const date = addDaysIso(t.start, d.i - 1), sleep = d.i < n ? staysOn(date) : [];
      if (!stops.length && !sleep.length) return;
      const names = stops.map(s => s.name);
      const head = names.length ? names.slice(0, 3).join(', ') + (names.length > 3 ? ' …' : '') : 'freier Tag';
      const route = routed(), first = route.indexOf(stops[0]);
      const lines = stops.map((s, i) => {
        const via = route.indexOf(s) > 0 ? `   (${MODES[legMode(s)].label})` : '';    // Verkehrsmittel des Wegs dorthin
        return `${i + 1}. ${s.name}${s.note ? ' – ' + s.note : ''}${via}\n   ${mapsLink(s)}`;
      });
      if (sleep.length) lines.push('', 'Übernachtung: ' + sleep.map(y => y.name).join(', '));
      const nav = stops.length ? gmapsUrl(first > 0 ? [route[first - 1], ...stops] : stops) : null;
      if (nav) lines.push('', 'Route in Google Maps:', nav);
      ev.push({ key: 'day' + d.i, title: `${title} · Tag ${d.i}: ${head}`, start: date, end: addDaysIso(date, 1), desc: lines.join('\n'), location: stops[0]?.name || '' });
    });
  }
  if (opt.trip || opt.days) (t.events || []).forEach(e => ev.push({ key: 'ev-' + e.id, title: `🎉 ${e.name}`, start: e.from, end: addDaysIso(e.to || e.from, 1),
    desc: [e.note, e.link, e.lat != null ? mapsLink(e) : ''].filter(Boolean).join('\n'), location: e.place || '' }));
  if (opt.stays) {
    (t.stays || []).forEach(y => {
      const k = nightsBetween(y.from, y.to);
      const lines = [`Anreise ${wd(y.from)} ${dm(y.from)} · Abreise ${wd(y.to)} ${dm(y.to)} · ${k} ${k === 1 ? 'Nacht' : 'Nächte'}`, y.booked ? 'Gebucht' : 'Noch nicht gebucht'];
      if (y.price != null) lines.push(`Preis: ${fmtEur(y.price)}`);
      if (y.note) lines.push(y.note);
      if (y.link) lines.push('Buchung: ' + y.link);
      if (y.lat != null) lines.push(mapsLink(y));
      ev.push({ key: 'stay-' + y.id, title: `🛏️ ${y.name}`, start: y.from, end: y.to, desc: lines.join('\n'), location: y.addr || (y.lat != null ? `${y.lat},${y.lon}` : '') });
    });
  }
  return ev;
}

// iCalendar-Datei (RFC 5545): CRLF-Zeilenenden, lange Zeilen umbrechen, Sonderzeichen maskieren
function buildIcs(events){
  const icsEsc = s => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const enc = new TextEncoder();
  const fold = line => {
    const out = []; let cur = '';
    for (const ch of line) { if (enc.encode(cur + ch).length > 73) { out.push(cur); cur = ' ' + ch; } else cur += ch; }
    out.push(cur); return out.join('\r\n');
  };
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Reiseplaner//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:' + icsEsc(tripTitle(state))];
  events.forEach(e => {
    L.push('BEGIN:VEVENT', `UID:${state.id}-${e.key}@reiseplaner`, 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + e.start.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + e.end.replace(/-/g, ''),
      'SUMMARY:' + icsEsc(e.title));
    if (e.desc) L.push('DESCRIPTION:' + icsEsc(e.desc));
    if (e.location) L.push('LOCATION:' + icsEsc(e.location));
    L.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

const calOpts = () => ({ trip: $('#calTrip').checked, days: $('#calDays').checked, stays: $('#calStays').checked });
function renderCalPreview(){
  const ev = calEvents(calOpts());
  const fmt = e => { const last = addDaysIso(e.end, -1); return last === e.start ? dm(e.start) : `${dm(e.start)} – ${dm(last)}`; };
  $('#calPrev').innerHTML = ev.length
    ? `<b>${ev.length} ${ev.length === 1 ? 'Eintrag' : 'Einträge'}:</b>` + ev.slice(0, 8).map(e => `<div><span>${fmt(e)}</span>${esc(e.title)}</div>`).join('') + (ev.length > 8 ? `<div><span></span>… und ${ev.length - 8} weitere</div>` : '')
    : 'Nichts zu übertragen – lege einen Zeitraum, Stopps oder Unterkünfte an.';
  $('#calIcs').disabled = $('#calGoogle').disabled = !ev.length;
  return ev;
}
function openCalDlg(){
  $('#calErr').textContent = '';
  $('#calInfo').innerHTML = state.start && state.end
    ? `„${esc(tripTitle(state))}“ · ${esc(rangeShort(state))}`
    : `„${esc(tripTitle(state))}“ hat noch keinen Zeitraum – übertragen werden nur die Unterkünfte.`;
  const on = !!sync.url;
  $('#calHint').innerHTML = on
    ? `Landet im eigenen Kalender <b>„Reiseplaner“</b> deines Google-Kontos. Erneutes Übertragen ersetzt die alten Einträge dieser Reise.`
    : `Für „Direkt in Google Kalender“ muss die App mit Google Drive verbunden sein (Startseite → Google Drive verbinden). Die Datei (.ics) funktioniert immer – in Google Kalender am PC über Einstellungen → Importieren.`;
  $('#calGoogle').hidden = !on;
  $('#calRemove').hidden = !(on && state.calSent);
  $('#calLast').textContent = state.calSent ? `Zuletzt übertragen: ${new Date(state.calSent.at).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' })} (${state.calSent.count} Einträge)` : '';
  renderCalPreview();
  $('#calDlg').hidden = false;
}
['calTrip', 'calDays', 'calStays'].forEach(id => $('#' + id).onchange = renderCalPreview);
$('#calBtn').onclick = openCalDlg;
$('#calClose').onclick = () => { $('#calDlg').hidden = true; };
$('#calDlg').onclick = e => { if (e.target.id === 'calDlg') $('#calDlg').hidden = true; };

$('#calIcs').onclick = async () => {
  const ev = calEvents(calOpts()); if (!ev.length) return;
  const blob = new Blob([buildIcs(ev)], { type: 'text/calendar;charset=utf-8' });
  const name = fileName(tripTitle(state)) + '.ics';
  try {
    if (window.showSaveFilePicker) {
      try {
        const h = await showSaveFilePicker({ suggestedName: name, id: 'reiseplaner-kalender', types: [{ description: 'Kalender-Datei', accept: { 'text/calendar': ['.ics'] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close();
        toast(`${ev.length} Termine als „${h.name}“ gespeichert.`); return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`${ev.length} Termine gespeichert – die Datei liegt in deinen Downloads.`);
  } catch { toast('Die Datei konnte nicht gespeichert werden.', true); }
};

async function sendToGoogleCalendar(events){
  const btn = events.length ? $('#calGoogle') : $('#calRemove');
  const label = btn.innerHTML;
  btn.disabled = true; btn.innerHTML = ti('loader-2', events.length ? 'Übertrage …' : 'Entferne …');
  $('#calErr').textContent = '';
  try {
    const r = await callScript({ action: 'calendar', tripId: state.id, events });
    state.calSent = events.length ? { at: Date.now(), count: r.count } : null;
    save(); $('#calDlg').hidden = true;
    toast(events.length ? `${r.count} Einträge im Google Kalender „${r.calendar}“.` : 'Einträge aus dem Google Kalender entfernt.');
  } catch (e) {
    const msg = String(e.message || e);
    $('#calErr').textContent = /Unbekannte Aktion/.test(msg)
      ? 'Dein Google-Skript ist noch die alte Version. Bitte die neue Code.gs übernehmen (siehe ANLEITUNG-Google-Drive.md, Abschnitt „Kalender“).'
      : /Berechtigung|permission|authoriz/i.test(msg)
        ? 'Das Skript darf noch nicht auf deinen Kalender zugreifen. Im Skript-Editor einmal „einrichten“ ausführen und den Zugriff erlauben.'
        : 'Übertragung fehlgeschlagen: ' + msg;
  } finally { btn.disabled = false; btn.innerHTML = label; }
}
$('#calGoogle').onclick = () => { const ev = calEvents(calOpts()); if (ev.length) sendToGoogleCalendar(ev); };
$('#calRemove').onclick = () => { if (confirm('Alle Einträge dieser Reise aus dem Google Kalender „Reiseplaner“ entfernen?')) sendToGoogleCalendar([]); };

// ---------- Packliste ----------
const PACK_CATS = {
  docs:   { label: 'Dokumente & Geld', icon: 'id' },
  clothes:{ label: 'Kleidung',         icon: 'shirt' },
  care:   { label: 'Hygiene',          icon: 'droplet' },
  health: { label: 'Gesundheit',       icon: 'first-aid-kit' },
  tech:   { label: 'Technik',          icon: 'device-mobile' },
  travel: { label: 'Unterwegs',        icon: 'backpack' },
  misc:   { label: 'Sonstiges',        icon: 'dots' }
};
$('#packCat').innerHTML = Object.entries(PACK_CATS).map(([k, c]) => `<option value="${k}">${c.label}</option>`).join('');
$('#packCat').value = 'misc';
const packNorm = s => s.toLowerCase().replace(/\s+/g, ' ').trim();

function renderPack(){
  state.packing ||= [];
  renderPackWx(); renderPackWho();
  const pv = packPv(), list = state.packing.filter(p => packVis(p, pv)), done = list.filter(p => packDone(p, pv)).length, multi = travelers().length > 1;
  $('#packSum').textContent = list.length ? `${done} von ${list.length} gepackt` : '';
  $('#packProg').style.width = list.length ? (done / list.length * 100) + '%' : '0';
  $('#packHide').checked = !!state.packHide;
  const box = $('#packList');
  box.innerHTML = '';
  if (!list.length) {
    box.innerHTML = `<div class="pack-empty">${ti('luggage')} Noch leer. Tipp auf <b>Vorschläge für diese Reise</b> – die App stellt eine Liste passend zu Reiseland, Dauer, Jahreszeit und Verkehrsmitteln zusammen. Oder lade eine <b>Vorlage</b>, z. B. „Strand & Sonne“ oder deine eigene vom letzten Urlaub.</div>`;
    return;
  }
  for (const [key, cat] of Object.entries(PACK_CATS)) {
    const items = list.filter(p => (PACK_CATS[p.cat] ? p.cat : 'misc') === key);
    if (!items.length) continue;
    const shown = state.packHide ? items.filter(p => !packDone(p, pv)) : items;
    const grp = document.createElement('div');
    grp.className = 'pack-cat';
    grp.innerHTML = `<div class="pack-cat-h">${ti(cat.icon)}${cat.label}<small>${items.filter(p => packDone(p, pv)).length}/${items.length}</small><button type="button" class="cat-tpl" title="Diese Kategorie als Vorlage speichern" aria-label="${cat.label} als Vorlage speichern">${ti('device-floppy')}</button></div>`;
    grp.querySelector('.cat-tpl').onclick = () => openTplSave(key);
    shown.forEach(p => {
      const row = document.createElement('div');
      const pd = packDone(p, pv);
      row.className = 'pack-item' + (pd ? ' done' : '');
      row.innerHTML = `<button type="button" class="pack-box" aria-label="${pd ? 'Nicht gepackt' : 'Gepackt'}">${ti('check')}</button>
        <span class="pt" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-label="Eintrag">${esc(p.text)}</span>
        ${multi ? `<button type="button" class="pk-who${p.who ? ' set' : ''}" title="Wer packt das ein?">${packWhoLabel(p)}</button>` : ''}
        <input class="pq${p.qty ? '' : ' empty'}" type="number" min="1" max="99" value="${p.qty || ''}" placeholder="×" title="Anzahl" aria-label="Anzahl">
        <button type="button" class="pd" title="Entfernen" aria-label="Entfernen">${ti('x')}</button>`;
      row.querySelector('.pack-box').onclick = () => { packToggle(p, pv); save(); renderPack(); renderHomeIfVisible(); };
      row.querySelector('.pk-who')?.addEventListener('click', e => openPackWho(e.currentTarget, p));
      const pt = row.querySelector('.pt');
      pt.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); pt.blur(); } };
      pt.onblur = () => { const v = pt.textContent.replace(/\s+/g, ' ').trim().slice(0, 80); if (v && v !== p.text) { p.text = v; save(); } pt.textContent = p.text; };
      row.querySelector('.pq').onchange = e => { const n = parseInt(e.target.value, 10); p.qty = n > 0 ? Math.min(n, 99) : null; save(); };
      row.querySelector('.pd').onclick = () => { state.packing = state.packing.filter(x => x !== p); save(); renderPack(); };
      grp.appendChild(row);
    });
    if (shown.length || !state.packHide) box.appendChild(grp);
  }
  if (state.packHide && done === list.length) box.innerHTML = `<div class="pack-empty">${ti('circle-check')} Alles gepackt – gute Reise!</div>`;
}
const renderHomeIfVisible = () => { if (!$('#home').hidden) renderHome(); };

function addPackItem(text, cat, qty){
  state.packing ||= [];
  if (state.packing.some(p => packNorm(p.text) === packNorm(text))) return false;
  state.packing.push({ id: uid(), text, cat, done: false, qty: qty || null });
  return true;
}
$('#packAdd').onclick = () => {
  const t = $('#packText').value.trim(); if (!t) return;
  if (!addPackItem(t, $('#packCat').value)) { toast('Das steht schon auf der Liste.'); return; }
  $('#packText').value = ''; save(); renderPack(); $('#packText').focus();
};
$('#packText').onkeydown = e => { if (e.key === 'Enter') $('#packAdd').click(); };
$('#packHide').onchange = e => { state.packHide = e.target.checked; save(); renderPack(); };
$('#packReset').onclick = () => {
  if (!state.packing?.some(p => p.done || p.doneBy?.length)) return;
  if (!confirm('Bei allen Einträgen das Häkchen entfernen? (z. B. für die Rückreise)')) return;
  state.packing.forEach(p => { p.done = false; if (p.doneBy) p.doneBy = []; }); save(); renderPack();
};

// Vorschläge passend zur Reise: Land (Ausweis, Stecker, Klima), Dauer, Jahreszeit, Verkehrsmittel, Unterkünfte
const ID_CARD = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH AL BA ME MK RS MD GE MC SM VA AD TR'.split(' ');
const ADAPTER = 'GB IE MT CY US CA MX JP CH AU NZ CN ZA IN AE SG MY KE TZ AR BR IL TH PH VN ID LK MV SC MU CU CR KH NP JO QA SA'.split(' ');
const TROPICAL = 'TH VN ID MY PH SG LK IN MV SC MU KE TZ BR CR MX CU KH DO JM BS LA MM'.split(' ');
const SOUTH = 'AU NZ ZA AR CL UY PY BR PE BO MU MG NA BW'.split(' ');
const COLD = 'IS NO FI SE DK EE LV LT CA'.split(' ');
const ENTRY = { US: 'ESTA-Genehmigung (USA)', CA: 'eTA-Genehmigung (Kanada)', GB: 'ETA-Genehmigung (Großbritannien)', AU: 'eVisitor/ETA (Australien)', NZ: 'NZeTA (Neuseeland)' };

function packSuggestions(){
  const cc = state.country, n = days().length || 7, nights = Math.max(1, n - 1);
  // Verkehrsmittel der tatsächlichen Wegstücke (der erste Stopp hat keinen Weg dorthin)
  const route = routed();
  const modes = new Set(route.length > 1 ? route.slice(1).map(s => legMode(s)) : [MODES[state.mode] ? state.mode : 'car']);
  const month = state.start ? new Date(state.start + 'T12:00').getMonth() + 1 : new Date().getMonth() + 1;
  const summerMonth = SOUTH.includes(cc) ? (month >= 11 || month <= 3) : (month >= 5 && month <= 9);
  const warm = TROPICAL.includes(cc) || (summerMonth && !COLD.includes(cc));
  const cold = !TROPICAL.includes(cc) && (COLD.includes(cc) ? !summerMonth || month < 6 || month > 8 : !summerMonth && !['ES','PT','GR','CY','MT','EG','MA','AE','JO','IL','TR'].includes(cc));
  const L = [];
  const add = (cat, text, qty) => L.push([cat, text, qty]);
  // Dokumente & Geld
  if (ID_CARD.includes(cc)) add('docs', 'Personalausweis'); else { add('docs', 'Reisepass (noch mind. 6 Monate gültig)'); add('docs', 'Einreisebestimmungen/Visum prüfen'); }
  if (ENTRY[cc]) add('docs', ENTRY[cc]);
  add('docs', 'Krankenversicherungskarte'); add('docs', 'Auslandskrankenversicherung');
  add('docs', 'Kreditkarte & EC-Karte'); add('docs', 'Bargeld');
  if (state.stays?.length) add('docs', 'Buchungsbestätigungen Unterkünfte');
  if (modes.has('plane')) add('docs', 'Flugtickets / Bordkarten');
  if (modes.has('train') || modes.has('bus')) add('docs', 'Bahn-/Bustickets');
  if (modes.has('car')) { add('docs', 'Führerschein'); add('docs', 'Fahrzeugpapiere / Mietwagenbuchung'); }
  // Kleidung
  const q = Math.min(nights + 1, 8);
  add('clothes', 'Unterwäsche', q); add('clothes', 'Socken', q);
  add('clothes', 'T-Shirts / Oberteile', Math.min(nights, 6));
  add('clothes', 'Hosen / Röcke', Math.min(Math.ceil(nights / 3), 3));
  add('clothes', 'Schlafsachen'); add('clothes', 'Bequeme Schuhe');
  add('clothes', 'Pullover / Strickjacke');
  if (warm) { add('clothes', 'Badesachen'); add('clothes', 'Kurze Hosen', Math.min(Math.ceil(nights / 2), 4)); add('clothes', 'Sandalen / Flip-Flops'); add('clothes', 'Sonnenhut / Kappe'); add('clothes', 'Sonnenbrille'); }
  if (cold) { add('clothes', 'Warme Jacke'); add('clothes', 'Mütze, Schal, Handschuhe'); add('clothes', 'Thermo-Unterwäsche'); }
  if (!warm || cold) add('clothes', 'Regenjacke');
  if (modes.has('walk')) add('clothes', 'Wanderschuhe / feste Schuhe');
  // Hygiene
  ['Zahnbürste & Zahnpasta', 'Duschgel & Shampoo', 'Deo', 'Haarbürste / Kamm'].forEach(t => add('care', t));
  if (warm) add('care', 'Sonnencreme (hoher LSF)');
  if (modes.has('plane')) add('care', 'Beutel für Flüssigkeiten (max. 100 ml)');
  // Gesundheit
  add('health', 'Persönliche Medikamente'); add('health', 'Reiseapotheke (Pflaster, Schmerzmittel)');
  if (TROPICAL.includes(cc)) { add('health', 'Mückenschutz'); add('health', 'Mittel gegen Durchfall'); add('health', 'Impfungen prüfen (Hausarzt/Tropeninstitut)'); }
  if (modes.has('bus') || modes.has('plane')) add('health', 'Mittel gegen Reiseübelkeit');
  // Technik
  add('tech', 'Handy + Ladekabel'); add('tech', 'Powerbank');
  if (ADAPTER.includes(cc)) add('tech', 'Reisestecker-Adapter');
  add('tech', 'Kopfhörer');
  add('tech', 'Offline-Karten & Reiseplaner aufs Handy');
  // Unterwegs
  add('travel', 'Tagesrucksack'); add('travel', 'Trinkflasche');
  if (modes.has('plane')) { add('travel', 'Nackenkissen'); add('travel', 'Snacks für den Flug'); }
  if (modes.has('car')) { add('travel', 'Warnwesten & Verbandskasten prüfen'); if (['AT','CH','CZ','SI','SK','HU','RO','BG'].includes(cc)) add('travel', 'Vignette / Maut prüfen'); add('travel', 'Handyhalterung & Ladekabel fürs Auto'); }
  if (warm) add('travel', 'Strandtuch');
  // Wetter der Reisetage (Vorhersage bzw. typisches Wetter), sofern schon geladen
  const wx = tripWeatherSummary();
  if (wx?.rain) { add('travel', 'Regenschirm'); add('clothes', 'Regenjacke'); }
  if (wx?.hot) { add('care', 'Sonnencreme (hoher LSF)'); add('clothes', 'Sonnenhut / Kappe'); }
  if (wx?.cold) { add('clothes', 'Warme Jacke'); add('clothes', 'Mütze, Schal, Handschuhe'); }
  return L.filter(([, text], i) => L.findIndex(x => x[1] === text) === i);   // doppelte Vorschläge entfernen
}
$('#packSuggest').onclick = () => {
  let added = 0;
  packSuggestions().forEach(([cat, text, qty]) => { if (addPackItem(text, cat, qty)) added++; });
  save(); renderPack(); renderHomeIfVisible();
  toast(added ? `${added} Vorschläge hinzugefügt – nicht Passendes einfach entfernen.` : 'Alle Vorschläge stehen schon auf der Liste.');
};

// ---------- Packlisten-Vorlagen ----------
// Eigene Vorlagen liegen geräteweit in localStorage (nicht an einer Reise) und kommen mit in die Sicherungsdatei.
// Dazu vier fertige Vorlagen der App als Startpunkt (nicht änderbar).
const TPL_KEY = 'reiseplaner.packTpl';
const bt = (id, name, icon, groups) => ({ id, name, icon, builtin: true, items: Object.entries(groups).flatMap(([cat, l]) => l.map(x => Array.isArray(x) ? { cat, text: x[0], qty: x[1] } : { cat, text: x, qty: null })) });
const BUILTIN_TPL = [
  bt('b-beach', 'Strand & Sonne', 'beach', {
    clothes: [['Badesachen', 2], ['Kurze Hosen', 3], 'Sandalen / Flip-Flops', 'Sonnenhut / Kappe', 'Sonnenbrille', 'Leichte Kleider / Hemden'],
    care: ['Sonnencreme (hoher LSF)', 'After-Sun-Lotion', 'Lippenpflege mit LSF'],
    health: ['Mückenschutz'],
    travel: ['Strandtuch', 'Strandtasche', 'Schnorchelset', 'Wasserdichte Handyhülle'] }),
  bt('b-city', 'Städtetrip', 'building-skyscraper', {
    docs: ['Personalausweis', 'Kreditkarte & EC-Karte', 'Eintrittskarten / Reservierungen'],
    clothes: ['Bequeme Schuhe', 'Regenjacke', 'Schickes Outfit fürs Abendessen'],
    tech: ['Handy + Ladekabel', 'Powerbank', 'Kopfhörer'],
    travel: ['Tagesrucksack', 'Trinkflasche', 'Regenschirm', 'Offline-Stadtplan aufs Handy'] }),
  bt('b-hike', 'Wandern', 'trekking', {
    clothes: ['Wanderschuhe', ['Wandersocken', 3], ['Funktionsshirts', 3], 'Wanderhose', 'Fleecejacke', 'Regenjacke'],
    care: ['Sonnencreme (hoher LSF)'],
    health: ['Blasenpflaster', 'Erste-Hilfe-Set'],
    travel: ['Wanderrucksack', 'Trinkflasche / Trinkblase', 'Wanderkarte / GPX aufs Handy', 'Stirnlampe', 'Taschenmesser', 'Snacks & Müsliriegel'] }),
  bt('b-winter', 'Winter & Ski', 'snowflake', {
    docs: ['Skipass / Reservierung'],
    clothes: ['Skijacke', 'Skihose', ['Thermo-Unterwäsche', 2], ['Skisocken', 3], 'Mütze, Schal, Handschuhe', 'Skibrille', 'Warme Hausschuhe'],
    care: ['Lippenpflege', 'Fettcreme fürs Gesicht', 'Sonnencreme (hoher LSF)'],
    travel: ['Skihelm', 'Rückenprotektor', 'Thermoskanne'] })
];
const cleanTpl = x => {
  const name = str(x?.name, 40).trim(); if (!name) return null;
  const items = (Array.isArray(x.items) ? x.items : []).slice(0, 500).map(i => {
    const text = str(i?.text, 80).trim(); if (!text) return null;
    const qty = Number.isInteger(i.qty) && i.qty > 0 && i.qty < 100 ? i.qty : null;
    return { text, cat: PACK_CATS[i.cat] ? i.cat : 'misc', qty };
  }).filter(Boolean);
  return items.length ? { id: str(x.id, 40) || uid(), name, items, updated: Number.isFinite(+x.updated) ? +x.updated : Date.now() } : null;
};
const ownTpls = () => { try { return (JSON.parse(localStorage.getItem(TPL_KEY)) || []).map(cleanTpl).filter(Boolean); } catch { return []; } };
// Speichern = Änderung → Google-Drive-Abgleich anstoßen (beim Abgleich selbst: writeTpls ohne Anstoß)
const writeTpls = l => localStorage.setItem(TPL_KEY, JSON.stringify(l));
const setOwnTpls = l => { writeTpls(l); scheduleSync(); };
// Löschvermerke für Vorlagen, damit sie auch auf den anderen Geräten verschwinden
const TPL_DEL_KEY = 'reiseplaner.tplDeleted';
const tplTomb = () => { try { return JSON.parse(localStorage.getItem(TPL_DEL_KEY)) || {}; } catch { return {}; } };
const markTplDeleted = id => { const d = tplTomb(); d[id] = Date.now(); localStorage.setItem(TPL_DEL_KEY, JSON.stringify(d)); };
const allTpls = () => ownTpls().sort((a, b) => b.updated - a.updated).concat(BUILTIN_TPL);
const catCount = items => Object.keys(PACK_CATS).map(k => [k, items.filter(i => (PACK_CATS[i.cat] ? i.cat : 'misc') === k).length]).filter(([, c]) => c);

let tplMode = 'save', tplSel = null;
function renderTplCats(items, checked){
  $('#pkCats').innerHTML = catCount(items).map(([k, c]) => `<label class="pr-item"><input type="checkbox" value="${k}" ${!checked || checked.includes(k) ? 'checked' : ''}>${ti(PACK_CATS[k].icon)}${PACK_CATS[k].label}<small>${c}</small></label>`).join('');
  const has = !!$('#pkCats').children.length;
  $('#pkCatsLbl').hidden = $('#pkQuick').hidden = !has;
}
const tplCatsChecked = () => [...$('#pkCats').querySelectorAll('input:checked')].map(i => i.value);

function openTplSave(onlyCat){
  const list = state.packing || [];
  if (!list.length) { toast('Die Packliste ist noch leer – erst Einträge anlegen, dann als Vorlage speichern.', true); return; }
  tplMode = 'save';
  $('#pkTitle').innerHTML = `${ti('device-floppy')} Als Vorlage speichern`;
  $('#pkSaveBox').hidden = false; $('#pkLoadBox').hidden = true;
  $('#pkCatsLbl').textContent = 'Welche Kategorien?';
  $('#pkNames').innerHTML = ownTpls().map(t => `<option value="${esc(t.name)}">`).join('');
  $('#pkName').value = onlyCat ? `${PACK_CATS[onlyCat].label} – ${tripTitle(state)}` : tripTitle(state);
  renderTplCats(list, onlyCat ? [onlyCat] : null);
  $('#pkGo').innerHTML = `${ti('device-floppy')} Speichern`;
  $('#pkErr').textContent = ''; updateTplHint();
  $('#pkDlg').hidden = false;
  setTimeout(() => { $('#pkName').focus(); $('#pkName').select(); }, 50);
}
function updateTplHint(){
  const n = $('#pkName').value.trim().toLowerCase();
  const own = ownTpls().find(t => t.name.toLowerCase() === n);
  $('#pkNameHint').textContent = own ? `Es gibt schon eine Vorlage „${own.name}“ – sie wird ersetzt.` : '';
}
$('#pkName').addEventListener('input', () => { updateTplHint(); $('#pkErr').textContent = ''; });

function openTplLoad(){
  tplMode = 'load'; tplSel = null;
  $('#pkTitle').innerHTML = `${ti('template')} Vorlage laden`;
  $('#pkSaveBox').hidden = true; $('#pkLoadBox').hidden = false;
  $('#pkCatsLbl').textContent = 'Was davon übernehmen?';
  $('#pkGo').innerHTML = `${ti('download')} In die Packliste`;
  $('#pkErr').textContent = '';
  renderTplList();
  $('#pkDlg').hidden = false;
}
function renderTplList(){
  const l = allTpls();
  if (tplSel && !l.some(t => t.id === tplSel)) tplSel = null;
  tplSel ||= l[0]?.id;
  $('#pkList').innerHTML = l.map(t => {
    const cats = catCount(t.items).map(([k]) => PACK_CATS[k].label).join(' · ');
    return `<div class="pkt${t.id === tplSel ? ' on' : ''}" data-id="${t.id}" role="button" tabindex="0">${ti(t.icon || 'luggage')}
      <span class="tx"><b>${esc(t.name)}</b><small>${t.items.length} Einträge · ${esc(cats)}</small></span>
      ${t.builtin ? '<span class="tag">App</span>' : `<button type="button" class="ren" title="Umbenennen" aria-label="Umbenennen">${ti('pencil')}</button><button type="button" class="del" title="Löschen" aria-label="Löschen">${ti('trash')}</button>`}</div>`;
  }).join('');
  $('#pkList').querySelectorAll('.pkt').forEach(el => {
    const id = el.dataset.id;
    el.onclick = e => {
      if (e.target.closest('.del')) {
        const t = ownTpls().find(x => x.id === id);
        if (t && confirm(`Vorlage „${t.name}“ löschen?`)) { markTplDeleted(id); setOwnTpls(ownTpls().filter(x => x.id !== id)); renderTplList(); toast('Vorlage gelöscht.'); }
        return;
      }
      if (e.target.closest('.ren')) {
        const l = ownTpls(), t = l.find(x => x.id === id); if (!t) return;
        const nn = prompt('Neuer Name der Vorlage:', t.name)?.trim().slice(0, 40);
        if (nn) { t.name = nn; t.updated = Date.now(); setOwnTpls(l); renderTplList(); }
        return;
      }
      tplSel = id; renderTplList();
    };
    el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } };
  });
  const t = l.find(x => x.id === tplSel);
  renderTplCats(t ? t.items : [], null);
  if (!t) $('#pkList').innerHTML = '<div class="pack-empty">Noch keine Vorlage.</div>';
}
$('#pkSave').onclick = () => openTplSave();
$('#pkLoad').onclick = openTplLoad;
$('#pkClose').onclick = () => { $('#pkDlg').hidden = true; };
$('#pkDlg').onclick = e => { if (e.target.id === 'pkDlg') $('#pkDlg').hidden = true; };
$('#pkAll').onclick = () => $('#pkCats').querySelectorAll('input').forEach(i => i.checked = true);
$('#pkNone').onclick = () => $('#pkCats').querySelectorAll('input').forEach(i => i.checked = false);
$('#pkName').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#pkGo').click(); } };
$('#pkGo').onclick = () => {
  const cats = tplCatsChecked();
  if (!cats.length) { $('#pkErr').textContent = 'Bitte mindestens eine Kategorie ankreuzen.'; return; }
  const inCat = i => cats.includes(PACK_CATS[i.cat] ? i.cat : 'misc');
  if (tplMode === 'save') {
    const name = $('#pkName').value.trim().slice(0, 40);
    if (!name) { $('#pkErr').textContent = 'Bitte einen Namen eingeben.'; $('#pkName').focus(); return; }
    const items = state.packing.filter(inCat).map(p => ({ text: p.text, cat: PACK_CATS[p.cat] ? p.cat : 'misc', qty: p.qty || null }));
    const l = ownTpls(), old = l.find(t => t.name.toLowerCase() === name.toLowerCase());
    if (old) Object.assign(old, { name, items, updated: Date.now() }); else l.push({ id: uid(), name, items, updated: Date.now() });
    setOwnTpls(l);
    $('#pkDlg').hidden = true;
    toast(`Vorlage „${name}“ ${old ? 'aktualisiert' : 'gespeichert'} – ${items.length} Einträge.`);
  } else {
    const t = allTpls().find(x => x.id === tplSel); if (!t) return;
    let added = 0;
    t.items.filter(inCat).forEach(i => { if (addPackItem(i.text, i.cat, i.qty)) added++; });
    const skipped = t.items.filter(inCat).length - added;
    save(); renderPack(); renderHomeIfVisible(); updateRail();
    $('#pkDlg').hidden = true;
    toast(added ? `${added} Einträge aus „${t.name}“ übernommen${skipped ? ` (${skipped} standen schon drauf)` : ''}.` : 'Alles aus dieser Vorlage steht schon auf der Liste.');
  }
};

// ---------- Ganze Tage tauschen ----------
// Alle Stopps von Tag a wandern auf Tag b und umgekehrt; die Reihenfolge innerhalb der Tage bleibt.
// Unterkünfte hängen an Kalenderdaten (Buchungen) und bleiben deshalb, wo sie sind.
function swapDays(a, b){
  const n = days().length;
  state.stops.forEach(s => { const d = effDay(s, n); if (d === a) s.day = b; else if (d === b) s.day = a; });
  if (state.activeDay === a) state.activeDay = b; else if (state.activeDay === b) state.activeDay = a;
  save(); render();
}

function openSwap(a){
  const ds = days(), n = ds.length;
  const stopsOf = i => state.stops.filter(s => effDay(s, n) === i);
  const desc = i => { const st = stopsOf(i); return st.length ? `${st.length} ${st.length === 1 ? 'Stopp' : 'Stopps'}: ${st.slice(0, 3).map(s => s.name).join(', ')}${st.length > 3 ? ' …' : ''}` : 'noch leer'; };
  const da = ds.find(d => d.i === a);
  $('#swapInfo').innerHTML = `<b>${da.label} · ${esc(da.date)}</b> (${esc(desc(a))}) tauschen mit:`;
  const list = $('#swapList');
  list.innerHTML = '';
  ds.filter(d => d.i !== a).forEach(d => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'swap-opt';
    b.style.setProperty('--c', dayColor(d.i));
    b.innerHTML = `<span class="dot"></span><span class="tx"><b>${d.label} · ${esc(d.date)}</b>${Math.abs(d.i - a) === 1 ? `<em>${d.i < a ? 'Vortag' : 'Folgetag'}</em>` : ''}<small>${esc(desc(d.i))}</small></span>${ti('arrows-exchange')}`;
    b.onclick = () => {
      $('#swapDlg').hidden = true;
      swapDays(a, d.i);
      toast(`Tag ${a} und Tag ${d.i} getauscht.`, false, { label: 'Rückgängig', fn: () => swapDays(a, d.i) });
    };
    list.appendChild(b);
  });
  $('#swapDlg').hidden = false;
}
$('#swapClose').onclick = () => { $('#swapDlg').hidden = true; };
$('#swapDlg').onclick = e => { if (e.target.id === 'swapDlg') $('#swapDlg').hidden = true; };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#swapDlg').hidden) $('#swapDlg').hidden = true; });

// ---------- Kopfbereich ----------
const tripTitle = t => t.title?.trim() || `${dn.of(t.country)}reise`;
// "20.07. – 08.08.2027" (Jahr vorne nur, wenn die Reise über Silvester geht)
function rangeShort(t){
  if (!t.start && !t.end) return 'Zeitraum noch offen';
  const d = s => new Date(s + 'T12:00');
  const f = (s, y) => d(s).toLocaleDateString(LOC, y ? { day: '2-digit', month: '2-digit', year: 'numeric' } : { day: '2-digit', month: '2-digit' });
  if (!t.end) return 'ab ' + f(t.start, true);
  if (!t.start) return 'bis ' + f(t.end, true);
  return `${f(t.start, d(t.start).getFullYear() !== d(t.end).getFullYear())} – ${f(t.end, true)}`;
}
function renderHero(n){
  $('#hCountry').textContent = tripTitle(state);
  $('#hDates').textContent = `${dn.of(state.country)} · ${rangeShort(state)}`;
  $('#heroCredit').innerHTML = state.imgCredit && state.img ? creditHtml(state.imgCredit) : '';
  tripImage(state.id).then(url => {
    const h = $('.hero');
    h.classList.toggle('has-img', !!url);
    h.style.setProperty('--img', url ? `url("${url}")` : 'none');
  });
  $('#stDays').textContent = n || '–';
  $('#stStops').textContent = routed().length;
}
function setTravelStats(m, s){
  if (m == null) { $('#stKm').textContent = '–'; $('#stTime').textContent = '–'; return; }
  $('#stKm').textContent = Math.round(m / 1000).toLocaleString(LOC);
  const h = Math.floor(s / 3600), min = Math.round((s % 3600) / 60);
  $('#stTime').textContent = h ? `${h}:${String(min).padStart(2, '0')} h` : `${min} min`;
}
sel.addEventListener('change', () => renderHero(days().length));

// ---------- Handy: Panel hochziehen ----------
(() => {
  const sheet = $('#sheet'), grab = $('#grab');
  const stops = [0.18, 0.5, 1];                  // Anteil der Bildschirmhöhe – ganz oben = volle Höhe
  let cur = 1, startY = 0, startH = 0, moved = false;
  const root = document.documentElement.style;   // an der Wurzel, damit auch die Kartenbeschriftung (Leaflet) mitwandert
  const setH = px => root.setProperty('--sheet', px + 'px');
  const snap = i => { cur = i; root.setProperty('--sheet', (stops[i] * 100) + 'vh'); };
  grab.addEventListener('pointerdown', e => {
    startY = e.clientY; startH = sheet.getBoundingClientRect().height; moved = false;
    sheet.classList.add('dragging'); grab.setPointerCapture(e.pointerId);
  });
  grab.addEventListener('pointermove', e => {
    if (!sheet.classList.contains('dragging')) return;
    const dy = startY - e.clientY;
    if (Math.abs(dy) > 4) moved = true;
    setH(Math.min(innerHeight, Math.max(innerHeight * 0.12, startH + dy)));
  });
  grab.addEventListener('pointerup', () => {
    sheet.classList.remove('dragging');
    if (!moved) { snap((cur + 1) % stops.length); return; }   // Tippen: nächste Höhe
    const frac = sheet.getBoundingClientRect().height / innerHeight;
    snap(stops.reduce((best, v, i) => Math.abs(v - frac) < Math.abs(stops[best] - frac) ? i : best, 0));
  });
})();

// ---------- Kachelleiste: Bereiche der Reise ----------
const PANES = ['stays', 'flight', 'plan', 'ideas', 'notes', 'budget', 'pack', 'journal', 'collect', 'japan', 'info', 'help', 'settings'];
let curPane = PANES.includes(localStorage.getItem('reiseplaner.pane')) ? localStorage.getItem('reiseplaner.pane') : 'plan';
function showPane(p){
  if (!PANES.includes(p)) p = 'plan';
  if (p === 'info' && cols3On) { if (state) renderInfo(); return; }   // 3-Spalten-Ansicht: Wichtiges steht schon rechts
  if (p !== 'notes' && typeof ntEdit !== 'undefined' && ntEdit && ntDirty) saveNote();
  if (p === 'info' && state && typeof renderInfo === 'function') setTimeout(renderInfo, 0);
  const changed = p !== curPane;
  curPane = p; localStorage.setItem('reiseplaner.pane', p);
  if (typeof renderIdeaMarkers === 'function') { renderIdeaMarkers(); if (changed && p === 'ideas') setTimeout(fitIdeas, 350); }
  $('#sheet').dataset.pane = p;
  document.querySelectorAll('.rt').forEach(b => { b.classList.toggle('on', b.dataset.pane === p); b.setAttribute('aria-current', b.dataset.pane === p ? 'page' : 'false'); });
  if (changed) {
    // war man weit unten im alten Bereich: zum Anfang des neuen Bereichs (direkt unter dem Kopf) springen
    const sh = $('#sheet'), mob = matchMedia('(max-width:800px)').matches;
    const start = $('.hero').offsetTop + $('.hero').offsetHeight - (mob ? $('#rail').offsetHeight + 26 : 0);
    if (sh.scrollTop > start) sh.scrollTop = start;
    const rb = $(`.rt[data-pane="${p}"]`), rail = $('#rail');
    if (rb && mob) rail.scrollLeft = Math.max(0, rb.offsetLeft - rail.clientWidth / 2 + rb.offsetWidth / 2);
  }
}
document.querySelectorAll('.rt').forEach(b => b.onclick = () => {
  showPane(b.dataset.pane);
  // Handy: Panel mindestens halb öffnen, damit man den Bereich sieht
  if (matchMedia('(max-width:800px)').matches && $('#sheet').getBoundingClientRect().height < innerHeight * .3) document.documentElement.style.setProperty('--sheet', '50vh');
});
showPane(curPane);
// kleine Zahlen an den Kacheln
function updateRail(){
  if (!state) return;
  const nl = nightList(), miss = nl.filter(n => !n.stays.length).length;
  const rs = $('#rtStays'); rs.textContent = miss || ''; rs.classList.toggle('warn', !!miss); rs.title = miss ? `${miss} Nächte ohne Unterkunft` : '';
  $('#rtFlight').textContent = (state.flights || []).length || '';
  $('#rtPlan').textContent = state.stops.length || '';
  $('#rtIdeas').textContent = (state.ideas || []).filter(i => !i.done).length || '';
  const pk = state.packing || [], open = pk.filter(p => !p.done).length;
  $('#rtPack').textContent = pk.length ? open || '✓' : '';
  $('#rtNotes').textContent = (state.notes || []).length || '';
  const col = state.collect || [];
  $('#rtCollect').textContent = col.length ? col.filter(c => c.done).length || '' : '';
}

// ---------- Art des Flugs (Symbol) ----------
const FLIGHT_TYPES = {
  scheduled:  { label: 'Linienflug',        icon: 'plane' },
  lowcost:    { label: 'Billigflieger',     icon: 'coin' },
  charter:    { label: 'Ferienflieger',     icon: 'sun' },
  domestic:   { label: 'Inlandsflug',       icon: 'map' },
  longhaul:   { label: 'Langstrecke',       icon: 'world' },
  connection: { label: 'Umstieg',           icon: 'arrows-right-left' },
  night:      { label: 'Nachtflug',         icon: 'moon-stars' },
  business:   { label: 'Business / First',  icon: 'armchair' },
  seaplane:   { label: 'Wasserflugzeug',    icon: 'ripple' },
  heli:       { label: 'Hubschrauber',      icon: 'helicopter' },
  balloon:    { label: 'Ballonfahrt',       icon: 'balloon' },
  private:    { label: 'Privatjet',         icon: 'diamond' }
};
let flType = null, flTypePicked = false;
function renderFlTypes(){
  $('#flTypes').innerHTML = Object.entries(FLIGHT_TYPES).map(([k, v]) =>
    `<button type="button" role="radio" aria-checked="${flType === k}" data-k="${k}" class="${flType === k ? 'on' : ''}" title="${v.label}">${ti(v.icon)}<span>${v.label}</span></button>`).join('');
  $('#flTypes').querySelectorAll('button').forEach(b => b.onclick = () => { flType = flType === b.dataset.k ? null : b.dataset.k; flTypePicked = !!flType; renderFlTypes(); });
}
// Vorschlag aus Fluggesellschaft und Zeiten, solange man selbst nichts gewählt hat
function guessFlType(){
  if (flTypePicked) return;
  const air = ($('#flAir').value + ' ' + $('#flNo').value).toLowerCase(), dep = $('#flDep').value, arr = $('#flArr').value;
  let g = null;
  if (/ryanair|easyjet|wizz|vueling|volotea|transavia|eurowings|norwegian|pegasus|jet2|peach|jetstar|spring|airasia|scoot|zipair|cebu|indigo|flair|spirit|frontier|allegiant|\bfr \d|\bu2 \d|\bw6 \d/.test(air)) g = 'lowcost';
  else if (/condor|tui|sundair|smartwings|corendon|marabu|discover|edelweiss|neos/.test(air)) g = 'charter';
  else if (dep && arr && (arr < dep || dep >= '22:00' || dep < '04:00')) g = 'night';
  if (g !== flType && (g || flType)) { flType = g; renderFlTypes(); }
}
['flAir', 'flNo', 'flDep', 'flArr'].forEach(id => $('#' + id).addEventListener('input', guessFlType));

// ---------- Flughäfen: Kürzel → deutscher Name + Name in Landessprache (Wikidata, frei & ohne Schlüssel) ----------
const AP_KEY = 'reiseplaner.airports';
const apCache = readJson(AP_KEY, {});
const apBusy = new Map();
// „FCO Rom“, „fco“, „Rom (FCO)“ → „FCO“
function iataOf(text){
  const t = String(text || '').trim();
  const first = /^([A-Za-z]{3})(?:\b|$)/.exec(t);
  if (first && (t.length === 3 || /^[A-Z]{3}\b/.test(t) || /^[a-z]{3}\s/.test(t))) return first[1].toUpperCase();
  const caps = /\b([A-Z]{3})\b/.exec(t);
  return caps ? caps[1] : null;
}
async function lookupAirport(code){
  if (!/^[A-Z]{3}$/.test(code || '')) return null;
  if (code in apCache) return apCache[code];
  if (apBusy.has(code)) return apBusy.get(code);
  const langs = [...new Set(['de', 'en', ...Object.values(LANG_OF).map(l => l.split('-')[0])])].map(l => `"${l}"`).join(',');
  const q = `SELECT ?a ?cc ?lbl ?city WHERE { ?a wdt:P238 "${code}" . OPTIONAL { ?a wdt:P17 ?c . ?c wdt:P297 ?cc } OPTIONAL { ?a rdfs:label ?lbl FILTER(lang(?lbl) IN (${langs})) } OPTIONAL { ?a wdt:P931 ?s . ?s rdfs:label ?city FILTER(lang(?city)="de") } } LIMIT 120`;
  const job = (async () => {
    try {
      const c = new AbortController(), tm = setTimeout(() => c.abort(), 10000);
      const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { signal: c.signal, headers: { Accept: 'application/sparql-results+json' } });
      clearTimeout(tm);
      if (!r.ok) return undefined;
      const rows = (await r.json()).results?.bindings || [];
      if (!rows.length) { apCache[code] = null; return null; }
      // erster Treffer (bei mehreren Einträgen zum Kürzel den mit deutschem Namen bevorzugen)
      const byItem = {};
      rows.forEach(b => { const k = b.a.value; (byItem[k] ||= { cc: b.cc?.value || '', city: b.city?.value || '', lbl: {} }); if (b.lbl) byItem[k].lbl[b.lbl['xml:lang']] = b.lbl.value; if (!byItem[k].city && b.city) byItem[k].city = b.city.value; });
      const it = Object.values(byItem).sort((x, y) => (!!y.lbl.de - !!x.lbl.de))[0];
      const up = v => v ? v.charAt(0).toUpperCase() + v.slice(1) : '';
      const lang = (LANG_OF[it.cc] || 'en').split('-')[0];
      const de = up(it.lbl.de || it.lbl.en || ''), local = GERMAN.includes(it.cc) ? '' : up(it.lbl[lang] || '');
      const res = { code, de, local: local && local.toLowerCase() !== de.toLowerCase() ? local : '', lang: GERMAN.includes(it.cc) ? 'de' : lang, city: it.city, cc: it.cc };
      apCache[code] = res;
      try { localStorage.setItem(AP_KEY, JSON.stringify(apCache)); } catch {}
      return res;
    } catch { return undefined; }                               // undefined = nicht erreichbar → später erneut
    finally { apBusy.delete(code); }
  })();
  apBusy.set(code, job);
  return job;
}
const apLangName = l => { try { return new Intl.DisplayNames([LANG], { type: 'language' }).of(l); } catch { return l; } };
const apText = a => [a.de, a.local && `${apLangName(a.lang)}: ${a.local}`].filter(Boolean).join(' · ');
const apClean = (k, a) => a && /^[A-Z]{3}$/.test(a.code) ? { [k]: { code: a.code, de: str(a.de, 120), local: str(a.local, 120), lang: str(a.lang, 8), city: str(a.city, 80), cc: str(a.cc, 2) } } : {};
// Hinweis unter den Feldern im Formular
let apTimers = {};
function apHint(inputId, hintId){
  clearTimeout(apTimers[inputId]);
  const el = $('#' + hintId), code = iataOf($('#' + inputId).value);
  if (!$('#' + inputId).value.trim()) { el.innerHTML = ''; return; }
  if (!code) { el.className = 'ap-hint mut'; el.innerHTML = `Tipp: mit Flughafen-Kürzel (z. B. FCO) zeigt die App den Namen auf Deutsch und in Landessprache.`; return; }
  el.className = 'ap-hint'; el.innerHTML = `${ti('loader-2')} ${code} wird nachgeschlagen …`;
  apTimers[inputId] = setTimeout(async () => {
    const a = await lookupAirport(code);
    if (iataOf($('#' + inputId).value) !== code) return;
    if (a === undefined) { el.className = 'ap-hint mut'; el.textContent = 'Flughafen-Name gerade nicht abrufbar (Internet?).'; return; }
    if (!a) { el.className = 'ap-hint mut'; el.textContent = `Kein Flughafen mit dem Kürzel ${code} gefunden.`; return; }
    el.className = 'ap-hint'; el.innerHTML = `${ti('plane-tilt')} ${esc(apText(a))}`;
  }, 450);
}
$('#flFrom').addEventListener('input', () => apHint('flFrom', 'flFromHint'));
$('#flTo').addEventListener('input', () => apHint('flTo', 'flToHint'));
// Flüge ohne Flughafen-Namen im Hintergrund ergänzen
let apFilling = false;
async function fillAirports(){
  if (apFilling || !state || !navigator.onLine) return;
  apFilling = true;
  const trip = state; let changed = false;
  try {
    for (const f of trip.flights || []) for (const side of ['from', 'to']) {
      const code = iataOf(f[side]); if (!code || f[side + 'Ap']?.code === code) continue;
      const a = await lookupAirport(code);
      if (a) { f[side + 'Ap'] = a; changed = true; }
    }
  } finally { apFilling = false; }
  if (changed && state === trip) { persist(); renderFlights(); }
}

// ---------- Flug ----------
const FL_KIND = { out: 'Hinflug', back: 'Rückflug', other: 'Flug' };
const flightTitle = f => [FL_KIND[f.kind] || 'Flug', f.from && f.to ? `${f.from} → ${f.to}` : f.from || f.to].filter(Boolean).join(' · ');
const flSort = (a, b) => (a.date || '9999') .localeCompare(b.date || '9999') || (a.dep || '').localeCompare(b.dep || '');
let flEdit = null, flKind = 'out';
function renderFlights(){
  const fl = (state.flights ||= []).slice().sort(flSort), box = $('#flList');
  $('#flSum').textContent = fl.length ? `${fl.length} ${fl.length === 1 ? 'Flug' : 'Flüge'}` : '';
  box.innerHTML = fl.length ? '' : `<div class="pane-empty">Trage hier Hin- und Rückflug ein – mit Zeiten, Flugnummer und Buchungscode. So hast du alles an einem Ort, auch offline.</div>`;
  fl.forEach(f => {
    const el = document.createElement('div');
    el.className = 'fl-card';
    const ap = s => esc((s || '').trim());
    const status = f.no ? `https://www.google.com/search?q=${encodeURIComponent('Flugstatus ' + f.no.replace(/\s+/g, ''))}` : null;
    el.innerHTML = `<div class="ic" title="${esc(FLIGHT_TYPES[f.type]?.label || FL_KIND[f.kind] || 'Flug')}">${ti(FLIGHT_TYPES[f.type]?.icon || (f.kind === 'back' ? 'plane-arrival' : 'plane-departure'))}</div><div style="flex:1;min-width:0">
      <div class="fl-k">${FL_KIND[f.kind] || 'Flug'}${FLIGHT_TYPES[f.type] ? ` · ${FLIGHT_TYPES[f.type].label}` : ''}${f.date ? ` · ${wd(f.date)} ${dm(f.date)}` : ''}</div>
      <div class="fl-route">${ap(f.from) || '?'} <small>${f.dep || ''}</small> ${ti('arrow-right')} ${ap(f.to) || '?'} <small>${f.arr || ''}</small></div>
      ${[['Ab', f.fromAp], ['An', f.toAp]].filter(([, a]) => a?.de || a?.local).map(([k, a]) => `<div class="tr-line tr-sm fl-ap">${ti('plane-tilt')}<span><b>${k}:</b> ${esc(apText(a))}</span></div>`).join('')}
      <div class="fl-meta">${[f.no && esc(f.no), f.air && esc(f.air), f.code && `Buchungscode <b style="color:var(--gold2)">${esc(f.code)}</b>`, f.price != null && fmtEur(f.price)].filter(Boolean).join(' · ')}${f.note ? `<br>${esc(f.note)}` : ''}</div>
      <div class="fl-acts">${status ? `<a class="btn" href="${status}" target="_blank" rel="noopener">${ti('radar-2', 'Flugstatus')}</a>` : ''}${f.code ? `<button type="button" class="cp">${ti('copy', 'Code kopieren')}</button>` : ''}</div></div>`;
    el.onclick = e => { if (!e.target.closest('a,button')) openFlight(f); };
    el.querySelector('.cp')?.addEventListener('click', () => navigator.clipboard?.writeText(f.code).then(() => toast('Buchungscode kopiert.')));
    box.appendChild(el);
  });
  if (fl.some(f => ['from', 'to'].some(k => iataOf(f[k]) && f[k + 'Ap']?.code !== iataOf(f[k])))) setTimeout(fillAirports, 200);
}
function setFlKind(k){ flKind = k; document.querySelectorAll('#flKind button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); }
document.querySelectorAll('#flKind button').forEach(b => b.onclick = () => {
  setFlKind(b.dataset.k);
  if (!flEdit && !$('#flDate').value && state.start) $('#flDate').value = b.dataset.k === 'back' ? (state.end || state.start) : state.start;
});
function openFlight(f){
  flEdit = f || null;
  const has = (state.flights || []).length;
  const k = f?.kind || (!has ? 'out' : (state.flights.some(x => x.kind === 'back') ? 'other' : 'back'));
  setFlKind(k);
  $('#flFrom').value = f?.from || ''; $('#flTo').value = f?.to || '';
  $('#flDate').value = f?.date || (k === 'back' ? state.end || '' : k === 'out' ? state.start || '' : '');
  $('#flDep').value = f?.dep || ''; $('#flArr').value = f?.arr || '';
  $('#flNo').value = f?.no || ''; $('#flAir').value = f?.air || ''; $('#flCode').value = f?.code || '';
  $('#flPrice').value = f?.price != null ? String(f.price).replace('.', ',') : ''; $('#flNote').value = f?.note || '';
  if (!f && k === 'back') { const o = state.flights.find(x => x.kind === 'out'); if (o) { $('#flFrom').value = o.to || ''; $('#flTo').value = o.from || ''; $('#flAir').value = o.air || ''; $('#flCode').value = o.code || ''; } }
  $('#flDel').hidden = !f;
  flType = f?.type || null; flTypePicked = !!f?.type; renderFlTypes();
  apHint('flFrom', 'flFromHint'); apHint('flTo', 'flToHint');
  $('#flForm').hidden = false; $('#flAdd').hidden = true;
  $('#flForm').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  setTimeout(() => $('#flFrom').focus(), 60);
}
function closeFlight(){ flEdit = null; $('#flForm').hidden = true; $('#flAdd').hidden = false; }
$('#flAdd').onclick = () => openFlight(null);
$('#flCancel').onclick = closeFlight;
$('#flSave').onclick = () => {
  const v = id => $(id).value.trim();
  if (!v('#flFrom') && !v('#flTo') && !v('#flNo')) { toast('Bitte mindestens Abflug- und Zielflughafen eintragen.', true); $('#flFrom').focus(); return; }
  const price = parsePrice(v('#flPrice'));
  const data = { kind: flKind, from: v('#flFrom'), to: v('#flTo'), date: v('#flDate'), dep: v('#flDep'), arr: v('#flArr'), no: v('#flNo').toUpperCase(), air: v('#flAir'), code: v('#flCode').toUpperCase(), price: price != null && price > 0 ? price : null, note: v('#flNote') };
  const fl = flEdit || { id: uid() };
  for (const side of ['from', 'to']) {
    const code = iataOf(data[side]), cur = fl[side + 'Ap'];
    if (!code) delete fl[side + 'Ap'];
    else if (cur?.code !== code) { const c = apCache[code]; if (c) fl[side + 'Ap'] = c; else delete fl[side + 'Ap']; }
  }
  Object.assign(fl, data); if (!flEdit) state.flights.push(fl);
  if (flType) fl.type = flType; else delete fl.type;
  setTimeout(fillAirports, 50);
  closeFlight(); save(); renderFlights(); renderBudget(); updateRail();
  toast(data.price != null ? 'Flug gespeichert – der Preis steht jetzt auch im Budget.' : 'Flug gespeichert.');
};
$('#flDel').onclick = () => {
  if (!flEdit || !confirm('Diesen Flug löschen?')) return;
  state.flights = state.flights.filter(x => x !== flEdit);
  closeFlight(); save(); renderFlights(); renderBudget(); updateRail();
};

// ---------- Merkliste ----------
function renderIdeas(){
  const list = (state.ideas ||= []), box = $('#idList');
  setTimeout(renderIdeaMarkers, 0);
  const open = list.filter(i => !i.done).length;
  $('#idSum').textContent = list.length ? `${open} offen` : '';
  box.innerHTML = list.length ? '' : `<div class="pane-empty" style="margin-top:10px">Noch nichts gemerkt. Tipp: Bei der Ortssuche unter <b>Reiseplan</b> legt ${ti('bookmark')} einen Ort hier ab, statt ihn gleich in die Route zu nehmen.</div>`;
  const places = list.filter(i => i.lat != null);
  if (places.length) {
    const n = places.filter(ideaOnMap).length, bar = document.createElement('div');
    bar.className = 'imap-bar';
    bar.innerHTML = `${ti('map-pin')}<span>${L2('Auf der Karte', 'On the map')}: <b>${n} ${L2('von', 'of')} ${places.length}</b></span>
      <button type="button" class="linklike" data-v="1">${L2('Alle', 'All')}</button><button type="button" class="linklike" data-v="0">${L2('Keine', 'None')}</button>`;
    bar.querySelectorAll('button').forEach(b => b.onclick = () => { setIdeaOnMap(places.map(i => i.id), b.dataset.v === '1'); renderIdeas(); if (b.dataset.v === '1') setTimeout(fitIdeas, 50); });
    box.appendChild(bar);
  }
  list.forEach(i => {
    if (i.lat != null) { box.appendChild(ideaCard(i)); return; }   // Orte: volle Karte
    const el = document.createElement('div');
    el.className = 'idea' + (i.done ? ' done' : '');
    const place = i.lat != null;
    el.innerHTML = `<input type="checkbox" ${i.done ? 'checked' : ''} title="Erledigt" aria-label="Erledigt">
      <button type="button" class="ic${STOP_ICONS[i.icon] ? '' : ' none'}" title="${STOP_ICONS[i.icon] ? esc(STOP_ICONS[i.icon].label) + ' – Symbol ändern' : 'Symbol wählen'}" aria-label="Symbol wählen">${ti(STOP_ICONS[i.icon]?.icon || (place ? 'map-pin' : 'bulb'))}</button>
      <div class="tx"><b>${esc(i.name)}</b>${place ? `<small class="tr-line tr-sm" data-tr="${i.id}"${transLine(i) ? '' : ' hidden'}>${transLine(i)}</small>` : ''}${i.note ? `<small>${esc(i.note)}</small>` : ''}</div>
      ${place ? `<button type="button" class="go" title="In den Reiseplan übernehmen">${ti('plus', 'in Route')}</button>` : ''}
      <button type="button" class="x" title="Entfernen" aria-label="Entfernen">${ti('x')}</button>`;
    el.querySelector('input').onchange = e => { i.done = e.target.checked; save(); renderIdeas(); updateRail(); };
    el.querySelector('.ic').onclick = e => openIconPicker(e.currentTarget, i);
    el.querySelector('.x').onclick = () => { state.ideas = state.ideas.filter(x => x !== i); save(); renderIdeas(); updateRail(); };
    if (place) {
      el.querySelector('.tx').style.cursor = 'pointer';
      el.querySelector('.tx').onclick = () => map.flyTo([i.lat, i.lon], 15);
      el.querySelector('.go').onclick = () => {
        state.ideas = state.ideas.filter(x => x !== i);
        addStop(i.name, i.lat, i.lon, { ...(activeDay() === '' ? { day: 1 } : {}), note: i.note || '', ...placeCarry(i) });
        renderIdeas(); updateRail();
        toast(`„${i.name}“ ist jetzt im Reiseplan.`, false, { label: 'Ansehen', fn: () => showPane('plan') });
      };
    }
    box.appendChild(el);
  });
}
// Orte der Merkliste auf der Karte – nur solange der Reiter „Merkliste“ offen ist
var IDEA_PIN = '#be8cff', ideaLayer = L.layerGroup().addTo(map), ideaMarkers = new Map();   // var: showPane läuft schon vorher
// Welche Orte der Merkliste auf der Karte erscheinen, wählt man per Haken – gespeichert nur auf diesem Gerät
var IDEA_MAP_KEY = 'reiseplaner.ideaMap';
function ideaMapSet(){ try { return new Set(JSON.parse(localStorage.getItem(IDEA_MAP_KEY) || '[]')); } catch { return new Set(); } }
function ideaOnMap(i){ return ideaMapSet().has(i.id); }
function setIdeaOnMap(ids, on){
  const st = ideaMapSet(); ids.forEach(id => on ? st.add(id) : st.delete(id));
  const valid = new Set(); trips.forEach(t => (t.ideas || []).forEach(x => valid.add(x.id)));
  if (state) (state.ideas || []).forEach(x => valid.add(x.id));
  localStorage.setItem(IDEA_MAP_KEY, JSON.stringify([...st].filter(id => valid.has(id))));
}
function renderIdeaMarkers(){
  if (!ideaLayer) return;
  ideaLayer.clearLayers(); ideaMarkers.clear();
  if (!state || curPane !== 'ideas') return;
  const sel = ideaMapSet();
  (state.ideas || []).filter(i => i.lat != null && sel.has(i.id)).forEach(i => {
    const sym = STOP_ICONS[i.icon]?.icon, more = stopIcons(i).length - 1;
    const m = L.marker([i.lat, i.lon], { zIndexOffset: i.done ? 600 : 1800, icon: icon(ti('bookmark'), IDEA_PIN, i.done, sym, more) })
      .addTo(ideaLayer).bindTooltip(`${esc(i.name)} · ${L2('Merkliste', 'Wishlist')}${i.done ? ' · ' + L2('erledigt', 'done') : ''}`, { direction: 'top' })
      .on('click', () => {
        const c = document.querySelector(`.idea-card[data-id="${i.id}"]`);
        if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); highlightIdea(i.id, true); }
      });
    ideaMarkers.set(i.id, m);
  });
}
var ideaHl = null;
function highlightIdea(id, on){
  if (ideaHl && (ideaHl !== id || !on)) { ideaMarkers.get(ideaHl)?.getElement()?.querySelector('.pin')?.classList.remove('hl'); document.querySelector(`.idea-card[data-id="${ideaHl}"] > .stop`)?.classList.remove('hl'); ideaHl = null; }
  if (!on) return;
  const m = ideaMarkers.get(id); if (!m) return;
  m.getElement()?.querySelector('.pin')?.classList.add('hl');
  document.querySelector(`.idea-card[data-id="${id}"] > .stop`)?.classList.add('hl');
  ideaHl = id;
}
// Karte so zoomen, dass alle (offenen) Orte der Merkliste zu sehen sind
function fitIdeas(){
  if (!state) return;
  const sel = ideaMapSet(), l = (state.ideas || []).filter(i => i.lat != null && sel.has(i.id));
  if (!l.length) return;
  if (l.length === 1) map.flyTo([l[0].lat, l[0].lon], Math.max(map.getZoom(), 14), { duration: .8 });
  else map.flyToBounds(L.latLngBounds(l.map(i => [i.lat, i.lon])), { ...fitOpts(15), duration: .8 });
}

// Ort der Merkliste – gleiche Möglichkeiten wie ein Stopp im Reiseplan (Symbole, Notiz, Öffnungszeiten, Infos, Videos)
function ideaCard(i){
  const ic = stopIcons(i), hc = hoursChip(i);
  const wrap = document.createElement('div');
  wrap.className = 'idea-card' + (i.done ? ' done' : '');
  wrap.dataset.id = i.id;
  wrap.innerHTML = `
    <div class="stop">
      <div class="stop-top">
        <input type="checkbox" class="idone" ${i.done ? 'checked' : ''} title="${L2('Erledigt', 'Done')}" aria-label="${L2('Erledigt', 'Done')}">
        <label class="imap${ideaOnMap(i) ? ' on' : ''}" title="${L2('Auf der Karte zeigen', 'Show on map')}"><input type="checkbox" ${ideaOnMap(i) ? 'checked' : ''} aria-label="${L2('Auf der Karte zeigen', 'Show on map')}">${ti('map-pin')}</label>
        <button type="button" class="sicon${ic.length ? ' set' : ''}${ic.length > 1 ? ' multi' : ''}" title="${ic.length ? esc(ic.map(k => STOP_ICONS[k].label).join(', ')) + ' – Symbole ändern' : 'Symbole wählen (Museum, Schrein, Gullideckel …)'}" aria-label="Symbole wählen">${ic.length ? ic.slice(0, 3).map(k => ti(STOP_ICONS[k].icon)).join('') + (ic.length > 3 ? `<em>+${ic.length - 3}</em>` : '') : ti('category-plus')}</button>
        <input class="name" value="${esc(i.name)}" aria-label="Name">
        <button class="del" title="Entfernen" aria-label="Entfernen">${ti('x')}</button>
      </div>
      <div class="tr-line" data-tr="${i.id}"${transLine(i) ? '' : ' hidden'}>${transLine(i)}</div>
      <div class="row stop-row">
        ${noteChip(i)}
        <button type="button" class="chip hbtn${hc.cls}" title="Öffnungszeiten">${hc.html}</button>
      </div>
      <div class="np-strip" hidden></div>
      <div class="actions">
        <button class="go" title="In den Reiseplan übernehmen">${ti('plus', 'in Route')}</button>
        <button class="show" title="Auf der Karte zeigen">${ti('focus-2', 'Zeigen')}</button>
        <button class="guide-btn" title="Reiseführer: Infos, Fotos und Sehenswertes in der Nähe">${ti('book-2', 'Infos')}</button>
        <a class="btn" target="_blank" rel="noopener" title="In Google Maps öffnen" href="https://www.google.com/maps/search/?api=1&query=${i.lat},${i.lon}">${ti('brand-google-maps', 'Maps')}</a>
        <a class="btn" target="_blank" rel="noopener" title="TikTok-Videos zu diesem Ort suchen" href="https://www.tiktok.com/search?q=${encodeURIComponent(i.name)}">${ti('brand-tiktok', 'Suchen')}</a>
        <button class="tt-add tt" title="TikTok-Video an diesen Ort heften">${ti('video-plus', 'Video')}</button>
      </div>
      <div class="vids"></div>
      <div class="addvid" hidden>
        <input placeholder="TikTok-Link hier einfügen …" inputmode="url">
        <button class="primary">Anheften</button>
      </div>
      <div class="vid-err"></div>
    </div>`;
  wrap.querySelector('.idone').onchange = e => { i.done = e.target.checked; save(); renderIdeas(); updateRail(); };
  wrap.querySelector('.imap input').onchange = e => {
    setIdeaOnMap([i.id], e.target.checked); renderIdeas();
    if (e.target.checked) setTimeout(fitIdeas, 50);
  };
  wrap.querySelector('.name').onchange = e => { const v = e.target.value.trim(); if (!v) { e.target.value = i.name; return; } i.name = v; if (!i.local) { delete i.trans; delete i.localMt; } save(); render(); };
  wrap.querySelector('.sicon').onclick = e => openIconPicker(e.currentTarget, i, { multi: true });
  wrap.querySelector('.nbtn').onclick = () => openNote(i);
  notePhotoStrip(wrap, i);
  wrap.querySelector('.hbtn').onclick = () => openHours(i);
  wrap.querySelector('.del').onclick = () => { state.ideas = state.ideas.filter(x => x !== i); save(); renderIdeas(); updateRail(); };
  wrap.querySelector('.show').onclick = () => map.flyTo([i.lat, i.lon], 15);
  wrap.querySelector('.guide-btn').onclick = () => openGuide(i);
  wrap.querySelector('.go').onclick = () => {
    state.ideas = state.ideas.filter(x => x !== i);
    addStop(i.name, i.lat, i.lon, { ...(activeDay() === '' ? { day: 1 } : {}), note: i.note || '', ...placeCarry(i) });
    renderIdeas(); updateRail();
    toast(`„${i.name}“ ist jetzt im Reiseplan.`, false, { label: 'Ansehen', fn: () => showPane('plan') });
  };
  const card = wrap.querySelector('.stop');
  card.addEventListener('mouseenter', () => highlightIdea(i.id, true));
  card.addEventListener('mouseleave', () => highlightIdea(i.id, false));
  card.addEventListener('click', e => {
    if (e.target.closest('button,a,input,select,textarea,.vid')) return;
    highlightIdea(i.id, true); marqueeCard(card);
    const m = ideaMarkers.get(i.id); if (m) { const o = fitOpts(); map.panInside(m.getLatLng(), { paddingTopLeft: [40, 60], paddingBottomRight: [40, o.paddingBottomRight[1] + 40] }); m.openTooltip(); }
  });
  bindVideos(wrap, i);
  return wrap;
}
// Eintrag der Merkliste öffnen, hinscrollen und kurz hervorheben
function showIdea(i){
  showPane('ideas');
  if (matchMedia('(max-width:800px)').matches && $('#sheet').getBoundingClientRect().height < innerHeight * .3) document.documentElement.style.setProperty('--sheet', '50vh');
  setTimeout(() => {
    const el = document.querySelector(`#idList [data-id="${i.id}"]`) || [...document.querySelectorAll('#idList .idea')].find(x => x.querySelector('.tx b')?.textContent === i.name);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    if (i.lat != null) { highlightIdea(i.id, true); map.flyTo([i.lat, i.lon], Math.max(map.getZoom(), 15)); }
  }, 120);
}
function remember(name, lat, lon, note, icon, local){
  (state.ideas ||= []);
  const dup = lat != null && state.ideas.find(i => i.lat != null && Math.abs(i.lat - lat) < 1e-5 && Math.abs(i.lon - lon) < 1e-5);
  if (dup) { toast(L2(`Steht schon auf der Merkliste: „${dup.name}“${dup.done ? ' (abgehakt)' : ''}.`, `Already on the wishlist: “${dup.name}”${dup.done ? ' (done)' : ''}.`), false, { label: L2('Zeigen', 'Show'), fn: () => showIdea(dup) }); return; }
  state.ideas.unshift({ id: uid(), name, note: note || '', ...(lat != null ? { lat, lon } : {}), ...(STOP_ICONS[icon] ? { icon } : {}), ...(local ? { local } : {}), done: false });
  save(); renderIdeas(); updateRail();
  toast(`„${name}“ gemerkt.`, false, { label: 'Merkliste', fn: () => showPane('ideas') });
}
$('#idMic').onclick = e => dictate(e.currentTarget, appendTo($('#idText')));
$('#idForm').onsubmit = e => {
  e.preventDefault();
  const t = $('#idText').value.trim(); if (!t) { $('#idText').focus(); return; }
  remember(t); $('#idText').value = '';
};

// ---------- Notizen (Thema + kleines Textprogramm) ----------
// Gespeichert wird bereinigtes HTML: nur Fett/Kursiv/Unterstrichen/Durchgestrichen, Größe, Überschrift, Listen, Absätze und Fotos (data-ph).
function cleanNoteHtml(html){
  const doc = new DOMParser().parseFromString(`<div>${String(html || '').slice(0, 200000)}</div>`, 'text/html');
  const OK = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', H3: 'h3', H2: 'h3', H1: 'h3', P: 'p', DIV: 'div', BR: 'br', OL: 'ol', UL: 'ul', LI: 'li', FONT: 'font', SPAN: 'span', IMG: 'img' };
  const walk = (node, out) => {
    for (const ch of [...node.childNodes]) {
      if (ch.nodeType === 3) { out.appendChild(document.createTextNode(ch.textContent)); continue; }
      if (ch.nodeType !== 1) continue;
      const tag = OK[ch.tagName];
      if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|TEMPLATE|SVG|MATH|NOSCRIPT|HEAD|TITLE|META|LINK)$/.test(ch.tagName)) continue;   // komplett weglassen
      if (!tag) { walk(ch, out); continue; }                      // unbekannte Elemente: nur den Text behalten
      if (tag === 'img') { const id = ch.getAttribute('data-ph'); if (/^[\w-]{1,40}$/.test(id || '')) { const im = document.createElement('img'); im.setAttribute('data-ph', id); out.appendChild(im); } continue; }
      const el = document.createElement(tag);
      if (tag === 'font') { const sz = ch.getAttribute('size'); if (/^[1-7]$/.test(sz || '')) el.setAttribute('size', sz); }
      walk(ch, el); out.appendChild(el);
    }
    return out;
  };
  const out = walk(doc.body.firstChild, document.createElement('div'));
  return out.innerHTML;
}
const noteText = n => { const d = document.createElement('div'); d.innerHTML = String(n.html || '').replace(/<(\/p|\/li|\/h3|\/div|br)\b[^>]*>/gi, '$& '); return d.textContent.replace(/\s+/g, ' ').trim(); };
const notePhotoIds = html => [...String(html || '').matchAll(/data-ph="([\w-]{1,40})"/g)].map(m => m[1]);
var ntEdit = null, ntTimer = null, ntDirty = false, ntRange = null;   // var: wird schon beim Start von showPane abgefragt
function renderNotes(){
  const list = (state.notes ||= []);
  $('#ntSum').textContent = list.length ? `${list.length} ${list.length === 1 ? 'Notiz' : 'Notizen'}` : '';
  if (!$('#ntEd').hidden) return;                                // während des Schreibens die Liste nicht neu aufbauen
  const q = $('#ntFind').value.trim().toLowerCase(), box = $('#ntList');
  const shown = list.slice().sort((a, b) => b.updated - a.updated).filter(n => !q || (n.title + ' ' + noteText(n)).toLowerCase().includes(q));
  box.innerHTML = list.length ? '' : `<div class="pane-empty">${ti('notes')} Platz für alles, was nicht an einem Ort hängt: Telefonnummern, Ticket-Infos, Ideen, Reiseregeln … mit Fett, Listen, Pfeilen und Fotos.</div>`;
  if (list.length && !shown.length) box.innerHTML = `<div class="pane-empty">Keine Notiz passt zu „${esc(q)}“.</div>`;
  shown.forEach(n => {
    const el = document.createElement('div'); el.className = 'nt-item';
    const txt = noteText(n), pics = notePhotoIds(n.html).length;
    el.innerHTML = `${ti('notes')}<div class="tx"><b>${esc(n.title || 'Ohne Thema')}</b><small>${esc(txt.slice(0, 160)) || '<i>leer</i>'}${pics ? ` · ${ti('photo')} ${pics}` : ''}</small></div>
      <span class="dt">${new Date(n.updated).toLocaleDateString(LOC, { day: '2-digit', month: '2-digit' })}</span>`;
    el.onclick = () => openNoteEd(n);
    box.appendChild(el);
  });
}
$('#ntFind').oninput = renderNotes;
async function fillNoteImgs(root){
  for (const im of root.querySelectorAll('img[data-ph]')) { const u = await photoUrl(im.getAttribute('data-ph')); if (u) im.src = u; else im.alt = 'Foto (lädt …)'; }
}
function setNtState(t, ok){ const el = $('#ntState'); el.textContent = t; el.classList.toggle('ok', !!ok); }
function openNoteEd(n){
  ntEdit = n; ntDirty = false;
  $('#ntListView').hidden = true; $('#ntEd').hidden = false;
  $('#ntTitle').value = n.title || '';
  $('#ntBody').innerHTML = n.html || '';
  fillNoteImgs($('#ntBody'));
  setNtState(n.updated ? `Gespeichert ${new Date(n.updated).toLocaleString(LOC, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : '', true);
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch {}
  setTimeout(() => (n.title ? $('#ntBody') : $('#ntTitle')).focus(), 50);
}
function saveNote(manual){
  clearTimeout(ntTimer);
  if (!ntEdit) return;
  const html = cleanNoteHtml($('#ntBody').innerHTML), title = $('#ntTitle').value.trim().slice(0, 120);
  if (html !== ntEdit.html || title !== ntEdit.title) { ntEdit.html = html; ntEdit.title = title; ntEdit.updated = Date.now(); save(); updateRail(); }
  ntDirty = false;
  setNtState(`Gespeichert ${new Date().toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}`, true);
  if (manual) toast('Notiz gespeichert.');
}
const ntChanged = () => { ntDirty = true; setNtState('Ungespeichert …'); clearTimeout(ntTimer); ntTimer = setTimeout(() => saveNote(), 900); };
$('#ntBody').addEventListener('input', ntChanged);
$('#ntTitle').addEventListener('input', ntChanged);
$('#ntSave').onclick = () => saveNote(true);
$('#ntBack').onclick = () => { saveNote(); ntEdit = null; $('#ntEd').hidden = true; $('#ntListView').hidden = false; renderNotes(); };
$('#ntNew').onclick = () => { const n = { id: uid(), title: '', html: '', created: Date.now(), updated: Date.now() }; state.notes.unshift(n); save(); updateRail(); openNoteEd(n); };
$('#ntDel').onclick = () => {
  if (!ntEdit || !confirm(`Notiz „${ntEdit.title || 'Ohne Thema'}“ löschen?`)) return;
  state.notes = state.notes.filter(x => x !== ntEdit); ntEdit = null;
  save(); updateRail(); cleanupPhotos();
  $('#ntEd').hidden = true; $('#ntListView').hidden = false; renderNotes();
};
// Werkzeugleiste: Markierung merken (beim Klick auf Knöpfe/Auswahl geht sie sonst verloren)
const ntKeepRange = () => { const sel = getSelection(); if (sel.rangeCount && $('#ntBody').contains(sel.anchorNode)) ntRange = sel.getRangeAt(0).cloneRange(); };
document.addEventListener('selectionchange', () => { if (!$('#ntEd').hidden) { ntKeepRange(); ntToolState(); } });
const ntRestore = () => { $('#ntBody').focus(); if (ntRange) { const sel = getSelection(); sel.removeAllRanges(); sel.addRange(ntRange); } };
function ntToolState(){
  $('#ntTb').querySelectorAll('button[data-cmd]').forEach(b => {
    const c = b.dataset.cmd; let on = false;
    try { on = c === 'h3' ? /^h3$/i.test(document.queryCommandValue('formatBlock')) : ['bold', 'italic', 'underline', 'strikeThrough', 'insertOrderedList', 'insertUnorderedList'].includes(c) && document.queryCommandState(c); } catch {}
    b.classList.toggle('on', !!on);
  });
}
$('#ntTb').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });   // Fokus im Text behalten
$('#ntTb').querySelectorAll('button[data-cmd]').forEach(b => b.onclick = () => {
  ntRestore();
  const c = b.dataset.cmd;
  if (c === 'h3') document.execCommand('formatBlock', false, /^h3$/i.test(document.queryCommandValue('formatBlock')) ? 'p' : 'h3');
  else document.execCommand(c, false, null);
  ntToolState(); ntChanged();
});
$('#ntMic').onclick = e => dictate(e.currentTarget, txt => { ntRestore(); document.execCommand('insertText', false, txt + ' '); ntChanged(); });
$('#ntTb').querySelectorAll('button[data-ins]').forEach(b => b.onclick = () => { ntRestore(); document.execCommand('insertText', false, b.dataset.ins); ntChanged(); });
$('#ntSize').onchange = e => { ntRestore(); document.execCommand('fontSize', false, e.target.value); e.target.value = '3'; ntChanged(); };
$('#ntPhoto').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f || !ntEdit) return;
  try {
    const blob = await shrinkImage(f), id = uid();
    await idb.set('ph-' + id, blob);
    const u = URL.createObjectURL(blob); photoUrls[id] = u;
    ntRestore();
    document.execCommand('insertHTML', false, `<img data-ph="${id}" src="${u}" alt=""><p><br></p>`);
    ntChanged();
  } catch { toast('Das Foto ließ sich nicht öffnen (z. B. HEIC – in der Kamera „Kompatibel/JPEG“ wählen).', true); }
};
// Strg+S speichert
$('#ntBody').addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveNote(true); } });
// Beim Wechsel des Bereichs oder der Reise nichts verlieren
addEventListener('beforeunload', () => { if (ntDirty) saveNote(); });

// ---------- Japan-Extras ----------
// JR-Pass (Stand 10/2023): 7 Tage ¥50.000, 14 Tage ¥80.000, 21 Tage ¥100.000 – Green Car ¥70.000 / ¥110.000 / ¥140.000
const JR_PASS = { 7: [50000, 70000], 14: [80000, 110000], 21: [100000, 140000] };
const jp = () => (state.japan ||= { fares: {}, extra: [], pass: '7', green: false, ic: { balance: 0, log: [] } });
const yen = v => '¥ ' + Math.round(v).toLocaleString(LOC);
const yenEur = v => rates?.rates?.JPY ? ` ≈ ${fmtEur(v / rates.rates.JPY)}` : '';
// grobe Schätzung für eine einfache Fahrt (reservierter Shinkansen bzw. Regionalzug)
const jrEstimate = km => km >= 100 ? Math.round((km * 25 + 1000) / 10) * 10 : Math.round((km * 20 + 200) / 10) * 10;
function trainLegs(){
  const route = routed();
  return route.slice(1).map((b, k) => ({ a: route[k], b })).filter(l => legMode(l.b) === 'train').map(l => {
    const lg = legFor(l.b), km = Math.round((lg?.dist || airDist(l.a, l.b) * 1.25) / 1000);
    return { key: l.a.id + '>' + l.b.id, a: l.a, b: l.b, km, est: jrEstimate(km) };
  });
}
function renderJapan(){
  const isJP = state?.country === 'JP';
  $('#rtJapanBtn').hidden = !isJP;
  if (!isJP) { if (curPane === 'japan') showPane('plan'); return; }
  const J = jp(), legs = trainLegs(), green = !!J.green;
  // Varianten
  $('#jrVariants').innerHTML = Object.entries(JR_PASS).map(([d, pr]) => `<button type="button" data-d="${d}" class="${J.pass === d ? 'on' : ''}"><b>${d} Tage</b><small>${yen(pr[green ? 1 : 0])}</small></button>`).join('');
  $('#jrVariants').querySelectorAll('button').forEach(b => b.onclick = () => { J.pass = b.dataset.d; save(); renderJapan(); });
  $('#jrGreen').checked = green;
  // Fahrten
  const rows = legs.map(l => ({ ...l, fare: Number.isFinite(J.fares[l.key]) ? J.fares[l.key] : l.est, own: Number.isFinite(J.fares[l.key]) }));
  const box = $('#jrLegs');
  box.innerHTML = rows.length || J.extra.length ? '' : `<div class="pane-empty">${ti('train')} Noch keine Bahnfahrten im Reiseplan. Stell das Verkehrsmittel zwischen zwei Stopps auf „Bahn“, dann erscheinen sie hier.</div>`;
  rows.forEach(r => {
    const el = document.createElement('div'); el.className = 'jp-leg';
    el.innerHTML = `${ti('train')}<span class="tx"><b>${esc(r.a.name)} → ${esc(r.b.name)}</b><small>${r.km} km${r.own ? '' : ' · Preis geschätzt'}</small></span><input inputmode="numeric" value="${r.fare}" aria-label="Preis in Yen">`;
    el.querySelector('input').onchange = e => { const v = parseInt(String(e.target.value).replace(/\D/g, ''), 10); if (Number.isFinite(v)) J.fares[r.key] = v; else delete J.fares[r.key]; save(); renderJapan(); };
    box.appendChild(el);
  });
  J.extra.forEach(x => {
    const el = document.createElement('div'); el.className = 'jp-leg';
    el.innerHTML = `${ti('ticket')}<span class="tx"><b>${esc(x.name)}</b><small>zusätzliche Fahrt</small></span><input inputmode="numeric" value="${x.yen}" aria-label="Preis in Yen"><button type="button" class="x" aria-label="Entfernen">${ti('x')}</button>`;
    el.querySelector('input').onchange = e => { const v = parseInt(String(e.target.value).replace(/\D/g, ''), 10); if (Number.isFinite(v)) x.yen = v; save(); renderJapan(); };
    el.querySelector('.x').onclick = () => { J.extra = J.extra.filter(y => y !== x); save(); renderJapan(); };
    box.appendChild(el);
  });
  const sum = rows.reduce((a, r) => a + r.fare, 0) + J.extra.reduce((a, x) => a + x.yen, 0);
  const price = JR_PASS[J.pass][green ? 1 : 0], diff = sum - price;
  const res = $('#jrResult');
  res.className = 'jp-result' + (sum ? diff >= 0 ? ' yes' : ' no' : '');
  res.innerHTML = sum ? `<div class="jp-cmp"><span>Einzeltickets<b>${yen(sum)}</b></span><span>JR-Pass ${J.pass} Tage<b>${yen(price)}</b></span></div>
    <div class="jp-verdict">${diff >= 0 ? `${ti('circle-check')} Der Pass lohnt sich – du sparst ca. <b>${yen(diff)}</b>${yenEur(diff)}.` : `${ti('x')} Einzeltickets sind günstiger – um ca. <b>${yen(-diff)}</b>${yenEur(-diff)}.`}</div>` : '';
  $('#jrSum').textContent = sum ? (diff >= 0 ? 'lohnt sich' : 'lohnt sich nicht') : '';
  // IC-Karte
  const ic = J.ic;
  $('#icBal').textContent = yen(ic.balance); $('#icEur').textContent = yenEur(ic.balance).replace(' ≈ ', '≈ ');
  $('#icSum').textContent = ic.log.length ? `${ic.log.length} Buchungen` : '';
  $('#icLog').innerHTML = ic.log.slice().reverse().slice(0, 12).map(x => `<div class="ic-row"><span>${dm(x.date)}</span><span>${esc(x.note || (x.amt > 0 ? 'Aufgeladen' : 'Ausgabe'))}</span><b class="${x.amt > 0 ? 'p' : 'm'}">${x.amt > 0 ? '+' : '−'}${yen(Math.abs(x.amt)).slice(2)}</b></div>`).join('');
  // Eki-Stempel
  const st = state.stops.filter(x => stopIcons(x).some(k => k === 'station' || k === 'ekistamp') || /駅|station|bahnhof|\beki\b/i.test(x.name));
  const ekiDone = x => state.collect.some(c => c.kind === 'ekistamp' && c.stopId === x.id && c.done);
  $('#ekiSum').textContent = st.length ? `${st.filter(ekiDone).length} von ${st.length}` : '';
  $('#ekiList').innerHTML = st.length ? '' : `<div class="pane-empty">Noch keine Bahnhöfe im Reiseplan.</div>`;
  st.forEach(x => {
    const done = ekiDone(x), el = document.createElement('button');
    el.type = 'button'; el.className = 'eki' + (done ? ' done' : '');
    el.innerHTML = `${ti('train')}<span>${esc(x.name)}</span>${done ? `<em>${ti('rubber-stamp')} gesammelt</em>` : '<em>offen</em>'}`;
    el.onclick = () => {
      let c = state.collect.find(c => c.kind === 'ekistamp' && c.stopId === x.id);
      if (!c) { c = { id: uid(), kind: 'ekistamp', name: x.name, lat: x.lat, lon: x.lon, place: x.name, stopId: x.id, done: false, date: '', no: '', note: '' }; state.collect.push(c); }
      c.done = !c.done; if (c.done && !c.date) c.date = isoOf(new Date());
      save(); renderJapan(); renderCollect(); renderCollectMarkers(); updateRail(); checkBadges();
      if (c.done) toast(`Eki-Stempel „${x.name}“ gesammelt!`);
    };
    $('#ekiList').appendChild(el);
  });
}
$('#jrGreen').onchange = e => { jp().green = e.target.checked; save(); renderJapan(); };
$('#jrExAdd').onclick = () => {
  const name = $('#jrExName').value.trim(), v = parseInt($('#jrExYen').value.replace(/\D/g, ''), 10);
  if (!name || !Number.isFinite(v)) { toast('Bitte Fahrt und Preis in Yen eintragen.', true); return; }
  jp().extra.push({ id: uid(), name: name.slice(0, 60), yen: v }); $('#jrExName').value = ''; $('#jrExYen').value = '';
  save(); renderJapan();
};
const icBook = (amt, note) => { const ic = jp().ic; ic.balance = Math.max(0, ic.balance + amt); ic.log.push({ id: uid(), date: isoOf(new Date()), amt, note: note || '' }); ic.log = ic.log.slice(-200); save(); renderJapan(); };
document.querySelectorAll('.jp-ic-btns [data-a]').forEach(b => b.onclick = () => icBook(+b.dataset.a, 'Aufgeladen'));
$('#icSpend').onclick = () => { const v = parseInt((prompt('Ausgabe in Yen (z. B. 210 für eine Fahrt):', '') || '').replace(/\D/g, ''), 10); if (!Number.isFinite(v) || v <= 0) return; const note = (prompt('Wofür? (optional)', 'Fahrt') || '').slice(0, 40); icBook(-v, note); };
$('#icSet').onclick = () => { const v = parseInt((prompt('Aktuelles Guthaben laut Automat/App in Yen:', String(jp().ic.balance)) || '').replace(/\D/g, ''), 10); if (!Number.isFinite(v)) return; const ic = jp().ic; icBook(v - ic.balance, 'Guthaben abgeglichen'); };

// ---------- Sammlung: Gullideckel-Karten, Stempel, Goshuin … ----------
const COLLECT_GROUPS = { japan: 'Japan', stamp: 'Stempel', keep: 'Andenken' };
const COLLECT_KINDS = {
  manholecard: { g: 'japan', label: 'Gullideckel-Karte', icon: 'x-manholecard' },
  manhole:     { g: 'japan', label: 'Gullideckel (Foto)', icon: 'x-manhole' },
  pokefuta:    { g: 'japan', label: 'Poké-Deckel',        icon: 'x-pokefuta' },
  ekistamp:    { g: 'japan', label: 'Eki-Stempel',        icon: 'x-ekistamp' },
  goshuin:     { g: 'japan', label: 'Goshuin',            icon: 'x-goshuin' },
  castlestamp: { g: 'japan', label: 'Burgen-Stempel',     icon: 'x-castlestamp' },
  roadstation: { g: 'japan', label: 'Michi-no-Eki-Stempel', icon: 'road' },
  damcard:     { g: 'japan', label: 'Damm-Karte',         icon: 'droplet' },
  omamori:     { g: 'japan', label: 'Omamori',            icon: 'heart' },
  stamp:       { g: 'stamp', label: 'Stempel',            icon: 'rubber-stamp' },
  hikestamp:   { g: 'stamp', label: 'Wanderstempel',      icon: 'trekking' },
  passstamp:   { g: 'stamp', label: 'Pass-Stempel',       icon: 'id' },
  pin:         { g: 'keep',  label: 'Anstecker / Pin',    icon: 'pin' },
  magnet:      { g: 'keep',  label: 'Magnet',             icon: 'magnet' },
  postcard:    { g: 'keep',  label: 'Postkarte',          icon: 'mail' },
  coin:        { g: 'keep',  label: 'Münze / Medaille',   icon: 'coin' },
  patch:       { g: 'keep',  label: 'Aufnäher',           icon: 'badge' },
  sticker:     { g: 'keep',  label: 'Sticker',            icon: 'sticker' },
  ticket:      { g: 'keep',  label: 'Eintrittskarte',     icon: 'ticket' },
  polaroid:    { g: 'keep',  label: 'Sofortbild',         icon: 'polaroid' },
  other:       { g: 'keep',  label: 'Sonstiges',          icon: 'star' }
};
// Stopp-Symbol → passende Sammel-Art (für „Aus dem Reiseplan“)
const STOP_TO_COLLECT = { shrine: 'goshuin', temple: 'goshuin', station: 'ekistamp', info: 'manholecard', castle: 'castlestamp', stampspot: 'stamp' };
const collectKindOf = k => COLLECT_KINDS[k] && k !== 'other' && k !== 'ticket' ? k : STOP_TO_COLLECT[k] || null;
const colIcon = c => COLLECT_KINDS[c.kind]?.icon || 'star';
let colView = 'list', colFilter = '';
const colLayer = L.layerGroup().addTo(map);
function renderCollectMarkers(){
  colLayer.clearLayers();
  if (!state) return;
  (state.collect || []).filter(c => c.lat != null).forEach(c => {
    L.marker([c.lat, c.lon], { zIndexOffset: 400, icon: L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], tooltipAnchor: [0, -16],
      html: `<div class="colpin${c.done ? '' : ' open'}">${ti(colIcon(c))}</div>` }) })
      .addTo(colLayer).bindTooltip(`${esc(c.name)} · ${COLLECT_KINDS[c.kind]?.label || ''} · ${c.done ? 'gesammelt' : 'noch offen'}`, { direction: 'top' })
      .on('click', () => openCollect(c));
  });
}
async function renderCollect(){
  const list = (state.collect ||= []), done = list.filter(c => c.done).length;
  $('#colSum').textContent = list.length ? `${done} von ${list.length} gesammelt` : '';
  $('#colProg').style.width = list.length ? (done / list.length * 100) + '%' : '0';
  document.querySelectorAll('.col-views button').forEach(b => b.classList.toggle('on', b.dataset.v === colView));
  const box = $('#colList'), fbox = $('#colFilter');
  // Filter nur für vorhandene Arten
  const kinds = [...new Set(list.map(c => c.kind))].filter(k => COLLECT_KINDS[k]);
  if (colFilter && !kinds.includes(colFilter)) colFilter = '';
  fbox.innerHTML = colView !== 'all' && kinds.length > 1 ? `<button type="button" data-k="" class="${colFilter ? '' : 'on'}">Alle</button>` + kinds.map(k => `<button type="button" data-k="${k}" class="${colFilter === k ? 'on' : ''}">${ti(COLLECT_KINDS[k].icon)} ${COLLECT_KINDS[k].label}</button>`).join('') : '';
  fbox.querySelectorAll('button').forEach(b => b.onclick = () => { colFilter = b.dataset.k; renderCollect(); });
  box.innerHTML = '';
  if (colView === 'all') return renderCollectAll(box);
  if (colView === 'badges') { fbox.innerHTML = ''; box.innerHTML = `<div class="badge-grid">${badgeGrid(badgeState())}</div>`; return; }
  const shown = list.filter(c => !colFilter || c.kind === colFilter).sort((a, b) => (b.done - a.done) || (a.date || '9999').localeCompare(b.date || '9999'));
  if (!list.length) { box.innerHTML = `<div class="pane-empty">${ti('rubber-stamp')} Noch nichts gesammelt. Lege Gullideckel-Karten, Eki-Stempel oder Goshuin an – als Ziel („noch offen“) oder gleich mit Foto, wenn du sie hast.</div>`; return; }
  if (colView === 'book') {
    const grid = document.createElement('div'); grid.className = 'col-book'; box.appendChild(grid);
    for (const c of shown) {
      const el = document.createElement('div');
      el.className = 'col-card' + (c.done ? '' : ' open');
      el.innerHTML = `<div class="pic">${ti(colIcon(c))}</div>${c.done ? '<span class="seal">✓</span>' : ''}<b>${esc(c.name)}</b><small>${c.done ? (c.date ? dm(c.date) : 'gesammelt') : 'noch offen'}</small>`;
      el.onclick = () => openCollect(c);
      grid.appendChild(el);
      if (c.photo) photoUrl(c.photo).then(u => { if (u) el.querySelector('.pic').innerHTML = `<img alt="" src="${u}">`; });
    }
    return;
  }
  for (const c of shown) {
    const el = document.createElement('div');
    el.className = 'col-row' + (c.done ? '' : ' open');
    el.innerHTML = `<div class="thumb">${ti(colIcon(c))}</div>
      <div class="tx"><b>${esc(c.name)}</b><small>${[COLLECT_KINDS[c.kind]?.label, c.no, c.place, c.done && c.date ? dm(c.date) : ''].filter(Boolean).map(esc).join(' · ')}</small></div>
      <button type="button" class="st${c.done ? ' ok' : ''}" title="${c.done ? 'Gesammelt – antippen zum Zurücksetzen' : 'Als gesammelt markieren'}" aria-label="Gesammelt">${ti('check')}</button>`;
    el.querySelector('.st').onclick = e => {
      e.stopPropagation(); c.done = !c.done; if (c.done && !c.date) c.date = isoOf(new Date());
      save(); renderCollect(); renderCollectMarkers(); updateRail();
      if (c.done) { toast(`„${c.name}“ gesammelt!`); setTimeout(checkBadges, 2500); }
    };
    el.onclick = () => openCollect(c);
    if (c.lat != null) el.ondblclick = () => map.flyTo([c.lat, c.lon], 16);
    box.appendChild(el);
    if (c.photo) photoUrl(c.photo).then(u => { if (u) el.querySelector('.thumb').innerHTML = `<img alt="" src="${u}">`; });
  }
}
// Überblick über alle Reisen
async function renderCollectAll(box){
  const all = trips.flatMap(t => (t.collect || []).map(c => ({ c, t }))), got = all.filter(x => x.c.done);
  if (!all.length) { box.innerHTML = `<div class="pane-empty">In keiner Reise gibt es bisher Sammel-Einträge.</div>`; return; }
  const per = Object.entries(COLLECT_KINDS).map(([k, v]) => [v, got.filter(x => x.c.kind === k).length, all.filter(x => x.c.kind === k).length]).filter(([, , n]) => n);
  box.innerHTML = `<button type="button" class="gold-btn" id="wmOpen" style="width:100%;justify-content:center;margin-bottom:6px">${ti('world')} Weltkarte meiner Sammlung</button><div class="col-all-h">Insgesamt</div><div class="col-stats">${per.map(([v, g, n]) => `<span>${ti(v.icon)} ${v.label}: <b>${g}</b> / ${n}</span>`).join('')}</div>`;
  $('#wmOpen').onclick = openWorldMap;
  for (const t of trips.filter(t => (t.collect || []).some(c => c.done))) {
    box.insertAdjacentHTML('beforeend', `<div class="col-all-h">${esc(tripTitle(t))} <small style="text-transform:none;letter-spacing:0;color:var(--faint)">· ${esc(rangeShort(t))}</small></div>`);
    const grid = document.createElement('div'); grid.className = 'col-book'; box.appendChild(grid);
    for (const c of t.collect.filter(c => c.done)) {
      const el = document.createElement('div'); el.className = 'col-card';
      el.innerHTML = `<div class="pic">${ti(colIcon(c))}</div><span class="seal">✓</span><b>${esc(c.name)}</b><small>${c.date ? dm(c.date) : ''}</small>`;
      el.onclick = () => { if (t !== state) openTrip(t.id); showPane('collect'); colView = 'list'; renderCollect(); setTimeout(() => openCollect(c), 100); };
      grid.appendChild(el);
      if (c.photo) photoUrl(c.photo).then(u => { if (u) el.querySelector('.pic').innerHTML = `<img alt="" src="${u}">`; });
    }
  }
}
document.querySelectorAll('.col-views button').forEach(b => b.onclick = () => { colView = b.dataset.v; renderCollect(); });

// Dialog
let colEdit = null, colKind = 'manholecard', colLoc = null, colPhoto = null, colPhotoNew = null;
function renderColKinds(){
  // Reihenfolge: in Japan zuerst die Japan-Sammlungen, sonst die eigenen
  const order = state?.country === 'JP' ? ['japan', 'own', 'stamp', 'keep'] : ['own', 'stamp', 'keep', 'japan'];
  $('#colKinds').innerHTML = order.map(g => `<div class="kind-g">${COLLECT_GROUPS[g]}</div>` + Object.entries(COLLECT_KINDS).filter(([, v]) => v.g === g).map(([k, v]) =>
    `<button type="button" role="radio" aria-checked="${colKind === k}" data-k="${k}" class="${colKind === k ? 'on' : ''}">${ti(v.icon)}<span>${esc(v.label)}</span></button>`).join('')
    + (g === 'own' ? `<button type="button" class="own-add">${ti('plus')}<span>${L2('Eigene Sammlung', 'Own collection')}</span></button>` : '')).join('');
  $('#colKinds').querySelectorAll('button[data-k]').forEach(b => b.onclick = () => { colKind = b.dataset.k; renderColKinds(); });
  $('#colKinds').querySelector('.own-add').onclick = () => openOwnKindForm(id => { colKind = id; renderColKinds(); });
}
function setColLoc(loc, label){
  colLoc = loc;
  $('#colLocInfo').innerHTML = loc ? `${ti('circle-check')} ${esc(label || 'Ort gesetzt')}` : '';
}
async function showColPhoto(){
  const id = colPhotoNew?.id || colPhoto;
  const u = colPhotoNew ? URL.createObjectURL(colPhotoNew.blob) : id ? await photoUrl(id) : null;
  $('#colPh').innerHTML = u ? `<img alt="" src="${u}">` : ti('camera-plus');
  $('#colPhDel').hidden = !u;
}
function openCollect(c, preset = {}){
  colEdit = c || null;
  colKind = c?.kind || preset.kind || (state?.country === 'JP' ? 'manholecard' : ownKinds()[0]?.id || 'stamp');
  $('#colOwn').hidden = true;
  renderColKinds();
  $('#colHead').innerHTML = `${ti('rubber-stamp')} ${c ? 'Sammel-Eintrag' : 'Neu in der Sammlung'}`;
  $('#colName').value = c?.name || preset.name || '';
  $('#colNo').value = c?.no || ''; $('#colNote').value = c?.note || '';
  $('#colDone').checked = c ? !!c.done : !!preset.done;
  $('#colDate').value = c?.date || '';
  $('#colStop').innerHTML = '<option value="">Ort aus dem Reiseplan …</option>' + routed().concat(state.stops.filter(s => !routed().includes(s))).map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
  $('#colStop').value = c?.stopId || preset.stopId || '';
  $('#colQ').value = ''; $('#colRes').innerHTML = '';
  setColLoc(c?.lat != null ? { lat: c.lat, lon: c.lon, place: c.place || '' } : preset.lat != null ? { lat: preset.lat, lon: preset.lon, place: preset.place || '' } : null, c?.place || preset.place || (c?.lat != null ? 'Ort gespeichert' : ''));
  colPhoto = c?.photo || null; colPhotoNew = null; showColPhoto();
  $('#colErr').textContent = '';
  $('#colDel').hidden = !c;
  $('#colDlg').hidden = false;
  if (!c) setTimeout(() => $('#colName').focus(), 60);
}
const closeCollect = () => { $('#colDlg').hidden = true; colEdit = null; colPhotoNew = null; };
$('#colAdd').onclick = () => openCollect(null);
$('#colClose').onclick = closeCollect;
$('#colDlg').onclick = e => { if (e.target.id === 'colDlg') closeCollect(); };
$('#colDone').onchange = e => { if (e.target.checked && !$('#colDate').value) $('#colDate').value = isoOf(new Date()); };
$('#colStop').onchange = e => {
  const s = state.stops.find(x => x.id === e.target.value); if (!s) return;
  setColLoc({ lat: s.lat, lon: s.lon, place: s.name, stopId: s.id }, `Beim Stopp „${s.name}“`);
  if (!$('#colName').value.trim()) $('#colName').value = s.name;
};
$('#colGps').onclick = () => {
  if (!navigator.geolocation) { toast('Dein Gerät kann den Standort nicht bestimmen.', true); return; }
  $('#colLocInfo').textContent = 'Standort wird bestimmt …';
  navigator.geolocation.getCurrentPosition(async p => {
    const lat = Math.round(p.coords.latitude * 1e6) / 1e6, lon = Math.round(p.coords.longitude * 1e6) / 1e6;
    let place = '';
    try { const d = await (await fetch(`${NOM}/reverse?format=jsonv2&zoom=17&accept-language=${LANG}&lat=${lat}&lon=${lon}`)).json(); place = d.name || d.display_name?.split(',').slice(0, 2).join(',') || ''; } catch {}
    setColLoc({ lat, lon, place }, place ? `Hier: ${place}` : 'Dein aktueller Standort');
  }, () => { $('#colLocInfo').textContent = 'Standort nicht verfügbar – bitte erlauben oder Ort suchen.'; }, { enableHighAccuracy: true, timeout: 12000 });
};
$('#colSearch').onsubmit = async e => {
  e.preventDefault();
  const q = $('#colQ').value.trim(); if (!q) return;
  const ul = $('#colRes'); ul.innerHTML = '<li>Suche …</li>';
  try {
    const d = await (await fetch(`${NOM}/search?format=jsonv2&limit=5&accept-language=${LANG}&countrycodes=${state.country.toLowerCase()}&q=${encodeURIComponent(q)}`)).json();
    if (!d.length) { ul.innerHTML = '<li>Nichts gefunden.</li>'; return; }
    ul.innerHTML = '';
    d.forEach(p => {
      const name = p.name || p.display_name.split(',')[0], li = document.createElement('li');
      li.innerHTML = `<span><b style="font-weight:500">${esc(name)}</b><small>${esc(p.display_name)}</small></span><button type="button">${ti('check', 'Nehmen')}</button>`;
      li.querySelector('button').onclick = () => { setColLoc({ lat: +p.lat, lon: +p.lon, place: name }, name); ul.innerHTML = ''; if (!$('#colName').value.trim()) $('#colName').value = name; };
      ul.appendChild(li);
    });
  } catch { ul.innerHTML = '<li>Suche fehlgeschlagen – Internetverbindung?</li>'; }
};
// Foto: verkleinern, Aufnahmedatum und GPS aus dem Foto übernehmen (wenn noch nichts gesetzt ist)
$('#colFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const ex = await exifInfo(f), blob = await shrinkImage(f);
    colPhotoNew = { id: uid(), blob };
    if (ex.date && !$('#colDate').value) $('#colDate').value = ex.date;
    if (!$('#colDone').checked) { $('#colDone').checked = true; if (!$('#colDate').value) $('#colDate').value = isoOf(new Date()); }
    if (ex.lat != null && !colLoc) setColLoc({ lat: ex.lat, lon: ex.lon, place: '' }, 'Ort aus dem Foto übernommen');
    showColPhoto();
  } catch { toast('Das Foto ließ sich nicht öffnen (z. B. HEIC – in der Kamera „Kompatibel/JPEG“ wählen).', true); }
};
$('#colPhDel').onclick = () => { colPhoto = null; colPhotoNew = null; showColPhoto(); };
$('#colSave').onclick = async () => {
  const name = $('#colName').value.trim();
  if (!name) { $('#colErr').textContent = 'Bitte einen Namen eintragen.'; $('#colName').focus(); return; }
  const c = colEdit || { id: uid() };
  if (colPhotoNew) { await idb.set('ph-' + colPhotoNew.id, colPhotoNew.blob); colPhoto = colPhotoNew.id; }
  Object.assign(c, { kind: colKind, name, no: $('#colNo').value.trim(), note: $('#colNote').value.trim(), done: $('#colDone').checked, date: $('#colDate').value || '' });
  if (colLoc) Object.assign(c, { lat: colLoc.lat, lon: colLoc.lon, place: colLoc.place || '' }); else { delete c.lat; delete c.lon; delete c.place; }
  if (colLoc?.stopId || $('#colStop').value) c.stopId = colLoc?.stopId || $('#colStop').value; else delete c.stopId;
  if (colPhoto) c.photo = colPhoto; else delete c.photo;
  if (!colEdit) state.collect.push(c);
  closeCollect(); save(); renderCollect(); renderCollectMarkers(); updateRail(); cleanupPhotos();
  setTimeout(checkBadges, 2500);
  toast(c.done ? `„${c.name}“ ist in deiner Sammlung.` : `„${c.name}“ steht als Ziel in der Sammlung.`);
};
$('#colDel').onclick = () => {
  if (!colEdit || !confirm(`„${colEdit.name}“ aus der Sammlung löschen?`)) return;
  state.collect = state.collect.filter(x => x !== colEdit);
  closeCollect(); save(); renderCollect(); renderCollectMarkers(); updateRail(); cleanupPhotos();
};
// Vorschläge aus dem Reiseplan: Gullideckel, Schreine/Tempel (Goshuin), Bahnhöfe (Eki-Stempel), Touristen-Info (Karten)
$('#colFromPlan').onclick = () => {

  let n = 0;
  for (const s of state.stops) {
    for (const k of new Set(stopIcons(s).map(collectKindOf).filter(Boolean))) {
      if (state.collect.some(c => c.stopId === s.id && c.kind === k)) continue;
      state.collect.push({ id: uid(), kind: k, name: s.name, lat: s.lat, lon: s.lon, place: s.name, stopId: s.id, done: false, date: '', no: '', note: '' });
      n++;
    }
  }
  if (!n) { toast('Keine passenden Stopps gefunden. Tipp: Stopps mit Symbolen aus der Gruppe „Sammeln“ (z. B. Gullideckel, Goshuin, Eki-Stempel) sowie Schrein, Tempel, Bahnhof, Burg oder Touristen-Info werden übernommen.'); return; }
  save(); renderCollect(); renderCollectMarkers(); updateRail();
  toast(`${n} ${n === 1 ? 'Eintrag' : 'Einträge'} als Ziel übernommen.`);
};

// Bei jedem Neuzeichnen auch Flug, Merkliste und Kachel-Zahlen auffrischen
{
  const _render = render;
  render = function(...a){ const r = _render.apply(this, a); try { renderFlights(); renderIdeas(); renderNotes(); renderCollect(); renderJapan(); renderCollectMarkers(); updateRail(); setTimeout(updateSchedule, 0); renderToday(); if (nearOn) renderNear(); renderDeadlines(); if (curPane === 'info' || cols3On) renderInfo(); updateEventChips(); renderEventMarkers(); renderTime(); renderBudgetDaily();
      if (state.start && state.end) { const tr = state; Promise.all([...new Set([state.start.slice(0, 4), state.end.slice(0, 4)])].map(y => loadHolidays(state.country, y))).then(() => { if (state === tr) updateHolChips(); }); } setTimeout(translateStops, 300); } catch (e) { console.warn(e); } return r; };
}

// ---------- Heute-Ansicht (während der Reise) ----------
const todayIso = () => window.__today || isoOf(new Date());
const nowMin = () => window.__nowMin ?? (new Date().getHours() * 60 + new Date().getMinutes());
const tripDayToday = t => { const d = todayIso(); return t?.start && t?.end && d >= t.start && d <= t.end ? nightsBetween(t.start, d) + 1 : 0; };
function hoursNow(s, w, m){
  const r = s.hours?.days?.[w]; if (!s.hours?.days) return null;
  if (!r?.length) return { open: false, txt: 'heute geschlossen' };
  const rs = r.map(([a, b]) => [toMin(a), toMin(b) === 0 ? 1440 : toMin(b)]);
  const cur = rs.find(([a, b]) => m >= a && m < b);
  if (cur) return { open: true, txt: `geöffnet bis ${fmtClock(cur[1])}` };
  const nx = rs.find(([a]) => a > m);
  return { open: false, txt: nx ? `öffnet ${fmtClock(nx[0])}` : 'heute schon geschlossen' };
}
const navUrl = (s, mode) => `https://www.google.com/maps/dir/?api=1&destination=${s.lat.toFixed(6)},${s.lon.toFixed(6)}&travelmode=${{ walk: 'walking', car: 'driving', bus: 'transit', train: 'transit' }[mode] || 'transit'}`;
function renderToday(){
  const box = $('#todayBox');
  const i = tripDayToday(state);
  if (!i) { box.hidden = true; return; }
  const n = days().length, date = todayIso(), w = (new Date(date + 'T12:00').getDay() + 6) % 7, m = nowMin();
  const stops = routed().filter(s => effDay(s, n) === i), sc = daySchedule(i);
  const next = stops.find(s => !s.visited && (sc[s.id]?.dep ?? 0) > m) || stops.find(s => !s.visited);
  const done = stops.filter(s => s.visited).length;
  const p = dayPlace(i, n), wxe = p && wxCache[wxKey(p, date)], wx = wxe && wxText(wxe);
  const stay = i < n ? staysOn(date)[0] : null;
  const hn = next && hoursNow(next, w, m);
  box.hidden = false;
  box.innerHTML = `<div class="td-h"><span class="td-k">${ti('sun')} Heute · Tag ${i}</span><span>${new Date(date + 'T12:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' })}</span>${wx ? `<span class="td-wx">${wx.icon} ${wx.main}</span>` : ''}</div>
    ${next ? `<div class="td-next" data-id="${next.id}">
      <div class="td-lbl">${done ? `${done} von ${stops.length} geschafft · ` : ''}Als Nächstes</div>
      <div class="td-name">${stopIcon(next) ? ti(stopIcon(next)) : ''}<b>${esc(next.name)}</b></div>
      <div class="td-meta">${sc[next.id] ? `${ti('calendar-time')} ${fmtClock(sc[next.id].arr)}–${fmtClock(sc[next.id].dep)}` : ''}${hn ? ` <span class="${hn.open ? 'ok' : 'no'}">· ${hn.txt}</span>` : ''}${sc[next.id]?.warn ? ` <span class="no">· ${esc(sc[next.id].warn)}</span>` : ''}</div>
      <div class="td-acts">
        <a class="btn gold-btn" target="_blank" rel="noopener" href="${navUrl(next, legMode(next))}">${ti('navigation', 'Hinführen')}</a>
        <button type="button" class="td-done">${ti('check', 'War da')}</button>
        <button type="button" class="td-show">${ti('focus-2', 'Karte')}</button>
      </div></div>`
    : `<div class="td-next"><div class="td-lbl">${stops.length ? `Alle ${stops.length} Stopps geschafft 🎉` : 'Für heute ist nichts geplant.'}</div></div>`}
    ${(() => { const pl = p || next; if (!pl || pl.lat == null) return ''; const st = sunTimes(pl.lat, pl.lon, date), tz = tzFor(), f = d => d ? d.toLocaleTimeString(LOC, { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit' }) : '–';
      const b = state.budget || {}, sp = (b.items || []).filter(x => x.date === date).reduce((a, x) => a + (x.eur || 0), 0);
      return `<div class="td-stay">${ti('sunrise')} ${f(st.rise)} · ${ti('sunset-2')} ${f(st.set)}${b.daily ? ` &nbsp;·&nbsp; ${ti('wallet')} heute ${fmtEur(sp)} von ${fmtEur(b.daily)}` : ''}</div>`; })()}
    ${stay ? `<div class="td-stay">${ti(stayIcon(stay))} Heute Nacht: <b>${esc(stay.name)}</b>${stay.lat != null ? ` <a target="_blank" rel="noopener" href="${navUrl(stay, 'walk')}" title="Navigation zur Unterkunft">${ti('navigation')}</a>` : ''} <button type="button" class="td-taxi" title="Taxi-Karte: Adresse in Landesschrift">${ti('car')}</button>${stay.info ? ` <button type="button" class="td-yi" title="WLAN, Türcode, Check-in">${ti('key')}</button>` : ''}${stay.from === date && stay.info?.cin ? `<span class="td-ci">${L2('Check-in ab', 'Check-in from')} ${stay.info.cin}</span>` : ''}</div>` : (i < n ? `<div class="td-stay no">${ti('alert-triangle')} Für heute Nacht ist noch keine Unterkunft eingetragen.</div>` : '')}
    ${(state.stays || []).filter(y => y.to === date).map(y => `<div class="td-stay td-out">${ti('door-exit')} ${L2('Check-out heute', 'Check-out today')}: <b>${esc(y.name)}</b>${y.info?.cout ? ` ${L2('bis', 'by')} <b>${y.info.cout}</b>` : ''}</div>`).join('')}
    ${stops.some(s => s.visited) ? `<button type="button" class="td-reset">Häkchen „war da“ zurücksetzen</button>` : ''}`;
  if (next) {
    box.querySelector('.td-taxi')?.addEventListener('click', () => openTaxi(stay));
    box.querySelector('.td-done').onclick = () => { next.visited = true; save(); render(); toast(`„${next.name}“ abgehakt.`, false, { label: 'Rückgängig', fn: () => { delete next.visited; save(); render(); } }); };
    box.querySelector('.td-show').onclick = () => { highlightStop(next.id, true, true); map.flyTo([next.lat, next.lon], 16); };
  }
  box.querySelector('.td-reset')?.addEventListener('click', () => { stops.forEach(s => delete s.visited); save(); render(); });
  box.querySelector('.td-yi')?.addEventListener('click', () => openStayInfo(stay));
  if (!next) box.querySelector('.td-taxi')?.addEventListener('click', () => openTaxi(stay));
}
// Startbildschirm: Hinweis, wenn gerade eine Reise läuft
function renderHomeToday(){
  const t = trips.find(x => tripDayToday(x)), el = $('#homeToday');
  if (!t) { el.innerHTML = ''; return; }
  el.innerHTML = `<button type="button" class="home-today">${ti('plane-departure')}<span>Du bist gerade unterwegs: <b>${esc(tripTitle(t))}</b> · Tag ${tripDayToday(t)}</span>${ti('arrow-right')}</button>`;
  el.querySelector('button').onclick = () => openTrip(t.id);
}
setInterval(() => { if (state && !$('#home').hidden === false && tripDayToday(state)) renderToday(); }, 60000);

// ---------- In meiner Nähe ----------
let nearOn = false, nearWatch = null, nearPos = null, nearMarker = null, nearCircle = null;
const nearSeen = new Set();
const NearCtl = L.Control.extend({ options: { position: 'topleft' }, onAdd(){
  const b = L.DomUtil.create('button', 'near-btn leaflet-bar');
  b.type = 'button'; b.title = 'In meiner Nähe – Standort anzeigen'; b.setAttribute('aria-label', 'In meiner Nähe'); b.innerHTML = ti('current-location');
  L.DomEvent.disableClickPropagation(b);
  b.onclick = () => nearOn ? stopNear() : startNear();
  return b;
} });
const nearCtl = new NearCtl().addTo(map);
function startNear(){
  if (!navigator.geolocation) { toast('Dein Gerät kann den Standort nicht bestimmen.', true); return; }
  nearOn = true; nearCtl.getContainer().classList.add('on');
  $('#nearBox').hidden = false; $('#nearList').innerHTML = '<div class="near-empty">Standort wird bestimmt …</div>';
  let first = true;
  nearWatch = navigator.geolocation.watchPosition(p => {
    nearPos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy };
    const ll = [nearPos.lat, nearPos.lon];
    if (!nearMarker) {
      nearCircle = L.circle(ll, { radius: nearPos.acc, color: '#3b82f6', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
      nearMarker = L.marker(ll, { interactive: false, zIndexOffset: 3000, icon: L.divIcon({ className: '', iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="me-dot"></div>' }) }).addTo(map);
    } else { nearMarker.setLatLng(ll); nearCircle.setLatLng(ll).setRadius(nearPos.acc); }
    if (first) { first = false; map.flyTo(ll, Math.max(map.getZoom(), 15)); }
    renderNear();
  }, () => { toast('Standort nicht verfügbar – bitte in den Browser-Einstellungen erlauben.', true); stopNear(); }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
}
function stopNear(){
  nearOn = false; nearCtl.getContainer().classList.remove('on');
  if (nearWatch != null) navigator.geolocation.clearWatch(nearWatch);
  nearWatch = null; nearPos = null;
  nearMarker?.remove(); nearCircle?.remove(); nearMarker = nearCircle = null;
  $('#nearBox').hidden = true;
}
$('#nearClose').onclick = stopNear;
function renderNear(){
  if (!nearPos || !state) return;
  $('#nearAcc').textContent = `± ${Math.round(nearPos.acc)} m`;
  const items = [
    ...state.stops.map(s => ({ kind: 'stop', o: s, icon: stopIcon(s) || 'map-pin', sub: s.visited ? 'Stopp · war da' : 'Stopp' })),
    ...(state.ideas || []).filter(x => x.lat != null && !x.done).map(x => ({ kind: 'idea', o: x, icon: STOP_ICONS[x.icon]?.icon || 'bookmark', sub: 'Merkliste' })),
    ...(state.collect || []).filter(x => x.lat != null).map(x => ({ kind: 'col', o: x, icon: colIcon(x), sub: `${COLLECT_KINDS[x.kind]?.label || 'Sammlung'}${x.done ? ' · gesammelt' : ' · noch offen'}` })),
    ...(state.stays || []).filter(x => x.lat != null).map(x => ({ kind: 'stay', o: x, icon: stayIcon(x), sub: 'Unterkunft' }))
  ].map(it => ({ ...it, d: airDist(nearPos, it.o) })).filter(it => it.d <= 2000).sort((a, b) => a.d - b.d).slice(0, 12);
  const box = $('#nearList');
  box.innerHTML = items.length ? '' : '<div class="near-empty">Nichts aus deiner Reise im Umkreis von 2 km.</div>';
  items.forEach(it => {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'near-it' + (it.kind === 'col' && !it.o.done || it.kind === 'idea' ? ' hot' : '');
    el.innerHTML = `${ti(it.icon)}<span><b>${esc(it.o.name)}</b><small>${esc(it.sub)}</small></span><em>${it.d < 1000 ? Math.round(it.d / 10) * 10 + ' m' : (it.d / 1000).toFixed(1).replace('.', ',') + ' km'}<br><small>${Math.max(1, Math.round(it.d * 1.25 / 75))} Min ${ti('walk')}</small></em>`;
    el.onclick = () => { map.flyTo([it.o.lat, it.o.lon], 17); if (it.kind === 'stop') highlightStop(it.o.id, true); if (it.kind === 'col') openCollect(it.o); };
    box.appendChild(el);
    // Hinweis, wenn ein offenes Sammel-Ziel oder ein Merklisten-Ort nahe ist (einmal pro Ort)
    if ((it.kind === 'col' && !it.o.done || it.kind === 'idea') && it.d <= 250 && !nearSeen.has(it.o.id)) {
      nearSeen.add(it.o.id);
      toast(`📍 In der Nähe: ${it.o.name} (${Math.round(it.d)} m) – ${it.sub}`, false, { label: 'Zeigen', fn: () => el.click() });
      try { navigator.vibrate?.(120); } catch {}
    }
  });
}

// ---------- Fristen & Erinnerungen ----------
// Automatisch aus der Reise (Online-Check-in, Einreise-Genehmigung, Stornofristen, fehlende Unterkünfte, Packen …) + eigene Fristen.
const daysUntil = d => Math.round((new Date(d + 'T12:00') - new Date(todayIso() + 'T12:00')) / 864e5);
function deadlines(t = state){
  const L = [], st = t.start, add = (key, title, date, icon, sub) => { if (date) L.push({ key, title, date, icon, sub, auto: true }); };
  if (st) {
    if (ENTRY[t.country]) add('entry', `${ENTRY[t.country]} beantragen`, addDaysIso(st, -30), 'id', 'spätestens 72 h vorher – lieber früh');
    if (!ID_CARD.includes(t.country)) add('pass', 'Reisepass prüfen (mind. 6 Monate gültig)', addDaysIso(st, -60), 'id', 'ggf. neuen Pass beantragen – dauert Wochen');
    if (t.country === 'JP') add('vjw', 'Visit Japan Web ausfüllen (Einreise/Zoll-QR-Code)', addDaysIso(st, -7), 'qrcode', 'spart Zeit bei der Ankunft');
    add('ins', 'Auslandskrankenversicherung prüfen', addDaysIso(st, -14), 'first-aid-kit', '');
    if ((t.packing || []).some(p => !p.done)) add('pack', `Packen (${(t.packing || []).filter(p => !p.done).length} Dinge offen)`, addDaysIso(st, -2), 'luggage', '');
    const missing = t.start && t.end ? nightsBetween(t.start, t.end) - new Set((t.stays || []).flatMap(y => { const a = []; for (let d = y.from; d < y.to; d = addDaysIso(d, 1)) a.push(d); return a; }).filter(d => d >= t.start && d < t.end)).size : 0;
    if (missing > 0) add('stays', `Unterkunft buchen (${missing} ${missing === 1 ? 'Nacht' : 'Nächte'} fehlen)`, addDaysIso(st, -45), 'bed', '');
  }
  (t.flights || []).filter(f => f.date).forEach(f => add('ci-' + f.id, `Online-Check-in: ${flightTitle(f)}`, addDaysIso(f.date, -1), 'plane-departure', 'öffnet meist 24–48 h vor Abflug'));
  (t.stays || []).filter(y => y.cancelUntil).forEach(y => add('cx-' + y.id, `Kostenlos stornieren bis: ${y.name}`, y.cancelUntil, 'calendar-x', 'danach fallen Gebühren an'));
  (t.deadlines || []).forEach(d => L.push({ key: d.id, title: d.title, date: d.date, icon: 'bell', sub: 'eigene Frist', own: d }));
  const done = t.dlDone || {};
  return L.map(x => ({ ...x, done: x.own ? !!x.own.done : !!done[x.key] })).sort((a, b) => (a.done - b.done) || a.date.localeCompare(b.date));
}
function renderDeadlines(){
  const list = deadlines(), box = $('#dlList');
  const open = list.filter(x => !x.done), urgent = open.filter(x => daysUntil(x.date) <= 7);
  $('#dlSum').textContent = list.length ? `${open.length} offen` : '';
  $('#rtInfo').textContent = urgent.length || ''; $('#rtInfo').classList.toggle('warn', urgent.some(x => daysUntil(x.date) < 0));
  box.innerHTML = list.length ? '' : `<div class="pane-empty">Trag den Reisezeitraum ein – dann erscheinen hier Fristen wie Online-Check-in, Einreise-Genehmigungen und Stornofristen.</div>`;
  list.forEach(x => {
    const n = daysUntil(x.date), el = document.createElement('div');
    el.className = 'dl-it' + (x.done ? ' done' : n < 0 ? ' over' : n <= 7 ? ' soon' : '');
    el.innerHTML = `<input type="checkbox" ${x.done ? 'checked' : ''} aria-label="Erledigt">${ti(x.icon)}<div class="tx"><b>${esc(x.title)}</b><small>${wd(x.date)} ${dm(x.date)}${x.sub ? ' · ' + esc(x.sub) : ''}</small></div>
      <em>${x.done ? 'erledigt' : n < 0 ? `${-n} ${-n === 1 ? 'Tag' : 'Tage'} überfällig` : n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`}</em>${x.own ? `<button type="button" class="x" aria-label="Löschen">${ti('x')}</button>` : ''}`;
    el.querySelector('input').onchange = e => { if (x.own) x.own.done = e.target.checked; else { (state.dlDone ||= {})[x.key] = e.target.checked; if (!e.target.checked) delete state.dlDone[x.key]; } save(); renderDeadlines(); };
    el.querySelector('.x')?.addEventListener('click', () => { state.deadlines = state.deadlines.filter(d => d !== x.own); save(); renderDeadlines(); });
    box.appendChild(el);
  });
}
$('#dlAdd').onclick = () => {
  const title = $('#dlTitle').value.trim(), date = $('#dlDate').value;
  if (!title || !date) { toast('Bitte Text und Datum eintragen.', true); return; }
  (state.deadlines ||= []).push({ id: uid(), title: title.slice(0, 80), date, done: false });
  $('#dlTitle').value = ''; $('#dlDate').value = ''; save(); renderDeadlines();
};
const dlEvents = () => deadlines().filter(x => !x.done).map(x => ({ key: 'dl-' + x.key, title: `⏰ ${x.title}`, start: x.date, end: addDaysIso(x.date, 1), desc: `${tripTitle(state)}${x.sub ? '\n' + x.sub : ''}`, location: '' }));
$('#dlIcs').onclick = async () => {
  const ev = dlEvents(); if (!ev.length) { toast('Keine offenen Fristen.'); return; }
  const res = await saveText(buildIcs(ev), fileName(tripTitle(state)) + '-Fristen.ics', 'text/calendar', 'Kalender-Datei', '.ics');
  if (res) toast(`${ev.length} Fristen ${res}`);
};
$('#dlGcal').onclick = async () => {
  if (!sync.url) { toast('Dafür zuerst Google Drive verbinden (Startbildschirm → Menü).', true); return; }
  const ev = dlEvents();
  try { const r = await callScript({ action: 'calendar', tripId: state.id + '-fristen', events: ev }); toast(`${r.count} Fristen im Kalender „${r.calendar}“.`); }
  catch (e) { toast('Kalender: ' + e.message, true); }
};

// ---------- Notfall ----------
const EMERGENCY = { JP: [['110', 'Polizei', 'shield'], ['119', 'Rettung & Feuer', 'ambulance']], US: [['911', 'Notruf', 'urgent']], CA: [['911', 'Notruf', 'urgent']], MX: [['911', 'Notruf', 'urgent']],
  GB: [['999', 'Notruf', 'urgent'], ['112', 'EU-Notruf', 'urgent']], AU: [['000', 'Notruf', 'urgent']], NZ: [['111', 'Notruf', 'urgent']], CH: [['112', 'Notruf', 'urgent'], ['117', 'Polizei', 'shield'], ['144', 'Rettung', 'ambulance']],
  TH: [['191', 'Polizei', 'shield'], ['1669', 'Rettung', 'ambulance'], ['1155', 'Touristenpolizei', 'shield']], CN: [['110', 'Polizei', 'shield'], ['120', 'Rettung', 'ambulance'], ['119', 'Feuer', 'flame']],
  KR: [['112', 'Polizei', 'shield'], ['119', 'Rettung & Feuer', 'ambulance']], TW: [['110', 'Polizei', 'shield'], ['119', 'Rettung & Feuer', 'ambulance']], IN: [['112', 'Notruf', 'urgent']],
  EG: [['122', 'Polizei', 'shield'], ['123', 'Rettung', 'ambulance']], BR: [['190', 'Polizei', 'shield'], ['192', 'Rettung', 'ambulance']], ZA: [['10111', 'Polizei', 'shield'], ['10177', 'Rettung', 'ambulance']],
  VN: [['113', 'Polizei', 'shield'], ['115', 'Rettung', 'ambulance']], PH: [['911', 'Notruf', 'urgent']], SG: [['999', 'Polizei', 'shield'], ['995', 'Rettung', 'ambulance']], MY: [['999', 'Notruf', 'urgent']],
  AE: [['999', 'Polizei', 'shield'], ['998', 'Rettung', 'ambulance']], IL: [['100', 'Polizei', 'shield'], ['101', 'Rettung', 'ambulance']], MA: [['19', 'Polizei', 'shield'], ['15', 'Rettung', 'ambulance']],
  ID: [['112', 'Notruf', 'urgent'], ['118', 'Rettung', 'ambulance']], TR: [['112', 'Notruf', 'urgent']] };
const SOS_KEY = 'reiseplaner.emergency';
const sosData = () => readJson(SOS_KEY, {});
const SOS_FIELDS = { sosBlood: 'blood', sosAllergy: 'allergy', sosMeds: 'meds', sosContact: 'contact', sosContactTel: 'contactTel', sosIns: 'ins', sosInsTel: 'insTel', sosPolicy: 'policy' };
const sosNums = cc => EMERGENCY[cc] || [['112', 'Notruf (Europa)', 'urgent']];
function renderSos(){
  const d = sosData(), dnc = dn.of(state.country);
  $('#sosCountry').textContent = dnc;
  $('#sosNums').innerHTML = sosNums(state.country).map(([n, l, ic]) => `<a class="sos-n" href="tel:${n}">${ti(ic)}<b>${n}</b><small>${l}</small></a>`).join('')
    + (d.insTel ? `<a class="sos-n" href="tel:${esc(d.insTel.replace(/\s/g, ''))}">${ti('first-aid-kit')}<b style="font-size:15px">${esc(d.insTel)}</b><small>Versicherung</small></a>` : '')
    + (state.embassy?.tel ? `<a class="sos-n" href="tel:${esc(state.embassy.tel.replace(/\s/g, ''))}">${ti('building-bank')}<b style="font-size:15px">${esc(state.embassy.tel)}</b><small>${esc(state.embassy.name || 'Botschaft')}</small></a>` : '');
  for (const [id, k] of Object.entries(SOS_FIELDS)) if (document.activeElement !== $('#' + id)) $('#' + id).value = d[k] || '';
  if (document.activeElement !== $('#sosEmb')) $('#sosEmb').value = state.embassy?.name || '';
  if (document.activeElement !== $('#sosEmbTel')) $('#sosEmbTel').value = state.embassy?.tel || '';
  $('#sosAA').href = `https://www.auswaertiges-amt.de/de/service/laenderinformationen?search=${encodeURIComponent(new Intl.DisplayNames([LANG], { type: 'region' }).of(state.country))}`;
}
Object.entries(SOS_FIELDS).forEach(([id, k]) => $('#' + id).addEventListener('change', e => { const d = sosData(); d[k] = e.target.value.trim(); localStorage.setItem(SOS_KEY, JSON.stringify(d)); renderSos(); }));
['sosEmb', 'sosEmbTel'].forEach(id => $('#' + id).addEventListener('change', () => { state.embassy = { name: $('#sosEmb').value.trim().slice(0, 80), tel: $('#sosEmbTel').value.trim().slice(0, 30) }; save(); renderSos(); }));
function openBig(html, cls = ''){ $('#bigBox').className = 'big-box ' + cls; $('#bigBox').innerHTML = `<button type="button" class="bx" aria-label="Schließen">${ti('x')}</button>` + html; $('#bigBox .bx').onclick = () => { $('#bigDlg').hidden = true; }; $('#bigDlg').hidden = false; }
$('#bigDlg').onclick = e => { if (e.target.id === 'bigDlg') $('#bigDlg').hidden = true; };
$('#sosShow').onclick = async () => {
  const d = sosData(), lang = (LANG_OF[state.country] || 'en').split('-')[0];
  let allergyLine = '';
  if (d.allergy) {
    const tr = lang !== 'de' ? await translateText(`Ich bin allergisch gegen: ${d.allergy}`, 'de', LANG_OF[state.country] || 'en') : '';
    allergyLine = `<div class="lp">⚠️ ${esc(tr || '')}${tr ? '<br>' : ''}<small style="color:#777">Ich bin allergisch gegen: ${esc(d.allergy)}</small></div>`;
  }
  const row = (k, v) => v ? `<span>${k}</span><b>${esc(v)}</b>` : '';
  openBig(`<h2>🆘 Notfall · ${esc(dn.of(state.country))}</h2>
    <div class="nums">${sosNums(state.country).map(([n, l]) => `<a href="tel:${n}"><b>${n}</b>${l}</a>`).join('')}</div>
    ${allergyLine}
    <div class="row2">${row('Blutgruppe', d.blood)}${row('Medikamente', d.meds)}${row('Notfallkontakt', [d.contact, d.contactTel].filter(Boolean).join(' · '))}${row('Versicherung', [d.ins, d.policy].filter(Boolean).join(' · '))}${row('Versicherungs-Notruf', d.insTel)}${row('Botschaft', [state.embassy?.name, state.embassy?.tel].filter(Boolean).join(' · '))}${row('Unterkunft heute', (() => { const y = staysOn(todayIso())[0]; return y ? [y.name, y.addr].filter(Boolean).join(', ') : ''; })())}</div>
    ${!Object.values(d).some(Boolean) ? '<p style="color:#777;margin-top:12px">Tipp: Trag unter „Meine Notfall-Angaben“ Blutgruppe, Allergien und Notfallkontakt ein.</p>' : ''}`, 'sos');
};

// ---------- Sprachführer ----------
// Eingebaut: ja (mit Umschrift), it, fr, es, en, pt. Andere Sprachen: maschinell übersetzt (MyMemory, gespeichert).
const PHRASES = [
  ['basic', 'Hallo / Guten Tag', { ja: ['こんにちは', 'Konnichiwa'], it: 'Buongiorno', fr: 'Bonjour', es: 'Hola, buenos días', en: 'Hello', pt: 'Olá, bom dia' }],
  ['basic', 'Danke', { ja: ['ありがとうございます', 'Arigatō gozaimasu'], it: 'Grazie', fr: 'Merci', es: 'Gracias', en: 'Thank you', pt: 'Obrigado / Obrigada' }],
  ['basic', 'Bitte (wenn man um etwas bittet)', { ja: ['お願いします', 'Onegai shimasu'], it: 'Per favore', fr: "S'il vous plaît", es: 'Por favor', en: 'Please', pt: 'Por favor' }],
  ['basic', 'Entschuldigung', { ja: ['すみません', 'Sumimasen'], it: 'Mi scusi', fr: 'Excusez-moi', es: 'Disculpe', en: 'Excuse me', pt: 'Desculpe' }],
  ['basic', 'Ja / Nein', { ja: ['はい / いいえ', 'Hai / Iie'], it: 'Sì / No', fr: 'Oui / Non', es: 'Sí / No', en: 'Yes / No', pt: 'Sim / Não' }],
  ['basic', 'Sprechen Sie Englisch?', { ja: ['英語を話せますか？', 'Eigo o hanasemasu ka?'], it: 'Parla inglese?', fr: 'Parlez-vous anglais ?', es: '¿Habla inglés?', en: 'Do you speak German?', pt: 'Fala inglês?' }],
  ['basic', 'Ich verstehe nicht', { ja: ['わかりません', 'Wakarimasen'], it: 'Non capisco', fr: 'Je ne comprends pas', es: 'No entiendo', en: "I don't understand", pt: 'Não entendo' }],
  ['way', 'Wo ist …?', { ja: ['…はどこですか？', '… wa doko desu ka?'], it: "Dov'è …?", fr: 'Où est … ?', es: '¿Dónde está …?', en: 'Where is …?', pt: 'Onde fica …?' }],
  ['way', 'Wo ist die Toilette?', { ja: ['トイレはどこですか？', 'Toire wa doko desu ka?'], it: "Dov'è il bagno?", fr: 'Où sont les toilettes ?', es: '¿Dónde está el baño?', en: 'Where is the toilet?', pt: 'Onde é a casa de banho?' }],
  ['way', 'Eine Fahrkarte nach …, bitte', { ja: ['…までの切符をお願いします', '… made no kippu o onegai shimasu'], it: 'Un biglietto per …, per favore', fr: 'Un billet pour …, s\'il vous plaît', es: 'Un billete a …, por favor', en: 'A ticket to …, please', pt: 'Um bilhete para …, por favor' }],
  ['way', 'Fährt dieser Zug nach …?', { ja: ['この電車は…に行きますか？', 'Kono densha wa … ni ikimasu ka?'], it: 'Questo treno va a …?', fr: 'Ce train va-t-il à … ?', es: '¿Este tren va a …?', en: 'Does this train go to …?', pt: 'Este comboio vai para …?' }],
  ['way', 'Ich habe mich verlaufen', { ja: ['道に迷いました', 'Michi ni mayoimashita'], it: 'Mi sono perso', fr: 'Je suis perdu', es: 'Me he perdido', en: "I'm lost", pt: 'Estou perdido' }],
  ['food', 'Die Speisekarte, bitte', { ja: ['メニューをお願いします', 'Menyū o onegai shimasu'], it: 'Il menù, per favore', fr: 'La carte, s\'il vous plaît', es: 'La carta, por favor', en: 'The menu, please', pt: 'A ementa, por favor' }],
  ['food', 'Die Rechnung, bitte', { ja: ['お会計をお願いします', 'O-kaikei o onegai shimasu'], it: 'Il conto, per favore', fr: "L'addition, s'il vous plaît", es: 'La cuenta, por favor', en: 'The bill, please', pt: 'A conta, por favor' }],
  ['food', 'Wasser, bitte', { ja: ['お水をお願いします', 'O-mizu o onegai shimasu'], it: "Dell'acqua, per favore", fr: "De l'eau, s'il vous plaît", es: 'Agua, por favor', en: 'Water, please', pt: 'Água, por favor' }],
  ['food', 'Ich esse kein Fleisch', { ja: ['肉は食べられません', 'Niku wa taberaremasen'], it: 'Non mangio carne', fr: 'Je ne mange pas de viande', es: 'No como carne', en: "I don't eat meat", pt: 'Não como carne' }],
  ['food', 'Sehr lecker!', { ja: ['とてもおいしいです！', 'Totemo oishii desu!'], it: 'Buonissimo!', fr: 'Très bon !', es: '¡Muy rico!', en: 'Delicious!', pt: 'Muito bom!' }],
  ['shop', 'Wie viel kostet das?', { ja: ['いくらですか？', 'Ikura desu ka?'], it: 'Quanto costa?', fr: 'Combien ça coûte ?', es: '¿Cuánto cuesta?', en: 'How much is it?', pt: 'Quanto custa?' }],
  ['shop', 'Kann ich mit Karte zahlen?', { ja: ['カードで払えますか？', 'Kādo de haraemasu ka?'], it: 'Posso pagare con la carta?', fr: 'Je peux payer par carte ?', es: '¿Puedo pagar con tarjeta?', en: 'Can I pay by card?', pt: 'Posso pagar com cartão?' }],
  ['collect', 'Wo ist der Stempel?', { ja: ['スタンプはどこですか？', 'Sutanpu wa doko desu ka?'], it: "Dov'è il timbro?", fr: 'Où est le tampon ?', es: '¿Dónde está el sello?', en: 'Where is the stamp?', pt: 'Onde está o carimbo?' }],
  ['collect', 'Ein Goshuin, bitte', { ja: ['御朱印をお願いします', 'Goshuin o onegai shimasu'] }],
  ['collect', 'Eine Gullideckel-Karte, bitte', { ja: ['マンホールカードをください', 'Manhōru kādo o kudasai'] }],
  ['collect', 'Darf ich ein Foto machen?', { ja: ['写真を撮ってもいいですか？', 'Shashin o totte mo ii desu ka?'], it: 'Posso fare una foto?', fr: 'Je peux prendre une photo ?', es: '¿Puedo hacer una foto?', en: 'May I take a photo?', pt: 'Posso tirar uma foto?' }],
  ['sos', 'Hilfe!', { ja: ['助けて！', 'Tasukete!'], it: 'Aiuto!', fr: 'Au secours !', es: '¡Socorro!', en: 'Help!', pt: 'Socorro!' }],
  ['sos', 'Bitte rufen Sie einen Arzt', { ja: ['医者を呼んでください', 'Isha o yonde kudasai'], it: 'Chiami un medico, per favore', fr: 'Appelez un médecin, s\'il vous plaît', es: 'Llame a un médico, por favor', en: 'Please call a doctor', pt: 'Chame um médico, por favor' }],
  ['sos', 'Ich bin allergisch gegen …', { ja: ['…のアレルギーがあります', '… no arerugī ga arimasu'], it: 'Sono allergico a …', fr: 'Je suis allergique à …', es: 'Soy alérgico a …', en: "I'm allergic to …", pt: 'Sou alérgico a …' }],
  ['sos', 'Wo ist das nächste Krankenhaus?', { ja: ['一番近い病院はどこですか？', 'Ichiban chikai byōin wa doko desu ka?'], it: "Dov'è l'ospedale più vicino?", fr: "Où est l'hôpital le plus proche ?", es: '¿Dónde está el hospital más cercano?', en: 'Where is the nearest hospital?', pt: 'Onde fica o hospital mais próximo?' }]
];
const PHR_CATS = { basic: 'Grundlagen', way: 'Unterwegs', food: 'Essen', shop: 'Einkaufen', collect: 'Sammeln', sos: 'Notfall', own: 'Eigene' };
const SPEAK_LANG = { ja: 'ja-JP', it: 'it-IT', fr: 'fr-FR', es: 'es-ES', en: 'en-GB', pt: 'pt-PT', el: 'el-GR', tr: 'tr-TR', nl: 'nl-NL', ko: 'ko-KR', 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW', th: 'th-TH', vi: 'vi-VN', hr: 'hr-HR', pl: 'pl-PL', cs: 'cs-CZ', sv: 'sv-SE', da: 'da-DK', no: 'nb-NO', fi: 'fi-FI', hu: 'hu-HU', ru: 'ru-RU', ar: 'ar-SA', he: 'he-IL', id: 'id-ID' };
let phrCat = 'basic';
const PHR_OWN = 'reiseplaner.phrases';
function speak(text, lang){
  if (!('speechSynthesis' in window)) { toast('Vorlesen wird von diesem Browser nicht unterstützt.', true); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/…/g, ' ')); u.lang = SPEAK_LANG[lang] || lang; u.rate = .9;
  const v = speechSynthesis.getVoices().find(v => v.lang?.toLowerCase().startsWith(u.lang.toLowerCase().slice(0, 2)));
  if (v) u.voice = v; else toast('Für diese Sprache ist auf dem Gerät evtl. keine Stimme installiert.');
  speechSynthesis.speak(u);
}
async function renderPhrases(){
  const lang = LANG_OF[state.country] || 'en', base = lang.split('-')[0], de = GERMAN.includes(state.country);
  $('#phrLang').textContent = de ? 'Deutsch – nicht nötig' : apLangName(base);
  $('#phrCats').innerHTML = Object.entries(PHR_CATS).filter(([k]) => k !== 'collect' || base === 'ja' || true).map(([k, l]) => `<button type="button" data-c="${k}" class="${phrCat === k ? 'on' : ''}">${l}</button>`).join('');
  $('#phrCats').querySelectorAll('button').forEach(b => b.onclick = () => { phrCat = b.dataset.c; renderPhrases(); });
  const own = (readJson(PHR_OWN, {})[lang] || []).map(x => ['own', x.de, { [base]: x.tr }, true]);
  const list = (phrCat === 'own' ? own : PHRASES.filter(p => p[0] === phrCat)).filter(p => p[2][base] || !['collect'].includes(p[0]) || !/Goshuin|Gullideckel-Karte/.test(p[1]));
  const box = $('#phrList'); box.innerHTML = list.length ? '' : `<div class="pane-empty">${phrCat === 'own' ? 'Noch keine eigenen Sätze. Unten einen Satz auf Deutsch eintragen – die App übersetzt ihn.' : 'Keine Sätze in dieser Gruppe.'}</div>`;
  if (de) { box.innerHTML = '<div class="pane-empty">Diese Reise geht in ein deutschsprachiges Land.</div>'; return; }
  for (const p of list) {
    let tr = p[2][base], rm = '', mt = false;
    if (Array.isArray(tr)) [tr, rm] = tr;
    const el = document.createElement('div'); el.className = 'phr';
    el.innerHTML = `<div class="tx"><div class="de">${esc(p[1])}</div><div class="tr">${tr ? esc(tr) : '<span style="color:var(--faint);font-size:13px">wird übersetzt …</span>'}</div>${rm ? `<div class="rm">${esc(rm)}</div>` : ''}</div>
      <button type="button" class="sp" title="Vorlesen" aria-label="Vorlesen">${ti('volume')}</button><button type="button" class="bg" title="Groß zeigen" aria-label="Groß zeigen">${ti('maximize')}</button>${p[3] ? `<button type="button" class="rmv" title="Entfernen" aria-label="Entfernen">${ti('x')}</button>` : ''}`;
    box.appendChild(el);
    if (!tr) {
      const t = await translateText(p[1].replace(/\s*\(.*?\)/g, ''), 'de', lang);
      if (!el.isConnected) continue;
      tr = t || p[1]; mt = !!t;
      el.querySelector('.tr').innerHTML = `${esc(tr)}${mt ? '<span class="mt">maschinell</span>' : ''}`;
    }
    el.querySelector('.sp').onclick = () => speak(tr, lang);
    el.querySelector('.bg').onclick = () => openBig(`<div class="bg-tr" lang="${lang}">${esc(tr)}</div>${rm ? `<div class="bg-rm">${esc(rm)}</div>` : ''}<div class="bg-de">${esc(p[1])}</div><button type="button" class="btn" style="margin-top:14px;background:#111;color:#fff" onclick="speak(${esc(JSON.stringify(tr))}, '${lang}')">🔊 Vorlesen</button>`);
    el.querySelector('.rmv')?.addEventListener('click', () => { const all = readJson(PHR_OWN, {}); all[lang] = (all[lang] || []).filter(x => x.de !== p[1]); localStorage.setItem(PHR_OWN, JSON.stringify(all)); renderPhrases(); });
  }
}
$('#phrOwnAdd').onclick = async () => {
  const de = $('#phrOwn').value.trim(); if (!de) return;
  const lang = LANG_OF[state.country] || 'en';
  const tr = await translateText(de, 'de', lang);
  if (!tr) { toast('Übersetzung gerade nicht möglich (Internet?).', true); return; }
  const all = readJson(PHR_OWN, {}); (all[lang] ||= []).unshift({ de: de.slice(0, 120), tr }); localStorage.setItem(PHR_OWN, JSON.stringify(all));
  $('#phrOwn').value = ''; phrCat = 'own'; renderPhrases();
};
$('#phrOwn').onkeydown = e => { if (e.key === 'Enter') $('#phrOwnAdd').click(); };

// ---------- Doku-Safe ----------
// Fotos/PDFs von Pass, Tickets, Versicherungskarte … verschlüsselt (AES-GCM, Schlüssel aus dem Passwort per PBKDF2).
// Nur auf diesem Gerät: kein Google-Drive-Abgleich, nicht in der Sicherungsdatei. Passwort vergessen = Inhalt weg.
const SAFE_KEY = 'reiseplaner.safe';
let safeKey = null, safeTimer = null;
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const safeMeta = () => readJson(SAFE_KEY, null);
const setSafeMeta = m => localStorage.setItem(SAFE_KEY, JSON.stringify(m));
async function deriveKey(pw, salt){
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 250000, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function enc(key, data){ const iv = crypto.getRandomValues(new Uint8Array(12)); return { iv: b64(iv), ct: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, data) }; }
const dec = (key, iv, ct) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, ct);
const encText = async (key, t) => { const r = await enc(key, new TextEncoder().encode(t)); return { iv: r.iv, ct: b64(r.ct) }; };
const decText = async (key, o) => new TextDecoder().decode(await dec(key, o.iv, unb64(o.ct)));
function safeTouch(){ clearTimeout(safeTimer); safeTimer = setTimeout(lockSafe, 5 * 60000); }
function lockSafe(){ safeKey = null; clearTimeout(safeTimer); document.querySelectorAll('[data-safe-url]').forEach(el => URL.revokeObjectURL(el.dataset.safeUrl)); if (!$('#bigDlg').hidden && $('#bigBox').dataset.safe) $('#bigDlg').hidden = true; renderSafe(); }
document.addEventListener('visibilitychange', () => { if (document.hidden && safeKey) lockSafe(); });
async function renderSafe(){
  const m = safeMeta(), box = $('#safeBox');
  $('#safeSum').textContent = m ? `${m.items.length} ${m.items.length === 1 ? 'Dokument' : 'Dokumente'}${safeKey ? ' · offen' : ' · gesperrt'}` : '';
  if (!crypto?.subtle) { box.innerHTML = '<div class="pane-empty">Der Safe braucht eine sichere Verbindung (https) – auf GitHub Pages klappt es.</div>'; return; }
  if (!m) {
    box.innerHTML = `<div class="safe-lock">${ti('lock-plus')}<p>Fotos von Reisepass, Tickets oder Versicherungskarte – <b>verschlüsselt</b> und nur auf diesem Gerät, auch offline griffbereit.<br>Wähle ein Passwort. <b>Ohne Passwort kommt niemand mehr an die Dokumente – auch du nicht.</b></p>
      <input type="password" id="safePw1" placeholder="Passwort (mind. 6 Zeichen)" autocomplete="new-password"><input type="password" id="safePw2" placeholder="Passwort wiederholen" autocomplete="new-password">
      <button type="button" class="primary" id="safeCreate">${ti('lock')} Safe einrichten</button></div>`;
    $('#safeCreate').onclick = async () => {
      const a = $('#safePw1').value, b = $('#safePw2').value;
      if (a.length < 6) { toast('Bitte mindestens 6 Zeichen.', true); return; }
      if (a !== b) { toast('Die Passwörter sind nicht gleich.', true); return; }
      const salt = crypto.getRandomValues(new Uint8Array(16)), key = await deriveKey(a, salt);
      setSafeMeta({ salt: b64(salt), check: await encText(key, 'reiseplaner-ok'), items: [] });
      safeKey = key; safeTouch(); renderSafe(); toast('Safe eingerichtet.');
    };
    return;
  }
  if (!safeKey) {
    box.innerHTML = `<div class="safe-lock">${ti('lock')}<p>${m.items.length} ${m.items.length === 1 ? 'Dokument ist' : 'Dokumente sind'} sicher verschlossen.</p>
      <input type="password" id="safePw" placeholder="Passwort" autocomplete="current-password"><button type="button" class="primary" id="safeOpen">${ti('lock-open')} Öffnen</button>
      <div style="margin-top:10px"><button type="button" class="danger-btn" id="safeReset" style="font-size:11.5px;padding:4px 10px">Passwort vergessen – Safe leeren</button></div></div>`;
    const open = async () => {
      try { const key = await deriveKey($('#safePw').value, unb64(m.salt)); if (await decText(key, m.check) !== 'reiseplaner-ok') throw 0; safeKey = key; safeTouch(); renderSafe(); }
      catch { toast('Falsches Passwort.', true); $('#safePw').select(); }
    };
    $('#safeOpen').onclick = open; $('#safePw').onkeydown = e => { if (e.key === 'Enter') open(); };
    $('#safeReset').onclick = async () => {
      if (!confirm('Alle Dokumente im Safe endgültig löschen? Das lässt sich nicht rückgängig machen.')) return;
      for (const it of m.items) { try { await idb.del('safe-' + it.id); } catch {} }
      localStorage.removeItem(SAFE_KEY); renderSafe();
    };
    return;
  }
  safeTouch();
  box.innerHTML = `<div class="safe-grid" id="safeGrid"></div>
    <div class="safe-bar"><label class="btn gold-btn"><input type="file" id="safeFile" accept="image/*,application/pdf" multiple hidden>${ti('file-plus')}Dokument hinzufügen</label><span class="sp" style="flex:1"></span><button type="button" id="safeLock">${ti('lock')} Sperren</button></div>
    <p class="j-note">Sperrt sich nach 5 Minuten oder wenn die App in den Hintergrund geht.</p>`;
  const grid = $('#safeGrid');
  if (!m.items.length) grid.innerHTML = '<div class="pane-empty" style="grid-column:1/-1">Noch leer.</div>';
  for (const it of m.items) {
    const el = document.createElement('div'); el.className = 'safe-it';
    let title = '?'; try { title = await decText(safeKey, it.title); } catch {}
    el.innerHTML = `<div class="pv">${ti(it.pdf ? 'file-type-pdf' : 'id')}</div><b>${esc(title)}</b>`;
    grid.appendChild(el);
    try {
      const rec = await idb.get('safe-' + it.id);
      const blob = new Blob([await dec(safeKey, rec.iv, rec.ct)], { type: it.type || 'image/jpeg' }), u = URL.createObjectURL(blob);
      el.dataset.safeUrl = u;
      if (!it.pdf) el.querySelector('.pv').innerHTML = `<img alt="" src="${u}">`;
      el.onclick = () => {
        safeTouch();
        if (it.pdf) { window.open(u, '_blank'); return; }
        openBig(`<div style="font-weight:600;margin-bottom:8px">${esc(title)}</div><img src="${u}" alt=""><div style="margin-top:12px"><button type="button" class="btn danger-btn" id="safeDel">${ti('trash')} Löschen</button></div>`);
        $('#bigBox').dataset.safe = '1';
        $('#safeDel').onclick = async () => {
          if (!confirm(`„${title}“ aus dem Safe löschen?`)) return;
          try { await idb.del('safe-' + it.id); } catch {}
          const mm = safeMeta(); mm.items = mm.items.filter(x => x.id !== it.id); setSafeMeta(mm);
          $('#bigDlg').hidden = true; renderSafe();
        };
      };
    } catch { el.querySelector('.pv').innerHTML = ti('alert-triangle'); }
  }
  $('#safeLock').onclick = lockSafe;
  $('#safeFile').onchange = async e => {
    const files = [...e.target.files]; e.target.value = '';
    for (const f of files) {
      const title = (prompt(`Titel für „${f.name}“:`, f.name.replace(/\.[^.]+$/, '')) || f.name).slice(0, 60);
      const pdf = f.type === 'application/pdf';
      const data = pdf ? await f.arrayBuffer() : await (await shrinkImage(f)).arrayBuffer();
      const r = await enc(safeKey, data), id = uid();
      await idb.set('safe-' + id, { iv: r.iv, ct: r.ct });
      const mm = safeMeta(); mm.items.push({ id, title: await encText(safeKey, title), type: pdf ? 'application/pdf' : 'image/jpeg', pdf, ts: Date.now() }); setSafeMeta(mm);
    }
    renderSafe(); toast('Im Safe gespeichert (verschlüsselt).');
  };
}

function renderInfo(){ if (!state) return; renderInfoNav(); applyInfoView(); renderChecks(); renderDeadlines(); renderHolidays(); renderEvents(); renderTz(); renderTips(); renderSos(); renderPhrases(); renderSafe(); }

// ---------- Google-Maps-Links (teilen oder in die Suche einfügen) ----------
// Lange Links enthalten Koordinaten/Ortsnamen; Kurzlinks (maps.app.goo.gl) lassen sich ohne Server nicht auflösen –
// dann wird der mitgeteilte Ortsname/Adresse gesucht (Google Maps teilt „Name\nAdresse\nLink“).
const MAPS_RE = /https?:\/\/(?:www\.)?(?:google\.[a-z.]+\/maps\S*|maps\.google\.[a-z.]+\S*|maps\.app\.goo\.gl\/\S+|goo\.gl\/maps\/\S+)/i;
function parseMapsLink(text){
  const t = String(text || ''), m = MAPS_RE.exec(t); if (!m) return null;
  const url = m[0].replace(/[)\]}>.,!?]+$/, '');
  let dec = url; try { dec = decodeURIComponent(url); } catch {}
  let co = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(dec) || /[?&](?:q|query|ll|destination|center)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/.exec(dec) || /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(dec);
  const place = /\/place\/([^/@?]+)/.exec(dec)?.[1]?.replace(/\+/g, ' ').trim();
  const qName = /[?&](?:q|query)=([^&]+)/.exec(dec)?.[1]?.replace(/\+/g, ' ').trim();
  const rest = t.replace(MAPS_RE, ' ').split(/\n+/).map(x => x.trim()).filter(Boolean);
  const name = place || (qName && !/^-?\d/.test(qName) ? qName : '') || rest[0] || '';
  return { url, name, query: [place || rest[0], rest[1]].filter(Boolean).join(', ') || name, coords: co ? { lat: +co[1], lon: +co[2] } : null };
}
// Reise für geteilte Orte: gerade laufende, sonst die nächste, sonst die zuletzt geöffnete
const shareTrip = () => trips.find(t => tripDayToday(t)) || trips.filter(t => t.start && t.start >= todayIso()).sort((a, b) => a.start.localeCompare(b.start))[0] || state || trips[0];
async function handleMapsShare(text){
  const m = parseMapsLink(text); if (!m) return false;
  const t = shareTrip(); if (!t) { toast('Leg zuerst eine Reise an – dann kannst du Orte aus Google Maps teilen.', true); return true; }
  if (state !== t || !$('#home').hidden) openTrip(t.id);
  showPane('plan');
  setTimeout(() => {
    if (m.coords) { $('#q').value = `${m.coords.lat}, ${m.coords.lon}`; showCoordResult(m.coords, $('#results')).then(() => { if (m.name) { const nm = $('#results .co-name'); if (nm) nm.textContent = m.name + ' · aus Google Maps'; } }); }
    else { $('#q').value = m.query || m.name; $('#searchForm').requestSubmit(); }
    toast(`Ort aus Google Maps für „${tripTitle(t)}“ – unten übernehmen.`);
  }, 300);
  return true;
}

// ---------- Spracheingabe (Diktieren) ----------
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let recog = null, recogBtn = null;
function dictate(btn, insert){
  if (!SpeechRec) { toast('Spracheingabe gibt es in Chrome (Handy und PC) – dieser Browser kann es leider nicht.', true); return; }
  if (recog) { const same = recogBtn === btn; recog.stop(); if (same) return; }
  const r = new SpeechRec(); r.lang = LOC; r.continuous = true; r.interimResults = false;
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) insert(e.results[i][0].transcript.trim()); };
  r.onerror = e => { if (e.error === 'not-allowed') toast('Bitte das Mikrofon für diese Seite erlauben.', true); };
  r.onend = () => { btn.classList.remove('mic-on'); if (recog === r) { recog = null; recogBtn = null; } };
  recog = r; recogBtn = btn; btn.classList.add('mic-on');
  try { r.start(); toast('Sprich jetzt … zum Beenden nochmal tippen.'); } catch { btn.classList.remove('mic-on'); recog = null; }
}
const micBtn = (title = 'Diktieren') => `<button type="button" class="mic" title="${title}" aria-label="${title}">${ti('microphone')}</button>`;
const appendTo = el => txt => { const v = el.value; el.value = v + (v && !/\s$/.test(v) ? ' ' : '') + txt; el.dispatchEvent(new Event('input', { bubbles: true })); };

// ---------- Zeitzone, Ortszeit, Jetlag ----------
const COUNTRY_TZ = { JP: 'Asia/Tokyo', IT: 'Europe/Rome', FR: 'Europe/Paris', ES: 'Europe/Madrid', PT: 'Europe/Lisbon', GR: 'Europe/Athens', TR: 'Europe/Istanbul', GB: 'Europe/London', IE: 'Europe/Dublin',
  NL: 'Europe/Amsterdam', BE: 'Europe/Brussels', AT: 'Europe/Vienna', CH: 'Europe/Zurich', DE: 'Europe/Berlin', HR: 'Europe/Zagreb', SI: 'Europe/Ljubljana', CZ: 'Europe/Prague', PL: 'Europe/Warsaw', HU: 'Europe/Budapest',
  DK: 'Europe/Copenhagen', SE: 'Europe/Stockholm', NO: 'Europe/Oslo', FI: 'Europe/Helsinki', IS: 'Atlantic/Reykjavik', MT: 'Europe/Malta', CY: 'Asia/Nicosia', EE: 'Europe/Tallinn', LV: 'Europe/Riga', LT: 'Europe/Vilnius',
  RO: 'Europe/Bucharest', BG: 'Europe/Sofia', ME: 'Europe/Podgorica', AL: 'Europe/Tirane', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh', KH: 'Asia/Phnom_Penh', LA: 'Asia/Vientiane', CN: 'Asia/Shanghai', HK: 'Asia/Hong_Kong',
  KR: 'Asia/Seoul', TW: 'Asia/Taipei', SG: 'Asia/Singapore', MY: 'Asia/Kuala_Lumpur', PH: 'Asia/Manila', IN: 'Asia/Kolkata', LK: 'Asia/Colombo', NP: 'Asia/Kathmandu', MV: 'Indian/Maldives', AE: 'Asia/Dubai', QA: 'Asia/Qatar',
  OM: 'Asia/Muscat', JO: 'Asia/Amman', IL: 'Asia/Jerusalem', EG: 'Africa/Cairo', MA: 'Africa/Casablanca', TN: 'Africa/Tunis', ZA: 'Africa/Johannesburg', NA: 'Africa/Windhoek', KE: 'Africa/Nairobi', TZ: 'Africa/Dar_es_Salaam',
  MU: 'Indian/Mauritius', SC: 'Indian/Mahe', NZ: 'Pacific/Auckland', CU: 'America/Havana', DO: 'America/Santo_Domingo', CR: 'America/Costa_Rica', AR: 'America/Argentina/Buenos_Aires', CL: 'America/Santiago',
  PE: 'America/Lima', CO: 'America/Bogota', JM: 'America/Jamaica', BS: 'America/Nassau', RU: 'Europe/Moscow' };
function tzFor(t = state){
  const p = tripPoint(t) || {}, lon = p.lon, lat = p.lat, cc = t.country;
  if (lon != null) {
    if (cc === 'US') return lat < 25 && lon < -150 ? 'Pacific/Honolulu' : lat > 52 ? 'America/Anchorage' : lon > -87.5 ? 'America/New_York' : lon > -101 ? 'America/Chicago' : lon > -115 ? 'America/Denver' : 'America/Los_Angeles';
    if (cc === 'CA') return lon > -66 ? 'America/Halifax' : lon > -90 ? 'America/Toronto' : lon > -102 ? 'America/Winnipeg' : lon > -115 ? 'America/Edmonton' : 'America/Vancouver';
    if (cc === 'AU') return lon > 140 ? (lat > -29 ? 'Australia/Brisbane' : 'Australia/Sydney') : lon > 129 ? (lat > -26 ? 'Australia/Darwin' : 'Australia/Adelaide') : 'Australia/Perth';
    if (cc === 'BR') return lon < -60 ? 'America/Manaus' : 'America/Sao_Paulo';
    if (cc === 'MX') return lon > -88 ? 'America/Cancun' : lon < -105 ? 'America/Mazatlan' : 'America/Mexico_City';
    if (cc === 'ID') return lon < 115 ? 'Asia/Jakarta' : lon < 128 ? 'Asia/Makassar' : 'Asia/Jayapura';
    if (cc === 'ES' && lon < -13) return 'Atlantic/Canary';
    if (cc === 'PT' && lon < -20) return 'Atlantic/Azores';
  }
  return COUNTRY_TZ[cc] || null;
}
const tzOffset = (tz, d = new Date()) => { try { return Math.round((new Date(d.toLocaleString('en-US', { timeZone: tz })) - new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))) / 60000); } catch { return null; } };
const homeTz = () => { let h = localStorage.getItem('reiseplaner.homeTz'); if (!h) { h = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin'; if (!trips.some(t => tripDayToday(t))) localStorage.setItem('reiseplaner.homeTz', h); } return h; };
const clockIn = (tz, d = new Date()) => d.toLocaleTimeString(LOC, { timeZone: tz, hour: '2-digit', minute: '2-digit' });
const fmtDiff = m => { const s = m >= 0 ? '+' : '−', a = Math.abs(m); return `${s}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''} h`; };
function renderTime(){
  const el = $('#heroTime'), tz = state && tzFor();
  if (!tz) { el.hidden = true; return; }
  const ref = state.start ? new Date(state.start + 'T12:00Z') : new Date();
  const diff = tzOffset(tz, ref) - tzOffset(homeTz(), ref);
  el.hidden = !diff && !tripDayToday(state);
  el.innerHTML = `<span>${ti('clock')} Ortszeit ${clockIn(tz)}</span>${diff ? `<span>${ti('arrows-diff')} ${fmtDiff(diff)} zu daheim</span>` : ''}`;
}
setInterval(() => { if (state && $('#home').hidden) renderTime(); }, 60000);
function renderTz(){
  const tz = tzFor(), box = $('#tzBox');
  if (!tz) { $('#tzSum').textContent = ''; box.innerHTML = '<div class="pane-empty">Für dieses Land kenne ich die Zeitzone nicht.</div>'; return; }
  const ref = state.start ? new Date(state.start + 'T12:00Z') : new Date(), h = homeTz();
  const diff = tzOffset(tz, ref) - tzOffset(h, ref), hrs = Math.abs(diff) / 60;
  $('#tzSum').textContent = diff ? fmtDiff(diff) : 'gleiche Zeit';
  const tips = hrs < 3 ? ['Kaum Zeitunterschied – Jetlag spielt keine Rolle.'] : diff > 0 ? [
    'Richtung Osten (die Uhr geht vor) ist Jetlag meist stärker.',
    'Schon 2–3 Tage vorher jeden Tag 1 Stunde früher ins Bett gehen.',
    'Im Flugzeug die Uhr gleich auf Ortszeit stellen und dann schlafen, wenn dort Nacht ist.',
    'Am Ankunftstag morgens viel Tageslicht, abends wenig Bildschirm – und bis zum Abend durchhalten.',
    `Faustregel: etwa ${Math.ceil(hrs * .8)} Tage, bis sich der Körper ganz umgestellt hat – plane die ersten Tage locker.`]
    : ['Richtung Westen (die Uhr geht nach) fällt die Umstellung meist leichter.',
    'Am Ankunftstag so lange wie möglich wach bleiben, nachmittags Sonne tanken.',
    'Frühes Aufwachen in den ersten Nächten ist normal – für Sonnenaufgangs-Fotos nutzen!',
    `Ungefähr ${Math.ceil(hrs * .6)} Tage bis zur vollen Umstellung.`];
  box.innerHTML = `<div class="tz-row"><div class="tz-c"><small>Ortszeit</small><b>${clockIn(tz)}</b><small>${esc(tz.split('/').pop().replace(/_/g, ' '))}</small></div><div class="tz-c"><small>Daheim</small><b>${clockIn(h)}</b><small>${esc(h.split('/').pop().replace(/_/g, ' '))}</small></div></div>
    <ul class="tz-tips">${tips.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
}

// ---------- Sonnenaufgang und -untergang (ohne Internet berechnet, NOAA-Näherung) ----------
function sunTimes(lat, lon, iso){
  const d = new Date(iso + 'T12:00Z'), N = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
  const rad = Math.PI / 180, lh = lon / 15;
  const calc = rise => {
    const t = N + ((rise ? 6 : 18) - lh) / 24, M = .9856 * t - 3.289;
    let L = (M + 1.916 * Math.sin(M * rad) + .020 * Math.sin(2 * M * rad) + 282.634) % 360; if (L < 0) L += 360;
    let RA = Math.atan(.91764 * Math.tan(L * rad)) / rad; RA = (RA + 360) % 360;
    RA = (RA + Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90) / 15;
    const sinD = .39782 * Math.sin(L * rad), cosD = Math.cos(Math.asin(sinD));
    const cosH = (Math.cos(90.833 * rad) - sinD * Math.sin(lat * rad)) / (cosD * Math.cos(lat * rad));
    if (cosH > 1 || cosH < -1) return null;
    const H = (rise ? 360 - Math.acos(cosH) / rad : Math.acos(cosH) / rad) / 15;
    let UT = (H + RA - .06571 * t - 6.622 - lh) % 24; if (UT < 0) UT += 24;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) + UT * 3600000);
  };
  return { rise: calc(true), set: calc(false) };
}
function sunLine(i){
  const n = days().length, p = dayPlace(i, n), tz = tzFor(); if (!p || p.lat == null) return '';
  const st = sunTimes(p.lat, p.lon, addDaysIso(state.start, i - 1));
  const f = d => d ? d.toLocaleTimeString(LOC, { timeZone: tz || undefined, hour: '2-digit', minute: '2-digit' }) : '–';
  return `<div class="sun-line"><span>${ti('sunrise')} ${f(st.rise)}</span><span>${ti('sunset-2')} ${f(st.set)}</span></div>`;
}

// ---------- Feiertage & Hochsaison ----------
// Feiertage: date.nager.at (kostenlos, ohne Schlüssel), gespeichert. Dazu bekannte Reise-Hochsaisons.
const SEASONS = {
  JP: [['04-29', '05-05', 'Golden Week', 'Ganz Japan hat frei – Züge und Unterkünfte voll und teurer, Sehenswürdigkeiten überlaufen. Früh buchen!'], ['08-13', '08-16', 'Obon', 'Viele Japaner reisen zu ihren Familien – Züge sehr voll.'], ['12-29', '01-03', 'Neujahrsfeiertage', 'Viele Geschäfte, Museen und Restaurants geschlossen; Schreine sehr voll.'], ['03-20', '04-15', 'Kirschblüte (ungefähr)', 'Wunderschön, aber Hochsaison – Unterkünfte früh buchen.']],
  CN: [['10-01', '10-07', 'Goldene Woche', 'Nationalfeiertag – riesige Reiseströme, Sehenswürdigkeiten überfüllt.']],
  IT: [['08-10', '08-20', 'Ferragosto', 'Rund um den 15. August machen viele Läden in den Städten zu, Strände sind voll.']],
  FR: [['07-14', '07-14', 'Nationalfeiertag', 'Feuerwerke, Paraden – manches geschlossen.'], ['08-01', '08-31', 'Hauptferienzeit', 'Küsten voll, in Paris haben kleine Läden teils zu.']],
  ES: [['08-01', '08-31', 'Hauptferienzeit', 'Küsten und Inseln voll, Städte teils ruhiger.']],
  TH: [['04-13', '04-15', 'Songkran', 'Thailändisches Neujahr: riesige Wasserschlachten – Handy wasserdicht verpacken!']],
  KR: [['09-15', '09-18', 'Chuseok (ungefähr)', 'Erntedankfest – viele reisen, manches geschlossen.']],
  US: [['11-25', '11-28', 'Thanksgiving (ungefähr)', 'Flüge und Straßen voll.']]
};
const HOL_KEY = 'reiseplaner.holidays', holCache = readJson(HOL_KEY, {}), holBusy = new Set();
async function loadHolidays(cc, year){
  const k = cc + '-' + year;
  if (holCache[k] || holBusy.has(k) || !navigator.onLine) return holCache[k];
  holBusy.add(k);
  try {
    const r = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/${cc}`);
    holCache[k] = r.ok ? (await r.json()).map(h => ({ date: h.date, local: h.localName, name: h.name })) : [];
    try { localStorage.setItem(HOL_KEY, JSON.stringify(holCache)); } catch {}
  } catch {} finally { holBusy.delete(k); }
  return holCache[k];
}
function tripHolidays(t = state){
  if (!t.start || !t.end) return [];
  const out = [], years = [...new Set([t.start.slice(0, 4), t.end.slice(0, 4)])];
  years.forEach(y => (holCache[t.country + '-' + y] || []).forEach(h => { if (h.date >= t.start && h.date <= t.end) out.push({ ...h, kind: 'hol' }); }));
  (SEASONS[t.country] || []).forEach(([a, b, name, tip]) => {
    for (let d = t.start; d <= t.end; d = addDaysIso(d, 1)) {
      const md = d.slice(5), inside = a <= b ? md >= a && md <= b : md >= a || md <= b;
      if (inside) out.push({ date: d, name, tip, kind: 'season' });
    }
  });
  return out;
}
async function renderHolidays(){
  if (!state?.start || !state?.end) { $('#holList').innerHTML = '<div class="pane-empty">Trag den Reisezeitraum ein.</div>'; $('#holSum').textContent = ''; return; }
  const trip = state;
  await Promise.all([...new Set([state.start.slice(0, 4), state.end.slice(0, 4)])].map(y => loadHolidays(state.country, y)));
  if (state !== trip) return;
  const list = tripHolidays(), hols = list.filter(x => x.kind === 'hol');
  const seasons = Object.values(list.filter(x => x.kind === 'season').reduce((m, x) => { (m[x.name] ||= { ...x, from: x.date, to: x.date }).to = x.date; return m; }, {}));
  $('#holSum').textContent = hols.length + seasons.length ? `${hols.length} Feiertage${seasons.length ? ' · Hochsaison' : ''}` : 'keine';
  $('#holList').innerHTML = !hols.length && !seasons.length ? '<div class="pane-empty">Während deiner Reise sind keine Feiertage – prima!</div>'
    : seasons.map(x => `<div class="hol-it season">${ti('alert-triangle')}<div><b>${esc(x.name)}</b> · ${dm(x.from)}${x.to !== x.from ? '–' + dm(x.to) : ''}<small>${esc(x.tip)}</small></div></div>`).join('')
    + hols.map(h => `<div class="hol-it">${ti('flag')}<div><b data-tr-en="${esc(h.name)}">${esc(h.name)}</b> · ${wd(h.date)} ${dm(h.date)}<small>${esc(h.local)} – Banken, Behörden und manche Läden zu, Ausflugsziele voller</small></div></div>`).join('');
  if (LANG === 'de') $('#holList').querySelectorAll('[data-tr-en]').forEach(async b => { const t = await translateText(b.dataset.trEn, 'en', 'de'); if (t && b.isConnected) b.textContent = t; });
  updateHolChips();
  renderSchool();
}
function updateHolChips(){
  if (!state) return;
  const list = tripHolidays();
  document.querySelectorAll('.day-head .hol[data-date]').forEach(el => {
    const h = list.filter(x => x.date === el.dataset.date), hol = h.find(x => x.kind === 'hol'), se = h.find(x => x.kind === 'season');
    const sch = !hol && !se && schoolHits.id === state.id && schoolHits.days.has(el.dataset.date);
    el.className = 'hol' + (hol ? '' : se ? ' season' : sch ? ' school' : '');
    el.textContent = hol ? '🎌 Feiertag' : se ? se.name : sch ? '🎒 Ferien' : '';
    el.title = h.map(x => x.name + (x.tip ? ' – ' + x.tip : '')).join(' · ');
  });
}

// ---------- Plan B bei Regen ----------
const INDOOR = new Set(['museum', 'temple', 'shrine', 'church', 'castle', 'mall', 'shop', 'market', 'bazaar', 'anime', 'records', 'books', 'souvenir', 'restaurant', 'ramen', 'sushi', 'pizza', 'cafe', 'bakery', 'sweets', 'beer', 'bar', 'onsen', 'arcade', 'karaoke', 'theater', 'concert', 'cinema', 'planetarium', 'animalcafe', 'manholecard', 'goshuin', 'stampspot']);
const isRainy = e => !e ? false : e.kind === 'climate' ? e.rainy * 2 > e.years : (e.pop ?? 0) >= 60 || (e.rain ?? 0) >= 3 || [61, 63, 65, 80, 81, 82, 95, 96, 99].includes(e.code);
function openPlanB(btn, i){
  closeModePicker();
  const n = days().length, p = dayPlace(i, n) || state.stops[0];
  const cand = [
    ...(state.ideas || []).filter(x => x.lat != null && !x.done && INDOOR.has(x.icon)).map(x => ({ o: x, kind: 'idea', from: 'Merkliste', icon: STOP_ICONS[x.icon].icon })),
    ...state.stops.filter(s => effDay(s, n) !== i && stopIcons(s).some(k => INDOOR.has(k))).map(s => ({ o: s, kind: 'stop', from: effDay(s, n) ? `von Tag ${effDay(s, n)}` : 'ohne Tag', icon: stopIcon(s) }))
  ].map(c => ({ ...c, d: p ? airDist(p, c.o) : 0 })).sort((a, b) => a.d - b.d).slice(0, 10);
  const menu = document.createElement('div');
  menu.className = 'mode-pick planb-pick'; menu.id = 'modePick';
  menu.innerHTML = `<div class="wp-h">☔ Regen an Tag ${i} – Ideen für drinnen</div>` + (cand.length ? cand.map((c, k) => `<div class="pb">${ti(c.icon)}<span>${esc(c.o.name)}<small>${esc(c.from)} · ${c.d < 1000 ? Math.round(c.d) + ' m' : (c.d / 1000).toFixed(1).replace('.', ',') + ' km'}</small></span><button type="button" data-k="${k}">→ Tag ${i}</button></div>`).join('')
    : `<div class="none">Keine Innen-Ziele gefunden. Tipp: Gib Orten auf der Merkliste Symbole wie Museum, Onsen, Arcade oder Mall – dann schlägt die App sie hier vor.</div>`);
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left - 100)) + 'px';
  menu.style.top = (r.bottom + 6 + menu.offsetHeight > innerHeight ? Math.max(8, r.top - menu.offsetHeight - 6) : r.bottom + 6) + 'px';
  menu.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => {
    const c = cand[+b.dataset.k];
    if (c.kind === 'idea') { state.ideas = state.ideas.filter(x => x !== c.o); state.stops.push({ id: uid(), name: c.o.name, lat: c.o.lat, lon: c.o.lon, note: c.o.note || '', day: i, videos: [], ...placeCarry(c.o) }); }
    else { c.o.day = i; state.stops = state.stops.filter(x => x !== c.o).concat(c.o); }
    closeModePicker(); save(); render(); toast(`„${c.o.name}“ ist jetzt an Tag ${i}.`);
  });
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}

// ---------- Budget pro Tag ----------
function renderBudgetDaily(){
  const b = budgetOf(state), box = $('#budToday'), n = days().length;
  if (document.activeElement !== $('#budDaily')) $('#budDaily').value = b.daily ? String(b.daily).replace('.', ',') : '';
  const i = tripDayToday(state);
  if (!b.daily && !i) { box.hidden = true; return; }
  const today = todayIso(), items = b.items || [];
  const spentToday = items.filter(x => x.date === today).reduce((a, x) => a + (x.eur || 0), 0);
  const onSite = state.start ? items.filter(x => x.date >= state.start && x.date <= today).reduce((a, x) => a + (x.eur || 0), 0) : 0;
  const proj = i ? onSite / i * n : null, limitAll = b.daily ? b.daily * n : null;
  box.hidden = false;
  box.innerHTML = i ? `<div class="bt-row"><b>Heute (Tag ${i})</b><span>${fmtEur(spentToday)}${b.daily ? ` von ${fmtEur(b.daily)}` : ''}</span></div>
      ${b.daily ? `<div class="bt-bar"><i class="${spentToday > b.daily ? 'over' : ''}" style="width:${Math.min(100, spentToday / b.daily * 100)}%"></i></div><small>${spentToday <= b.daily ? `noch ${fmtEur(b.daily - spentToday)} für heute` : `${fmtEur(spentToday - b.daily)} über dem Tageslimit`}</small>` : ''}
      <div class="bt-row" style="margin-top:8px"><span>Vor Ort ausgegeben (${i} ${i === 1 ? 'Tag' : 'Tage'})</span><b>${fmtEur(onSite)}</b></div>
      <div class="bt-row"><span>Hochrechnung bis Reiseende</span><b>${fmtEur(proj)}</b></div>${limitAll ? `<small>${proj <= limitAll ? `${ti('circle-check')} im Rahmen (Limit gesamt ${fmtEur(limitAll)})` : `${ti('alert-triangle')} ca. ${fmtEur(proj - limitAll)} über dem Tageslimit`}</small>` : ''}`
    : `<div class="bt-row"><b>Tageslimit</b><span>${fmtEur(b.daily)} × ${n || '?'} Tage = ${n ? fmtEur(b.daily * n) : '–'}</span></div><small>Während der Reise siehst du hier, was du heute schon ausgegeben hast – Ausgaben einfach unten eintragen.</small>`;
}
$('#budDaily').onchange = e => { const v = parsePrice(e.target.value); budgetOf(state).daily = v != null && v > 0 ? v : null; save(); renderBudgetDaily(); renderToday(); };

// ---------- Landestipps ----------
const TIPS = {
  JP: [['cash', 'Trinkgeld ist nicht üblich – es kann sogar irritieren.'], ['coin', 'Viele kleine Läden, Tempel und Schreine nehmen nur Bargeld. Geld bekommst du an Automaten in 7-Eleven-Läden.'], ['shoe', 'In Ryokans, Tempeln und manchen Restaurants Schuhe ausziehen – für die Toilette gibt es oft eigene Hausschuhe.'], ['trash', 'Öffentliche Mülleimer sind selten: Müll mitnehmen.'], ['volume-off', 'In Zügen leise sein und nicht telefonieren.'], ['bath', 'Onsen: vorher gründlich waschen, nackt baden; Tattoos sind oft nicht erlaubt.'], ['plug', 'Strom 100 V, Stecker Typ A – Reisestecker-Adapter nötig.']],
  IT: [['receipt', '„Coperto“ (Gedeck) und „Servizio“ stehen oft auf der Rechnung – Trinkgeld ist dann freiwillig, Aufrunden reicht.'], ['coffee', 'Kaffee an der Theke („al banco“) ist günstiger als am Tisch; Cappuccino trinkt man eher morgens.'], ['building-church', 'In Kirchen Schultern und Knie bedecken.'], ['ticket', 'Bus- und Regionalzugtickets vor der Fahrt entwerten.'], ['building', 'Kurtaxe („tassa di soggiorno“) wird oft vor Ort in der Unterkunft bezahlt.'], ['plug', '230 V – flache Eurostecker passen, große Schukostecker nicht immer.']],
  FR: [['receipt', 'Bedienung ist im Preis („service compris“) – Aufrunden ist nett, aber kein Muss.'], ['message', 'Beim Betreten eines Ladens „Bonjour“ sagen – das gehört zur Höflichkeit.'], ['glass-full', 'Leitungswasser im Restaurant: nach „une carafe d’eau“ fragen – kostenlos.'], ['plug', '230 V – deutsche Stecker passen meist.']],
  ES: [['clock', 'Spät essen: Mittag ab 14 Uhr, Abendessen oft erst ab 21 Uhr.'], ['receipt', 'Trinkgeld ist klein – ein paar Euro oder Aufrunden.'], ['moon', 'Mittags (Siesta) haben kleine Läden in Orten oft zu.'], ['plug', '230 V – deutsche Stecker passen.']],
  PT: [['bread', 'Brot, Oliven und Butter vorab („Couvert“) kosten extra – einfach zurückgeben, wenn man nicht möchte.'], ['receipt', 'Trinkgeld etwa 5–10 %.'], ['plug', '230 V – deutsche Stecker passen.']],
  GR: [['receipt', 'Trinkgeld etwa 5–10 %.'], ['droplet-off', 'Auf vielen Inseln Leitungswasser nicht trinken.'], ['toilet-paper', 'Toilettenpapier oft in den Eimer, nicht ins WC (enge Rohre).'], ['plug', '230 V – deutsche Stecker passen.']],
  TR: [['receipt', 'Trinkgeld etwa 5–10 %.'], ['building-mosque', 'In Moscheen Schultern und Knie bedecken, Frauen ein Kopftuch; Schuhe ausziehen.'], ['droplet-off', 'Leitungswasser besser nicht trinken.'], ['plug', '230 V – deutsche Stecker passen.']],
  US: [['receipt', 'Trinkgeld 15–20 % im Restaurant ist Pflicht – es ist Teil des Lohns.'], ['tag', 'Preise sind meist ohne Steuer – an der Kasse kommt sie dazu.'], ['id', 'ESTA rechtzeitig beantragen (nur über die offizielle Seite).'], ['plug', '120 V, Stecker Typ A/B – Adapter nötig.']],
  GB: [['car', 'Linksverkehr – auch beim Überqueren der Straße zuerst nach rechts schauen.'], ['receipt', 'Trinkgeld 10–12,5 %, außer „service charge“ steht schon auf der Rechnung.'], ['credit-card', 'Kontaktlos zahlen klappt fast überall, auch im Bus.'], ['plug', 'Stecker Typ G – Adapter nötig.']],
  TH: [['mood-smile', 'Den Kopf anderer nicht berühren und nicht mit den Füßen auf Menschen oder Buddha-Figuren zeigen.'], ['building-pavilion', 'Tempel: Schultern und Knie bedeckt, Schuhe aus.'], ['crown', 'Kritik am Königshaus ist strafbar.'], ['droplet-off', 'Leitungswasser nicht trinken.'], ['receipt', 'Kleines Trinkgeld ist willkommen.']],
  CN: [['qrcode', 'Bezahlt wird fast nur per Alipay oder WeChat Pay – vor der Reise einrichten.'], ['world-off', 'Google, WhatsApp und Instagram sind gesperrt – Alternativen oder Roaming-eSIM vorbereiten.'], ['droplet-off', 'Leitungswasser nicht trinken.'], ['receipt', 'Trinkgeld ist nicht üblich.']],
  KR: [['receipt', 'Trinkgeld ist nicht üblich.'], ['credit-card', 'T-money-Karte für Bus und U-Bahn.'], ['map', 'Naver Map oder Kakao Map funktionieren besser als Google Maps.'], ['plug', '220 V – deutsche Stecker passen.']],
  HR: [['receipt', 'Trinkgeld etwa 10 %.'], ['currency-euro', 'Bezahlt wird seit 2023 in Euro.'], ['plug', '230 V – deutsche Stecker passen.']],
  AT: [['receipt', 'Trinkgeld etwa 5–10 %, beim Zahlen direkt sagen.'], ['road', 'Für Autobahnen Vignette nötig.']],
  CH: [['currency-frank', 'Bezahlt wird in Franken (Euro oft mit schlechtem Kurs).'], ['plug', 'Stecker Typ J – flache Eurostecker passen, Schuko nicht.'], ['road', 'Für Autobahnen Vignette nötig.']],
  NL: [['bike', 'Radwege sind heilig – nicht darauf stehen oder laufen.'], ['credit-card', 'Karte ist üblich, manche Läden nehmen kein Bargeld.'], ['receipt', 'Trinkgeld klein, Aufrunden reicht.']],
  MX: [['receipt', 'Trinkgeld 10–15 %.'], ['droplet-off', 'Leitungswasser nicht trinken.'], ['plug', '127 V, Stecker Typ A/B – Adapter nötig.']],
  VN: [['walk', 'Straße überqueren: langsam und gleichmäßig gehen – die Roller weichen aus.'], ['coin', 'Auf Märkten handeln ist üblich.'], ['droplet-off', 'Leitungswasser nicht trinken.']],
  ID: [['building-pavilion', 'Auf Bali in Tempeln Sarong tragen (oft ausleihbar).'], ['hand-stop', 'Mit der rechten Hand geben und essen.'], ['droplet-off', 'Leitungswasser nicht trinken.']],
  MA: [['coin', 'Auf Märkten handeln ist Teil der Kultur.'], ['moon', 'Im Ramadan tagsüber nicht in der Öffentlichkeit essen oder trinken.'], ['shirt', 'Schultern und Knie bedecken.']],
  EG: [['coin', 'Kleines Trinkgeld („Bakschisch“) wird überall erwartet – Kleingeld bereithalten.'], ['droplet-off', 'Leitungswasser nicht trinken.'], ['shirt', 'Schultern und Knie bedecken.']],
  IN: [['hand-stop', 'Mit der rechten Hand essen und geben.'], ['shoe', 'Schuhe vor Tempeln und Häusern ausziehen.'], ['droplet-off', 'Nur Wasser aus verschlossenen Flaschen trinken.']]
};
function renderTips(){
  const cc = state.country, list = TIPS[cc] || [];
  $('#tipCountry').textContent = dn.of(cc);
  const gen = [];
  if (!list.length) {
    if (ADAPTER.includes(cc)) gen.push(['plug', 'Andere Steckdosen als in Deutschland – Reisestecker-Adapter einpacken.']);
    if (TROPICAL.includes(cc)) gen.push(['droplet-off', 'Leitungswasser besser nicht trinken.']);
    gen.push(['info-circle', 'Die Reise- und Sicherheitshinweise des Auswärtigen Amts (unten bei „Notfall“) lohnen einen Blick.']);
  }
  $('#tipList').innerHTML = (list.length ? list : gen).map(([ic, t]) => `<div class="tip-it">${ti(ic)}<div>${esc(t)}</div></div>`).join('');
}

// ---------- Geld-Schnellrechner ----------
$('#calcBtn').onclick = async e => {
  const btn = e.currentTarget;
  closeModePicker();
  await loadRates();
  const local = COUNTRY_CUR[state.country] || 'USD', cur = local === 'EUR' ? 'USD' : local, rate = rates?.rates?.[cur];
  const menu = document.createElement('div');
  menu.className = 'mode-pick calc-pick'; menu.id = 'modePick';
  if (!rate) menu.innerHTML = `<div class="wp-h">Geld umrechnen</div><small>Noch kein Wechselkurs geladen – einmal mit Internet öffnen.</small>`;
  else {
    const q = ['JPY', 'KRW', 'VND', 'IDR', 'HUF', 'ISK'].includes(cur) ? [500, 1000, 3000, 10000] : [1, 5, 10, 50];
    menu.innerHTML = `<div class="wp-h">Geld umrechnen${local === 'EUR' ? ' (Euro-Land – hier Dollar)' : ''}</div>
      <div class="cr"><b>${cur}</b><input type="text" inputmode="decimal" class="c-loc" placeholder="0"></div>
      <div class="cr"><b>EUR</b><input type="text" inputmode="decimal" class="c-eur" placeholder="0"></div>
      <div class="quick">${q.map(v => `<button type="button" data-v="${v}">${v.toLocaleString(LOC)} ${cur}</button>`).join('')}</div>
      <small>1 € = ${rate.toLocaleString(LOC, { maximumFractionDigits: 3 })} ${cur} · Kurs vom ${rates.date ? dm(rates.date) : '?'} (EZB)${navigator.onLine ? '' : ' · offline'}</small>`;
  }
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(innerWidth - menu.offsetWidth - 8, r.left - 120)) + 'px';
  menu.style.top = (r.bottom + 6) + 'px';
  if (rate) {
    const L = menu.querySelector('.c-loc'), E = menu.querySelector('.c-eur');
    const fmt = (v, d) => Number.isFinite(v) ? v.toLocaleString(LOC, { maximumFractionDigits: d }) : '';
    L.oninput = () => { const v = parsePrice(L.value); E.value = v != null ? fmt(v / rate, 2) : ''; };
    E.oninput = () => { const v = parsePrice(E.value); L.value = v != null ? fmt(v * rate, ['JPY', 'KRW', 'VND', 'IDR'].includes(cur) ? 0 : 2) : ''; };
    menu.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { L.value = (+b.dataset.v).toLocaleString(LOC); L.oninput(); });
    setTimeout(() => L.focus(), 30);
  }
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
};

// ---------- Reise kopieren ----------
$('#dlgCopy').onclick = async () => {
  const t = dlgTrip; if (!t) return;
  const def = t.start ? addDaysIso(t.start, 364) : isoOf(new Date());
  const ans = prompt('Neue Reise – Startdatum (TT.MM.JJJJ):', def.split('-').reverse().join('.'));
  if (!ans) return;
  let start = null; const a = ans.trim();
  let m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(a); if (m) start = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a); if (m) start = a;
  if (!start || !isDate(start)) { toast('Bitte das Datum als TT.MM.JJJJ eingeben.', true); return; }
  const shift = t.start ? Math.round((new Date(start + 'T12:00') - new Date(t.start + 'T12:00')) / 864e5) : 0;
  const sh = d => d ? addDaysIso(d, shift) : d;
  const map = {}, nid = old => (map[old] ||= uid());
  const c = JSON.parse(JSON.stringify(t));
  Object.assign(c, { id: uid(), title: (t.title || tripTitle(t)).replace(/\s*\(Kopie\)$/, '') + ' (Kopie)', start, end: t.end ? sh(t.end) : '', updated: Date.now(), img: 0, journal: {}, calSent: null, settles: [], dlDone: {} });
  c.stops = (t.stops || []).map(s => { const x = { ...s, id: nid(s.id) }; delete x.visited; return x; });
  c.stays = (t.stays || []).map(y => { const x = { ...y, id: nid(y.id), from: sh(y.from), to: sh(y.to), booked: false }; delete x.cancelUntil; return x; });
  c.flights = (t.flights || []).map(f => ({ ...f, id: nid(f.id), date: sh(f.date), code: '' }));
  c.packing = (t.packing || []).map(p => ({ ...p, id: uid(), done: false }));
  c.ideas = (t.ideas || []).map(i => ({ ...i, id: uid(), done: false }));
  c.collect = (t.collect || []).map(x => { const y = { ...x, id: uid(), done: false, date: '' }; delete y.photo; if (x.stopId) y.stopId = map[x.stopId]; return y; });
  c.deadlines = (t.deadlines || []).map(d => ({ ...d, id: uid(), date: sh(d.date), done: false }));
  c.notes = (t.notes || []).map(n => ({ ...n, id: uid() }));
  c.budget = { ...(t.budget || {}), items: [] };
  const clean = cleanTrip(c); if (!clean) { toast('Kopieren hat nicht geklappt.', true); return; }
  clean.updated = Date.now();
  trips.push(clean);
  try { const b = await idb.get(t.id); if (b) { await setTripImage(clean.id, b); clean.img = Date.now(); setImgHave(clean.id, clean.img); } } catch {}
  save(clean); closeDialog(); renderHome();
  toast(`„${tripTitle(clean)}“ angelegt – Stopps, Unterkünfte, Flüge, Packliste und Notizen übernommen.`, false, { label: 'Öffnen', fn: () => openTrip(clean.id) });
};

// ---------- Postkarte aus einem Foto ----------
// Foto + „Grüße aus …“ + Datum + Briefmarke + Poststempel → JPEG zum Teilen (WhatsApp …) oder Speichern
function loadImg(src){ return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function makePostcard(src, { place, date, greeting, cc }){
  const W = 1600, H = 1067, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = await loadImg(src);
  try { await document.fonts.load('italic 500 90px "Playfair Display"'); } catch {}
  // Foto randlos (zuschneiden)
  const k = Math.max(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
  g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  // Verlauf unten für die Schrift
  const gr = g.createLinearGradient(0, H * .5, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.72)');
  g.fillStyle = gr; g.fillRect(0, H * .5, W, H * .5);
  // Rahmen
  g.strokeStyle = '#fffaf0'; g.lineWidth = 26; g.strokeRect(13, 13, W - 26, H - 26);
  // Gruß
  g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18;
  g.font = 'italic 500 96px "Playfair Display", Georgia, serif'; g.textBaseline = 'alphabetic';
  const lines = String(greeting || '').split('\n').slice(0, 2);
  lines.forEach((l, i) => g.fillText(l, 70, H - 120 - (lines.length - 1 - i) * 100));
  g.font = '500 34px Inter, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.9)';
  g.fillText([place, date].filter(Boolean).join('  ·  '), 74, H - 62);
  g.shadowBlur = 0;
  // Briefmarke oben rechts (gezackter Rand)
  const sx = W - 250, sy = 60, sw = 170, sh = 210;
  g.save(); g.translate(sx + sw / 2, sy + sh / 2); g.rotate(.05); g.translate(-sw / 2, -sh / 2);
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, sw, sh);
  g.fillStyle = 'rgba(0,0,0,0)'; g.globalCompositeOperation = 'destination-out';
  for (let x = 0; x <= sw; x += 17) { [0, sh].forEach(y => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }); }
  for (let y = 0; y <= sh; y += 17) { [0, sw].forEach(x => { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }); }
  g.globalCompositeOperation = 'source-over';
  const ig = g.createLinearGradient(0, 0, 0, sh); ig.addColorStop(0, '#d4b06a'); ig.addColorStop(1, '#8a5a1e');
  g.fillStyle = ig; g.fillRect(14, 14, sw - 28, sh - 60);
  g.fillStyle = '#fff'; g.font = '700 54px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(cc || '✈', sw / 2, 100);
  g.font = '600 15px Inter, system-ui, sans-serif'; g.fillText('REISEPLANER', sw / 2, 135);
  g.fillStyle = '#5a3d12'; g.font = '700 22px Inter, system-ui, sans-serif'; g.fillText(new Date(date ? date.split('.').reverse().join('-') : Date.now()).getFullYear() || '', sw / 2, sh - 20);
  g.restore();
  // Poststempel (Kreis mit Wellen)
  g.save(); g.strokeStyle = 'rgba(20,20,40,.55)'; g.fillStyle = 'rgba(20,20,40,.55)'; g.lineWidth = 4;
  const px = W - 300, py = 270, r = 78;
  g.beginPath(); g.arc(px, py, r, 0, 7); g.stroke(); g.beginPath(); g.arc(px, py, r - 12, 0, 7); g.stroke();
  g.textAlign = 'center'; g.font = '700 22px Inter, system-ui, sans-serif'; g.fillText((place || '').toUpperCase().slice(0, 12), px, py - 6);
  g.font = '600 20px Inter, system-ui, sans-serif'; g.fillText(date || '', px, py + 22);
  for (let i = 0; i < 4; i++) { g.beginPath(); for (let x = 0; x <= 230; x += 4) g.lineTo(px + r + 10 + x, py - 30 + i * 20 + Math.sin(x / 14) * 6); g.stroke(); }
  g.restore();
  return new Promise(res => c.toBlob(res, 'image/jpeg', .9));
}
async function postcardFlow(src, { place, date }){
  const greeting = prompt('Text auf der Postkarte (Zeilenumbruch mit „/“):', `Grüße aus ${place || tripTitle(state)}!`);
  if (greeting == null) return;
  toast('Postkarte wird erstellt …');
  let blob;
  try { blob = await makePostcard(src, { place, date, greeting: greeting.replace(/\s*\/\s*/g, '\n'), cc: state.country }); }
  catch { toast('Die Postkarte konnte nicht erstellt werden.', true); return; }
  const name = `Postkarte-${fileName(place || tripTitle(state))}.jpg`, file = new File([blob], name, { type: 'image/jpeg' });
  const u = URL.createObjectURL(blob);
  openBig(`<img src="${u}" alt="Postkarte"><div style="display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">
    ${navigator.canShare?.({ files: [file] }) ? `<button type="button" class="btn" id="pcShare" style="background:#111;color:#fff">${ti('share')} Teilen (WhatsApp …)</button>` : ''}
    <a class="btn" href="${u}" download="${esc(name)}" style="background:#111;color:#fff">${ti('download')} Speichern</a></div>`);
  $('#pcShare')?.addEventListener('click', async () => { try { await navigator.share({ files: [file], title: 'Postkarte', text: greeting.replace(/\s*\/\s*/g, ' ') }); } catch {} });
}
$('#phCard').onclick = async () => {
  if (!phView) return;
  const it = phView.items[phView.k], ph = phRef(it), u = await photoUrl(ph.id); if (!u) return;
  const n = days().length, i = state.start ? nightsBetween(state.start, it.date) + 1 : 0;
  let place = '';
  const near = ph.lat != null ? state.stops.slice().sort((a, b) => airDist(a, ph) - airDist(b, ph))[0] : (i >= 1 && i <= n ? dayPlace(i, n) : null);
  if (near) place = cityOf(near) || near.name;
  postcardFlow(u, { place, date: new Date(it.date + 'T12:00').toLocaleDateString(LOC) });
};
$('#colCard').onclick = async () => {
  const id = colPhotoNew ? null : colPhoto; let u = null;
  if (colPhotoNew) u = URL.createObjectURL(colPhotoNew.blob); else if (id) u = await photoUrl(id);
  if (!u) { toast('Zuerst ein Foto hinzufügen.', true); return; }
  const d = $('#colDate').value;
  postcardFlow(u, { place: colLoc?.place || $('#colName').value.trim(), date: d ? new Date(d + 'T12:00').toLocaleDateString(LOC) : '' });
};

// ---------- Fotobuch (Druck/PDF im Fotobuch-Layout) ----------
async function buildPhotobook(t){
  const ds = days(), n = ds.length, route = routed(), cover = await tripImage(t.id), T = { km: Math.round(tripKm(t)) };
  const photosOf = async list => { const out = []; for (const p of list) { const u = await photoUrl(p.id); if (u) out.push({ u, cap: p.caption || '' }); } return out; };
  let pages = `<section class="pb-cover">${cover ? `<img class="cv" src="${cover}" alt="">` : ''}<div class="cv-t"><div class="k">${esc(dn.of(t.country))}</div><h1>${esc(tripTitle(t))}</h1><p>${esc(rangeShort(t))}${n ? ` · ${n} Tage` : ''} · ${route.length} Orte · ${T.km.toLocaleString(LOC)} km</p></div></section>`;
  if (route.length > 1) pages += `<section class="pb-page"><h2>Unsere Route</h2>${routeSketch(route, n)}<ol class="pb-route">${route.map(s => `<li>${esc(s.name)}${s.local || s.localMt ? ` <small>${esc(s.local || s.localMt)}</small>` : ''}</li>`).join('')}</ol></section>`;
  for (const d of ds) {
    const date = addDaysIso(t.start, d.i - 1), e = journal()[date] || {}, stops = route.filter(s => effDay(s, n) === d.i);
    const ph = await photosOf(e.photos || []), cols = (t.collect || []).filter(c => c.done && c.date === date);
    if (!ph.length && !e.text?.trim() && !cols.length) continue;
    const p = dayPlace(d.i, n), wxe = p && wxCache[wxKey(p, date)], w = wxe && wxText(wxe);
    const big = ph[0], rest = ph.slice(1, 7);
    pages += `<section class="pb-page"><div class="pb-day"><span class="no">Tag ${d.i}</span><span>${new Date(date + 'T12:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>${w ? `<span>${w.icon} ${esc(w.main)}</span>` : ''} ${e.mood || ''}</div>
      ${stops.length ? `<h2>${esc(stops.map(s => s.name).slice(0, 4).join(' · '))}</h2>` : ''}
      ${big ? `<figure class="pb-big"><img src="${big.u}" alt="">${big.cap ? `<figcaption>${esc(big.cap)}</figcaption>` : ''}</figure>` : ''}
      ${e.text?.trim() ? `<div class="pb-text">${e.text.trim().split(/\n{2,}/).map(x => `<p>${esc(x).replace(/\n/g, '<br>')}</p>`).join('')}</div>` : ''}
      ${rest.length ? `<div class="pb-grid g${Math.min(rest.length, 3)}">${rest.map(x => `<figure><img src="${x.u}" alt="">${x.cap ? `<figcaption>${esc(x.cap)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
      ${cols.length ? `<div class="pb-stamps">${(await Promise.all(cols.map(async c => { const u = c.photo ? await photoUrl(c.photo) : null; return `<div class="st">${u ? `<img src="${u}" alt="">` : `<div class="ph">✓</div>`}<span>${esc(c.name)}</span></div>`; }))).join('')}</div>` : ''}
    </section>`;
  }
  const allCol = (t.collect || []).filter(c => c.done);
  if (allCol.length) {
    const cards = await Promise.all(allCol.map(async c => { const u = c.photo ? await photoUrl(c.photo) : null; return `<div class="st">${u ? `<img src="${u}" alt="">` : `<div class="ph">✓</div>`}<span>${esc(c.name)}</span><small>${esc(COLLECT_KINDS[c.kind]?.label || '')}${c.date ? ' · ' + dm(c.date) : ''}</small></div>`; }));
    pages += `<section class="pb-page"><h2>Unser Stempelheft</h2><div class="pb-stamps big">${cards.join('')}</div></section>`;
  }
  pages += `<section class="pb-page pb-end"><h2>${esc(tripTitle(t))}</h2><p>${n || '–'} Tage · ${route.length} Orte · ${T.km.toLocaleString(LOC)} km · ${Object.values(t.journal || {}).reduce((a, e) => a + (e.photos?.length || 0), 0)} Fotos${allCol.length ? ` · ${allCol.length} gesammelt` : ''}</p><p class="small">Erstellt mit dem Reiseplaner</p></section>`;
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fotobuch – ${esc(tripTitle(t))}</title>
<style>
@page{size:A4;margin:0}
*{box-sizing:border-box}body{margin:0;background:#e9e4da;font-family:Georgia,'Playfair Display',serif;color:#2a2418}
.bar{position:sticky;top:0;z-index:5;background:#2a2418;color:#fff;padding:8px 14px;display:flex;gap:8px;justify-content:flex-end;font-family:system-ui,sans-serif}
.bar button{font:inherit;padding:7px 14px;border-radius:999px;border:0;cursor:pointer}.bar .p{background:#d4b06a}
section{width:210mm;height:297mm;margin:12px auto;background:#fffdf8;box-shadow:0 6px 24px rgba(0,0,0,.18);position:relative;overflow:hidden;page-break-after:always;break-after:page;padding:18mm 16mm}
.pb-cover{padding:0;background:#1b1510;color:#fff}.pb-cover .cv{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.88}
.cv-t{position:absolute;left:0;right:0;bottom:0;padding:60mm 18mm 22mm;background:linear-gradient(transparent,rgba(0,0,0,.75))}
.cv-t .k{font-family:system-ui,sans-serif;letter-spacing:.3em;text-transform:uppercase;font-size:12px;color:#ecd29a}.cv-t h1{font-size:54px;font-weight:500;margin:6px 0}.cv-t p{font-size:16px;margin:0;opacity:.9}
h2{font-weight:500;font-size:26px;margin:4px 0 10px}
.pb-day{font-family:system-ui,sans-serif;font-size:12px;color:#8a6420;display:flex;gap:12px;flex-wrap:wrap;text-transform:uppercase;letter-spacing:.08em}.pb-day .no{font-weight:700}
.pb-big{margin:0}.pb-big img{width:100%;height:105mm;object-fit:cover;border-radius:4px;display:block}
figcaption{font-style:italic;font-size:12px;color:#6d6250;margin-top:3px}
.pb-text{font-size:14.5px;line-height:1.65;margin:8px 0;columns:1}.pb-text p{margin:0 0 6px}
.pb-grid{display:grid;gap:4mm;margin-top:4mm}.pb-grid.g1{grid-template-columns:1fr}.pb-grid.g2{grid-template-columns:1fr 1fr}.pb-grid.g3{grid-template-columns:1fr 1fr 1fr}
.pb-grid figure{margin:0}.pb-grid img{width:100%;height:42mm;object-fit:cover;border-radius:3px;display:block}
.pb-stamps{display:flex;gap:5mm;flex-wrap:wrap;margin-top:5mm}.pb-stamps .st{width:30mm;text-align:center;font-family:system-ui,sans-serif;font-size:10px;position:relative}
.pb-stamps.big .st{width:40mm}.pb-stamps img,.pb-stamps .ph{width:100%;aspect-ratio:1;object-fit:cover;border:4px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.25);transform:rotate(-3deg);display:grid;place-items:center;background:#f3ead6;color:#c62f3e;font-size:26px}
.pb-stamps .st:nth-child(2n) img,.pb-stamps .st:nth-child(2n) .ph{transform:rotate(3deg)}.pb-stamps small{display:block;color:#8a7a5a}
.sketch{width:100%;height:auto}.pb-route{columns:2;font-size:13px;line-height:1.6}.pb-route small{color:#8a7a5a}
.pb-end{display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}.pb-end .small{font-family:system-ui,sans-serif;font-size:11px;color:#8a7a5a}
@media print{body{background:#fff}.bar{display:none}section{margin:0;box-shadow:none}}
</style></head><body><div class="bar"><button onclick="close()">Schließen</button><button class="p" onclick="print()">Drucken / als PDF speichern</button></div>${pages}</body></html>`;
}

// ---------- Weltkarte der Sammlung ----------
let wmap = null, wLayer = null, wFilter = '';
function openWorldMap(){
  $('#wmDlg').hidden = false;
  setTimeout(() => {
    if (!wmap) {
      wmap = L.map('wmMap', { worldCopyJump: true }).setView([30, 20], 2);
      L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', { maxZoom: 18, crossOrigin: true, attribution: OSM_ATTR }).addTo(wmap);
      compactAttr(wmap);
      wLayer = L.layerGroup().addTo(wmap);
    }
    wmap.invalidateSize(); renderWorldMap(true);
  }, 50);
}
function renderWorldMap(fit){
  const all = trips.flatMap(t => (t.collect || []).filter(c => c.lat != null).map(c => ({ c, t })));
  const kinds = [...new Set(all.map(x => x.c.kind))];
  $('#wmFilter').innerHTML = `<button type="button" data-k="" class="${wFilter ? '' : 'on'}">Alle (${all.length})</button>` + kinds.map(k => `<button type="button" data-k="${k}" class="${wFilter === k ? 'on' : ''}">${ti(COLLECT_KINDS[k]?.icon || 'star')} ${COLLECT_KINDS[k]?.label || k} (${all.filter(x => x.c.kind === k).length})</button>`).join('');
  $('#wmFilter').querySelectorAll('button').forEach(b => b.onclick = () => { wFilter = b.dataset.k; renderWorldMap(true); });
  const shown = all.filter(x => !wFilter || x.c.kind === wFilter);
  $('#wmSum').textContent = `${shown.filter(x => x.c.done).length} gesammelt · ${shown.filter(x => !x.c.done).length} offen`;
  wLayer.clearLayers();
  shown.forEach(({ c, t }) => {
    const m = L.marker([c.lat, c.lon], { icon: L.divIcon({ className: '', iconSize: [30, 30], iconAnchor: [15, 15], html: `<div class="colpin${c.done ? '' : ' open'}">${ti(colIcon(c))}</div>` }) }).addTo(wLayer);
    m.bindPopup(`<b>${esc(c.name)}</b><br><small>${esc(COLLECT_KINDS[c.kind]?.label || '')} · ${esc(tripTitle(t))}${c.done ? (c.date ? ' · ' + dm(c.date) : ' · gesammelt') : ' · noch offen'}</small><div class="wm-ph"></div>`);
    m.on('popupopen', async () => { if (!c.photo) return; const u = await photoUrl(c.photo); const el = m.getPopup().getElement()?.querySelector('.wm-ph'); if (u && el) el.innerHTML = `<img src="${u}" alt="" style="width:160px;border-radius:8px;margin-top:6px">`; });
  });
  if (fit && shown.length) wmap.fitBounds(L.latLngBounds(shown.map(x => [x.c.lat, x.c.lon])).pad(.3), { maxZoom: 14 });
  if (!shown.length) $('#wmSum').textContent = 'Noch keine Sammel-Einträge mit Ort.';
}
$('#wmClose').onclick = () => { $('#wmDlg').hidden = true; };

// ---------- Schnellstart (Kurzbefehle am App-Symbol) ----------
function handleShortcut(go){
  if (!go) return;
  const t = shareTrip();
  if (!t) { toast('Leg zuerst eine Reise an.'); return; }
  openTrip(t.id);
  setTimeout(() => {
    if (go === 'today') { showPane('plan'); if (!tripDayToday(t)) toast('Heute läuft keine Reise – hier ist deine nächste.'); }
    if (go === 'note') { showPane('notes'); $('#ntNew').click(); }
    if (go === 'remember') { showPane('ideas'); $('#idText').focus(); }
    if (go === 'near') { showPane('plan'); startNear(); }
    if (go === 'collect') { showPane('collect'); openCollect(null); }
  }, 300);
}

// ---------- Reise-Check vor Abflug (Ampel) ----------
// Prüft, was vor der Reise noch fehlt. Das Ablaufdatum des Passes bleibt nur auf diesem Gerät (persönliche Angabe).
const PASS_KEY = 'reiseplaner.passExp';
function tripChecks(){
  const out = [], add = (lvl, icon, title, sub, go) => out.push({ lvl, icon, title, sub, go });
  const st = state.start, en = state.end, nl = nightList(), n = days().length;
  if (!st || !en) { add('bad', 'calendar-off', 'Kein Reisezeitraum eingetragen', 'Ohne Datum lassen sich Unterkünfte, Fristen und Flüge nicht prüfen', () => openDialog(state)); return out; }
  // Unterkünfte
  const miss = nl.filter(x => !x.stays.length), dbl = nl.filter(x => x.stays.length > 1);
  const open = (state.stays || []).filter(y => !y.booked && y.to > st && y.from < en);
  if (miss.length) add('bad', 'bed-off', `${miss.length} ${miss.length === 1 ? 'Nacht' : 'Nächte'} ohne Unterkunft`, miss.slice(0, 4).map(x => dm(x.date)).join(', ') + (miss.length > 4 ? ' …' : ''), () => showPane('stays'));
  if (dbl.length) add('warn', 'bed', `${dbl.length} ${dbl.length === 1 ? 'Nacht' : 'Nächte'} doppelt belegt`, dbl.slice(0, 4).map(x => dm(x.date)).join(', '), () => showPane('stays'));
  if (open.length) add('warn', 'bed', `${open.length} ${open.length === 1 ? 'Unterkunft' : 'Unterkünfte'} noch nicht gebucht`, open.slice(0, 3).map(y => y.name).join(', '), () => showPane('stays'));
  if (!miss.length && !dbl.length && !open.length && nl.length) add('ok', 'bed', `Alle ${nl.length} Nächte gebucht`, '', () => showPane('stays'));
  // Flüge
  const fl = state.flights || [];
  if (!fl.length) add('info', 'plane-off', 'Keine Flüge eingetragen', 'Nur wichtig, wenn ihr fliegt – Tipp: Buchungsbestätigung einfügen', () => showPane('flight'));
  else {
    const noCode = fl.filter(f => !f.code), noTime = fl.filter(f => !f.date || !f.dep);
    if (noTime.length) add('warn', 'plane', `${noTime.length} ${noTime.length === 1 ? 'Flug' : 'Flüge'} ohne Datum oder Abflugzeit`, noTime.map(flightTitle).slice(0, 2).join(', '), () => showPane('flight'));
    if (noCode.length) add('warn', 'ticket', `${noCode.length} ${noCode.length === 1 ? 'Flug' : 'Flüge'} ohne Buchungscode`, 'Den braucht ihr für den Online-Check-in', () => showPane('flight'));
    if (!noCode.length && !noTime.length) add('ok', 'plane', `${fl.length} ${fl.length === 1 ? 'Flug' : 'Flüge'} vollständig`, '', () => showPane('flight'));
  }
  // Ausweis
  const idOk = ID_CARD.includes(state.country), exp = localStorage.getItem(PASS_KEY) || '';
  const need = idOk ? en : addDaysIso(en, 183);
  const doc = idOk ? 'Personalausweis oder Reisepass' : 'Reisepass';
  if (!exp) add('warn', 'id', `${doc}: Ablaufdatum eintragen`, idOk ? 'Muss bis zur Rückkehr gültig sein' : 'Muss meist noch 6 Monate nach der Rückkehr gültig sein', () => showInfo('chkSec', '#chkPass'));
  else if (exp < en) add('bad', 'id', `${doc} läuft während der Reise ab`, `gültig bis ${dm(exp)}.${exp.slice(0, 4)} – rechtzeitig neu beantragen`, () => showInfo('chkSec', '#chkPass'));
  else if (exp < need) add('bad', 'id', 'Reisepass weniger als 6 Monate nach Rückkehr gültig', `gültig bis ${dm(exp)}.${exp.slice(0, 4)} – ${dn.of(state.country)} kann die Einreise verweigern`, () => showInfo('chkSec', '#chkPass'));
  else add('ok', 'id', `${doc} gültig`, `bis ${dm(exp)}.${exp.slice(0, 4)}`, () => showInfo('chkSec', '#chkPass'));
  // Fristen
  const dl = deadlines().filter(x => !x.done), over = dl.filter(x => daysUntil(x.date) < 0), soon = dl.filter(x => daysUntil(x.date) >= 0 && daysUntil(x.date) <= 7);
  if (over.length) add('bad', 'alarm', `${over.length} ${over.length === 1 ? 'Frist' : 'Fristen'} überfällig`, over.slice(0, 2).map(x => x.title).join(' · '), () => showInfo('dlSec'));
  if (soon.length) add('warn', 'alarm', `${soon.length} ${soon.length === 1 ? 'Frist' : 'Fristen'} in den nächsten 7 Tagen`, soon.slice(0, 2).map(x => x.title).join(' · '), () => showInfo('dlSec'));
  if (!over.length && !soon.length && deadlines().length) add('ok', 'alarm', 'Keine dringenden Fristen', `${dl.length} offen, alle mit Zeit`, () => showInfo('dlSec'));
  // Packliste
  const pk = state.packing || [], pOpen = pk.filter(p => !p.done).length, toGo = daysUntil(st);
  if (!pk.length) add(toGo <= 14 ? 'warn' : 'info', 'luggage', 'Packliste ist noch leer', 'Vorlagen machen das in Sekunden', () => showPane('pack'));
  else if (pOpen) add(toGo <= 2 ? 'warn' : 'info', 'luggage', `${pOpen} von ${pk.length} Dingen noch nicht gepackt`, toGo > 2 ? `noch ${toGo} Tage Zeit` : 'die Reise beginnt bald', () => showPane('pack'));
  else add('ok', 'luggage', 'Alles gepackt', '', () => showPane('pack'));
  // Tagesplan
  const empty = days().filter(d => !state.stops.some(s => effDay(s, n) === d.i));
  if (empty.length && empty.length < n) add('info', 'route', `${empty.length} ${empty.length === 1 ? 'Tag' : 'Tage'} noch ohne Programm`, empty.slice(0, 5).map(d => (LANG === 'en' ? 'Day ' : 'Tag ') + d.i).join(', '), () => showPane('plan'));
  // Budget
  const b = budgetOf(state), spent = budgetSpent();
  if (b.total && spent > b.total) add('warn', 'pig-money', 'Budget überschritten', `${fmtEur(spent)} von ${fmtEur(b.total)}`, () => showPane('budget'));
  // Notfall & Sicherung
  const sos = sosData();
  if (!sos.ins && !sos.insTel) add('warn', 'first-aid-kit', 'Notfall-Angaben fehlen', 'Versicherung und Notfall-Kontakt eintragen – nur auf diesem Gerät', () => showInfo('sosSec'));
  if (!sync.url) add('warn', 'cloud-off', 'Keine Sicherung bei Google Drive', 'Bei Verlust des Handys wären Plan und Fotos weg', () => toast('Google Drive verbindest du auf dem Startbildschirm über das Menü.'));
  return out;
}
const CHK_ORDER = { bad: 0, warn: 1, info: 2, ok: 3 };
function renderChecks(){
  if (!state || !$('#chkList')) return;
  const list = tripChecks().sort((a, b) => CHK_ORDER[a.lvl] - CHK_ORDER[b.lvl]);
  const bad = list.filter(x => x.lvl === 'bad').length, warn = list.filter(x => x.lvl === 'warn').length;
  const lvl = bad ? 'bad' : warn ? 'warn' : 'ok', toGo = state.start ? daysUntil(state.start) : null;
  $('#chkHead').className = 'chk-head ' + lvl;
  $('#chkHead').innerHTML = `<span class="lamp"><i class="r"></i><i class="y"></i><i class="g"></i></span><div><b>${bad ? `${bad} ${bad === 1 ? 'Sache fehlt' : 'Sachen fehlen'}` : warn ? `Fast fertig – ${warn} ${warn === 1 ? 'Hinweis' : 'Hinweise'}` : 'Alles bereit für die Reise!'}</b>
    <small>${toGo == null ? '' : toGo > 1 ? `noch ${toGo} Tage bis zur Abreise` : toGo === 1 ? 'morgen geht es los' : toGo === 0 ? 'heute geht es los' : 'die Reise läuft'}</small></div>`;
  $('#chkSum').textContent = bad || warn ? `${bad + warn} offen` : '';
  const box = $('#chkList'); box.innerHTML = '';
  list.forEach(x => {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'chk-it ' + x.lvl;
    el.innerHTML = `<i class="dot"></i>${ti(x.icon)}<span class="tx"><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span>${ti('chevron-right')}`;
    el.onclick = () => x.go?.();
    box.appendChild(el);
  });
  if (document.activeElement !== $('#chkPass')) $('#chkPass').value = localStorage.getItem(PASS_KEY) || '';
}
$('#chkPass').addEventListener('change', e => { if (e.target.value) localStorage.setItem(PASS_KEY, e.target.value); else localStorage.removeItem(PASS_KEY); renderChecks(); });

// ---------- Buchungsbestätigung einfügen ----------
// Text einer Bestätigungs-Mail (Booking, Airbnb, Fluggesellschaft …) einfügen → Flüge und Unterkünfte werden erkannt.
// Alles passiert auf dem Gerät, der Text wird nirgendwohin geschickt.
const BK_MONTHS = { jan: 1, januar: 1, january: 1, feb: 2, februar: 2, february: 2, mär: 3, märz: 3, maerz: 3, mar: 3, march: 3, apr: 4, april: 4, mai: 5, may: 5, jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, oct: 10, october: 10, nov: 11, november: 11, dez: 12, dezember: 12, dec: 12, december: 12 };
const AIRLINES = { LH: 'Lufthansa', EW: 'Eurowings', DE: 'Condor', NH: 'ANA', JL: 'Japan Airlines', EK: 'Emirates', QR: 'Qatar Airways', TK: 'Turkish Airlines', KL: 'KLM', AF: 'Air France',
  LX: 'Swiss', OS: 'Austrian', FR: 'Ryanair', U2: 'easyJet', BA: 'British Airways', UA: 'United', DL: 'Delta', AA: 'American Airlines', SQ: 'Singapore Airlines', CX: 'Cathay Pacific',
  TG: 'Thai Airways', AY: 'Finnair', IB: 'Iberia', AZ: 'ITA Airways', VY: 'Vueling', W6: 'Wizz Air', X3: 'TUIfly', EY: 'Etihad', KE: 'Korean Air', OZ: 'Asiana', CA: 'Air China',
  MU: 'China Eastern', SK: 'SAS', TP: 'TAP', LO: 'LOT', SN: 'Brussels Airlines', A3: 'Aegean', PC: 'Pegasus', HV: 'Transavia', MM: 'Peach', GK: 'Jetstar Japan', BR: 'EVA Air', CI: 'China Airlines', VN: 'Vietnam Airlines' };
const NOT_AP = new Set('EUR USD JPY GBP CHF CNY KRW THB AUD CAD MEZ CET CEST UTC GMT PNR PDF APP VAT MWST UHR PER NUR TAX FEE DAY THE AND FOR VIA NON OUT AUS DEN DER DIE DAS UND MIT VON BIS ZUM ZUR'.split(' '));
function bkYear(m, d){
  const base = state.start ? +state.start.slice(0, 4) : new Date().getFullYear();
  if (state.start) { const iso = `${base}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (iso < addDaysIso(state.start, -200)) return base + 1; }
  return base;
}
function bkIso(y, m, d){
  y = +y; m = +m; d = +d; if (y < 100) y += 2000;
  if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31 && y >= 2000 && y < 2100)) return null;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isoOf(new Date(iso + 'T12:00')) === iso ? iso : null;
}
// Alle Datumsangaben mit Position; „mask“ ersetzt sie durch Leerzeichen (damit 12.05. nicht als Uhrzeit gilt)
function bkDates(text){
  const out = [], mon = w => BK_MONTHS[String(w).toLowerCase().replace(/\.$/, '')];
  const push = (m, iso) => { if (iso && !out.some(o => m.index < o.end && m.index + m[0].length > o.idx)) out.push({ iso, idx: m.index, end: m.index + m[0].length }); };
  const R = [
    [/\b(\d{4})-(\d{2})-(\d{2})\b/g, m => bkIso(m[1], m[2], m[3])],
    [/\b(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4}|\d{2})\b/g, m => bkIso(m[3], m[2], m[1])],
    [/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, m => bkIso(m[3], m[2], m[1])],
    [/\b(\d{1,2})\.?\s+([A-Za-zÄäÖöÜü]{3,9})\.?,?\s+(\d{4})\b/g, m => mon(m[2]) && bkIso(m[3], mon(m[2]), m[1])],
    [/\b([A-Za-zÄäÖöÜü]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})\b/g, m => mon(m[1]) && bkIso(m[3], mon(m[1]), m[2])],
    [/\b(\d{1,2})([A-Z]{3})(\d{2,4})?\b/g, m => mon(m[2]) && bkIso(m[3] || bkYear(mon(m[2]), m[1]), mon(m[2]), m[1])],
    [/\b(\d{1,2})\.?\s+([A-Za-zÄäÖöÜü]{3,9})\b\.?/g, m => mon(m[2]) && bkIso(bkYear(mon(m[2]), m[1]), mon(m[2]), m[1])],
    [/\b(\d{1,2})\.(\d{1,2})\.(?!\d)/g, m => +m[2] <= 12 && bkIso(bkYear(m[2], m[1]), m[2], m[1])]
  ];
  for (const [re, f] of R) for (const m of text.matchAll(re)) push(m, f(m));
  return out.sort((a, b) => a.idx - b.idx);
}
const bkMask = (text, ds) => { let s = text; ds.forEach(d => { s = s.slice(0, d.idx) + ' '.repeat(d.end - d.idx) + s.slice(d.end); }); return s; };
function bkTimes(masked){
  const out = [];
  for (const m of masked.matchAll(/\b([01]?\d|2[0-3])(?::([0-5]\d)|\.([0-5]\d)(?=\s*Uhr)|\s?h\s?([0-5]\d))\s*(am|pm|AM|PM)?/g)) {
    let h = +m[1]; const mi = m[2] || m[3] || m[4], ap = (m[5] || '').toLowerCase();
    if (ap === 'pm' && h < 12) h += 12; if (ap === 'am' && h === 12) h = 0;
    out.push({ t: `${String(h).padStart(2, '0')}:${mi}`, idx: m.index });
  }
  return out;
}
function bkPrice(text){
  const m = /(gesamt(?:preis|betrag|summe)?|total(?: price| amount| paid)?|endpreis|summe|preis|betrag|bezahlt|price|amount paid)\s*(?:\([^)]*\))?\s*:?\s*(?:(EUR|USD|JPY|GBP|CHF|€|\$|¥|£)\s*)?(\d{1,3}(?:[.,' ]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(EUR|USD|JPY|GBP|CHF|€|\$|¥|£)?/i.exec(text);
  if (!m) return null;
  const sym = { '€': 'EUR', '$': 'USD', '¥': 'JPY', '£': 'GBP' }, cur = sym[m[2] || m[4]] || (m[2] || m[4] || 'EUR').toUpperCase();
  let raw = m[3].replace(/\s|'/g, '');
  if (/[.,]\d{1,2}$/.test(raw)) raw = raw.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'); else raw = raw.replace(/[.,]/g, '');
  const amt = parseFloat(raw); return Number.isFinite(amt) && amt > 0 ? { amt, cur } : null;
}
const bkCode = text => /(?:buchungs(?:code|nummer|referenz|-?nr\.?)|reservierungs(?:code|nummer)|bestätigungs(?:nummer|code)|booking (?:reference|code|number|id)|confirmation (?:number|code)|record locator|pnr|filekey|reservation (?:code|number))\s*[:#.]?\s*([A-Z0-9][A-Z0-9.-]{4,14})/i.exec(text)?.[1].replace(/[.-]$/, '').toUpperCase() || '';
function bkFlights(text){
  const ds = bkDates(text), masked = bkMask(text, ds), times = bkTimes(masked);
  const flightish = /\b(flug|flight|abflug|departure|boarding|gate|airline|flughafen|airport|sitzplatz|seat|e-?ticket)\b/i.test(text);
  const aps = [...masked.matchAll(/\(([A-Z]{3})\)|\b([A-Z]{3})\b(?=\s*(?:-|–|→|->|>|nach|to|\d{1,2}:\d{2}|\n))|(?<=(?:-|–|→|->|>|nach|to)\s*)\b([A-Z]{3})\b/g)]
    .map(m => ({ code: m[1] || m[2] || m[3], idx: m.index })).filter(a => !NOT_AP.has(a.code));
  const nums = [];
  for (const m of masked.matchAll(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z])\s?(\d{1,4})\b(?![.,:]\d)/g)) {
    if (!flightish && !AIRLINES[m[1]]) continue;
    if (!AIRLINES[m[1]] && !/[A-Z]/.test(m[1])) continue;
    const no = m[1] + ' ' + m[2];
    if (!nums.some(x => x.no === no && Math.abs(x.idx - m.index) < 400)) nums.push({ no, air: AIRLINES[m[1]] || '', idx: m.index });
  }
  return nums.map((f, k) => {
    const lo = k ? nums[k - 1].idx + 8 : 0, hi = nums[k + 1]?.idx ?? text.length;
    const from = Math.max(lo, f.idx - 220), to = Math.min(hi, f.idx + 420);
    const near = arr => arr.filter(x => x.idx >= from && x.idx < to).sort((a, b) => Math.abs(a.idx - f.idx) - Math.abs(b.idx - f.idx));
    // Flughäfen/Zeiten stehen meist NACH der Flugnummer – nur wenn dort zu wenig steht, davor suchen
    const two = arr => { const aft = arr.filter(x => x.idx >= f.idx && x.idx < hi), bef = arr.filter(x => x.idx < f.idx && x.idx >= from);
      const pick = aft.slice(0, 2); return pick.length < 2 ? [...bef.slice(-(2 - pick.length)), ...pick] : pick; };
    const d = near(ds)[0], ap = two(aps), tm = two(times);
    return { type: 'flight', no: f.no, air: f.air, date: d?.iso || '', from: ap[0]?.code || '', to: ap[1]?.code || '', dep: tm[0]?.t || '', arr: tm[1]?.t || '' };
  }).filter((f, k, a) => a.findIndex(x => x.no === f.no && x.date === f.date) === k);
}
function bkStay(text){
  const ds = bkDates(text);
  const after = re => { const m = re.exec(text); if (!m) return null; return ds.find(d => d.idx >= m.index && d.idx < m.index + m[0].length + 90)?.iso || null; };
  const from = after(/check-?in|anreise|ankunft|arrival|einchecken/i), to = after(/check-?out|abreise|departure|auschecken/i);
  if (!from || !to || to <= from) return null;
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);
  let name = '';
  const lab = lines.findIndex(l => /^(unterkunft|hotel|property|ihre unterkunft|your (?:property|stay)|unterkunftsname|accommodation)\s*:?\s*$/i.test(l));
  if (lab >= 0) name = lines[lab + 1] || '';
  if (!name) name = (/^(?:unterkunft|hotel|property|accommodation)\s*:\s*(.+)$/im.exec(text)?.[1]) || '';
  if (!name) name = lines.find(l => l.length < 90 && /\b(hotel|hostel|ryokan|inn|resort|apartments?|pension|gasthof|gasthaus|b&b|guest ?house|lodge|villa|ferienwohnung|residence|suites?|capsule|motel|camping)\b/i.test(l) && !/check|buchung|booking|bestätig|confirm/i.test(l)) || '';
  const addr = (/^(?:adresse|address|anschrift)\s*:?\s*(.+)$/im.exec(text)?.[1] || '').trim();
  const cx = /(kostenlos(?:e)? (?:storn\w*|stornierung)|kostenfrei storn\w*|free cancellation|cancel for free|gebührenfrei storn\w*)[^\n]{0,60}?(?:bis|until|before|vor)\s/i.exec(text);
  const cancelUntil = cx ? ds.find(d => d.idx >= cx.index && d.idx < cx.index + cx[0].length + 40)?.iso || '' : '';
  const link = /https?:\/\/\S*(booking\.com|airbnb\.|expedia\.|hotels\.com|agoda\.|trip\.com|hostelworld\.|vrbo\.|fewo-direkt\.)\S*/i.exec(text)?.[0].replace(/[)\]>.,]+$/, '') || '';
  const kinds = [['hostel', /hostel/i], ['ryokan', /ryokan/i], ['capsule', /capsule|kapsel/i], ['apartment', /apartment|ferienwohnung|flat|condo/i], ['villa', /villa/i], ['bnb', /b&b|bed and breakfast|guest ?house|pension/i],
    ['resort', /resort/i], ['motel', /motel/i], ['camping', /camping|campground/i], ['hotel', /hotel|inn\b/i]];
  const kind = (kinds.find(([, re]) => re.test(name)) || kinds.find(([, re]) => re.test(text)) || [null])[0];
  return { type: 'stay', name: name.replace(/\s+/g, ' ').slice(0, 100) || 'Unterkunft', from, to, addr: addr.slice(0, 200), cancelUntil, link, kind };
}
function parseBooking(text){
  text = String(text || '').replace(/\r/g, '').replace(/\u00a0/g, ' ');
  const flights = bkFlights(text), stay = bkStay(text), price = bkPrice(text), code = bkCode(text);
  const items = [...flights];
  if (stay) items.push(stay);
  if (items.length) { items.forEach(i => { i.code = code; }); const tgt = stay || items[0]; if (price) tgt.price = price; if (!stay && flights.length > 1 && price) tgt.priceNote = 'Gesamtpreis der Buchung'; }
  return items;
}
let bkItems = [];
function openBooking(){
  $('#bkText').value = ''; $('#bkOut').innerHTML = ''; $('#bkSave').hidden = true; bkItems = [];
  $('#bkDlg').hidden = false; setTimeout(() => $('#bkText').focus(), 50);
}
async function bkRead(){
  bkItems = parseBooking($('#bkText').value);
  for (const i of bkItems) if (i.price && i.price.cur !== 'EUR') { const r = (await loadRates())?.rates?.[i.price.cur]; i.price.eur = r ? Math.round(i.price.amt / r * 100) / 100 : null; } else if (i.price) i.price.eur = i.price.amt;
  const box = $('#bkOut');
  if (!bkItems.length) { box.innerHTML = `<div class="bk-none">${ti('mood-sad')} Darin habe ich keinen Flug und keine Unterkunft erkannt. Am besten den ganzen Text der Bestätigungs-Mail einfügen (mit Datum, Flugnummer bzw. Check-in/Check-out).</div>`; $('#bkSave').hidden = true; return; }
  const miss = (v, l) => v ? esc(v) : `<em class="bk-miss">${l} fehlt</em>`;
  box.innerHTML = bkItems.map((i, k) => i.type === 'flight'
    ? `<label class="bk-it"><input type="checkbox" checked data-k="${k}">${ti('plane')}<span><b>${esc(i.no)}${i.air ? ' · ' + esc(i.air) : ''}</b>
       <small>${miss(i.from, 'Abflughafen')} → ${miss(i.to, 'Ziel')} · ${i.date ? wd(i.date) + ' ' + dm(i.date) : '<em class="bk-miss">Datum fehlt</em>'} · ${miss(i.dep, 'Abflugzeit')}${i.arr ? '–' + esc(i.arr) : ''}${i.code ? ' · Code ' + esc(i.code) : ''}${i.price ? ` · ${fmtEur(i.price.eur ?? i.price.amt)}${i.priceNote ? ' (gesamt)' : ''}` : ''}</small></span></label>`
    : `<label class="bk-it"><input type="checkbox" checked data-k="${k}">${ti(STAY_KINDS[i.kind]?.icon || 'bed')}<span><b>${esc(i.name)}</b>
       <small>${wd(i.from)} ${dm(i.from)} – ${wd(i.to)} ${dm(i.to)} · ${nightsBetween(i.from, i.to)} ${nightsBetween(i.from, i.to) === 1 ? 'Nacht' : 'Nächte'}${i.price ? ' · ' + fmtEur(i.price.eur ?? i.price.amt) : ''}${i.code ? ' · Nr. ' + esc(i.code) : ''}${i.cancelUntil ? ' · stornierbar bis ' + dm(i.cancelUntil) : ''}${i.addr ? '<br>' + esc(i.addr) : ''}</small></span></label>`).join('')
    + `<div class="bk-hint">${ti('info-circle')} Bitte kurz prüfen – danach kannst du alles wie gewohnt bearbeiten.</div>`;
  $('#bkSave').hidden = false;
}
function bkApply(){
  const pick = [...$('#bkOut').querySelectorAll('input:checked')].map(c => bkItems[+c.dataset.k]);
  if (!pick.length) { toast('Nichts ausgewählt.', true); return; }
  let nf = 0, ns = 0;
  pick.forEach(i => {
    if (i.type === 'flight') {
      const dupe = (state.flights ||= []).find(f => f.no && f.no.replace(/\s/g, '') === i.no.replace(/\s/g, '') && f.date === i.date);
      const f = dupe || { id: uid() };
      const kind = dupe?.kind || (i.date && state.start && Math.abs(daysBetween(state.start, i.date)) <= 2 && !state.flights.some(x => x.kind === 'out') ? 'out'
        : i.date && state.end && Math.abs(daysBetween(state.end, i.date)) <= 2 && !state.flights.some(x => x.kind === 'back') ? 'back' : 'other');
      Object.assign(f, { kind, from: i.from || f.from || '', to: i.to || f.to || '', date: i.date || f.date || '', dep: i.dep || f.dep || '', arr: i.arr || f.arr || '',
        no: i.no, air: i.air || f.air || '', code: i.code || f.code || '', note: f.note || (i.priceNote ? 'Preis gilt für die ganze Buchung' : '') });
      if (i.price?.eur) f.price = i.price.eur;
      if (!dupe) state.flights.push(f); nf++;
    } else {
      const dupe = (state.stays ||= []).find(y => y.from === i.from && y.to === i.to && y.name === i.name);
      const y = dupe || { id: uid(), lat: null, lon: null, note: '' };
      Object.assign(y, { name: i.name, from: i.from, to: i.to, addr: i.addr || y.addr || '', link: i.link || y.link || '', booked: true, price: i.price?.eur ?? y.price ?? null,
        ...(i.kind ? { kind: i.kind } : {}), ...(i.cancelUntil ? { cancelUntil: i.cancelUntil } : {}) });
      if (i.code && !String(y.note).includes(i.code)) y.note = (y.note ? y.note + ' · ' : '') + 'Buchungsnr. ' + i.code;
      if (!dupe) state.stays.push(y); ns++;
      if (y.lat == null) bkLocate(y);
    }
  });
  $('#bkDlg').hidden = true;
  setTimeout(fillAirports, 50);
  save(); render(); renderBudget(); updateRail();
  showPane(nf && !ns ? 'flight' : 'stays');
  toast([nf && `${nf} ${nf === 1 ? 'Flug' : 'Flüge'}`, ns && `${ns} ${ns === 1 ? 'Unterkunft' : 'Unterkünfte'}`].filter(Boolean).join(' und ') + ' übernommen.');
}
const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
// Unterkunft auf der Karte eintragen (Adresse, sonst Name) – über Nominatim, nur ein Treffer
async function bkLocate(y){
  for (const q of [y.addr, y.addr && y.name + ', ' + y.addr, y.name + ' ' + dn.of(state.country)].filter(Boolean)) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=${LANG}&q=${encodeURIComponent(q)}`).then(r => r.json());
      if (r[0]) { y.lat = +r[0].lat; y.lon = +r[0].lon; save(); render(); return; }
    } catch { return; }
  }
}
$('#bkRead').onclick = bkRead;
$('#bkSave').onclick = bkApply;
$('#bkClose').onclick = () => { $('#bkDlg').hidden = true; };
$('#bkPasteBtn').onclick = async () => { try { const t = await navigator.clipboard.readText(); if (t) { $('#bkText').value = t; bkRead(); } } catch { toast('Bitte lange ins Feld tippen und „Einfügen“ wählen.'); } };
['flPaste', 'yPasteBk', 'chkPaste'].forEach(id => $('#' + id)?.addEventListener('click', openBooking));

// ---------- Kassenzettel an Ausgaben ----------
// Das Foto liegt wie die Tagebuchfotos in IndexedDB („ph-<id>“) und wird über Google Drive abgeglichen.
let budRcPending = null;
async function storeReceipt(file){
  const blob = await shrinkImage(file), id = uid();
  await idb.set('ph-' + id, blob); return id;
}
function pickReceipt(cb){
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; try { cb(await storeReceipt(f)); } catch { toast('Das Foto ließ sich nicht speichern.', true); } };
  inp.click();
}
async function showReceipt(item){
  const u = await photoUrl(item.receipt);
  if (!u) { toast(navigator.onLine ? 'Der Beleg wird noch geladen …' : 'Der Beleg liegt auf einem anderen Gerät.', true); return; }
  openBig(`<img src="${u}" alt="Beleg" style="max-height:72vh"><div style="display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">
    <span style="color:#555;align-self:center">${esc(item.text)} · ${fmtEur(item.eur)}</span>
    <button type="button" class="btn" id="rcNew" style="background:#111;color:#fff">${ti('camera')} Neues Foto</button>
    <button type="button" class="btn" id="rcDel" style="background:#c62f3e;color:#fff">${ti('trash')} Beleg entfernen</button></div>`);
  $('#rcNew').onclick = () => pickReceipt(id => { item.receipt = id; save(); $('#bigDlg').hidden = true; renderBudget(); toast('Beleg ersetzt.'); });
  $('#rcDel').onclick = () => { delete item.receipt; save(); $('#bigDlg').hidden = true; renderBudget(); cleanupPhotos(); };
}
$('#budRc').onclick = () => {
  if (budRcPending) { budRcPending = null; $('#budRc').classList.remove('on'); $('#budRc').title = 'Kassenzettel fotografieren'; return; }
  pickReceipt(id => { budRcPending = id; $('#budRc').classList.add('on'); $('#budRc').title = 'Beleg wird an die nächste Ausgabe geheftet – nochmal tippen zum Verwerfen'; toast('Beleg bereit – jetzt Bezeichnung und Betrag eintragen.'); });
};

// ---------- Sprachnotizen im Tagebuch ----------
// Aufnahmen bleiben nur auf diesem Gerät (IndexedDB „au-<id>“), wie die Videos.
let recState = null;
const AUDIO_MAX = 300;
async function toggleRecord(date, btn){
  if (recState) { recState.rec.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { toast('Dieses Gerät kann im Browser keine Sprachaufnahmen machen.', true); return; }
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { toast('Kein Zugriff aufs Mikrofon – bitte in den Browser-Einstellungen erlauben.', true); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm', 'audio/ogg'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : {}), chunks = [], t0 = Date.now();
  recState = { rec, date };
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const tick = setInterval(() => { const s = (Date.now() - t0) / 1000; btn.querySelector('span').textContent = 'Stopp ' + fmtDur(s); if (s >= AUDIO_MAX) rec.stop(); }, 250);
  btn.classList.add('rec'); btn.querySelector('span').textContent = 'Stopp 0:00';
  rec.onstop = async () => {
    clearInterval(tick); stream.getTracks().forEach(t => t.stop()); recState = null;
    const dur = Math.round((Date.now() - t0) / 1000);
    if (dur < 1 || !chunks.length) { renderJournal(); return; }
    const blob = new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' }), id = uid();
    try { await idb.set('au-' + id, blob); } catch { toast('Kein Speicherplatz für die Aufnahme.', true); renderJournal(); return; }
    const en = jEntry(date); (en.audio ||= []).push({ id, ts: Date.now(), dur, time: new Date().toTimeString().slice(0, 5) });
    save(); renderJournal(); toast('Sprachnotiz gespeichert (nur auf diesem Gerät).');
  };
  rec.start(1000);
}
let audioNow = null;
async function playAudio(a, btn){
  if (audioNow) { audioNow.el.pause(); audioNow.btn.classList.remove('play'); const same = audioNow.id === a.id; audioNow = null; if (same) return; }
  const blob = await idb.get('au-' + a.id).catch(() => null);
  if (!blob) { toast('Diese Sprachnotiz liegt auf einem anderen Gerät.', true); return; }
  const el = new Audio(URL.createObjectURL(blob));
  audioNow = { el, btn, id: a.id }; btn.classList.add('play');
  el.onended = () => { btn.classList.remove('play'); URL.revokeObjectURL(el.src); audioNow = null; };
  el.play().catch(() => { btn.classList.remove('play'); audioNow = null; toast('Abspielen nicht möglich.', true); });
}
function audioRow(date, en){
  const row = document.createElement('div'); row.className = 'jd-audio';
  (en.audio || []).forEach(a => {
    const b = document.createElement('span'); b.className = 'au';
    b.innerHTML = `<button type="button" class="ap" aria-label="Abspielen">${ti('player-play')}${ti('player-pause')}</button><small>${fmtDur(a.dur || 0)}${a.time ? ' · ' + a.time : ''}</small><button type="button" class="ax" aria-label="Sprachnotiz löschen">${ti('x')}</button>`;
    idb.get('au-' + a.id).then(bl => { if (!bl) b.classList.add('away'); }).catch(() => {});
    b.querySelector('.ap').onclick = () => playAudio(a, b);
    b.querySelector('.ax').onclick = async () => { if (!confirm('Diese Sprachnotiz löschen?')) return; en.audio = en.audio.filter(x => x !== a); try { await idb.del('au-' + a.id); } catch {} save(); renderJournal(); };
    row.appendChild(b);
  });
  const rb = document.createElement('button'); rb.type = 'button'; rb.className = 'addau' + (recState?.date === date ? ' rec' : '');
  rb.innerHTML = `${ti('microphone')}<span>${recState?.date === date ? 'Stopp' : 'Sprachnotiz'}</span>`;
  rb.onclick = () => toggleRecord(date, rb);
  row.appendChild(rb);
  return row;
}

// ---------- Packliste nach Wetter ----------
// Wertet das Wetter aller Reisetage aus (Vorhersage, sonst typisches Wetter der letzten Jahre) und schlägt passende Sachen vor.
function packWeather(){
  const n = days().length; if (!n) return null;
  const list = [];
  days().forEach(d => { const date = addDaysIso(state.start, d.i - 1), p = dayPlace(d.i, n), e = p && wxCache[wxKey(p, date)]; if (e && e.max != null) list.push({ e, date, i: d.i }); });
  if (!list.length) return { n, count: 0 };
  const isWet = e => e.kind === 'climate' ? e.years && e.rainy / e.years >= .5 : (e.pop ?? 0) >= 50 || (e.rain ?? 0) >= 1 || (e.code >= 51 && e.code <= 67) || e.code >= 71;
  const isSnow = e => (e.code >= 71 && e.code <= 77) || e.code === 85 || e.code === 86 || (e.max <= 1 && isWet(e));   // bei Frost fällt der Niederschlag als Schnee
  const isRain = e => isWet(e) && !isSnow(e);
  const max = Math.max(...list.map(x => x.e.max)), min = Math.min(...list.map(x => x.e.min));
  const rainDays = list.filter(x => isRain(x.e)).length, snowDays = list.filter(x => isSnow(x.e)).length;
  const hotDays = list.filter(x => x.e.max >= 27).length, spread = Math.max(...list.map(x => x.e.max - x.e.min));
  const fc = list.filter(x => x.e.kind !== 'climate').length;
  const S = [], add = (cat, text, why) => { if (!S.some(s => s.text === text)) S.push({ cat, text, why }); };
  const dRain = `an ${rainDays} von ${list.length} Tagen Regen`;
  if (rainDays) { add('travel', 'Regenschirm', dRain); if (rainDays / list.length >= .3 || rainDays >= 3) { add('clothes', 'Regenjacke', dRain); add('clothes', 'Wasserfeste Schuhe', dRain); add('travel', 'Wasserdichte Hülle fürs Handy', dRain); } }
  if (max >= 22) { add('clothes', 'Sonnenbrille', `bis ${Math.round(max)}°`); add('care', 'Sonnencreme (hoher LSF)', `bis ${Math.round(max)}°`); }
  if (max >= 27) { add('clothes', 'Sonnenhut / Kappe', `${hotDays} heiße ${hotDays === 1 ? 'Tag' : 'Tage'} über 27°`); add('clothes', 'Leichte Kleider / Hemden', `bis ${Math.round(max)}°`); add('travel', 'Trinkflasche', 'viel trinken bei Hitze'); add('care', 'After-Sun-Lotion', 'nach viel Sonne'); }
  if (max >= 30) add('travel', 'Kühltuch / Handventilator', `bis ${Math.round(max)}°`);
  if (max >= 25 && (TROPICAL.includes(state.country) || rainDays)) add('health', 'Mückenschutz', 'warm und feucht');
  if (min <= 14) add('clothes', 'Pullover / Strickjacke', `nachts bis ${Math.round(min)}°`);
  if (min <= 7) add('clothes', 'Warme Jacke', `nachts bis ${Math.round(min)}°`);
  if (min <= 3) add('clothes', 'Mütze, Schal, Handschuhe', `bis ${Math.round(min)}°`);
  if (min <= -3) add('clothes', 'Thermo-Unterwäsche', `Frost bis ${Math.round(min)}°`);
  if (snowDays) add('clothes', 'Winterschuhe mit Profil', `an ${snowDays} ${snowDays === 1 ? 'Tag' : 'Tagen'} Schnee`);
  if (spread >= 12 && max >= 15) add('clothes', 'Dünne Jacke für den Zwiebellook', `bis ${Math.round(spread)}° Unterschied zwischen Tag und Nacht`);
  return { n, count: list.length, max, min, rainDays, snowDays, fc, sugg: S };
}
function renderPackWx(){
  const box = $('#packWx'); if (!box || !state) return;
  const w = packWeather();
  if (!w) { box.hidden = true; return; }
  box.hidden = false;
  if (!w.count) { box.innerHTML = `<div class="pw-h">${ti('cloud')}<span><b>Wetter für die Reise</b><small>${state.stops.length ? 'wird geladen …' : 'Sobald Orte im Reiseplan stehen, kommen hier Packtipps nach dem Wetter.'}</small></span></div>`; return; }
  const has = t => (state.packing || []).some(p => packNorm(p.text) === packNorm(t));
  const open = w.sugg.filter(s => !has(s.text));
  const src = w.fc === w.count ? 'Wettervorhersage' : w.fc ? `Vorhersage für ${w.fc} Tage, sonst typisches Wetter` : 'typisches Wetter der letzten Jahre';
  box.innerHTML = `<div class="pw-h">${ti(w.rainDays ? 'cloud-rain' : w.max >= 27 ? 'sun' : w.min <= 3 ? 'snowflake' : 'cloud-sun')}<span><b>Wetter für die Reise</b><small>${src}</small></span>
      ${open.length > 1 ? `<button type="button" class="pw-all">${ti('plus')} Alle ${open.length}</button>` : ''}</div>
    <div class="pw-stats"><span>${ti('temperature-plus')} bis ${Math.round(w.max)}°</span><span>${ti('temperature-minus')} ab ${Math.round(w.min)}°</span>
      <span>${ti('umbrella')} ${w.rainDays ? `${w.rainDays} von ${w.count} Tagen Regen` : 'kaum Regen'}</span>${w.snowDays ? `<span>${ti('snowflake')} ${w.snowDays} × Schnee</span>` : ''}</div>
    <div class="pw-list">${w.sugg.map((s, k) => `<button type="button" class="pw-it${has(s.text) ? ' on' : ''}" data-k="${k}" ${has(s.text) ? 'disabled' : ''}>${ti(has(s.text) ? 'check' : 'plus')}<span>${esc(s.text)}<small>${esc(s.why)}</small></span></button>`).join('')
      || `<div class="pw-none">${ti('mood-smile')} Angenehmes Wetter – keine besonderen Sachen nötig.</div>`}</div>`;
  box.querySelectorAll('.pw-it:not(.on)').forEach(b => b.onclick = () => { const s = w.sugg[+b.dataset.k]; addPackItem(s.text, s.cat); save(); renderPack(); });
  box.querySelector('.pw-all')?.addEventListener('click', () => { open.forEach(s => addPackItem(s.text, s.cat)); save(); renderPack(); toast(`${open.length} Sachen auf die Packliste gesetzt.`); });
}

// ---------- Hilfe & Anleitung ----------
// Artikel in beiden Sprachen (werden nicht über das Wörterbuch übersetzt). Suche über Titel, Text und Stichwörter.
const L2 = (de, en) => LANG === 'en' ? en : de;
const HELP = [
  { id: 'start', cat: 'basics', icon: 'home', go: null,
    t: ['Startbildschirm & neue Reise', 'Home screen & new trip'], k: 'anlegen erstellen kachel titelbild land zeitraum create tile cover country dates',
    b: [`<p>Auf dem Startbildschirm siehst du alle Reisen als Kacheln. Mit <b>Neue Reise</b> legst du eine an: Name, Reiseland, Zeitraum und ein Titelbild (eigenes Foto oder eine Bildvorlage).</p><ul><li>Kachel antippen = Reise öffnen.</li><li>Über <b>Bearbeiten</b> in der Reise änderst du Name, Land, Zeitraum und Bild – dort kannst du eine Reise auch <b>kopieren</b> (mit neuem Startdatum) oder löschen.</li><li>Die Erdkugel zeigt deinen Wohnort und Flugbögen zu deinen Reisezielen. Antippen = Wohnort festlegen.</li></ul>`,
        `<p>The home screen shows all your trips as tiles. Tap <b>New trip</b> to create one: name, country, dates and a cover picture (your own photo or a template).</p><ul><li>Tap a tile to open the trip.</li><li>Use <b>Edit</b> inside a trip to change name, country, dates and picture – there you can also <b>copy</b> a trip (with a new start date) or delete it.</li><li>The globe shows your home town and arcs to your destinations. Tap it to set your home.</li></ul>`] },
  { id: 'plan', cat: 'basics', icon: 'map-2', go: 'plan',
    t: ['Orte suchen und den Reiseplan bauen', 'Finding places and building the itinerary'], k: 'suche karte stopp tag verschieben ziehen reihenfolge route search map stop day drag order koordinaten tiktok google maps link',
    b: [`<p>Im Reiter <b>Reiseplan</b> suchst du oben nach Orten – per Name, Koordinaten, Google-Maps-Link oder TikTok-Link. Du kannst auch lange auf die Karte tippen.</p><ul><li>Jeder Stopp bekommt einen <b>Tag</b>. Die Tage erscheinen in eigenen Farben auf der Karte.</li><li>Stopps lassen sich mit dem Griff links <b>verschieben</b>, ganze Tage tauschen.</li><li>Unter jedem Stopp: Verkehrsmittel, Uhrzeit, Notiz, Öffnungszeiten, Symbole, Reiseführer.</li><li><b>Route optimieren</b> sortiert die Stopps eines Tages nach kürzestem Weg.</li></ul>`,
        `<p>In the <b>Itinerary</b> tab, search for places at the top – by name, coordinates, Google Maps link or TikTok link. You can also long-press on the map.</p><ul><li>Each stop gets a <b>day</b>. Days have their own colours on the map.</li><li>Drag stops with the handle on the left; you can also swap whole days.</li><li>Under each stop: transport, time, note, opening hours, icons, travel guide.</li><li><b>Optimise route</b> sorts a day's stops by the shortest way.</li></ul>`] },
  { id: 'stays', cat: 'basics', icon: 'bed', go: 'stays',
    t: ['Unterkünfte und Nächte', 'Accommodation and nights'], k: 'hotel nacht nächte rot grün gebucht booking airbnb storno unterkunft stay night booked cancel',
    b: [`<p>Im Reiter <b>Nächte</b> siehst du jede Nacht der Reise als Kästchen:</p><ul><li><b>Rot</b> = noch keine Unterkunft, <b>grün gestrichelt</b> = eingetragen, aber nicht gebucht, <b>grün</b> = gebucht.</li><li>Für Lücken gibt es fertige Suchen bei Booking.com und Airbnb.</li><li>Eine Unterkunft hat von/bis, Adresse, Preis (landet im Budget), Link, Stornofrist (landet bei den Fristen) und ein Symbol.</li><li>Schneller: <b>Buchungsbestätigung einfügen</b> (siehe eigener Artikel).</li></ul>`,
        `<p>The <b>Nights</b> tab shows every night of the trip as a box:</p><ul><li><b>Red</b> = no accommodation yet, <b>dashed green</b> = entered but not booked, <b>green</b> = booked.</li><li>For gaps there are ready-made searches on Booking.com and Airbnb.</li><li>A stay has from/to, address, price (goes into the budget), link, cancellation deadline (goes into deadlines) and an icon.</li><li>Faster: <b>paste a booking confirmation</b> (see separate article).</li></ul>`] },
  { id: 'paste', cat: 'basics', icon: 'clipboard-text', go: 'flight',
    t: ['Buchungsbestätigung einfügen', 'Pasting a booking confirmation'], k: 'mail email bestätigung erkennen flugnummer buchungscode hotel automatisch confirmation recognise flight number booking code',
    b: [`<p>Kopiere den Text deiner Bestätigungs-Mail (Booking, Airbnb, Fluggesellschaft …) und tippe bei <b>Flug</b>, <b>Nächte</b> oder im <b>Reise-Check</b> auf <b>Buchungsbestätigung einfügen</b>.</p><ul><li><b>Erkennen</b> findet Flugnummer, Flughäfen, Zeiten, Datum, Buchungscode, Preis – bzw. Hotelname, Check-in/-out, Adresse, Buchungsnummer und Stornofrist.</li><li>Du siehst vorher alles zur Kontrolle und wählst mit Häkchen, was übernommen wird.</li><li>Der Text bleibt auf deinem Gerät.</li></ul>`,
        `<p>Copy the text of your confirmation email (Booking, Airbnb, airline …) and tap <b>Paste booking confirmation</b> under <b>Flight</b>, <b>Nights</b> or in the <b>Trip check</b>.</p><ul><li><b>Recognise</b> finds flight number, airports, times, date, booking code and price – or hotel name, check-in/out, address, booking number and cancellation deadline.</li><li>You see everything first and tick what to add.</li><li>The text stays on your device.</li></ul>`] },
  { id: 'flight', cat: 'basics', icon: 'plane', go: 'flight',
    t: ['Flüge', 'Flights'], k: 'hinflug rückflug flughafen check-in flugnummer airport outbound return',
    b: [`<p>Im Reiter <b>Flug</b> trägst du Hin-, Rück- und weitere Flüge ein: Flughäfen (mit IATA-Code wie FRA), Datum, Zeiten, Flugnummer, Airline, Buchungscode und Preis. Der Online-Check-in erscheint automatisch bei den Fristen.</p>`,
        `<p>In the <b>Flight</b> tab you enter outbound, return and other flights: airports (with IATA code such as FRA), date, times, flight number, airline, booking code and price. Online check-in automatically appears in the deadlines.</p>`] },
  { id: 'check', cat: 'before', icon: 'traffic-lights', go: 'info',
    t: ['Reise-Check vor Abflug', 'Pre-departure trip check'], k: 'ampel fehlt pass reisepass ausweis gültig prüfen traffic light missing passport valid',
    b: [`<p>Ganz oben im Reiter <b>Wichtiges</b> zeigt eine Ampel, was noch fehlt: Nächte ohne Unterkunft, ungebuchte Unterkünfte, Flüge ohne Zeit oder Code, Pass-Gültigkeit, Fristen, Packliste, Tage ohne Programm, Budget, Notfall-Angaben und Sicherung. Ein Tipp auf einen Punkt springt an die richtige Stelle.</p><p>Das Ablaufdatum deines Passes bleibt nur auf diesem Gerät.</p>`,
        `<p>At the top of the <b>Essentials</b> tab a traffic light shows what is missing: nights without accommodation, unbooked stays, flights without time or code, passport validity, deadlines, packing list, days without plans, budget, emergency details and backup. Tap an item to jump to the right place.</p><p>Your passport expiry date stays on this device only.</p>`] },
  { id: 'deadlines', cat: 'before', icon: 'alarm', go: 'info',
    t: ['Fristen & Erinnerungen', 'Deadlines & reminders'], k: 'frist check-in esta visum storno kalender deadline reminder calendar visa',
    b: [`<p>Unter <b>Wichtiges → Fristen</b> stehen automatisch Online-Check-in, Stornofristen, Einreise-Genehmigungen (z. B. ESTA), Pass prüfen und Packen. Eigene Fristen kannst du hinzufügen. Alles lässt sich als Kalender-Datei speichern oder in den Google Kalender übertragen.</p>`,
        `<p>Under <b>Essentials → Deadlines</b> you automatically find online check-in, cancellation deadlines, entry permits (e.g. ESTA), passport check and packing. You can add your own. Everything can be saved as a calendar file or sent to Google Calendar.</p>`] },
  { id: 'pack', cat: 'before', icon: 'luggage', go: 'pack',
    t: ['Packliste, Vorlagen und Wetter', 'Packing list, templates and weather'], k: 'packen vorschläge vorlage kategorie wetter regen sonne kalt pack suggestions template category weather rain sun cold',
    b: [`<p>Im Reiter <b>Packliste</b>:</p><ul><li><b>Vorschläge für diese Reise</b> passen zu Land, Dauer, Jahreszeit und Verkehrsmitteln.</li><li>Der Kasten <b>Wetter für die Reise</b> schlägt Dinge nach Vorhersage bzw. typischem Wetter vor – mit + übernehmen.</li><li><b>Vorlagen</b> speichern ganze Listen oder einzelne Kategorien (Diskettensymbol) und werden über Google Drive geteilt.</li><li>Abhaken = gepackt, Anzahl rechts eintragen.</li></ul>`,
        `<p>In the <b>Packing list</b> tab:</p><ul><li><b>Suggestions for this trip</b> fit country, length, season and transport.</li><li>The <b>Weather for the trip</b> box suggests items from the forecast or typical weather – add them with +.</li><li><b>Templates</b> save whole lists or single categories (disk icon) and are shared via Google Drive.</li><li>Tick = packed; enter a quantity on the right.</li></ul>`] },
  { id: 'budget', cat: 'before', icon: 'cash-banknote', go: 'budget',
    t: ['Budget, Belege und Kosten teilen', 'Budget, receipts and splitting costs'], k: 'geld ausgaben währung kurs kassenzettel beleg foto mitreisende aufteilen tageslimit rechner money expenses currency receipt photo travellers split daily limit calculator',
    b: [`<p>Im Reiter <b>Budget</b> trägst du Gesamtbudget und Ausgaben ein – auch in Landeswährung (wird zum EZB-Kurs in € umgerechnet). Preise von Unterkünften und Flügen kommen automatisch dazu.</p><ul><li><b>Kassenzettel:</b> Kamera-Symbol bei einer Ausgabe = Foto anheften; 🧾 vor dem Eintragen = Foto für die nächste Ausgabe.</li><li><b>Tageslimit:</b> zeigt unterwegs „heute X von Y €“.</li><li><b>Mitreisende:</b> wer hat bezahlt – die App rechnet aus, wer wem wie viel schuldet.</li><li>Der <b>Rechner</b> oben rechnet schnell zwischen Landeswährung und Euro.</li></ul>`,
        `<p>In the <b>Budget</b> tab you enter a total budget and expenses – also in local currency (converted to € at the ECB rate). Prices of stays and flights are added automatically.</p><ul><li><b>Receipts:</b> camera icon on an expense = attach a photo; 🧾 before adding = photo for the next expense.</li><li><b>Daily limit:</b> shows "today X of Y €" while travelling.</li><li><b>Travellers:</b> who paid – the app works out who owes whom.</li><li>The <b>Calculator</b> at the top quickly converts between local currency and euros.</li></ul>`] },
  { id: 'today', cat: 'during', icon: 'sun', go: 'plan',
    t: ['Unterwegs: Heute, Nähe, Zeitplan', 'On the road: today, nearby, schedule'], k: 'heute nähe in meiner nähe zeitplan uhrzeit öffnungszeiten navigation google maps today nearby schedule opening hours',
    b: [`<p>Während der Reise zeigt der Reiseplan oben die <b>Heute-Ansicht</b>: nächster Stopp, Wetter, Sonnenzeiten und Tagesbudget. <b>In meiner Nähe</b> (Knopf auf der Karte) zeigt Sehenswertes, Essen und Merklisten-Orte um dich herum. Mit Startzeit und Aufenthaltsdauer rechnet der <b>Zeitplan</b> die Ankunftszeiten aus und warnt bei Öffnungszeiten.</p>`,
        `<p>During the trip the itinerary shows the <b>Today view</b> at the top: next stop, weather, sunrise/sunset and daily budget. <b>Near me</b> (button on the map) shows sights, food and wishlist places around you. With a start time and length of stay the <b>schedule</b> calculates arrival times and warns about opening hours.</p>`] },
  { id: 'weather', cat: 'during', icon: 'cloud-sun', go: 'plan',
    t: ['Wetter, Plan B und Feiertage', 'Weather, plan B and holidays'], k: 'wetter regen vorhersage typisch plan b indoor feiertag hochsaison golden week weather rain forecast holiday peak season',
    b: [`<p>Bei jedem Tag steht das Wetter: für die nächsten 2 Wochen die Vorhersage, sonst das typische Wetter der letzten Jahre („Regen in 1 von 3 Jahren“). Bei Regen erscheint <b>☔ Plan B</b> mit Zielen für drinnen. Feiertage und Hochsaison stehen im Tageskopf und unter <b>Wichtiges</b>.</p>`,
        `<p>Each day shows the weather: the forecast for the next 2 weeks, otherwise the typical weather of recent years ("rain in 1 of 3 years"). On rainy days <b>☔ Plan B</b> suggests indoor places. Public holidays and peak seasons appear in the day header and under <b>Essentials</b>.</p>`] },
  { id: 'offline', cat: 'during', icon: 'wifi-off', go: 'settings',
    t: ['Offline nutzen', 'Using it offline'], k: 'offline internet karte kacheln ohne netz roaming offline maps tiles no connection',
    b: [`<p>Die App funktioniert nach dem ersten Öffnen auch ohne Internet. Kartenteile, die du dir angesehen hast, werden gemerkt. Unter <b>Einstellungen → Offline-Karten</b> siehst du, wie viel gespeichert ist – und für die geöffnete Reise, welche Orte schon offline bereit sind. Mit <b>Fehlende Orte nacheinander ansehen</b> gehst du sie im WLAN einmal durch.</p>`,
        `<p>After opening it once, the app also works without internet. Map pieces you have looked at are remembered. Under <b>Settings → Offline maps</b> you see how much is stored – and, for the open trip, which places are ready offline. With <b>View missing places one by one</b> you go through them once on Wi-Fi.</p>`] },
  { id: 'info', cat: 'during', icon: 'shield-check', go: 'info',
    t: ['Notfall, Sprachführer, Landestipps, Doku-Safe', 'Emergency, phrase guide, country tips, document safe'], k: 'notruf botschaft versicherung allergie sprache sätze trinkgeld stecker safe pass kopie verschlüsselt emergency embassy insurance allergy phrases tipping plug encrypted',
    b: [`<p>Im Reiter <b>Wichtiges</b>:</p><ul><li><b>Notfall:</b> Notrufnummern des Landes, Botschaft, Versicherung, Allergien (in Landessprache anzeigbar). Persönliche Angaben bleiben nur auf diesem Gerät.</li><li><b>Sprachführer</b> mit Aussprache und Vorlesen.</li><li><b>Landestipps:</b> Trinkgeld, Bargeld, Kleidung, Stecker, Leitungswasser. Dazu Ortszeit und Jetlag-Tipps.</li><li><b>Doku-Safe:</b> Fotos von Pass, Tickets usw. – mit Passwort verschlüsselt, nur auf dem Gerät.</li></ul>`,
        `<p>In the <b>Essentials</b> tab:</p><ul><li><b>Emergency:</b> local emergency numbers, embassy, insurance, allergies (can be shown in the local language). Personal details stay on this device.</li><li><b>Phrase guide</b> with pronunciation and read-aloud.</li><li><b>Country tips:</b> tipping, cash, dress, plugs, tap water. Plus local time and jet-lag tips.</li><li><b>Document safe:</b> photos of passport, tickets etc. – encrypted with a password, only on the device.</li></ul>`] },
  { id: 'journal', cat: 'memories', icon: 'book', go: 'journal',
    t: ['Tagebuch: Text, Fotos, Videos, Sprachnotizen', 'Journal: text, photos, videos, voice notes'], k: 'tagebuch foto video sprachnotiz aufnahme mikrofon stimmung bildunterschrift journal photo video voice note recording microphone mood caption',
    b: [`<p>Im Reiter <b>Tagebuch</b> hat jeder Reisetag einen Eintrag: Stimmung, Text (auch per Spracheingabe 🎤), Fotos, Videos und <b>Sprachnotizen</b>.</p><ul><li>Fotos landen anhand des Aufnahmedatums automatisch beim richtigen Tag; mit GPS erscheinen sie auf der Karte.</li><li>Foto antippen: Bildunterschrift, als Titelbild, <b>Postkarte erstellen</b>, speichern, löschen.</li><li>Sprachnotiz: einmal tippen = Aufnahme, nochmal = Stopp (max. 5 Minuten).</li><li>Videos und Sprachnotizen bleiben nur auf dem Gerät; Fotos werden über Google Drive abgeglichen.</li></ul>`,
        `<p>In the <b>Journal</b> tab every travel day has an entry: mood, text (also by voice input 🎤), photos, videos and <b>voice notes</b>.</p><ul><li>Photos are placed on the right day by their capture date; with GPS they appear on the map.</li><li>Tap a photo: caption, use as cover, <b>create a postcard</b>, save, delete.</li><li>Voice note: tap once to record, again to stop (max. 5 minutes).</li><li>Videos and voice notes stay on the device; photos are synced via Google Drive.</li></ul>`] },
  { id: 'collect', cat: 'memories', icon: 'rubber-stamp', go: 'collect',
    t: ['Sammlung: Gullideckel, Stempel & Co.', 'Collection: manhole covers, stamps & more'], k: 'sammeln gullideckel manhole stempel eki stamp pokemon karte weltkarte collect',
    b: [`<p>Im Reiter <b>Sammeln</b> hältst du fest, was du sammelst – z. B. japanische Gullideckel und Gullideckel-Karten, Eki-Stempel oder Münzen: mit Foto, Ort, Datum und Nummer. Offene Ziele kannst du vorab eintragen. Die <b>Weltkarte meiner Sammlung</b> zeigt alles aus allen Reisen.</p><p>Mit <b>+ Eigene Sammlung</b> legst du eigene Sammel-Arten an – für jedes Land, z. B. Nationalpark-Stempel in den USA, Leuchttürme oder Weingüter.</p>`,
        `<p>In the <b>Collect</b> tab you record what you collect – e.g. Japanese manhole covers and manhole cards, station stamps or coins: with photo, place, date and number. You can add open goals in advance. <b>World map of my collection</b> shows everything from all trips.</p><p>With <b>+ Own collection</b> you create your own kinds – for any country, e.g. national park stamps in the USA, lighthouses or wineries.</p>`] },
  { id: 'film', cat: 'memories', icon: 'movie', go: 'plan',
    t: ['Reisefilm, Fotobuch, Postkarte, Drucken', 'Trip film, photo book, postcard, printing'], k: 'film video animation musik fotobuch pdf drucken postkarte film music photo book print postcard',
    b: [`<p><b>Film</b> (oben in der Reise) spielt die Route als Animation mit Fotos, Videos und Musik ab. Über <b>Menü → Drucken</b> druckst du eine Übersicht oder ein <b>Fotobuch</b> (eine Seite pro Tag) – im Druckfenster „Als PDF speichern“ wählen. Eine <b>Postkarte</b> erstellst du aus jedem Foto.</p>`,
        `<p><b>Film</b> (at the top of a trip) plays the route as an animation with photos, videos and music. Via <b>Menu → Print</b> you print an overview or a <b>photo book</b> (one page per day) – choose "Save as PDF" in the print window. You can create a <b>postcard</b> from any photo.</p>`] },
  { id: 'notes', cat: 'memories', icon: 'notes', go: 'notes',
    t: ['Notizen und Merkliste', 'Notes and wishlist'], k: 'notiz merkliste idee später fett liste foto notes wishlist idea later bold list',
    b: [`<p><b>Notizen</b> sind kleine Dokumente mit Fett, Kursiv, Listen, Schriftgröße und Fotos. Die <b>Merkliste</b> sammelt Ideen und Orte, die (noch) nicht im Reiseplan stehen – mit einem Tipp übernimmst du sie in die Route.</p>`,
        `<p><b>Notes</b> are small documents with bold, italics, lists, font size and photos. The <b>Wishlist</b> collects ideas and places not (yet) in the itinerary – one tap moves them into the route.</p>`] },
  { id: 'sync', cat: 'data', icon: 'cloud', go: null,
    t: ['Google Drive, Sicherung und Geräte', 'Google Drive, backup and devices'], k: 'google drive abgleich sync sicherung backup wiederherstellen export import geräte handy pc restore devices',
    b: [`<p>Über <b>Menü → Google-Drive-Abgleich</b> verbindest du die App mit deinem eigenen Google-Skript (Anleitung: ANLEITUNG-Google-Drive). Danach sind Reisen, Fotos, Belege und Vorlagen auf allen Geräten gleich. Unabhängig davon speichert <b>Menü → Sichern</b> alle Reisen samt Bildern als Datei; <b>Wiederherstellen</b> liest sie wieder ein.</p><p>Nur auf dem Gerät bleiben: Videos, Sprachnotizen, Doku-Safe, persönliche Notfall-Angaben und Pass-Datum.</p>`,
        `<p>Via <b>Menu → Google Drive sync</b> you connect the app to your own Google script (guide: ANLEITUNG-Google-Drive). After that, trips, photos, receipts and templates are the same on all devices. Independently, <b>Menu → Back up</b> saves all trips including pictures as a file; <b>Restore</b> reads it back in.</p><p>Kept on the device only: videos, voice notes, document safe, personal emergency details and passport date.</p>`] },
  { id: 'together', cat: 'data', icon: 'users', go: null,
    t: ['Gemeinsam planen (mehrere Handys und PC)', 'Plan together (several phones and PCs)'], k: 'gemeinsam zusammen partner frau mann mitreisende teilen qr code verbinden gleichzeitig together share partner companions connect qr simultaneous',
    b: [`<p>Ist Google Drive verbunden, öffne <b>Google Drive</b> (Knopf oben auf der Startseite) → <b>Gemeinsam planen</b> → <b>QR-Code zeigen</b>. Auf dem anderen Handy den Code mit der Kamera scannen (oder den Link schicken) und bestätigen. Danach sehen alle verbundenen Geräte dieselben Reisen.</p><p>Änderungen erscheinen nach etwa 15 Sekunden auf den anderen Geräten. Ändern zwei gleichzeitig, führt die App beides zusammen – nur wenn beide <i>dasselbe</i> Feld unterschiedlich ändern, gewinnt die neuere Änderung. Gib jedem Gerät einen Namen, dann siehst du, wer etwas geändert hat. Dafür muss die neue Code.gs übernommen sein (Anleitung, Abschnitt „Gemeinsam planen“).</p>`,
        `<p>With Google Drive connected, open <b>Google Drive</b> (button at the top of the start screen) → <b>Plan together</b> → <b>Show QR code</b>. Scan the code with the camera of the other phone (or send the link) and confirm. All connected devices then see the same trips.</p><p>Changes show up on the other devices after about 15 seconds. If two people change something at the same time, the app merges both – only if both change <i>the same</i> field differently does the newer change win. Give each device a name to see who changed something. This needs the new Code.gs (guide, section “Plan together”).</p>`] },
  { id: 'install', cat: 'data', icon: 'device-mobile', go: null,
    t: ['Als App auf dem Handy, Schnellstart', 'As an app on your phone, shortcuts'], k: 'installieren startbildschirm app handy android iphone schnellstart kurzbefehle install home screen shortcuts',
    b: [`<p>Öffne die Seite in Chrome (Android) bzw. Safari (iPhone) und wähle <b>Zum Startbildschirm hinzufügen</b>. Dann startet der Reiseplaner wie eine App. Lange auf das App-Symbol drücken zeigt <b>Schnellstart</b>: Heute, Neue Notiz, Ort merken, In meiner Nähe. Links aus Google Maps oder TikTok kannst du direkt an die App <b>teilen</b>.</p>`,
        `<p>Open the page in Chrome (Android) or Safari (iPhone) and choose <b>Add to Home screen</b>. Then the planner starts like an app. Long-press the app icon for <b>shortcuts</b>: Today, New note, Save place, Near me. You can <b>share</b> links from Google Maps or TikTok straight to the app.</p>`] },
  { id: 'settings', cat: 'data', icon: 'settings', go: null,
    t: ['Einstellungen: Design, Sprache, Einführung', 'Settings: design, language, introduction'], k: 'design farbe hell dunkel sprache englisch deutsch einführung tour theme colour light dark language english german intro',
    b: [`<p>Unter <b>Menü → Einstellungen</b> wählst du eines von 5 Designs, die <b>Sprache</b> (Deutsch/English), ob die <b>Einführung</b> beim Start gezeigt wird, und Exporte (Reise als Datei, Budget als Tabelle, Kalender, Route als GPX).</p>`,
        `<p>Under <b>Menu → Settings</b> you choose one of 5 designs, the <b>language</b> (Deutsch/English), whether the <b>introduction</b> is shown at start-up, and exports (trip as file, budget as spreadsheet, calendar, route as GPX).</p>`] },
  { id: 'japan', cat: 'memories', icon: 'torii', go: 'japan',
    t: ['Japan-Extras', 'Japan extras'], k: 'japan jr pass suica ic karte shinkansen fahrpreis japan rail pass ic card fare',
    b: [`<p>Bei Reisen nach Japan erscheint der Reiter <b>Japan</b>: Rechner, ob sich der JR Pass lohnt (mit Fahrpreisen der Strecken), IC-Karten-Guthaben (Suica/Pasmo) mit Buchungen und Japan-Tipps. Dazu passen die Sammel-Symbole für Gullideckel und Eki-Stempel.</p>`,
        `<p>For trips to Japan the <b>Japan</b> tab appears: a calculator showing whether the JR Pass pays off (with fares for your legs), IC card balance (Suica/Pasmo) with top-ups and Japan tips. The collection icons for manhole covers and station stamps fit nicely.</p>`] }
];
const HELP_CATS = { basics: ['Grundlagen', 'Basics'], before: ['Vor der Reise', 'Before the trip'], during: ['Unterwegs', 'On the road'], memories: ['Erinnerungen', 'Memories'], data: ['Daten & Einstellungen', 'Data & settings'] };
const hNorm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
function renderHelp(root, q = ''){
  const words = hNorm(q).split(/\s+/).filter(w => w.length > 1);
  const hit = a => !words.length || words.every(w => hNorm(L2(...a.t) + ' ' + L2(...a.b).replace(/<[^>]+>/g, ' ') + ' ' + a.k).includes(w));
  const mark = html => { if (!words.length) return html; return html.replace(/>([^<]+)</g, (m, t) => '>' + t.replace(new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark>$1</mark>') + '<'); };
  const list = HELP.filter(hit);
  root.querySelector('.help-res').innerHTML = !list.length
    ? `<div class="help-none">${ti('mood-confuzed')} ${L2('Nichts gefunden. Versuch ein anderes Wort, z. B. „Foto“, „Budget“ oder „offline“.', 'Nothing found. Try another word, e.g. "photo", "budget" or "offline".')}</div>`
    : Object.entries(HELP_CATS).map(([c, n]) => { const arts = list.filter(a => a.cat === c); return arts.length ? `<div class="help-cat">${L2(...n)}</div>` + arts.map(a =>
      `<details class="help-art" data-id="${a.id}" ${words.length ? 'open' : ''}><summary>${ti(a.icon)}<span>${mark('>' + esc(L2(...a.t)) + '<').slice(1, -1)}</span>${ti('chevron-down')}</summary>
        <div class="help-txt">${mark(L2(...a.b))}${a.go && state ? `<button type="button" class="help-go" data-go="${a.go}">${ti('arrow-right')} ${L2('Dorthin', 'Go there')}</button>` : ''}</div></details>`).join('') : ''; }).join('');
  root.querySelectorAll('.help-go').forEach(b => b.onclick = () => { $('#helpDlg').hidden = true; showPane(b.dataset.go); });
}
function setupHelp(root){
  root.innerHTML = `<div class="help-body"><div class="help-search">${ti('search')}<input type="search" placeholder="${L2('Hilfe durchsuchen, z. B. Tagebuch, Foto, offline …', 'Search help, e.g. journal, photo, offline …')}" aria-label="${L2('Hilfe durchsuchen', 'Search help')}"></div>
    <div class="help-tools"><button type="button" class="help-tour">${ti('player-play')} ${L2('Einführung ansehen', 'Watch the introduction')}</button></div>
    <div class="help-res"></div></div>`;
  const inp = root.querySelector('input');
  inp.oninput = () => renderHelp(root, inp.value);
  root.querySelector('.help-tour').onclick = () => { $('#helpDlg').hidden = true; openTour(false); };
  renderHelp(root);
}
function openHelp(q = ''){ const r = $('#helpBox'); setupHelp(r); if (q) { r.querySelector('input').value = q; renderHelp(r, q); } $('#helpDlg').hidden = false; setTimeout(() => r.querySelector('input').focus(), 60); }
$('#helpClose').onclick = () => { $('#helpDlg').hidden = true; };
$('#helpDlg').onclick = e => { if (e.target.id === 'helpDlg') $('#helpDlg').hidden = true; };
setupHelp($('#helpPane'));

// ---------- Einführung (Tour) & Ersteinrichtung ----------
const TOUR_KEY = 'reiseplaner.tour';                // 'off' = beim Start nicht zeigen
const SETUP_KEY = 'reiseplaner.setup';              // '1' = Sprache & Wohnort erledigt
const TOUR = [
  { icon: 'world', t: ['Willkommen beim Reiseplaner', 'Welcome to the travel planner'],
    b: ['Plane Reisen auf der Karte, Tag für Tag – mit Unterkünften, Flügen, Packliste, Budget und Tagebuch. Alles bleibt bei dir: im Browser und auf Wunsch in deinem Google Drive.', 'Plan trips on the map, day by day – with stays, flights, packing list, budget and journal. Everything stays with you: in your browser and, if you like, in your own Google Drive.'] },
  { icon: 'map-pin-plus', t: ['1. Reise anlegen & Orte planen', '1. Create a trip & plan places'],
    b: ['Tippe auf <b>Neue Reise</b>: Land, Zeitraum, Titelbild. Im <b>Reiseplan</b> suchst du Orte (auch per Google-Maps- oder TikTok-Link) und verteilst sie auf die Tage. Ziehen = Reihenfolge ändern.', 'Tap <b>New trip</b>: country, dates, cover picture. In the <b>Itinerary</b> you search places (also via Google Maps or TikTok links) and spread them over the days. Drag to change the order.'] },
  { icon: 'bed', t: ['2. Nächte & Flüge', '2. Nights & flights'],
    b: ['Jede Nacht ist ein Kästchen: <b>rot</b> fehlt, <b>grün</b> gebucht. Kopiere einfach deine Buchungs-Mail in <b>Buchungsbestätigung einfügen</b> – Flüge und Hotels werden erkannt.', 'Every night is a box: <b>red</b> missing, <b>green</b> booked. Just copy your booking email into <b>Paste booking confirmation</b> – flights and hotels are recognised.'] },
  { icon: 'traffic-lights', t: ['3. Vor der Reise', '3. Before the trip'],
    b: ['Der <b>Reise-Check</b> zeigt mit einer Ampel, was noch fehlt. Dazu Fristen (Check-in, Storno), Packliste nach Wetter, Budget mit Belegen, Notfall-Infos und Sprachführer.', 'The <b>Trip check</b> shows with a traffic light what is still missing. Plus deadlines (check-in, cancellation), packing list by weather, budget with receipts, emergency info and phrase guide.'] },
  { icon: 'sun', t: ['4. Unterwegs', '4. On the road'],
    b: ['Die <b>Heute-Ansicht</b> zeigt den Tag, Wetter und Sonnenzeiten, <b>In meiner Nähe</b> findet Sehenswertes und Essen. Bei Regen hilft <b>Plan B</b>. Angesehene Karten funktionieren auch offline.', 'The <b>Today view</b> shows the day, weather and sunrise/sunset; <b>Near me</b> finds sights and food. When it rains, <b>Plan B</b> helps. Maps you have viewed also work offline.'] },
  { icon: 'book', t: ['5. Erinnerungen', '5. Memories'],
    b: ['Im <b>Tagebuch</b> sammelst du Text, Fotos, Videos und Sprachnotizen. Daraus werden ein digitaler <b>Reisefilm</b>, ein <b>Fotobuch</b> und <b>Postkarten</b>. Nach Vorlieben kann man <b>Sammlungen</b> digital erstellen.', 'In the <b>Journal</b> you collect text, photos, videos and voice notes. They turn into a digital <b>trip film</b>, a <b>photo book</b> and <b>postcards</b>. Depending on your interests, you can create digital <b>collections</b>.'] },
  { icon: 'help-circle', t: ['Fragen? Die Hilfe weiß es', 'Questions? Help knows'],
    b: ['Im Reiter <b>Hilfe</b> (und im Menü des Startbildschirms) findest du eine Anleitung zu jeder Funktion – mit Suche. Diese Einführung kannst du dort jederzeit wieder ansehen.', 'The <b>Help</b> tab (and the home-screen menu) has a guide to every feature – with search. You can watch this introduction again there at any time.'], last: true }
];
let tourK = 0, tourSetup = false;
function openTour(setup){
  tourSetup = !!setup; tourK = 0;
  $('#tourDlg').hidden = false; renderTour();
}
function renderTour(){
  const box = $('#tourBox');
  if (tourSetup) {
    box.innerHTML = `<div class="help-body tour-in"><div class="tour-ic">${ti('world')}</div>
      <h2>Willkommen · Welcome</h2>
      <p>${L2('Bitte wähle zuerst deine Sprache und deinen Wohnort.', 'Please choose your language and your home town first.')}</p>
      <div class="tour-lang"><button type="button" data-l="de" class="${LANG === 'de' ? 'on' : ''}">🇩🇪 Deutsch</button><button type="button" data-l="en" class="${LANG === 'en' ? 'on' : ''}">🇬🇧 English</button></div>
      <form class="tour-home" autocomplete="off"><label>${ti('home')} ${L2('Wohnort (für die Erdkugel)', 'Home town (for the globe)')}</label>
        <div class="row"><input placeholder="${L2('z. B. Köln', 'e.g. Cologne')}" value="${esc(homePlace?.name || '')}"><button type="submit">${L2('Suchen', 'Search')}</button></div><ul class="results"></ul></form>
      <div class="tour-bar"><button type="button" class="tour-skip">${L2('Später', 'Later')}</button><span class="sp"></span><button type="button" class="primary tour-next">${L2('Weiter', 'Next')} ${ti('arrow-right')}</button></div></div>`;
    box.querySelectorAll('.tour-lang button').forEach(b => b.onclick = () => {
      if (b.dataset.l === LANG) return;
      localStorage.setItem('reiseplaner.lang', b.dataset.l); localStorage.setItem('reiseplaner.resumeSetup', '1'); location.reload();
    });
    const f = box.querySelector('.tour-home'), ul = f.querySelector('.results');
    f.onsubmit = async e => {
      e.preventDefault(); const q = f.querySelector('input').value.trim(); if (!q) return;
      ul.innerHTML = `<li>${L2('Suche …', 'Searching …')}</li>`;
      try {
        const d = await (await fetch(`${NOM}/search?format=jsonv2&limit=4&accept-language=${LANG}&q=${encodeURIComponent(q)}`)).json();
        ul.innerHTML = d.length ? '' : `<li>${L2('Nichts gefunden.', 'Nothing found.')}</li>`;
        d.forEach(p => { const li = document.createElement('li'), name = p.name || p.display_name.split(',')[0];
          li.innerHTML = `<span><b style="font-weight:500">${esc(name)}</b><small>${esc(p.display_name)}</small></span><button type="button">${ti('check')}</button>`;
          li.onclick = () => { homePlace = { name, lat: +p.lat, lon: +p.lon }; localStorage.setItem(HOME_KEY, JSON.stringify(homePlace)); findHomeCountry(); renderGlobeHint(); if (globe.ready) rotateTo(homePlace);
            f.querySelector('input').value = name; ul.innerHTML = `<li class="ok">${ti('circle-check')} ${esc(name)}</li>`; };
          ul.appendChild(li); });
      } catch { ul.innerHTML = `<li>${L2('Keine Internetverbindung.', 'No internet connection.')}</li>`; }
    };
    const done = () => { localStorage.setItem(SETUP_KEY, '1'); localStorage.removeItem('reiseplaner.resumeSetup'); };
    box.querySelector('.tour-skip').onclick = () => { done(); closeTour(); };
    box.querySelector('.tour-next').onclick = () => { done(); tourSetup = false; tourK = 0; renderTour(); };
    return;
  }
  const s = TOUR[tourK], on = localStorage.getItem(TOUR_KEY) === 'on';
  box.innerHTML = `<div class="help-body tour-in"><div class="tour-ic">${ti(s.icon)}</div><h2>${L2(...s.t)}</h2><p>${L2(...s.b)}</p>
    <div class="tour-dots">${TOUR.map((_, k) => `<i class="${k === tourK ? 'on' : ''}"></i>`).join('')}</div>
    ${s.last ? `<label class="check tour-again"><input type="checkbox" ${on ? 'checked' : ''}> ${L2('Einführung beim nächsten Start wieder zeigen', 'Show the introduction again at next start')}</label>` : ''}
    <div class="tour-bar">${s.last ? '' : `<button type="button" class="tour-skip">${L2('Überspringen', 'Skip')}</button>`}<span class="sp"></span>
      ${tourK ? `<button type="button" class="tour-back">${ti('arrow-left')} ${L2('Zurück', 'Back')}</button>` : ''}
      <button type="button" class="primary tour-next">${s.last ? L2('Los geht’s', 'Let’s go') : L2('Weiter', 'Next') + ' ' + ti('arrow-right')}</button></div></div>`;
  box.querySelector('.tour-back')?.addEventListener('click', () => { tourK--; renderTour(); });
  box.querySelector('.tour-skip')?.addEventListener('click', () => { localStorage.setItem(TOUR_KEY, 'off'); closeTour(); toast(L2('Die Einführung findest du jederzeit unter Hilfe.', 'You can find the introduction any time under Help.')); });
  box.querySelector('.tour-next').onclick = () => { if (s.last) { localStorage.setItem(TOUR_KEY, box.querySelector('.tour-again input').checked ? 'on' : 'off'); closeTour(); } else { tourK++; renderTour(); } };
}
function closeTour(){ $('#tourDlg').hidden = true; syncTourSetting(); }
document.addEventListener('keydown', e => {
  if ($('#tourDlg').hidden || tourSetup) return;
  if (e.key === 'ArrowRight' && tourK < TOUR.length - 1) { tourK++; renderTour(); }
  if (e.key === 'ArrowLeft' && tourK > 0) { tourK--; renderTour(); }
  if (e.key === 'Escape') closeTour();
});
// Einstellungen: Sprache & Einführung
function syncTourSetting(){ const c = $('#setTour'); if (c) c.checked = localStorage.getItem(TOUR_KEY) !== 'off'; }
function setLang(l){ if (l === LANG) return; localStorage.setItem('reiseplaner.lang', l); location.reload(); }
document.querySelectorAll('.lang-pick button').forEach(b => { b.classList.toggle('on', b.dataset.l === LANG); b.onclick = () => setLang(b.dataset.l); });
$('#setTour').onchange = e => localStorage.setItem(TOUR_KEY, e.target.checked ? 'on' : 'off');
$('#setTourNow').onclick = () => { $('#setDlg').hidden = true; openTour(false); };
$('#hmHelp').onclick = () => { $('#homeMenu').hidden = true; openHelp(); };
$('#hmLang').onclick = () => { $('#homeMenu').hidden = true; setLang(LANG === 'de' ? 'en' : 'de'); };
syncTourSetting();
// Beim Start: zuerst Ersteinrichtung (einmal), dann die Einführung (solange nicht abgeschaltet)
setTimeout(() => {
  if (new URLSearchParams(location.search).get('go')) return;              // Schnellstart vom App-Symbol: nicht stören
  if (!localStorage.getItem(SETUP_KEY) || localStorage.getItem('reiseplaner.resumeSetup')) openTour(true);
  else if (localStorage.getItem(TOUR_KEY) !== 'off') openTour(false);
}, 700);

// ---------- Früher bereiste Länder (vor der App) ----------
// Eigene Liste { updated, list: [{ cc, years, note }] } – wird über Google Drive abgeglichen und mitgesichert.
const PAST_KEY = 'reiseplaner.pastCountries';
const pastData = () => { const d = readJson(PAST_KEY, null); return d && Array.isArray(d.list) ? { ...d, wish: Array.isArray(d.wish) ? d.wish : [] } : { updated: 0, list: [], wish: [] }; };
const cleanPast = d => ({ updated: Number.isFinite(+d?.updated) ? +d.updated : 0,
  kinds: (Array.isArray(d?.kinds) ? d.kinds : []).filter(k => /^u-[\w-]{1,30}$/.test(k?.id) && str(k.label, 40).trim()).slice(0, 60).map(k => ({ id: k.id, label: str(k.label, 40).trim(), icon: /^[a-z0-9-]{2,40}$/.test(k.icon || '') ? k.icon : 'star' })),
  wish: (Array.isArray(d?.wish) ? d.wish : []).filter(x => CODES.includes(x?.cc)).slice(0, 300).map(x => ({ cc: x.cc, note: str(x.note, 200).trim() })).filter((x, i, a) => a.findIndex(y => y.cc === x.cc) === i),
  list: (Array.isArray(d?.list) ? d.list : []).filter(x => CODES.includes(x?.cc)).slice(0, 300)
    .map(x => ({ cc: x.cc, years: str(x.years, 60).trim(), note: str(x.note, 200).trim() }))
    .filter((x, i, a) => a.findIndex(y => y.cc === x.cc) === i) });
function savePast(list, wish = pastData().wish){
  localStorage.setItem(PAST_KEY, JSON.stringify({ ...pastData(), updated: Date.now(), list, wish }));
  localStorage.setItem('reiseplaner.lastChange', Date.now());
  if (typeof scheduleSync === 'function') scheduleSync();
  featCache = {}; if (globe.ready) drawGlobe();
}
const pastSet = () => new Set(pastData().list.map(x => x.cc));
const ccName = cc => { try { return new Intl.DisplayNames([LANG], { type: 'region' }).of(cc); } catch { return cc; } };
// Kartenfläche zu einem Ländercode (Namen wie in „world-atlas“)
const ccFeature = cc => globe.countries?.find(x => x.properties?.name === (GLOBE_NAMES[cc] || new Intl.DisplayNames(['en'], { type: 'region' }).of(cc))) || null;
let featToCc = null;
const featureCc = f => { if (!featToCc) { featToCc = new Map(); CODES.forEach(cc => { const g = ccFeature(cc); if (g && !featToCc.has(g)) featToCc.set(g, cc); }); } return featToCc.get(f) || null; };
// Status eines Landes: Reisen der App + eigener Eintrag
function countryInfo(cc){
  const ts = trips.filter(t => t.country === cc).sort((a, b) => (b.start || '').localeCompare(a.start || ''));
  return { cc, trips: ts, done: ts.some(t => tripStatus(t) === 'done'), planned: ts.some(t => tripStatus(t) !== 'done'), past: pastData().list.find(x => x.cc === cc) || null, wish: pastData().wish.find(x => x.cc === cc) || null };
}
let stSel = null;
let stOpen = new Set();
function renderStatCountries(){
  const st = countryStatus(), cities = drawStatMap(), ORDER = { done: 0, past: 1, plan: 2, wish: 3 };
  const all = [...st.keys()].sort((a, b) => ORDER[st.get(a)] - ORDER[st.get(b)] || ccName(a).localeCompare(ccName(b), LOC));
  const ICON = { done: 'circle-check', past: 'history', plan: 'clock', wish: 'heart' };
  const box = $('#stCountries');
  box.innerHTML = all.map(cc => {
    const s = st.get(cc), cs = cities.filter(c => c.cc === cc).sort((a, b) => (b.nights - a.nights) || (b.stops - a.stops)), nights = cs.reduce((a, c) => a + c.nights, 0), p = pastData().list.find(x => x.cc === cc);
    const sub = [cs.length ? `${cs.length} ${cs.length === 1 ? L2('Stadt', 'city') : L2('Städte', 'cities')}` : '', nights ? `${nights} ${nights === 1 ? L2('Nacht', 'night') : L2('Nächte', 'nights')}` : '', p?.years || '', s === 'wish' ? L2('Wunschziel', 'dream destination') : ''].filter(Boolean).join(' · ');
    const open = stOpen.has(cc);
    return `<div class="cl ${s}${stSel === cc ? ' sel' : ''}"><button type="button" class="cl-h" data-cc="${cc}">${ti(ICON[s])}<span>${esc(ccName(cc))}<small>${esc(sub)}</small></span>${cs.length ? ti(open ? 'chevron-up' : 'chevron-down') : ''}</button>
      ${cs.length && open ? `<div class="cl-c">${cs.map((c, k) => `<button type="button" class="cl-city" data-cc="${cc}" data-k="${k}"><i class="dt" style="background:${ST_COL[c.status]}"></i><span>${esc(c.name)}<small>${esc(c.trips.map(x => tripTitle(x.t) + (x.t.start ? ' · ' + rangeShort(x.t) : '')).join(' / '))}</small></span><em>${c.nights ? c.nights + ' ' + L2('N.', 'n.') : c.stops + ' ' + L2('Stopps', 'stops')}</em></button>`).join('')}</div>` : ''}</div>`;
  }).join('') || `<div class="cl-empty">${L2('Noch keine Reise abgeschlossen.', 'No trip completed yet.')}</div>`;
  box.querySelectorAll('.cl-h').forEach(b => b.onclick = () => { const cc = b.dataset.cc; stOpen.has(cc) ? stOpen.delete(cc) : stOpen.add(cc); selectCountry(cc); });
  box.querySelectorAll('.cl-city').forEach(b => b.onclick = () => {
    const c = cities.filter(x => x.cc === b.dataset.cc).sort((a, b) => (b.nights - a.nights) || (b.stops - a.stops))[+b.dataset.k]; if (!c) return;
    $('#stMapWrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
    smap.flyTo([c.lat, c.lon], 11, { duration: .8 });
    smCities.eachLayer(m => { const ll = m.getLatLng(); if (Math.abs(ll.lat - c.lat) < 1e-6 && Math.abs(ll.lng - c.lon) < 1e-6) setTimeout(() => m.openPopup(), 900); });
  });
}
function selectCountry(cc, fromMap){
  stSel = cc;
  if (!fromMap && smap && globe.ready) { const f = ccFeature(cc); if (f) { try { smap.flyToBounds(L.geoJSON(f).getBounds(), { maxZoom: 6, padding: [20, 20], duration: .8 }); } catch {} } } const I = countryInfo(cc), box = $('#stInfo');
  const st = t => { const s = tripStatus(t); return s === 'done' ? (t.end && t.end >= todayIso() ? L2('läuft gerade', 'ongoing') : L2('war da', 'visited')) : s === 'planned' ? L2('geplant', 'planned') : L2('Idee', 'idea'); };
  box.hidden = false;
  box.innerHTML = `<div class="sti-h"><b>${esc(ccName(cc))}</b><button type="button" class="x" aria-label="${L2('Schließen', 'Close')}">${ti('x')}</button></div>
    ${I.trips.length ? `<div class="sti-l">${I.trips.map(t => `<button type="button" class="sti-t" data-id="${t.id}">${ti(tripStatus(t) === 'done' ? 'circle-check' : 'plane-departure')}<span>${esc(tripTitle(t))}<small>${esc(t.start ? rangeShort(t) : L2('ohne Datum', 'no dates'))} · ${st(t)}</small></span>${ti('chevron-right')}</button>`).join('')}</div>` : ''}
    <div class="sti-past">
      <label class="check"><input type="checkbox" id="stPastOn" ${I.past ? 'checked' : ''}> ${L2('Früher schon dort gewesen (ohne Reise in der App)', 'Been there before (without a trip in the app)')}</label>
      <div class="sti-f" ${I.past ? '' : 'hidden'}><input id="stPastYears" maxlength="60" placeholder="${L2('Jahre, z. B. 2015, 2019', 'Years, e.g. 2015, 2019')}" value="${esc(I.past?.years || '')}">
        <input id="stPastNote" maxlength="200" placeholder="${L2('Notiz, z. B. Rundreise mit Mama', 'Note, e.g. round trip with Mum')}" value="${esc(I.past?.note || '')}"></div>
    </div>
    <div class="sti-past"><label class="check"><input type="checkbox" id="stWishOn" ${I.wish ? 'checked' : ''}> ${ti('heart')} ${L2('Wunschziel – will ich noch hin', 'Dream destination – want to go')}</label>
      <div class="sti-f one" ${I.wish ? '' : 'hidden'}><input id="stWishNote" maxlength="200" placeholder="${L2('Was reizt dich dort? z. B. Polarlichter', 'What attracts you? e.g. northern lights')}" value="${esc(I.wish?.note || '')}"></div></div>
    ${I.wish && !I.trips.length ? `<button type="button" class="gold-btn sti-plan" id="stNewTrip2">${ti('plane-departure')} ${L2('Daraus eine Reise planen', 'Turn it into a trip')}</button>` : ''}
    ${!I.trips.length && !I.past && !I.wish ? `<div class="sti-hint">${L2('Noch keine Reise in dieses Land.', 'No trip to this country yet.')} <button type="button" class="linklike" id="stNewTrip">${L2('Reise planen', 'Plan a trip')}</button></div>` : ''}`;
  box.querySelector('.x').onclick = () => { stSel = null; box.hidden = true; renderStatCountries(); };
  box.querySelectorAll('.sti-t').forEach(b => b.onclick = () => { $('#statDlg').hidden = true; openTrip(b.dataset.id); });
  const upd = () => {
    const list = pastData().list.filter(x => x.cc !== cc);
    if ($('#stPastOn').checked) list.push({ cc, years: $('#stPastYears').value.trim(), note: $('#stPastNote').value.trim() });
    savePast(list); box.querySelector('.sti-f').hidden = !$('#stPastOn').checked; refreshStatTiles(); renderStatCountries();
  };
  $('#stPastOn').onchange = () => { upd(); if ($('#stPastOn').checked) $('#stPastYears').focus(); };
  ['stPastYears', 'stPastNote'].forEach(id => $('#' + id).addEventListener('change', upd));
  const wupd = () => {
    const wish = pastData().wish.filter(x => x.cc !== cc);
    if ($('#stWishOn').checked) wish.push({ cc, note: $('#stWishNote').value.trim() });
    savePast(pastData().list, wish); selectCountry(cc);
  };
  $('#stWishOn').onchange = () => { wupd(); if ($('#stWishOn').checked) $('#stWishNote')?.focus(); };
  $('#stWishNote').addEventListener('change', wupd);
  const plan = () => { $('#statDlg').hidden = true; openDialog(null); setTimeout(() => { const f = $('#fCountry'); if (f) { f.value = cc; f.dispatchEvent(new Event('change')); } }, 80); };
  $('#stNewTrip')?.addEventListener('click', plan); $('#stNewTrip2')?.addEventListener('click', plan);
  renderStatCountries();
}
// „Land hinzufügen“: Suchfeld mit allen Ländern
function fillPastPicker(){
  const dl = $('#stPastList'); if (dl.options.length) return;
  dl.innerHTML = CODES.map(cc => `<option value="${esc(ccName(cc))}"></option>`).join('');
}
let stAddMode = 'past';
const toggleAdd = mode => { fillPastPicker(); const open = $('#stAddRow').hidden || stAddMode !== mode; stAddMode = mode; $('#stAddRow').hidden = !open;
  $('#stAddQ').placeholder = mode === 'wish' ? L2('Wunschziel, z. B. Island', 'Dream destination, e.g. Iceland') : L2('Land, z. B. Frankreich', 'Country, e.g. France'); if (open) $('#stAddQ').focus(); };
$('#stAddPast').onclick = () => toggleAdd('past');
$('#stAddWish').onclick = () => toggleAdd('wish');
$('#stAddGo').onclick = () => {
  const q = $('#stAddQ').value.trim().toLowerCase(); if (!q) return;
  const cc = CODES.find(c => ccName(c).toLowerCase() === q) || CODES.find(c => ccName(c).toLowerCase().startsWith(q)) || (q.length === 2 && CODES.includes(q.toUpperCase()) ? q.toUpperCase() : null);
  if (!cc) { toast(L2('Land nicht gefunden – bitte aus der Liste wählen.', 'Country not found – please pick from the list.'), true); return; }
  if (stAddMode === 'wish') { const w = pastData().wish; if (!w.some(x => x.cc === cc)) { w.push({ cc, note: '' }); savePast(pastData().list, w); } }
  else { const list = pastData().list; if (!list.some(x => x.cc === cc)) { list.push({ cc, years: '', note: '' }); savePast(list); } }
  $('#stAddQ').value = ''; $('#stAddRow').hidden = true; refreshStatTiles(); selectCountry(cc);
  setTimeout(() => (stAddMode === 'wish' ? $('#stWishNote') : $('#stPastYears'))?.focus(), 50);
};
$('#stAddQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#stAddGo').click(); } });

// ---------- Taxi-Karte ----------
// Name und Adresse der Unterkunft groß in der Landessprache/-schrift – zum Vorzeigen bei Taxi, Rezeption, Passanten.
// Die lokale Adresse kommt von OpenStreetMap (Nominatim, Landessprache) und wird auf dem Gerät gemerkt.
const TAXI_KEY = 'reiseplaner.taxi';
const TAXI_PHRASE = { ja: 'この住所までお願いします。', 'zh-CN': '请带我去这个地址。', 'zh-TW': '請帶我去這個地址。', ko: '이 주소로 가 주세요.', th: 'กรุณาพาไปที่อยู่นี้',
  vi: 'Làm ơn đưa tôi đến địa chỉ này.', fr: 'Veuillez m’emmener à cette adresse, s’il vous plaît.', es: 'Por favor, lléveme a esta dirección.', it: 'Mi porti a questo indirizzo, per favore.',
  pt: 'Por favor, leve-me a este endereço.', el: 'Παρακαλώ, πηγαίνετέ με σε αυτή τη διεύθυνση.', tr: 'Lütfen beni bu adrese götürün.', en: 'Please take me to this address.',
  de: 'Bitte bringen Sie mich zu dieser Adresse.', nl: 'Breng me alstublieft naar dit adres.', ar: 'من فضلك خذني إلى هذا العنوان.', hr: 'Molim vas, odvezite me na ovu adresu.',
  pl: 'Proszę mnie zawieźć pod ten adres.', cs: 'Prosím, odvezte mě na tuto adresu.', hu: 'Kérem, vigyen el erre a címre.', id: 'Tolong antar saya ke alamat ini.', ms: 'Tolong bawa saya ke alamat ini.' };
async function taxiInfo(y){
  const lang = LANG_OF[state.country] || 'en', key = `${y.lat?.toFixed(5)},${y.lon?.toFixed(5)}|${lang}|${y.name}`;
  const cache = readJson(TAXI_KEY, {});
  if (cache[key]) return cache[key];
  if (y.lat == null) return null;
  try {
    const l2 = lang.split('-')[0], ACC = ['hotel', 'hostel', 'guest_house', 'apartment', 'motel', 'chalet', 'alpine_hut', 'camp_site'];
    const d = await (await fetch(`${NOM}/reverse?format=jsonv2&zoom=18&namedetails=1&addressdetails=1&accept-language=${l2}&lat=${y.lat}&lon=${y.lon}`)).json();
    // Name nur, wenn OSM den Punkt sicher als Unterkunft kennt – sonst im Umkreis nach dem Namen der Unterkunft suchen
    let hit = d.category === 'tourism' && ACC.includes(d.type) ? d : null;
    if (!hit) {
      const r = .004, vb = [y.lon - r, y.lat + r, y.lon + r, y.lat - r].join(',');
      const q = String(y.name).replace(/\b(hotel|hostel)\b/gi, ' $1 ').trim();
      try { hit = (await (await fetch(`${NOM}/search?format=jsonv2&limit=3&namedetails=1&addressdetails=1&bounded=1&viewbox=${vb}&accept-language=${l2}&q=${encodeURIComponent(q)}`)).json())
        .find(x => x.category === 'tourism' && ACC.includes(x.type)) || null; } catch {}
    }
    const src = hit || d, nd = hit?.namedetails || {}, a = src.address || {};
    const name = hit ? (nd['name:' + l2] || nd.name || hit.name || '') : '';
    const parts = String(src.display_name || '').split(',').map(x => x.trim()).filter(x => x && x !== name && x !== a.country);
    // Ostasien: Adresse vom Großen zum Kleinen, Postleitzahl vorn (so wie sie dort geschrieben wird)
    let addr = parts.join(', ');
    if (['ja', 'zh', 'ko'].includes(l2)) {
      const pc = a.postcode && parts.includes(a.postcode) ? a.postcode : '';
      const rest = parts.filter(x => x !== pc), uniq = rest.filter(x => !rest.some(o => o !== x && o.startsWith(x)));   // „歌舞伎町“ steckt in „歌舞伎町一丁目“
      addr = (pc ? (l2 === 'ja' ? '〒' : '') + pc + ' ' : '') + uniq.reverse().join(l2 === 'ko' ? ' ' : '');
    }
    const out = { name, addr, at: Date.now() };
    cache[key] = out;
    const keys = Object.keys(cache); if (keys.length > 80) keys.sort((p, q) => cache[p].at - cache[q].at).slice(0, keys.length - 80).forEach(k => delete cache[k]);
    try { localStorage.setItem(TAXI_KEY, JSON.stringify(cache)); } catch {}
    return out;
  } catch { return null; }
}
async function openTaxi(y){
  const lang = LANG_OF[state.country] || 'en', phrase = TAXI_PHRASE[lang] || TAXI_PHRASE[lang.split('-')[0]] || TAXI_PHRASE.en;
  const draw = info => {
    const local = info?.name && info.name.toLowerCase() !== y.name.toLowerCase() ? info.name : '';
    openBig(`<div class="taxi notr" lang="${lang}">
      <div class="tx-k">${ti('car')} ${L2('Taxi-Karte', 'Taxi card')} · ${esc(ccName(state.country))}</div>
      <div class="tx-ph">${esc(phrase)}</div>
      ${local ? `<div class="tx-n">${esc(local)}</div>` : ''}
      <div class="tx-n${local ? ' small' : ''}">${esc(y.name)}</div>
      ${info?.addr ? `<div class="tx-a">${esc(info.addr)}</div>` : info === undefined ? `<div class="tx-a muted">${L2('Adresse in Landessprache wird geladen …', 'Loading address in local language …')}</div>` : ''}
      ${y.addr ? `<div class="tx-a2">${esc(y.addr)}</div>` : ''}
      <div class="tx-bar">
        ${y.lat != null ? `<a class="btn" target="_blank" rel="noopener" href="${navUrl(y, 'car')}">${ti('car')} ${L2('Mit dem Auto', 'By car')}</a>
        <a class="btn" target="_blank" rel="noopener" href="${navUrl(y, 'walk')}">${ti('walk')} ${L2('Zu Fuß', 'On foot')}</a>
        <a class="btn" target="_blank" rel="noopener" href="${navUrl(y, 'train')}">${ti('bus')} ${L2('Bus & Bahn', 'Public transport')}</a>` : ''}
        ${'speechSynthesis' in window ? `<button type="button" class="btn" id="txSay">${ti('volume')} ${L2('Vorlesen', 'Read aloud')}</button>` : ''}
      </div>
      ${y.lat == null ? `<div class="tx-hint">${L2('Tipp: Trag die Unterkunft auf der Karte ein, dann erscheint hier die Adresse in Landesschrift und die Navigation.', 'Tip: place the stay on the map to get the address in local script and navigation.')}</div>` : ''}
    </div>`, 'taxi-box');
    $('#txSay')?.addEventListener('click', () => { const u = new SpeechSynthesisUtterance(`${phrase} ${local || y.name}. ${info?.addr || y.addr || ''}`); u.lang = lang; speechSynthesis.cancel(); speechSynthesis.speak(u); });
  };
  draw(y.lat != null ? undefined : null);
  if (y.lat != null) { const info = await taxiInfo(y); if (!$('#bigDlg').hidden && $('#bigBox .taxi')) draw(info); }
}

// ---------- Packliste pro Person ----------
// who: '' = gemeinsam (einer packt es für alle), '*' = jeder braucht eins (jeder hakt selbst ab), sonst = Person.
let packView = '';
const packPv = () => { const tv = travelers(); return tv.length > 1 && tv.some(t => t.id === packView) ? packView : ''; };
const packVis = (p, pv) => !pv || !p.who || p.who === '*' || p.who === pv;
const packDone = (p, pv) => p.who === '*' ? (pv ? (p.doneBy || []).includes(pv) : travelers().length > 0 && travelers().every(t => (p.doneBy || []).includes(t.id))) : !!p.done;
function packToggle(p, pv){
  if (p.who !== '*') { p.done = !p.done; return; }
  const s = new Set(p.doneBy || []);
  if (pv) s.has(pv) ? s.delete(pv) : s.add(pv);
  else if (packDone(p, '')) s.clear(); else travelers().forEach(t => s.add(t.id));
  p.doneBy = [...s];
}
function packWhoLabel(p){
  if (p.who === '*') { const n = (p.doneBy || []).length, all = travelers().length; return `${ti('users')}<span>${L2('jeder', 'each')} ${n}/${all}</span>`; }
  if (p.who) return `${ti('user')}<span>${esc(tName(p.who))}</span>`;
  return `${ti('user-plus')}`;
}
function openPackWho(btn, p){
  closeModePicker();
  const tv = travelers(), menu = document.createElement('div');
  menu.className = 'mode-pick who-pick'; menu.id = 'modePick';
  const opt = (v, label, icon) => `<button type="button" class="pw-o${(p.who || '') === v ? ' on' : ''}" data-v="${v}">${ti(icon)} ${label}</button>`;
  menu.innerHTML = `<div class="wp-h">${L2('Wer packt das ein?', 'Who packs this?')}</div>
    ${opt('', L2('Gemeinsam – einer für alle', 'Shared – one for everyone'), 'users-group')}
    ${opt('*', L2('Jeder braucht eins', 'Everyone needs one'), 'users')}
    ${tv.map(t => opt(t.id, esc(t.name), 'user')).join('')}`;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
  menu.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  menu.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  menu.querySelectorAll('.pw-o').forEach(b => b.onclick = () => {
    const v = b.dataset.v;
    if (v === '*') { p.doneBy = p.done ? tv.map(t => t.id) : []; delete p.done; p.done = false; }
    else if (p.who === '*') { p.done = packDone(p, ''); delete p.doneBy; }
    if (v) p.who = v; else delete p.who;
    if (v !== '*') delete p.doneBy;
    closeModePicker(); save(); renderPack();
  });
  setTimeout(() => document.addEventListener('pointerdown', outsidePick), 0);
}
function renderPackWho(){
  const box = $('#packWho'), tv = travelers();
  if (tv.length < 2) { box.hidden = true; packView = ''; return; }
  box.hidden = false;
  const pv = packPv(), cnt = id => { const l = (state.packing || []).filter(p => packVis(p, id)); return `${l.filter(p => packDone(p, id)).length}/${l.length}`; };
  box.innerHTML = `<button type="button" class="${pv ? '' : 'on'}" data-v="">${ti('users-group')} ${L2('Alle', 'All')} <small>${cnt('')}</small></button>`
    + tv.map(t => `<button type="button" class="${pv === t.id ? 'on' : ''}" data-v="${t.id}">${ti('user')} ${esc(t.name)} <small>${cnt(t.id)}</small></button>`).join('');
  box.querySelectorAll('button').forEach(b => b.onclick = () => { packView = b.dataset.v; renderPack(); });
}

// ---------- Kartennachweis für weitere Karten: unten rechts, nach kurzer Zeit als kleiner i-Knopf ----------
function compactAttr(m){
  m.attributionControl.setPrefix(false);
  m.attributionControl.setPosition('bottomright');
  const el = m.attributionControl.getContainer();
  let tm = setTimeout(() => el.classList.add('mini'), 3500);
  el.addEventListener('click', e => { if (!el.classList.contains('mini')) return; e.preventDefault(); e.stopPropagation(); el.classList.remove('mini'); clearTimeout(tm); tm = setTimeout(() => el.classList.add('mini'), 6000); }, true);
  m.on('movestart', () => { clearTimeout(tm); tm = setTimeout(() => el.classList.add('mini'), 800); });
}

// ---------- Orte auf der Karte antippen: Geschäfte, Parks, Einrichtungen … in der Nähe ----------
// Photon (komoot, freie OSM-Suche) liefert mehrere benannte Orte rund um den Punkt; Ersatz: Nominatim (ein Ort).
const POI_KEYS = ['amenity', 'shop', 'tourism', 'leisure', 'historic', 'natural', 'craft', 'office', 'railway', 'public_transport', 'aeroway', 'man_made', 'building'];
const POI_LABEL = { restaurant: ['Restaurant', 'Restaurant'], cafe: ['Café', 'Café'], bar: ['Bar', 'Bar'], pub: ['Kneipe', 'Pub'], fast_food: ['Imbiss', 'Fast food'], ice_cream: ['Eisdiele', 'Ice cream'],
  supermarket: ['Supermarkt', 'Supermarket'], convenience: ['Laden / Konbini', 'Convenience store'], bakery: ['Bäckerei', 'Bakery'], clothes: ['Kleidung', 'Clothes'], mall: ['Einkaufszentrum', 'Mall'],
  department_store: ['Kaufhaus', 'Department store'], gift: ['Souvenirs', 'Gifts'], books: ['Buchladen', 'Bookshop'], shoes: ['Schuhe', 'Shoes'], electronics: ['Elektronik', 'Electronics'], toys: ['Spielzeug', 'Toys'],
  anime: ['Anime-Shop', 'Anime shop'], games: ['Spiele', 'Games'], marketplace: ['Markt', 'Market'], park: ['Park', 'Park'], garden: ['Garten', 'Garden'], playground: ['Spielplatz', 'Playground'],
  museum: ['Museum', 'Museum'], gallery: ['Galerie', 'Gallery'], attraction: ['Sehenswürdigkeit', 'Attraction'], viewpoint: ['Aussichtspunkt', 'Viewpoint'], artwork: ['Kunstwerk', 'Artwork'],
  hotel: ['Hotel', 'Hotel'], hostel: ['Hostel', 'Hostel'], guest_house: ['Pension', 'Guest house'], place_of_worship: ['Gotteshaus', 'Place of worship'], toilets: ['Toiletten', 'Toilets'],
  pharmacy: ['Apotheke', 'Pharmacy'], hospital: ['Krankenhaus', 'Hospital'], atm: ['Geldautomat', 'ATM'], bank: ['Bank', 'Bank'], station: ['Bahnhof', 'Station'], ticket: ['Tickets', 'Tickets'],
  monument: ['Denkmal', 'Monument'], memorial: ['Gedenkstätte', 'Memorial'], tomb: ['Grabmal', 'Tomb'], castle: ['Burg / Schloss', 'Castle'], ruins: ['Ruine', 'Ruins'], beach: ['Strand', 'Beach'],
  peak: ['Gipfel', 'Peak'], theatre: ['Theater', 'Theatre'], cinema: ['Kino', 'Cinema'], zoo: ['Zoo', 'Zoo'], aquarium: ['Aquarium', 'Aquarium'], theme_park: ['Freizeitpark', 'Theme park'],
  information: ['Touristen-Info', 'Tourist info'], fountain: ['Brunnen', 'Fountain'], shrine: ['Schrein', 'Shrine'], temple: ['Tempel', 'Temple'], library: ['Bibliothek', 'Library'],
  stadium: ['Stadion', 'Stadium'], spa: ['Spa', 'Spa'], swimming_pool: ['Schwimmbad', 'Pool'], bicycle_rental: ['Radverleih', 'Bike rental'], parking: ['Parkplatz', 'Parking'], fuel: ['Tankstelle', 'Petrol station'],
  nature_reserve: ['Naturschutzgebiet', 'Nature reserve'], water_park: ['Wasserpark', 'Water park'], arcade: ['Spielhalle', 'Arcade'], amusement_arcade: ['Spielhalle', 'Arcade'], hot_spring: ['Thermalquelle / Onsen', 'Hot spring'], jewelry: ['Schmuck', 'Jewellery'], hairdresser: ['Friseur', 'Hairdresser'], wine: ['Weinhandlung', 'Wine shop'], deli: ['Feinkost', 'Deli'], confectionery: ['Süßwaren', 'Sweets'], cosmetics: ['Kosmetik', 'Cosmetics'], sports: ['Sport', 'Sports'], art: ['Kunst', 'Art'], antiques: ['Antiquitäten', 'Antiques'], second_hand: ['Second Hand', 'Second-hand'], camera: ['Kamera / Foto', 'Camera'], music: ['Musik', 'Music'] };
const poiLabel = (k, v) => { const l = POI_LABEL[v]; return l ? L2(...l) : String(v || k || '').replace(/_/g, ' '); };
async function nearbyPois(lat, lon){
  try {
    const d = await (await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lon}&limit=20&radius=0.12&lang=${LANG}`)).json();
    const seen = new Set();
    return (d.features || []).map(f => ({ name: f.properties.name, key: f.properties.osm_key, val: f.properties.osm_value, lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0],
      where: [f.properties.street, f.properties.city].filter(Boolean).join(', ') }))
      .filter(p => p.name && POI_KEYS.includes(p.key) && !(p.key === 'building' && ['yes', 'house', 'residential', 'apartments'].includes(p.val)))
      .filter(p => { const k = p.name + '|' + p.val; if (seen.has(k)) return false; seen.add(k); return true; })
      .map(p => ({ ...p, d: airDist({ lat, lon }, p) })).sort((a, b) => a.d - b.d).slice(0, 8);
  } catch { return null; }
}
async function mapTap(e){
  const { lat, lng } = e.latlng;
  if (photoPick) {                                    // Foto-Ort wird gerade gewählt
    const ph = jEntry(photoPick.date).photos.find(p => p.id === photoPick.id); photoPick = null;
    if (ph) { ph.lat = Math.round(lat * 1e6) / 1e6; ph.lon = Math.round(lng * 1e6) / 1e6; save(); renderPhotoMarkers(); toast(L2('Ort für das Foto gespeichert.', 'Photo location saved.')); }
    return;
  }
  const div = document.createElement('div'); div.className = 'poi-pop';
  div.innerHTML = `<div class="pp-h">${ti('map-search')} ${L2('Was ist hier?', 'What’s here?')}<button type="button" class="pp-trbtn${ppTransOn() ? ' on' : ''}" title="${L2('Übersetzung der Namen ein/aus', 'Name translation on/off')}">${ti('language')}${L2('Übersetzen', 'Translate')}</button></div><div class="pp-list"><div class="pp-wait">${L2('Orte in der Nähe werden gesucht …', 'Looking for places nearby …')}</div></div>`;
  const pop = L.popup({ maxWidth: 320, minWidth: 250, className: 'poi-popup' }).setLatLng(e.latlng).setContent(div).openOn(map);
  const [pois, exact] = await Promise.all([nearbyPois(lat, lng), reverse(lat, lng)]);
  if (!map.hasLayer(pop)) return;
  const rows = (pois || []).map(p => ({ name: p.name, sub: `${poiLabel(p.key, p.val)}${p.d > 15 ? ` · ${Math.round(p.d)} m` : ''}`, lat: p.lat, lon: p.lon, icon: osmIcon(p.key, p.val), where: p.where }));
  rows.push({ name: exact || `${L2('Punkt', 'Point')} ${lat.toFixed(4)}, ${lng.toFixed(4)}`, sub: L2('genau dieser Punkt', 'exactly this point'), lat, lon: lng, icon: null, where: '', point: true });
  const list = div.querySelector('.pp-list'); list.innerHTML = '';
  rows.forEach(r => {
    const row = document.createElement('div'); row.className = 'pp-row' + (r.point ? ' pt' : '');
    row.innerHTML = `${ti(r.icon && STOP_ICONS[r.icon] ? STOP_ICONS[r.icon].icon : r.point ? 'map-pin' : 'point')}<span><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></span>
      <button type="button" class="pp-mk" title="${L2('Auf die Merkliste', 'Add to wishlist')}" aria-label="${L2('Auf die Merkliste', 'Add to wishlist')}">${ti('bookmark')}</button>
      <button type="button" class="pp-add" title="${esc(L2('Zu ', 'Add to ') + targetLabel())}" aria-label="${esc(L2('Zur Route', 'Add to route'))}">${ti('plus')}</button>`;
    row.querySelector('.pp-mk').onclick = () => { remember(r.name, r.lat, r.lon, r.where.split(',')[0] || '', r.icon); map.closePopup(); };
    row.querySelector('.pp-add').onclick = () => { addStop(r.name, r.lat, r.lon, { ...(r.icon ? { icon: r.icon } : {}), ...(r.tr ? { trans: r.tr } : {}) }); map.closePopup(); };
    row.querySelector('span').onclick = () => map.flyTo([r.lat, r.lon], Math.max(map.getZoom(), 17));
    list.appendChild(row);
  });
  if (pois === null) list.insertAdjacentHTML('afterbegin', `<div class="pp-wait">${L2('Orte in der Nähe konnten nicht geladen werden.', 'Couldn’t load nearby places.')}</div>`);
  pop.update();
  // Übersetzung der Namen nachladen (z. B. Japanisch → Deutsch) und klein unter den Namen schreiben
  const showTr = () => rows.forEach((r, k) => {
    const row = list.children[k + (pois === null ? 1 : 0)]; if (!row || r.point) return;
    row.querySelector('.pp-tr')?.remove();
    if (ppTransOn() && r.tr) row.querySelector('span b').insertAdjacentHTML('afterend', `<i class="pp-tr">≈ ${esc(r.tr)}</i>`);
  });
  const fill = async () => {
    await Promise.all(rows.filter(r => !r.point && r.tr === undefined).map(async r => { r.tr = await nameTranslation(r.name) || ''; }));
    if (map.hasLayer(pop)) { showTr(); pop.update(); }
  };
  div.querySelector('.pp-trbtn').onclick = e => {
    const on = !ppTransOn(); localStorage.setItem(PP_TRANS, on ? '1' : '0'); e.currentTarget.classList.toggle('on', on);
    if (on) fill(); else { showTr(); pop.update(); }
  };
  if (ppTransOn()) fill();
}
// Sprache eines Namens an der Schrift erkennen (sonst: Sprache des Reiselands)
const PP_TRANS = 'reiseplaner.ppTrans';
const ppTransOn = () => localStorage.getItem(PP_TRANS) !== '0';
function nameLang(s){
  const cc = state?.country;
  if (/[\u3040-\u30ff]/.test(s)) return 'ja';
  if (/[\uac00-\ud7af\u1100-\u11ff]/.test(s)) return 'ko';
  if (/[\u4e00-\u9fff]/.test(s)) return cc === 'JP' ? 'ja' : cc === 'TW' || cc === 'HK' ? 'zh-TW' : 'zh-CN';
  if (/[\u0e00-\u0e7f]/.test(s)) return 'th';
  if (/[\u0400-\u04ff]/.test(s)) return cc === 'UA' ? 'uk' : cc === 'BG' ? 'bg' : cc === 'RS' || cc === 'ME' ? 'sr' : cc === 'MK' ? 'mk' : 'ru';
  if (/[\u0370-\u03ff]/.test(s)) return 'el';
  if (/[\u0590-\u05ff]/.test(s)) return 'he';
  if (/[\u0600-\u06ff]/.test(s)) return 'ar';
  if (/[\u10a0-\u10ff]/.test(s)) return 'ka';
  return cc && !GERMAN.includes(cc) ? LANG_OF[cc] || null : null;
}
async function nameTranslation(name){
  const from = nameLang(name), to = LANG === 'en' ? 'en' : 'de';
  if (!from || from === to || !navigator.onLine) return null;
  return translateText(name, from, to);
}

// ---------- Weltkarte der Reisebilanz: zoombar, mit Städten, Vollbild ----------
let smap = null, smCountries = null, smCities = null, smCityRetry = 0, stSkipPop = false;   // stSkipPop: Zurück aus dem Vollbild ist kein Seitenwechsel
const ST_COL = { done: '#e2b84a', past: '#ecd29a', plan: '#3fd0c9', wish: '#be8cff' };
function countryStatus(){
  const T = totals(), p = pastData(), m = new Map();
  p.wish.forEach(x => m.set(x.cc, 'wish')); T.planned.forEach(cc => m.set(cc, 'plan'));
  p.list.forEach(x => m.set(x.cc, 'past')); T.countries.forEach(cc => m.set(cc, 'done'));
  return m;
}
// Städte aus allen Reisen: Stopps und Unterkünfte im Umkreis von 12 km werden zu einer Stadt zusammengefasst
function tripCities(){
  const out = [];
  for (const t of trips) {
    const st = tripStatus(t) === 'done' ? 'done' : 'plan';
    const pts = [...(t.stops || []).filter(s => Number.isFinite(s.lat)).map(s => ({ p: s, n: 0, s: 1 })),
      ...(t.stays || []).filter(y => y.lat != null).map(y => ({ p: y, n: Math.max(0, nightsBetween(y.from, y.to)), s: 0 }))];
    const tc = [];
    for (const x of pts) { let c = tc.find(c => airDist(c, x.p) < 12000); if (!c) tc.push(c = { lat: x.p.lat, lon: x.p.lon, n: 0, s: 0, pts: [] }); c.n += x.n; c.s += x.s; c.pts.push(x.p); }
    for (const c of tc) {
      let g = out.find(g => airDist(g, c) < 12000);
      if (!g) out.push(g = { lat: c.lat, lon: c.lon, cc: t.country, nights: 0, stops: 0, trips: [], status: st, pts: [] });
      g.nights += c.n; g.stops += c.s; g.pts.push(...c.pts); g.trips.push({ t, nights: c.n, stops: c.s });
      if (st === 'done') g.status = 'done';
    }
  }
  out.forEach(g => { const named = g.pts.map(p => cityCache[cityKey(p)]).find(Boolean); g.name = named || (cityOf(g.pts[0]), g.pts.find(p => p.stay == null && p.from == null)?.name || g.pts[0].name); g.named = !!named; });
  return out;
}
function ensureStatMap(){
  if (smap) return;
  smap = L.map('stMapL', { worldCopyJump: true, minZoom: 1, zoomSnap: .5, zoomControl: true }).setView([30, 10], 1.5);
  L.tileLayer('https://tile.openstreetmap.de/{z}/{x}/{y}.png', { maxZoom: 18, crossOrigin: true, attribution: OSM_ATTR + ', Kacheln: <a href="https://www.openstreetmap.de">openstreetmap.de</a>' }).addTo(smap);
  compactAttr(smap);
  smCountries = L.layerGroup().addTo(smap);
  smCities = L.layerGroup().addTo(smap);
  const names = () => $('#stMapL').classList.toggle('show-names', smap.getZoom() >= 4);
  smap.on('zoomend', () => { names(); drawStatCountries(); }); names();
}
function drawStatCountries(){
  if (!smap || !globe.ready) return;
  smCountries.clearLayers();
  const st = countryStatus(), z = smap.getZoom(), op = z >= 6 ? .18 : z >= 4 ? .32 : .5;
  globe.countries.forEach(f => {
    const cc = featureCc(f), s = cc && st.get(cc), sel = cc && cc === stSel;
    L.geoJSON(f, { style: { stroke: !!sel, color: '#ff5d73', weight: 2, fillColor: s ? ST_COL[s] : '#000', fillOpacity: s ? op : 0 },
      onEachFeature: (_, l) => l.on('click', ev => { if (cc) { L.DomEvent.stopPropagation(ev); selectCountry(cc, true); } }) }).addTo(smCountries);
  });
}
function drawStatMap(){
  ensureStatMap();
  setTimeout(() => smap.invalidateSize(), 60);
  drawStatCountries();
  smCities.clearLayers();
  const cs = tripCities();
  cs.forEach(c => {
    const r = Math.min(16, 5 + Math.sqrt(c.nights || c.stops) * 2.2);
    const m = L.circleMarker([c.lat, c.lon], { radius: r, color: '#fff', weight: 1.5, fillColor: ST_COL[c.status], fillOpacity: .95 }).addTo(smCities);
    m.bindTooltip(esc(c.name), { permanent: true, direction: 'right', offset: [r, 0], className: 'city-lb' });
    m.bindPopup(() => `<div class="city-pop"><b>${esc(c.name)}</b><small>${esc(ccName(c.cc))}${c.nights ? ` · ${c.nights} ${c.nights === 1 ? L2('Nacht', 'night') : L2('Nächte', 'nights')}` : ''}</small>
      ${c.trips.map(x => `<button type="button" class="cp-t" data-id="${x.t.id}">${ti('plane-departure')} ${esc(tripTitle(x.t))}<small>${esc(x.t.start ? rangeShort(x.t) : '')}</small></button>`).join('')}</div>`);
    m.on('popupopen', () => document.querySelectorAll('.city-pop .cp-t').forEach(b => b.onclick = () => { statFull(false); $('#statDlg').hidden = true; openTrip(b.dataset.id); }));
  });
  if (cs.some(c => !c.named) && smCityRetry < 6 && navigator.onLine) { smCityRetry++; setTimeout(() => { if (!$('#statDlg').hidden) renderStatCountries(); }, 2500); }
  return cs;
}
function statFull(on){
  const w = $('#stMapWrap'); if (!w || on === w.classList.contains('full')) return;
  w.classList.toggle('full', on); $('#stBack').hidden = !on; $('#stFull').hidden = on;
  if (on) {
    history.pushState({ stFull: 1 }, '');
    try { const p = w.requestFullscreen?.(); p?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch {}
  } else {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    try { screen.orientation?.unlock?.(); } catch {}
    if (history.state?.stFull) { stSkipPop = true; history.back(); }
  }
  setTimeout(() => smap?.invalidateSize(), 300);
}
$('#stFull').onclick = () => statFull(true);
$('#stBack').onclick = () => statFull(false);
addEventListener('popstate', () => { const w = $('#stMapWrap'); if (w?.classList.contains('full')) { stSkipPop = true; w.classList.remove('full'); $('#stBack').hidden = true; $('#stFull').hidden = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setTimeout(() => smap?.invalidateSize(), 300); } });
document.addEventListener('fullscreenchange', () => { const w = $('#stMapWrap'); if (!document.fullscreenElement && w?.classList.contains('full')) statFull(false); setTimeout(() => smap?.invalidateSize(), 300); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#stMapWrap')?.classList.contains('full')) statFull(false); });

// ---------- Eigene Sammlungen (für jedes Reiseland) ----------
// Eigene Sammel-Arten liegen zusammen mit den früheren Ländern im Profil (Drive-Abgleich + Sicherung).
const OWN_ICONS = ['star', 'rubber-stamp', 'coin', 'cards', 'flag', 'building-lighthouse', 'building-bridge', 'building-church', 'building-castle', 'building-museum', 'mountain', 'beach', 'trees',
  'leaf', 'flower', 'paw', 'fish', 'bike', 'train', 'car', 'plane', 'ship', 'beer', 'glass-full', 'cup', 'soup', 'pizza', 'ice-cream', 'cookie', 'music', 'palette', 'shirt', 'magnet', 'gift',
  'ball-baseball', 'ball-football', 'roller-coaster', 'snowflake', 'heart', 'diamond', 'crown', 'key', 'bell', 'camera', 'map-pin', 'book', 'walk', 'sticker'];
const OWN_PRESETS = {
  US: [['National-Park-Stempel', 'National park stamps', 'trees'], ['Gepresste Pennys', 'Pressed pennies', 'coin'], ['State-Quarter', 'State quarters', 'coin'], ['Baseball-Stadien', 'Ballparks', 'ball-baseball']],
  CA: [['Nationalpark-Stempel', 'National park stamps', 'trees'], ['Leuchttürme', 'Lighthouses', 'building-lighthouse']],
  CN: [['Panda-Sichtungen', 'Panda sightings', 'paw'], ['Tempel-Stempel', 'Temple stamps', 'rubber-stamp'], ['Teesorten', 'Teas', 'cup'], ['Mauer-Abschnitte', 'Great Wall sections', 'building-castle']],
  KR: [['Stempel-Tour', 'Stamp tour', 'rubber-stamp'], ['Paläste', 'Palaces', 'building-castle'], ['Streetfood', 'Street food', 'soup']],
  TW: [['Bahnhofs-Stempel', 'Station stamps', 'train'], ['Nachtmärkte', 'Night markets', 'soup']],
  TH: [['Tempel (Wat)', 'Temples (wat)', 'building-church'], ['Streetfood-Gerichte', 'Street food dishes', 'soup']],
  ES: [['Pilgerstempel (Jakobsweg)', 'Pilgrim stamps (Camino)', 'walk'], ['Tapas-Bars', 'Tapas bars', 'glass-full']],
  FR: [['Pilgerstempel (Jakobsweg)', 'Pilgrim stamps (Camino)', 'walk'], ['Schlösser', 'Châteaux', 'building-castle'], ['Weingüter', 'Wineries', 'glass-full']],
  IT: [['Kirchen & Dome', 'Churches & cathedrals', 'building-church'], ['Gelato-Sorten', 'Gelato flavours', 'ice-cream'], ['Weingüter', 'Wineries', 'glass-full']],
  DE: [['Burgen', 'Castles', 'building-castle'], ['Bierdeckel', 'Beer mats', 'beer'], ['Wanderstempel', 'Hiking stamps', 'walk']],
  AT: [['Hütten-Stempel', 'Hut stamps', 'mountain'], ['Gipfel', 'Summits', 'mountain']],
  CH: [['Gipfel', 'Summits', 'mountain'], ['Pässe', 'Mountain passes', 'mountain']],
  GB: [['Pubs', 'Pubs', 'beer'], ['Burgen', 'Castles', 'building-castle']],
  '*': [['Leuchttürme', 'Lighthouses', 'building-lighthouse'], ['Brücken', 'Bridges', 'building-bridge'], ['Berggipfel', 'Summits', 'mountain'], ['Strände', 'Beaches', 'beach'],
    ['Museen', 'Museums', 'building-museum'], ['Freizeitparks', 'Theme parks', 'roller-coaster'], ['Stadien', 'Stadiums', 'ball-football'], ['Schneekugeln', 'Snow globes', 'snowflake'], ['Kühlschrankmagnete', 'Fridge magnets', 'magnet']]
};
const ownKinds = () => pastData().kinds || [];
function saveOwnKinds(kinds){ const p = pastData(); localStorage.setItem(PAST_KEY, JSON.stringify({ ...p, updated: Date.now(), kinds })); localStorage.setItem('reiseplaner.lastChange', Date.now()); if (typeof scheduleSync === 'function') scheduleSync(); applyOwnKinds(); }
function applyOwnKinds(){
  Object.keys(COLLECT_KINDS).filter(k => k.startsWith('u-')).forEach(k => delete COLLECT_KINDS[k]);
  ownKinds().forEach(k => { COLLECT_KINDS[k.id] = { g: 'own', label: k.label, icon: k.icon || 'star' }; });
}
COLLECT_GROUPS.own = 'Eigene Sammlungen';
applyOwnKinds();
function openOwnKindForm(after){
  const cc = state?.country, pre = [...(OWN_PRESETS[cc] || []), ...OWN_PRESETS['*']].filter(([de]) => !ownKinds().some(k => k.label.toLowerCase() === L2(de, de).toLowerCase()));
  let icon = 'star';
  const box = $('#colOwn');
  box.hidden = false;
  box.innerHTML = `<div class="own-h">${ti('folder-plus')} ${L2('Eigene Sammlung anlegen', 'Create your own collection')}</div>
    ${pre.length ? `<div class="own-pre"><small>${L2('Vorschläge', 'Suggestions')}${cc && OWN_PRESETS[cc] ? ' · ' + esc(ccName(cc)) : ''}:</small>${pre.slice(0, 9).map(([de, en, ic], k) => `<button type="button" data-k="${k}">${ti(ic)} ${esc(L2(de, en))}</button>`).join('')}</div>` : ''}
    <input id="ownName" maxlength="40" placeholder="${L2('Name, z. B. Leuchttürme oder Tempel-Stempel', 'Name, e.g. Lighthouses or temple stamps')}">
    <div class="own-icons">${OWN_ICONS.map(i => `<button type="button" data-i="${i}" class="${i === icon ? 'on' : ''}" aria-label="${i}">${ti(i)}</button>`).join('')}</div>
    <div class="own-bar">${ownKinds().length ? `<button type="button" class="linklike" id="ownManage">${L2('Eigene verwalten', 'Manage own')}</button>` : ''}<span class="sp"></span><button type="button" id="ownCancel">${L2('Abbrechen', 'Cancel')}</button><button type="button" class="primary" id="ownSave">${L2('Anlegen', 'Create')}</button></div>`;
  const setIcon = i => { icon = i; box.querySelectorAll('.own-icons button').forEach(b => b.classList.toggle('on', b.dataset.i === i)); };
  box.querySelectorAll('.own-icons button').forEach(b => b.onclick = () => setIcon(b.dataset.i));
  box.querySelectorAll('.own-pre button').forEach(b => b.onclick = () => { const [de, en, ic] = pre[+b.dataset.k]; $('#ownName').value = L2(de, en); setIcon(ic); });
  $('#ownCancel').onclick = () => { box.hidden = true; };
  $('#ownSave').onclick = () => {
    const label = $('#ownName').value.trim(); if (!label) { toast(L2('Bitte einen Namen eintragen.', 'Please enter a name.'), true); $('#ownName').focus(); return; }
    const id = 'u-' + uid(); saveOwnKinds([...ownKinds(), { id, label, icon }]);
    box.hidden = true; after?.(id);
    toast(L2(`Sammlung „${label}“ angelegt.`, `Collection "${label}" created.`));
  };
  $('#ownManage')?.addEventListener('click', () => {
    box.innerHTML = `<div class="own-h">${ti('folder')} ${L2('Eigene Sammlungen', 'Your collections')}</div>` + ownKinds().map(k => {
      const used = trips.reduce((n, t) => n + (t.collect || []).filter(c => c.kind === k.id).length, 0);
      return `<div class="own-row">${ti(k.icon)}<span>${esc(k.label)}<small>${used} ${L2('Einträge', 'entries')}</small></span><button type="button" class="x" data-id="${k.id}" aria-label="${L2('Löschen', 'Delete')}">${ti('trash')}</button></div>`; }).join('')
      + `<div class="own-bar"><span class="sp"></span><button type="button" id="ownDone">${L2('Fertig', 'Done')}</button></div>`;
    box.querySelectorAll('.own-row .x').forEach(b => b.onclick = () => {
      const k = ownKinds().find(x => x.id === b.dataset.id);
      if (!confirm(L2(`Sammlung „${k.label}“ löschen? Bestehende Einträge bleiben erhalten und erscheinen unter „Sonstiges“.`, `Delete collection "${k.label}"? Existing entries are kept and shown under "Other".`))) return;
      trips.forEach(t => (t.collect || []).forEach(c => { if (c.kind === k.id) { c.kind = 'other'; t.updated = Date.now(); } }));
      persist(); saveOwnKinds(ownKinds().filter(x => x.id !== k.id)); if (colKind === k.id) colKind = 'other'; renderColKinds(); renderCollect?.(); $('#ownManage') || openOwnKindForm(after);
    });
    $('#ownDone').onclick = () => { box.hidden = true; };
  });
  setTimeout(() => $('#ownName')?.focus(), 50);
}

// ---------- Schulferien (Land und Region) ----------
// OpenHolidays (openholidaysapi.org, frei) kennt Schulferien je Bundesland/Region für viele Länder.
// Für andere Länder: typische Ferienzeiten (ungefähr). Die Region der Reise wird aus den Orten bestimmt.
const OH_CC = new Set('AD AL AT BE BG BR BY CH CZ DE EE ES FR HR HU IE IT LI LT LU LV MC MD MT MX NL PL PT RO RS SE SI SK SM VA ZA'.split(' '));
const SCHOOL_TYPICAL = {
  JP: [['Frühjahrsferien', 'Spring break', '03-20', '04-06'], ['Sommerferien', 'Summer holidays', '07-20', '08-31'], ['Winterferien', 'Winter holidays', '12-25', '01-07']],
  US: [['Spring Break (je nach Schule)', 'Spring break (varies by school)', '03-07', '04-15'], ['Sommerferien', 'Summer holidays', '06-05', '08-25'], ['Thanksgiving-Woche', 'Thanksgiving week', '11-22', '11-30'], ['Weihnachtsferien', 'Christmas holidays', '12-20', '01-03']],
  CA: [['March Break', 'March break', '03-10', '03-21'], ['Sommerferien', 'Summer holidays', '06-25', '09-02'], ['Weihnachtsferien', 'Christmas holidays', '12-20', '01-05']],
  CN: [['Frühlingsfest-Ferien (Datum wechselt)', 'Spring Festival holidays (date varies)', '01-15', '02-25'], ['Sommerferien', 'Summer holidays', '07-01', '08-31'], ['Nationalfeiertags-Woche', 'National Day week', '10-01', '10-07']],
  TW: [['Winterferien', 'Winter holidays', '01-20', '02-15'], ['Sommerferien', 'Summer holidays', '07-01', '08-31']],
  KR: [['Sommerferien', 'Summer holidays', '07-20', '08-20'], ['Winterferien', 'Winter holidays', '12-25', '02-28']],
  GB: [['Osterferien', 'Easter holidays', '03-28', '04-14'], ['Halbjahresferien (Mai)', 'May half term', '05-25', '05-31'], ['Sommerferien', 'Summer holidays', '07-20', '09-02'], ['Herbst-Halbjahresferien', 'October half term', '10-24', '11-02'], ['Weihnachtsferien', 'Christmas holidays', '12-20', '01-05']],
  TH: [['Große Schulferien', 'Main school break', '03-15', '05-15'], ['Herbstferien', 'October break', '10-01', '10-31']],
  VN: [['Tết-Ferien (Datum wechselt)', 'Tết holidays (date varies)', '01-20', '02-20'], ['Sommerferien', 'Summer holidays', '06-01', '08-31']],
  AU: [['Sommerferien', 'Summer holidays', '12-18', '01-31'], ['Osterferien', 'Easter holidays', '04-05', '04-20'], ['Winterferien', 'Winter holidays', '07-01', '07-15'], ['Frühjahrsferien', 'Spring holidays', '09-20', '10-05']],
  NZ: [['Sommerferien', 'Summer holidays', '12-18', '01-31'], ['Herbstferien', 'Autumn holidays', '04-10', '04-26'], ['Winterferien', 'Winter holidays', '07-05', '07-20'], ['Frühjahrsferien', 'Spring holidays', '09-27', '10-12']],
  GR: [['Osterferien', 'Easter holidays', '04-05', '04-20'], ['Sommerferien', 'Summer holidays', '06-20', '09-10']],
  TR: [['Halbjahresferien', 'Mid-year break', '01-20', '02-03'], ['Sommerferien', 'Summer holidays', '06-20', '09-08']],
  DK: [['Herbstferien', 'Autumn holidays', '10-12', '10-20'], ['Sommerferien', 'Summer holidays', '06-28', '08-10']],
  NO: [['Winterferien', 'Winter holidays', '02-17', '02-25'], ['Sommerferien', 'Summer holidays', '06-20', '08-18']],
  FI: [['Winterferien', 'Winter holidays', '02-17', '03-08'], ['Sommerferien', 'Summer holidays', '06-01', '08-10']],
  IS: [['Sommerferien', 'Summer holidays', '06-05', '08-22']]
};
const SCHOOL_KEY = 'reiseplaner.school', REGION_KEY = 'reiseplaner.region';
async function ohGet(path){
  const cache = readJson(SCHOOL_KEY, {}), hit = cache[path];
  if (hit && Date.now() - hit.at < 14 * 864e5) return hit.d;
  const r = await fetch('https://openholidaysapi.org/' + path, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error('openholidays ' + r.status);
  const d = await r.json();
  cache[path] = { d, at: Date.now() };
  const ks = Object.keys(cache); if (ks.length > 30) ks.sort((a, b) => cache[a].at - cache[b].at).slice(0, ks.length - 30).forEach(k => delete cache[k]);
  try { localStorage.setItem(SCHOOL_KEY, JSON.stringify(cache)); } catch {}
  return d;
}
// Regionen (ISO 3166-2) der Reise aus Stopps und Unterkünften – über Nominatim, gemerkt pro Gegend
async function tripRegions(t){
  const cache = readJson(REGION_KEY, {}), pts = [...(t.stops || []).filter(s => Number.isFinite(s.lat)), ...(t.stays || []).filter(y => y.lat != null)];
  const keys = [...new Set(pts.map(p => `${p.lat.toFixed(1)},${p.lon.toFixed(1)}`))].slice(0, 12), out = new Map();
  for (const k of keys) {
    if (!(k in cache)) {
      const [la, lo] = k.split(',');
      try {
        const d = await (await fetch(`${NOM}/reverse?format=jsonv2&zoom=8&addressdetails=1&accept-language=${LANG}&lat=${la}&lon=${lo}`)).json();
        const a = d.address || {};
        cache[k] = { code: a['ISO3166-2-lvl4'] || a['ISO3166-2-lvl6'] || a['ISO3166-2-lvl5'] || '', name: a.state || a.province || a.region || a.county || '' };
        try { localStorage.setItem(REGION_KEY, JSON.stringify(cache)); } catch {}
      } catch { continue; }
    }
    if (cache[k].code || cache[k].name) out.set(cache[k].code || cache[k].name, cache[k]);
  }
  return [...out.values()];
}
let schoolHits = { id: null, days: new Set() };
async function renderSchool(){
  const box = $('#schoolList'); if (!box || !state?.start || !state.end) { if (box) box.innerHTML = ''; return; }
  const trip = state, cc = trip.country, from = trip.start, to = trip.end;
  box.innerHTML = `<div class="pane-empty">${L2('Schulferien werden geladen …', 'Loading school holidays …')}</div>`;
  const regions = await tripRegions(trip).catch(() => []);
  if (state !== trip) return;
  const regLine = regions.length ? `<div class="sch-reg">${ti('map-pin')} ${L2('Deine Reiseregion', 'Your travel region')}${regions.length > 1 ? L2('en', 's') : ''}: <b>${regions.map(r => esc(r.name || r.code)).join(', ')}</b></div>` : '';
  const items = [];
  if (OH_CC.has(cc)) {
    try {
      const lang = LANG.toUpperCase();
      const [subs, hols] = await Promise.all([ohGet(`Subdivisions?countryIsoCode=${cc}&languageIsoCode=${lang}`), ohGet(`SchoolHolidays?countryIsoCode=${cc}&languageIsoCode=${lang}&validFrom=${addDaysIso(from, -3)}&validTo=${addDaysIso(to, 3)}`)]);
      const flat = []; const walk = l => (l || []).forEach(s => { flat.push(s); walk(s.children); }); walk(subs);
      const nameOf = code => { const s = flat.find(x => x.code === code); return s ? (s.name?.[0]?.text || s.shortName || code) : code; };
      const mine = new Set(regions.map(r => flat.find(s => s.isoCode === r.code)?.code).filter(Boolean));
      for (const h of hols) {
        if (h.endDate < from || h.startDate > to) continue;
        const codes = (h.subdivisions || []).map(d => d.code);
        const hit = h.nationwide || codes.some(c => [...mine].some(m => c === m || c.startsWith(m + '-') || m.startsWith(c + '-')));
        items.push({ name: h.name?.[0]?.text || L2('Schulferien', 'School holidays'), from: h.startDate, to: h.endDate, where: h.nationwide ? L2('landesweit', 'nationwide') : codes.length > 4 ? L2(`in ${codes.length} Regionen`, `in ${codes.length} regions`) : codes.map(nameOf).join(', '), hit, exact: true });
      }
    } catch { box.innerHTML = regLine + `<div class="pane-empty">${L2('Schulferien konnten nicht geladen werden – Internetverbindung?', 'Couldn’t load school holidays – internet connection?')}</div>`; return; }
  } else if (SCHOOL_TYPICAL[cc]) {
    const y0 = +from.slice(0, 4) - 1, y1 = +to.slice(0, 4);
    for (let y = y0; y <= y1; y++) for (const [de, en, a, b] of SCHOOL_TYPICAL[cc]) {
      const s = `${y}-${a}`, e = b < a ? `${y + 1}-${b}` : `${y}-${b}`;
      if (e < from || s > to) continue;
      items.push({ name: L2(de, en), from: s, to: e, where: cc === 'JP' ? L2('je nach Präfektur leicht unterschiedlich', 'varies slightly by prefecture') : cc === 'US' || cc === 'CA' || cc === 'AU' ? L2('je nach Bundesstaat/Schulbezirk', 'varies by state/district') : '', hit: true, exact: false });
    }
  } else { box.innerHTML = regLine + `<div class="pane-empty">${L2('Für dieses Land kenne ich keine Schulferien-Daten.', 'No school holiday data for this country.')}</div>`; return; }
  // Ferien, die die Reiseregion betreffen, für die Tages-Chips merken
  schoolHits = { id: trip.id, days: new Set() };
  items.filter(x => x.hit).forEach(x => { for (let d = x.from < from ? from : x.from; d <= x.to && d <= to; d = addDaysIso(d, 1)) schoolHits.days.add(d); });
  updateHolChips();
  items.sort((a, b) => (b.hit - a.hit) || a.from.localeCompare(b.from));
  const seen = new Set(), uniq = items.filter(x => { const k = x.name + x.from + x.to + x.where; if (seen.has(k)) return false; seen.add(k); return true; });
  box.innerHTML = regLine + (uniq.length ? uniq.map(x => `<div class="hol-it school${x.hit ? ' hit' : ''}">${ti('school')}<div><b>${esc(x.name)}</b> · ${dm(x.from)}–${dm(x.to)}${x.hit && x.exact && regions.length ? ` <span class="sch-me">${L2('deine Region', 'your region')}</span>` : ''}<small>${esc(x.where)}${x.exact ? '' : (x.where ? ' · ' : '') + L2('ungefähre Zeiten', 'approximate dates')}</small></div></div>`).join('')
    + `<div class="hint-small">${L2('In den Ferien sind Freizeitparks, Züge, Strände und Unterkünfte voller und oft teurer.', 'During school holidays theme parks, trains, beaches and accommodation are busier and often pricier.')}${OH_CC.has(cc) ? ' ' + L2('Daten: OpenHolidays', 'Data: OpenHolidays') : ''}</div>`
    : `<div class="pane-empty">${L2('Während deiner Reise sind dort keine Schulferien.', 'No school holidays there during your trip.')}</div>`);
}

// ---------- Veranstaltungen & Feste ----------
// 1. Eigene Veranstaltungen (state.events) – auch per Link einfügen
// 2. Such-Knöpfe pro Stadt und Zeitraum (Google, Time Out, Japan: GO TOKYO / Japan Travel)
// 3. Bekannte, jährlich wiederkehrende Feste – Termine ungefähr („bitte prüfen“)
// Format: [Land, lat, lon, Umkreis km (0 = ganzes Land), von MM-TT, bis MM-TT, Symbol, [Name de, en], [Hinweis de, en]]
const EVENTS_KNOWN = [
  ['JP', 35.68, 139.76, 45, '11-27', '12-25', 'christmas-tree', ['Tokyo Christmas Market', 'Tokyo Christmas Market'], ['Weihnachtsmärkte z. B. im Hibiya-, Shiba- und Shin-Toyosu-Park', 'Christmas markets e.g. in Hibiya, Shiba and Shin-Toyosu']],
  ['JP', 35.68, 139.76, 45, '11-10', '12-25', 'sparkles', ['Lichterfeste & Illuminationen in Tokio', 'Tokyo winter illuminations'], ['Marunouchi, Roppongi, Omotesando, Sumida u. a. – abends beleuchtet', 'Marunouchi, Roppongi, Omotesando, Sumida and more – lit up at night']],
  ['JP', 35.68, 139.76, 45, '03-24', '04-08', 'cherry', ['Kirschblüte in Tokio', 'Cherry blossoms in Tokyo'], ['Ueno, Chidorigafuchi, Meguro-Fluss – Hanami-Picknicks', 'Ueno, Chidorigafuchi, Meguro River – hanami picnics']],
  ['JP', 35.01, 135.77, 40, '03-27', '04-10', 'cherry', ['Kirschblüte in Kyoto', 'Cherry blossoms in Kyoto'], ['Philosophenweg, Maruyama-Park', 'Philosopher’s Path, Maruyama Park']],
  ['JP', 34.69, 135.50, 35, '03-27', '04-08', 'cherry', ['Kirschblüte in Osaka', 'Cherry blossoms in Osaka'], ['Osaka-Burg, Kema Sakuranomiya', 'Osaka Castle, Kema Sakuranomiya']],
  ['JP', 43.06, 141.35, 60, '04-28', '05-10', 'cherry', ['Kirschblüte auf Hokkaido', 'Cherry blossoms in Hokkaido'], ['später als im Süden', 'later than in the south']],
  ['JP', 35.01, 135.77, 40, '11-12', '12-05', 'leaf', ['Herbstlaub (Momiji) in Kyoto', 'Autumn leaves (momiji) in Kyoto'], ['Tofuku-ji, Eikando, Arashiyama – sehr voll', 'Tofuku-ji, Eikando, Arashiyama – very crowded']],
  ['JP', 35.68, 139.76, 45, '11-20', '12-10', 'leaf', ['Herbstlaub in Tokio', 'Autumn leaves in Tokyo'], ['Ginkgo-Allee Jingu Gaien, Rikugien', 'Jingu Gaien ginkgo avenue, Rikugien']],
  ['JP', 36.75, 139.60, 50, '10-10', '11-05', 'leaf', ['Herbstlaub in Nikko', 'Autumn leaves in Nikko'], ['', '']],
  ['JP', 43.06, 141.35, 40, '02-04', '02-11', 'snowflake', ['Sapporo Schneefestival', 'Sapporo Snow Festival'], ['riesige Schnee- und Eisskulpturen', 'huge snow and ice sculptures']],
  ['JP', 35.01, 135.77, 30, '07-01', '07-31', 'confetti', ['Gion Matsuri', 'Gion Matsuri'], ['Kyotos größtes Fest, Umzüge am 17. und 24. Juli', 'Kyoto’s biggest festival, parades on 17 and 24 July']],
  ['JP', 35.71, 139.80, 25, '07-24', '07-31', 'sparkles', ['Sumida-Feuerwerk', 'Sumida River Fireworks'], ['letzter Samstag im Juli', 'last Saturday in July']],
  ['JP', 35.71, 139.80, 20, '05-15', '05-21', 'confetti', ['Sanja Matsuri (Asakusa)', 'Sanja Matsuri (Asakusa)'], ['3. Wochenende im Mai', '3rd weekend of May']],
  ['JP', 34.69, 135.50, 30, '07-24', '07-25', 'confetti', ['Tenjin Matsuri', 'Tenjin Matsuri'], ['Bootsprozession und Feuerwerk in Osaka', 'boat procession and fireworks in Osaka']],
  ['JP', 34.07, 134.55, 40, '08-12', '08-15', 'music', ['Awa Odori (Tanzfest)', 'Awa Odori dance festival'], ['', '']],
  ['JP', 40.82, 140.74, 40, '08-02', '08-07', 'lamp', ['Nebuta Matsuri', 'Nebuta Matsuri'], ['leuchtende Riesenfiguren in Aomori', 'giant illuminated floats in Aomori']],
  ['JP', 33.59, 130.40, 30, '07-01', '07-15', 'confetti', ['Hakata Gion Yamakasa', 'Hakata Gion Yamakasa'], ['', '']],
  ['JP', 36.14, 137.25, 30, '04-14', '04-15', 'confetti', ['Takayama-Frühlingsfest', 'Takayama Spring Festival'], ['', '']],
  ['JP', 36.14, 137.25, 30, '10-09', '10-10', 'confetti', ['Takayama-Herbstfest', 'Takayama Autumn Festival'], ['', '']],
  ['DE', null, null, 0, '11-24', '12-23', 'christmas-tree', ['Weihnachtsmärkte', 'Christmas markets'], ['in fast jeder Stadt – z. B. Nürnberg, Dresden, Köln', 'in almost every town – e.g. Nuremberg, Dresden, Cologne']],
  ['DE', 48.14, 11.58, 30, '09-19', '10-04', 'beer', ['Oktoberfest', 'Oktoberfest'], ['München, Theresienwiese', 'Munich, Theresienwiese']],
  ['DE', 48.79, 9.18, 25, '09-26', '10-11', 'beer', ['Cannstatter Wasen', 'Cannstatter Wasen'], ['Stuttgarter Volksfest', 'Stuttgart beer festival']],
  ['DE', 50.94, 6.96, 30, '02-10', '02-17', 'mask', ['Kölner Karneval', 'Cologne Carnival'], ['Termin wechselt mit Ostern', 'date depends on Easter']],
  ['AT', null, null, 0, '11-14', '12-24', 'christmas-tree', ['Christkindlmärkte', 'Christmas markets'], ['Wien, Salzburg, Innsbruck …', 'Vienna, Salzburg, Innsbruck …']],
  ['CH', 47.38, 8.54, 20, '08-08', '08-09', 'music', ['Street Parade Zürich', 'Zurich Street Parade'], ['', '']],
  ['CZ', 50.09, 14.42, 20, '11-29', '01-06', 'christmas-tree', ['Prager Weihnachtsmarkt', 'Prague Christmas market'], ['Altstädter Ring', 'Old Town Square']],
  ['HU', 47.50, 19.04, 20, '11-14', '01-01', 'christmas-tree', ['Budapester Weihnachtsmarkt', 'Budapest Christmas market'], ['Vörösmarty tér', 'Vörösmarty tér']],
  ['FR', 48.58, 7.75, 25, '11-27', '12-24', 'christmas-tree', ['Straßburger Weihnachtsmarkt', 'Strasbourg Christmas market'], ['', '']],
  ['FR', 45.76, 4.84, 25, '12-05', '12-08', 'lamp', ['Fête des Lumières', 'Fête des Lumières'], ['Lichterfest in Lyon', 'festival of lights in Lyon']],
  ['FR', 43.70, 7.27, 25, '02-14', '03-01', 'mask', ['Karneval von Nizza', 'Nice Carnival'], ['', '']],
  ['IT', 45.44, 12.33, 30, '01-31', '02-17', 'mask', ['Karneval in Venedig', 'Venice Carnival'], ['Termin wechselt mit Ostern', 'date depends on Easter']],
  ['IT', 43.32, 11.33, 25, '07-02', '07-02', 'confetti', ['Palio di Siena', 'Palio di Siena'], ['Pferderennen auf der Piazza del Campo', 'horse race on Piazza del Campo']],
  ['IT', 43.32, 11.33, 25, '08-16', '08-16', 'confetti', ['Palio di Siena (August)', 'Palio di Siena (August)'], ['', '']],
  ['IT', 45.44, 12.33, 30, '09-06', '09-06', 'confetti', ['Regata Storica Venedig', 'Venice Historical Regatta'], ['erster Sonntag im September', 'first Sunday in September']],
  ['ES', 39.47, -0.38, 30, '03-15', '03-19', 'sparkles', ['Las Fallas', 'Las Fallas'], ['Valencia – Feuerwerk und brennende Figuren', 'Valencia – fireworks and burning figures']],
  ['ES', 42.81, -1.64, 25, '07-06', '07-14', 'confetti', ['San Fermín', 'San Fermín'], ['Pamplona, Stiertreiben', 'Pamplona, running of the bulls']],
  ['ES', 37.39, -5.98, 25, '04-20', '04-26', 'music', ['Feria de Abril', 'Seville April Fair'], ['Termin wechselt mit Ostern', 'date depends on Easter']],
  ['ES', 39.42, -0.79, 30, '08-26', '08-26', 'confetti', ['La Tomatina', 'La Tomatina'], ['Buñol, letzter Mittwoch im August', 'Buñol, last Wednesday in August']],
  ['GB', 55.95, -3.19, 25, '08-01', '08-25', 'masks-theater', ['Edinburgh Festival Fringe', 'Edinburgh Festival Fringe'], ['', '']],
  ['GB', 55.95, -3.19, 25, '12-29', '01-01', 'sparkles', ['Hogmanay Edinburgh', 'Edinburgh Hogmanay'], ['Silvester-Fest', 'New Year festival']],
  ['GB', 51.51, -0.20, 25, '08-23', '08-25', 'music', ['Notting Hill Carnival', 'Notting Hill Carnival'], ['', '']],
  ['NL', 52.37, 4.90, 30, '04-27', '04-27', 'confetti', ['Königstag', 'King’s Day'], ['ganz Amsterdam in Orange', 'all of Amsterdam in orange']],
  ['US', 40.76, -73.98, 30, '11-28', '01-07', 'christmas-tree', ['Weihnachtsbaum am Rockefeller Center', 'Rockefeller Center Christmas Tree'], ['', '']],
  ['US', 40.76, -73.98, 30, '11-26', '11-26', 'balloon', ['Thanksgiving-Parade (Macy’s)', 'Macy’s Thanksgiving Parade'], ['4. Donnerstag im November', '4th Thursday in November']],
  ['US', 30.27, -97.74, 30, '03-12', '03-20', 'music', ['SXSW', 'SXSW'], ['Austin', 'Austin']],
  ['US', 33.68, -116.24, 40, '04-10', '04-19', 'music', ['Coachella', 'Coachella'], ['', '']],
  ['TH', null, null, 0, '04-13', '04-15', 'droplet', ['Songkran (Wasserfest)', 'Songkran water festival'], ['thailändisches Neujahr – man wird nass!', 'Thai New Year – you will get wet!']],
  ['TH', 18.79, 98.98, 40, '11-03', '11-06', 'lamp', ['Yi Peng / Loy Krathong', 'Yi Peng / Loy Krathong'], ['Laternenfest, Termin nach Mondkalender', 'lantern festival, lunar date']],
  ['CN', 45.80, 126.53, 40, '01-05', '02-25', 'snowflake', ['Harbin Eis- und Schneefestival', 'Harbin Ice and Snow Festival'], ['', '']],
  ['KR', 37.57, 126.98, 30, '11-01', '11-17', 'lamp', ['Seoul Lantern Festival', 'Seoul Lantern Festival'], ['Cheonggyecheon', 'Cheonggyecheon']],
  ['KR', 35.15, 128.69, 30, '03-25', '04-03', 'cherry', ['Jinhae Kirschblütenfest', 'Jinhae Cherry Blossom Festival'], ['', '']],
  ['AU', -33.87, 151.21, 30, '05-22', '06-13', 'lamp', ['Vivid Sydney', 'Vivid Sydney'], ['Lichtkunst am Hafen', 'light art around the harbour']],
  ['AU', -33.87, 151.21, 30, '12-31', '12-31', 'sparkles', ['Silvesterfeuerwerk Sydney', 'Sydney New Year’s Eve fireworks'], ['', '']]
];
const md2iso = (y, md) => `${y}-${md}`;
function knownEvents(t = state){
  if (!t?.start || !t.end) return [];
  const pts = [...(t.stops || []).filter(s => Number.isFinite(s.lat)), ...(t.stays || []).filter(y => y.lat != null)];
  const out = [];
  for (const [cc, lat, lon, km, a, b, icon, nm, note] of EVENTS_KNOWN) {
    if (cc !== t.country) continue;
    if (lat != null && pts.length && !pts.some(p => airDist(p, { lat, lon }) < km * 1000)) continue;
    for (let y = +t.start.slice(0, 4) - 1; y <= +t.end.slice(0, 4); y++) {
      const from = md2iso(y, a), to = b < a ? md2iso(y + 1, b) : md2iso(y, b);
      if (to < t.start || from > t.end) continue;
      out.push({ name: L2(...nm), note: L2(...note), from, to, icon, lat, lon });
    }
  }
  return out.sort((x, y) => x.from.localeCompare(y.from));
}
const tripEvents = () => (state.events ||= []);
const evIcon = e => e.icon && /^[a-z0-9-]{2,40}$/.test(e.icon) ? e.icon : 'confetti';
const evRange = e => e.to && e.to !== e.from ? `${wd(e.from)} ${dm(e.from)} – ${wd(e.to)} ${dm(e.to)}` : `${wd(e.from)} ${dm(e.from)}`;
let evEdit = null;
function evCities(){
  const n = days().length, seen = new Map();
  for (const s of routed()) { const c = cityOf(s) || s.name; if (!seen.has(c)) seen.set(c, s); if (seen.size >= 5) break; }
  if (!seen.size) seen.set(dn.of(state.country), null);
  return [...seen.entries()];
}
function renderEvents(){
  const box = $('#evList'); if (!box || !state) return;
  if (!state.start || !state.end) { box.innerHTML = `<div class="pane-empty">${L2('Trag den Reisezeitraum ein – dann siehst du Veranstaltungen in dieser Zeit.', 'Enter the trip dates to see events during that time.')}</div>`; $('#evSum').textContent = ''; return; }
  const own = tripEvents().slice().sort((a, b) => a.from.localeCompare(b.from));
  const known = knownEvents().filter(k => !own.some(o => o.name.toLowerCase() === k.name.toLowerCase()));
  $('#evSum').textContent = own.length ? `${own.length} ${L2('eingetragen', 'added')}` : '';
  const ownHtml = own.map((e, k) => `<div class="ev-it" data-k="${k}">${ti(evIcon(e))}<div class="tx"><b>${esc(e.name)}</b><small>${evRange(e)}${e.place ? ' · ' + esc(e.place) : ''}</small>${e.note ? `<small>${esc(e.note)}</small>` : ''}</div>
      <div class="ev-act">${e.link ? `<a class="btn" target="_blank" rel="noopener" href="${esc(e.link)}" title="${L2('Link öffnen', 'Open link')}">${ti('external-link')}</a>` : ''}${e.lat != null ? `<button type="button" class="ev-map" title="${L2('Auf der Karte zeigen', 'Show on map')}">${ti('map-pin')}</button><button type="button" class="ev-mk" title="${L2('Auf die Merkliste', 'Add to wishlist')}">${ti('bookmark')}</button>` : ''}<button type="button" class="ev-ed" title="${L2('Bearbeiten', 'Edit')}">${ti('pencil')}</button></div></div>`).join('');
  const knownHtml = known.length ? `<div class="set-h">${L2('Bekannte Feste in diesem Zeitraum', 'Known festivals during your trip')}</div>` + known.map((e, k) => `<div class="ev-it known">${ti(e.icon)}<div class="tx"><b>${esc(e.name)}</b><small>${L2('ca.', 'approx.')} ${dm(e.from)}${e.to !== e.from ? '–' + dm(e.to) : ''}${e.note ? ' · ' + esc(e.note) : ''}</small><small class="chk">${L2('Termin jährlich ähnlich – bitte prüfen', 'Similar dates every year – please check')}</small></div><button type="button" class="ev-take" data-k="${k}">${ti('plus')} ${L2('Übernehmen', 'Add')}</button></div>`).join('') : '';
  const from = state.start, to = state.end, ym = new Date(from + 'T12:00').toLocaleDateString(LOC, { month: 'long', year: 'numeric' });
  const cities = evCities();
  const q = c => LANG === 'en' ? `events in ${c} ${ym}` : `Veranstaltungen ${c} ${ym}`;
  const near = (s, lat, lon, km) => s && airDist(s, { lat, lon }) < km * 1000;
  const links = cities.map(([c, s]) => `<div class="ev-city"><b>${ti('map-pin')} ${esc(c)}</b>
      <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(q(c))}">${ti('brand-google')} ${L2('Events', 'Events')}</a>
      <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent('site:timeout.com ' + c + ' ' + ym)}">${ti('news')} Time Out</a>
      ${near(s, 35.68, 139.76, 60) ? `<a class="btn" target="_blank" rel="noopener" href="https://www.gotokyo.org/${LANG === 'de' ? 'de' : 'en'}/event/index.html">${ti('calendar-event')} GO TOKYO</a>` : ''}
      ${state.country === 'JP' ? `<a class="btn" target="_blank" rel="noopener" href="https://en.japantravel.com/events">${ti('calendar-event')} Japan Travel</a>` : ''}</div>`).join('');
  box.innerHTML = (ownHtml || `<div class="pane-empty">${L2('Noch keine Veranstaltung eingetragen.', 'No events added yet.')}</div>`) + knownHtml
    + `<div class="set-h">${L2('Veranstaltungen suchen', 'Find events')} · ${dm(from)}–${dm(to)}</div><div class="ev-links">${links}</div>`;
  box.querySelectorAll('.ev-it[data-k]').forEach(el => {
    const e = own[+el.dataset.k];
    el.querySelector('.ev-ed').onclick = () => openEventForm(e);
    el.querySelector('.ev-map')?.addEventListener('click', () => { map.flyTo([e.lat, e.lon], 15); if (matchMedia('(max-width:800px)').matches) document.documentElement.style.setProperty('--sheet', '35vh'); });
    el.querySelector('.ev-mk')?.addEventListener('click', () => remember(e.name, e.lat, e.lon, evRange(e), 'festival'));
  });
  box.querySelectorAll('.ev-take').forEach(b => b.onclick = () => {
    const k = known[+b.dataset.k];
    tripEvents().push({ id: uid(), name: k.name, from: k.from < state.start ? state.start : k.from, to: k.to > state.end ? state.end : k.to, icon: k.icon, note: [k.note, L2('Termin bitte prüfen', 'please check dates')].filter(Boolean).join(' · '),
      ...(k.lat != null ? { lat: k.lat, lon: k.lon } : {}) });
    save(); renderEvents(); updateEventChips(); renderEventMarkers();
    toast(L2(`„${k.name}“ übernommen.`, `"${k.name}" added.`));
  });
}
function openEventForm(e){
  evEdit = e || null;
  $('#evForm').hidden = false; $('#evAdd').hidden = true;
  $('#evName').value = e?.name || ''; $('#evFrom').value = e?.from || state.start || ''; $('#evTo').value = e?.to || e?.from || state.start || '';
  $('#evPlace').value = e?.place || ''; $('#evLink').value = e?.link || ''; $('#evNote').value = e?.note || '';
  $('#evDel').hidden = !e;
  $('#evForm').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  setTimeout(() => (e ? $('#evName') : $('#evLink')).focus(), 60);
}
const closeEventForm = () => { evEdit = null; $('#evForm').hidden = true; $('#evAdd').hidden = false; };
// Link einfügen: Google-Suchlink → Suchbegriff als Name (ohne Jahreszahl); sonst Name aus der Adresse
function eventFromLink(url){
  try {
    const u = new URL(url.trim());
    const q = u.searchParams.get('q') || u.searchParams.get('query');
    if (q && /google\./.test(u.hostname)) return q.replace(/\s+(19|20)\d{2}\b/g, '').trim();
    const seg = u.pathname.split('/').filter(Boolean).pop() || '';
    const nm = decodeURIComponent(seg).replace(/\.(html?|php|aspx?)$/i, '').replace(/[-_]+/g, ' ').replace(/\b\d{4,}\b/g, '').trim();
    return nm && !/^(index|event|events|detail)$/i.test(nm) ? nm.charAt(0).toUpperCase() + nm.slice(1) : '';
  } catch { return ''; }
}
$('#evLink').addEventListener('input', () => { const n = eventFromLink($('#evLink').value); if (n && !$('#evName').value.trim()) $('#evName').value = n; });
$('#evAdd').onclick = () => openEventForm(null);
$('#evCancel').onclick = closeEventForm;
$('#evDel').onclick = () => { if (!evEdit || !confirm(L2('Diese Veranstaltung löschen?', 'Delete this event?'))) return; state.events = tripEvents().filter(x => x !== evEdit); closeEventForm(); save(); renderEvents(); updateEventChips(); renderEventMarkers(); };
$('#evSave').onclick = async () => {
  const name = $('#evName').value.trim(), from = $('#evFrom').value, to = $('#evTo').value || from;
  if (!name) { toast(L2('Bitte einen Namen eintragen.', 'Please enter a name.'), true); $('#evName').focus(); return; }
  if (!from) { toast(L2('Bitte ein Datum eintragen.', 'Please enter a date.'), true); $('#evFrom').focus(); return; }
  const link = $('#evLink').value.trim(), place = $('#evPlace').value.trim();
  const e = evEdit || { id: uid() };
  Object.assign(e, { name: name.slice(0, 120), from, to: to < from ? from : to, place: place.slice(0, 120), link: /^https?:\/\//i.test(link) ? link.slice(0, 1000) : '', note: $('#evNote').value.trim().slice(0, 300) });
  if (place && place !== evEdit?.place) {
    delete e.lat; delete e.lon;
    try { const d = await (await fetch(`${NOM}/search?format=jsonv2&limit=1&accept-language=${LANG}&countrycodes=${state.country.toLowerCase()}&q=${encodeURIComponent(place)}`)).json(); if (d[0]) { e.lat = +d[0].lat; e.lon = +d[0].lon; } } catch {}
    if (e.lat == null) toast(L2('Ort nicht auf der Karte gefunden – die Veranstaltung ist trotzdem gespeichert.', 'Place not found on the map – the event is saved anyway.'));
  }
  if (!place) { delete e.lat; delete e.lon; }
  if (!evEdit) tripEvents().push(e);
  closeEventForm(); save(); renderEvents(); updateEventChips(); renderEventMarkers();
};
// Tageskopf: Veranstaltungen des Tages
function updateEventChips(){
  if (!state) return;
  document.querySelectorAll('.day-head .evc[data-date]').forEach(el => {
    const d = el.dataset.date, l = (state.events || []).filter(e => e.from <= d && d <= (e.to || e.from));
    el.hidden = !l.length;
    el.innerHTML = l.length ? `${ti(evIcon(l[0]))}<span>${esc(l[0].name)}</span>${l.length > 1 ? `<em>+${l.length - 1}</em>` : ''}` : '';
    el.title = l.map(e => e.name).join(' · ');
    el.onclick = ev => { ev.stopPropagation(); showInfo('evSec'); };
  });
}
// Karte: Veranstaltungen mit Ort
const evLayer = L.layerGroup().addTo(map);
function renderEventMarkers(){
  evLayer.clearLayers(); if (!state) return;
  (state.events || []).filter(e => e.lat != null).forEach(e => L.marker([e.lat, e.lon], { icon: L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 14], html: `<div class="ev-pin">${ti(evIcon(e))}</div>` }) })
    .bindTooltip(`${esc(e.name)} · ${evRange(e)}`, { direction: 'top' }).addTo(evLayer));
}

// ---------- Wichtiges: Kachel-Übersicht ----------
// Oben 9 Kacheln mit Zählern; ein Tipp zeigt nur diesen Bereich, „← Übersicht“ führt zurück. Der zuletzt offene Bereich wird gemerkt.
const INFO_TILES = [
  ['chkSec', 'traffic-lights', ['Reise-Check', 'Trip check']], ['dlSec', 'alarm', ['Fristen', 'Deadlines']], ['holSec', 'flag', ['Feiertage & Ferien', 'Holidays']],
  ['evSec', 'confetti', ['Events', 'Events']], ['tzSec', 'clock', ['Zeit & Jetlag', 'Time & jet lag']], ['tipSec', 'bulb', ['Landestipps', 'Country tips']],
  ['sosSec', 'first-aid-kit', ['Notfall', 'Emergency']], ['phrSec', 'language', ['Sprachführer', 'Phrases']], ['safeSec', 'lock', ['Doku-Safe', 'Document safe']]];
let infoView = localStorage.getItem('reiseplaner.infoView') || '';
function applyInfoView(){
  // 3-Spalten-Ansicht: ohne gewählte Kachel alle Bereiche untereinander zeigen
  const all = cols3On && !infoView;
  INFO_TILES.forEach(([id]) => $('#' + id)?.classList.toggle('iv-hide', !all && infoView !== id));
  $('#infoTiles').hidden = !!infoView; $('#infoBack').hidden = !infoView;
  const t = INFO_TILES.find(x => x[0] === infoView);
  $('#infoBackT').textContent = t ? L2(...t[2]) : '';
}
function showInfo(id, focus){
  if (curPane !== 'info') showPane('info');
  infoView = id || ''; localStorage.setItem('reiseplaner.infoView', infoView);
  applyInfoView(); renderInfoNav();
  if (!cols3On) ($('#pane-wrap') || $('#sheet'))?.scrollTo?.({ top: 0 });
  document.querySelector('section[data-pane="info"]:not(.iv-hide)')?.scrollIntoView({ block: 'start' });
  if (focus) setTimeout(() => $(focus)?.focus(), 80);
}
function renderInfoNav(){
  if (!state || !$('#infoTiles')) return;
  const chk = state.start && state.end ? tripChecks() : [], bad = chk.filter(x => x.lvl === 'bad').length, warn = chk.filter(x => x.lvl === 'warn').length;
  const dl = deadlines().filter(x => !x.done), dlU = dl.filter(x => daysUntil(x.date) <= 7).length;
  const hol = state.start ? tripHolidays().filter(x => x.kind === 'hol').length : 0, ev = (state.events || []).length;
  const tz = (() => { try { const z = tzFor(); if (!z) return ''; const ref = state.start ? new Date(state.start + 'T12:00Z') : new Date(); const d = (tzOffset(z, ref) - tzOffset(homeTz(), ref)) / 60; return d ? (d > 0 ? '+' : '') + String(Math.round(d * 10) / 10).replace('.', ',') + ' h' : ''; } catch { return ''; } })();
  const sos = sosData(), sosMiss = !sos.ins && !sos.insTel;
  const badge = { chkSec: bad ? [bad, 'r'] : warn ? [warn, 'y'] : null, dlSec: dlU ? [dlU, 'r'] : dl.length ? [dl.length, 'g'] : null, holSec: hol ? [hol, 'g'] : null,
    evSec: ev ? [ev, 'g'] : null, tzSec: tz ? [tz, 'g'] : null, sosSec: sosMiss ? ['!', 'y'] : null };
  $('#infoTiles').innerHTML = INFO_TILES.map(([id, ic, nm]) => { const b = badge[id];
    return `<button type="button" class="it-t" data-id="${id}">${ti(ic)}<span>${L2(...nm)}</span>${b ? `<em class="${b[1]}">${b[0]}</em>` : ''}</button>`; }).join('');
  $('#infoTiles').querySelectorAll('.it-t').forEach(b => b.onclick = () => showInfo(b.dataset.id));
}
$('#infoBackBtn').onclick = () => showInfo('');
applyInfoView();

// ---------- Reisebilanz & Abzeichen ----------
function tripKm(t){
  const n = t.start && t.end ? nightsBetween(t.start, t.end) + 1 : 0;
  const st = (t.stops || []).map((s, k) => ({ s, k, d: n && +s.day >= 1 && +s.day <= n ? +s.day : (n ? 999 : 0) })).filter(x => !n || x.d !== 999).sort((a, b) => a.d - b.d || a.k - b.k).map(x => x.s);
  let m = 0; for (let i = 1; i < st.length; i++) m += airDist(st[i - 1], st[i]);
  return m / 1000;
}
const tripStatus = t => { const d = todayIso(); return !t.start ? 'idea' : t.start > d ? 'planned' : 'done'; };   // done = vorbei oder gerade unterwegs
function totals(){
  const T = { countries: new Set(), planned: new Set(), trips: trips.length, past: 0, days: 0, km: 0, stops: 0, visited: 0, photos: 0, videos: 0, entries: 0, notes: 0, col: {}, colAll: 0, japan: 0 };
  for (const t of trips) {
    const st = tripStatus(t);
    if (st === 'done') {
      T.past++; T.countries.add(t.country); T.km += tripKm(t);
      const end = t.end && t.end < todayIso() ? t.end : todayIso();
      if (t.start) T.days += Math.max(0, nightsBetween(t.start, end) + 1);
      if (t.country === 'JP') T.japan++;
    } else if (st === 'planned') T.planned.add(t.country);
    T.stops += (t.stops || []).length; T.visited += (t.stops || []).filter(s => s.visited).length;
    Object.values(t.journal || {}).forEach(e => { T.photos += e.photos?.length || 0; T.videos += e.videos?.length || 0; if (e.text?.trim()) T.entries++; });
    T.notes += (t.notes || []).length;
    (t.collect || []).filter(c => c.done).forEach(c => { T.col[c.kind] = (T.col[c.kind] || 0) + 1; T.colAll++; });
  }
  T.planned = new Set([...T.planned].filter(c => !T.countries.has(c)));
  T.pastOnly = new Set(pastData().list.map(x => x.cc).filter(c => !T.countries.has(c)));   // früher bereist, ohne Reise in der App
  T.planned = new Set([...T.planned].filter(c => !T.pastOnly.has(c)));
  return T;
}
const cnt = (T, ...k) => k.reduce((a, x) => a + (T.col[x] || 0), 0);
const BADGES = [
  { id: 'countries', label: 'Weltenbummler',     icon: 'world',            unit: 'Länder',     tiers: [1, 3, 5, 10, 20],      v: T => T.countries.size + (T.pastOnly?.size || 0) },
  { id: 'trips',     label: 'Reiselust',         icon: 'plane-departure',  unit: 'Reisen',     tiers: [1, 3, 5, 10, 20],      v: T => T.past },
  { id: 'days',      label: 'Unterwegs',         icon: 'calendar-event',   unit: 'Tage',       tiers: [7, 30, 100, 200, 365], v: T => T.days },
  { id: 'km',        label: 'Kilometerfresser',  icon: 'route',            unit: 'km',         tiers: [100, 1000, 5000, 20000, 40075], v: T => Math.round(T.km) },
  { id: 'visited',   label: 'Entdecker',         icon: 'map-pin-check',    unit: 'besuchte Stopps', tiers: [10, 25, 50, 100, 250], v: T => T.visited },
  { id: 'photos',    label: 'Fotograf',          icon: 'camera',           unit: 'Fotos',      tiers: [10, 50, 200, 500, 1000], v: T => T.photos },
  { id: 'diary',     label: 'Tagebuchschreiber', icon: 'book',             unit: 'Einträge',   tiers: [3, 10, 25, 50, 100],   v: T => T.entries },
  { id: 'goshuin',   label: 'Goshuin-Sammler',   icon: 'torii',            unit: 'Goshuin',    tiers: [1, 5, 10, 25, 50],     v: T => cnt(T, 'goshuin') },
  { id: 'manhole',   label: 'Gullideckel-Jäger', icon: 'circle-dot',       unit: 'Gullideckel & Karten', tiers: [1, 5, 10, 25, 50], v: T => cnt(T, 'manhole', 'manholecard', 'pokefuta') },
  { id: 'eki',       label: 'Eki-Stempel-Profi', icon: 'train',            unit: 'Eki-Stempel', tiers: [1, 5, 10, 25, 50],    v: T => cnt(T, 'ekistamp') },
  { id: 'castle',    label: 'Burgherr',          icon: 'building-castle',  unit: 'Burgen-Stempel', tiers: [1, 10, 25, 50, 100], v: T => cnt(T, 'castlestamp') },
  { id: 'stamps',    label: 'Stempelheft',       icon: 'rubber-stamp',     unit: 'Stempel',    tiers: [5, 15, 30, 60, 100],   v: T => cnt(T, 'stamp', 'hikestamp', 'passstamp', 'ekistamp', 'castlestamp', 'roadstation') },
  { id: 'keep',      label: 'Andenken-Sammler',  icon: 'gift',             unit: 'Andenken',   tiers: [3, 10, 25, 50, 100],   v: T => cnt(T, 'pin', 'magnet', 'postcard', 'coin', 'patch', 'sticker', 'ticket', 'polaroid', 'omamori', 'damcard') },
  { id: 'japan',     label: 'Japan-Fan',         icon: 'torii',            unit: 'Japanreisen', tiers: [1, 2, 3, 5, 10],      v: T => T.japan }
];
const TIER_NAMES = ['Bronze', 'Silber', 'Gold', 'Platin', 'Diamant'];
const TIER_COLORS = ['#c58a4a', '#c9d1dc', '#e2b84a', '#7fd6d0', '#b48cff'];
function badgeState(T = totals()){
  return BADGES.map(b => { const v = b.v(T), tier = b.tiers.filter(x => v >= x).length; return { ...b, val: v, tier, next: b.tiers[tier] }; });
}
function badgeGrid(list){
  return list.map(b => `<div class="bdg${b.tier ? '' : ' locked'}" style="--bc:${b.tier ? TIER_COLORS[b.tier - 1] : 'var(--line2)'}" title="${esc(b.label)}: ${b.val} ${esc(b.unit)}">
    <div class="bdg-ic">${ti(b.icon)}${b.tier ? `<em>${'★'.repeat(b.tier)}</em>` : ''}</div>
    <b>${esc(b.label)}</b><small>${b.tier ? TIER_NAMES[b.tier - 1] : 'noch nicht'}</small>
    <div class="bdg-bar"><i style="width:${b.next ? Math.min(100, b.val / b.next * 100) : 100}%"></i></div>
    <small>${b.next ? `${b.val.toLocaleString(LOC)} / ${b.next.toLocaleString(LOC)} ${esc(b.unit)}` : `${b.val.toLocaleString(LOC)} ${esc(b.unit)} – alles erreicht!`}</small></div>`).join('');
}
// Neue Abzeichen melden (beim allerersten Mal still merken)
const BADGE_KEY = 'reiseplaner.badges';
function checkBadges(){
  const list = badgeState(), stored = readJson(BADGE_KEY, null), now = Object.fromEntries(list.map(b => [b.id, b.tier]));
  if (stored) {
    const up = list.filter(b => b.tier > (stored[b.id] || 0));
    if (up.length) { const b = up[0]; toast(`🏅 Neues Abzeichen: ${b.label} (${TIER_NAMES[b.tier - 1]})${up.length > 1 ? ` + ${up.length - 1} weitere` : ''}`, false, { label: 'Ansehen', fn: openStats }); }
  }
  localStorage.setItem(BADGE_KEY, JSON.stringify(now));
}
function renderHomeStats(){
  const T = totals(), el = $('#homeStats');
  if (!trips.length) { el.hidden = true; return; }
  const earned = badgeState(T).filter(b => b.tier).length;
  el.hidden = false;
  el.innerHTML = `<span>${ti('world')} <b>${T.countries.size}</b> ${T.countries.size === 1 ? 'Land' : 'Länder'}${T.planned.size ? ` <small>+${T.planned.size} geplant</small>` : ''}</span>
    <span>${ti('plane-departure')} <b>${T.trips}</b> ${T.trips === 1 ? 'Reise' : 'Reisen'}</span><span>${ti('calendar-event')} <b>${T.days}</b> Tage</span>
    <span>${ti('route')} <b>${Math.round(T.km).toLocaleString(LOC)}</b> km</span><span>${ti('award')} <b>${earned}</b> Abzeichen</span>${ti('chevron-right')}`;
}
function refreshStatTiles(){
  const T = totals();
  const tile = (icon, val, lbl) => `<div class="st-t">${ti(icon)}<b>${val}</b><span>${lbl}</span></div>`;
  $('#stGrid').innerHTML = [tile('world', T.countries.size + T.pastOnly.size, 'Länder bereist'), tile('plane-departure', T.past, 'Reisen gemacht'), tile('calendar-event', T.days, 'Tage unterwegs'),
    tile('route', Math.round(T.km).toLocaleString(LOC), 'km (Luftlinie)'), tile('map-pin', T.stops, 'Stopps geplant'), tile('map-pin-check', T.visited, 'Stopps besucht'),
    tile('camera', T.photos, 'Fotos'), tile('movie', T.videos, 'Videos'), tile('book', T.entries, 'Tagebuchtage'), tile('rubber-stamp', T.colAll, 'gesammelt')].join('');
  $('#stBadges').innerHTML = badgeGrid(badgeState(T));
}
function openStats(){
  stSel = null; $('#stInfo').hidden = true; $('#stAddRow').hidden = true;
  refreshStatTiles();
  $('#statDlg').hidden = false;
  renderStatCountries();
}
$('#homeStats').onclick = openStats;
$('#stWorld').onclick = () => { $('#statDlg').hidden = true; openWorldMap(); };
$('#statClose').onclick = () => { $('#statDlg').hidden = true; };
$('#statDlg').onclick = e => { if (e.target.id === 'statDlg') $('#statDlg').hidden = true; };

// ---------- Reise öffnen / Startbildschirm ----------
function openTrip(id, push = true){
  state = trips.find(t => t.id === id);
  if (!state) return showHome(false);
  state.stops ||= []; state.stays ||= []; state.packing ||= []; state.journal ||= {}; state.roads ??= true;
  state.flights ||= []; state.ideas ||= []; state.collect ||= []; state.notes ||= [];
  if (ntEdit) { saveNote(); ntEdit = null; } $('#ntEd').hidden = true; $('#ntListView').hidden = false;
  openJDays.clear(); closeFlight();
  upgradeTrip();
  applyTripToUi();
  loadRates().then(() => { if (state && $('#home').hidden) renderBudgetCurrencies(); });   // Tageskurse im Hintergrund
  renderPending();                       // ein geteiltes Video wartet ggf. weiter auf seinen Ort
  $('#results').innerHTML = ''; searchLayer.clearLayers(); $('#q').value = '';
  $('#home').hidden = true;
  if (push) history.pushState({ trip: id }, '');
  map.invalidateSize();
  render();
  fitAll();
}

// Eingabefelder der geöffneten Reise mit ihren Daten füllen
function applyTripToUi(){
  sel.value = state.country;
  $('#start').value = state.start || ''; $('#end').value = state.end || '';
  $('#roads').checked = state.roads;
  $('#defMode').value = MODES[state.mode] ? state.mode : 'car';
  document.title = tripTitle(state) + ' – Reiseplaner';
}

function showHome(push = true){
  closeVideo();
  $('#home').hidden = false;
  document.title = 'Meine Reisen – Reiseplaner';
  if (push) history.pushState({}, '');
  renderHome();
}
// Zurück-Taste des Handys/Browsers: von der Reise zur Übersicht
addEventListener('popstate', e => { if (stSkipPop) { stSkipPop = false; return; } if (e.state?.trip) openTrip(e.state.trip, false); else showHome(false); });
$('#back').onclick = () => history.state?.trip ? history.back() : showHome();
$('#editTrip').onclick = () => openDialog(state);

function countdown(t){
  if (!t.start) return '';
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const s = new Date(t.start + 'T12:00'), e = new Date((t.end || t.start) + 'T12:00');
  const diff = Math.round((s - today) / 864e5);
  if (diff > 1) return `in ${diff} Tagen`;
  if (diff === 1) return 'morgen';
  if (today <= e) return 'unterwegs';
  return 'vorbei';
}

async function renderHome(){
  renderHomeToday(); renderHomeStats(); checkBadges();
  const list = trips.slice().sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  $('#homeCount').textContent = list.length ? `${list.length} ${list.length === 1 ? 'Reise' : 'Reisen'}` : 'Noch keine Reise geplant';
  renderBackupNote();
  if (globe.ready) drawGlobe();                          // Flugbögen zu den Reisezielen aktualisieren
  const box = $('#tiles');
  box.innerHTML = '';
  for (const t of list) {
    const n = (t.start && t.end) ? Math.round((new Date(t.end) - new Date(t.start)) / 864e5) + 1 : 0;
    const cd = countdown(t);
    const el = document.createElement('article');
    el.className = 'tile';
    el.tabIndex = 0;
    el.innerHTML = `
      <div class="cover">
        <div class="ph">${ti('compass')}<span>${esc(dn.of(t.country))}</span></div>
        <span class="badge">${esc(dn.of(t.country))}</span>
        ${cd ? `<span class="cd${cd === 'vorbei' ? ' past' : ''}">${cd}</span>` : ''}
        <button class="edit" title="Reise bearbeiten" aria-label="Reise bearbeiten">${ti('pencil')}</button>
      </div>
      <div class="tmeta">
        <h3>${esc(tripTitle(t))}</h3>
        <div class="tdates">${ti('calendar')} ${esc(rangeShort(t))}</div>
        <div class="tsub">${n ? `${n} Tage · ` : ''}${(t.stops || []).length} Stopps${t.packing?.length ? ` · <span class="pk">${ti('luggage')} ${t.packing.filter(p => p.done).length}/${t.packing.length} gepackt</span>` : ''}${t.budget?.total ? ` · <span class="pk">${ti('wallet')} ${Math.round(budgetSpent(t) / t.budget.total * 100)} % Budget</span>` : ''}</div>
      </div>`;
    el.onclick = e => { if (e.target.closest('.edit')) { openDialog(t); return; } flyToTile(el, () => openTrip(t.id)); };
    el.onkeydown = e => { if (e.key === 'Enter') flyToTile(el, () => openTrip(t.id)); };
    box.appendChild(el);
    tripImage(t.id).then(url => {
      if (!url) return;
      const img = new Image(); img.alt = ''; img.src = url;
      el.querySelector('.cover').prepend(img);
    });
  }
  const add = document.createElement('button');
  add.className = 'tile add';
  add.innerHTML = `<span class="plus">${ti('plus')}</span><b>Neue Reise</b><small>Land, Zeitraum und Titelbild festlegen</small>`;
  add.onclick = () => openDialog(null);
  box.appendChild(add);
  renderTileDots();
}
// Handy: Reisen als Wischreihe – Punkte darunter zeigen die Position (ausgefüllt = aktuelle Reise)
function renderTileDots(){
  const box = $('#tiles'), dots = $('#tileDots'), n = box.children.length;
  dots.innerHTML = Array.from({ length: n }, (_, i) => `<button type="button" aria-label="${i < n - 1 ? 'Reise ' + (i + 1) : 'Neue Reise'}"></button>`).join('');
  dots.querySelectorAll('button').forEach((b, i) => b.onclick = () => box.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }));
  updateTileDots();
}
function updateTileDots(){
  const box = $('#tiles'), mid = box.scrollLeft + box.clientWidth / 2;
  let best = 0, bd = Infinity;
  [...box.children].forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
  $('#tileDots').querySelectorAll('button').forEach((b, i) => { b.classList.toggle('on', i === best); b.setAttribute('aria-current', i === best); });
}
$('#tiles').addEventListener('scroll', () => requestAnimationFrame(updateTileDots), { passive: true });

// ---------- Dialog: Reise anlegen / bearbeiten ----------
let dlgTrip = null, dlgBlob = undefined;   // undefined = Bild unverändert, null = Bild entfernen
async function openDialog(t){
  dlgTrip = t; dlgBlob = undefined; dlgCredit = undefined;
  $('#tplPanel').hidden = true; $('#tplQ').value = '';
  renderDlgCredit();
  $('#dlgHead').textContent = t ? 'Reise bearbeiten' : 'Neue Reise';
  $('#fTitle').value = t?.title || '';
  $('#fCountry').value = t?.country || 'IT';
  $('#fStart').value = t?.start || ''; $('#fEnd').value = t?.end || '';
  $('#fTitle').placeholder = `z. B. ${dn.of($('#fCountry').value)}reise`;
  $('#dlgExtra').hidden = !t;                   // Exportieren / Löschen nur bei bestehenden Reisen
  $('#dlgErr').textContent = '';
  showDlgImage(t ? await tripImage(t.id) : null);
  $('#tripDlg').hidden = false;
  setTimeout(() => $('#fTitle').focus(), 50);
}
function showDlgImage(url){
  const c = $('#dlgCover');
  c.classList.toggle('has-img', !!url);
  c.style.setProperty('--img', url ? `url("${url}")` : 'none');
  $('#dlgRemoveImg').hidden = !url;
}
const closeDialog = () => { $('#tripDlg').hidden = true; };
$('#fCountry').onchange = () => { $('#fTitle').placeholder = `z. B. ${dn.of($('#fCountry').value)}reise`; };
$('#fImage').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) { $('#dlgErr').textContent = 'Bitte eine Bilddatei wählen (JPG, PNG, WebP …).'; return; }
  try {
    dlgBlob = await shrinkImage(file);
    dlgCredit = null; renderDlgCredit();                       // eigenes Foto: kein Bildnachweis nötig
    document.querySelectorAll('.tpl-item.on').forEach(x => x.classList.remove('on'));
    if (showDlgImage._url) URL.revokeObjectURL(showDlgImage._url);
    showDlgImage(showDlgImage._url = URL.createObjectURL(dlgBlob));
    $('#dlgErr').textContent = '';
  } catch { $('#dlgErr').textContent = 'Dieses Bild lässt sich nicht öffnen. Versuche ein anderes.'; }
};
$('#dlgRemoveImg').onclick = () => { dlgBlob = null; dlgCredit = null; showDlgImage(null); renderDlgCredit(); };

// ---------- Titelbild-Vorlagen ----------
// Typische Orte je Land. „Anzeigename|Suchbegriff“, falls der Name allein mehrdeutig ist.
const SIGHTS = {
  IT: 'Kolosseum;Canal Grande|Canal Grande Venedig;Amalfiküste;Manarola Cinque Terre;Schiefer Turm von Pisa;Florentiner Dom|Florenz Dom',
  ES: 'Sagrada Família;Alhambra;Plaza de España|Plaza de España Sevilla;Park Güell;Teide',
  FR: 'Eiffelturm|Eiffel Tower;Mont-Saint-Michel;Schloss Versailles|Château de Versailles;Gorges du Verdon;Nizza|Nice Promenade des Anglais',
  GR: 'Akropolis|Acropolis Athens;Oia|Oia Santorini;Meteora;Navagio|Navagio Zakynthos;Elafonisi',
  PT: 'Torre de Belém;Porto|Ponte Dom Luís I Porto;Algarve|Praia da Marinha;Palácio da Pena|Pena Palace Sintra;Ponta da Piedade',
  DE: 'Schloss Neuschwanstein;Brandenburger Tor;Kölner Dom;Königssee;Sächsische Schweiz|Bastei Sächsische Schweiz',
  AT: 'Hallstatt;Schloss Schönbrunn;Großglockner;Salzburg|Salzburg Festung Hohensalzburg;Innsbruck|Innsbruck Altstadt',
  CH: 'Matterhorn;Kapellbrücke|Kapellbrücke Luzern;Oeschinensee;Lauterbrunnen;Schloss Chillon',
  NL: 'Amsterdam|Amsterdam Grachten;Keukenhof;Kinderdijk;Giethoorn;Zaanse Schans',
  GB: 'Tower Bridge;Stonehenge;Edinburgh Castle;Big Ben|Elizabeth Tower Westminster;Old Man of Storr',
  IE: 'Cliffs of Moher;Ring of Kerry;Rock of Cashel;Glendalough;Dublin|Dublin Ha\'penny Bridge',
  HR: 'Dubrovnik;Plitvicer Seen|Plitvice Lakes;Zlatni Rat;Rovinj;Split|Diokletianpalast Split',
  TR: 'Hagia Sophia;Kappadokien|Cappadocia balloons;Pamukkale;Ephesos|Ephesus library;Ölüdeniz',
  EG: 'Pyramiden von Gizeh|Giza pyramids;Abu Simbel;Karnak-Tempel|Karnak temple;Luxor-Tempel|Luxor temple;Rotes Meer|Red Sea coral reef Egypt',
  MA: 'Marrakesch|Jemaa el-Fnaa;Chefchaouen;Aït-Ben-Haddou;Sahara|Erg Chebbi;Essaouira',
  US: 'Freiheitsstatue|Statue of Liberty;Grand Canyon;Golden Gate Bridge;Horseshoe Bend;Times Square',
  CA: 'Moraine Lake;Niagarafälle|Niagara Falls;Lake Louise;Québec|Château Frontenac;Peggy\'s Cove',
  MX: 'Chichén Itzá;Tulum|Tulum ruins beach;Teotihuacán;Cenote|Cenote Yucatan;Isla Mujeres',
  JP: 'Fuji|Mount Fuji;Fushimi Inari-Taisha;Kinkaku-ji;Burg Himeji|Himeji Castle;Itsukushima-Schrein|Itsukushima torii',
  TH: 'Wat Arun;Ko Phi Phi;Railay|Railay beach;Wat Phra Kaeo|Grand Palace Bangkok;Wat Rong Khun',
  VN: 'Ha-Long-Bucht|Ha Long Bay;Hội An;Sa Pa|Sa Pa rice terraces;Tràng An;Goldene Brücke|Golden Bridge Ba Na Hills',
  ID: 'Tanah Lot;Borobudur;Ulun Danu Bratan|Pura Ulun Danu Bratan;Bromo|Mount Bromo;Tegallalang|Tegallalang rice terrace',
  IN: 'Taj Mahal;Hawa Mahal;Goldener Tempel|Golden Temple Amritsar;Varanasi|Varanasi ghats;Kerala|Kerala backwaters',
  CN: 'Chinesische Mauer|Great Wall of China;Verbotene Stadt|Forbidden City;Zhangjiajie;Shanghai|The Bund Shanghai;Guilin|Li River Guilin',
  AU: 'Sydney Opera House;Uluru;Great Barrier Reef;Zwölf Apostel|Twelve Apostles Victoria;Whitehaven Beach',
  NZ: 'Milford Sound;Aoraki/Mount Cook|Aoraki Mount Cook;Lake Tekapo;Tongariro|Tongariro Alpine Crossing;Wanaka|Lake Wanaka',
  ZA: 'Tafelberg|Table Mountain;Kap der Guten Hoffnung|Cape of Good Hope;Boulders Beach;Krüger-Nationalpark|Kruger National Park;Blyde River Canyon',
  BR: 'Cristo Redentor;Zuckerhut|Sugarloaf Mountain;Iguaçu-Wasserfälle|Iguazu Falls;Copacabana|Copacabana beach;Lençóis Maranhenses',
  PE: 'Machu Picchu;Titicacasee|Lake Titicaca;Vinicunca|Rainbow Mountain Vinicunca;Cusco;Huacachina',
  IS: 'Gullfoss;Jökulsárlón;Skógafoss;Seljalandsfoss;Kirkjufell',
  NO: 'Geirangerfjord;Preikestolen;Lofoten|Reine Lofoten;Trolltunga;Bergen|Bryggen Bergen',
  SE: 'Stockholm|Gamla stan Stockholm;Visby;Abisko;Schloss Drottningholm|Drottningholm Palace;Höga Kusten',
  DK: 'Nyhavn;Schloss Frederiksborg|Frederiksborg Castle;Møns Klint;Schloss Kronborg|Kronborg;Skagen',
  AE: 'Burj Khalifa|Burj Khalifa skyline;Scheich-Zayid-Moschee|Sheikh Zayed Grand Mosque;Palm Jumeirah;Burj al Arab;Dubai Marina',
  MV: 'Malediven|Maldives resort;Wasserbungalows|Maldives water villas;Sandbank|Maldives sandbank;Atoll|Maldives atoll aerial;Strand|Maldives beach',
  CU: 'Havanna|Havana Malecon;Trinidad|Trinidad Cuba;Varadero;Viñales|Viñales Valley;Oldtimer|Havana classic cars',
  CZ: 'Karlsbrücke|Charles Bridge Prague;Prager Burg|Prague Castle;Český Krumlov;Altstädter Ring|Old Town Square Prague;Burg Karlštejn|Karlštejn',
  HU: 'Parlament|Hungarian Parliament Building;Fischerbastei|Fisherman\'s Bastion;Kettenbrücke|Chain Bridge Budapest;Balaton|Lake Balaton;Széchenyi-Bad|Széchenyi thermal bath',
  PL: 'Krakau|Kraków Main Square;Wawel|Wawel Castle;Danzig|Gdańsk Long Market;Morskie Oko;Marienburg|Malbork Castle',
  LK: 'Sigiriya;Nine Arches Bridge|Nine Arch Bridge Ella;Kandy|Temple of the Tooth;Galle|Galle Fort;Adam\'s Peak',
  CY: 'Petra tou Romiou;Ayia Napa;Kourion;Nissi Beach;Kap Greco|Cape Greco',
  MT: 'Valletta;Blaue Lagune|Blue Lagoon Comino;Mdina;Marsaxlokk;Gozo|Gozo Ramla Bay',
  KE: 'Masai Mara;Amboseli|Amboseli Kilimanjaro;Diani Beach;Lamu;Mount Kenya',
  TZ: 'Kilimandscharo|Kilimanjaro;Serengeti;Ngorongoro|Ngorongoro Crater;Sansibar|Zanzibar beach;Stone Town',
  AR: 'Perito-Moreno-Gletscher|Perito Moreno Glacier;Iguazú|Iguazu Falls Argentina;Fitz Roy;Buenos Aires|Caminito La Boca;Quebrada de Humahuaca',
  CL: 'Torres del Paine;Osterinsel|Moai Easter Island;Atacama|Atacama Desert;Valparaíso;Marble Caves|Marble Caves Chile',
  KR: 'Gyeongbokgung;Bulguksa;Jeju|Jeju Island Seongsan;Busan|Gamcheon Culture Village;Seoul|Bukchon Hanok Village',
  SG: 'Marina Bay Sands;Gardens by the Bay;Merlion;Chinatown|Chinatown Singapore;Sentosa',
  MY: 'Petronas Towers;Batu Caves;Cameron Highlands|Cameron Highlands tea;Langkawi;Penang|George Town Penang',
  PH: 'Chocolate Hills;El Nido;Banaue|Banaue Rice Terraces;Boracay;Kawasan Falls',
  BE: 'Grand-Place|Grand Place Brussels;Atomium;Brügge|Bruges canal;Gent|Ghent Graslei;Antwerpen|Antwerp Grote Markt',
  SI: 'Bleder See|Lake Bled;Burg Predjama|Predjama Castle;Postojna|Postojna Cave;Piran;Triglav',
  ME: 'Kotor;Sveti Stefan;Bucht von Kotor|Bay of Kotor;Perast;Durmitor',
  FI: 'Helsinki|Helsinki Cathedral;Suomenlinna;Lappland|Lapland aurora;Rovaniemi;Saimaa',
  JO: 'Petra|Petra Treasury;Wadi Rum;Totes Meer|Dead Sea Jordan;Jerash;Amman|Amman Citadel',
  CR: 'Vulkan Arenal|Arenal Volcano;Manuel Antonio|Manuel Antonio beach;Monteverde|Monteverde cloud forest;Tortuguero;Río Celeste',
  KH: 'Angkor Wat;Bayon;Ta Prohm;Phnom Penh|Royal Palace Phnom Penh;Koh Rong',
  NP: 'Mount Everest;Annapurna;Bhaktapur;Pokhara|Phewa Lake Pokhara;Swayambhunath',
  SC: 'Anse Source d\'Argent;La Digue;Praslin|Anse Lazio;Vallée de Mai;Mahé|Beau Vallon',
  MU: 'Le Morne Brabant;Chamarel|Chamarel Seven Coloured Earth;Île aux Cerfs;Grand Baie;Port Louis'
};
const COMMONS = 'https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&origin=*&action=query&generator=search&gsrnamespace=6'
  + '&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiextmetadatafilter=Artist|LicenseShortName&iiurlwidth=480&gsrsearch=';
const stripTags = s => { const d = document.createElement('div'); d.innerHTML = s || ''; return (d.textContent || '').trim(); };
// „This Photo was taken by Wolfgang Moroder. Feel free …“ → „Wolfgang Moroder“
function shortAuthor(a){
  a = a.replace(/\s+/g, ' ').trim();
  if (a.length <= 45) return a;
  const by = a.match(/\bby ((?:[A-Z][a-z]{0,3}\. ?)*[^.,;(]{3,40})/);
  if (by) return by[1].split(/ (?:on|at|in|from|using) /)[0].trim();
  const first = a.split(/[;(]|\. [A-Z]/)[0];
  return (first.length >= 8 ? first : a).slice(0, 45).trim() + '…';
}
// Erstes brauchbares Foto zu einem Suchbegriff: JPEG, Querformat, groß genug für ein Titelbild
async function commonsSearch(q, limit = 12){
  const d = await (await fetch(COMMONS + encodeURIComponent('filetype:bitmap ' + q) + '&gsrlimit=' + limit)).json();
  return (d.query?.pages || []).sort((a, b) => a.index - b.index).map(p => {
    const i = p.imageinfo?.[0];
    if (!i || i.mime !== 'image/jpeg' || i.width < 1600 || i.width < i.height * 1.2 || !i.thumburl) return null;
    const m = i.extmetadata || {};
    return { thumb: i.thumburl, big: i.thumburl.replace(/\/\d+px-/, '/1600px-'), page: i.descriptionurl,
      author: shortAuthor(stripTags(m.Artist?.value)), license: stripTags(m.LicenseShortName?.value).slice(0, 40) };
  }).filter(Boolean);
}
// Erst unter den von Wikimedia ausgezeichneten „Qualitätsbildern“ suchen, sonst allgemein
async function bestPhotos(q, limit){
  const good = await commonsSearch(q + ' incategory:Quality_images', limit).catch(() => []);
  return good.length ? good : commonsSearch(q, limit).catch(() => []);
}
// Fotoserien erkennen (z. B. „Laguna Blanca … DD 30“ und „… DD 20“), damit nicht fünfmal dasselbe Motiv kommt
const seriesKey = x => decodeURIComponent(x.page.split('File:')[1] || '').replace(/[\d_.,()\-]+/g, ' ').trim().slice(0, 18).toLowerCase();

const tplCache = {};
async function loadTemplates(cc){
  if (tplCache[cc]) return tplCache[cc];
  const list = (SIGHTS[cc] || '').split(';').filter(Boolean).map(e => { const [name, q] = e.split('|'); return { name, q: q || name }; });
  const out = [], seen = new Set();
  const add = (x, name) => { const k = seriesKey(x); if (seen.has(x.page) || seen.has(k) || out.length >= 5) return; seen.add(x.page); seen.add(k); out.push({ ...x, name }); };
  const results = await Promise.all(list.map(s => bestPhotos(s.q, 8)));
  results.forEach((r, i) => { const hit = r.find(x => !seen.has(x.page) && !seen.has(seriesKey(x))); if (hit) add(hit, list[i].name); });
  // Zu wenige (oder Land ohne Liste)? Mit einer allgemeinen Fotosuche zum Land auffüllen
  if (out.length < 5) {
    const en = new Intl.DisplayNames(['en'], { type: 'region' }).of(cc);
    for (const q of [`${en} landscape`, en]) {
      if (out.length >= 5) break;
      (await bestPhotos(q, 40)).forEach(x => add(x, dn.of(cc)));
    }
  }
  return tplCache[cc] = out;
}

let dlgCredit;            // Bildnachweis zur gewählten Vorlage (undefined = unverändert)
async function showTemplates(query){
  const cc = $('#fCountry').value, grid = $('#tplGrid');
  $('#tplTitle').textContent = query ? `Fotos zu „${query}“` : `Typisch ${dn.of(cc)}`;
  grid.innerHTML = Array(5).fill('<div class="tpl-item loading"></div>').join('');
  let items;
  try {
    items = query ? (await bestPhotos(query, 30)).slice(0, 8).map(x => ({ ...x, name: query })) : await loadTemplates(cc);
  } catch { items = []; }
  if (query ? false : $('#fCountry').value !== cc) return;          // Land inzwischen gewechselt
  grid.innerHTML = '';
  if (!items.length) { grid.innerHTML = '<div class="tpl-empty">Keine passenden Fotos gefunden – versuch einen anderen Begriff.</div>'; return; }
  items.forEach(it => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tpl-item';
    b.innerHTML = `<img alt="" loading="lazy" src="${esc(it.thumb)}"><span>${esc(it.name)}</span>`;
    b.title = [it.name, it.author && 'Foto: ' + it.author, it.license].filter(Boolean).join(' · ');
    b.onclick = () => pickTemplate(it, b);
    grid.appendChild(b);
  });
}
async function pickTemplate(it, btn){
  btn.classList.add('busy');
  try {
    let r = await fetch(it.big);
    if (!r.ok) r = await fetch(it.thumb);                          // falls die große Fassung fehlt
    dlgBlob = await shrinkImage(await r.blob());
    dlgCredit = { name: it.name, author: it.author, license: it.license, url: it.page };
    if (showDlgImage._url) URL.revokeObjectURL(showDlgImage._url);
    showDlgImage(showDlgImage._url = URL.createObjectURL(dlgBlob));
    document.querySelectorAll('.tpl-item.on').forEach(x => x.classList.remove('on'));
    btn.classList.add('on');
    renderDlgCredit();
    $('#dlgErr').textContent = '';
  } catch { $('#dlgErr').textContent = 'Das Foto konnte nicht geladen werden – Internetverbindung?'; }
  btn.classList.remove('busy');
}
function renderDlgCredit(){
  const c = dlgCredit !== undefined ? dlgCredit : dlgTrip?.imgCredit;
  $('#dlgCredit').innerHTML = c ? creditHtml(c) : '';
}
const creditHtml = c => `${ti('camera')} ${esc(c.name)}${c.author ? ' · Foto: ' + esc(c.author) : ''}${c.license ? ' · ' + esc(c.license) : ''} · <a href="${esc(c.url)}" target="_blank" rel="noopener">Wikimedia Commons</a>`;

$('#dlgPickImg').onclick = () => {
  const p = $('#tplPanel');
  p.hidden = !p.hidden;
  if (!p.hidden) showTemplates();
};
$('#tplOwn').onclick = () => $('#fImage').click();
$('#tplGo').onclick = () => { const q = $('#tplQ').value.trim(); if (q) showTemplates(q); };
$('#tplQ').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#tplGo').click(); } };   // nicht das Formular absenden
$('#fCountry').addEventListener('change', () => { if (!$('#tplPanel').hidden) { $('#tplQ').value = ''; showTemplates(); } });
$('#dlgCancel').onclick = closeDialog;
$('#tripDlg').onclick = e => { if (e.target.id === 'tripDlg') closeDialog(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#tripDlg').hidden) closeDialog(); });

$('#tripForm').onsubmit = async e => {
  e.preventDefault();
  const start = $('#fStart').value, end = $('#fEnd').value;
  if (start && end && end < start) { $('#dlgErr').textContent = 'Das Enddatum liegt vor dem Startdatum.'; return; }
  const isNew = !dlgTrip;
  const t = dlgTrip || { id: uid(), v: 2, roads: true, stops: [], activeDay: 1 };
  const countryChanged = !isNew && t.country !== $('#fCountry').value;
  t.title = $('#fTitle').value.trim();
  t.country = $('#fCountry').value;
  t.start = start; t.end = end;
  if (dlgBlob !== undefined) {
    try { await setTripImage(t.id, dlgBlob); }
    catch { $('#dlgErr').textContent = 'Das Bild konnte nicht gespeichert werden (Speicher voll?).'; return; }
    t.img = dlgBlob ? Date.now() : 0;          // Bild-Version für den Abgleich
    t.imgCredit = dlgBlob && dlgCredit ? dlgCredit : null;
    setImgHave(t.id, t.img);
  }
  if (isNew) trips.push(t);
  save(t);
  closeDialog();
  if (isNew) { openTrip(t.id); return; }
  if (state === t && $('#home').hidden) {        // aus der geöffneten Reise heraus bearbeitet
    sel.value = t.country; $('#start').value = t.start || ''; $('#end').value = t.end || '';
    render();
    if (countryChanged) focusCountry();
  } else renderHome();
};

$('#dlgDelete').onclick = async () => {
  const t = dlgTrip;
  if (!t || !confirm(`„${tripTitle(t)}“ mit allen Stopps endgültig löschen?`)) return;
  trips = trips.filter(x => x !== t);
  tomb[t.id] = Date.now();                      // Löschvermerk, damit die Reise auch auf anderen Geräten verschwindet
  localStorage.setItem(TOMB, JSON.stringify(tomb));
  save(null);
  try { await setTripImage(t.id, null); } catch {}
  try { await idb.del('mu-' + t.id); } catch {}
  setImgHave(t.id, 0);
  cleanupPhotos();                               // Tagebuchfotos der gelöschten Reise wegräumen
  closeDialog();
  if (state === t) { state = null; showHome(); } else renderHome();
};

// ---------- Sicherung: Export / Import ----------
// Eine Datei enthält die Reisen und ihre Titelbilder (als Text eingebettet).
const blobToDataUrl = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
const fileName = s => s.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').slice(0, 60) || 'Reise';
const today = () => new Date().toISOString().slice(0, 10);

// Speichert die Sicherung. Am PC (Chrome/Edge) öffnet sich „Speichern unter“ mit freier Ordnerwahl;
// der Browser merkt sich den zuletzt gewählten Ordner. Wo das nicht geht (z. B. Handy), landet die Datei in „Downloads“.
// Ergebnis: { where: 'picked', file } · { where: 'downloads' } · null (abgebrochen)
async function exportTrips(list, name){
  let handle = null;
  if (window.showSaveFilePicker) {
    try {
      // zuerst fragen, solange der Klick noch „frisch“ ist – erst danach die Daten zusammenstellen
      handle = await showSaveFilePicker({
        suggestedName: name, id: 'reiseplaner-sicherung', startIn: 'documents',
        types: [{ description: 'Reiseplaner-Sicherung', accept: { 'application/json': ['.json'] } }]
      });
    } catch (e) {
      if (e.name === 'AbortError') return null;         // „Abbrechen“ im Dialog
      handle = null;                                     // sonst: normaler Download
    }
  }
  const images = {};
  for (const t of list) {
    try { const b = await idb.get(t.id); if (b) images[t.id] = await blobToDataUrl(b); } catch {}
  }
  // Tagebuchfotos mit in die Datei (sie sind das Wertvollste) – die Datei wird dadurch größer
  const photos = {};
  for (const t of list) for (const id of tripPhotoIds(t)) {
    try { const b = await idb.get('ph-' + id); if (b) photos[id] = await blobToDataUrl(b); } catch {}
  }
  const tpl = ownTpls();
  const data = { app: 'reiseplaner', version: 1, exported: new Date().toISOString(), trips: list, images, photos, ...(tpl.length ? { packTemplates: tpl } : {}), ...(pastData().list.length ? { pastCountries: pastData() } : {}) };
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
  if (handle) {
    const w = await handle.createWritable();
    await w.write(blob); await w.close();
    return { where: 'picked', file: handle.name };
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { where: 'downloads' };
}
const savedText = r => r.where === 'picked' ? `als „${r.file}“ gespeichert.` : 'gespeichert – die Datei liegt in deinen Downloads.';

$('#btnExport').onclick = async () => {
  if (!trips.length) { toast('Es gibt noch keine Reise zum Sichern.'); return; }
  let r;
  try { r = await exportTrips(trips, `Reiseplaner-Sicherung-${today()}.json`); }
  catch { toast('Die Sicherung konnte nicht gespeichert werden.', true); return; }
  if (!r) return;
  localStorage.setItem('reiseplaner.lastBackup', Date.now());
  renderBackupNote();
  toast(`${trips.length} ${trips.length === 1 ? 'Reise' : 'Reisen'} ${savedText(r)}`);
};
$('#dlgExport').onclick = async () => {
  if (!dlgTrip) return;
  let r;
  try { r = await exportTrips([dlgTrip], `${fileName(tripTitle(dlgTrip))}.json`); }
  catch { toast('Die Datei konnte nicht gespeichert werden.', true); return; }
  if (r) toast(`„${tripTitle(dlgTrip)}“ ${savedText(r)}`);
};

// ---------- Menü auf dem Startbildschirm ----------
function toggleHomeMenu(open){
  const m = $('#homeMenu'), b = $('#homeMenuBtn');
  open ??= m.hidden;
  m.hidden = !open; b.setAttribute('aria-expanded', open);
}
$('#homeMenuBtn').onclick = e => { e.stopPropagation(); toggleHomeMenu(); };
document.addEventListener('click', e => { if (!$('#homeMenu').hidden && !e.target.closest('.hm-wrap')) toggleHomeMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#homeMenu').hidden) toggleHomeMenu(false); });
$('#homeMenu').addEventListener('click', e => { if (e.target.closest('button,label')) setTimeout(() => toggleHomeMenu(false), 0); });
$('#hmSync').onclick = () => $('#btnSync').click();
$('#hmSettings').onclick = () => openSettings();
$('#hmPrint').onclick = () => openPrint();

// ---------- Designs ----------
const THEMES = {
  midnight: { label: 'Midnight Atlas', sub: 'Dunkelblau & Gold', c: ['#0b1120', '#141d33', '#d4b06a'] },
  ocean:    { label: 'Ozean',          sub: 'Petrol & Türkis',  c: ['#061a22', '#0d2f3b', '#3fd0c9'] },
  forest:   { label: 'Wald',           sub: 'Tannengrün & Kupfer', c: ['#0e1712', '#17271e', '#d99a5c'] },
  sand:     { label: 'Sand',           sub: 'hell & warm',      c: ['#f2eadc', '#ffffff', '#b5552f'], light: true },
  clear:    { label: 'Klar',           sub: 'hell & frisch',    c: ['#eaeff6', '#ffffff', '#2563eb'], light: true },
  atelier:  { label: 'Atelier',        sub: 'Premium · hell',   c: ['#F5F0E6', '#FFFDF8', '#A9824B'], light: true, premium: true },
  'atelier-night': { label: 'Atelier Nacht', sub: 'Premium · dunkel', c: ['#121418', '#1A1D22', '#C9A56A'], premium: true },
  aurora:   { label: 'Aurora',         sub: 'Glas & Abendlicht', c: ['#1E1A4A', '#3B2B7A', '#7CE7D9'], premium: true, font: 'family=Plus+Jakarta+Sans:wght@400;500;600;700;800' },
  mono:     { label: 'Monochrom',      sub: 'Schwarz & Signalorange', c: ['#F3F2EE', '#FFFFFF', '#FF4F12'], light: true, premium: true, font: 'family=Space+Grotesk:wght@400;500;600;700' },
  washi:    { label: 'Washi 和紙',      sub: 'Japanisch · Tusche & Rot', c: ['#F4EFE4', '#1C1A17', '#C2362B'], light: true, premium: true, font: 'family=Shippori+Mincho:wght@400;600;800&family=Zen+Kaku+Gothic+New:wght@400;500;700' },
  neon:     { label: 'Neon Tokio',     sub: 'Cyberpunk · Neon', c: ['#07060D', '#2A0A3E', '#00F0FF'], premium: true, font: 'family=Orbitron:wght@500;700;900&family=Chakra+Petch:wght@400;500;600;700' },
  orient:   { label: 'Orient Express', sub: 'Art déco · Gold',  c: ['#0E1A17', '#13241F', '#D4AF5A'], premium: true, font: 'family=Poiret+One&family=Josefin+Sans:wght@400;500;600;700' },
  riviera:  { label: 'Riviera',        sub: 'Mittelmeer · Azur', c: ['#FBF7EF', '#0F2A4A', '#1F6FD1'], light: true, premium: true, font: 'family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@400;500;600;700' }
};
function applyTheme(k){
  if (!THEMES[k]) k = 'midnight';
  const r = document.documentElement;
  if (k === 'midnight') delete r.dataset.theme; else r.dataset.theme = k;
  if (THEMES[k].light) r.dataset.light = ''; else delete r.dataset.light;
  if (THEMES[k].premium) r.dataset.premium = ''; else delete r.dataset.premium;
  // Schriften der Premium-Designs nur laden, wenn das Design gewählt ist
  if (THEMES[k].font && !document.getElementById('font-' + k)) {
    const l = document.createElement('link'); l.id = 'font-' + k; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?' + THEMES[k].font + '&display=swap'; document.head.appendChild(l);
  }
  localStorage.setItem('reiseplaner.theme', k);
  $('meta[name="theme-color"]')?.setAttribute('content', THEMES[k].c[0]);
  renderThemes();
}
function renderThemes(){
  const cur = THEMES[localStorage.getItem('reiseplaner.theme')] ? localStorage.getItem('reiseplaner.theme') : 'midnight';
  $('#themeList').innerHTML = Object.entries(THEMES).map(([k, t]) => `<button type="button" class="theme${k === cur ? ' on' : ''}" data-k="${k}" aria-pressed="${k === cur}">
    <span class="prev" style="background:${t.c[0]}"><i style="left:8px;top:8px;width:26px;bottom:8px;background:${t.c[1]}"></i><i style="left:40px;top:12px;right:10px;height:7px;background:${t.c[2]}"></i><i style="left:40px;top:25px;right:26px;height:5px;background:${t.c[1]}"></i><i style="left:40px;top:35px;right:34px;height:5px;background:${t.c[1]}"></i></span>
    <span>${t.label}<small>${k === cur ? 'aktiv' : t.sub}</small></span></button>`).join('');
  $('#themeList').querySelectorAll('.theme').forEach(b => b.onclick = () => { applyTheme(b.dataset.k); toast(`Design „${THEMES[b.dataset.k].label}“ aktiv.`); });
}
applyTheme(localStorage.getItem('reiseplaner.theme') || 'midnight');

// Reise-Auswahl (Einstellungen und Drucken)
function fillTripSelect(sel){
  const list = trips.slice().sort((a, b) => (a.start || '9999').localeCompare(b.start || '9999'));
  sel.innerHTML = list.map(t => `<option value="${t.id}">${esc(tripTitle(t))} · ${esc(rangeShort(t))}</option>`).join('');
  sel.value = state && trips.includes(state) ? state.id : (list.find(t => t.end && t.end >= today()) || list[0])?.id || '';
  return list.length;
}
// Hilfsfunktionen der App arbeiten mit „state“: für eine andere Reise kurz umschalten
async function withTrip(t, fn){
  const prev = state; state = t;
  t.stops ||= []; t.stays ||= []; t.packing ||= []; t.journal ||= {}; t.flights ||= []; t.ideas ||= [];
  try { return await fn(); } finally { state = prev; }
}
const pickedTrip = id => trips.find(t => t.id === $(id).value);

// ---------- Einstellungen ----------
function openSettings(){
  renderThemes();
  const n = fillTripSelect($('#setTrip'));
  ['#exJson', '#exCsv', '#exIcs', '#exGpx', '#setPrint'].forEach(s => $(s).disabled = !n);
  $('#setDlg').hidden = false;
}
$('#tripSettings').onclick = openSettings;
$('#setClose').onclick = () => { $('#setDlg').hidden = true; };
$('#setDlg').onclick = e => { if (e.target.id === 'setDlg') $('#setDlg').hidden = true; };
$('#setPrint').onclick = () => { const id = $('#setTrip').value; $('#setDlg').hidden = true; openPrint(id); };
$('#exJson').onclick = async () => {
  const t = pickedTrip('#setTrip'); if (!t) return;
  let r; try { r = await exportTrips([t], `${fileName(tripTitle(t))}.json`); } catch { toast('Die Datei konnte nicht gespeichert werden.', true); return; }
  if (r) toast(`„${tripTitle(t)}“ ${savedText(r)}`);
};
async function saveText(text, name, mime, desc, ext){
  const blob = new Blob([text], { type: mime });
  if (window.showSaveFilePicker) {
    try {
      const h = await showSaveFilePicker({ suggestedName: name, id: 'reiseplaner-export', types: [{ description: desc, accept: { [mime]: [ext] } }] });
      const w = await h.createWritable(); await w.write(blob); await w.close();
      return `als „${h.name}“ gespeichert.`;
    } catch (e) { if (e.name === 'AbortError') return null; }
  }
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'gespeichert – die Datei liegt in deinen Downloads.';
}
$('#exCsv').onclick = async () => {
  const t = pickedTrip('#setTrip'); if (!t) return;
  const rows = await withTrip(t, () => budgetItems(t).map(i => [i.date || i.stay?.from || i.flight?.date || '', BUD_CATS[i.cat]?.label || '', i.text, i.amt != null && i.cur && i.cur !== 'EUR' ? `${String(i.amt).replace('.', ',')} ${i.cur}` : '', String(Math.round((i.eur || 0) * 100) / 100).replace('.', ',')]));
  if (!rows.length) { toast('Diese Reise hat noch keine Ausgaben.', true); return; }
  const b = t.budget || {}, sum = rows.reduce((s, r) => s + parseFloat(r[4].replace(',', '.')), 0);
  const q = v => /[;"\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v;
  const lines = [['Datum', 'Kategorie', 'Beschreibung', 'Betrag (Fremdwährung)', 'Betrag (EUR)'], ...rows, [], ['', '', 'Summe', '', String(Math.round(sum * 100) / 100).replace('.', ',')]];
  if (b.total) lines.push(['', '', 'Budget', '', String(b.total).replace('.', ',')], ['', '', 'Übrig', '', String(Math.round((b.total - sum) * 100) / 100).replace('.', ',')]);
  const res = await saveText('\ufeff' + lines.map(r => r.map(q).join(';')).join('\r\n'), `${fileName(tripTitle(t))}-Budget.csv`, 'text/csv', 'Tabelle (CSV)', '.csv');
  if (res) toast(`Budget ${res}`);
};
$('#exGpx').onclick = async () => {
  const t = pickedTrip('#setTrip'); if (!t) return;
  if (!t.stops?.length && !(t.stays || []).some(y => y.lat != null)) { toast('Diese Reise hat noch keine Orte.', true); return; }
  const gpx = await withTrip(t, () => buildGpx());
  const res = await saveText(gpx, fileName(tripTitle(t)) + '.gpx', 'application/gpx+xml', 'GPX-Datei', '.gpx');
  if (res) toast(`Route ${res}`);
};
$('#exIcs').onclick = () => {
  const t = pickedTrip('#setTrip'); if (!t) return;
  $('#setDlg').hidden = true;
  if (state !== t || !$('#home').hidden) openTrip(t.id);
  openCalDlg();
};

// ---------- Drucken ----------
const PRINT_PARTS = {
  plan:    { label: 'Reiseplan',     icon: 'map-2' },
  days:    { label: 'Tagesplan',     icon: 'calendar-event' },
  stays:   { label: 'Unterkünfte',   icon: 'bed' },
  pack:    { label: 'Packliste',     icon: 'luggage' },
  budget:  { label: 'Budget',        icon: 'cash-banknote' },
  flight:  { label: 'Flug',          icon: 'plane' },
  ideas:   { label: 'Merkliste',     icon: 'list-check' },
  notes:   { label: 'Notizen',       icon: 'notes' },
  journal: { label: 'Reisetagebuch', icon: 'book' },
  collect: { label: 'Sammlung',      icon: 'rubber-stamp' }
};
function prCounts(t){
  return { plan: t.stops?.length, days: t.start && t.end ? nightsBetween(t.start, t.end) + 1 : 0, stays: t.stays?.length, pack: t.packing?.length,
    budget: (t.budget?.items?.length || 0) + (t.stays || []).filter(y => y.price != null).length + (t.flights || []).filter(f => f.price != null).length,
    flight: t.flights?.length, ideas: t.ideas?.length, notes: t.notes?.length, collect: t.collect?.length, journal: Object.values(t.journal || {}).filter(jHasContent).length };
}
function renderPrintParts(){
  const t = pickedTrip('#prTrip'); if (!t) return;
  const saved = JSON.parse(localStorage.getItem('reiseplaner.printParts') || 'null') || ['plan', 'days', 'stays', 'flight', 'pack'];
  const c = prCounts(t);
  $('#prParts').innerHTML = Object.entries(PRINT_PARTS).map(([k, p]) => `<label class="pr-item"><input type="checkbox" value="${k}" ${saved.includes(k) ? 'checked' : ''}>${ti(p.icon)}${p.label}<small>${c[k] ? c[k] : 'leer'}</small></label>`).join('');
  $('#prErr').textContent = '';
}
function openPrint(id){
  if (!fillTripSelect($('#prTrip'))) { toast('Es gibt noch keine Reise zum Drucken.'); return; }
  if (id) $('#prTrip').value = id;
  renderPrintParts();
  $('#prDlg').hidden = false;
}
$('#tripPrint').onclick = () => openPrint(state?.id);
$('#prTrip').onchange = renderPrintParts;
$('#prAll').onclick = () => $('#prParts').querySelectorAll('input').forEach(i => i.checked = true);
$('#prNone').onclick = () => $('#prParts').querySelectorAll('input').forEach(i => i.checked = false);
$('#prClose').onclick = () => { $('#prDlg').hidden = true; };
$('#prDlg').onclick = e => { if (e.target.id === 'prDlg') $('#prDlg').hidden = true; };
$('#prGo').onclick = async () => {
  const t = pickedTrip('#prTrip');
  const parts = [...$('#prParts').querySelectorAll('input:checked')].map(i => i.value);
  const book = document.querySelector('input[name="prLayout"]:checked')?.value === 'book';
  if (!parts.length && !book) { $('#prErr').textContent = 'Bitte mindestens einen Haken setzen.'; return; }
  localStorage.setItem('reiseplaner.printParts', JSON.stringify(parts));
  const win = window.open('', '_blank');
  if (!win) { $('#prErr').textContent = 'Der Browser hat das Druckfenster blockiert – bitte Pop-ups für diese Seite erlauben.'; return; }
  win.document.write('<p style="font:16px sans-serif;padding:30px">Druckansicht wird vorbereitet …</p>');
  $('#prDlg').hidden = true;
  try { const html = await withTrip(t, () => book ? buildPhotobook(t) : buildPrint(t, parts, $('#prPhotos').checked)); win.document.open(); win.document.write(trPage(html)); win.document.close(); }
  catch (e) { console.error(e); win.document.body.innerHTML = '<p style="font:16px sans-serif;padding:30px">Die Druckansicht konnte nicht erstellt werden.</p>'; }
};

// Kleine Routenskizze als SVG (ohne Kartenkacheln – druckt überall sauber)
function routeSketch(route, n){
  if (route.length < 1) return '';
  const W = 640, H = 300, pad = 28;
  const xs = route.map(s => s.lon), ys = route.map(s => Math.log(Math.tan(Math.PI / 4 + s.lat * Math.PI / 360)));
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const sx = (maxX - minX) * Math.PI / 180 || 1e-3, sy = maxY - minY || 1e-3, k = Math.min((W - 2 * pad) / sx, (H - 2 * pad) / sy);
  const P = route.map((s, i) => [pad + ((xs[i] - minX) * Math.PI / 180) * k + ((W - 2 * pad) - sx * k) / 2, H - pad - (ys[i] - minY) * k - ((H - 2 * pad) - sy * k) / 2]);
  const col = s => n ? dayColor(effDay(s, n)) : COLORS[0];
  let svg = `<svg class="sketch" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" rx="12" fill="#f4f1ea"/>`;
  for (let i = 1; i < P.length; i++) {
    const m = legMode(route[i]);
    svg += `<line x1="${P[i - 1][0].toFixed(1)}" y1="${P[i - 1][1].toFixed(1)}" x2="${P[i][0].toFixed(1)}" y2="${P[i][1].toFixed(1)}" stroke="${col(route[i])}" stroke-width="3" ${m === 'plane' ? 'stroke-dasharray="2 6"' : m === 'walk' ? 'stroke-dasharray="1 5" stroke-linecap="round"' : m === 'train' ? 'stroke-dasharray="10 4 2 4"' : ''}/>`;
  }
  P.forEach((p, i) => { svg += `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="10" fill="${col(route[i])}" stroke="#222" stroke-width="1.2"/><text x="${p[0].toFixed(1)}" y="${(p[1] + 4).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="700" font-family="Arial" fill="#111">${i + 1}</text>`; });
  return svg + '</svg>';
}
const kmBetween = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon); return 2 * R * Math.asin(Math.sqrt(Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2)); };

async function buildPrint(t, parts, withPhotos){
  const trTxt = x => x.local && x.local.toLowerCase() !== x.name.toLowerCase() ? `🌐 Original: ${esc(x.local)}` : x.trans ? `🌐 Deutsch: ${esc(x.trans)}` : x.localMt ? `🌐 ${esc(langName(t.country))}: ${esc(x.localMt)}` : '';
  const pIc = k => k ? `<span class="pi" title="${esc(k.label)}">${ti(k.icon)}</span>` : '';
  const ds = days(), n = ds.length, route = routed(), on = k => parts.includes(k);
  const cover = await tripImage(t.id);
  const h2 = (k, extra = '') => `<h2><span class="ic">${PRINT_PARTS[k].label}</span>${extra}</h2>`;
  const box = (k, inner, extra) => `<section class="part part-${k}">${h2(k, extra ? `<small>${extra}</small>` : '')}${inner}</section>`;
  const empty = txt => `<p class="none">${txt}</p>`;
  let body = `<header class="head">${cover && withPhotos ? `<img class="cover" src="${cover}" alt="">` : ''}<div class="k">Reiseplaner</div><h1>${esc(tripTitle(t))}</h1>
    <p class="sub">${esc(dn.of(t.country))} · ${esc(rangeShort(t))}${n ? ` · ${n} Tage` : ''} · ${route.length} Stopps</p></header>`;

  if (on('plan')) {
    const rows = route.map((s, i) => {
      const d = n ? effDay(s, n) : null, m = i ? MODES[legMode(s)] : null;
      return `<tr><td class="no" style="--c:${n ? dayColor(d) : COLORS[0]}"><b>${i + 1}</b></td><td>${stopIcons(s).map(k => pIc(STOP_ICONS[k])).join('')}<b>${esc(s.name)}</b>${s.local && s.local.toLowerCase() !== s.name.toLowerCase() ? `<div class="note">🌐 Original: ${esc(s.local)}</div>` : s.trans ? `<div class="note">🌐 Deutsch: ${esc(s.trans)}</div>` : s.localMt ? `<div class="note">🌐 ${esc(langName(t.country))}: ${esc(s.localMt)}</div>` : ''}${s.note ? `<div class="note">${esc(s.note)}</div>` : ''}${s.hours?.days && d ? `<div class="note">🕑 ${WD[visitWeekday(s)]} ${dayHoursText(s.hours.days[visitWeekday(s)])}</div>` : ''}</td>
        <td>${d ? `Tag ${d}<br><small>${esc(ds[d - 1]?.date || '')}</small>` : '<small>ohne Tag</small>'}</td><td>${m ? `${m.label}<br><small>ca. ${Math.round(kmBetween(route[i - 1], s))} km Luftlinie</small>` : '<small>Start</small>'}</td></tr>`;
    }).join('');
    const ideasOnly = t.stops.filter(s => !route.includes(s));
    body += box('plan', route.length ? `${routeSketch(route, n)}<table><thead><tr><th></th><th>Ort</th><th>Tag</th><th>Anreise</th></tr></thead><tbody>${rows}</tbody></table>
      ${ideasOnly.length ? `<p class="small">Noch ohne Tag: ${ideasOnly.map(s => esc(s.name)).join(', ')}</p>` : ''}` : empty('Noch keine Stopps eingetragen.'));
  }
  if (on('days')) {
    let inner = '';
    if (!n) inner = empty('Für einen Tagesplan bitte den Reisezeitraum eintragen.');
    for (const d of ds) {
      const date = addDaysIso(t.start, d.i - 1), stops = route.filter(s => effDay(s, n) === d.i);
      const p = dayPlace(d.i, n), wxe = p && wxCache[wxKey(p, date)], w = wxe && wxText(wxe);
      const stay = d.i < n ? staysOn(date)[0] : null;
      const fl = (t.flights || []).filter(f => f.date === date);
      inner += `<div class="day"><div class="dh"><span class="dot" style="background:${dayColor(d.i)}"></span><b>Tag ${d.i}</b> · ${new Date(date + 'T12:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' })}${w ? `<span class="wx">${w.icon} ${esc(w.main)}</span>` : ''}</div>
        <ul>${fl.map(f => `<li>✈ ${esc(flightTitle(f))}${f.dep ? ` · ab ${f.dep}` : ''}${f.arr ? ` · an ${f.arr}` : ''}${f.no ? ` · ${esc(f.no)}` : ''}</li>`).join('')}
        ${stops.length ? stops.map(s => { const i = route.indexOf(s), m = i ? MODES[legMode(s)] : null; return `<li><span class="box"></span>${m ? `<small>${m.label} →</small> ` : ''}${stopIcons(s).map(k => pIc(STOP_ICONS[k])).join('')}<b>${esc(s.name)}</b>${s.hours?.days ? ` <small class="oh">${dayHoursText(s.hours.days[visitWeekday(s)])}</small>` : ''}${s.note ? ` – <i>${esc(s.note)}</i>` : ''}</li>`; }).join('') : '<li class="none">frei</li>'}</ul>
        ${d.i < n ? `<div class="night">🌙 ${stay ? `${pIc(STAY_KINDS[stay.kind])}${esc(stay.name)}${stay.addr ? `, ${esc(stay.addr)}` : ''}${stay.booked ? ' (gebucht)' : ' (noch nicht gebucht)'}` : '<b class="miss">noch keine Unterkunft</b>'}</div>` : ''}</div>`;
    }
    body += box('days', inner);
  }
  if (on('stays')) {
    const list = (t.stays || []).slice().sort((a, b) => a.from.localeCompare(b.from));
    const nl = nightList(), miss = nl.filter(x => !x.stays.length);
    body += box('stays', list.length ? `<table><thead><tr><th>Unterkunft</th><th>Zeitraum</th><th>Nächte</th><th>Status</th><th class="r">Preis</th></tr></thead><tbody>${list.map(y => `<tr><td>${pIc(STAY_KINDS[y.kind])}<b>${esc(y.name)}</b>${STAY_KINDS[y.kind] ? ` <small class="kind">${esc(STAY_KINDS[y.kind].label)}</small>` : ''}${trTxt(y) ? `<div class="note">${trTxt(y)}</div>` : ''}${y.addr ? `<div class="note">${esc(y.addr)}</div>` : ''}${y.note ? `<div class="note">${esc(y.note)}</div>` : ''}${y.link ? `<div class="note link">${esc(y.link)}</div>` : ''}</td>
      <td>${wd(y.from)} ${dm(y.from)} –<br>${wd(y.to)} ${dm(y.to)}</td><td>${nightsBetween(y.from, y.to)}</td><td>${y.booked ? '✔ gebucht' : 'offen'}</td><td class="r">${y.price != null ? fmtEur(y.price) : ''}</td></tr>`).join('')}</tbody></table>
      ${miss.length ? `<p class="warn">Ohne Unterkunft: ${miss.map(x => `${wd(x.date)} ${dm(x.date)}`).join(', ')}</p>` : ''}` : empty('Noch keine Unterkunft eingetragen.'), nl.length ? `${nl.length - miss.length} von ${nl.length} Nächten` : '');
  }
  if (on('flight')) {
    const fl = (t.flights || []).slice().sort(flSort);
    body += box('flight', fl.length ? fl.map(f => `<div class="fl"><div class="fk">${pIc(FLIGHT_TYPES[f.type])}${FL_KIND[f.kind] || 'Flug'}${FLIGHT_TYPES[f.type] ? ` · ${FLIGHT_TYPES[f.type].label}` : ''}${f.date ? ` · ${wd(f.date)} ${dm(f.date)}` : ''}</div>
      <div class="fr">${esc(f.from || '?')} <small>${f.dep || ''}</small> → ${esc(f.to || '?')} <small>${f.arr || ''}</small></div>
      ${[['Ab', f.fromAp], ['An', f.toAp]].filter(([, x]) => x?.de || x?.local).map(([k, x]) => `<div class="note">✈ ${k}: ${esc(apText(x))}</div>`).join('')}
      <div class="note">${[f.no && `Flug ${esc(f.no)}`, f.air && esc(f.air), f.code && `Buchungscode <b>${esc(f.code)}</b>`, f.price != null && fmtEur(f.price)].filter(Boolean).join(' · ')}${f.note ? `<br>${esc(f.note)}` : ''}</div></div>`).join('') : empty('Noch kein Flug eingetragen.'));
  }
  if (on('pack')) {
    const pk = t.packing || [];
    const cats = Object.entries(PACK_CATS).map(([k, c]) => [c.label, pk.filter(p => (PACK_CATS[p.cat] ? p.cat : 'misc') === k)]).filter(([, l]) => l.length);
    const rest = pk.filter(p => !PACK_CATS[p.cat] && !PACK_CATS.misc);
    if (rest.length) cats.push(['Sonstiges', rest]);
    body += box('pack', pk.length ? `<div class="cols">${cats.map(([lab, l]) => `<div class="pc"><h3>${esc(lab)}</h3><ul class="chk">${l.map(p => `<li><span class="box${p.done ? ' x' : ''}"></span>${esc(p.text)}${p.qty > 1 ? ` <small>×${p.qty}</small>` : ''}</li>`).join('')}</ul></div>`).join('')}</div>` : empty('Die Packliste ist leer.'), pk.length ? `${pk.filter(p => p.done).length} von ${pk.length} gepackt` : '');
  }
  if (on('budget')) {
    const items = budgetItems(t), spent = items.reduce((s, i) => s + (i.eur || 0), 0), tot = t.budget?.total;
    const byCat = Object.entries(BUD_CATS).map(([k, c]) => [c.label, items.filter(i => i.cat === k).reduce((s, i) => s + (i.eur || 0), 0)]).filter(([, v]) => v);
    body += box('budget', items.length ? `<div class="kpi"><div><b>${fmtEur(spent)}</b>ausgegeben</div>${tot ? `<div><b>${fmtEur(tot)}</b>Budget</div><div><b class="${tot - spent < 0 ? 'neg' : ''}">${fmtEur(tot - spent)}</b>übrig</div>` : ''}${peopleCount() > 1 ? `<div><b>${fmtEur(spent / peopleCount())}</b>pro Person</div>` : ''}</div>
      <table class="cats"><tbody>${byCat.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="r">${fmtEur(v)}</td></tr>`).join('')}</tbody></table>
      <table><thead><tr><th>Posten</th><th>Kategorie</th><th class="r">Betrag</th></tr></thead><tbody>${items.map(i => `<tr><td>${esc(i.text)}${i.note ? `<div class="note">${esc(i.note)}</div>` : ''}</td><td>${esc(BUD_CATS[i.cat]?.label || '')}</td><td class="r">${fmtEur(i.eur || 0)}${i.cur && i.cur !== 'EUR' && i.amt != null ? `<div class="note">${fmtCur(i.amt, i.cur)}</div>` : ''}</td></tr>`).join('')}</tbody></table>` : empty('Noch keine Ausgaben.'));
  }
  if (on('ideas')) {
    const l = t.ideas || [];
    body += box('ideas', l.length ? `<ul class="chk">${l.map(i => `<li><span class="box${i.done ? ' x' : ''}"></span>${pIc(STOP_ICONS[i.icon])}<b>${esc(i.name)}</b>${i.lat != null && trTxt(i) ? ` <small>${trTxt(i)}</small>` : ''}${i.note ? ` <small>· ${esc(i.note)}</small>` : ''}</li>`).join('')}</ul>` : empty('Die Merkliste ist leer.'));
  }
  if (on('notes')) {
    let inner = '';
    for (const nt of (t.notes || []).slice().sort((x, y) => y.updated - x.updated)) {
      const d = document.createElement('div'); d.innerHTML = cleanNoteHtml(nt.html);
      for (const im of [...d.querySelectorAll('img[data-ph]')]) { const u = withPhotos ? await photoUrl(im.getAttribute('data-ph')) : null; if (u) im.src = u; else im.remove(); }
      inner += `<div class="nt"><h3>${esc(nt.title || 'Ohne Thema')}</h3><div class="ntb">${d.innerHTML}</div></div>`;
    }
    body += box('notes', inner || empty('Noch keine Notizen.'));
  }
  if (on('collect')) {
    const l = (t.collect || []).slice().sort((x, y) => (y.done - x.done) || (x.date || '9999').localeCompare(y.date || '9999'));
    let inner = '';
    for (const c of l) {
      const u = withPhotos && c.photo ? await photoUrl(c.photo) : null;
      inner += `<div class="cc${c.done ? '' : ' open'}">${u ? `<img src="${u}" alt="">` : `<div class="ci">${pIc(COLLECT_KINDS[c.kind])}</div>`}${c.done ? '<span class="seal">✓</span>' : ''}<b>${esc(c.name)}</b><small>${esc([COLLECT_KINDS[c.kind]?.label, c.no].filter(Boolean).join(' · '))}</small><small>${c.done ? (c.date ? dm(c.date) : 'gesammelt') : 'noch offen'}${c.place ? ' · ' + esc(c.place) : ''}</small></div>`;
    }
    body += box('collect', l.length ? `<div class="cgrid">${inner}</div>` : empty('Noch nichts in der Sammlung.'), l.length ? `${l.filter(c => c.done).length} von ${l.length} gesammelt` : '');
  }
  if (on('journal')) {
    let inner = '';
    for (const d of ds) {
      const date = addDaysIso(t.start, d.i - 1), e = journal()[date];
      if (!jHasContent(e)) continue;
      const imgs = [];
      if (withPhotos) for (const ph of e.photos || []) { const u = await photoUrl(ph.id); if (u) imgs.push(`<figure><img src="${u}" alt="">${ph.caption ? `<figcaption>${esc(ph.caption)}</figcaption>` : ''}</figure>`); }
      const vids = (e.videos || []).map(v => `<div class="vdp">${v.thumb && withPhotos ? `<img src="${esc(v.thumb)}" alt="">` : ''}<span>▶ ${esc(v.name || 'Video')}${v.dur ? ' · ' + fmtDur(v.dur) : ''}${v.link ? `<br><small>${esc(v.link)}</small>` : ''}</span></div>`).join('');
      inner += `<div class="jd"><h3>Tag ${d.i} <small>${esc(d.date)}</small> ${e.mood || ''}</h3>${vids ? `<div class="vds">${vids}</div>` : ''}${e.text?.trim() ? e.text.trim().split(/\n{2,}/).map(par => `<p>${esc(par).replace(/\n/g, '<br>')}</p>`).join('') : ''}${imgs.length ? `<div class="photos">${imgs.join('')}</div>` : ''}</div>`;
    }
    body += box('journal', inner || empty('Noch keine Tagebucheinträge.'));
  }
  return `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(tripTitle(t))} – Druckansicht</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.19.0/dist/tabler-icons.min.css">
<style>
@page{size:A4;margin:14mm}
body{font-family:'Segoe UI',Arial,sans-serif;max-width:860px;margin:0 auto;padding:20px 22px 60px;color:#222;line-height:1.45;background:#fff;font-size:13.5px}
.bar{position:sticky;top:0;background:#fff;padding:8px 0;display:flex;gap:8px;justify-content:flex-end;border-bottom:1px solid #eee;z-index:2}
.bar button{font:inherit;padding:8px 16px;border-radius:999px;border:1px solid #c9a55c;background:#fff;cursor:pointer}.bar button.p{background:#c9a55c;color:#fff}
.head .k{font-size:10px;letter-spacing:.3em;text-transform:uppercase;color:#a8823c;margin-top:10px}
h1{font-family:Georgia,serif;font-weight:500;font-size:34px;margin:4px 0 2px}.sub{color:#6d6250;margin:0 0 6px}
.cover{width:100%;max-height:250px;object-fit:cover;border-radius:10px;display:block;margin-top:8px}
section.part{margin-top:22px;break-inside:auto}section.part+section.part{break-before:auto}
h2{font-family:Georgia,serif;font-weight:500;font-size:22px;border-bottom:2px solid #c9a55c;padding-bottom:4px;margin:0 0 10px;display:flex;align-items:baseline;justify-content:space-between}
h2 small{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#7a6d55}
h3{font-size:14px;margin:0 0 6px}
table{width:100%;border-collapse:collapse;margin:6px 0}th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#7a6d55;border-bottom:1px solid #ddd;padding:5px 6px}
td{border-bottom:1px solid #eee;padding:6px;vertical-align:top}tr{break-inside:avoid}.r{text-align:right;white-space:nowrap}
td.no b{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--c);color:#111;font-size:11px;border:1px solid #333}
.note{color:#6d6250;font-size:12px}.link{word-break:break-all}.small{font-size:12px;color:#6d6250}.none{color:#9a8f7a;font-style:italic}
.warn,.miss{color:#b3261e}.sketch{width:100%;height:auto;margin-bottom:8px}
.day{border:1px solid #e6e0d4;border-radius:10px;padding:8px 12px;margin-bottom:8px;break-inside:avoid}
.dh{font-size:14px;display:flex;align-items:center;gap:8px}.dot{width:10px;height:10px;border-radius:50%;border:1px solid #333}.wx{margin-left:auto;color:#6d6250;font-size:12px}
.day ul{margin:6px 0 4px;padding-left:4px;list-style:none}.day li{margin:3px 0;display:flex;gap:7px;align-items:baseline;flex-wrap:wrap}
.night{font-size:12px;color:#4d4434;border-top:1px dashed #e0d8c8;padding-top:5px}
.box{display:inline-block;width:12px;height:12px;border:1.5px solid #555;border-radius:3px;flex:none;position:relative;top:1px}.box.x::after{content:'✓';position:absolute;left:1px;top:-4px;font-size:12px;font-weight:700}
ul.chk{list-style:none;padding:0;margin:0}ul.chk li{display:flex;gap:8px;align-items:baseline;padding:3px 0;border-bottom:1px dotted #e4dccc}
.cols{columns:2 230px;column-gap:24px}.pc{break-inside:avoid;margin-bottom:12px}
.fl{border:1px solid #e6e0d4;border-radius:10px;padding:8px 12px;margin-bottom:8px;break-inside:avoid}.fk{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#a8823c;font-weight:600}.fr{font-family:Georgia,serif;font-size:19px}.fr small{font-family:'Segoe UI',Arial,sans-serif;font-size:12px;color:#6d6250}
.kpi{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px}.kpi div{border:1px solid #e6e0d4;border-radius:10px;padding:8px 12px;font-size:11px;color:#7a6d55;text-transform:uppercase;letter-spacing:.06em}.kpi b{display:block;font-size:18px;color:#222;text-transform:none;letter-spacing:0}.kpi b.neg{color:#b3261e}
table.cats{width:auto;min-width:50%}
.jd{break-inside:avoid-page;margin-bottom:14px}.jd p{margin:4px 0}.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin-top:6px}
figure{margin:0;break-inside:avoid}figure img{width:100%;border-radius:6px;display:block}figcaption{font-size:11px;color:#6d6250}
.pi{display:inline-grid;place-items:center;width:20px;height:20px;border-radius:6px;background:#f3ead6;color:#8a6420;margin-right:6px;vertical-align:-4px;flex:none}.pi .ti{font-size:14px;line-height:1}
small.oh{color:#2f7d4a;font-size:11px}small.kind{color:#7a6d55;font-size:11px}
.cgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.cc{position:relative;border:1px solid #e6e0d4;border-radius:10px;padding:6px;text-align:center;break-inside:avoid}.cc img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:7px;display:block}.cc .ci{aspect-ratio:1;display:grid;place-items:center;background:#f6f1e6;border-radius:7px}.cc .ci .pi{width:44px;height:44px}.cc .ci .pi .ti{font-size:28px}.cc.open{border-style:dashed;opacity:.8}.cc b{display:block;font-size:12px;margin-top:5px}.cc small{display:block;font-size:10.5px;color:#7a6d55}.cc .seal{position:absolute;top:10px;right:10px;transform:rotate(-14deg);color:#c62f3e;border:2px solid #c62f3e;border-radius:5px;padding:1px 5px;font-weight:700;background:#fff}
.nt{margin-bottom:14px;break-inside:avoid-page}.nt h3{font-family:Georgia,serif;font-weight:500;font-size:17px;margin:0 0 4px}.ntb{font-size:13.5px}.ntb img{max-width:60%;border-radius:6px;display:block;margin:4px 0}.ntb ol,.ntb ul{margin:3px 0;padding-left:22px}.ntb h3{font-size:15px}
.vds{display:flex;gap:8px;flex-wrap:wrap;margin:4px 0}.vdp{display:flex;gap:6px;align-items:center;border:1px solid #e6e0d4;border-radius:8px;padding:4px 8px 4px 4px;font-size:12px}.vdp img{width:64px;height:40px;object-fit:cover;border-radius:5px}.vdp small{color:#7a6d55;word-break:break-all}
.foot{margin-top:30px;font-size:10px;color:#9a8f7a;text-align:center}
@media print{.bar{display:none}body{padding:0}}
</style></head><body><div class="bar"><button onclick="close()">Schließen</button><button class="p" onclick="print()">Drucken / als PDF speichern</button></div>${body}
<div class="foot">Erstellt mit dem Reiseplaner · ${new Date().toLocaleDateString(LOC)}</div></body></html>`;
}

// Zahler und Beteiligte einer Ausgabe/Unterkunft (nur IDs von Mitreisenden)
const whoClean = x => ({
  ...(str(x?.paidBy, 40) ? { paidBy: str(x.paidBy, 40) } : {}),
  ...(Array.isArray(x?.among) && x.among.length ? { among: x.among.slice(0, 20).map(id => str(id, 40)).filter(Boolean) } : {})
});
// Eingelesene Daten streng prüfen – die Datei kann auch von jemand anderem stammen
const str = (v, max = 500) => typeof v === 'string' ? v.slice(0, max) : '';
const isDate = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const transClean = x => ({
  ...(str(x?.local, 150).trim() ? { local: str(x.local, 150).trim() } : {}),
  ...(typeof x?.trans === 'string' ? { trans: str(x.trans, 150) } : {}),
  ...(str(x?.localMt, 150).trim() ? { localMt: str(x.localMt, 150).trim() } : {})
});
// Gemeinsame Prüfungen für Stopps und Orte der Merkliste
function iconsClean(s){
  const l = [...new Set((Array.isArray(s.icons) ? s.icons : []).concat(s.icon ? [s.icon] : []))].filter(k => STOP_ICONS[k]).slice(0, 8);
  const first = STOP_ICONS[s.icon] ? s.icon : l[0];
  return l.length ? { icon: first, ...(l.length > 1 ? { icons: [first, ...l.filter(k => k !== first)] } : {}) } : {};
}
function hoursClean(s){
  const d = s.hours?.days, tm = v => /^([01]\d|2[0-4]):[0-5]\d$/.test(v);
  if (!Array.isArray(d) || d.length !== 7) return {};
  const days = d.map(r => (Array.isArray(r) ? r : []).slice(0, 2).filter(x => Array.isArray(x) && tm(x[0]) && tm(x[1])).map(x => [x[0], x[1]]));
  return { hours: { days, raw: str(s.hours.raw, 300), src: s.hours.src === 'osm' ? 'osm' : '' } };
}
const photosClean = s => { const l = [...new Set((Array.isArray(s.photos) ? s.photos : []).filter(id => /^[\w-]{1,40}$/.test(id || '')))].slice(0, 12); return l.length ? { photos: l } : {}; };
const videosClean = s => (Array.isArray(s.videos) ? s.videos : []).filter(v => isTikTok(str(v?.url))).map(v => ({
  url: str(v.url), id: /^\d+$/.test(v.id) ? v.id : null, title: str(v.title), author: str(v.author, 100),
  thumb: /^https:\/\//.test(v.thumb) ? str(v.thumb, 2000) : ''
}));
function cleanTrip(t){
  if (!t || typeof t !== 'object' || !str(t.id, 40)) return null;
  const stops = (Array.isArray(t.stops) ? t.stops : []).map(s => {
    const lat = Number(s?.lat), lon = Number(s?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      id: str(s.id, 40) || uid(), name: str(s.name, 200) || 'Ort', lat, lon, note: str(s.note, 1000),
      day: Number.isInteger(s.day) && s.day > 0 ? s.day : '',
      ...(MODES[s.mode] ? { mode: s.mode } : {}),
      ...(str(s.wiki, 150).trim() ? { wiki: str(s.wiki, 150).trim() } : {}),
      ...iconsClean(s),
      ...(/^\d{2}:\d{2}$/.test(s.time || '') ? { time: s.time } : {}),
      ...(Number.isInteger(s.stay) && s.stay > 0 && s.stay <= 1440 ? { stay: s.stay } : {}),
      ...(s.visited ? { visited: true } : {}),
      ...(str(s.local, 150).trim() ? { local: str(s.local, 150).trim() } : {}),
      ...(typeof s.trans === 'string' ? { trans: str(s.trans, 150) } : {}),
      ...(str(s.localMt, 150).trim() ? { localMt: str(s.localMt, 150).trim() } : {}),
      ...hoursClean(s), ...photosClean(s),
      videos: videosClean(s)
    };
  }).filter(Boolean);
  return {
    id: str(t.id, 40), v: 2, ...(str(t.by, 30).trim() ? { by: str(t.by, 30).trim() } : {}), title: str(t.title, 60), country: CODES.includes(t.country) ? t.country : 'IT',
    start: isDate(t.start), end: isDate(t.end), roads: t.roads !== false, stops,
    activeDay: Number.isInteger(t.activeDay) || t.activeDay === '' ? t.activeDay : 1,
    stays: (Array.isArray(t.stays) ? t.stays : []).map(y => {
      const from = isDate(y?.from), to = isDate(y?.to);
      if (!from || !to || to <= from) return null;
      const lat = Number(y.lat), lon = Number(y.lon), hasLoc = y.lat != null && Number.isFinite(lat) && Number.isFinite(lon);
      const price = y.price == null || y.price === '' ? null : Number(y.price);
      return {
        id: str(y.id, 40) || uid(), name: str(y.name, 100) || 'Unterkunft', from, to, addr: str(y.addr, 200),
        lat: hasLoc ? lat : null, lon: hasLoc ? lon : null,
        link: /^https?:\/\//i.test(y.link) ? str(y.link, 1000) : '',
        price: Number.isFinite(price) ? price : null, booked: !!y.booked, note: str(y.note, 300), ...whoClean(y),
        ...(STAY_KINDS[y.kind] ? { kind: y.kind } : {}), ...transClean(y), ...(isDate(y.cancelUntil) ? { cancelUntil: y.cancelUntil } : {}),
        ...stayInfoClean(y.info)
      };
    }).filter(Boolean),
    mode: MODES[t.mode] ? t.mode : 'car',
    events: (Array.isArray(t.events) ? t.events : []).slice(0, 200).map(e => {
      const from = isDate(e?.from), name = str(e?.name, 120).trim(); if (!from || !name) return null;
      const to = isDate(e.to) && e.to >= from ? e.to : from, lat = Number(e.lat), lon = Number(e.lon), has = e.lat != null && Number.isFinite(lat) && Number.isFinite(lon);
      return { id: str(e.id, 40) || uid(), name, from, to, place: str(e.place, 120), link: /^https?:\/\//i.test(e.link || '') ? str(e.link, 1000) : '', note: str(e.note, 300),
        ...(has ? { lat, lon } : {}), ...(/^[a-z0-9-]{2,40}$/.test(e.icon || '') ? { icon: e.icon } : {}) };
    }).filter(Boolean),
    deadlines: (Array.isArray(t.deadlines) ? t.deadlines : []).slice(0, 100).map(d => ({ id: str(d?.id, 40) || uid(), title: str(d?.title, 80).trim(), date: isDate(d?.date), done: !!d?.done })).filter(d => d.title && d.date),
    ...(t.dlDone && typeof t.dlDone === 'object' ? { dlDone: Object.fromEntries(Object.entries(t.dlDone).slice(0, 200).filter(([k, v]) => str(k, 60) && v === true)) } : {}),
    ...(t.embassy && typeof t.embassy === 'object' ? { embassy: { name: str(t.embassy.name, 80), tel: str(t.embassy.tel, 30) } } : {}),
    ...(t.japan && typeof t.japan === 'object' ? { japan: (() => { const j = t.japan, num = v => Number.isFinite(+v) ? Math.max(0, Math.round(+v)) : null;
      return { fares: Object.fromEntries(Object.entries(j.fares || {}).slice(0, 200).filter(([k, v]) => str(k, 90) && num(v) != null).map(([k, v]) => [str(k, 90), num(v)])),
        extra: (Array.isArray(j.extra) ? j.extra : []).slice(0, 100).map(x => ({ id: str(x?.id, 40) || uid(), name: str(x?.name, 60), yen: num(x?.yen) ?? 0 })).filter(x => x.name),
        pass: ['7', '14', '21'].includes(String(j.pass)) ? String(j.pass) : '7', green: !!j.green,
        ic: { balance: num(j.ic?.balance) ?? 0, log: (Array.isArray(j.ic?.log) ? j.ic.log : []).slice(-200).map(x => ({ id: str(x?.id, 40) || uid(), date: isDate(x?.date) || isoOf(new Date()), amt: Number.isFinite(+x?.amt) ? Math.round(+x.amt) : 0, note: str(x?.note, 40) })) } }; })() } : {}),
    ...(t.dayStart && typeof t.dayStart === 'object' ? { dayStart: Object.fromEntries(Object.entries(t.dayStart).filter(([k, v]) => /^\d{1,3}$/.test(k) && /^\d{2}:\d{2}$/.test(v))) } : {}),
    ...(str(t.musicName, 60).trim() ? { musicName: str(t.musicName, 60).trim() } : {}),
    flights: (Array.isArray(t.flights) ? t.flights : []).slice(0, 50).map(f => {
      const price = f?.price == null || f.price === '' ? null : Number(f.price);
      const tm = v => /^\d{2}:\d{2}$/.test(v) ? v : '';
      return { id: str(f?.id, 40) || uid(), kind: FL_KIND[f?.kind] ? f.kind : 'other', from: str(f?.from, 60), to: str(f?.to, 60), date: isDate(f?.date),
        dep: tm(f?.dep), arr: tm(f?.arr), no: str(f?.no, 20), air: str(f?.air, 40), code: str(f?.code, 20),
        price: Number.isFinite(price) && price > 0 ? Math.round(price * 100) / 100 : null, note: str(f?.note, 200), ...whoClean(f || {}),
        ...apClean('fromAp', f?.fromAp), ...apClean('toAp', f?.toAp), ...(FLIGHT_TYPES[f?.type] ? { type: f.type } : {}) };
    }),
    ideas: (Array.isArray(t.ideas) ? t.ideas : []).slice(0, 300).map(i => {
      const lat = Number(i?.lat), lon = Number(i?.lon), has = i?.lat != null && Number.isFinite(lat) && Number.isFinite(lon);
      const name = str(i?.name, 120).trim(); if (!name) return null;
      const vids = has ? videosClean(i) : [];
      return { id: str(i.id, 40) || uid(), name, note: str(i.note, 1000), ...(has ? { lat, lon } : {}), ...(has ? iconsClean(i) : STOP_ICONS[i.icon] ? { icon: i.icon } : {}), ...transClean(i),
        ...(has ? hoursClean(i) : {}), ...photosClean(i), ...(vids.length ? { videos: vids } : {}), ...(has && str(i.wiki, 150).trim() ? { wiki: str(i.wiki, 150).trim() } : {}), done: !!i.done };
    }).filter(Boolean),
    notes: (Array.isArray(t.notes) ? t.notes : []).slice(0, 300).map(n => n && typeof n === 'object' ? {
      id: str(n.id, 40) || uid(), title: str(n.title, 120), html: cleanNoteHtml(n.html),
      created: Number.isFinite(+n.created) ? +n.created : Date.now(), updated: Number.isFinite(+n.updated) ? +n.updated : Date.now() } : null).filter(Boolean),
    collect: (Array.isArray(t.collect) ? t.collect : []).slice(0, 500).map(c => {
      const name = str(c?.name, 120).trim(); if (!name) return null;
      const lat = Number(c.lat), lon = Number(c.lon), has = c.lat != null && Number.isFinite(lat) && Number.isFinite(lon);
      return { id: str(c.id, 40) || uid(), kind: COLLECT_KINDS[c.kind] || /^u-[\w-]{1,30}$/.test(c.kind || '') ? c.kind : 'other', name, no: str(c.no, 40), note: str(c.note, 300), done: !!c.done, date: isDate(c.date),
        ...(has ? { lat, lon, place: str(c.place, 120) } : {}), ...(/^[\w-]{1,40}$/.test(c.photo || '') ? { photo: c.photo } : {}), ...(str(c.stopId, 40) ? { stopId: str(c.stopId, 40) } : {}) };
    }).filter(Boolean),
    packing: (Array.isArray(t.packing) ? t.packing : []).slice(0, 500).map(p => {
      const text = str(p?.text, 80).trim(); if (!text) return null;
      const qty = Number.isInteger(p.qty) && p.qty > 0 && p.qty < 100 ? p.qty : null;
      const who = p.who === '*' || /^[\w-]{1,40}$/.test(p.who || '') ? p.who : '';
      return { id: str(p.id, 40) || uid(), text, cat: PACK_CATS[p.cat] ? p.cat : 'misc', done: !!p.done, qty, ...(who ? { who } : {}),
        ...(who === '*' ? { doneBy: (Array.isArray(p.doneBy) ? p.doneBy : []).filter(x => /^[\w-]{1,40}$/.test(x)).slice(0, 20) } : {}) };
    }).filter(Boolean),
    packHide: !!t.packHide,
    journal: Object.fromEntries(Object.entries(t.journal && typeof t.journal === 'object' ? t.journal : {}).slice(0, 400).map(([date, e]) => [isDate(date), {
      text: str(e?.text, 5000), mood: MOODS.includes(e?.mood) ? e.mood : '',
      photos: (Array.isArray(e?.photos) ? e.photos : []).slice(0, 100).map(p => ({ id: /^[\w-]{1,40}$/.test(p?.id) ? p.id : '', ts: Number.isFinite(p?.ts) ? p.ts : 0,
        ...(str(p?.caption, 200).trim() ? { caption: str(p.caption, 200).trim() } : {}),
        ...(/^\d{2}:\d{2}$/.test(p?.time) ? { time: p.time } : {}),
        ...(Number.isFinite(p?.lat) && Number.isFinite(p?.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180 ? { lat: p.lat, lon: p.lon } : {}) })).filter(p => p.id),
      videos: (Array.isArray(e?.videos) ? e.videos : []).slice(0, 50).map(v => {
        const id = /^[\w-]{1,40}$/.test(v?.id) ? v.id : ''; if (!id) return null;
        const thumb = typeof v.thumb === 'string' && (/^data:image\/jpeg;base64,/.test(v.thumb) && v.thumb.length < 90000 || /^https:\/\/img\.youtube\.com\//.test(v.thumb)) ? v.thumb : '';
        return { id, name: str(v.name, 60), ts: Number.isFinite(v.ts) ? v.ts : 0, ...(Number.isFinite(v.size) ? { size: v.size } : {}), ...(Number.isFinite(v.dur) ? { dur: Math.round(v.dur) } : {}),
          ...(thumb ? { thumb } : {}), ...(/^https:\/\/\S+$/i.test(v.link || '') ? { link: str(v.link, 500) } : {}) };
      }).filter(Boolean),
      audio: (Array.isArray(e?.audio) ? e.audio : []).slice(0, 100).map(a => /^[\w-]{1,40}$/.test(a?.id) ? { id: a.id, ts: Number.isFinite(a.ts) ? a.ts : 0, dur: Number.isFinite(a.dur) ? Math.round(a.dur) : 0,
        ...(/^\d{2}:\d{2}$/.test(a.time) ? { time: a.time } : {}) } : null).filter(Boolean)
    }]).filter(([date, e]) => date && (e.text || e.mood || e.photos.length || e.videos.length || e.audio.length))),
    travelers: (Array.isArray(t.travelers) ? t.travelers : []).slice(0, 20).map(p => ({ id: str(p?.id, 40), name: str(p?.name, 30).trim() })).filter(p => p.id && p.name),
    settles: (Array.isArray(t.settles) ? t.settles : []).slice(0, 200).map(s => ({ from: str(s?.from, 40), to: str(s?.to, 40), amount: Math.round(+s?.amount * 100) / 100, at: Number.isFinite(s?.at) ? s.at : Date.now() }))
      .filter(s => s.from && s.to && s.amount > 0),
    lastPayer: str(t.lastPayer, 40) || undefined,
    calSent: t.calSent && Number.isFinite(t.calSent.at) ? { at: t.calSent.at, count: Number.isInteger(t.calSent.count) ? t.calSent.count : 0 } : null,
    budget: (() => {
      const b = t.budget || {};
      const num = v => Number.isFinite(+v) && v !== null && v !== '' ? Math.round(+v * 100) / 100 : null;
      return {
        total: num(b.total) > 0 ? num(b.total) : null,
        ...(num(b.daily) > 0 ? { daily: num(b.daily) } : {}),
        people: Number.isInteger(b.people) && b.people > 0 && b.people <= 20 ? b.people : 1,
        items: (Array.isArray(b.items) ? b.items : []).slice(0, 1000).map(i => {
          const eur = num(i?.eur), text = str(i?.text, 80).trim();
          if (!text || eur == null || eur < 0) return null;
          const cur = /^[A-Z]{3}$/.test(i.cur) ? i.cur : 'EUR';
          return { id: str(i.id, 40) || uid(), text, cat: BUD_CATS[i.cat] && i.cat !== 'stay' ? i.cat : 'misc', eur, amt: num(i.amt) ?? eur, cur, date: isDate(i.date), ...whoClean(i), ...(/^[\w-]{1,40}$/.test(i.receipt || '') ? { receipt: i.receipt } : {}) };
        }).filter(Boolean)
      };
    })(),
    imgCredit: t.imgCredit && /^https:\/\/commons\.wikimedia\.org\//.test(t.imgCredit.url)
      ? { name: str(t.imgCredit.name, 120), author: str(t.imgCredit.author, 80), license: str(t.imgCredit.license, 40), url: str(t.imgCredit.url, 500) } : null,
    updated: Number.isFinite(t.updated) ? t.updated : 0,
    img: Number.isFinite(t.img) ? t.img : 0
  };
}

$('#fImport').onchange = async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('Diese Datei ist keine Reiseplaner-Sicherung.', true); return; }
  if (data?.app !== 'reiseplaner' || !Array.isArray(data.trips)) { toast('Diese Datei ist keine Reiseplaner-Sicherung.', true); return; }
  const incoming = data.trips.map(cleanTrip).filter(Boolean);
  if (!incoming.length) { toast('In der Datei ist keine Reise enthalten.', true); return; }
  const existing = incoming.filter(t => trips.some(x => x.id === t.id));
  const names = incoming.map(t => '• ' + tripTitle(t)).join('\n');
  const msg = `${incoming.length} ${incoming.length === 1 ? 'Reise' : 'Reisen'} in der Datei:\n${names}\n\n`
    + (existing.length ? `${existing.length} davon gibt es hier schon – sie werden mit dem Stand aus der Datei ersetzt.\n\n` : '')
    + 'Jetzt einlesen?';
  if (!confirm(msg)) return;
  const now = Date.now();
  for (const t of incoming) {
    const i = trips.findIndex(x => x.id === t.id);
    if (i >= 0) trips[i] = t; else trips.push(t);
    t.updated = now;                       // eingelesener Stand gilt beim Abgleich als neueste Änderung
    delete tomb[t.id];
    const img = data.images?.[t.id];
    t.img = 0;
    try {
      if (typeof img === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(img)) {
        await setTripImage(t.id, await (await fetch(img)).blob());
        t.img = now;
      } else if (i >= 0) await setTripImage(t.id, null);
    } catch {}
    setImgHave(t.id, t.img);
  }
  // Tagebuchfotos aus der Datei übernehmen
  for (const [id, url] of Object.entries(data.photos || {})) {
    if (!/^[\w-]{1,40}$/.test(id) || typeof url !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(url)) continue;
    try { await idb.set('ph-' + id, await (await fetch(url)).blob()); } catch {}
  }
  // Packlisten-Vorlagen aus der Datei dazunehmen (gleiche Vorlage: die neuere gewinnt)
  let nTpl = 0;
  if (Array.isArray(data.packTemplates)) {
    const l = ownTpls();
    data.packTemplates.map(cleanTpl).filter(Boolean).forEach(t => {
      const i = l.findIndex(x => x.id === t.id || x.name.toLowerCase() === t.name.toLowerCase());
      if (i < 0) { l.push(t); nTpl++; } else if (t.updated > l[i].updated) { l[i] = t; nTpl++; }
    });
    setOwnTpls(l);
  }
  if (data.pastCountries) { const p = cleanPast(data.pastCountries), l = pastData().list; p.list.forEach(x => { if (!l.some(y => y.cc === x.cc)) l.push(x); }); savePast(l); }
  localStorage.setItem(TOMB, JSON.stringify(tomb));
  save(null);
  localStorage.setItem('reiseplaner.lastBackup', Date.now());   // Stand entspricht jetzt einer Sicherung
  renderHome();
  toast(`${incoming.length} ${incoming.length === 1 ? 'Reise' : 'Reisen'} eingelesen${nTpl ? ` · ${nTpl} Packlisten-Vorlagen` : ''}.`);
};

function renderBackupNote(){
  const el = $('#backupNote');
  const last = +localStorage.getItem('reiseplaner.lastBackup') || 0;
  const changed = +localStorage.getItem('reiseplaner.lastChange') || 0;
  el.className = 'backup-note';
  if (!trips.length) { el.textContent = ''; return; }
  if (sync.url && sync.last && !sync.err) {
    el.innerHTML = `${ti('cloud-check')} Automatisch in Google Drive gesichert.`;
    return;
  }
  const when = last ? new Date(last).toLocaleDateString(LOC, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  if (!last) { el.innerHTML = `${ti('alert-triangle')} Noch nie gesichert – Reisen liegen nur in diesem Browser.`; el.classList.add('warn'); }
  else if (changed > last) { el.innerHTML = `${ti('alert-triangle')} Änderungen seit der letzten Sicherung (${when}).`; el.classList.add('warn'); }
  else el.innerHTML = `${ti('circle-check')} Gesichert am ${when}.`;
}

let toastTimer;
// action = { label, fn } zeigt zusätzlich einen Knopf, z. B. „Rückgängig“
function toast(text, bad = false, action = null){
  const t = $('#toast');
  t.innerHTML = '';
  const span = document.createElement('span'); span.textContent = text; t.appendChild(span);
  if (action) {
    const b = document.createElement('button');
    b.className = 'toast-act'; b.textContent = action.label;
    b.onclick = () => { t.hidden = true; action.fn(); };
    t.appendChild(b);
  }
  t.classList.toggle('bad', bad); t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, action ? 7000 : 4500);
}

// ---------- Google-Drive-Abgleich ----------
// Die App spricht mit deinem eigenen Google-Skript (Code.gs). Pro Reise gewinnt der neuere Stand,
// Löschvermerke entfernen Reisen auf allen Geräten, Titelbilder werden nur bei Änderung übertragen.
let syncTimer = null, syncing = false, syncAgain = false;

// ---------- Gemeinsam bearbeiten ----------
// Für jede Reise merkt sich das Gerät den zuletzt abgeglichenen Stand („Basis“, mit Versionsnummer vom Skript).
// Haben zwei Geräte gleichzeitig geändert, werden die Änderungen Eintrag für Eintrag zusammengeführt:
// was nur hier geändert wurde, bleibt; was nur drüben geändert wurde, kommt dazu; Gelöschtes bleibt gelöscht.
// Nur wenn beide dasselbe Feld unterschiedlich geändert haben, gewinnt die neuere Änderung.
const bases = {};                                       // id → { rev, data }
let basesDirty = false;
const basesReady = (async () => { try { const v = await idb.get('sync-bases'); if (v && typeof v === 'object') Object.assign(bases, v); } catch {} })();
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const stable = v => JSON.stringify(v, (k, x) => isObj(x) ? Object.fromEntries(Object.keys(x).sort().map(q => [q, x[q]])) : x);
const eqS = (a, b) => a === b || stable(a) === stable(b);
const idArr = a => Array.isArray(a) && a.every(x => isObj(x) && typeof x.id === 'string' && x.id);
function merge3(b, l, r, preferL){
  if (eqS(l, r)) return l;
  if (eqS(b, l)) return r;
  if (eqS(b, r)) return l;
  if (isObj(l) && isObj(r)) {
    const bo = isObj(b) ? b : {}, out = {};
    for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
      const v = merge3(bo[k], l[k], r[k], preferL);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if (idArr(l) && idArr(r) && (l.length || r.length)) {
    const bm = new Map((idArr(b) ? b : []).map(x => [x.id, x])), lm = new Map(l.map(x => [x.id, x])), rm = new Map(r.map(x => [x.id, x]));
    const order = preferL ? [...l, ...r.filter(x => !lm.has(x.id))] : [...r, ...l.filter(x => !rm.has(x.id))];
    const out = [];
    for (const x of order) {
      const li = lm.get(x.id), ri = rm.get(x.id), bi = bm.get(x.id);
      if (li && ri) { out.push(merge3(bi, li, ri, preferL)); continue; }
      const only = li || ri;
      if (bi && eqS(bi, only)) continue;               // auf der anderen Seite gelöscht, hier unverändert → weg
      out.push(only);                                  // neu – oder hier geändert, drüben gelöscht → behalten
    }
    return out;
  }
  return preferL ? l : r;
}
const saveBases = () => { if (basesDirty) { basesDirty = false; idb.set('sync-bases', bases).catch(() => {}); } };
const saveSync = () => localStorage.setItem(SYNC, JSON.stringify(sync));
const isScriptUrl = u => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u);

function scheduleSync(delay = 2500){
  if (!sync.url) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(runSync, delay);
}

async function callScript(body, conn = sync){
  const r = await fetch(conn.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // „einfache“ Anfrage, klappt mit Google-Skripten
    body: JSON.stringify({ ...body, key: conn.key }),
    redirect: 'follow'
  });
  if (!r.ok) throw new Error('Google antwortet nicht (' + r.status + ')');
  let d;
  try { d = await r.json(); } catch { throw new Error('Unerwartete Antwort – ist die Web-App auf „Zugriff: Jeder“ gestellt?'); }
  if (d.error) throw new Error(d.error);
  return d;
}

// Tippt gerade jemand in der geöffneten Reise? Dann die Reise nicht unter den Fingern austauschen.
const editingTrip = () => $('#home').hidden && document.activeElement?.closest?.('#sheet') && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);

var rejectWarned = false;   // Hinweis auf abgelehnte Fotos nur einmal pro Sitzung
async function runSync(){
  if (!sync.url) return;
  if (syncing) { syncAgain = true; return; }
  if (!navigator.onLine) { renderSyncState('offline'); return; }
  syncing = true; renderSyncState('running');
  const started = Date.now();
  try {
    const sentTomb = { ...tomb };
    const sentTplTomb = tplTomb();
    const sentPast = pastData();
    await basesReady;
    // Selten: Einträge ohne feste ID o. ä. – cleanTrip würde jedes Mal neue Werte erzeugen. Dann einmal fest übernehmen.
    for (let i = 0; i < trips.length; i++) {
      const t = trips[i]; if (t === state && editingTrip()) continue;
      const c1 = cleanTrip(t); if (!c1 || eqS(c1, cleanTrip(t))) continue;
      trips[i] = c1; persist();
      if (t === state) { state = c1; if ($('#home').hidden) { applyTripToUi(); render(); } }
    }
    // Nur geänderte Reisen schicken – mit der Version, auf der die Änderung beruht
    const sendTrips = trips.filter(t => bases[t.id] && !eqS(cleanTrip(t), bases[t.id].data)).map(t => ({ ...t, _base: bases[t.id].rev }));
    const d = await callScript({ action: 'sync', trips: sendTrips, deleted: sentTomb, templates: ownTpls(), tplDeleted: sentTplTomb, past: sentPast });
    // Früher bereiste Länder: der neuere Stand gewinnt (nur mit neuer Code.gs)
    if (d.past && typeof d.past === 'object') {
      const srv = cleanPast(d.past), loc = pastData();
      if (srv.updated > loc.updated) { localStorage.setItem(PAST_KEY, JSON.stringify(srv)); featCache = {}; if (globe.ready) drawGlobe(); applyOwnKinds(); }
      else if (loc.updated > srv.updated) syncAgain = true;
    }

    // 1. Reisen zusammenführen
    const local = Object.fromEntries(trips.map(t => [t.id, t]));
    const merged = [];
    let openChanged = false, openBy = '';
    for (const raw of d.trips || []) {
      const t = cleanTrip(raw); if (!t) continue;
      const rev = Number.isFinite(+raw._rev) ? +raw._rev : 0;
      const l = local[t.id]; delete local[t.id];
      if (!l) { merged.push(t); bases[t.id] = { rev, data: structuredClone(t) }; basesDirty = true; continue; }
      if (l === state && editingTrip()) { merged.push(l); syncAgain = true; continue; }   // nicht unter den Fingern austauschen
      const lc = cleanTrip(l), b = bases[t.id]?.data || undefined;
      bases[t.id] = { rev, data: structuredClone(t) }; basesDirty = true;
      if (eqS(lc, t)) { merged.push(l); continue; }
      const m = merge3(b, lc, t, (lc.updated || 0) >= (t.updated || 0));
      m.updated = t.updated;
      if (eqS(m, t)) merged.push(t);
      else { m.updated = Math.max(Date.now(), (t.updated || 0) + 1); merged.push(m); syncAgain = true; }   // Zusammengeführtes zurückschicken
      if (l === state && !eqS({ ...m, updated: 0, by: '' }, { ...lc, updated: 0, by: '' })) { openChanged = true; openBy = t.by || ''; }
    }
    // Lokale Reisen, die drüben fehlen: behalten, außer sie wurden anderswo gelöscht
    for (const l of Object.values(local)) {
      const del = d.deleted?.[l.id];
      if (del && (l.updated || 0) <= del) { if (l === state) openChanged = true; delete bases[l.id]; basesDirty = true; continue; }
      merged.push(l);
      if (!bases[l.id] || bases[l.id].data) { bases[l.id] = { rev: 0, data: null }; basesDirty = true; }   // neu: beim nächsten Durchgang hochladen
      syncAgain = true;                                     // während des Abgleichs angelegt – gleich nachschicken
    }
    for (const id in bases) if (!merged.some(t => t.id === id)) { delete bases[id]; basesDirty = true; }
    saveBases();
    if (d.stand) { sync.stand = d.stand; sync.noStand = false; }
    sync.script = +d.skript || 0;
    sync.collab = d.rev === 2;
    trips = merged;
    persist();
    for (const id in sentTomb) if (tomb[id] === sentTomb[id]) delete tomb[id];   // drüben angekommen
    localStorage.setItem(TOMB, JSON.stringify(tomb));

    // 2. Titelbilder: hochladen, was nur hier liegt – herunterladen, was nur drüben liegt
    const srv = d.images || {};
    for (const t of trips) {
      const want = t.img || 0, have = imgHave[t.id] || 0, there = srv[t.id] || 0;
      if (want && have === want && there !== want) {
        const b = await idb.get(t.id);
        if (b) await callScript({ action: 'putImage', id: t.id, ver: want, data: await blobToDataUrl(b) });
      } else if (want && have !== want && there === want) {
        const r = await callScript({ action: 'getImage', id: t.id });
        if (typeof r.data === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,/.test(r.data)) {
          await setTripImage(t.id, await (await fetch(r.data)).blob());
          setImgHave(t.id, want);
          if (t === state) openChanged = true;
        }
      } else if (!want && have) {
        await setTripImage(t.id, null); setImgHave(t.id, 0);
      }
    }
    for (const id in imgHave) if (!trips.some(t => t.id === id)) { await setTripImage(id, null); setImgHave(id, 0); }

    // 2b. Tagebuchfotos: fehlende hochladen bzw. herunterladen (pro Durchgang höchstens 12, der Rest folgt)
    if (Array.isArray(d.photos)) {
      const there = new Set(d.photos), used = [];
      trips.forEach(t => used.push(...tripPhotoIds(t)));
      const here = new Set((await idb.keys()).filter(k => String(k).startsWith('ph-')).map(k => k.slice(3)));
      let moved = 0, rejected = 0;
      for (const id of used) {
        if (moved >= 12) { syncAgain = true; break; }
        if (here.has(id) && !there.has(id)) {
          const b = await idb.get('ph-' + id);
          if (b) { renderSyncState('running', `Foto ${moved + 1} hochladen …`); const r = await callScript({ action: 'putPhoto', id, data: await blobToDataUrl(b) }); if (r?.unbekannt) rejected++; else { there.add(id); moved++; } }
        } else if (!here.has(id) && there.has(id)) {
          renderSyncState('running', `Foto ${moved + 1} laden …`);
          const r = await callScript({ action: 'getPhoto', id });
          if (typeof r.data === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(r.data)) { await idb.set('ph-' + id, await (await fetch(r.data)).blob()); here.add(id); moved++; if (state && tripPhotoIds(state).includes(id)) openChanged = true; }
        }
      }
      sync.photosOld = false;
      const all = [...new Set(used)];
      sync.photoInfo = { all: all.length, here: all.filter(id => here.has(id)).length, there: all.filter(id => there.has(id)).length, rejected };
      if (rejected && !rejectWarned) { rejectWarned = true; toast(L2(`${rejected} Foto(s) lehnt dein Google-Skript ab – bitte die neue Code.gs bereitstellen (Details unter Google-Drive-Abgleich).`, `Your Google script rejects ${rejected} photo(s) – please deploy the new Code.gs (details under Google Drive sync).`), true); }
      await cleanupPhotos();
    } else sync.photosOld = trips.some(t => tripPhotoIds(t).length);   // altes Skript ohne Fotos

    // 2c. Packlisten-Vorlagen (nur mit neuer Code.gs – ältere Skripte schicken keine „templates“ zurück)
    if (Array.isArray(d.templates)) {
      const loc = Object.fromEntries(ownTpls().map(t => [t.id, t])), out = [];
      for (const raw of d.templates) {
        const t = cleanTpl(raw); if (!t) continue;
        const l = loc[t.id]; delete loc[t.id];
        if (l && l.updated >= t.updated) { out.push(l); if (l.updated > t.updated) syncAgain = true; } else out.push(t);
      }
      for (const l of Object.values(loc)) {
        const del = d.tplDeleted?.[l.id];
        if (del && l.updated <= del) continue;               // auf einem anderen Gerät gelöscht
        out.push(l); syncAgain = true;                       // nur hier vorhanden – gleich hochschicken
      }
      writeTpls(out);
      const tt = tplTomb();
      for (const id in sentTplTomb) if (tt[id] === sentTplTomb[id]) delete tt[id];   // drüben angekommen
      localStorage.setItem(TPL_DEL_KEY, JSON.stringify(tt));
      sync.tplOld = false;
      if (!$('#pkDlg').hidden && tplMode === 'load') renderTplList();
    } else sync.tplOld = ownTpls().length > 0;

    // 3. Ansicht auffrischen
    if (state) {
      const now = trips.find(t => t.id === state.id);
      if (!now) { state = null; if ($('#home').hidden) { showHome(); toast('Diese Reise wurde auf einem anderen Gerät gelöscht.'); } }
      else if (now !== state || openChanged) {
        state = now;
        if ($('#home').hidden) { applyTripToUi(); render(); }
        if (openChanged && $('#home').hidden && openBy && openBy !== deviceName()) toast(L2(`Aktualisiert – geändert auf „${openBy}“.`, `Updated – changed on “${openBy}”.`));
      }
    }
    if (!$('#home').hidden) renderHome();
    sync.last = Date.now(); sync.err = '';
  } catch (e) {
    sync.err = String(e.message || e);
  } finally {
    saveSync();
    syncing = false;
    renderSyncState();
    if (syncAgain) { syncAgain = false; scheduleSync(1500); }
  }
}

function renderSyncState(mode, label){
  const b = $('#btnSync');
  $('#homeRefresh').hidden = !sync.url;
  [$('#homeRefresh'), $('#refreshBtn')].forEach(x => x?.classList.toggle('spin', mode === 'running'));
  const time = sync.last ? new Date(sync.last).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }) : '';
  b.className = 'sync-chip';
  if (!sync.url) b.innerHTML = ti('brand-google-drive', 'Google Drive verbinden');
  else if (mode === 'running') { b.innerHTML = ti('refresh', label || 'Abgleich …'); b.classList.add('run'); }
  else if (mode === 'offline') { b.innerHTML = ti('cloud-off', 'Offline'); b.classList.add('warn'); }
  else if (sync.err) { b.innerHTML = ti('cloud-x', 'Abgleich fehlgeschlagen'); b.classList.add('bad'); }
  else b.innerHTML = ti('cloud-check', time ? `Abgeglichen ${time}` : 'Verbunden');
  renderBackupNote();
}

// Dialog: verbinden / Status
function openSyncDlg(){
  const on = !!sync.url;
  $('#syncConnect').hidden = on;
  $('#syncDisconnect').hidden = !on;
  $('#syncGo').innerHTML = on ? ti('refresh', 'Jetzt abgleichen') : 'Verbinden';
  $('#syncErr').textContent = on && sync.err ? 'Letzter Fehler: ' + sync.err : '';
  $('#syncInfo').innerHTML = on
    ? `Verbunden mit deinem Google Drive (Ordner „Reiseplaner Sync“).<br>Letzter Abgleich: <b>${sync.last ? new Date(sync.last).toLocaleString(LOC, { dateStyle: 'medium', timeStyle: 'short' }) : 'noch keiner'}</b>.<br>Änderungen werden nach wenigen Sekunden automatisch übertragen.`
      + `<br>${L2('Google-Skript', 'Google script')}: <b>${sync.script ? L2(`Stand ${sync.script}`, `version ${sync.script}`) : L2('älterer Stand', 'older version')}</b>${sync.script >= 3 ? ' ✓' : ''}`
      + (sync.photoInfo?.all ? `<br>${L2('Fotos', 'Photos')}: <b>${sync.photoInfo.there} ${L2('von', 'of')} ${sync.photoInfo.all}</b> ${L2('in Google Drive', 'in Google Drive')}, <b>${sync.photoInfo.here} ${L2('von', 'of')} ${sync.photoInfo.all}</b> ${L2('auf diesem Gerät', 'on this device')}` : '')
      + (sync.photoInfo?.rejected || (sync.url && sync.last && sync.script < 3) ? `<br><span style="color:var(--gold2)">${L2('Dein Google-Skript ist nicht auf dem neuesten Stand' + (sync.photoInfo?.rejected ? ` und lehnt ${sync.photoInfo.rejected} Foto(s) ab` : '') + '. Bitte die Code.gs aus dem Reiseplaner-Ordner einfügen, speichern und dann <b>Bereitstellen → Bereitstellungen verwalten → Bearbeiten (Stift) → Version: Neue Version → Bereitstellen</b>. Nicht „Neue Bereitstellung“ wählen – das ergibt eine neue Adresse, mit der die App nicht verbunden ist.', 'Your Google script is out of date' + (sync.photoInfo?.rejected ? ` and rejects ${sync.photoInfo.rejected} photo(s)` : '') + '. Paste the Code.gs from the Reiseplaner folder, save, then <b>Deploy → Manage deployments → Edit (pencil) → Version: New version → Deploy</b>. Do not choose “New deployment” – that creates a new address the app is not connected to.')}</span>` : '')
      + (sync.photosOld ? `<br><span style="color:var(--gold2)">Tagebuchfotos werden noch nicht gesichert – bitte die neue Code.gs übernehmen (Anleitung, Abschnitt „Tagebuchfotos“).</span>` : '')
      + (sync.tplOld ? `<br><span style="color:var(--gold2)">Packlisten-Vorlagen werden noch nicht abgeglichen – bitte die neue Code.gs übernehmen (Anleitung, Abschnitt „Packlisten-Vorlagen“).</span>` : '')
    : 'Gleicht deine Reisen samt Titelbildern zwischen PC und Handy ab und sichert sie in deinem Google Drive. Einmalig brauchst du dafür ein eigenes Google-Skript – die Schritte stehen in <b>ANLEITUNG-Google-Drive.md</b> im Ordner Reiseplaner.';
  if (!on) { $('#sUrl').value = ''; $('#sKey').value = ''; }
  $('#syncShare').hidden = !on;
  $('#syncQr').innerHTML = ''; $('#syncQr').hidden = true;
  $('#sDevice').value = deviceName();
  $('#syncCollabOld').hidden = !on || sync.collab !== false;
  $('#syncDlg').hidden = false;
}
const b64u = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
// Aus der Einzeldatei (file://) heraus zeigt der Link auf die Web-Fassung, damit Handys ihn öffnen können
const APP_URL = location.protocol === 'file:' ? 'https://turbach87.github.io/Reiseplaner/' : location.origin + location.pathname;
const connectLink = () => `${APP_URL}#connect=${b64u(JSON.stringify({ u: sync.url, k: sync.key }))}`;
$('#syncQrBtn').onclick = async () => {
  const box = $('#syncQr');
  if (!box.hidden) { box.hidden = true; return; }
  box.hidden = false; box.innerHTML = `<span class="hint-small">${L2('QR-Code wird erstellt …', 'Creating QR code …')}</span>`;
  try { box.innerHTML = await qrSvg(connectLink()); } catch { box.innerHTML = `<span class="hint-small">${L2('QR-Code braucht einmal Internet.', 'The QR code needs internet once.')}</span>`; }
};
$('#syncLinkBtn').onclick = async () => {
  const url = connectLink();
  try { if (navigator.share) { await navigator.share({ title: 'Reiseplaner', text: L2('Reiseplaner verbinden – gemeinsam planen:', 'Connect Reiseplaner – plan together:'), url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast(L2('Link kopiert.', 'Link copied.')); } catch { prompt(L2('Link kopieren:', 'Copy link:'), url); }
};
$('#sDevice').onchange = e => { const v = e.target.value.trim().slice(0, 30); if (v) localStorage.setItem(DEVICE_KEY, v); else localStorage.removeItem(DEVICE_KEY); e.target.value = deviceName(); toast(L2(`Dieses Gerät heißt jetzt „${deviceName()}“.`, `This device is now called “${deviceName()}”.`)); };
// Link „#connect=…“ von einem anderen Gerät geöffnet: dieses Gerät mit demselben Google-Skript verbinden
async function handleConnect(code){
  let c; try { c = JSON.parse(unb64u(code)); } catch { toast(L2('Der Verbindungslink ist unvollständig.', 'The connection link is incomplete.'), true); return; }
  if (!isScriptUrl(c?.u) || String(c?.k || '').length < 20) { toast(L2('Der Verbindungslink ist ungültig.', 'The connection link is invalid.'), true); return; }
  if (sync.url === c.u && sync.key === c.k) { toast(L2('Dieses Gerät ist schon verbunden.', 'This device is already connected.')); return; }
  if (!confirm(L2('Dieses Gerät mit dem gemeinsamen Reiseplaner verbinden?\n\nDanach erscheinen hier alle Reisen aus diesem Google Drive. Änderungen sehen alle verbundenen Geräte nach wenigen Sekunden.'
    + (sync.url ? '\n\nDie bisherige Verbindung dieses Geräts wird ersetzt.' : ''),
    'Connect this device to the shared trip planner?\n\nAll trips from that Google Drive will then appear here. Changes show up on all connected devices within seconds.'
    + (sync.url ? '\n\nThis device’s current connection will be replaced.' : '')))) return;
  try {
    await callScript({ action: 'ping' }, { url: c.u, key: c.k });
    sync = { url: c.u, key: c.k }; saveSync();
    await runSync();
    toast(sync.err ? L2('Verbunden, aber der Abgleich ist fehlgeschlagen: ', 'Connected, but syncing failed: ') + sync.err : L2('Verbunden – ihr plant jetzt gemeinsam.', 'Connected – you are now planning together.'), !!sync.err);
  } catch (err) { toast(L2('Verbindung fehlgeschlagen: ', 'Connection failed: ') + (err.message || err), true); }
}
$('#btnSync').onclick = openSyncDlg;
$('#syncClose').onclick = () => { $('#syncDlg').hidden = true; };
$('#syncDlg').onclick = e => { if (e.target.id === 'syncDlg') $('#syncDlg').hidden = true; };
$('#syncDisconnect').onclick = () => {
  if (!confirm('Abgleich mit Google Drive trennen? Deine Reisen bleiben hier und im Drive erhalten.')) return;
  sync = {}; saveSync(); renderSyncState(); $('#syncDlg').hidden = true;
};
$('#syncForm').onsubmit = async e => {
  e.preventDefault();
  if (sync.url) { $('#syncDlg').hidden = true; await runSync(); toast(sync.err ? 'Abgleich fehlgeschlagen: ' + sync.err : 'Abgeglichen.', !!sync.err); return; }
  const url = $('#sUrl').value.trim(), key = $('#sKey').value.trim();
  // Verbindungslink eines anderen Geräts eingefügt („…#connect=…“)? Dann gleich damit verbinden.
  const lc = /#connect=([\w-]+)/.exec(url)?.[1];
  if (lc) { $('#syncDlg').hidden = true; await handleConnect(lc); return; }
  if (!isScriptUrl(url)) { $('#syncErr').textContent = 'Die Adresse muss mit https://script.google.com/macros/s/ beginnen und auf /exec enden.'; return; }
  if (key.length < 20) { $('#syncErr').textContent = 'Der Schlüssel ist zu kurz – bitte komplett aus dem Protokoll kopieren.'; return; }
  $('#syncGo').disabled = true; $('#syncGo').textContent = 'Prüfe …';
  try {
    await callScript({ action: 'ping' }, { url, key });
    sync = { url, key }; saveSync();
    $('#syncDlg').hidden = true;
    await runSync();
    toast(sync.err ? 'Verbunden, aber der Abgleich ist fehlgeschlagen: ' + sync.err : 'Mit Google Drive verbunden und abgeglichen.', !!sync.err);
  } catch (err) {
    $('#syncErr').textContent = 'Verbindung fehlgeschlagen: ' + (err.message || err);
  } finally { $('#syncGo').disabled = false; if (!sync.url) $('#syncGo').textContent = 'Verbinden'; }
};

// Knopf „Aktualisieren“: sofort abgleichen und Bescheid geben
async function refreshNow(){
  if (!sync.url) { openSyncDlg(); return; }
  if (!navigator.onLine) { toast(L2('Kein Internet – Aktualisieren geht gerade nicht.', 'No internet – can’t refresh right now.'), true); return; }
  for (let i = 0; syncing && i < 80; i++) await new Promise(r => setTimeout(r, 250));   // laufenden Abgleich abwarten
  clearTimeout(syncTimer);
  await runSync();
  for (let i = 0; (syncing || syncAgain) && i < 80; i++) await new Promise(r => setTimeout(r, 250));
  toast(sync.err ? L2('Aktualisieren fehlgeschlagen: ', 'Refresh failed: ') + sync.err : L2('Aktualisiert – alles auf dem neuesten Stand.', 'Refreshed – everything is up to date.'), !!sync.err);
}
$('#refreshBtn').onclick = refreshNow;
$('#homeRefresh').onclick = refreshNow;

// Wann abgeglichen wird: beim Start, beim Zurückkehren in die App, alle 5 Minuten, wenn wieder online
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') scheduleSync(300); });
addEventListener('online', () => scheduleSync(300));
setInterval(() => { if (document.visibilityState === 'visible') scheduleSync(0); }, 5 * 60 * 1000);
// Gemeinsam bearbeiten: alle 15 Sekunden kurz nachfragen, ob ein anderes Gerät etwas geändert hat
let standTick = 0;
async function pollStand(){
  if (!sync.url || syncing || document.visibilityState !== 'visible' || !navigator.onLine) return;
  if (sync.noStand) { if (++standTick % 4 === 0) scheduleSync(0); return; }   // altes Skript: jede Minute ganz abgleichen
  try { const r = await callScript({ action: 'stand' }); if (r.stand && r.stand !== sync.stand) scheduleSync(0); }
  catch (e) { if (/Unbekannte Aktion/.test(e.message || '')) { sync.noStand = true; saveSync(); } }
}
setInterval(pollStand, 15000);

// Ältere Reisen kennen noch keine Bild-Version: einmalig nachtragen
async function initImageVersions(){
  let changed = false;
  for (const t of trips) {
    if (t.img !== undefined) continue;
    let b = null; try { b = await idb.get(t.id); } catch {}
    t.img = b ? 1 : 0; setImgHave(t.id, t.img); changed = true;
  }
  if (changed) persist();
}

// ---------- Erdkugel auf dem Startbildschirm ----------
// Gezeichnet mit d3 (orthografische Projektion = Blick auf eine Kugel) und den Ländergrenzen aus „world-atlas“.
// Die Bibliotheken werden erst nachgeladen, damit der Start der App nicht wartet.
const HOME_KEY = 'reiseplaner.home';
let homePlace = readJson(HOME_KEY, null);               // { name, lat, lon }
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const globe = { ready: false, rot: [-10, -18, 0], D: 600, spinning: false, homeFeature: null };

const loadScript = src => new Promise((res, rej) => {
  const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
});
// So drehen, dass der Wohnort im sichtbaren oberen Teil der Kugel liegt
// globe.offset = wie viele Grad der Wohnort über dem Kugelmittelpunkt liegt. Wird so berechnet,
// dass der Wohnort auf dem Bildschirm knapp UNTER den Kacheln erscheint und nicht verdeckt wird.
const targetRot = p => [-p.lon, -(p.lat - (globe.offset ?? 34)), 0];
function homeOffset(){
  const band = $('#globe').getBoundingClientRect().top;          // Oberkante der Kugel auf dem Bildschirm
  const free = innerHeight - band;                               // sichtbarer Kugelstreifen
  let want = band + free * 0.6;                                  // Standard: etwas unterhalb der Mitte des Streifens
  const bottoms = [...document.querySelectorAll('#tiles .tile')].map(t => t.getBoundingClientRect())
    .filter(r => r.top < innerHeight && r.bottom > 0).map(r => r.bottom);
  if (bottoms.length) {
    const below = Math.max(...bottoms) + 46;                     // Platz für Punkt und Namen unter den Kacheln
    if (below < innerHeight - 24) want = Math.max(want, below);  // passt unter die Kacheln → dorthin
  }
  want = Math.min(innerHeight - 24, Math.max(band + 30, want));
  const s = Math.min(.97, Math.max(.05, 1 - 2 * (want - band) / globe.D));
  return Math.asin(s) * 180 / Math.PI;
}
// Nach Größenänderung oder neuem Layout: Wohnort wieder in den freien Bereich drehen
function placeHome(){
  if (!globe.ready) return;
  globe.offset = homeOffset();
  if (homePlace && !globe.animating) globe.rot = targetRot(homePlace);
  drawGlobe();
}
// Länder-Flächen der Reisen (über einen Ort der Reise, sonst über den englischen Ländernamen)
const GLOBE_NAMES = { US: 'United States of America', CZ: 'Czechia', KR: 'South Korea', KP: 'North Korea', RU: 'Russia', BA: 'Bosnia and Herz.', CD: 'Dem. Rep. Congo', CF: 'Central African Rep.', DO: 'Dominican Rep.', SS: 'S. Sudan', GQ: 'Eq. Guinea', MK: 'Macedonia', SZ: 'eSwatini', CI: "Côte d'Ivoire", LA: 'Laos', VN: 'Vietnam', TZ: 'Tanzania', BO: 'Bolivia', VE: 'Venezuela', IR: 'Iran', SY: 'Syria', MD: 'Moldova', TW: 'Taiwan' };
let featCache = {};
function countryFeature(t){
  const key = t.country + '|' + (tripPoint(t) ? tripPoint(t).lat.toFixed(2) : '');
  if (key in featCache) return featCache[key];
  let f = null;
  const p = tripPoint(t);
  if (p) f = globe.countries.find(x => d3.geoContains(x, [p.lon, p.lat])) || null;
  if (!f) { const en = GLOBE_NAMES[t.country] || new Intl.DisplayNames(['en'], { type: 'region' }).of(t.country); f = globe.countries.find(x => x.properties?.name === en) || null; }
  return featCache[key] = f;
}
function tripFeatures(){
  const done = new Set(), planned = new Set();
  trips.forEach(t => { const f = countryFeature(t); if (!f) return; const st = tripStatus(t); if (st === 'done') done.add(f); else planned.add(f); });
  pastData().list.forEach(x => { const f = globe.countries && ccFeature(x.cc); if (f) done.add(f); });
  planned.forEach(f => { if (done.has(f)) planned.delete(f); });
  return { done: [...done], planned: [...planned] };
}
const tripPoint = t => {
  const s = (t.stops || []).find(x => Number.isFinite(x.lat)) || (t.stays || []).find(y => y.lat != null);
  return s ? { lat: s.lat, lon: s.lon } : null;
};

async function initGlobe(){
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/d3@7/dist/d3.min.js');
    await loadScript('https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js');
    const topo = await (await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')).json();
    globe.countries = topojson.feature(topo, topo.objects.countries).features;
    globe.borders = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  } catch { return; }                                   // offline beim allerersten Start: dann eben ohne Kugel
  globe.ready = true;
  $('#globeWrap').hidden = false;
  sizeGlobe();
  if (homePlace) findHomeCountry();
  renderGlobeHint();
  placeHome();
  if (!homePlace) startSpin();
  let rt;
  addEventListener('resize', () => { sizeGlobe(); drawGlobe(); clearTimeout(rt); rt = setTimeout(placeHome, 200); });
}

function sizeGlobe(){
  const D = Math.round(Math.min(1150, Math.max(520, innerWidth * 1.15)));
  const H = Math.round(D * (innerWidth < 800 ? 0.27 : 0.3));
  globe.D = D;
  const dpr = Math.min(2, devicePixelRatio || 1), c = $('#globe');
  c.width = D * dpr; c.height = D * dpr;
  c.style.width = c.style.height = D + 'px';
  document.documentElement.style.setProperty('--gh', H + 'px');
  document.documentElement.style.setProperty('--gd', D + 'px');
}

function findHomeCountry(){
  globe.homeFeature = homePlace && globe.countries ? globe.countries.find(f => d3.geoContains(f, [homePlace.lon, homePlace.lat])) : null;
}

function drawGlobe(){
  if (!globe.ready) return;
  const c = $('#globe'), ctx = c.getContext('2d'), D = globe.D, dpr = c.width / D;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, D, D);
  const proj = d3.geoOrthographic().scale(D / 2 - 2).translate([D / 2, D / 2]).rotate(globe.rot).clipAngle(90);
  globe.proj = proj;
  const path = d3.geoPath(proj, ctx);

  // Meer mit Lichtschein oben links
  const sea = ctx.createRadialGradient(D * .38, D * .22, D * .04, D / 2, D / 2, D / 2);
  sea.addColorStop(0, '#22396d'); sea.addColorStop(.6, '#142450'); sea.addColorStop(1, '#0a1430');
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = sea; ctx.fill();
  // Gradnetz
  ctx.beginPath(); path(d3.geoGraticule10()); ctx.strokeStyle = 'rgba(212,176,106,.09)'; ctx.lineWidth = .6; ctx.stroke();
  // Länder
  ctx.beginPath(); globe.countries.forEach(f => path(f)); ctx.fillStyle = '#34466f'; ctx.fill();
  // bereiste Länder (gold) und geplante (türkis)
  const vf = tripFeatures();
  if (vf.planned.length) { ctx.beginPath(); vf.planned.forEach(f => path(f)); ctx.fillStyle = 'rgba(63,208,201,.38)'; ctx.fill(); }
  if (vf.done.length) { ctx.beginPath(); vf.done.forEach(f => path(f)); ctx.fillStyle = 'rgba(226,184,74,.62)'; ctx.fill(); }
  if (globe.homeFeature) { ctx.beginPath(); path(globe.homeFeature); ctx.fillStyle = 'rgba(212,176,106,.7)'; ctx.fill(); }
  ctx.beginPath(); path(globe.borders); ctx.strokeStyle = 'rgba(10,18,40,.85)'; ctx.lineWidth = .7; ctx.stroke();

  const center = [-globe.rot[0], -globe.rot[1]];
  const visible = p => d3.geoDistance(center, [p.lon, p.lat]) < Math.PI / 2 - 0.02;
  const dot = (p, r, fill) => { const [x, y] = proj([p.lon, p.lat]); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); return [x, y]; };

  // Flugbögen vom Wohnort zu den Reisezielen (Großkreise – darum schön gebogen)
  if (homePlace) {
    ctx.setLineDash([5, 6]); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(236,210,154,.8)';
    trips.forEach(t => {
      const p = tripPoint(t); if (!p) return;
      ctx.beginPath(); path({ type: 'LineString', coordinates: [[homePlace.lon, homePlace.lat], [p.lon, p.lat]] }); ctx.stroke();
    });
    ctx.setLineDash([]);
    trips.forEach(t => { const p = tripPoint(t); if (p && visible(p)) dot(p, 3.2, '#ecd29a'); });
  }
  // Wohnort: leuchtender Punkt mit Namen
  if (homePlace && visible(homePlace)) {
    const [x, y] = proj([homePlace.lon, homePlace.lat]);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 22);
    glow.addColorStop(0, 'rgba(236,210,154,.75)'); glow.addColorStop(1, 'rgba(236,210,154,0)');
    ctx.beginPath(); ctx.arc(x, y, 22, 0, 7); ctx.fillStyle = glow; ctx.fill();
    dot(homePlace, 5, '#fff3d6');
    ctx.font = '600 13px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(10,18,40,.85)'; ctx.strokeText(homePlace.name, x, y - 14);
    ctx.fillStyle = '#ffffff'; ctx.fillText(homePlace.name, x, y - 14);
  }
  // goldener Rand
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.strokeStyle = 'rgba(212,176,106,.5)'; ctx.lineWidth = 1.3; ctx.stroke();
}

// Ohne Wohnort dreht sich die Erde langsam
function startSpin(){
  if (reducedMotion || globe.spinning) return;
  globe.spinning = true;
  let last = performance.now();
  const step = now => {
    if (!globe.spinning) return;
    const dt = now - last; last = now;
    if (!$('#home').hidden && document.visibilityState === 'visible') { globe.rot[0] += dt * 0.006; drawGlobe(); }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const stopSpin = () => { globe.spinning = false; };

function rotateTo(p){
  stopSpin();
  globe.offset = homeOffset();
  const from = globe.rot.slice(), to = targetRot(p);
  to[0] = from[0] + ((((to[0] - from[0]) % 360) + 540) % 360 - 180);   // kürzester Weg um die Erde
  if (reducedMotion) { globe.rot = to; drawGlobe(); return; }
  const ip = d3.interpolate(from, to), t0 = performance.now(), dur = 1900;
  globe.animating = true;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur);
    globe.rot = ip(d3.easeCubicInOut(k)); drawGlobe();
    if (k < 1) requestAnimationFrame(step); else globe.animating = false;
  };
  requestAnimationFrame(step);
}

function renderGlobeHint(){
  $('#globeHint').innerHTML = homePlace
    ? `${ti('home')} Zuhause: <b>${esc(homePlace.name)}</b>`
    : `${ti('hand-finger')} Tippe auf die Erde und leg deinen <b>Wohnort</b> fest`;
}

// Klick auf die Kugel (nur innerhalb des Kreises) oder auf den Hinweis → Wohnort-Dialog
$('#globe').addEventListener('click', e => {
  const r = e.currentTarget.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  if (Math.hypot(dx, dy) <= r.width / 2) openHomeDlg();
});
$('#globe').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openHomeDlg(); } });
$('#globeHint').onclick = openHomeDlg;

function openHomeDlg(){
  $('#hpQ').value = homePlace?.name || '';
  $('#hpRes').innerHTML = ''; $('#hpErr').textContent = '';
  $('#hpRemove').hidden = !homePlace;
  $('#homeDlg').hidden = false;
  setTimeout(() => $('#hpQ').select(), 50);
}
const closeHomeDlg = () => { $('#homeDlg').hidden = true; };
$('#hpClose').onclick = closeHomeDlg;
$('#homeDlg').onclick = e => { if (e.target.id === 'homeDlg') closeHomeDlg(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#homeDlg').hidden) closeHomeDlg(); });
$('#hpRemove').onclick = () => {
  homePlace = null; localStorage.removeItem(HOME_KEY);
  globe.homeFeature = null; renderGlobeHint(); drawGlobe(); startSpin(); closeHomeDlg();
};
$('#homeForm').onsubmit = async e => {
  e.preventDefault();
  const q = $('#hpQ').value.trim(); if (!q) return;
  const ul = $('#hpRes');
  ul.innerHTML = '<li>Suche …</li>'; $('#hpErr').textContent = '';
  try {
    const r = await fetch(`${NOM}/search?format=jsonv2&limit=5&accept-language=${LANG}&q=${encodeURIComponent(q)}`);
    const d = await r.json();
    ul.innerHTML = '';
    if (!d.length) { $('#hpErr').textContent = 'Nichts gefunden – versuch es mit dem Ortsnamen.'; return; }
    d.forEach(p => {
      const li = document.createElement('li');
      const name = p.name || p.display_name.split(',')[0];
      li.innerHTML = `<span><b style="font-weight:500">${esc(name)}</b><small>${esc(p.display_name)}</small></span><button type="button">${ti('check', 'Wählen')}</button>`;
      li.querySelector('button').onclick = () => {
        homePlace = { name, lat: +p.lat, lon: +p.lon };
        localStorage.setItem(HOME_KEY, JSON.stringify(homePlace));
        findHomeCountry(); renderGlobeHint(); closeHomeDlg();
        if (globe.ready) rotateTo(homePlace);
      };
      ul.appendChild(li);
    });
  } catch { ul.innerHTML = ''; $('#hpErr').textContent = 'Suche fehlgeschlagen – Internetverbindung?'; }
};

// ---------- Flugzeug: vom Wohnort zur Reisekachel ----------
let flying = false;
function flyToTile(tileEl, done){
  if (reducedMotion || flying) { if (!flying) done(); return; }
  flying = true;
  const tr = tileEl.getBoundingClientRect();
  const end = { x: tr.left + tr.width / 2, y: tr.top + Math.min(tr.height * .38, 120) };
  // Start: der Wohnort auf der Kugel (falls sichtbar), sonst die Kugel-Oberkante
  let start = { x: innerWidth / 2, y: innerHeight - 40 };
  if (globe.ready && !$('#globeWrap').hidden) {
    const cr = $('#globe').getBoundingClientRect();
    start = { x: cr.left + cr.width / 2, y: cr.top + 26 };
    if (homePlace) {
      const center = [-globe.rot[0], -globe.rot[1]];
      if (d3.geoDistance(center, [homePlace.lon, homePlace.lat]) < Math.PI / 2) {
        const [x, y] = globe.proj([homePlace.lon, homePlace.lat]);
        const k = cr.width / globe.D;
        start = { x: cr.left + x * k, y: Math.min(innerHeight - 12, cr.top + y * k) };
      }
    }
  }
  const lift = Math.max(120, Math.abs(start.x - end.x) * .35);
  const cp = { x: (start.x + end.x) / 2 + (start.x < end.x ? -60 : 60), y: Math.min(start.y, end.y) - lift };
  const at = t => ({ x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * cp.x + t * t * end.x, y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * cp.y + t * t * end.y });

  const layer = document.createElement('div');
  layer.className = 'flight';
  layer.innerHTML = `<svg><path fill="none" stroke="rgba(236,210,154,.85)" stroke-width="2.2" stroke-dasharray="7 7" stroke-linecap="round"/></svg><div class="plane">${ti('plane')}</div>`;
  document.body.appendChild(layer);
  const trail = layer.querySelector('path'), plane = layer.querySelector('.plane');
  const dur = 1250, t0 = performance.now(), pts = [];
  const ease = k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
  const step = now => {
    const k = Math.min(1, (now - t0) / dur), t = ease(k);
    const p = at(t), q = at(Math.min(1, t + .01));
    pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
    trail.setAttribute('d', 'M' + pts.join(' L'));
    const ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
    // Das Flugzeug-Symbol zeigt von sich aus nach rechts oben (-45°)
    plane.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${ang + 45}deg) scale(${1 + .35 * Math.sin(Math.PI * t)})`;
    if (k < 1) { requestAnimationFrame(step); return; }
    tileEl.classList.add('landing');
    layer.style.transition = 'opacity .3s'; layer.style.opacity = '0';
    setTimeout(() => { tileEl.classList.remove('landing'); layer.remove(); flying = false; done(); }, 330);
  };
  requestAnimationFrame(step);
}

// ---------- Von TikTok geteilt ----------
// Auf dem Handy erscheint der installierte Reiseplaner im „Teilen“-Menü von TikTok.
// Android übergibt dann Titel/Text/Link in der Adresse (siehe share_target im Manifest).
async function handleShare(p){
  const raw = ['url', 'text', 'title'].map(k => p.get(k)).filter(Boolean).join(' ');
  if (!raw) return;
  const link = (raw.match(/https?:\/\/[^\s]*tiktok\.com\/[^\s]*/i) || [])[0]?.replace(/[)\]}>.,!?]+$/, '');
  if (!link) {
    const txt = ['title', 'text', 'url'].map(k => p.get(k)).filter(Boolean).join('\n');
    if (await handleMapsShare(txt)) return;
    toast('Im geteilten Inhalt ist kein TikTok- oder Google-Maps-Link.', true); return;
  }
  pendingVideo = await tiktokMeta(link);
  renderPending();
  if (trips.length === 1) openTrip(trips[0].id);         // nur eine Reise: gleich dorthin
}

// ---------- 3-Spalten-Ansicht (großer Bildschirm) ----------
// Rechts neben der Karte steht dauerhaft „Wichtiges“; die Abschnitte werden dafür in die dritte Spalte umgehängt.
var cols3On = false;
const COLS3 = 'reiseplaner.cols3', COLS3_MIN = 1280;
const infoSecs = () => [...document.querySelectorAll('section[data-pane="info"]')];
function applyCols3(){
  const pref = localStorage.getItem(COLS3) === '1', want = pref && innerWidth >= COLS3_MIN;
  $('#colsBtn')?.classList.toggle('on', pref);
  $('#colsBtn')?.setAttribute('aria-pressed', pref);
  if (want === cols3On) return;
  cols3On = want;
  document.body.classList.toggle('cols3', want);
  const s3 = $('#side3'); s3.hidden = !want;
  if (want) {
    infoSecs().forEach(s => s3.appendChild(s));
    if (curPane === 'info') showPane('plan');
    if (state) renderInfo();
  } else {
    const anchor = $('#japanSec'); infoSecs().forEach(s => anchor.before(s));
  }
  setTimeout(() => map.invalidateSize(), 80);
}
$('#colsBtn').onclick = () => {
  const on = localStorage.getItem(COLS3) !== '1';
  localStorage.setItem(COLS3, on ? '1' : '0'); applyCols3();
  if (on && innerWidth < COLS3_MIN) toast(L2('Die 3-Spalten-Ansicht erscheint, sobald das Fenster breit genug ist (ab 1280 Pixel).', 'The 3-column view appears once the window is wide enough (1280 px or more).'));
  else toast(on ? L2('3-Spalten-Ansicht an', '3-column view on') : L2('3-Spalten-Ansicht aus', '3-column view off'));
};
$('#s3Close').onclick = () => { localStorage.setItem(COLS3, '0'); applyCols3(); };
addEventListener('resize', () => { clearTimeout(applyCols3.t); applyCols3.t = setTimeout(applyCols3, 150); });
applyCols3();

// ---------- Laufschrift für zu lange Namen ----------
// Gekürzte Texte („…“) laufen am PC beim Darüberfahren mit der Maus durch, am Handy (ohne Maus) von selbst.
// Technik: das Element wird per scrollLeft verschoben – kein Umbau der Seite nötig, auch Eingabefelder gehen.
const MQ = new Map();
let mqRaf = 0, mqLast = 0;
const mqTrunc = el => el && el.nodeType === 1 && el.scrollWidth > el.clientWidth + 2
  && (el.tagName === 'INPUT' ? /^(text|search|)$/.test(el.type) && document.activeElement !== el : MQ.has(el) || getComputedStyle(el).textOverflow === 'ellipsis');
function mqStart(el, auto){
  if (MQ.has(el)) return;
  const max = el.scrollWidth - el.clientWidth; if (max < 4) return;
  el.classList.add('mq-on');
  MQ.set(el, { pos: 0, dir: 1, wait: auto ? 1400 : 450, max, auto });
  if (!mqRaf) mqRaf = requestAnimationFrame(mqTick);
}
function mqStop(el){ if (!MQ.has(el)) return; MQ.delete(el); el.classList.remove('mq-on'); if (document.activeElement !== el) el.scrollLeft = 0; }
function mqTick(ts){
  const dt = mqLast ? Math.min(250, ts - mqLast) : 16; mqLast = ts;
  for (const [el, m] of MQ) {
    if (!el.isConnected || document.activeElement === el) { mqStop(el); continue; }
    if (m.wait > 0) { m.wait -= dt; continue; }
    m.pos += m.dir * dt * (m.dir > 0 ? 0.045 : 0.18);            // vorwärts 45 px/s, zurück schneller
    if (m.pos >= m.max) { m.pos = m.max; m.dir = -1; m.wait = 1300; }
    else if (m.pos <= 0) { m.pos = 0; m.dir = 1; m.wait = m.auto ? 2600 : 900; }
    el.scrollLeft = m.pos;
  }
  if (MQ.size) mqRaf = requestAnimationFrame(mqTick); else { mqRaf = 0; mqLast = 0; }
}
const canHover = matchMedia('(hover:hover) and (pointer:fine)').matches;
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (canHover) {
  document.addEventListener('mouseover', e => {
    let el = e.target;
    for (let i = 0; i < 4 && el && el !== document.body; i++, el = el.parentElement) {
      if (mqTrunc(el)) { const t = el; mqStart(t, false); t.addEventListener('mouseleave', () => mqStop(t), { once: true }); break; }
    }
  });
} else if (!calmMotion) {
  // Handy: alle 2,5 s nachsehen, welche gekürzten Texte gerade sichtbar sind
  let mqSel = '';
  const mqSelectors = () => {                       // alle CSS-Regeln mit „…“ einsammeln (einmal, sobald das CSS geladen ist)
    const sels = new Set(['.stop input.name']);
    for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; }
      for (const r of rules || []) if (r.style?.textOverflow === 'ellipsis' && r.selectorText) r.selectorText.split(',').forEach(x => sels.add(x.trim())); }
    return sels.size > 1 ? [...sels].filter(x => { try { document.querySelector(x); return true; } catch { return false; } }).join(',') : '';
  };
  setInterval(() => {
    if (!mqSel) { try { mqSel = mqSelectors(); } catch {} }
    if (!mqSel || document.visibilityState !== 'visible') return;
    const vh = innerHeight, seen = new Set();
    document.querySelectorAll(mqSel).forEach(el => {
      if (!el.offsetParent) return;
      const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh || !r.width) return;
      if (mqTrunc(el)) { seen.add(el); mqStart(el, true); }
    });
    for (const el of MQ.keys()) if (!seen.has(el)) mqStop(el);
  }, 2500);
}

// ---------- Start ----------
const sharedParams = new URLSearchParams(location.search);
const connectCode = /^#connect=([\w-]+)$/.exec(location.hash)?.[1];
try { history.replaceState({}, '', location.pathname); } catch {}   // geteilte Parameter aus der Adresse nehmen
renderHome();
renderSyncState();
initGlobe();
initImageVersions().then(() => scheduleSync(500));
handleShare(sharedParams);
handleShortcut(sharedParams.get('go'));
if (connectCode) setTimeout(() => handleConnect(connectCode), 400);

// Offline-Fähigkeit und Installation
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ---------- Neue Fassung erkennen ----------
// Die Versionsnummer steht im Service Worker (CACHE 'reiseplaner-vNN'). Kommt die App aus dem Hintergrund zurück
// (oder alle 30 Minuten), fragt sie online nach. Ist dort eine neuere Fassung, erscheint ein Hinweis zum Neuladen.
// APP_VER steht ganz oben in app.js
let updLast = 0, updShown = 0;
async function checkUpdate(manual){
  if (!location.protocol.startsWith('http') && !manual) return;
  if (!manual && Date.now() - updLast < 60e3) return;
  updLast = Date.now();
  try {
    const base = location.protocol.startsWith('http') ? '' : APP_URL;
    const txt = await (await fetch(`${base}sw.js?x=${Date.now()}`, { cache: 'no-store' })).text();
    const v = +(/reiseplaner-v(\d+)/.exec(txt) || [])[1];
    if (v > APP_VER) showUpdate(v);
    else if (manual) toast(L2(`Du hast die neueste Fassung (${APP_VER}).`, `You have the latest version (${APP_VER}).`));
    if (location.protocol.startsWith('http')) navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
  } catch { if (manual) toast(L2('Keine Verbindung – später noch einmal versuchen.', 'No connection – please try again later.'), true); }
}
function showUpdate(v){
  if (updShown >= v) return; updShown = v;
  let bar = $('#updBar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'updBar'; bar.setAttribute('role', 'status'); document.body.appendChild(bar); }
  const file = location.protocol === 'file:';
  bar.innerHTML = `${ti('sparkles')}<span>${file ? L2(`Online gibt es Fassung ${v}. Die PC-Datei bitte neu erstellen lassen.`, `Version ${v} is online. Please get a new PC file.`) : L2(`Neue Fassung ${v} ist da.`, `New version ${v} is available.`)}</span>`
    + (file ? '' : `<button type="button" class="primary" id="updGo">${ti('refresh')}${L2('Jetzt neu laden', 'Reload now')}</button>`)
    + `<button type="button" class="x" id="updX" aria-label="${L2('Später', 'Later')}" title="${L2('Später', 'Later')}">${ti('x')}</button>`;
  bar.hidden = false;
  $('#updX').onclick = () => { bar.hidden = true; };
  $('#updGo')?.addEventListener('click', async () => {
    $('#updGo').disabled = true;
    if (typeof ntEdit !== 'undefined' && ntEdit && ntDirty) try { saveNote(); } catch {}
    try { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); } catch {}
    location.reload();
  });
}
$('#updCheck').onclick = () => checkUpdate(true);
$('#hmUpd').onclick = () => { $('#homeMenu').hidden = true; $('#homeMenuBtn')?.setAttribute('aria-expanded', 'false'); checkUpdate(true); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
addEventListener('focus', () => checkUpdate());
setInterval(() => { if (document.visibilityState === 'visible') checkUpdate(); }, 30 * 60e3);
setTimeout(() => checkUpdate(), 4000);
