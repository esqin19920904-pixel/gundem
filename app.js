/* Gündəm v1.1 — şəxsi köməkçi
   Bölmələr: Bu gün · Tapşırıq · Siyahı (alış-veriş) · Radar (tarixlər) · Səs düyməsi */
(function () {
'use strict';

// ───────────────────────── Yaddaş ─────────────────────────
const KEY = 'gundem_v1';
const DEF = () => ({
  tasks: [], shop: [], freq: {}, radar: [],
  settings: { name: 'Lələ', ai: true, lang: 'az-AZ' }
});
let S = load();
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && typeof d === 'object') return merge(d);
  } catch (e) {}
  return DEF();
}
function merge(d) {
  const base = DEF();
  return {
    tasks: Array.isArray(d.tasks) ? d.tasks : [],
    shop: Array.isArray(d.shop) ? d.shop : [],
    radar: Array.isArray(d.radar) ? d.radar : [],
    freq: d.freq && typeof d.freq === 'object' && !Array.isArray(d.freq) ? d.freq : {},
    settings: Object.assign(base.settings, d.settings && typeof d.settings === 'object' ? d.settings : {})
  };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Yaddaşa yazılmadı'); } }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ───────────────────────── Tarix köməkçiləri ─────────────────────────
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMonths = (d, n) => { const x = new Date(d); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
const todayYmd = () => ymd(new Date());
const daysLeft = s => Math.round((parseYmd(s) - parseYmd(todayYmd())) / 86400000);
const AYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
const GUNLER = ['Bazar', 'Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə'];
function niceDate(s) {
  if (!s) return '';
  const n = daysLeft(s);
  if (n === 0) return 'Bu gün';
  if (n === 1) return 'Sabah';
  if (n === -1) return 'Dünən';
  if (n === 2) return 'Birisi gün';
  const d = parseYmd(s);
  const t = d.getDate() + ' ' + AYLAR[d.getMonth()];
  return (n > 2 && n < 7) ? GUNLER[d.getDay()] + ', ' + t : t + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '');
}
function nextRepeat(s, rep) {
  const d = parseYmd(s);
  if (rep === 'daily') return ymd(addDays(d, 1));
  if (rep === 'weekly') return ymd(addDays(d, 7));
  if (rep === 'monthly') return ymd(addMonths(d, 1));
  if (rep === 'yearly') return ymd(addMonths(d, 12));
  return s;
}
const REP = { '': 'Təkrar yox', daily: 'Hər gün', weekly: 'Hər həftə', monthly: 'Hər ay', yearly: 'Hər il' };

// ───────────────────────── Yerli dil təhlilçisi (oflayn) ─────────────────────────
const L = '\\p{L}';
const rx = (src, f = '') => new RegExp(src, 'u' + f);
const SUF = '(?:a|ə|ya|yə|da|də|dan|dən|kı|ki|ı|i|u|ü|nı|ni|na|nə)?';

const RADAR_TYPES = {
  sened: { ic: '🪪', ad: 'Sənəd' }, sigorta: { ic: '🛡️', ad: 'Sığorta' }, zemanet: { ic: '🧾', ad: 'Zəmanət' },
  abune: { ic: '🔁', ad: 'Abunəlik' }, odenis: { ic: '💳', ad: 'Ödəniş' }, diger: { ic: '📌', ad: 'Digər' }
};

function extractWhen(input, now) {
  let s = ' ' + input + ' ';
  let date = null, hh = null, mm = 0, period = null, repeat = '';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const cut = re => { const m = s.match(re); if (m) s = s.replace(re, ' '); return m; };
  const B = `(?<!${L})`, E = `(?!${L})`;
  let m;

  // təkrar
  if (cut(rx(`${B}hər gün${E}`))) repeat = 'daily';
  else if (cut(rx(`${B}hər həftə${E}`))) repeat = 'weekly';
  else if (cut(rx(`${B}hər ay${E}`))) repeat = 'monthly';
  else if (cut(rx(`${B}hər il${E}`))) repeat = 'yearly';

  // saat
  if ((m = cut(rx(`${B}saat\\s*(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*-?\\s*(?:radə|da|də|a|ə|ya|yə|dan|dən|ta|tə))?${E}`)))) { hh = +m[1]; mm = m[2] ? +m[2] : 0; }
  else if ((m = cut(rx(`${B}(\\d{1,2}):(\\d{2})(?:\\s*-?\\s*(?:da|də|a|ə|dan|dən))?${E}`)))) { hh = +m[1]; mm = +m[2]; }

  // günün vaxtı
  if (cut(rx(`${B}bu axşam${E}`))) { date = today; period = 'axsam'; }
  if (cut(rx(`${B}bu səhər${E}`))) { date = today; period = 'seher'; }
  if (cut(rx(`${B}səhər${SUF}${E}`))) period = 'seher';
  else if (cut(rx(`${B}günorta${SUF}${E}`))) period = 'gunorta';
  else if (cut(rx(`${B}axşam${SUF}${E}`))) period = 'axsam';
  else if (cut(rx(`${B}gecə${SUF}${E}`))) period = 'gece';

  // gün
  if (cut(rx(`${B}(?:birisi gün|o biri gün|birigün|birisigün)${SUF}${E}`))) date = addDays(today, 2);
  else if (cut(rx(`${B}(?:bu gün|bugün)${SUF}${E}`))) date = today;
  else if (cut(rx(`${B}sabah${SUF}${E}`))) date = addDays(today, 1);
  else if ((m = cut(rx(`${B}(\\d{1,3}) gün(?:dən)? sonra${E}`)))) date = addDays(today, +m[1]);
  else if (cut(rx(`${B}(?:bir həftə sonra|gələn həftə)${E}`))) date = addDays(today, 7);
  else if (cut(rx(`${B}(?:bir ay sonra|gələn ay)${E}`))) date = addMonths(today, 1);
  else if ((m = cut(rx(`${B}(\\d{1,2})\\s*(${AYLAR.join('|')})${L}*${E}`)))) {
    date = new Date(today.getFullYear(), AYLAR.indexOf(m[2]), +m[1]);
    if (date < today) date.setFullYear(date.getFullYear() + 1);
  }
  else if ((m = cut(rx(`${B}(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{2,4}))?${E}`)))) {
    let y = m[3] ? +m[3] : today.getFullYear(); if (y < 100) y += 2000;
    date = new Date(y, +m[2] - 1, +m[1]);
    if (!m[3] && date < today) date.setFullYear(date.getFullYear() + 1);
  }
  else if ((m = cut(rx(`${B}ayın (\\d{1,2})(?:\\s*-?\\s*(?:i|ı|u|ü|si|sı|də|da|nə|na|ində|ında))?${E}`)))) {
    date = new Date(today.getFullYear(), today.getMonth(), +m[1]);
    if (date < today) date = addMonths(date, 1);
  }
  else {
    const W = [['bazar ertəsi', 1], ['çərşənbə axşamı', 2], ['cümə axşamı', 4], ['çərşənbə', 3], ['cümə', 5], ['şənbə', 6], ['bazar', 0]];
    for (const [w, n] of W) {
      if (cut(rx(`${B}${w}(?: günü)?${SUF}${E}`))) {
        let diff = (n - today.getDay() + 7) % 7; if (diff === 0) diff = 7;
        date = addDays(today, diff); break;
      }
    }
  }

  // saatı tamamla
  let time = null;
  if (hh !== null && hh <= 23 && mm <= 59) {
    if ((period === 'axsam' || period === 'gunorta') && hh < 12) hh += 12;
    else if (period === 'gece' && hh >= 6 && hh < 12) hh += 12;
    else if (!period && hh >= 1 && hh <= 7) hh += 12; // "saat 3" adətən 15:00
    time = pad(hh) + ':' + pad(mm);
  } else if (period) {
    time = { seher: '09:00', gunorta: '13:00', axsam: '19:00', gece: '22:00' }[period];
  }
  if (time && !date) {
    const [h, mi] = time.split(':').map(Number);
    date = (h * 60 + mi > now.getHours() * 60 + now.getMinutes()) ? today : addDays(today, 1);
  }
  return { date: date ? ymd(date) : null, time, repeat, rest: s.replace(/\s+/g, ' ').trim(), explicitTime: hh !== null };
}

function cleanTitle(t) {
  t = String(t || '')
    .replace(rx(`(^|\\s)-\\s*(?:u|ü|i|ı|si|sı|su|sü|da|də|a|ə|ya|yə|nı|ni|na|nə|dan|dən)(?=\\s|$)`, 'g'), ' ')
    .replace(rx(`^(?:u|ü|ı|si|sı|da|də|ya|yə)\\s+`), '');
  t = t.replace(/^[\s,.;:–-]+|[\s,.;:–-]+$/g, '').replace(rx(`^(?:və|həm|sonra|bir də|həmçinin)\\s+`), '').replace(/\s+/g, ' ').trim();
  return t ? t.charAt(0).toLocaleUpperCase('az') + t.slice(1) : '';
}

function parseLocal(text, now = new Date()) {
  const low = text.toLocaleLowerCase('az');
  const segs = low.split(rx(`[,;\\n!?]+|\\.(?!\\d)|\\s+(?:və|sonra|həmçinin|bir də|həm də)\\s+`)).map(x => x && x.trim()).filter(Boolean);
  const out = [];
  for (const seg of segs) {
    const w = extractWhen(seg, now);
    let rest = w.rest;
    let amount = null;
    const am = rest.match(rx(`(\\d+(?:[.,]\\d+)?)\\s*(?:manat|azn|₼)${L}*`));
    if (am) amount = parseFloat(am[1].replace(',', '.'));
    let kind = 'task', rtype = null;
    if (/vəsiqə|pasport|sürücülük|sənəd/u.test(rest)) rtype = 'sened';
    else if (/sığorta/u.test(rest)) rtype = 'sigorta';
    else if (/zəmanət/u.test(rest)) rtype = 'zemanet';
    else if (/abunə|netflix|youtube|spotify/u.test(rest)) rtype = 'abune';
    else if (/ödə|ödəniş|haqqı|kommunal|işıq pulu|qaz pulu|su pulu|internet pulu|kredit|kirayə/u.test(rest) && (w.date || w.repeat || amount)) rtype = 'odenis';
    if (rtype) kind = 'radar';
    else {
      const shopRe = rx(`(?:^|\\s)(al|alım|alaq|almaq|alınsın|alınacaq|bitib|qurtarıb|bitmək üzrədir|lazımdır|almaq lazımdır)$`);
      if (shopRe.test(rest) && !w.explicitTime) {
        kind = 'shop';
        rest = rest.replace(shopRe, '').trim();
      }
    }
    if (kind === 'radar') rest = rest.replace(rx(`\\d+(?:[.,]\\d+)?\\s*(?:manat|azn|₼)${L}*`), ' ').replace(rx(`\\s(?:ödə|ödənməlidir|ödəniş et|bitir|bitəcək|qurtarır)$`), '').trim();
    const title = cleanTitle(rest);
    if (!title) continue;
    out.push({ kind, title, date: w.date, time: kind === 'shop' ? null : w.time, repeat: w.repeat, amount, rtype });
  }
  // "çörək, süd al" → çörək də siyahıya
  for (let i = out.length - 2; i >= 0; i--) {
    const a = out[i], b = out[i + 1];
    if (b.kind === 'shop' && a.kind === 'task' && !a.date && !a.time && !a.amount && a.title.split(' ').length <= 3) a.kind = 'shop';
  }
  return out;
}

function sanitize(items) {
  if (!Array.isArray(items)) return null;
  const ok = [];
  for (const it of items) {
    if (!it || typeof it.title !== 'string' || !it.title.trim()) continue;
    const kind = ['task', 'shop', 'radar'].includes(it.kind) ? it.kind : 'task';
    const date = /^\d{4}-\d{2}-\d{2}$/.test(it.date || '') ? it.date : null;
    const time = /^\d{2}:\d{2}$/.test(it.time || '') ? it.time : null;
    const repeat = ['daily', 'weekly', 'monthly', 'yearly'].includes(it.repeat) ? it.repeat : '';
    const amount = isFinite(parseFloat(it.amount)) ? parseFloat(it.amount) : null;
    const rtype = RADAR_TYPES[it.rtype] ? it.rtype : (kind === 'radar' ? 'diger' : null);
    ok.push({ kind, title: cleanTitle(it.title.slice(0, 140)), date, time: kind === 'shop' ? null : time, repeat, amount, rtype });
  }
  return ok.length ? ok : null;
}

async function parseAI(text) {
  if (!S.settings.ai || !navigator.onLine || location.protocol === 'file:') return null;
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 12000);
  try {
    const now = new Date();
    const r = await fetch('/api/parse', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl.signal,
      body: JSON.stringify({ text, today: todayYmd(), weekday: GUNLER[now.getDay()], time: pad(now.getHours()) + ':' + pad(now.getMinutes()) })
    });
    if (!r.ok) return null;
    const j = await r.json();
    return sanitize(j.items);
  } catch (e) { return null; } finally { clearTimeout(tm); }
}

