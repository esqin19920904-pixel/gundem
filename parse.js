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

// Əvvəl birbaşa JSON.parse, sonra ```json bloku, sonra balanslı {...} axtarışı
function extractJSON(raw) {
  const t = String(raw || '').trim();
  try { return JSON.parse(t); } catch (e) {}
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) { try { return JSON.parse(fence[1].trim()); } catch (e) {} }
  for (let start = t.indexOf('{'); start !== -1; start = t.indexOf('{', start + 1)) {
    let depth = 0, inStr = false, esc = false;
    for (let i = start; i < t.length; i++) {
      const c = t[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) {
        try { const o = JSON.parse(t.slice(start, i + 1)); if (o && Array.isArray(o.items)) return o; } catch (e) {}
        break;
      }
    }
  }
  return null;
}

export async function onRequestGet({ env }) {
  return json({ ok: true, ai: !!env.AI, app: 'gundem', v: '1.3.0' });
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
- kind: "task" (ediləcək iş/xatırlatma), "shop" (alınacaq mal), "radar" (ödəniş, abunəlik, sənəd/pasport/vəsiqə müddəti, zəmanət, sığorta), "car" (maşın xərci: benzin, yağ dəyişmə, servis, yuma, cərimə, təkər — artıq edilmiş/ödənilmiş xərc), "util" (kommunal: işıq/qaz/su/internet/telefon/zibil — artıq ÖDƏNİLMİŞ məbləğ və ya SAYĞAC göstəricisi)
- title: qısa ad, Azərbaycan dilində. shop üçün yalnız malın adı ("çörək", "süd"), "al" sözü olmadan
- date: "YYYY-MM-DD" və ya null ("sabah" = bu gün + 1, "birisi gün" = +2, həftə günü = ən yaxın gələcək)
- time: "HH:MM" və ya null ("saat 3" gündüz deməkdir = 15:00, "səhər" 09:00, "axşam" 19:00)
- repeat: "daily" | "weekly" | "monthly" | "yearly" | ""
- amount: rəqəm (manat) və ya null
- rtype: yalnız radar üçün: "odenis" | "abune" | "sened" | "zemanet" | "sigorta" | "diger"
- ctype: yalnız car üçün: "benzin" | "yag" | "servis" | "yuma" | "cerime" | "teker" | "sigorta" | "diger"
- utype: yalnız util üçün: "isiq" | "qaz" | "su" | "internet" | "telefon" | "zibil"; uop: "pay" (ödənildi, amount ilə) və ya "read" (sayğac göstəricisi, uval ilə); uval: sayğac rəqəmi
- km: car üçün speedometr göstəricisi (rəqəm) və ya null; liters: benzin litri və ya null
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
        const parsed = extractJSON(raw);
        if (!parsed || !Array.isArray(parsed.items)) throw new Error('JSON/items yoxdur');
        return json({ items: parsed.items, model });
      } catch (e) {
        errors.push(model.split('/').pop() + ': ' + String(e && e.message || e).slice(0, 100));
      }
    }
  }
  return json({ error: 'Model cavab vermədi', detail: errors.slice(0, 4) }, 502);
}
