import {videoPair} from './video-batch.mjs';
import {saveInspection,getInspection} from './inspection-snapshots.mjs';
import {preparePhotoDownload,prepareSinglePhotoDownload,PhotoDownloadError} from './photo-download.mjs';
import {prepareVideoDownload,VideoDownloadError} from './video-download.mjs';
import {prepareAudioDownload,AudioDownloadError} from './audio-download.mjs';
import http from 'node:http';
import { URL } from 'node:url';
import { readFile } from 'node:fs/promises';
import { inspectMedia,downloadOptions } from './inspect.mjs';
import { sampleCases } from './samples.mjs';
import { runStartupDiagnostics,socialSamples } from './diagnostics.mjs';


const PORT = Number(process.env.PORT || 3000);
const VERSION='0.7.0';
// What each platform supports (kept in one place; the preview page and the iOS shortcut read it).
// 'experimental' = implemented and unit-tested with recorded/mocked upstream data, not yet verified live.
const CAPABILITIES={ok:true,version:VERSION,downloadReady:true,get platforms(){return Object.keys(providers)},
  support:{
    tiktok:{inspect:true,photos:true,video:true,audio:true,engines:['yt-dlp','web-page (no yt-dlp)']},
    douyin:{inspect:true,photos:true,video:true,audio:true,engines:['share-page (no yt-dlp)','yt-dlp']},
    facebook:{inspect:true,video:'experimental',audio:'experimental',engines:['yt-dlp']},
    x:{inspect:'experimental',video:'experimental',audio:'experimental',engines:['yt-dlp']},
    pinterest:{inspect:'experimental',video:'experimental',audio:'experimental',engines:['yt-dlp']},
    bilibili:{inspect:'experimental',video:'experimental',audio:'experimental',engines:['yt-dlp']},
    xiaohongshu:{inspect:'experimental',video:'experimental',audio:'experimental',engines:['yt-dlp']},
    snapchat:{inspect:'experimental',video:'experimental',audio:'experimental',engines:['yt-dlp']},
    instagram:{inspect:'restricted',video:false,note:'Instagram thường yêu cầu đăng nhập với máy chủ.'},
    threads:{inspect:'restricted',video:false},
    youtube:{inspect:false,video:false,note:'Không hỗ trợ: điều khoản YouTube không cho phép tải xuống.'}},
  photoSelectionPreview:true,noWatermarkRequired:['tiktok','douyin'],audioM4aEnabled:true,
  limits:{videoMaxBytes:35*1024*1024,videoMaxSeconds:600,audioMaxBytes:25*1024*1024,requestsPerMinute:{inspect:20,download:12}},
  notes:'TikTok/Douyin chỉ tải nguồn phát không gắn watermark của nền tảng. Âm thanh M4A được tách không mã hoá lại.'};