// ───────────────────────── Əməliyyatlar ─────────────────────────
function addTask(o) { S.tasks.push({ id: uid(), title: o.title, date: o.date || null, time: o.time || null, repeat: o.repeat || '', amount: o.amount || null, done: false, notified: false, created: Date.now() }); }
function addShop(name) {
  name = cleanTitle(name); if (!name) return;
  const k = name.toLocaleLowerCase('az');
  S.freq[k] = (S.freq[k] || 0) + 1;
  if (S.shop.some(x => !x.done && x.name.toLocaleLowerCase('az') === k)) return;
  const old = S.shop.find(x => x.done && x.name.toLocaleLowerCase('az') === k);
  if (old) { old.done = false; return; }
  S.shop.push({ id: uid(), name, done: false, created: Date.now() });
}
function addRadar(o) {
  S.radar.push({ id: uid(), title: o.title, type: o.rtype || o.type || 'diger', date: o.date || todayYmd(), amount: o.amount || null,
    repeat: o.repeat || '', alertDays: o.alertDays != null ? o.alertDays : defAlert(o.rtype || o.type), notifiedDay: null, done: false, created: Date.now() });
}
const defAlert = t => (t === 'sened' || t === 'sigorta' || t === 'zemanet') ? 30 : 3;
function createItems(items) {
  let n = 0;
  for (const it of items) {
    if (it.kind === 'shop') addShop(it.title);
    else if (it.kind === 'radar') addRadar(it);
    else addTask(it);
    n++;
  }
  save(); render(); toast(n + ' şey yaradıldı ✓');
}

