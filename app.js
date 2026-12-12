/* Gündəm v1.3 — şəxsi köməkçi
   Bölmələr: Bu gün · Tapşırıq · Siyahı (alış-veriş) · Radar (tarixlər) · Səs düyməsi */
(function () {
'use strict';

// ───────────────────────── Yaddaş ─────────────────────────
const KEY = 'gundem_v1';
const DEF = () => ({
  tasks: [], shop: [], freq: {}, radar: [], habits: [], docs: [], journal: [],
  util: { services: [], readings: [], payments: [] },
  car: { name: '', oilEvery: 10000, lastOilKm: null, entries: [] },
  settings: { name: 'Lələ', ai: true, lang: 'az-AZ', push: false, jRemind: false, jTime: '21:00' }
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
    habits: Array.isArray(d.habits) ? d.habits : [],
    docs: Array.isArray(d.docs) ? d.docs : [],
    journal: Array.isArray(d.journal) ? d.journal : [],
    util: { services: d.util && Array.isArray(d.util.services) ? d.util.services : [], readings: d.util && Array.isArray(d.util.readings) ? d.util.readings : [], payments: d.util && Array.isArray(d.util.payments) ? d.util.payments : [] },
    car: Object.assign(base.car, d.car && typeof d.car === 'object' ? d.car : {}, { entries: d.car && Array.isArray(d.car.entries) ? d.car.entries : [] }),
    settings: Object.assign(base.settings, d.settings && typeof d.settings === 'object' ? d.settings : {})
  };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Yaddaşa yazılmadı'); } queuePush(); }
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
  else if ((m = cut(rx(`(?<![\\p{L}\\d.,])(\\d{1,2})[./](\\d{1,2})(?:[./](\\d{2,4}))?(?![\\d.,]|\\s*(?:manat|azn|₼|km|litr|kvt|m³))`)))) {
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
    let kind = 'task', rtype = null, ctype = null, km = null, liters = null;
    const kmM = rest.match(rx(`(\\d[\\d ]{0,8}\\d|\\d)\\s*km${L}*`)); if (kmM) km = parseInt(kmM[1].replace(/\s/g, ''), 10);
    const lM = rest.match(rx(`(\\d+(?:[.,]\\d+)?)\\s*(?:litr${L}*|l)(?!${L})`)); if (lM) liters = parseFloat(lM[1].replace(',', '.'));
    const carRe = [['benzin', /benzin|yanacaq|bak doldur|zapravka/u], ['yag', /yağ(?:ı|ını)? dəyiş|yağ dəyişmə|maslo/u], ['yuma', /maşın(?:ı)? yu|avtoyuma|moyka/u], ['teker', /təkər|şin/u], ['servis', /servis|usta(?:ya)? maşın|təmir.*maşın|maşın.*təmir/u], ['cerime', /cərimə|ştraf/u]];
    if (!w.explicitTime && (amount || km || liters)) for (const [k, re] of carRe) if (re.test(rest)) { ctype = k; break; }
    if (/vəsiqə|pasport|sürücülük|sənəd/u.test(rest)) rtype = 'sened';
    else if (/sığorta/u.test(rest)) rtype = 'sigorta';
    else if (/zəmanət/u.test(rest)) rtype = 'zemanet';
    else if (/abunə|netflix|youtube|spotify/u.test(rest)) rtype = 'abune';
    else if (/ödə|ödəniş|haqqı|kommunal|işıq pulu|qaz pulu|su pulu|internet pulu|kredit|kirayə/u.test(rest) && (w.date || w.repeat || amount)) rtype = 'odenis';
    let utype = null, uop = null, uval = null;
    const uM = rest.match(/(işıq|elektrik|qaz|su|internet|telefon|zibil)(?!\p{L})/u);
    if (uM && !w.explicitTime) {
      const ut = { işıq: 'isiq', elektrik: 'isiq', qaz: 'qaz', su: 'su', internet: 'internet', telefon: 'telefon', zibil: 'zibil' }[uM[1]];
      if (/ödədim|ödəmişəm|ödənildi|verdim|ödədik/u.test(rest) && amount) { utype = ut; uop = 'pay'; }
      else if (/sayğac|göstərici/u.test(rest)) { const nm = rest.replace(rx(`\\d+(?:[.,]\\d+)?\\s*(?:manat|azn|₼)${L}*`), ' ').match(/(\d+(?:[.,]\d+)?)/); if (nm) { utype = ut; uop = 'read'; uval = parseFloat(nm[1].replace(',', '.')); } }
    }
    if (utype) { kind = 'util'; rtype = null; ctype = null; }
    else if (ctype && !(rtype && w.date && w.date > ymd(now))) { kind = 'car'; rtype = null; }
    else if (rtype) kind = 'radar';
    else {
      const shopRe = rx(`(?:^|\\s)(al|alım|alaq|almaq|alınsın|alınacaq|bitib|qurtarıb|bitmək üzrədir|lazımdır|almaq lazımdır)$`);
      if (shopRe.test(rest) && !w.explicitTime) {
        kind = 'shop';
        rest = rest.replace(shopRe, '').trim();
      }
    }
    if (kind === 'car') rest = rest.replace(rx(`\\d+(?:[.,]\\d+)?\\s*(?:manat|azn|₼)${L}*`), ' ').replace(rx(`(\\d[\\d ]{0,8}\\d|\\d)\\s*km${L}*`), ' ').replace(rx(`\\d+(?:[.,]\\d+)?\\s*(?:litr${L}*|l)(?!${L})`), ' ').trim();
    if (kind === 'radar') rest = rest.replace(rx(`\\d+(?:[.,]\\d+)?\\s*(?:manat|azn|₼)${L}*`), ' ').replace(/\s+/g, ' ').trim().replace(rx(`\\s(?:ödə|ödənməlidir|ödəniş et|bitir|bitəcək|qurtarır)$`), '').trim();
    const title = cleanTitle(rest);
    if (!title && kind !== 'util') continue;
    out.push({ kind, title: kind === 'util' ? (UTIL_TYPES[utype][1] + (uop === 'pay' ? ' ödənişi' : ' göstəricisi')) : title, date: w.date, time: ['shop', 'car', 'util'].includes(kind) ? null : w.time, repeat: kind === 'car' || kind === 'util' ? '' : w.repeat, amount: uop === 'read' ? null : amount, rtype, ctype, km, liters, utype, uop, uval });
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
    const kind = ['task', 'shop', 'radar', 'car', 'util'].includes(it.kind) ? it.kind : 'task';
    if (kind === 'util' && (!UTIL_TYPES[it.utype] || !['pay', 'read'].includes(it.uop))) continue;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(it.date || '') ? it.date : null;
    const time = /^\d{2}:\d{2}$/.test(it.time || '') ? it.time : null;
    const repeat = ['daily', 'weekly', 'monthly', 'yearly'].includes(it.repeat) ? it.repeat : '';
    const amount = isFinite(parseFloat(it.amount)) ? parseFloat(it.amount) : null;
    const rtype = RADAR_TYPES[it.rtype] ? it.rtype : (kind === 'radar' ? 'diger' : null);
    const ctype = kind === 'car' ? (CAR_TYPES[it.ctype] ? it.ctype : 'diger') : null;
    const num = v => isFinite(parseFloat(v)) ? parseFloat(v) : null;
    ok.push({ kind, title: cleanTitle(it.title.slice(0, 140)), date, time: kind === 'shop' || kind === 'car' ? null : time, repeat: kind === 'car' ? '' : repeat, amount, rtype, ctype, km: kind === 'car' ? num(it.km) : null, liters: kind === 'car' ? num(it.liters) : null, utype: kind === 'util' ? it.utype : null, uop: kind === 'util' ? it.uop : null, uval: kind === 'util' ? num(it.uval) : null });
    if (kind === 'util' && ((ok[ok.length - 1].uop === 'read' && ok[ok.length - 1].uval == null) || (ok[ok.length - 1].uop === 'pay' && !amount))) ok.pop();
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
    else if (it.kind === 'car') addCar(Object.assign({}, it, { note: it.title }));
    else if (it.kind === 'util') { const sv = utilEnsure(it.utype); if (it.uop === 'pay') utilAddPayment(sv.id, it.amount, ymNow(), it.date || todayYmd()); else if (it.uval != null) S.util.readings.push({ id: uid(), sid: sv.id, value: it.uval, date: it.date || todayYmd(), created: Date.now() }); }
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
  h += homeHabits();
  const oil = carOil(); if (oil != null && oil < 1000) h += `<div class="card" style="margin-top:12px"><div class="row" data-act="go" data-tab="car"><div style="font-size:24px">🛢️</div><div class="main"><div class="t">${oil <= 0 ? 'Yağ dəyişmə vaxtı keçib!' : 'Yağ dəyişməyə ' + oil.toLocaleString('az-AZ') + ' km qalıb'}</div></div><span class="badge b-red">!</span></div></div>`;
  if (new Date().getHours() >= 18 && !jEntry(todayYmd()) && (S.journal.length || S.settings.jRemind)) h += `<div class="card" style="margin-top:12px"><div class="row" data-act="go" data-tab="journal"><div style="font-size:24px">📒</div><div class="main"><div class="t">Bu günü gündəliyə yaz</div><div class="s small">${jStreak() ? '🔥 ' + jStreak() + ' gün ardıcıl — zənciri qırma' : 'Bir neçə cümlə kifayətdir'}</div></div></div></div>`;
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
  let h = backBar('📡 Radar') + moneyCard() + `<button class="btn wide" data-act="radd" style="margin-top:8px">+ Yeni tarix əlavə et</button>`;
  h += `<p class="small" style="margin:10px 4px">Ödənişlər, abunəliklər, sənəd və zəmanət müddətləri. Vaxtı yaxınlaşanda xəbər verir.</p>`;
  h += card(list.map(radarRow), 'Hələ heç nə yoxdur.<br>Məs: "hər ay ayın 10-u internet pulu 25 manat"');
  const done = S.radar.filter(r => r.done);
  if (done.length) h += `<h2>Bitmiş</h2>` + card(done.map(r => `<div class="row done"><div class="main" data-act="redit" data-id="${r.id}"><div class="t">${esc(r.title)}</div></div></div>`), '');
  return h;
}

function render() {
  header();
  const sq = document.getElementById('fSearch'); if (sq) runSearch(sq.value);
  const views = { home: viewHome, tasks: viewTasks, shop: viewShop, radar: viewRadar, more: viewMore, habits: viewHabits, car: viewCar, docs: viewDocs, util: viewUtil, journal: viewJournal };
  $('#main').innerHTML = (views[tab] || viewHome)();
  const navTab = ['radar', 'habits', 'car', 'docs', 'util', 'journal'].includes(tab) ? 'more' : tab;
  document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === navTab));
  hydrateImgs($('#main'));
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
    <div class="field"><label>Bildirişlər</label>
      ${S.settings.push ? `<div class="okbox">🔔 Bağlı proqramda da bildiriş: <b>açıq ✓</b><div class="small">${esc(pushInfo || 'Sinxron gözlənilir…')}</div></div>
        <div class="btns" style="margin-top:6px"><button class="btn sec" data-act="pushtest">🔔 Test bildirişi göndər</button><button class="btn sec" data-act="pushoff">Söndür</button></div>`
      : `<div class="small">Telefon kilidli və proqram bağlı olanda da xatırlatma gəlsin.${perm === 'denied' ? ' <b class="danger">İcazə bloklanıb — telefon ayarlarından Chrome → Bildirişlər.</b>' : ''}</div>
        <button class="btn wide" data-act="pushon" style="margin-top:6px">🔔 Bağlı proqramda bildirişi aç</button>`}
    </div>
    <div class="field"><label>Ehtiyat nüsxə <span class="small">(sənəd şəkilləri daxil deyil)</span></label><div class="btns" style="margin-top:0"><button class="btn sec" data-act="export">⬇️ Yüklə</button><button class="btn sec" data-act="import">⬆️ Bərpa et</button></div><input type="file" id="fImport" accept="application/json,.json" class="hidden"></div>
    <div class="field"><button class="btn red wide" data-act="wipe" id="btnWipe">Bütün məlumatı sil</button></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="ssave">Yadda saxla</button></div>
    <p class="small" style="text-align:center">Gündəm v1.3</p>`);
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
const KIND = { task: ['✅', 'Tapşırıq'], shop: ['🛒', 'Alış-veriş'], radar: ['📡', 'Radar'], car: ['🚗', 'Maşın'], util: ['💡', 'Kommunal'] };
function renderPreview(src) {
  const box = $('#prevBox'); if (!box) return;
  if (!pending.length) { box.innerHTML = `<div class="empty">Heç nə tapılmadı — başqa cür de</div>`; return; }
  box.innerHTML = `<h2 style="margin-top:14px">Bunları yaradım? <span class="small">(${src})</span></h2>` +
    pending.map((it, i) => `<div class="prev">
      <button class="ic" data-act="pkind" data-i="${i}" title="Növü dəyiş">${KIND[it.kind][0]}</button>
      <div class="main">
        <input class="pin" data-pi="${i}" data-pf="title" value="${esc(it.title)}">
        <div class="prow">
          <button class="kind" data-act="pkind" data-i="${i}">${KIND[it.kind][1]}${it.kind === 'radar' ? ' · ' + (RADAR_TYPES[it.rtype] || RADAR_TYPES.diger).ad : ''}${it.kind === 'util' ? (it.uop === 'read' ? ' · ' + it.uval : '') : ''}${it.kind === 'car' ? ' · ' + (CAR_TYPES[it.ctype] || CAR_TYPES.diger)[1] + (it.km ? ' · ' + it.km + ' km' : '') + (it.liters ? ' · ' + it.liters + ' L' : '') : ''} ▾</button>
          ${it.repeat ? `<span class="badge b-blu">🔁 ${REP[it.repeat]}</span>` : ''}
        </div>
        ${it.kind === 'shop' || (it.kind === 'util' && it.uop === 'read') ? '' : `<div class="prow dt">
          <input type="date" data-pi="${i}" data-pf="date" value="${it.date || ''}">
          ${it.kind === 'task' ? `<input type="time" data-pi="${i}" data-pf="time" value="${it.time || ''}">` : ''}
          <input type="number" inputmode="decimal" placeholder="Məbləğ ₼" data-pi="${i}" data-pf="amount" value="${it.amount || ''}" class="amt"${['radar', 'car', 'util'].includes(it.kind) ? ' style="grid-column:1/-1"' : ''}>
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
  const docs = S.docs.filter(d => has(d.title) || has(d.note)).slice(0, 10);
  if (docs.length) h += `<h2>Sənədlər</h2><div class="docgrid">${docs.map(docCard).join('')}</div>`;
  const cars = S.car.entries.filter(c => has(c.note) || has((CAR_TYPES[c.type] || [])[1])).slice(0, 10);
  if (cars.length) h += `<h2>Maşın</h2>` + card(cars.map(carRow), '');
  const jr = S.journal.filter(j => has(j.text)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
  if (jr.length) h += `<h2>Gündəlik</h2>` + card(jr.map(j => `<div class="row" data-act="jopen" data-d="${j.date}"><div style="font-size:22px">${j.mood || '📄'}</div><div class="main"><div class="t">${fmtDate(j.date)}</div><div class="s">${esc(j.text.slice(0, 80))}</div></div></div>`), '');
  const us = S.util.services.filter(x => has(x.name) || has(x.code));
  if (us.length) h += `<h2>Kommunal</h2>` + us.map(utilCard).join('');
  const habs = S.habits.filter(x => has(x.name));
  if (habs.length) h += `<h2>Vərdişlər</h2><div class="card pad">${habs.map(habitCard).join('')}</div>`;
  if (freq.length) h += `<h2>Əvvəl alınanlar</h2><div class="chips">${freq.map(k => `<button class="chip" data-act="sfreq" data-name="${esc(k)}">+ ${esc(cleanTitle(k))}</button>`).join('')}</div>`;
  box.innerHTML = h || `<div class="empty">Heç nə tapılmadı</div>`;
  hydrateImgs(box);
}

// ───────────────────────── Bildirişlər ─────────────────────────
async function notify(title, body) {
  toast('🔔 ' + title);
  try {
    if ('Notification' in window && Notification.permission === 'granted' && !S.settings.push) {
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

// ───────────────────────── Ortaq: geri qaytarma (undo) ─────────────────────────
let undoBuf = null, undoT;
function softDelete(list, id, label) {
  const arr = list === 'car' ? S.car.entries : S[list];
  const i = arr.findIndex(x => x.id === id); if (i < 0) return;
  const [it] = arr.splice(i, 1);
  undoBuf = { list, it, i };
  save(); render();
  const t = $('#toast');
  t.innerHTML = `${esc(label || 'Silindi')} <button class="undo" data-act="undo">Geri al</button>`;
  t.classList.remove('hidden'); clearTimeout(toastT); clearTimeout(undoT);
  undoT = setTimeout(() => { t.classList.add('hidden'); undoBuf = null; }, 5000);
}
function doUndo() {
  if (!undoBuf) return;
  const arr = undoBuf.list === 'car' ? S.car.entries : S[undoBuf.list];
  arr.splice(Math.min(undoBuf.i, arr.length), 0, undoBuf.it);
  undoBuf = null; save(); render(); toast('Geri qaytarıldı ✓');
}
const buzz = () => { try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} };
const fmtDate = s => { if (!s) return ''; const d = parseYmd(s); return d.getDate() + ' ' + AYLAR[d.getMonth()]; };
const money = n => (Math.round((n || 0) * 100) / 100).toLocaleString('az-AZ') + ' ₼';
const backBar = title => `<div class="modhead"><button class="back" data-act="go" data-tab="more">‹ Modullar</button><h1>${title}</h1></div>`;

// ───────────────────────── Modullar səhifəsi ─────────────────────────
function viewMore() {
  const soon = S.radar.filter(r => !r.done && daysLeft(r.date) <= r.alertDays).length;
  const td = todayYmd();
  const hDone = S.habits.filter(h => (h.log[td] || 0) >= h.target).length;
  const carMonth = carSum(td.slice(0, 7));
  const tiles = [
    ['radar', '📡', 'Radar', soon ? soon + ' yaxınlaşan' : S.radar.filter(r => !r.done).length + ' tarix'],
    ['habits', '🔥', 'Vərdişlər', S.habits.length ? hDone + '/' + S.habits.length + ' bu gün' : 'Başla'],
    ['car', '🚗', 'Maşın', carMonth ? 'Bu ay ' + money(carMonth) : 'Xərc dəftəri'],
    ['docs', '🗂️', 'Sənədlər', S.docs.length + ' sənəd'],
    ['util', '💡', 'Kommunal', S.util.services.length ? (S.util.services.filter(x => !utilPaid(x.id, ymNow())).length ? S.util.services.filter(x => !utilPaid(x.id, ymNow())).length + ' ödənilməyib' : 'Bu ay hamısı ✓') : 'İşıq, qaz, su'],
    ['journal', '📒', 'Gündəlik', jEntry(todayYmd()) ? 'Bu gün yazılıb ✓' : (jStreak() ? '🔥 ' + jStreak() + ' gün' : 'Bu günü yaz')]
  ];
  return `<h2>Modullar</h2><div class="tiles">${tiles.map(([t, ic, n, s]) =>
    `<button class="tile" data-act="go" data-tab="${t}"><span class="ti">${ic}</span><b>${n}</b><small>${esc(s)}</small></button>`).join('')}
    <button class="tile" data-act="settings"><span class="ti">⚙️</span><b>Ayarlar</b><small>Bildiriş, ehtiyat</small></button></div>`;
}

// ───────────────────────── 🔥 Vərdişlər ─────────────────────────
const HABIT_PRESETS = [['💧', 'Su iç', 8], ['🏃', 'İdman', 1], ['📖', 'Kitab oxu', 1], ['🚶', 'Gəzinti', 1], ['🛌', 'Erkən yat', 1], ['🚭', 'Siqaretsiz gün', 1], ['🙏', 'Namaz', 5], ['🧘', 'Dincəl', 1]];
const HABIT_ICONS = ['💧', '🏃', '📖', '🚶', '🛌', '🚭', '🙏', '🧘', '🍎', '💊', '🦷', '💪', '✍️', '🎯', '🌱', '☀️'];
function habitStreak(h) {
  let d = new Date(), n = 0;
  if ((h.log[ymd(d)] || 0) < h.target) d = addDays(d, -1); // bu gün hələ bitməyibsə dünəndən say
  while ((h.log[ymd(d)] || 0) >= h.target) { n++; d = addDays(d, -1); if (n > 3650) break; }
  return n;
}
function habitRing(h) {
  const c = h.log[todayYmd()] || 0, p = Math.min(1, c / h.target);
  return `<div class="ring" style="--p:${p * 360}deg"><span>${h.icon}</span></div>`;
}
function habitCard(h) {
  const td = todayYmd(), c = h.log[td] || 0, st = habitStreak(h);
  const days = [...Array(7)].map((_, i) => { const d = ymd(addDays(new Date(), i - 6)); return `<i class="${(h.log[d] || 0) >= h.target ? 'on' : (h.log[d] ? 'half' : '')}" title="${d}"></i>`; }).join('');
  return `<div class="habit ${c >= h.target ? 'ok' : ''}">
    <button class="hring" data-act="hplus" data-id="${h.id}">${habitRing(h)}</button>
    <div class="main" data-act="hedit" data-id="${h.id}">
      <div class="t">${esc(h.name)}</div>
      <div class="s">${c}/${h.target} bu gün${st ? ` · <b class="fire">🔥 ${st} gün</b>` : ''}</div>
      <div class="dots">${days}</div>
    </div>
    ${c ? `<button class="more" data-act="hminus" data-id="${h.id}">−</button>` : ''}
  </div>`;
}
function viewHabits() {
  let h = backBar('🔥 Vərdişlər');
  if (S.habits.length) h += `<div class="card pad">${S.habits.map(habitCard).join('')}</div>`;
  h += `<button class="btn wide" data-act="hadd">+ Yeni vərdiş</button>`;
  const have = new Set(S.habits.map(x => x.name.toLocaleLowerCase('az')));
  const pre = HABIT_PRESETS.filter(p => !have.has(p[1].toLocaleLowerCase('az')));
  if (pre.length) h += `<h2>Tez əlavə et</h2><div class="chips">${pre.map(([ic, n, t]) => `<button class="chip" data-act="hpreset" data-ic="${ic}" data-name="${esc(n)}" data-t="${t}">${ic} ${esc(n)}${t > 1 ? ' ×' + t : ''}</button>`).join('')}</div>`;
  h += `<p class="small" style="margin:12px 4px">Dairəyə toxun — bu günə +1. Ardıcıl günlər 🔥 zənciri yaradır.</p>`;
  return h;
}
function habitForm(id) {
  const h = S.habits.find(x => x.id === id) || { name: '', icon: '🎯', target: 1 };
  openSheet(`<h3>${id ? 'Vərdiş' : 'Yeni vərdiş'}</h3>
    <div class="field"><label>Adı</label><input id="fHName" value="${esc(h.name)}" placeholder="Məs: Su iç"></div>
    <div class="field"><label>Nişan</label><div class="chips" id="fHIcon">${HABIT_ICONS.map(ic => `<button class="chip ${ic === h.icon ? 'on' : ''}" data-act="hicon" data-ic="${ic}">${ic}</button>`).join('')}</div></div>
    <div class="field"><label>Gündə neçə dəfə</label><input type="number" inputmode="numeric" id="fHTarget" value="${h.target}" min="1"></div>
    <div class="btns">${id ? `<button class="btn red" data-act="hdel" data-id="${id}">Sil</button>` : ''}<button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="hsave" data-id="${id || ''}">Yadda saxla</button></div>`);
}
function homeHabits() {
  if (!S.habits.length) return '';
  return `<h2>🔥 Vərdişlər</h2><div class="hstrip">${S.habits.map(h => {
    const c = h.log[todayYmd()] || 0;
    return `<button class="hchip ${c >= h.target ? 'ok' : ''}" data-act="hplus" data-id="${h.id}">${habitRing(h)}<small>${esc(h.name)}</small><small class="mut">${c}/${h.target}</small></button>`;
  }).join('')}</div>`;
}

// ───────────────────────── 🚗 Maşın dəftəri ─────────────────────────
const CAR_TYPES = { benzin: ['⛽', 'Benzin'], yag: ['🛢️', 'Yağ dəyişmə'], servis: ['🔧', 'Servis'], yuma: ['🧽', 'Yuma'], teker: ['🛞', 'Təkər'], sigorta: ['🛡️', 'Sığorta'], cerime: ['🚨', 'Cərimə'], diger: ['📌', 'Digər'] };
const carSum = prefix => S.car.entries.filter(e => (e.date || '').startsWith(prefix)).reduce((s, e) => s + (e.amount || 0), 0);
function carLastKm() { return S.car.entries.reduce((m, e) => Math.max(m, e.km || 0), 0) || null; }
function carOil() {
  const last = carLastKm(); if (!S.car.lastOilKm || !last) return null;
  return S.car.lastOilKm + (S.car.oilEvery || 10000) - last;
}
function carFuel() {
  const f = S.car.entries.filter(e => e.type === 'benzin' && e.km && e.liters).sort((a, b) => a.km - b.km);
  if (f.length < 2) return null;
  const dist = f[f.length - 1].km - f[0].km; if (dist <= 0) return null;
  const lit = f.slice(1).reduce((s, e) => s + e.liters, 0);
  return Math.round(lit / dist * 1000) / 10;
}
function addCar(o) {
  const e = { id: uid(), type: CAR_TYPES[o.ctype || o.type] ? (o.ctype || o.type) : 'diger', date: o.date || todayYmd(), amount: o.amount || null, km: o.km || null, liters: o.liters || null, note: o.note || o.title || '', created: Date.now() };
  S.car.entries.push(e);
  if (e.type === 'yag' && e.km) S.car.lastOilKm = e.km;
  return e;
}
function carRow(e) {
  const T = CAR_TYPES[e.type] || CAR_TYPES.diger;
  return `<div class="row"><div style="font-size:24px">${T[0]}</div>
    <div class="main" data-act="cedit" data-id="${e.id}"><div class="t">${esc(e.note || T[1])}</div>
    <div class="s"><span class="badge">${fmtDate(e.date)}</span>${e.km ? `<span class="badge">${e.km.toLocaleString('az-AZ')} km</span>` : ''}${e.liters ? `<span class="badge">${e.liters} L</span>` : ''}</div></div>
    <b class="amt-r">${e.amount ? money(e.amount) : ''}</b></div>`;
}
function viewCar() {
  const td = todayYmd(), oil = carOil(), fuel = carFuel(), last = carLastKm();
  let h = backBar('🚗 ' + esc(S.car.name || 'Maşın'));
  h += `<div class="money"><div><span>Bu ay</span><b>${money(carSum(td.slice(0, 7)))}</b></div><div><span>Bu il</span><b>${money(carSum(td.slice(0, 4)))}</b></div><div><span>Son km</span><b style="color:var(--tx)">${last ? last.toLocaleString('az-AZ') : '—'}</b></div></div>`;
  if (oil != null) h += `<div class="card"><div class="row"><div style="font-size:24px">🛢️</div><div class="main"><div class="t">${oil <= 0 ? 'Yağ dəyişmə vaxtı keçib!' : 'Yağ dəyişməyə ' + oil.toLocaleString('az-AZ') + ' km qalıb'}</div><div class="s small">Son dəyişmə: ${S.car.lastOilKm.toLocaleString('az-AZ')} km · hər ${(S.car.oilEvery || 10000).toLocaleString('az-AZ')} km</div></div>${oil < 1000 ? '<span class="badge b-red">!</span>' : ''}</div></div>`;
  if (fuel) h += `<p class="small" style="margin:4px">⛽ Orta sərfiyyat: <b>${fuel} L / 100 km</b></p>`;
  h += `<h2>Yeni qeyd</h2><div class="chips">${Object.entries(CAR_TYPES).map(([k, [ic, n]]) => `<button class="chip" data-act="cadd" data-type="${k}">${ic} ${n}</button>`).join('')}</div>`;
  const list = S.car.entries.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.created - a.created);
  if (!list.length) h += card([], 'Hələ qeyd yoxdur.<br>Səslə də olar: "benzin 40 manat 125000 km"');
  else {
    const byM = {};
    for (const e of list) (byM[(e.date || '').slice(0, 7)] = byM[(e.date || '').slice(0, 7)] || []).push(e);
    for (const [m, arr] of Object.entries(byM).slice(0, 12)) {
      const [y, mo] = m.split('-').map(Number);
      h += `<h2>${AYLAR[mo - 1]} ${y}<span class="cnt">${money(arr.reduce((s, e) => s + (e.amount || 0), 0))}</span></h2>` + card(arr.map(carRow), '');
    }
  }
  h += `<button class="btn sec wide" data-act="csettings">⚙️ Maşın ayarları</button>`;
  return h;
}
function carForm(id, type) {
  const e = S.car.entries.find(x => x.id === id) || { type: type || 'benzin', date: todayYmd(), amount: '', km: '', liters: '', note: '' };
  openSheet(`<h3>${(CAR_TYPES[e.type] || CAR_TYPES.diger).join(' ')}</h3>
    <div class="field"><label>Növ</label><div class="chips" id="fCType">${Object.entries(CAR_TYPES).map(([k, [ic, n]]) => `<button class="chip ${k === e.type ? 'on' : ''}" data-act="ctype" data-type="${k}">${ic} ${n}</button>`).join('')}</div></div>
    <div class="grid2"><div class="field"><label>Tarix</label><input type="date" id="fCDate" value="${e.date || ''}"></div>
    <div class="field"><label>Məbləğ (₼)</label><input type="number" inputmode="decimal" id="fCAmt" value="${e.amount || ''}"></div></div>
    <div class="grid2"><div class="field"><label>Speedometr (km)</label><input type="number" inputmode="numeric" id="fCKm" value="${e.km || ''}" placeholder="${carLastKm() || ''}"></div>
    <div class="field"><label>Litr (benzin)</label><input type="number" inputmode="decimal" id="fCLit" value="${e.liters || ''}"></div></div>
    <div class="field"><label>Qeyd</label><input id="fCNote" value="${esc(e.note)}" placeholder="Məs: Lukoil, tam bak"></div>
    <div class="btns">${id ? `<button class="btn red" data-act="cdel" data-id="${id}">Sil</button>` : ''}<button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="csave" data-id="${id || ''}">Yadda saxla</button></div>`);
}
function carSettingsForm() {
  openSheet(`<h3>⚙️ Maşın ayarları</h3>
    <div class="field"><label>Maşının adı</label><input id="fCarName" value="${esc(S.car.name)}" placeholder="Məs: Prius"></div>
    <div class="grid2"><div class="field"><label>Yağ dəyişmə (hər neçə km)</label><input type="number" inputmode="numeric" id="fOilEvery" value="${S.car.oilEvery || 10000}"></div>
    <div class="field"><label>Son yağ dəyişmə (km)</label><input type="number" inputmode="numeric" id="fOilLast" value="${S.car.lastOilKm || ''}"></div></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="csetsave">Yadda saxla</button></div>`);
}

// ───────────────────────── 🗂️ Sənəd arxivi (şəkillər IndexedDB-də) ─────────────────────────
const DOC_CATS = { sexsi: ['🪪', 'Şəxsi'], ev: ['🏠', 'Ev'], masin: ['🚗', 'Maşın'], zemanet: ['🧾', 'Zəmanət'], tibbi: ['🏥', 'Tibbi'], maliyye: ['💳', 'Maliyyə'], diger: ['📁', 'Digər'] };
let docFilter = '', docQuery = '', docDraft = null;
const imgCache = {};
function idb() {
  return new Promise((res, rej) => {
    const r = indexedDB.open('gundem-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function idbOp(mode, fn) {
  const db = await idb();
  return new Promise((res, rej) => {
    const tx = db.transaction('files', mode), st = tx.objectStore('files');
    const req = fn(st);
    tx.oncomplete = () => res(req && req.result); tx.onerror = () => rej(tx.error);
  });
}
const idbPut = (id, blob) => idbOp('readwrite', st => st.put(blob, id));
const idbGet = id => idbOp('readonly', st => st.get(id));
const idbDel = id => idbOp('readwrite', st => st.delete(id));
async function compressImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const max = 1600, k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(res => c.toBlob(b => res(b || file), 'image/jpeg', 0.82));
  } catch (e) { return file; } finally { URL.revokeObjectURL(url); }
}
async function hydrateImgs(root = document) {
  for (const im of root.querySelectorAll('img[data-fid]')) {
    const fid = im.dataset.fid;
    if (!imgCache[fid]) { try { const b = await idbGet(fid); if (b) imgCache[fid] = URL.createObjectURL(b); } catch (e) {} }
    if (imgCache[fid]) im.src = imgCache[fid]; else im.alt = '—';
  }
}
function docCard(d) {
  const C = DOC_CATS[d.cat] || DOC_CATS.diger, n = d.expiry ? daysLeft(d.expiry) : null;
  return `<button class="doc" data-act="docview" data-id="${d.id}">
    <div class="thumb">${d.photos.length ? `<img data-fid="${d.photos[0]}" alt="">` : `<span>${C[0]}</span>`}${d.photos.length > 1 ? `<em>${d.photos.length}</em>` : ''}</div>
    <div class="t">${esc(d.title)}</div>
    <div class="s">${C[1]}${n != null ? ` · <span class="${n < 0 ? 'danger' : n <= 30 ? 'warn' : ''}">${n < 0 ? 'bitib' : fmtDate(d.expiry)}</span>` : ''}</div></button>`;
}
function viewDocs() {
  let h = backBar('🗂️ Sənədlər');
  h += `<div class="addbar"><input id="fDocQ" placeholder="Sənəd axtar…" value="${esc(docQuery)}" autocomplete="off"><button class="btn" data-act="docadd">+</button></div>`;
  h += `<div class="chips"><button class="chip ${!docFilter ? 'on' : ''}" data-act="docf" data-cat="">Hamısı</button>${Object.entries(DOC_CATS).map(([k, [ic, n]]) => `<button class="chip ${docFilter === k ? 'on' : ''}" data-act="docf" data-cat="${k}">${ic} ${n}</button>`).join('')}</div>`;
  h += `<div id="docList">${docListHtml()}</div>`;
  h += `<p class="small" style="margin:12px 4px">Şəkillər yalnız bu telefonda saxlanılır. Bitmə tarixi yazsan, Radara avtomatik düşür.</p>`;
  return h;
}
function docListHtml() {
  const q = docQuery.toLocaleLowerCase('az');
  const list = S.docs.filter(d => (!docFilter || d.cat === docFilter) && (!q || (d.title + ' ' + (d.note || '')).toLocaleLowerCase('az').includes(q)))
    .sort((a, b) => b.created - a.created);
  return list.length ? `<div class="docgrid">${list.map(docCard).join('')}</div>` : card([], S.docs.length ? 'Tapılmadı' : 'Hələ sənəd yoxdur.<br>Pasport, zəmanət talonu, qəbz şəklini çək və saxla.');
}
function docForm(id) {
  const d = S.docs.find(x => x.id === id);
  docDraft = d ? JSON.parse(JSON.stringify(d)) : { id: null, title: '', cat: 'sexsi', expiry: '', note: '', photos: [] };
  docDraft.newPhotos = []; docDraft.removed = [];
  renderDocForm();
}
function renderDocForm() {
  const d = docDraft;
  openSheet(`<h3>${d.id ? 'Sənəd' : 'Yeni sənəd'}</h3>
    <div class="field"><label>Adı</label><input id="fDTitle" value="${esc(d.title)}" placeholder="Məs: Pasport, Soyuducu zəmanəti"></div>
    <div class="field"><label>Kateqoriya</label><div class="chips" id="fDCat">${Object.entries(DOC_CATS).map(([k, [ic, n]]) => `<button class="chip ${k === d.cat ? 'on' : ''}" data-act="dcat" data-cat="${k}">${ic} ${n}</button>`).join('')}</div></div>
    <div class="field"><label>Bitmə tarixi (istəyə bağlı)</label><input type="date" id="fDExp" value="${d.expiry || ''}"></div>
    <div class="field"><label>Qeyd</label><input id="fDNote" value="${esc(d.note)}" placeholder="Məs: nömrəsi, harada saxlanır"></div>
    <div class="field"><label>Şəkillər</label><div class="photos">
      ${d.photos.map(f => `<div class="ph"><img data-fid="${f}"><button data-act="dphdel" data-fid="${f}">✕</button></div>`).join('')}
      ${d.newPhotos.map((b, i) => `<div class="ph"><img src="${b.url}"><button data-act="dnewdel" data-i="${i}">✕</button></div>`).join('')}
      <label class="ph add">📷<input type="file" id="fDFile" accept="image/*" multiple hidden></label></div></div>
    <div class="btns">${d.id ? `<button class="btn red" data-act="ddel" data-id="${d.id}" id="btnDDel">Sil</button>` : ''}<button class="btn sec" data-act="dclose">Bağla</button><button class="btn" data-act="dsave">Yadda saxla</button></div>`);
  hydrateImgs($('#sheetBox'));
}
function keepDocDraft() {
  if (!docDraft) return;
  docDraft.title = val('fDTitle'); docDraft.expiry = val('fDExp'); docDraft.note = val('fDNote');
  const on = document.querySelector('#fDCat .chip.on'); if (on) docDraft.cat = on.dataset.cat;
}
async function saveDoc() {
  keepDocDraft();
  const d = docDraft; const title = cleanTitle(d.title);
  if (!title) { toast('Ad yaz'); return; }
  toast('Saxlanılır…');
  const ids = [];
  for (const p of d.newPhotos) { const fid = 'f' + uid(); try { await idbPut(fid, p.blob); ids.push(fid); } catch (e) { toast('Şəkil saxlanmadı'); } URL.revokeObjectURL(p.url); }
  for (const f of d.removed) { try { await idbDel(f); } catch (e) {} delete imgCache[f]; }
  let doc = d.id && S.docs.find(x => x.id === d.id);
  if (!doc) { doc = { id: uid(), created: Date.now(), photos: [], radarId: null }; S.docs.push(doc); }
  Object.assign(doc, { title, cat: d.cat, expiry: d.expiry || null, note: d.note, photos: d.photos.concat(ids) });
  // bitmə tarixi → Radar
  const rtype = doc.cat === 'zemanet' ? 'zemanet' : 'sened';
  let r = doc.radarId && S.radar.find(x => x.id === doc.radarId);
  if (doc.expiry) {
    if (r) Object.assign(r, { title, date: doc.expiry, type: rtype, done: false, notifiedDay: r.date === doc.expiry ? r.notifiedDay : null });
    else { addRadar({ title, date: doc.expiry, rtype }); doc.radarId = S.radar[S.radar.length - 1].id; }
  } else if (r) { S.radar = S.radar.filter(x => x.id !== r.id); doc.radarId = null; }
  docDraft = null; save(); closeSheet(); render(); toast('Sənəd saxlanıldı ✓');
}
function docView(id) {
  const d = S.docs.find(x => x.id === id); if (!d) return;
  const C = DOC_CATS[d.cat] || DOC_CATS.diger;
  openSheet(`<h3>${C[0]} ${esc(d.title)}</h3>
    <div class="small">${C[1]}${d.expiry ? ' · bitir: ' + fmtDate(d.expiry) + ' ' + parseYmd(d.expiry).getFullYear() : ''}</div>
    ${d.note ? `<p>${esc(d.note)}</p>` : ''}
    <div class="bigphotos">${d.photos.map(f => `<img data-fid="${f}" data-act="photo">`).join('') || '<div class="empty">Şəkil yoxdur</div>'}</div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="docedit" data-id="${id}">Düzəlt</button></div>`);
  hydrateImgs($('#sheetBox'));
}
function photoFull(src) {
  const o = document.createElement('div'); o.className = 'full'; o.innerHTML = `<img src="${src}">`;
  o.addEventListener('click', () => o.remove()); document.body.appendChild(o);
}

// ───────────────────────── 🔔 Bağlı proqramda bildiriş (push) ─────────────────────────
let pushT = null, pushInfo = '';
function deviceId() {
  if (!S.settings.deviceId) { S.settings.deviceId = (crypto.randomUUID ? crypto.randomUUID() : uid() + '-' + uid()).toLowerCase(); localStorage.setItem(KEY, JSON.stringify(S)); }
  return S.settings.deviceId;
}
function b64uToU8(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); }
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && location.protocol === 'https:';
function buildSchedule() {
  const now = Date.now(), lim = now + 60 * 86400e3, items = [];
  const at = (d, hm) => { const [y, m, dd] = d.split('-').map(Number); const [h, mi] = (hm || '09:00').split(':').map(Number); return new Date(y, m - 1, dd, h, mi).getTime(); };
  for (const t of S.tasks) {
    if (t.done || !t.date) continue;
    let d = t.date;
    for (let k = 0; k < (t.repeat ? 14 : 1); k++) {
      const a = at(d, t.time || '09:00');
      if (a > lim) break;
      if (a > now) items.push({ at: a, title: '⏰ ' + t.title, body: fmtDate(d) + (t.time ? ' · ' + t.time : '') + (t.amount ? ' · ' + t.amount + ' ₼' : ''), tag: 't' + t.id + k });
      if (!t.repeat) break;
      d = nextRepeat(d, t.repeat);
    }
  }
  for (const r of S.radar) {
    if (r.done) continue;
    for (const back of [...new Set([r.alertDays, 7, 1, 0])].filter(b => b <= r.alertDays)) {
      const d = ymd(addDays(parseYmd(r.date), -back)), a = at(d, '09:00');
      if (a > now && a < lim) items.push({ at: a, title: '📡 ' + r.title, body: (back === 0 ? 'Bu gündür!' : back + ' gün qalıb') + (r.amount ? ' · ' + r.amount + ' ₼' : ''), tag: 'r' + r.id + back });
    }
  }
  if (S.settings.jRemind) for (let k = 0; k < 14; k++) {
    const d = ymd(addDays(new Date(), k)); if (jEntry(d)) continue;
    const a = at(d, S.settings.jTime || '21:00'); if (a > now) items.push({ at: a, title: '📒 Gündəlik', body: 'Bu gün necə keçdi? Bir neçə cümlə yaz.', tag: 'j' + d });
  }
  const oil = carOil();
  if (oil != null && oil <= 500) { const a = at(ymd(addDays(new Date(), 1)), '10:00'); items.push({ at: a, title: '🛢️ Yağ dəyişmə', body: oil <= 0 ? 'Vaxtı keçib!' : oil + ' km qalıb', tag: 'oil' }); }
  return items.sort((a, b) => a.at - b.at).slice(0, 250);
}
async function pushSync() {
  if (!S.settings.push || !pushSupported()) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (!sub) { pushInfo = 'Abunəlik itib — yenidən aç'; return; }
    const r = await fetch('/api/push/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deviceId(), sub: sub.toJSON(), items: buildSchedule() }) });
    const j = await r.json().catch(() => ({}));
    pushInfo = r.ok ? `Sinxron ✓ · ${j.count} xatırlatma planlaşdırılıb` : 'Server: ' + (j.error || r.status);
  } catch (e) { pushInfo = 'Sinxron alınmadı (internet?)'; }
}
function queuePush() { if (!S.settings.push) return; clearTimeout(pushT); pushT = setTimeout(pushSync, 2500); }
async function pushEnable() {
  if (!pushSupported()) throw new Error('Bu brauzer bağlı proqramda bildirişi dəstəkləmir');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Bildiriş icazəsi verilmədi (telefon ayarlarından aç)');
  const reg = await navigator.serviceWorker.ready;
  const kr = await fetch('/api/push/key'); const k = await kr.json().catch(() => ({}));
  if (!k.key) throw new Error('Server açarı alınmadı: ' + (k.error || kr.status));
  let sub = await reg.pushManager.getSubscription();
  if (sub && S.settings.pushKey && S.settings.pushKey !== k.key) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToU8(k.key) });
  S.settings.push = true; S.settings.pushKey = k.key; save();
  await pushSync();
}
async function pushDisable() {
  try { const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
  try { await fetch('/api/push/off', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deviceId() }) }); } catch (e) {}
  S.settings.push = false; save();
}

// ───────────────────────── 💡 Kommunal ─────────────────────────
const UTIL_TYPES = {
  isiq: ['💡', 'İşıq', 'kVt·s'], qaz: ['🔥', 'Qaz', 'm³'], su: ['🚰', 'Su', 'm³'], internet: ['🌐', 'İnternet', ''],
  telefon: ['📞', 'Telefon', ''], zibil: ['🗑️', 'Zibil', ''], istilik: ['♨️', 'İstilik', ''], diger: ['🏠', 'Digər', '']
};
const ymNow = () => todayYmd().slice(0, 7);
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const ymName = ym => { const [y, m] = ym.split('-').map(Number); return AYLAR[m - 1] + ' ' + y; };
const utilSvc = id => S.util.services.find(x => x.id === id);
function utilReadings(sid) { return S.util.readings.filter(r => r.sid === sid).sort((a, b) => (a.date + a.created).localeCompare(b.date + b.created)); }
function utilLastUse(sid) {
  const r = utilReadings(sid); if (r.length < 2) return null;
  const a = r[r.length - 2], b = r[r.length - 1];
  return { use: Math.round((b.value - a.value) * 100) / 100, from: a.date, to: b.date, value: b.value };
}
const utilPaid = (sid, ym) => S.util.payments.filter(p => p.sid === sid && p.period === ym).reduce((s, p) => s + (p.amount || 0), 0);
const utilMonthTotal = ym => S.util.payments.filter(p => p.period === ym).reduce((s, p) => s + (p.amount || 0), 0);
function utilEstimate(s) { const u = utilLastUse(s.id); return u && s.rate ? Math.round(u.use * s.rate * 100) / 100 : (s.fixed || null); }
function nextPayDate(day, skipThisMonth) {
  const t = new Date(); let d = new Date(t.getFullYear(), t.getMonth(), 1);
  if (skipThisMonth) d = new Date(t.getFullYear(), t.getMonth() + 1, 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  if (!skipThisMonth && ymd(d) < todayYmd()) return nextPayDate(day, true);
  return ymd(d);
}
function utilSyncRadar(s) {
  let r = s.radarId && S.radar.find(x => x.id === s.radarId);
  if (s.payDay) {
    const paid = utilPaid(s.id, ymNow()) > 0;
    const date = nextPayDate(s.payDay, paid);
    const o = { title: s.name + ' ödənişi', date, type: 'odenis', repeat: 'monthly', amount: s.fixed || null, utilSid: s.id };
    if (r) { if (r.date !== date) r.notifiedDay = null; Object.assign(r, o, { done: false }); }
    else { addRadar(Object.assign({ rtype: 'odenis', alertDays: 3 }, o)); r = S.radar[S.radar.length - 1]; r.utilSid = s.id; s.radarId = r.id; }
  } else if (r) { S.radar = S.radar.filter(x => x.id !== r.id); s.radarId = null; }
}
function utilAddPayment(sid, amount, period, date, fromRadar) {
  const s = utilSvc(sid); if (!s) return;
  S.util.payments.push({ id: uid(), sid, amount: amount || 0, period: period || ymNow(), date: date || todayYmd(), created: Date.now() });
  if (!fromRadar && s.radarId) { const r = S.radar.find(x => x.id === s.radarId); if (r && (period || ymNow()) >= r.date.slice(0, 7)) { r.date = nextRepeat(r.date, 'monthly'); r.notifiedDay = null; } }
}
function utilEnsure(type) {
  let s = S.util.services.find(x => x.type === type);
  if (!s) { const T = UTIL_TYPES[type] || UTIL_TYPES.diger; s = { id: uid(), type, name: T[1], unit: T[2], rate: null, fixed: null, payDay: null, code: '', radarId: null, created: Date.now() }; S.util.services.push(s); }
  return s;
}
function utilCard(s) {
  const T = UTIL_TYPES[s.type] || UTIL_TYPES.diger, ym = ymNow(), paid = utilPaid(s.id, ym), u = utilLastUse(s.id), est = utilEstimate(s);
  const r = s.radarId && S.radar.find(x => x.id === s.radarId);
  return `<div class="ucard">
    <div class="uhead" data-act="usvc" data-id="${s.id}"><span class="uic">${T[0]}</span><div class="main"><div class="t">${esc(s.name)}</div>
      <div class="s">${paid ? `<span class="badge b-grn">✓ Bu ay ${money(paid)}</span>` : `<span class="badge ${r && daysLeft(r.date) <= 3 ? 'b-red' : 'b-org'}">Bu ay ödənilməyib</span>`}${r ? `<span class="badge">Son gün: ${fmtDate(r.date)}</span>` : ''}</div></div><span class="more">›</span></div>
    ${u ? `<div class="uuse">Son sərfiyyat: <b>${u.use} ${esc(s.unit)}</b>${est && s.rate ? ` ≈ <b>${money(est)}</b>` : ''} <span class="small">(${fmtDate(u.from)} → ${fmtDate(u.to)})</span></div>` : ''}
    <div class="ubtns">${s.unit ? `<button class="btn sec" data-act="uread" data-id="${s.id}">📟 Göstərici</button>` : ''}<button class="btn ${paid ? 'sec' : ''}" data-act="upay" data-id="${s.id}">💳 Ödədim</button></div>
  </div>`;
}
function utilChart() {
  const months = [...Array(6)].map((_, i) => ymAdd(ymNow(), i - 5));
  const vals = months.map(utilMonthTotal), max = Math.max(...vals, 1);
  if (!vals.some(v => v)) return '';
  return `<div class="chart">${months.map((m, i) => `<div class="bar"><span>${vals[i] ? Math.round(vals[i]) : ''}</span><i style="height:${Math.max(4, vals[i] / max * 90)}px" class="${m === ymNow() ? 'cur' : ''}"></i><small>${AYLAR[+m.slice(5) - 1].slice(0, 3)}</small></div>`).join('')}</div>`;
}
function viewUtil() {
  const ym = ymNow();
  let h = backBar('💡 Kommunal');
  h += `<div class="money"><div><span>Bu ay</span><b>${money(utilMonthTotal(ym))}</b></div><div><span>Ötən ay</span><b>${money(utilMonthTotal(ymAdd(ym, -1)))}</b></div><div><span>Bu il</span><b>${money(S.util.payments.filter(p => p.period.startsWith(ym.slice(0, 4))).reduce((s, p) => s + p.amount, 0))}</b></div></div>`;
  h += utilChart();
  if (S.util.services.length) h += S.util.services.map(utilCard).join('');
  const have = new Set(S.util.services.map(s => s.type));
  const pre = Object.entries(UTIL_TYPES).filter(([k]) => !have.has(k) && k !== 'diger');
  h += `<h2>${S.util.services.length ? 'Əlavə et' : 'Xidmətləri seç'}</h2><div class="chips">${pre.map(([k, [ic, n]]) => `<button class="chip" data-act="upreset" data-type="${k}">${ic} ${n}</button>`).join('')}<button class="chip" data-act="usvcadd">+ Başqa</button></div>`;
  h += `<p class="small" style="margin:12px 4px">Ödəniş günü yazsan, Radara düşür və vaxtında xatırladır. Tarif yazsan, sərfiyyatdan məbləği hesablayır. Səslə də olar: "işıq pulu 25 manat ödədim", "qaz sayğacı 1250".</p>`;
  return h;
}
function utilSvcForm(id, type) {
  const s = utilSvc(id) || { type: type || 'diger', name: (UTIL_TYPES[type] || UTIL_TYPES.diger)[1], unit: (UTIL_TYPES[type] || UTIL_TYPES.diger)[2], rate: '', fixed: '', payDay: '', code: '' };
  openSheet(`<h3>${(UTIL_TYPES[s.type] || UTIL_TYPES.diger)[0]} ${id ? 'Xidmət' : 'Yeni xidmət'}</h3>
    <div class="field"><label>Növ</label><div class="chips" id="fUType">${Object.entries(UTIL_TYPES).map(([k, [ic, n]]) => `<button class="chip ${k === s.type ? 'on' : ''}" data-act="utype" data-type="${k}">${ic} ${n}</button>`).join('')}</div></div>
    <div class="grid2"><div class="field"><label>Adı</label><input id="fUName" value="${esc(s.name)}"></div>
    <div class="field"><label>Ölçü vahidi</label><input id="fUUnit" value="${esc(s.unit)}" placeholder="kVt·s, m³ (boş = sayğacsız)"></div></div>
    <div class="grid2"><div class="field"><label>Tarif (₼ / vahid)</label><input type="number" inputmode="decimal" step="0.001" id="fURate" value="${s.rate || ''}"></div>
    <div class="field"><label>Sabit aylıq (₼)</label><input type="number" inputmode="decimal" id="fUFixed" value="${s.fixed || ''}" placeholder="İnternet üçün"></div></div>
    <div class="grid2"><div class="field"><label>Ödəniş günü (ayın)</label><input type="number" inputmode="numeric" min="1" max="31" id="fUDay" value="${s.payDay || ''}" placeholder="Məs: 10"></div>
    <div class="field"><label>Abonent kodu</label><input id="fUCode" value="${esc(s.code)}" placeholder="İstəyə bağlı"></div></div>
    <div class="btns">${id ? `<button class="btn red" data-act="usvcdel" data-id="${id}">Sil</button>` : ''}<button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="usvcsave" data-id="${id || ''}">Yadda saxla</button></div>`);
}
function utilDetail(id) {
  const s = utilSvc(id); if (!s) return;
  const T = UTIL_TYPES[s.type] || UTIL_TYPES.diger;
  const rd = utilReadings(id).slice().reverse().slice(0, 12);
  const pays = S.util.payments.filter(p => p.sid === id).sort((a, b) => (b.period + b.date).localeCompare(a.period + a.date)).slice(0, 12);
  const rows = rd.map((r, i) => { const prev = rd[i + 1]; const use = prev ? Math.round((r.value - prev.value) * 100) / 100 : null;
    return `<div class="row"><div class="main"><div class="t">${r.value} ${esc(s.unit)}</div><div class="s">${fmtDate(r.date)}${use != null ? ` · <b>+${use}</b>${s.rate ? ' ≈ ' + money(use * s.rate) : ''}` : ''}</div></div><button class="more" data-act="ureaddel" data-id="${r.id}">✕</button></div>`; });
  const prow = pays.map(p => `<div class="row"><div class="main"><div class="t">${money(p.amount)}</div><div class="s">${ymName(p.period)} · ödənilib ${fmtDate(p.date)}</div></div><button class="more" data-act="upaydel" data-id="${p.id}">✕</button></div>`);
  openSheet(`<h3>${T[0]} ${esc(s.name)}</h3>
    ${s.code ? `<div class="small">Abonent kodu: <b>${esc(s.code)}</b></div>` : ''}
    <div class="small">${s.rate ? 'Tarif: ' + s.rate + ' ₼/' + esc(s.unit) + ' · ' : ''}${s.payDay ? 'Ödəniş günü: ayın ' + s.payDay + '-i' : 'Ödəniş günü yazılmayıb'}</div>
    ${s.unit ? `<h2>Göstəricilər</h2>${card(rows, 'Hələ yoxdur')}` : ''}
    <h2>Ödənişlər</h2>${card(prow, 'Hələ yoxdur')}
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn sec" data-act="usvcedit" data-id="${id}">⚙️ Düzəlt</button></div>`);
}
function utilReadForm(id) {
  const s = utilSvc(id); if (!s) return;
  const last = utilReadings(id).slice(-1)[0];
  openSheet(`<h3>📟 ${esc(s.name)} — göstərici</h3>
    ${last ? `<div class="small">Əvvəlki: <b>${last.value} ${esc(s.unit)}</b> (${fmtDate(last.date)})</div>` : ''}
    <div class="grid2"><div class="field"><label>Göstərici (${esc(s.unit)})</label><input type="number" inputmode="decimal" id="fRVal" placeholder="${last ? last.value : ''}"></div>
    <div class="field"><label>Tarix</label><input type="date" id="fRDate" value="${todayYmd()}"></div></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="ureadsave" data-id="${id}">Yadda saxla</button></div>`);
  setTimeout(() => { const i = $('#fRVal'); if (i) i.focus(); }, 60);
}
function utilPayForm(id) {
  const s = utilSvc(id); if (!s) return;
  const est = utilEstimate(s);
  openSheet(`<h3>💳 ${esc(s.name)} — ödəniş</h3>
    <div class="grid2"><div class="field"><label>Məbləğ (₼)</label><input type="number" inputmode="decimal" id="fPAmt" value="${est || ''}"></div>
    <div class="field"><label>Hansı ay üçün</label><input type="month" id="fPPer" value="${ymNow()}"></div></div>
    <div class="btns"><button class="btn sec" data-act="close">Bağla</button><button class="btn" data-act="upaysave" data-id="${id}">Yadda saxla</button></div>`);
  setTimeout(() => { const i = $('#fPAmt'); if (i) i.focus(); }, 60);
}

// ───────────────────────── 📒 Gündəlik ─────────────────────────
const MOODS = ['😄', '🙂', '😐', '😕', '😢', '😡', '😴', '🤒'];
let jTimer = null, jRec = null;
const jEntry = d => S.journal.find(j => j.date === d);
function jStreak() { let d = new Date(), n = 0; if (!jEntry(ymd(d))) d = addDays(d, -1); while (jEntry(ymd(d)) && n < 3650) { n++; d = addDays(d, -1); } return n; }
function jMemories() {
  const t = new Date(), out = [];
  const add = (d, label) => { const e = jEntry(ymd(d)); if (e && e.text.trim()) out.push([label, e]); };
  add(new Date(t.getFullYear() - 1, t.getMonth(), t.getDate()), '1 il əvvəl bu gün');
  add(new Date(t.getFullYear(), t.getMonth() - 1, t.getDate()), '1 ay əvvəl bu gün');
  add(addDays(t, -7), '1 həftə əvvəl');
  return out;
}
function viewJournal() {
  const td = todayYmd(), e = jEntry(td) || { text: '', mood: '' }, st = jStreak();
  let h = backBar('📒 Gündəlik');
  h += `<div class="jtop"><div><b>${GUNLER[new Date().getDay()]}, ${fmtDate(td)}</b>${st ? `<span class="fire"> · 🔥 ${st} gün ardıcıl</span>` : ''}</div></div>`;
  h += `<div class="chips" id="jMood">${MOODS.map(m => `<button class="chip ${e.mood === m ? 'on' : ''}" data-act="jmood" data-m="${m}">${m}</button>`).join('')}</div>`;
  h += `<textarea id="jText" rows="7" placeholder="Bu gün necə keçdi? Nə oldu, nə öyrəndin, nəyə şükür edirsən…">${esc(e.text)}</textarea>`;
  h += `<div class="btns" style="margin-top:8px">${(window.SpeechRecognition || window.webkitSpeechRecognition) ? `<button class="btn sec" data-act="jdict" id="btnJDict">🎙️ Danışaraq yaz</button>` : ''}<span class="small" id="jSaved" style="align-self:center;flex:1;text-align:right"></span></div>`;
  const mem = jMemories();
  if (mem.length) h += `<h2>✨ Xatirələr</h2>` + mem.map(([l, x]) => `<div class="card jmem" data-act="jopen" data-d="${x.date}"><div class="small">${l} ${x.mood || ''}</div><div>${esc(x.text.slice(0, 220))}${x.text.length > 220 ? '…' : ''}</div></div>`).join('');
  const past = S.journal.filter(j => j.date !== td && j.text.trim()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  if (past.length) h += `<h2>Əvvəlki günlər</h2>` + card(past.map(j => `<div class="row" data-act="jopen" data-d="${j.date}"><div style="font-size:22px">${j.mood || '📄'}</div><div class="main"><div class="t">${fmtDate(j.date)} ${parseYmd(j.date).getFullYear() !== new Date().getFullYear() ? parseYmd(j.date).getFullYear() : ''}</div><div class="s">${esc(j.text.slice(0, 80))}${j.text.length > 80 ? '…' : ''}</div></div></div>`), '');
  h += `<div class="field" style="margin-top:14px"><label>Axşam xatırlatması</label><div class="chips"><button class="chip ${S.settings.jRemind ? 'on' : ''}" data-act="jremind" data-v="1">Hər axşam ${S.settings.jTime || '21:00'}</button><button class="chip ${!S.settings.jRemind ? 'on' : ''}" data-act="jremind" data-v="0">Xatırlatma yox</button></div>
    ${S.settings.jRemind ? `<input type="time" id="jTime" value="${S.settings.jTime || '21:00'}" style="margin-top:6px;width:auto">` : ''}</div>`;
  h += `<p class="small" style="margin:12px 4px">Gündəlik yalnız bu telefonda saxlanılır.</p>`;
  return h;
}
function jSave(text, mood) {
  const td = todayYmd(); let e = jEntry(td);
  if (!e) { e = { id: uid(), date: td, text: '', mood: '', created: Date.now() }; S.journal.push(e); }
  if (text != null) e.text = text;
  if (mood != null) e.mood = mood;
  e.updated = Date.now();
  if (!e.text.trim() && !e.mood) S.journal = S.journal.filter(x => x !== e);
  save();
  const s = $('#jSaved'); if (s) s.textContent = 'Saxlanıldı ✓';
}
function jOpen(d) {
  const e = jEntry(d); if (!e) return;
  openSheet(`<h3>${e.mood || '📒'} ${fmtDate(d)} ${parseYmd(d).getFullYear()}</h3><div class="jfull">${esc(e.text).replace(/\n/g, '<br>')}</div>
    <div class="btns"><button class="btn red" data-act="jdel" data-d="${d}" id="btnJDel">Sil</button><button class="btn sec" data-act="close">Bağla</button></div>`);
}
function jDictate(btn) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
  if (jRec) { try { jRec.stop(); } catch (e) {} return; }
  const ta = $('#jText'); const base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
  jRec = new SR(); jRec.lang = S.settings.lang || 'az-AZ'; jRec.interimResults = true; jRec.continuous = true;
  let fin = '';
  jRec.onresult = ev => { let inter = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { if (ev.results[i].isFinal) fin += ev.results[i][0].transcript + ' '; else inter += ev.results[i][0].transcript; } const t = $('#jText'); if (t) t.value = base + fin + inter; };
  jRec.onend = () => { jRec = null; const b = $('#btnJDict'); if (b) b.textContent = '🎙️ Danışaraq yaz'; const t = $('#jText'); if (t) jSave(t.value.trim(), null); };
  jRec.onerror = () => {};
  try { jRec.start(); btn.textContent = '⏹ Dayandır'; } catch (e) { jRec = null; }
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  switch (act) {
    case 'upreset': { const s = utilEnsure(el.dataset.type); save(); utilSvcForm(s.id); break; }
    case 'usvcadd': utilSvcForm(null, 'diger'); break;
    case 'usvc': utilDetail(id); break;
    case 'usvcedit': utilSvcForm(id); break;
    case 'utype': {
      document.querySelectorAll('#fUType .chip').forEach(c => c.classList.toggle('on', c === el));
      const T = UTIL_TYPES[el.dataset.type]; const n = $('#fUName'), u = $('#fUUnit');
      if (n && (!n.value || Object.values(UTIL_TYPES).some(x => x[1] === n.value))) n.value = T[1];
      if (u && (!u.value || Object.values(UTIL_TYPES).some(x => x[2] === u.value))) u.value = T[2];
      break;
    }
    case 'usvcsave': {
      const on = document.querySelector('#fUType .chip.on');
      const o = { type: on ? on.dataset.type : 'diger', name: cleanTitle(val('fUName')) || 'Xidmət', unit: val('fUUnit'), rate: parseFloat(val('fURate')) || null, fixed: parseFloat(val('fUFixed')) || null, payDay: Math.min(31, Math.max(0, parseInt(val('fUDay'), 10) || 0)) || null, code: val('fUCode') };
      let s = id && utilSvc(id);
      if (s) Object.assign(s, o); else { s = Object.assign({ id: uid(), radarId: null, created: Date.now() }, o); S.util.services.push(s); }
      utilSyncRadar(s); save(); closeSheet(); render(); toast('Saxlanıldı ✓'); break;
    }
    case 'usvcdel': {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Əminsən?'; break; }
      const s = utilSvc(id); if (!s) break;
      if (s.radarId) S.radar = S.radar.filter(x => x.id !== s.radarId);
      S.util.services = S.util.services.filter(x => x.id !== id);
      S.util.readings = S.util.readings.filter(x => x.sid !== id);
      S.util.payments = S.util.payments.filter(x => x.sid !== id);
      save(); closeSheet(); render(); toast('Silindi'); break;
    }
    case 'uread': utilReadForm(id); break;
    case 'ureadsave': {
      const v = parseFloat(val('fRVal')); if (!isFinite(v)) { toast('Göstəricini yaz'); break; }
      const s = utilSvc(id); const last = utilReadings(id).slice(-1)[0];
      S.util.readings.push({ id: uid(), sid: id, value: v, date: val('fRDate') || todayYmd(), created: Date.now() });
      save(); closeSheet(); render();
      if (last) { const use = Math.round((v - last.value) * 100) / 100; toast(`Sərfiyyat: ${use} ${s.unit}${s.rate ? ' ≈ ' + money(use * s.rate) : ''}`); } else toast('İlk göstərici yazıldı ✓');
      break;
    }
    case 'ureaddel': S.util.readings = S.util.readings.filter(x => x.id !== id); save(); { const sid = (document.querySelector('[data-act=usvcedit]') || {}).dataset; if (sid && sid.id) utilDetail(sid.id); } render(); break;
    case 'upay': utilPayForm(id); break;
    case 'upaysave': {
      const a = parseFloat(val('fPAmt')); if (!a) { toast('Məbləği yaz'); break; }
      utilAddPayment(id, a, val('fPPer') || ymNow(), todayYmd());
      save(); closeSheet(); render(); toast('Ödəniş yazıldı ✓'); break;
    }
    case 'upaydel': S.util.payments = S.util.payments.filter(x => x.id !== id); save(); { const sid = (document.querySelector('[data-act=usvcedit]') || {}).dataset; if (sid && sid.id) utilDetail(sid.id); } render(); break;
    case 'rpay': { // Radardan "Ödədim" → kommunala da yaz
      const r = S.radar.find(x => x.id === id);
      if (r && r.utilSid && utilSvc(r.utilSid)) { utilAddPayment(r.utilSid, r.amount || utilEstimate(utilSvc(r.utilSid)) || 0, ymNow(), todayYmd(), true); save(); render(); }
      break;
    }
    // gündəlik
    case 'jmood': { const cur = (jEntry(todayYmd()) || {}).mood; jSave(null, cur === el.dataset.m ? '' : el.dataset.m); document.querySelectorAll('#jMood .chip').forEach(c => c.classList.toggle('on', c === el && cur !== el.dataset.m)); break; }
    case 'jdict': jDictate(el); break;
    case 'jopen': jOpen(el.dataset.d); break;
    case 'jdel': {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Əminsən?'; break; }
      S.journal = S.journal.filter(x => x.date !== el.dataset.d); save(); closeSheet(); render(); break;
    }
    case 'jremind': S.settings.jRemind = el.dataset.v === '1'; save(); render(); break;
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'jText') { clearTimeout(jTimer); const v = e.target.value; const s = $('#jSaved'); if (s) s.textContent = '…'; jTimer = setTimeout(() => jSave(v.trim(), null), 800); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'jTime') { S.settings.jTime = e.target.value || '21:00'; save(); render(); }
});

// ───────────────────────── Modul hadisələri ─────────────────────────
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  const H = () => S.habits.find(x => x.id === id);
  switch (act) {
    case 'undo': doUndo(); break;
    case 'settings': settingsForm(); break;
    // vərdiş
    case 'hplus': { const h = H(); if (!h) break; const td = todayYmd(); h.log[td] = (h.log[td] || 0) + 1; buzz(); if (h.log[td] === h.target) toast(`${h.icon} ${h.name} — bu gün tamam! 🔥 ${habitStreak(h)} gün`); save(); render(); break; }
    case 'hminus': { const h = H(); if (!h) break; const td = todayYmd(); h.log[td] = Math.max(0, (h.log[td] || 0) - 1); save(); render(); break; }
    case 'hadd': habitForm(null); break;
    case 'hedit': habitForm(id); break;
    case 'hicon': document.querySelectorAll('#fHIcon .chip').forEach(c => c.classList.toggle('on', c === el)); break;
    case 'hpreset': S.habits.push({ id: uid(), icon: el.dataset.ic, name: el.dataset.name, target: +el.dataset.t || 1, log: {}, created: Date.now() }); save(); render(); break;
    case 'hsave': {
      const name = cleanTitle(val('fHName')); if (!name) { toast('Ad yaz'); break; }
      const on = document.querySelector('#fHIcon .chip.on'); const o = { name, icon: on ? on.dataset.ic : '🎯', target: Math.max(1, parseInt(val('fHTarget'), 10) || 1) };
      const h = id && H(); if (h) Object.assign(h, o); else S.habits.push(Object.assign({ id: uid(), log: {}, created: Date.now() }, o));
      save(); closeSheet(); render(); break;
    }
    case 'hdel': closeSheet(); softDelete('habits', id, 'Vərdiş silindi'); break;
    // maşın
    case 'cadd': carForm(null, el.dataset.type); break;
    case 'cedit': carForm(id); break;
    case 'ctype': document.querySelectorAll('#fCType .chip').forEach(c => c.classList.toggle('on', c === el)); break;
    case 'csave': {
      const on = document.querySelector('#fCType .chip.on');
      const o = { type: on ? on.dataset.type : 'diger', date: val('fCDate') || todayYmd(), amount: parseFloat(val('fCAmt')) || null, km: parseInt(val('fCKm'), 10) || null, liters: parseFloat(val('fCLit')) || null, note: val('fCNote') };
      if (!o.amount && !o.km && !o.note) { toast('Məbləğ və ya km yaz'); break; }
      const c = id && S.car.entries.find(x => x.id === id);
      if (c) { Object.assign(c, o); if (o.type === 'yag' && o.km) S.car.lastOilKm = o.km; } else addCar(o);
      save(); closeSheet(); render(); toast('Qeyd olundu ✓'); break;
    }
    case 'cdel': closeSheet(); softDelete('car', id, 'Qeyd silindi'); break;
    case 'csettings': carSettingsForm(); break;
    case 'csetsave': S.car.name = val('fCarName'); S.car.oilEvery = parseInt(val('fOilEvery'), 10) || 10000; S.car.lastOilKm = parseInt(val('fOilLast'), 10) || null; save(); closeSheet(); render(); break;
    // sənəd
    case 'docadd': docForm(null); break;
    case 'docview': docView(id); break;
    case 'docedit': docForm(id); break;
    case 'docf': docFilter = el.dataset.cat; render(); break;
    case 'dcat': document.querySelectorAll('#fDCat .chip').forEach(c => c.classList.toggle('on', c === el)); break;
    case 'dphdel': keepDocDraft(); docDraft.photos = docDraft.photos.filter(f => f !== el.dataset.fid); docDraft.removed.push(el.dataset.fid); renderDocForm(); break;
    case 'dnewdel': keepDocDraft(); { const p = docDraft.newPhotos.splice(+el.dataset.i, 1)[0]; if (p) URL.revokeObjectURL(p.url); } renderDocForm(); break;
    case 'dclose': if (docDraft) docDraft.newPhotos.forEach(p => URL.revokeObjectURL(p.url)); docDraft = null; closeSheet(); break;
    case 'dsave': saveDoc(); break;
    case 'ddel': {
      if (el.dataset.sure !== '1') { el.dataset.sure = '1'; el.textContent = 'Əminsən?'; break; }
      const d = S.docs.find(x => x.id === id); if (!d) break;
      for (const f of d.photos) { try { await idbDel(f); } catch (er) {} delete imgCache[f]; }
      if (d.radarId) S.radar = S.radar.filter(x => x.id !== d.radarId);
      S.docs = S.docs.filter(x => x.id !== id); docDraft = null; save(); closeSheet(); render(); toast('Sənəd silindi'); break;
    }
    case 'photo': if (el.src) photoFull(el.src); break;
    // push
    case 'pushon': {
      el.disabled = true; el.textContent = 'Qoşulur…';
      try { await pushEnable(); toast('Bağlı proqramda bildiriş açıldı ✓'); } catch (er) { toast(er.message || 'Alınmadı'); }
      settingsForm(); break;
    }
    case 'pushoff': await pushDisable(); toast('Söndürüldü'); settingsForm(); break;
    case 'pushtest': {
      el.disabled = true; el.textContent = 'Göndərilir…';
      try {
        await pushSync();
        const r = await fetch('/api/push/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: deviceId() }) });
        const j = await r.json(); toast(j.ok ? 'Göndərildi — proqramı bağla, bildirişə bax' : 'Alınmadı: ' + (j.error || j.status));
      } catch (er) { toast('Server cavab vermədi'); }
      el.disabled = false; el.textContent = '🔔 Test bildirişi göndər'; break;
    }
  }
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'fDFile' || !docDraft) return;
  keepDocDraft();
  for (const f of e.target.files) { const blob = await compressImage(f); docDraft.newPhotos.push({ blob, url: URL.createObjectURL(blob) }); }
  renderDocForm();
});
document.addEventListener('input', e => {
  if (e.target.id === 'fDocQ') { docQuery = e.target.value; const l = $('#docList'); if (l) { l.innerHTML = docListHtml(); hydrateImgs(l); } }
});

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
      if (t.done || t.repeat) buzz();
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
    case 'tdel': closeSheet(); softDelete('tasks', id, 'Tapşırıq silindi'); break;
    case 'tclear': S.tasks = S.tasks.filter(x => !x.done); save(); render(); break;
    case 'qtask': quickTask(); break;
    case 'qshop': quickShop(); break;
    case 'sdone': { const x = S.shop.find(s => s.id === id); if (x) { x.done = !x.done; save(); render(); } break; }
    case 'sdel': softDelete('shop', id, 'Silindi'); break;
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
    case 'rdel': closeSheet(); softDelete('radar', id, 'Tarix silindi'); break;
    case 'rpay': {
      const r = R(); if (!r) break;
      if (r.repeat) { r.date = nextRepeat(r.date, r.repeat); r.notifiedDay = null; toast('✓ Növbəti: ' + niceDate(r.date)); }
      else { r.done = true; toast('✓ Bitdi'); }
      save(); render(); break;
    }
    case 'reclisten': { const SR = window.SpeechRecognition || window.webkitSpeechRecognition; $('#prevBox').innerHTML = ''; $('#fSpeech').value = ''; if (SR) startRec(SR); break; }
    case 'analyze': stopRec(); analyze(); break;
    case 'pkind': { const it = pending[+el.dataset.i]; if (!it) break; it.kind = { task: 'shop', shop: 'radar', radar: 'car', car: 'task' }[it.kind] || 'task'; if (it.kind === 'radar' && !it.rtype) it.rtype = 'diger'; if (it.kind === 'car' && !it.ctype) it.ctype = 'diger'; renderPreview('düzəldilib'); break; }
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
document.addEventListener('visibilitychange', () => { if (!document.hidden) { render(); checkDue(); queuePush(); } });
if (S.settings.push) setTimeout(pushSync, 3000);

// test üçün
window.Gundem = { utilLastUse, utilMonthTotal, jStreak, parseLocal, sanitize, extractWhen, buildSchedule, habitStreak, carFuel, carOil, get state() { return S; } };
})();
