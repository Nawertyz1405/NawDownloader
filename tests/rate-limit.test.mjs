import test from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';
const {server,rateLimited,clientKey}=await import('../src/server.mjs');

test('fixed window: 20 inspections per minute per client, then 429 until the window resets',()=>{
  const t=1_000_000;
  for(let i=0;i<20;i++)assert.equal(rateLimited('1.2.3.4','inspect',t+i),false);
  assert.equal(rateLimited('1.2.3.4','inspect',t+50),true);
  assert.equal(rateLimited('5.6.7.8','inspect',t+50),false);       // other client unaffected
  assert.equal(rateLimited('1.2.3.4','download',t+50),false);      // separate budget
  assert.equal(rateLimited('1.2.3.4','inspect',t+60_000),false);   // new window
});

test('client key: first X-Forwarded-For address; loopback without proxy header is exempt',()=>{
  assert.equal(clientKey({headers:{'x-forwarded-for':'203.0.113.9, 10.0.0.1'},socket:{remoteAddress:'10.0.0.2'}}),'203.0.113.9');
  assert.equal(clientKey({headers:{},socket:{remoteAddress:'127.0.0.1'}}),null);
  assert.equal(clientKey({headers:{},socket:{remoteAddress:'198.51.100.7'}}),'198.51.100.7');
});

test('HTTP: 13th download request in a minute from one client gets 429 with Retry-After; diagnostics are hidden',async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  try{
    let last;
    for(let i=0;i<13;i++){
      last=await fetch(base+'/api/download/audio',{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':'192.0.2.77'},body:'{}'});
    }
    assert.equal(last.status,429);
    assert.equal(last.headers.get('retry-after'),'60');
    assert.equal((await last.json()).error,'RATE_LIMITED');
    const diag=await fetch(base+'/api/diagnostic/tiktok-sample');
    assert.equal(diag.status,404);
  }finally{await new Promise(r=>server.close(r))}
});
