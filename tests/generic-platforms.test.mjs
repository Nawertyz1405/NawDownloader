import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {chooseBestFormat,prepareVideoDownload} from '../src/video-download.mjs';
import {inspectSocialMedia,validateSocialUrl} from '../src/social-inspect.mjs';
import {inspectMedia} from '../src/inspect.mjs';

test('best format: progressive MP4 within 35 MB, else video+audio merge, else nothing',()=>{
  const MB=1024*1024;
  assert.equal(chooseBestFormat([
    {format_id:'webm-1080',vcodec:'vp9',acodec:'opus',ext:'webm',height:1080},
    {format_id:'mp4-720',vcodec:'avc1',acodec:'mp4a',ext:'mp4',height:720},
    {format_id:'mp4-1080-huge',vcodec:'avc1',acodec:'mp4a',ext:'mp4',height:1080,filesize:90*MB}]).format_id,'mp4-720');
  const merged=chooseBestFormat([
    {format_id:'v1080',vcodec:'avc1',acodec:'none',height:1080,filesize:30*MB},
    {format_id:'v720',vcodec:'avc1',acodec:'none',height:720,filesize:10*MB},
    {format_id:'a128',vcodec:'none',acodec:'mp4a',abr:128,filesize:2*MB}]);
  assert.equal(merged.selector,'v1080+a128');
  assert.equal(chooseBestFormat([{format_id:'a',vcodec:'none',acodec:'mp4a'}]),null);
  assert.equal(chooseBestFormat(null),null);
});

test('X/Pinterest/Bilibili/Xiaohongshu/Snapchat videos are inspected via yt-dlp and marked downloadable',async()=>{
  const extractor=async(url)=>{assert.ok(url.startsWith('https://'));return {id:'1',title:'Clip',formats:[{format_id:'hls-720',vcodec:'avc1',acodec:'mp4a',height:720,ext:'mp4'}]}};
  for(const [platform,url] of [['x','https://x.com/user/status/1790000000000000000'],['pinterest','https://www.pinterest.com/pin/123456789/'],
    ['bilibili','https://www.bilibili.com/video/BV1xx411c7mD?p=2'],['xiaohongshu','https://www.xiaohongshu.com/explore/abc123'],['snapchat','https://www.snapchat.com/spotlight/abc']]){
    const r=await inspectSocialMedia(url,platform,extractor);
    assert.equal(r.ok,true,platform);
    assert.equal(r.items[0].downloadable,true,platform);
    assert.equal(r.downloadReady,true,platform);
  }
});

test('Bilibili part number is kept, other query strings are dropped',async()=>{
  const seen=[];
  await inspectSocialMedia('https://www.bilibili.com/video/BV1xx411c7mD?p=3&spm_id_from=x','bilibili',async u=>{seen.push(u);return {id:'1',formats:[]}});
  await inspectSocialMedia('https://x.com/a/status/1?s=20','x',async u=>{seen.push(u);return {id:'1',formats:[]}});
  assert.deepEqual(seen,['https://www.bilibili.com/video/BV1xx411c7mD?p=3','https://x.com/a/status/1']);
});

test('YouTube stays unsupported with an explicit reason',async()=>{
  const r=await inspectMedia('https://www.youtube.com/watch?v=abc','youtube');
  assert.equal(r.ok,false);
  assert.equal(r.error,'PLATFORM_NOT_SUPPORTED');
});

test('generic video download uses the merged selector and refuses hosts of another platform',async()=>{
  const calls=[];
  const executor=async(u,o)=>{
    calls.push(o);
    if(o.dumpSingleJson)return {duration:30,formats:[{format_id:'v',vcodec:'avc1',acodec:'none',height:1080},{format_id:'a',vcodec:'none',acodec:'mp4a'}]};
    await writeFile(o.output.replace('%(ext)s','mp4'),Buffer.alloc(2048,1));
  };
  const r=await prepareVideoDownload('https://x.com/user/status/1790000000000000000','x',{executor});
  assert.equal(r.data.length,2048);
  assert.equal(calls[1].format,'v+a');
  assert.equal(calls[1].mergeOutputFormat,'mp4');
  await assert.rejects(prepareVideoDownload('https://www.tiktok.com/@a/video/1','x',{executor}),e=>e.code==='INVALID_URL');
  assert.equal(validateSocialUrl('https://evil.example/x','x'),null);
});
