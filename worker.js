// Gündəm — Cloudflare Worker girişi
// /api/parse → AI təhlili (parse.js), qalan hər şey → statik fayllar
import { onRequestGet, onRequestPost } from './parse.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/parse') {
      if (request.method === 'GET') return onRequestGet({ request, env });
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response('Method not allowed', { status: 405 });
    }
    return env.ASSETS.fetch(request);
  }
};