// ───────────────────────── Görünüş ─────────────────────────
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let tab = 'home';

function header() {
  const h = new Date().getHours();
  const g = h < 5 ? 'Gecəniz xeyrə' : h < 12 ? 'Sabahınız xeyir' : h < 18 ? 'Günortanız xeyir' : 'Axşamınız xeyir';
  $('#hello').textContent = g + ', ' + (S.settings.name || '') ;
  const d = new Date();
  $('#today').textContent = GUNLER[d.getDay()] + ', ' + d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + d.getFullYear();
}

function taskMeta(t) {
  const p = [];
  if (t.date) {
    const n = daysLeft(t.date);
    const cls = t.done ? '' : n < 0 ? 'b-red' : n === 0 ? 'b-acc' : '';
    p.push(`<span class="badge ${cls}">${esc(niceDate(t.date))}${t.time ? ' · ' + t.time : ''}</span>`);
  } else if (t.time) p.push(`<span class="badge">${t.time}</span>`);
  if (t.repeat) p.push(`<span class="badge b-blu">🔁 ${REP[t.repeat]}</span>`);
  if (t.repeat && t.lastDone) p.push(`<span class="badge b-grn">✓ son: ${esc(niceDate(t.lastDone))}</span>`);
  if (t.amount) p.push(`<span class="badge b-grn">${t.amount} ₼</span>`);
  return p.join('');
}
function taskRow(t) {
  return `<div class="row ${t.done ? 'done' : ''}">
    <button class="chk" data-act="tdone" data-id="${t.id}">${t.done ? '✓' : ''}</button>
    <div class="main" data-act="tedit" data-id="${t.id}"><div class="t">${esc(t.title)}</div>${taskMeta(t) ? `<div class="s">${taskMeta(t)}</div>` : ''}</div>
  </div>`;
}
function radarBadge(r) {
  const n = daysLeft(r.date);
  if (n < 0) return `<span class="badge b-red">${-n} gün keçib</span>`;
  if (n === 0) return `<span class="badge b-red">Bu gün</span>`;
  if (n <= r.alertDays) return `<span class="badge b-org">${n} gün qalıb</span>`;
  return `<span class="badge">${n} gün qalıb</span>`;
}
function radarRow(r) {
  const T = RADAR_TYPES[r.type] || RADAR_TYPES.diger;
  return `<div class="row">
    <div style="font-size:26px">${T.ic}</div>
    <div class="main" data-act="redit" data-id="${r.id}">
      <div class="t">${esc(r.title)}</div>
      <div class="s">${radarBadge(r)}<span class="badge">${esc(niceDate(r.date))}</span>${r.amount ? `<span class="badge b-grn">${r.amount} ₼</span>` : ''}${r.repeat ? `<span class="badge b-blu">🔁 ${REP[r.repeat]}</span>` : ''}</div>
    </div>
    <button class="btn sec" style="padding:8px 12px;min-height:40px;font-size:14px" data-act="rpay" data-id="${r.id}">${r.repeat ? 'Ödədim' : 'Bitdi'}</button>
  </div>`;
}
function shopRow(x) {
  return `<div class="row ${x.done ? 'done' : ''}">
    <button class="chk" data-act="sdone" data-id="${x.id}">${x.done ? '✓' : ''}</button>
    <div class="main" data-act="sdone" data-id="${x.id}"><div class="t">${esc(x.name)}</div></div>
    <button class="more" data-act="sdel" data-id="${x.id}">✕</button>
  </div>`;
}
const card = (rows, empty) => `<div class="card">${rows.length ? rows.join('') : `<div class="empty">${empty}</div>`}</div>`;
function moneyDue(days) {
  const lim = ymd(addDays(new Date(), days)), td = todayYmd();
  let sum = 0, late = 0, n = 0;
  for (const r of S.radar) if (!r.done && r.amount && r.date <= lim) { sum += r.amount; n++; if (r.date < td) late += r.amount; }
  for (const t of S.tasks) if (!t.done && t.amount && t.date && t.date <= lim) { sum += t.amount; n++; if (t.date < td) late += t.amount; }
  return { sum: Math.round(sum * 100) / 100, late: Math.round(late * 100) / 100, n };
}
function moneyCard() {
  const d = new Date(); const eom = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate();
  const w = moneyDue(7), mo = moneyDue(eom), m30 = moneyDue(30);
  if (!m30.n) return '';
  return `<div class="money">
    <div><span>7 gün</span><b>${w.sum} ₼</b></div>
    <div><span>Ay sonuna qədər</span><b>${mo.sum} ₼</b></div>
    <div><span>30 gün</span><b>${m30.sum} ₼</b></div>
    ${m30.late ? `<div class="late"><span>Gecikmiş</span><b>${m30.late} ₼</b></div>` : ''}
  </div>`;
}
const sortTasks = (a, b) => ((a.date || '9999') + (a.time || '99')).localeCompare((b.date || '9999') + (b.time || '99'));

