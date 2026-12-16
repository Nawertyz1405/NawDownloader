// Integration test: wrangler dev (real workerd) in front of the real Node backend on localhost.
import assert from 'node:assert/strict';
const edge=process.argv[2];
const r1=await fetch(edge+'/preview');assert.equal(r1.status,200);assert.match(r1.headers.get('content-security-policy'),/frame-ancestors 'none'/);assert.match(await r1.text(),/Naw Downloader/);
const r2=await fetch(edge+'/health');assert.equal(r2.status,200);const h=await r2.json();assert.equal(h.ok,true);assert.equal(r2.headers.get('x-naw-edge'),'1');
const r3=await fetch(edge+'/api/capabilities');const c=await r3.json();assert.equal(c.version,'0.7.0');
const r4=await fetch(edge+'/api/inspect',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:'http://insecure.example'})});assert.equal(r4.status,400);assert.equal((await r4.json()).error,'UNSUPPORTED_URL');
const r5=await fetch(edge+'/api/inspect',{method:'POST',headers:{'content-type':'application/json'},body:'x'.repeat(40000)});assert.equal(r5.status,413);
const r6=await fetch(edge+'/api/diagnostic/tiktok-sample');assert.equal(r6.status,404);
const r7=await fetch(edge+'/etc/passwd');assert.equal(r7.status,404);
// rate limit is applied per client address forwarded by the edge (spoofed X-Forwarded-For is ignored)
let last;for(let i=0;i<13;i++)last=await fetch(edge+'/api/download/audio',{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':'1.1.1.'+i},body:'{}'});
assert.equal(last.status,429);assert.equal(last.headers.get('retry-after'),'60');
console.log('edge integration: 8/8 PASS');
