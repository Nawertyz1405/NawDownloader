import test from 'node:test';
import assert from 'node:assert/strict';
import {parseTikTokVideoHtml,downloadTikTokVideo,allowedTikTokVideoHost} from '../src/tiktok-video.mjs';
import {prepareVideoDownload} from '../src/video-download.mjs';

const POST='https://www.tiktok.com/@creator/video/7441392623589412139';
function page({bitrateInfo,playAddr,downloadAddr,statusCode=0,imagePost}={}){
  const video={duration:12,width:1080,height:1920,playAddr,downloadAddr,bitrateInfo};
  const data={__DEFAULT_SCOPE__:{'webapp.video-detail':{statusCode,itemInfo:{itemStruct:{id:'7441392623589412139',video,...(imagePost?{imagePost}:{})}}}}};
  return '<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">'+JSON.stringify(data)+'</script></html>';
}
const mp4=size=>{const b=new Uint8Array(size);b.set([0,0,0,24],0);b.set(new TextEncoder().encode('ftypisom'),4);return b};
const respond=(body,{status=200,headers={}}={})=>new Response(body,{status,headers});

test('parser ranks bitrateInfo by resolution, keeps playAddr, never returns downloadAddr',()=>{
  const html=page({
    playAddr:'https://v16-webapp.tiktok.com/play-540.mp4',
    downloadAddr:'https://v16-webapp.tiktok.com/download-watermark.mp4',
    bitrateInfo:[
      {Bitrate:900000,CodecType:'h264',PlayAddr:{UrlList:['https://v19.tiktokcdn.com/720.mp4'],Width:720,Height:1280,DataSize:1000}},
      {Bitrate:1500000,CodecType:'h265_hvc1',PlayAddr:{UrlList:['https://v19.tiktokcdn.com/1080.mp4','https://evil.example/x.mp4'],Width:1080,Height:1920,DataSize:2000}},
    ]});
  const r=parseTikTokVideoHtml(html);
  assert.equal(r.ok,true);
  assert.deepEqual(r.candidates.map(c=>c.url),['https://v19.tiktokcdn.com/1080.mp4','https://v19.tiktokcdn.com/720.mp4','https://v16-webapp.tiktok.com/play-540.mp4']);
  assert.ok(!JSON.stringify(r).includes('download-watermark'));
  assert.ok(!JSON.stringify(r).includes('evil.example'));
});

test('parser reports removed/private items and photo posts',()=>{
  assert.equal(parseTikTokVideoHtml(page({statusCode:10204})).error,'TIKTOK_ITEM_UNAVAILABLE');
  assert.equal(parseTikTokVideoHtml(page({imagePost:{images:[]}})).error,'TIKTOK_NOT_A_VIDEO');
  assert.equal(parseTikTokVideoHtml('<html>no data</html>').error,'TIKTOK_DATA_NOT_FOUND');
});

test('download forwards the page cookies and referer, skips oversized and non-MP4 sources',async()=>{
  const html=page({bitrateInfo:[
    {Bitrate:3,PlayAddr:{UrlList:['https://a.tiktokcdn.com/big.mp4'],Height:2160,DataSize:99*1024*1024}},
    {Bitrate:2,PlayAddr:{UrlList:['https://a.tiktokcdn.com/html.mp4'],Height:1080,DataSize:10}},
    {Bitrate:1,PlayAddr:{UrlList:['https://a.tiktokcdn.com/ok.mp4'],Height:720,DataSize:10}}]});
  const seen=[];
  const fetcher=async(url,init)=>{
    seen.push({url,cookie:init.headers.cookie,referer:init.headers.referer});
    if(url.startsWith('https://www.tiktok.com/'))return respond(html,{headers:{'set-cookie':'tt_chain_token=abc; Path=/; HttpOnly'}});
    if(url.endsWith('html.mp4'))return respond('<html>blocked</html>');
    if(url.endsWith('ok.mp4'))return respond(mp4(2048));
    throw new Error('unexpected '+url);
  };
  const r=await downloadTikTokVideo(POST,{fetcher});
  assert.equal(r.data.length,2048);
  assert.equal(r.quality.height,720);
  assert.ok(!seen.some(s=>s.url.endsWith('big.mp4')),'oversized source not requested');
  const media=seen.filter(s=>s.url.includes('tiktokcdn'));
  assert.ok(media.every(s=>s.cookie==='tt_chain_token=abc'&&s.referer==='https://www.tiktok.com/'));
});

test('redirects to hosts outside the TikTok CDN are refused before being requested',async()=>{
  const html=page({bitrateInfo:[{Bitrate:1,PlayAddr:{UrlList:['https://a.tiktokcdn.com/r.mp4'],Height:720}}]});
  const requested=[];
  const fetcher=async url=>{
    requested.push(url);
    if(url.startsWith('https://www.tiktok.com/'))return respond(html);
    return respond(null,{status:302,headers:{location:'http://169.254.169.254/latest/meta-data'}});
  };
  await assert.rejects(downloadTikTokVideo(POST,{fetcher}),e=>e.code==='TIKTOK_PLAYBACK_FETCH_FAILED'&&/REDIRECT_DENIED/.test(e.message));
  assert.ok(!requested.some(u=>u.includes('169.254')));
  assert.equal(allowedTikTokVideoHost('https://v16.tiktokcdn.com.evil.example/x'),false);
});

test('captcha page and non-video URLs give clear errors',async()=>{
  await assert.rejects(downloadTikTokVideo('https://www.tiktok.com/@a/photo/123456789',{fetcher:async()=>respond('')}),e=>e.code==='INVALID_URL');
  await assert.rejects(downloadTikTokVideo(POST,{fetcher:async()=>respond('<html>Please verify to continue (captcha)</html>')}),e=>e.code==='TIKTOK_CHALLENGE');
  await assert.rejects(downloadTikTokVideo(POST,{fetcher:async()=>respond('',{status:403})}),e=>e.code==='TIKTOK_PAGE_RESTRICTED');
});

test('prepareVideoDownload falls back to the web path when yt-dlp is restricted, and keeps the yt-dlp error code otherwise',async()=>{
  const resolve=async x=>({ok:true,url:x,detectedType:'video'});
  const restricted=async()=>{throw Object.assign(new Error('HTTP Error 403'),{stderr:'403'})};
  const ok=await prepareVideoDownload(POST,'tiktok',{executor:restricted,resolve,
    tiktokFetch:async()=>({data:mp4(4096),quality:{height:1080,formatId:'web-bitrateInfo'},sourceKind:'tiktok-web-bitrateInfo'})});
  assert.equal(ok.data.length,4096);
  assert.equal(ok.quality.formatId,'web-bitrateInfo');
  await assert.rejects(prepareVideoDownload(POST,'tiktok',{executor:restricted,resolve,
    tiktokFetch:async()=>{throw Object.assign(new Error('x'),{code:'TIKTOK_CHALLENGE'})}}),
    e=>e.code==='VIDEO_METADATA_FAILED'&&e.webFallback==='TIKTOK_CHALLENGE');
});
