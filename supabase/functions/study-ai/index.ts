// Preparation only: do not deploy until owner identity and provider secrets are configured.
// The Supabase gateway must verify JWTs, and the function also verifies the user with Auth.
import { createClient } from 'npm:@supabase/supabase-js@2';

const allowedOrigins = new Set(['https://study.superfortnight.local', 'https://adityapandit-bit.github.io']);
const allowedActions = ['summary', 'flashcards', 'quiz'] as const;
const maxBytes = 24 * 1024;
const instructions: Record<string, string> = {
  summary: 'Summarize the supplied study text clearly. Do not invent facts. Note uncertainty.',
  flashcards: 'Create editable study flashcards from the supplied text. Return a JSON array of objects with question and answer fields. Do not invent facts.',
  quiz: 'Create a short practice quiz from the supplied text. Return a JSON array of objects with question, options, answer and explanation fields. Do not invent facts.'
};
function response(status: number, data: unknown, requestOrigin: string | null) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (requestOrigin && allowedOrigins.has(requestOrigin)) { headers['Access-Control-Allow-Origin'] = requestOrigin; headers['Vary'] = 'Origin'; }
  return new Response(JSON.stringify(data), { status, headers });
}
async function readLimited(req: Request) {
  const length = Number(req.headers.get('content-length') || '0');
  if (length > maxBytes) throw new Error('too_large');
  if (!req.body) throw new Error('missing_body');
  const reader = req.body.getReader(); const chunks: Uint8Array[] = []; let total = 0;
  while (true) { const {value, done} = await reader.read(); if (done) break; total += value.length; if (total > maxBytes) { await reader.cancel(); throw new Error('too_large'); } chunks.push(value); }
  const bytes = new Uint8Array(total); let offset = 0; for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return JSON.parse(new TextDecoder().decode(bytes));
}
Deno.serve(async (req) => {
  const requestOrigin = req.headers.get('origin');
  if (requestOrigin && !allowedOrigins.has(requestOrigin)) return response(403, {error:'Origin not allowed.'}, null);
  if (req.method === 'OPTIONS') return new Response(null, {status:204, headers:{'Access-Control-Allow-Origin':requestOrigin || 'https://study.superfortnight.local', 'Access-Control-Allow-Methods':'POST, OPTIONS', 'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info', 'Vary':'Origin'}});
  if (req.method !== 'POST') return response(405, {error:'Method not allowed.'}, requestOrigin);
  const url = Deno.env.get('SUPABASE_URL'), anon = Deno.env.get('SUPABASE_ANON_KEY'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const owner = Deno.env.get('OWNER_USER_ID'), gemini = Deno.env.get('GEMINI_API_KEY');
  if (!url || !anon || !service || !owner || !gemini) return response(503, {error:'AI is not configured yet.'}, requestOrigin);
  const bearer = /^Bearer ([^\s]+)$/.exec(req.headers.get('authorization') || '');
  if (!bearer) return response(401, {error:'Sign in required.'}, requestOrigin);
  const auth = createClient(url, anon, {auth:{persistSession:false, autoRefreshToken:false}});
  const {data, error} = await auth.auth.getUser(bearer[1]);
  if (error || !data.user) return response(401, {error:'Sign in failed.'}, requestOrigin);
  if (data.user.id !== owner) return response(403, {error:'This account is not allowed.'}, requestOrigin);
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || '')) return response(415, {error:'JSON required.'}, requestOrigin);
  let body: {action?: unknown; text?: unknown};
  try { body = await readLimited(req); } catch (e) { return response(e instanceof Error && e.message === 'too_large' ? 413 : 400, {error:'Invalid or oversized request.'}, requestOrigin); }
  if (!body || typeof body.action !== 'string' || !allowedActions.includes(body.action as typeof allowedActions[number]) || typeof body.text !== 'string' || !body.text.trim() || body.text.length > 12000) return response(400, {error:'Choose a supported action and provide up to 12,000 characters.'}, requestOrigin);
  // Server-side persistent quota. Fail closed if the reviewed migration isn't installed.
  const admin = createClient(url, service, {auth:{persistSession:false, autoRefreshToken:false}});
  const quota = await admin.rpc('consume_study_ai_quota', {p_user_id: data.user.id});
  if (quota.error) return response(503, {error:'AI safety limits are unavailable.'}, requestOrigin);
  if (quota.data !== true) return response(429, {error:'Daily AI limit reached. Try again tomorrow.'}, requestOrigin);
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-2.5-flash';
  if (!/^[a-z0-9.-]+$/.test(model)) return response(503, {error:'AI configuration error.'}, requestOrigin);
  try {
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {method:'POST', headers:{'Content-Type':'application/json', 'x-goog-api-key':gemini}, body:JSON.stringify({systemInstruction:{parts:[{text:instructions[body.action]}]},contents:[{role:'user',parts:[{text:body.text.trim()}]}],generationConfig:{maxOutputTokens:2048,temperature:0.3}}), signal:AbortSignal.timeout(30000)});
    if (!upstream.ok) { console.error('Gemini request failed; HTTP status:', upstream.status); return response(502, {error:'AI service unavailable. Please try again later.'}, requestOrigin); }
    const result = await upstream.json();
    const parts = result?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts) ? parts.map((part: {text?: unknown}) => typeof part.text === 'string' ? part.text : '').join('').trim() : '';
    if (!text) { console.error('Gemini returned no usable text; finish reason:', result?.candidates?.[0]?.finishReason || 'none'); return response(502, {error:'AI did not return a response.'}, requestOrigin); }
    return response(200, {result:text}, requestOrigin);
  } catch { console.error('Gemini request failed or timed out'); return response(502, {error:'AI service unavailable. Please try again later.'}, requestOrigin); }
});
