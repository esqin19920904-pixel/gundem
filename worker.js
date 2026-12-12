// Gündəm — Cloudflare Worker girişi (v1.2)
// /api/parse → AI təhlili · /api/push/* → bağlı proqramda bildiriş · qalan hər şey → statik fayllar
import { DurableObject } from 'cloudflare:workers';
import { onRequestGet, onRequestPost } from './parse.js';
import { generateVapid, sendPush } from './webpush.js';

const J = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});
const KEYS_BOX = 'vapid-keys';
const validId = id => typeof id === 'string' && /^[a-z0-9-]{8,64}$/.test(id);

// Hər cihaz üçün bir "qutu": abunəlik + gələcək xatırlatmalar + zəngli saat (alarm)
export class PushBox extends DurableObject {
  async getKeys() {
    let k = await this.ctx.storage.get('vapid');
    if (!k) { k = await generateVapid(); await this.ctx.storage.put('vapid', k); }
    return k;
  }
  async keys() { return this.env.PUSH.get(this.env.PUSH.idFromName(KEYS_BOX)).getKeys(); }

  async sync(data) {
    const now = Date.now();
    const items = (Array.isArray(data.items) ? data.items : [])
      .filter(i => i && typeof i.at === 'number' && i.at > now - 60000 && typeof i.title === 'string')
      .map(i => ({ at: i.at, title: i.title.slice(0, 120), body: String(i.body || '').slice(0, 200), tag: String(i.tag || '').slice(0, 60) }))
      .sort((a, b) => a.at - b.at).slice(0, 300);
    await this.ctx.storage.put({ sub: data.sub, items, subject: data.subject });
    await this.schedule(items);
    return { ok: true, count: items.length, next: items[0] ? items[0].at : null };
  }
  async schedule(items) {
    if (items.length) await this.ctx.storage.setAlarm(Math.max(items[0].at, Date.now() + 1000));
    else await this.ctx.storage.deleteAlarm();
  }
  async off() { await this.ctx.storage.deleteAll(); return { ok: true }; }
  async test() {
    const sub = await this.ctx.storage.get('sub');
    if (!sub) return { ok: false, error: 'Abunəlik yoxdur' };
    const subject = (await this.ctx.storage.get('subject')) || 'mailto:gundem@example.com';
    const status = await sendPush(sub, { title: '🔔 Gündəm', body: 'Bağlı proqramda bildiriş işləyir ✓', tag: 'test' }, await this.keys(), subject);
    if (status === 404 || status === 410) await this.ctx.storage.deleteAll();
    return { ok: status >= 200 && status < 300, status };
  }
  async alarm() {
    const sub = await this.ctx.storage.get('sub');
    if (!sub) return;
    const subject = (await this.ctx.storage.get('subject')) || 'mailto:gundem@example.com';
    let items = (await this.ctx.storage.get('items')) || [];
    const now = Date.now();
    const due = items.filter(i => i.at <= now + 30000);
    items = items.filter(i => i.at > now + 30000);
    const keys = await this.keys();
    for (const it of due.slice(0, 10)) {
      if (now - it.at > 6 * 3600e3) continue; // 6 saatdan köhnəsini göndərmə
      try {
        const status = await sendPush(sub, { title: it.title, body: it.body, tag: it.tag }, keys, subject);
        if (status === 404 || status === 410) { await this.ctx.storage.deleteAll(); return; }
      } catch (e) { /* növbətiyə keç */ }
    }
    await this.ctx.storage.put('items', items);
    await this.schedule(items);
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const p = url.pathname;

    if (p === '/api/parse') {
      if (request.method === 'GET') return onRequestGet({ request, env });
      if (request.method === 'POST') return onRequestPost({ request, env });
      return J({ error: 'Method not allowed' }, 405);
    }

    if (p.startsWith('/api/push/')) {
      if (!env.PUSH) return J({ error: 'Push qurulmayıb' }, 503);
      try {
        if (p === '/api/push/key' && request.method === 'GET') {
          const k = await env.PUSH.get(env.PUSH.idFromName(KEYS_BOX)).getKeys();
          return J({ key: k.pub });
        }
        if (request.method !== 'POST') return J({ error: 'Method not allowed' }, 405);
        const body = await request.json().catch(() => ({}));
        if (!validId(body.id)) return J({ error: 'id düzgün deyil' }, 400);
        const box = env.PUSH.get(env.PUSH.idFromName('dev:' + body.id));
        if (p === '/api/push/sync') {
          const s = body.sub;
          if (!s || typeof s.endpoint !== 'string' || !s.endpoint.startsWith('https://') || !s.keys || !s.keys.p256dh || !s.keys.auth)
            return J({ error: 'Abunəlik düzgün deyil' }, 400);
          return J(await box.sync({ sub: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } }, items: body.items, subject: url.origin }));
        }
        if (p === '/api/push/test') return J(await box.test());
        if (p === '/api/push/off') return J(await box.off());
        return J({ error: 'Tapılmadı' }, 404);
      } catch (e) {
        return J({ error: 'Server xətası', detail: String(e && e.message || e).slice(0, 200) }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
