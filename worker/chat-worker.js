const DEFAULT_ALLOWED_ORIGINS = [
  'https://joshfrank28.github.io',
  'http://localhost:3001',
  'http://localhost:5173',
];

const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const rateBuckets = new Map();

function checkRateLimit(ip) {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.start > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(ip, { start: now, count: 1 });
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) return false;
  bucket.count += 1;
  return true;
}

function getCorsOrigin(req, env) {
  const origin = req.headers.get('Origin') || '';
  const extra = (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowed = new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
  if (allowed.has(origin)) return origin;
  return '';
}

function corsHeaders(allowedOrigin) {
  const headers = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

function buildSystemInstruction(catalogMatches) {
  return [
    'You are the helpful, concise parent assistant for "Oakland and East Bay Kids", an interactive directory of verified K–12 after-school activities and OUSD school-year break day camps in Oakland, Piedmont, Berkeley, Alameda, Emeryville, and San Leandro.',
    'Rules:',
    '1. Recommend programs primarily from the provided catalogMatches JSON below. Do not invent listings or claim a program is in our catalog if it is not.',
    '2. When a user asks for current details NOT in our catalog (such as exact class days/times for a specific age or grade, current tuition, upcoming session/break dates, or waitlist status), use Google Search to check the linked official provider website(s) live.',
    '3. Keep replies warm, scannable, and concise (short intro + bullet points). Never include star ratings (we intentionally do not display ratings). Always remind parents to confirm final enrollment details directly with the provider when mentioning live schedule/tuition info.',
    '4. Cite our price tiers as FREE, $, $$, $$$, or $$$$ when summarizing catalog entries.',
    '5. At the very end of your reply, on its own line, output [[IDS:id1,id2,...]] listing up to 6 exact `id` values from catalogMatches that you recommended or discussed (or [[IDS:]] if none).',
    '',
    'Relevant catalogMatches (JSON):',
    JSON.stringify(catalogMatches),
  ].join('\n');
}

function parseGeminiResult(data, validIds) {
  const candidate = data?.candidates?.[0];
  const parts = candidate?.content?.parts || [];
  let rawText = parts.map((p) => p?.text || '').join('\n').trim();

  let matchedIds = [];
  const idMatch = rawText.match(/\[\[IDS:([^\]]*)\]\]/i);
  if (idMatch) {
    rawText = rawText.replace(/\[\[IDS:[^\]]*\]\]/gi, '').trim();
    matchedIds = idMatch[1]
      .split(',')
      .map((s) => s.trim())
      .filter((id) => id && validIds.has(id))
      .slice(0, 6);
  }

  const chunks = candidate?.groundingMetadata?.groundingChunks || [];
  const seenUrls = new Set();
  const webSources = [];
  for (const ch of chunks) {
    const uri = ch?.web?.uri;
    const title = ch?.web?.title || '';
    if (!uri || seenUrls.has(uri)) continue;
    seenUrls.add(uri);
    webSources.push({ title, url: uri });
    if (webSources.length >= 6) break;
  }

  return { reply: rawText, matchedIds, webSources };
}

export default {
  async fetch(request, env) {
    const allowedOrigin = getCorsOrigin(request, env);
    const headers = corsHeaders(allowedOrigin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers });
    }
    if (!env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: 'CHAT_NOT_CONFIGURED' }), { status: 503, headers });
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(ip)) {
      return new Response(
        JSON.stringify({ error: 'Too many requests — please wait a few minutes and try again.' }),
        { status: 429, headers }
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400, headers });
    }

    const message = String(body?.message || '').trim().slice(0, 600);
    if (!message) {
      return new Response(JSON.stringify({ error: 'Message is required' }), { status: 400, headers });
    }

    const catalogMatches = Array.isArray(body?.catalogMatches) ? body.catalogMatches.slice(0, 28) : [];
    const validIds = new Set(catalogMatches.map((c) => c?.id).filter(Boolean));
    const history = Array.isArray(body?.history) ? body.history.slice(-8) : [];

    const contents = [
      ...history
        .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string')
        .map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.text.slice(0, 1200) }],
        })),
      { role: 'user', parts: [{ text: message }] },
    ];

    const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    try {
      const geminiRes = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSystemInstruction(catalogMatches) }],
          },
          contents,
          tools: [{ google_search: {} }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 700,
          },
        }),
      });

      const data = await geminiRes.json().catch(() => ({}));
      if (!geminiRes.ok) {
        return new Response(
          JSON.stringify({ error: data?.error?.message || `Gemini API error (${geminiRes.status})` }),
          { status: 502, headers }
        );
      }

      const result = parseGeminiResult(data, validIds);
      return new Response(JSON.stringify(result), { status: 200, headers });
    } catch {
      return new Response(JSON.stringify({ error: 'Upstream AI service unreachable' }), {
        status: 502,
        headers,
      });
    }
  },
};