function viewHome() {
  const td = todayYmd();
  const open = S.tasks.filter(t => !t.done);
  const late = open.filter(t => t.date && t.date < td).sort(sortTasks);
  const now = open.filter(t => t.date === td).sort(sortTasks);
  const radarLate = S.radar.filter(r => !r.done && daysLeft(r.date) < 0);
  const radarSoon = S.radar.filter(r => !r.done && daysLeft(r.date) >= 0 && daysLeft(r.date) <= Math.max(7, r.alertDays)).sort((a, b) => a.date.localeCompare(b.date));
  const shop = S.shop.filter(x => !x.done);
  const tomorrow = open.filter(t => t.date === ymd(addDays(new Date(), 1))).sort(sortTasks);
  let h = `<div class="stats">
    <div class="stat ${late.length + radarLate.length ? 'warn' : ''}"><b>${late.length + radarLate.length}</b><span>Gecikmiş</span></div>
    <div class="stat"><b>${now.length}</b><span>Bu gün</span></div>
    <div class="stat"><b>${shop.length}</b><span>Alınacaq</span></div>
  </div>`;
  const mc = moneyCard(); if (mc) h += `<h2>💰 Ödəniləcək</h2>` + mc;
  if (late.length || radarLate.length) h += `<h2 class="danger">⚠️ Gecikmiş</h2>` + card([...late.map(taskRow), ...radarLate.map(radarRow)], '');
  h += `<h2>Bu gün<span class="cnt">${now.length || ''}</span></h2>` + card(now.map(taskRow), 'Bu gün üçün iş yoxdur. 🎙️ basıb danış.');
  if (radarSoon.length) h += `<h2>📡 Yaxınlaşan tarixlər</h2>` + card(radarSoon.map(radarRow), '');
  if (tomorrow.length) h += `<h2>Sabah</h2>` + card(tomorrow.map(taskRow), '');
  if (shop.length) h += `<h2>🛒 Alınacaq<span class="cnt">${shop.length}</span></h2>` + card(shop.slice(0, 6).map(shopRow), '') + (shop.length > 6 ? `<button class="btn sec wide" data-act="go" data-tab="shop">Hamısı (${shop.length})</button>` : '');
  return h;
}

function viewTasks() {
  const td = todayYmd(), tm = ymd(addDays(new Date(), 1));
  const open = S.tasks.filter(t => !t.done).sort(sortTasks);
  const groups = [
    ['⚠️ Gecikmiş', open.filter(t => t.date && t.date < td)],
    ['Bu gün', open.filter(t => t.date === td)],
    ['Sabah', open.filter(t => t.date === tm)],
    ['Sonra', open.filter(t => t.date && t.date > tm)],
    ['Tarixsiz', open.filter(t => !t.date)]
  ];
  let h = `<div class="addbar"><input id="qTask" placeholder="Məs: sabah saat 5-də ustaya zəng" enterkeyhint="done"><button class="btn" data-act="qtask">+</button></div>`;
  let any = false;
  for (const [name, list] of groups) if (list.length) { any = true; h += `<h2>${name}<span class="cnt">${list.length}</span></h2>` + card(list.map(taskRow), ''); }
  if (!any) h += card([], 'Tapşırıq yoxdur 🎉');
  const done = S.tasks.filter(t => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).slice(0, 15);
  if (done.length) h += `<h2>Bitənlər</h2>` + card(done.map(taskRow), '') + `<button class="btn sec wide" data-act="tclear">Bitənləri təmizlə</button>`;
  return h;
}

