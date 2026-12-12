// Gündəm — AI təhlil (Cloudflare Pages Function)
// Lazım olan: Pages → Settings → Bindings → Workers AI, adı: AI
// Modellər Cloudflare tərəfindən vaxtaşırı çıxarılır — biri işləməsə növbətisi sınanır.
const MODELS = [
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
  '@cf/google/gemma-4-26b-a4b-it',
  '@cf/qwen/qwen3-30b-a3b-fp8',
  '@cf/meta/llama-3.1-8b-instruct-fp8'
];

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export async function onRequestGet({ env }) {
  return json({ ok: true, ai: !!env.AI, app: 'gundem', v: '1.0.0' });
}

export async function onRequestPost({ request, env }) {
  if (!env.AI) return json({ error: 'AI bağlantısı qurulmayıb' }, 503);
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'JSON düzgün deyil' }, 400); }
  const text = String(body.text || '').trim();
  if (!text) return json({ error: 'Mətn boşdur' }, 400);
  if (text.length > 800) return json({ error: 'Mətn çox uzundur' }, 400);

  const today = /^\d{4}-\d{2}-\d{2}$/.test(body.today || '') ? body.today : new Date().toISOString().slice(0, 10);
  const sys = `Sən Azərbaycan dilində danışılan qısa əmrləri strukturlu siyahıya çevirən köməkçisən.
Bu gün: ${today} (${body.weekday || ''}), indi saat ${body.time || ''}.
İstifadəçinin mətnini ayrı-ayrı işlərə böl. Hər iş üçün:
- kind: "task" (ediləcək iş/xatırlatma), "shop" (alınacaq mal), "radar" (ödəniş, abunəlik, sənəd/pasport/vəsiqə müddəti, zəmanət, sığorta)
- title: qısa ad, Azərbaycan dilində. shop üçün yalnız malın adı ("çörək", "süd"), "al" sözü olmadan
- date: "YYYY-MM-DD" və ya null ("sabah" = bu gün + 1, "birisi gün" = +2, həftə günü = ən yaxın gələcək)
- time: "HH:MM" və ya null ("saat 3" gündüz deməkdir = 15:00, "səhər" 09:00, "axşam" 19:00)
- repeat: "daily" | "weekly" | "monthly" | "yearly" | ""
- amount: rəqəm (manat) və ya null
- rtype: yalnız radar üçün: "odenis" | "abune" | "sened" | "zemanet" | "sigorta" | "diger"
Bir neçə mal bir cümlədədirsə ("çörək və süd al") hər malı ayrıca shop yaz.
YALNIZ JSON qaytar, başqa heç nə yazma: {"items":[...]}`;

  const errors = [];
  for (const model of MODELS) {
    for (const mode of ['messages', 'prompt']) {
      try {
        const input = mode === 'messages'
          ? { messages: [{ role: 'system', content: sys }, { role: 'user', content: text }], max_tokens: 700, temperature: 0.1 }
          : { prompt: sys + '\n\nMətn: ' + text + '\nJSON:', max_tokens: 700, temperature: 0.1 };
        const out = await env.AI.run(model, input);
        let raw = out && (out.response ?? out.result ?? out);
        if (raw && typeof raw === 'object' && Array.isArray(raw.items)) return json({ items: raw.items, model });
        raw = typeof raw === 'string' ? raw : JSON.stringify(raw);
        const m = raw.match(/\{[\s\S]*\}/);
        if (!m) throw new Error('JSON yoxdur');
        const parsed = JSON.parse(m[0]);
        if (!Array.isArray(parsed.items)) throw new Error('items yoxdur');
        return json({ items: parsed.items, model });
      } catch (e) {
        errors.push(model.split('/').pop() + ': ' + String(e && e.message || e).slice(0, 100));
      }
    }
  }
  return json({ error: 'Model cavab vermədi', detail: errors.slice(0, 4) }, 502);
}
