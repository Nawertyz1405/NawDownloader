import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extractM4a,M4aError} from '../src/m4a.mjs';

const fx=name=>readFileSync(new URL('./fixtures/'+name,import.meta.url));
const expectedPayload=readFileSync(new URL('./fixtures/av-audio-payload.sha256',import.meta.url),'utf8').trim();

function boxes(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);const out=[];let o=0;
  while(o+8<=bytes.length){const size=v.getUint32(o);out.push({type:new TextDecoder().decode(bytes.subarray(o+4,o+8)),start:o,size});o+=size}
  return out;
}

for(const name of ['av-interleaved.mp4','av-faststart.mp4']){
  test('extractM4a copies every AAC packet unchanged from '+name,()=>{
    const out=extractM4a(fx(name));
    const top=boxes(out);
    assert.deepEqual(top.map(b=>b.type),['ftyp','moov','mdat']);
    assert.equal(new TextDecoder().decode(out.subarray(8,12)),'M4A ');
    const mdat=top[2];
    const payload=out.subarray(mdat.start+8,mdat.start+mdat.size);
    // same bytes, same order as `ffmpeg -map 0:a -c copy -f data` of the source (fixture hash)
    assert.equal(createHash('sha256').update(payload).digest('hex'),expectedPayload);
    const text=new TextDecoder('latin1').decode(out.subarray(top[1].start,top[1].start+top[1].size));
    assert.ok(text.includes('soun'));
    assert.ok(!text.includes('vide'),'video track removed');
    assert.equal((text.match(/trak/g)||[]).length,1);
  });
}

test('extractM4a points the single chunk offset at the mdat payload',()=>{
  const out=extractM4a(fx('av-interleaved.mp4'));
  const v=new DataView(out.buffer,out.byteOffset,out.byteLength);
  const i=Buffer.from(out).indexOf('stco');
  const offset=v.getUint32(i+4+4+4); // after type, version/flags, entry count
  const mdat=boxes(out)[2];
  assert.equal(offset,mdat.start+8);
});

test('extractM4a refuses fragmented MP4, files without audio and garbage with typed errors',()=>{
  const code=fn=>{try{fn();return 'NO_ERROR'}catch(e){assert.ok(e instanceof M4aError);return e.code}};
  assert.equal(code(()=>extractM4a(fx('av-fragmented.mp4'))),'M4A_UNSUPPORTED_LAYOUT');
  assert.equal(code(()=>extractM4a(fx('video-only.mp4'))),'M4A_NO_AUDIO');
  assert.equal(code(()=>extractM4a(new Uint8Array([0,0,0,9,1,2,3,4]))),'M4A_INVALID');
  assert.equal(code(()=>extractM4a(fx('av-interleaved.mp4').subarray(0,6000))),'M4A_INVALID'); // truncated download
  assert.equal(code(()=>extractM4a(fx('av-interleaved.mp4'),{maxBytes:100})),'M4A_TOO_LARGE');
});

test('mp4ToM4a uses the pure-JS path and only calls ffmpeg for unsupported layouts',async()=>{
  const {mp4ToM4a}=await import('../src/audio-download.mjs');
  let ffmpegCalls=0;
  const ffmpeg=async()=>{ffmpegCalls++;return Buffer.from('ffmpeg-output')};
  const direct=await mp4ToM4a(fx('av-interleaved.mp4'),'/tmp',{ffmpeg});
  assert.equal(new TextDecoder().decode(direct.subarray(4,8)),'ftyp');
  assert.equal(ffmpegCalls,0);
  const fallback=await mp4ToM4a(fx('av-fragmented.mp4'),'/tmp',{ffmpeg});
  assert.equal(String(fallback),'ffmpeg-output');
  assert.equal(ffmpegCalls,1);
  await assert.rejects(mp4ToM4a(fx('video-only.mp4'),'/tmp',{ffmpeg}),e=>e.code==='AUDIO_TRACK_MISSING');
});