const MAX_BYTES = 8192;
const providers = {
  tiktok: ['tiktok.com', 'www.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'],
  douyin: ['douyin.com', 'www.douyin.com', 'v.douyin.com', 'm.douyin.com', 'iesdouyin.com', 'www.iesdouyin.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.watch'],
  instagram: ['instagram.com', 'www.instagram.com'],
  threads: ['threads.net', 'www.threads.net', 'threads.com', 'www.threads.com'],
  x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'],
  pinterest: ['pinterest.com', 'www.pinterest.com', 'pin.it'],
  xiaohongshu: ['xiaohongshu.com', 'www.xiaohongshu.com', 'xhslink.com'],
  snapchat: ['snapchat.com', 'www.snapchat.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com'],
  bilibili: ['bilibili.com', 'www.bilibili.com', 'b23.tv'],
};
const json=(res,status,value)=>{const body=JSON.stringify(value);res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','content-length':Buffer.byteLength(body)});res.end(body)};
function classify(input) {
  if(typeof input==='string' && !input.startsWith('https://')){
    const match=input.match(/https:\/\/[^\s<>\u3000]+/);
    if(match)input=match[0].replace(/[，。；、，]+$/,'');
  }
  if (typeof input !== 'string' || input.length > 4096) return {error:'INVALID_URL'};
  let u;
  try {u=new URL(input.trim())} catch {return {error:'INVALID_URL'}}
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash.length > 2048) return {error:'UNSUPPORTED_URL'};
  const hostname=u.hostname.toLowerCase();
  const platform=Object.entries(providers).find(([,domains])=>domains.includes(hostname))?.[0];
  if (!platform) return {error:'UNSUPPORTED_PLATFORM'};
  return {platform, url:u.toString()};
}
let batchActive=false;
// Per-client fixed-window limits (Render free has one small instance; one client must not starve others).
const LIMITS={inspect:{max:20,windowMs:60000},download:{max:12,windowMs:60000}};
const hits=new Map();
export function clientKey(req){
 const fwd=String(req.headers['x-forwarded-for']||'').split(',')[0].trim();
 if(fwd)return fwd;
 const addr=req.socket?.remoteAddress||'unknown';
 // Direct loopback calls (local development, tests) are not limited; Render always sets X-Forwarded-For.
 return /^(127\.|::1$|::ffff:127\.)/.test(addr)?null:addr;
}
export function rateLimited(key,kind,now=Date.now()){
 const {max,windowMs}=LIMITS[kind];
 const id=kind+'|'+key;
 const entry=hits.get(id);
 if(!entry||now-entry.start>=windowMs){hits.set(id,{start:now,count:1});
  if(hits.size>5000)for(const [k,v] of hits)if(now-v.start>=60000)hits.delete(k);
  return false}
 entry.count++;
 return entry.count>max;
}
const server=http.createServer(async(req,res)=>{
  try {
    const path=new URL(req.url || '/', 'http://localhost').pathname;
    if (req.method==='GET' && path==='/preview') {
      const html=await readFile(new URL('../public/preview.html',import.meta.url));
      res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','content-security-policy':"default-src 'none'; img-src https:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",'x-content-type-options':'nosniff'});
      return res.end(html);
    }
    if (req.method==='POST' && path.startsWith('/api/')) {
      const kind=path==='/api/inspect'||path==='/api/resolve'?'inspect':'download';
      const key=clientKey(req);
      if(key&&rateLimited(key,kind)){res.setHeader('retry-after','60');return json(res,429,{ok:false,error:'RATE_LIMITED',message:'Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau một phút.'})}
    }
    if (req.method==='GET' && (path==='/' || path==='/health')) return json(res,200,{ok:true,name:'Naw Downloader',version:VERSION,status:'online',downloadReady:true});
    // Diagnostic routes run real upstream extractions (yt-dlp): maintainers only, off unless enabled.
    if (path.startsWith('/api/diagnostic/') && process.env.ENABLE_DIAGNOSTIC_ROUTES!=='1') return json(res,404,{ok:false,error:'NOT_FOUND'});
    if (req.method==='GET' && path.startsWith('/api/diagnostic/social/')) {
      const id=path.slice('/api/diagnostic/social/'.length);
      const sample=socialSamples.find(x=>x.id===id);
      if(!sample)return json(res,404,{ok:false,error:'SAMPLE_NOT_FOUND'});
      const result=await inspectMedia(sample.url,sample.platform);
      return json(res,result.ok?200:422,{sampleId:sample.id,...result});
    }
    if (req.method==='GET' && path==='/api/diagnostic/new-douyin-sample') {
      const result=await inspectMedia('https://v.douyin.com/KkEnJpE1HEA/','douyin');
      return json(res,result.ok?200:422,result);
    }
    if (req.method==='GET' && path.startsWith('/api/diagnostic/case/')) {
      const id=path.slice('/api/diagnostic/case/'.length);
      const sample=sampleCases.find(x=>x.id===id);
      if(!sample)return json(res,404,{ok:false,error:'SAMPLE_NOT_FOUND'});
      const result=await inspectMedia(sample.url,sample.platform);
      return json(res,result.ok?200:422,{sampleId:sample.id,...result});
    }
    if (req.method==='GET' && path==='/api/diagnostic/shortlink-sample') {
      const result=await inspectMedia('https://vt.tiktok.com/ZSsTpTc3p/','tiktok');
      return json(res,result.ok?200:422,result);
    }
    if (req.method==='GET' && path==='/api/diagnostic/wallpaper-sample') {
      const result=await inspectMedia('https://www.tiktok.com/@fps_wallpaper/video/7441392623589412139','tiktok');
      return json(res,result.ok?200:422,result);
    }
    if (req.method==='GET' && path==='/api/diagnostic/photo-sample') {
      const result=await inspectMedia('https://www.tiktok.com/@banhanggiatot07/photo/7703363909855546645','tiktok');
      return json(res,result.ok?200:422,result);
    }
    if (req.method==='GET' && path==='/api/diagnostic/tiktok-sample') {
      const result=await inspectMedia('https://www.tiktok.com/@vdhiep2k1/video/7689794910924410132','tiktok');
      return json(res,result.ok?200:422,result);
    }
    if (req.method==='GET' && path==='/api/capabilities') return json(res,200,CAPABILITIES);
    // One photo at a time so an album can have any number of images without
    // building a huge ZIP in the limited memory of Render Free.
    if (req.method==='POST' && path==='/api/download/image') {
      let raw='';
      for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>MAX_BYTES)return json(res,413,{ok:false,error:'REQUEST_TOO_LARGE'})}
      let body;try{body=JSON.parse(raw)}catch{return json(res,400,{ok:false,error:'INVALID_JSON'})}
      const parsed=classify(body?.url);
      if(parsed.error)return json(res,400,{ok:false,error:parsed.error});
      try {
        const snapshot=getInspection(body.snapshotId,parsed.url,parsed.platform);
        if(body.snapshotId&&!snapshot)return json(res,409,{ok:false,error:'INSPECTION_EXPIRED',message:'Phiên xem trước đã hết hạn. Hãy dán lại liên kết để phân tích.'});
        const media=await prepareSinglePhotoDownload(parsed.url,parsed.platform,body.index,
          snapshot?{inspect:async()=>snapshot}:{});
        res.writeHead(200,{'content-type':media.mime,
          'content-disposition':'attachment; filename="'+media.filename+'"',
          'cache-control':'no-store','x-content-type-options':'nosniff',
          'content-length':media.data.length});
        return res.end(media.data);
      } catch(e) {
        if(e instanceof PhotoDownloadError)return json(res,e.status,{ok:false,error:e.code,message:e.message});
        return json(res,500,{ok:false,error:'PHOTO_SERVER_ERROR'});
      }
    }
    if (req.method==='POST' && path==='/api/download/images') {
      let raw='';
      for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>MAX_BYTES)return json(res,413,{ok:false,error:'REQUEST_TOO_LARGE'})}
      let body;try{body=JSON.parse(raw)}catch{return json(res,400,{ok:false,error:'INVALID_JSON'})}
      const parsed=classify(body?.url);
      if(parsed.error)return json(res,400,{ok:false,error:parsed.error});
      try{
        const snapshot=getInspection(body.snapshotId,parsed.url,parsed.platform);
        if(body.snapshotId&&!snapshot)return json(res,409,{ok:false,error:'INSPECTION_EXPIRED',message:'Phiên xem trước đã hết hạn. Hãy phân tích lại.'});
        const media=await preparePhotoDownload(parsed.url,parsed.platform,body?.indices,
          snapshot?{inspect:async()=>snapshot}:{});
        res.writeHead(200,{'content-type':media.mime,
         'content-disposition':'attachment; filename="'+media.filename+'"',
         'cache-control':'no-store','x-content-type-options':'nosniff',
         'content-length':media.data.length});
        return res.end(media.data);
      }catch(e){
        if(e instanceof PhotoDownloadError)return json(res,e.status,{ok:false,error:e.code,message:e.message});
        console.error('[photo download] Unexpected failure');
        return json(res,500,{ok:false,error:'PHOTO_SERVER_ERROR'});
      }
    }
    if(req.method==='POST' && path==='/api/download/videos'){
      const chunks=[];let bytes=0;
      for await(const chunk of req){
        bytes+=chunk.length;
        if(bytes>32768)return json(res,413,{ok:false,error:'REQUEST_TOO_LARGE'});
        chunks.push(chunk);
      }
      let lines;
      try{lines=JSON.parse(Buffer.concat(chunks).toString('utf8'))?.urls}
      catch{return json(res,400,{ok:false,error:'INVALID_JSON'})}
      if(batchActive)return json(res,200,{ok:false,error:'VIDEO_BUSY'});
      batchActive=true;
      let result;
      try{result=await videoPair(lines,classify)}finally{batchActive=false}
      if(!result)return json(res,400,{ok:false,error:'INVALID_VIDEO_GROUP'});
      // Shortcuts can continue with the next pair even if this pair has no files.
      if(!result.zip)return json(res,200,{ok:false,error:'NO_USABLE_VIDEO'});
      res.writeHead(200,{'content-type':'application/zip','cache-control':'no-store',
        'content-disposition':'attachment; filename="NawVideos.zip"',
        'x-content-type-options':'nosniff','x-video-count':String(result.saved),
        'content-length':result.zip.length});
      return res.end(result.zip);
    }
    if (req.method==='POST' && path==='/api/download/video') {
      let raw='';
      for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>MAX_BYTES)return json(res,413,{ok:false,error:'REQUEST_TOO_LARGE'})}
      let body;try{body=JSON.parse(raw)}catch{return json(res,400,{ok:false,error:'INVALID_JSON'})}
      const parsed=classify(body?.url);
      if(parsed.error)return json(res,400,{ok:false,error:parsed.error});
      try{
        const snapshot=getInspection(body.snapshotId,parsed.url,parsed.platform);
        if(body.snapshotId&&!snapshot)return json(res,409,{ok:false,error:'INSPECTION_EXPIRED'});
        if(snapshot&&snapshot.detectedType!=='video')return json(res,422,{ok:false,error:'NOT_A_VIDEO'});
        const media=await prepareVideoDownload(parsed.url,parsed.platform,downloadOptions(snapshot));
        res.writeHead(200,{'content-type':'video/mp4',
         'content-disposition':'attachment; filename="NawDownloader-video.mp4"',
         'cache-control':'no-store','x-content-type-options':'nosniff',
         'content-length':media.data.length});
        return res.end(media.data);
      }catch(e){
        if(e instanceof VideoDownloadError)return json(res,e.status,{ok:false,error:e.code,message:e.message});
        console.error('[video download] Unexpected failure');
        return json(res,500,{ok:false,error:'VIDEO_SERVER_ERROR'});
      }
    }
    if (req.method==='POST' && path==='/api/download/audio') {
      let raw='';
      for await(const chunk of req){
        raw+=chunk;
        if(Buffer.byteLength(raw)>MAX_BYTES)return json(res,413,{ok:false,error:'REQUEST_TOO_LARGE'});
      }
      let body;try{body=JSON.parse(raw)}catch{return json(res,400,{ok:false,error:'INVALID_JSON'})}
      const parsed=classify(body?.url);
      if(parsed.error)return json(res,400,{ok:false,error:parsed.error});
      try{
        const snapshot=getInspection(body.snapshotId,parsed.url,parsed.platform);
        if(body.snapshotId&&!snapshot)return json(res,409,{ok:false,error:'INSPECTION_EXPIRED'});
        if(snapshot&&snapshot.detectedType!=='video')return json(res,422,{ok:false,error:'NOT_A_VIDEO'});
        const media=await prepareAudioDownload(parsed.url,parsed.platform,downloadOptions(snapshot));
        res.writeHead(200,{'content-type':media.mime,
          'content-disposition':'attachment; filename="NawDownloader-audio.m4a"',
          'cache-control':'no-store','x-content-type-options':'nosniff',
          'content-length':media.data.length});
        return res.end(media.data);
      }catch(e){
        if(e instanceof AudioDownloadError)return json(res,e.status,{ok:false,error:e.code,message:e.message});
        console.error('[audio download] Unexpected failure');
        return json(res,500,{ok:false,error:'AUDIO_SERVER_ERROR',message:'Lỗi máy chủ xử lý âm thanh.'});
      }
    }
    if (req.method==='POST' && (path==='/api/resolve' || path==='/api/inspect')) {
      let raw='';
      for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>MAX_BYTES) return json(res,413,{ok:false,error:'REQUEST_TOO_LARGE'})}
      let body;try {body=JSON.parse(raw)}catch{return json(res,400,{ok:false,error:'INVALID_JSON'})}
      const result=classify(body?.url);
      if(result.error)return json(res,400,{ok:false,error:result.error});
      if (path==='/api/inspect') {
        const inspected=await inspectMedia(result.url,result.platform);
        const snapshotId=saveInspection(result.url,result.platform,inspected);
        return json(res,inspected.ok?200:inspected.error==='INSPECTOR_NOT_CONFIGURED'?501:422,
          snapshotId?{...inspected,snapshotId}:inspected);
      }
      return json(res,501,{ok:false,platform:result.platform,error:'EXTRACTOR_NOT_CONFIGURED',message:'Chưa có bộ xử lý được kiểm thử để tải không watermark; không trả về tệp có watermark.',media:[]});
    }
    return json(res,404,{ok:false,error:'NOT_FOUND'});
  }catch(e){return json(res,500,{ok:false,error:'SERVER_ERROR'})}
});
if(process.env.NODE_ENV!=='test') server.listen(PORT,'0.0.0.0',()=>{
  console.log(`NAW listening on ${PORT}`);
  runStartupDiagnostics();
});
export {server,classify};