function viewShop() {
  const open = S.shop.filter(x => !x.done), done = S.shop.filter(x => x.done);
  const inList = new Set(open.map(x => x.name.toLocaleLowerCase('az')));
  const freq = Object.entries(S.freq).filter(([k]) => !inList.has(k)).sort((a, b) => b[1] - a[1]).slice(0, 14);
  let h = `<div class="addbar"><input id="qShop" placeholder="Nə almaq lazımdır?" enterkeyhint="done"><button class="btn" data-act="qshop">+</button></div>`;
  if (freq.length) h += `<h2>Bitmək üzrədir? — tez əlavə et</h2><div class="chips">${freq.map(([k]) => `<button class="chip" data-act="sfreq" data-name="${esc(k)}">+ ${esc(cleanTitle(k))}</button>`).join('')}</div>`;
  h += `<h2>Alınacaq<span class="cnt">${open.length || ''}</span></h2>` + card(open.map(shopRow), 'Siyahı boşdur');
  if (open.length) h += `<button class="btn sec wide" data-act="sshare">📤 WhatsApp-a göndər</button>`;
  if (done.length) h += `<h2>Alındı</h2>` + card(done.map(shopRow), '') + `<button class="btn sec wide" data-act="sclear">Alınanları təmizlə</button>`;
  return h;
}

function viewRadar() {
  const list = S.radar.filter(r => !r.done).sort((a, b) => a.date.localeCompare(b.date));
  let h = moneyCard() + `<button class="btn wide" data-act="radd" style="margin-top:8px">+ Yeni tarix əlavə et</button>`;
  h += `<p class="small" style="margin:10px 4px">Ödənişlər, abunəliklər, sənəd və zəmanət müddətləri. Vaxtı yaxınlaşanda xəbər verir.</p>`;
  h += card(list.map(radarRow), 'Hələ heç nə yoxdur.<br>Məs: "hər ay ayın 10-u internet pulu 25 manat"');
  const done = S.radar.filter(r => r.done);
  if (done.length) h += `<h2>Bitmiş</h2>` + card(done.map(r => `<div class="row done"><div class="main" data-act="redit" data-id="${r.id}"><div class="t">${esc(r.title)}</div></div></div>`), '');
  return h;
}

function render() {
  header();
  const sq = document.getElementById('fSearch'); if (sq) runSearch(sq.value);
  const v = { home: viewHome, tasks: viewTasks, shop: viewShop, radar: viewRadar }[tab]();
  $('#main').innerHTML = v;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}

// ───────────────────────── Pəncərələr ─────────────────────────
function openSheet(html) { $('#sheetBox').innerHTML = html; $('#sheet').classList.remove('hidden'); }
function closeSheet() { $('#sheet').classList.add('hidden'); $('#sheetBox').innerHTML = ''; stopRec(); }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 2600); }
const repSelect = v => `<select id="fRep">${Object.entries(REP).map(([k, n]) => `<option value="${k}" ${k === (v || '') ? 'selected' : ''}>${n}</option>`).join('')}</select>`;

