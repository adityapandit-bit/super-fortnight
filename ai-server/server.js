import http from 'node:http';
import { GoogleAuth, OAuth2Client } from 'google-auth-library';
import { pathToFileURL } from 'node:url';
const ORIGIN = 'https://study.superfortnight.local';
function send(res, code, data, origin) {
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff', ...(origin ? {'Access-Control-Allow-Origin':origin,'Vary':'Origin'} : {})}); res.end(JSON.stringify(data));
}
export function createHandler({authenticate, generate, now = Date.now}) {
  const requests = new Map();
  return async (req,res) => {
    const origin=req.headers.origin;
    if (origin && origin !== ORIGIN) return send(res,403,{error:'Origin not allowed.'});
    if (req.method==='OPTIONS') { if (!origin) return send(res,403,{error:'Origin required.'}); res.writeHead(204,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin'}); return res.end(); }
    if (req.method!=='POST' || req.url!=='/v1/study') return send(res,404,{error:'Not found.'},origin);
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||'')) return send(res,415,{error:'JSON required.'},origin);
    const match=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||''); if (!match) return send(res,401,{error:'Sign in required.'},origin);
    let identity; try { identity=await authenticate(match[1]); } catch { return send(res,401,{error:'Sign in failed.'},origin); }
    if (!identity) return send(res,403,{error:'Account not allowed.'},origin);
    const time=now(), recent=(requests.get(identity)||[]).filter(t=>time-t<60000); if (recent.length>=5) return send(res,429,{error:'Please wait a minute.'},origin); requests.set(identity,[...recent,time]);
    let data; try { let bytes=0; const chunks=[]; for await (const chunk of req) { bytes+=chunk.length; if (bytes>24576) return send(res,413,{error:'Request too large.'},origin); chunks.push(chunk); } data=JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return send(res,400,{error:'Invalid request.'},origin); }
    if (!data || !['summary','flashcards','quiz'].includes(data.action) || typeof data.text!=='string' || !data.text.trim() || data.text.length>12000) return send(res,400,{error:'Choose a supported action and supply up to 12,000 characters.'},origin);
    try { const result=await generate(data.action,data.text.trim()); return send(res,200,{result},origin); } catch { return send(res,502,{error:'AI service unavailable. Try again later.'},origin); }
  };
}
export function isOwner(payload, {subject, email}) {
  if (!payload || !payload.sub) return false;
  if (subject) return payload.sub === subject;
  return !!email && payload.email_verified === true && typeof payload.email === 'string' && payload.email.toLowerCase() === email.toLowerCase();
}
export function createProductionHandler(env=process.env) {
  const {GOOGLE_CLOUD_PROJECT,GOOGLE_OAUTH_CLIENT_ID,ALLOWED_GOOGLE_SUBJECT,ALLOWED_GOOGLE_EMAIL}=env;
  if (!GOOGLE_CLOUD_PROJECT || !GOOGLE_OAUTH_CLIENT_ID || (!ALLOWED_GOOGLE_SUBJECT && !ALLOWED_GOOGLE_EMAIL)) throw new Error('Missing required configuration.');
  const location=env.GOOGLE_CLOUD_LOCATION||'us-central1', model=env.VERTEX_MODEL||'gemini-2.5-flash';
  if (!/^[a-z0-9-]+$/.test(GOOGLE_CLOUD_PROJECT) || !/^[a-z0-9-]+$/.test(location) || !/^[a-z0-9.-]+$/.test(model)) throw new Error('Invalid project, location or model.');
  const verifier=new OAuth2Client(), auth=new GoogleAuth({scopes:['https://www.googleapis.com/auth/cloud-platform']});
  const authenticate=async token => { const ticket=await verifier.verifyIdToken({idToken:token,audience:GOOGLE_OAUTH_CLIENT_ID}); const payload=ticket.getPayload(); return isOwner(payload, {subject:ALLOWED_GOOGLE_SUBJECT, email:ALLOWED_GOOGLE_EMAIL}) ? payload.sub : null; };
  const generate=async (action,text) => { const instruction={summary:'Summarize the supplied study text clearly. State uncertainty rather than inventing information.',flashcards:'Create editable study flashcards from the supplied text. Return a JSON array with question and answer fields. Do not invent facts.',quiz:'Create a short practice quiz from the supplied text. Return a JSON array with question, options, answer and explanation fields. Do not invent facts.'}[action]; const client=await auth.getClient(); const response=await client.request({url:`https://${location}-aiplatform.googleapis.com/v1/projects/${GOOGLE_CLOUD_PROJECT}/locations/${location}/publishers/google/models/${model}:generateContent`,method:'POST',data:{systemInstruction:{parts:[{text:instruction}]},contents:[{role:'user',parts:[{text}]}],generationConfig:{maxOutputTokens:2048,temperature:0.3}},timeout:30000}); const parts=response.data?.candidates?.[0]?.content?.parts; const result=Array.isArray(parts)?parts.map(part=>part.text||'').join('').trim():''; if (!result) throw new Error('Empty model response'); return result; };
  return createHandler({authenticate,generate});
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) http.createServer(createProductionHandler()).listen(Number(process.env.PORT||8080),'0.0.0.0',()=>console.log('Study AI server is listening.'));
