import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createHandler,isOwner} from './server.js';
async function withServer(fn) { const server=http.createServer(createHandler({authenticate:async token=>token==='valid'?'owner':null,generate:async(action,text)=>`${action}: ${text}`})); await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve)); try { await fn(`http://127.0.0.1:${server.address().port}`); } finally { await new Promise(resolve=>server.close(resolve)); } }
const body=JSON.stringify({action:'summary',text:'A study note'}), headers={'Content-Type':'application/json','Authorization':'Bearer valid','Origin':'https://study.superfortnight.local'};
test('permits the owner',()=>withServer(async base=>{const r=await fetch(`${base}/v1/study`,{method:'POST',headers,body});assert.equal(r.status,200);assert.deepEqual(await r.json(),{result:'summary: A study note'});}));
test('rejects unapproved accounts and origins',()=>withServer(async base=>{assert.equal((await fetch(`${base}/v1/study`,{method:'POST',headers:{...headers,Authorization:'Bearer other'},body})).status,403);assert.equal((await fetch(`${base}/v1/study`,{method:'POST',headers:{...headers,Origin:'https://example.org'},body})).status,403);}));
test('rejects unsupported actions and rate limits requests',()=>withServer(async base=>{assert.equal((await fetch(`${base}/v1/study`,{method:'POST',headers,body:JSON.stringify({action:'other',text:'hi'})})).status,400);for(let i=0;i<4;i++)assert.equal((await fetch(`${base}/v1/study`,{method:'POST',headers,body})).status,200);assert.equal((await fetch(`${base}/v1/study`,{method:'POST',headers,body})).status,429);}));

test('only accepts the configured verified Google identity',()=>{assert.equal(isOwner({sub:'123',email:'Owner@example.com',email_verified:true},{email:'owner@example.com'}),true);assert.equal(isOwner({sub:'123',email:'owner@example.com',email_verified:false},{email:'owner@example.com'}),false);assert.equal(isOwner({sub:'456',email:'owner@example.com',email_verified:true},{subject:'123',email:'owner@example.com'}),false);assert.equal(isOwner({sub:'123'},{subject:'123'}),true);});