function taskForm(id) {
  const t = S.tasks.find(x => x.id === id) || { title: '', date: '', time: '', repeat: '', amount: '' };
  openSheet(`<h3>${id ? 'Tapşırıq' : 'Yeni tapşırıq'}</h3>
    <div class="field"><label>Nə etmək lazımdır</label><input id="fTitle" value="${esc(t.title)}"></div>
    <div class="grid2"><div class="field"><label>Tarix</label><input type="date" id="fDate" value="${t.date || ''}"></div>
    <div class="field"><label>Saat</label><input type="time" id="fTime" value="${t.time || ''}"></div></div>
    <div class="grid2"><div class="field"><label>Təkrar</label>${repSelect(t.repeat)}</div>
    <div class="field"><label>Məbləğ (₼)</label><input type="number" inputmode="decimal" id="fAmt" value="${t.amount || ''}"></div></div>
    <div class="btns">${id ? `<button class="btn red" data-act="tdel" data-id="${id}">Sil</button>` : ''}<button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="tsave" data-id="${id || ''}">Yadda saxla</button></div>`);
}
function radarForm(id) {
  const r = S.radar.find(x => x.id === id) || { title: '', type: 'odenis', date: todayYmd(), amount: '', repeat: 'monthly', alertDays: 3 };
  openSheet(`<h3>${id ? 'Tarix' : 'Yeni tarix'}</h3>
    <div class="field"><label>Növ</label><div class="chips" id="fType">${Object.entries(RADAR_TYPES).map(([k, v]) => `<button class="chip ${k === r.type ? 'on' : ''}" data-act="rtype" data-type="${k}">${v.ic} ${v.ad}</button>`).join('')}</div></div>
    <div class="field"><label>Adı</label><input id="fTitle" value="${esc(r.title)}" placeholder="Məs: İnternet, Pasport, Telefon zəmanəti"></div>
    <div class="grid2"><div class="field"><label>Son tarix</label><input type="date" id="fDate" value="${r.date}"></div>
    <div class="field"><label>Məbləğ (₼)</label><input type="number" inputmode="decimal" id="fAmt" value="${r.amount || ''}"></div></div>
    <div class="grid2"><div class="field"><label>Təkrar</label>${repSelect(r.repeat)}</div>
    <div class="field"><label>Neçə gün əvvəl xəbər</label><input type="number" inputmode="numeric" id="fAlert" value="${r.alertDays}"></div></div>
    <div class="btns">${id ? `<button class="btn red" data-act="rdel" data-id="${id}">Sil</button>` : ''}<button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="rsave" data-id="${id || ''}">Yadda saxla</button></div>`);
}
function settingsForm() {
  const st = S.settings;
  const perm = ('Notification' in window) ? Notification.permission : 'yox';
  openSheet(`<h3>Ayarlar</h3>
    <div class="field"><label>Adın (salamlamada)</label><input id="fName" value="${esc(st.name)}"></div>
    <div class="field"><label>Səs tanıma dili</label><select id="fLang">${[['az-AZ', 'Azərbaycan'], ['tr-TR', 'Türk'], ['ru-RU', 'Rus']].map(([k, n]) => `<option value="${k}" ${k === st.lang ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="field"><label>Süni zəka ilə təhlil</label><div class="chips"><button class="chip ${st.ai ? 'on' : ''}" data-act="aion">Açıq</button><button class="chip ${!st.ai ? 'on' : ''}" data-act="aioff">Bağlı (yalnız oflayn)</button></div>
      <div class="small" id="aiState">AI yoxlanılmayıb</div><button class="btn sec" data-act="aitest" style="margin-top:6px">AI bağlantısını yoxla</button></div>
    <div class="field"><label>Bildirişlər</label><div class="small">Vəziyyət: ${perm === 'granted' ? 'açıq ✓' : perm === 'denied' ? 'bloklanıb (telefon ayarlarından aç)' : perm === 'yox' ? 'dəstəklənmir' : 'bağlı'}</div>
      ${perm !== 'granted' && perm !== 'yox' ? `<button class="btn sec" data-act="notif" style="margin-top:6px">Bildirişləri aç</button>` : ''}</div>
    <div class="field"><label>Ehtiyat nüsxə</label><div class="btns" style="margin-top:0"><button class="btn sec" data-act="export">⬇️ Yüklə</button><button class="btn sec" data-act="import">⬆️ Bərpa et</button></div><input type="file" id="fImport" accept="application/json,.json" class="hidden"></div>
    <div class="field"><button class="btn red wide" data-act="wipe" id="btnWipe">Bütün məlumatı sil</button></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="ssave">Yadda saxla</button></div>
    <p class="small" style="text-align:center">Gündəm v1.1</p>`);
}

// ───────────────────────── Səs ─────────────────────────
let rec = null, recOn = false, pending = [], heardText = '';
function micSheet(prefill = '') {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  openSheet(`<h3>🎙️ Danış və ya yaz</h3>
    <div class="rec-live" id="recLive">${SR ? 'Dinləyirəm…' : 'Bu brauzerdə səs tanıma yoxdur — yaz'}</div>
    <div class="field"><textarea id="fSpeech" rows="3" placeholder="Məs: sabah saat 3-də bankda ol, çörək və süd al, hər ay ayın 10-u internet pulu 25 manat">${esc(prefill)}</textarea></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button>${SR ? `<button class="btn sec" data-act="reclisten">🎙️ Yenidən</button>` : ''}<button class="btn" data-act="analyze">Təhlil et</button></div>
    <div id="prevBox"></div>`);
  if (SR && !prefill) startRec(SR);
}
function startRec(SR) {
  stopRec();
  try {
    rec = new SR(); rec.lang = S.settings.lang || 'az-AZ'; rec.interimResults = true; rec.continuous = false;
    let finalTxt = '';
    rec.onresult = e => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalTxt += e.results[i][0].transcript + ' ';
        else interim += e.results[i][0].transcript;
      }
      const ta = $('#fSpeech'); if (ta) ta.value = (finalTxt + interim).trim();
      const lv = $('#recLive'); if (lv) lv.textContent = (finalTxt + interim).trim() || 'Dinləyirəm…';
    };
    rec.onerror = e => { const lv = $('#recLive'); if (lv) lv.textContent = e.error === 'not-allowed' ? 'Mikrofona icazə verilmədi' : e.error === 'no-speech' ? 'Səs eşidilmədi — yenidən bas' : 'Səs xətası: ' + e.error; };
    rec.onend = () => {
      recOn = false; $('#btnMic').classList.remove('rec');
      const ta = $('#fSpeech');
      if (ta && ta.value.trim() && !$('#prevBox').innerHTML) analyze();
    };
    rec.start(); recOn = true; $('#btnMic').classList.add('rec');
  } catch (e) { const lv = $('#recLive'); if (lv) lv.textContent = 'Səs tanıma başlamadı — yaz'; }
}
function stopRec() { if (rec && recOn) { try { rec.stop(); } catch (e) {} } recOn = false; const m = $('#btnMic'); if (m) m.classList.remove('rec'); }

async function analyze() {
  const ta = $('#fSpeech'); if (!ta) return;
  const text = ta.value.trim(); if (!text) { toast('Əvvəl danış və ya yaz'); return; }
  heardText = text;
  $('#prevBox').innerHTML = `<div class="empty">Təhlil edilir…</div>`;
  let items = await parseAI(text), src = 'AI';
  if (!items) { items = parseLocal(text); src = 'oflayn'; }
  pending = items;
  renderPreview(src);
}
const KIND = { task: ['✅', 'Tapşırıq'], shop: ['🛒', 'Alış-veriş'], radar: ['📡', 'Radar'] };
function renderPreview(src) {
  const box = $('#prevBox'); if (!box) return;
  if (!pending.length) { box.innerHTML = `<div class="empty">Heç nə tapılmadı — başqa cür de</div>`; return; }
  box.innerHTML = `<h2 style="margin-top:14px">Bunları yaradım? <span class="small">(${src})</span></h2>` +
    pending.map((it, i) => `<div class="prev">
      <button class="ic" data-act="pkind" data-i="${i}" title="Növü dəyiş">${KIND[it.kind][0]}</button>
      <div class="main">
        <input class="pin" data-pi="${i}" data-pf="title" value="${esc(it.title)}">
        <div class="prow">
          <button class="kind" data-act="pkind" data-i="${i}">${KIND[it.kind][1]}${it.kind === 'radar' ? ' · ' + (RADAR_TYPES[it.rtype] || RADAR_TYPES.diger).ad : ''} ▾</button>
          ${it.repeat ? `<span class="badge b-blu">🔁 ${REP[it.repeat]}</span>` : ''}
        </div>
        ${it.kind === 'shop' ? '' : `<div class="prow dt">
          <input type="date" data-pi="${i}" data-pf="date" value="${it.date || ''}">
          ${it.kind === 'task' ? `<input type="time" data-pi="${i}" data-pf="time" value="${it.time || ''}">` : ''}
          <input type="number" inputmode="decimal" placeholder="Məbləğ ₼" data-pi="${i}" data-pf="amount" value="${it.amount || ''}" class="amt"${it.kind === 'radar' ? ' style="grid-column:1/-1"' : ''}>
        </div>`}
      </div>
      <button class="x" data-act="pdel" data-i="${i}">✕</button></div>`).join('') +
    `<p class="small">Adı, tarixi, saatı burada dəyiş. Növü dəyişmək üçün nişana toxun.</p><button class="btn wide" data-act="pok">✓ Hamısını yarat (${pending.length})</button>`;
}
function previewInput(el) {
  const it = pending[+el.dataset.pi]; if (!it) return;
  const f = el.dataset.pf, v = el.value.trim();
  if (f === 'amount') it.amount = parseFloat(v.replace(',', '.')) || null;
  else if (f === 'title') it.title = v;
  else it[f] = v || null;
}

// ───────────────────────── Axtarış ─────────────────────────
function searchSheet() {
  openSheet(`<h3>🔍 Axtar</h3>
    <div class="field"><input id="fSearch" placeholder="Tapşırıq, radar, mal…" autocomplete="off"></div>
    <div id="searchRes"><div class="empty">Yazmağa başla</div></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button></div>`);
  setTimeout(() => { const i = $('#fSearch'); if (i) i.focus(); }, 50);
}
function runSearch(q) {
  const box = $('#searchRes'); if (!box) return;
  q = String(q || '').trim().toLocaleLowerCase('az');
  if (q.length < 1) { box.innerHTML = `<div class="empty">Yazmağa başla</div>`; return; }
  const has = x => String(x || '').toLocaleLowerCase('az').includes(q);
  const tasks = S.tasks.filter(t => has(t.title)).sort((a, b) => (a.done - b.done) || sortTasks(a, b)).slice(0, 20);
  const radar = S.radar.filter(r => has(r.title)).slice(0, 20);
  const shop = S.shop.filter(x => has(x.name)).slice(0, 20);
  const inShop = new Set(S.shop.filter(x => !x.done).map(x => x.name.toLocaleLowerCase('az')));
  const freq = Object.keys(S.freq).filter(k => k.includes(q) && !inShop.has(k)).slice(0, 10);
  let h = '';
  if (tasks.length) h += `<h2>Tapşırıqlar</h2>` + card(tasks.map(taskRow), '');
  if (radar.length) h += `<h2>Radar</h2>` + card(radar.map(r => r.done
    ? `<div class="row done"><div class="main" data-act="redit" data-id="${r.id}"><div class="t">${esc(r.title)}</div></div></div>` : radarRow(r)), '');
  if (shop.length) h += `<h2>Siyahı</h2>` + card(shop.map(shopRow), '');
  if (freq.length) h += `<h2>Əvvəl alınanlar</h2><div class="chips">${freq.map(k => `<button class="chip" data-act="sfreq" data-name="${esc(k)}">+ ${esc(cleanTitle(k))}</button>`).join('')}</div>`;
  box.innerHTML = h || `<div class="empty">Heç nə tapılmadı</div>`;
}

// ───────────────────────── Bildirişlər ─────────────────────────
async function notify(title, body) {
  toast('🔔 ' + title);
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) reg.showNotification(title, { body, icon: 'icon-192.png', badge: 'icon-192.png', tag: title + body });
      else new Notification(title, { body, icon: 'icon-192.png' });
    }
  } catch (e) {}
}
function checkDue() {
  const now = new Date(), td = todayYmd(), hm = pad(now.getHours()) + ':' + pad(now.getMinutes());
  let ch = false;
  for (const t of S.tasks) {
    if (t.done || t.notified || !t.date || !t.time) continue;
    if (t.date < td || (t.date === td && t.time <= hm)) { t.notified = true; ch = true; notify('⏰ ' + t.title, niceDate(t.date) + ' · ' + t.time); }
  }
  for (const r of S.radar) {
    if (r.done || r.notifiedDay === td) continue;
    const n = daysLeft(r.date);
    if (n <= r.alertDays) { r.notifiedDay = td; ch = true; notify('📡 ' + r.title, n < 0 ? (-n) + ' gün keçib!' : n === 0 ? 'Bu gündür!' : n + ' gün qalıb'); }
  }
  if (ch) { save(); render(); }
}

// ───────────────────────── Hadisələr ─────────────────────────
const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
function quickTask() {
  const v = val('qTask'); if (!v) return;
  const p = parseLocal(v);
  const t = p.find(x => x.kind === 'task') || { title: cleanTitle(v) };
  addTask(t.kind ? t : { title: t.title });
  save(); render(); toast('Əlavə olundu ✓');
}
function quickShop() {
  const v = val('qShop'); if (!v) return;
  v.split(/[,;]+/).forEach(addShop);
  save(); render(); const i = $('#qShop'); if (i) i.focus();
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-tab]');
  if (!el) { if (e.target.id === 'sheet') closeSheet(); return; }
  const act = el.dataset.act, id = el.dataset.id;
  if (!act && el.dataset.tab) { tab = el.dataset.tab; render(); window.scrollTo(0, 0); return; }
  const T = () => S.tasks.find(x => x.id === id), R = () => S.radar.find(x => x.id === id);
  switch (act) {
    case 'go': tab = el.dataset.tab; render(); window.scrollTo(0, 0); break;
    case 'close': closeSheet(); break;
    case 'tdone': {
      const t = T(); if (!t) break;
      if (!t.done && t.repeat && t.date) {
        t.lastDone = todayYmd(); t.date = nextRepeat(t.date, t.repeat); t.notified = false;
        while (t.date < todayYmd()) t.date = nextRepeat(t.date, t.repeat); // çox gecikibsə bu günə çatdır
        toast('✓ Bu dəfəki edildi · növbəti: ' + niceDate(t.date) + (t.time ? ' ' + t.time : ''));
      }
      else { t.done = !t.done; t.doneAt = Date.now(); }
      save(); render(); break;
    }
    case 'tedit': taskForm(id); break;
    case 'tsave': {
      const title = cleanTitle(val('fTitle')); if (!title) { toast('Ad yaz'); break; }
      const o = { title, date: val('fDate') || null, time: val('fTime') || null, repeat: val('fRep'), amount: parseFloat(val('fAmt')) || null };
      const t = id && T();
      if (t) { if (t.date !== o.date || t.time !== o.time) t.notified = false; Object.assign(t, o); } else addTask(o);
      save(); closeSheet(); render(); break;
    }
    case 'tdel': S.tasks = S.tasks.filter(x => x.id !== id); save(); closeSheet(); render(); toast('Silindi'); break;
    case 'tclear': S.tasks = S.tasks.filter(x => !x.done); save(); render(); break;
    case 'qtask': quickTask(); break;
    case 'qshop': quickShop(); break;
    case 'sdone': { const x = S.shop.find(s => s.id === id); if (x) { x.done = !x.done; save(); render(); } break; }
    case 'sdel': S.shop = S.shop.filter(x => x.id !== id); save(); render(); break;
    case 'sfreq': addShop(el.dataset.name); save(); render(); break;
    case 'sclear': S.shop = S.shop.filter(x => !x.done); save(); render(); break;
    case 'sshare': {
      const txt = '🛒 Alınacaqlar:\n' + S.shop.filter(x => !x.done).map(x => '• ' + x.name).join('\n');
      window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank'); break;
    }
    case 'radd': radarForm(null); break;
    case 'redit': radarForm(id); break;
    case 'rtype': document.querySelectorAll('#fType .chip').forEach(c => c.classList.toggle('on', c === el)); break;
    case 'rsave': {
      const title = cleanTitle(val('fTitle')); if (!title) { toast('Ad yaz'); break; }
      const on = document.querySelector('#fType .chip.on');
      const o = { title, type: on ? on.dataset.type : 'diger', date: val('fDate') || todayYmd(), amount: parseFloat(val('fAmt')) || null, repeat: val('fRep'), alertDays: Math.max(0, parseInt(val('fAlert'), 10) || 0) };
      const r = id && R();
      if (r) { if (r.date !== o.date) r.notifiedDay = null; Object.assign(r, o); } else addRadar(o);
      save(); closeSheet(); render(); break;
    }
    case 'rdel': S.radar = S.radar.filter(x => x.id !== id); save(); closeSheet(); render(); toast('Silindi'); break;
    case 'rpay': {
      const r = R(); if (!r) break;
      if (r.repeat) { r.date = nextRepeat(r.date, r.repeat); r.notifiedDay = null; toast('✓ Növbəti: ' + niceDate(r.date)); }
      else { r.done = true; toast('✓ Bitdi'); }
      save(); render(); break;
    }
    case 'reclisten': { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; $('#prevBox').innerHTML = ''; $('#fSpeech').value = ''; if (SR) startRec(SR); break; }
    case 'analyze': stopRec(); analyze(); break;
    case 'pkind': { const it = pending[+el.dataset.i]; if (!it) break; it.kind = it.kind === 'task' ? 'shop' : it.kind === 'shop' ? 'radar' : 'task'; if (it.kind === 'radar' && !it.rtype) it.rtype = 'diger'; renderPreview('düzəldilib'); break; }
    case 'pdel': pending.splice(+el.dataset.i, 1); renderPreview('düzəldilib'); break;
    case 'pok': { const items = pending.filter(x => x.title && x.title.trim()).map(x => Object.assign({}, x, { title: cleanTitle(x.title) })); pending = []; closeSheet(); if (items.length) createItems(items); break; }
    case 'aion': S.settings.ai = true; save(); settingsForm(); break;
    case 'aioff': S.settings.ai = false; save(); settingsForm(); break;
    case 'aitest': {
      const st = $('#aiState'); st.textContent = 'Yoxlanılır…';
      fetch('/api/parse').then(r => r.json()).then(j => { st.textContent = j.ai ? 'AI bağlıdır ✓' : 'Server var, amma AI bağlantısı qurulmayıb (Workers AI binding: AI)'; })
        .catch(() => { st.textContent = 'Server cavab vermədi — oflayn təhlil işləyəcək'; });
      break;
    }
    case 'notif': if ('Notification' in window) Notification.requestPermission().then(() => settingsForm()); break;
    case 'export': {
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'gundem-' + todayYmd() + '.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 3000); break;
    }
    case 'import': $('#fImport').click(); break;
    case 'wipe': {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Əminsən? Bir də bas'; break; }
      S = DEF(); save(); closeSheet(); render(); toast('Hamısı silindi'); break;
    }
    case 'ssave': S.settings.name = val('fName'); S.settings.lang = val('fLang') || 'az-AZ'; save(); closeSheet(); render(); break;
  }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'fImport' || !e.target.files[0]) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const d = JSON.parse(fr.result);
      if (!d || !Array.isArray(d.tasks) || !Array.isArray(d.shop) || !Array.isArray(d.radar)) throw 0;
      S = merge(d); save(); closeSheet(); render(); toast('Bərpa olundu ✓');
    } catch (err) { toast('Fayl düzgün deyil'); }
  };
  fr.readAsText(e.target.files[0]);
});
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.pf) previewInput(e.target);
  else if (e.target.id === 'fSearch') runSearch(e.target.value);
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.target.id === 'qTask') quickTask();
  else if (e.target.id === 'qShop') quickShop();
});
$('#btnMic').addEventListener('click', () => { if (recOn) { stopRec(); return; } micSheet(); });
$('#btnSettings').addEventListener('click', settingsForm);
$('#btnSearch').addEventListener('click', searchSheet);

// ───────────────────────── Başlanğıc ─────────────────────────
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
render();
checkDue();
setInterval(checkDue, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkDue(); } });

// test üçün
window.Gundem = { parseLocal, sanitize, extractWhen, get state() { return S; } };
})();
