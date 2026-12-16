import {downloadDouyinPlayback} from './douyin-original.mjs';
// High-quality video download with a strict positive no-watermark metadata gate.
// Unknown or watermarked variants are never silently downloaded.
import {mkdtemp,readdir,readFile,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {resolveShareLink} from './share-links.mjs';
import {downloadTikTokVideo} from './tiktok-video.mjs';
import {GENERIC_VIDEO_PLATFORMS,validateSocialUrl} from './social-inspect.mjs';
const SIZE=35*1024*1024;
let running=0;
export class VideoDownloadError extends Error{
 constructor(code,message,status=422){super(message);this.code=code;this.status=status}
}
export function chooseNoWatermarkFormat(formats,platform='tiktok'){
 if(!Array.isArray(formats))return null;
 const clean=formats.filter(f=>{
  if(!f?.format_id||!f.vcodec||f.vcodec==='none')return false;
  const id=String(f.format_id).toLowerCase();
  const info=(String(f.format_note||'')+' '+id).toLowerCase();
  // TikTok's download_addr can be watermarked while play_addr/direct variants
  // can provide the playback asset without an overlaid TikTok logo.
  const explicitlyMarked=f.watermark===true||f.is_watermarked===true||
     f.has_watermark===true||/(?:watermarked|with[ _-]*watermark|has[ _-]*logo)/i.test(info);
  if(explicitlyMarked)return false;
  const positivelyClean=f.watermark===false||f.is_watermarked===false||
    f.has_watermark===false||/(?:without[ _-]*watermark|no[ _-]*watermark|watermark[ _-]*free|no[ _-]*logo)/i.test(info);
  // Prefer known TikTok playback assets, never marked download_addr URLs.
  const tikTokPlay=platform==='tiktok'&&
    (/^(?:play_addr|playaddr)(?:-|$)/i.test(id)||
     // Actual TikTok yt-dlp bitrateInfo formats have IDs such as
     // bytevc1_720p_382963-0 or h264_540p_899964-1, with an EMPTY note.
     // These are playback variants, unlike download_addr (often watermarked).
     /^(?:h264|h265|bytevc1|bytevc2|hevc|avc1)[_-]\d+p[_-]\d+(?:-\d+)?$/i.test(id)||
     (/^(?:h264|h265|bytevc1|bytevc2|hevc|avc1)[_-]/i.test(id)&&/direct video|playback|api/i.test(info)));
  if(platform==='tiktok'&&/^download(?:_addr)?(?:-|$)/i.test(id))return false;
  return positivelyClean||tikTokPlay;
 });
 clean.sort((a,b)=>(Number(b.height)||0)-(Number(a.height)||0)||
  (Number(b.tbr)||0)-(Number(a.tbr)||0));
 return clean[0]||null;
}

/**
 * Best format for platforms without a platform watermark: progressive (video+audio) MP4 within the size
 * limit first; otherwise best video + best audio merged by yt-dlp/ffmpeg. Unknown sizes are allowed
 * (yt-dlp's --max-filesize still stops the download).
 */
export function chooseBestFormat(formats,maxBytes=35*1024*1024){
 if(!Array.isArray(formats))return null;
 const size=f=>Number(f.filesize||f.filesize_approx)||0;
 const fits=f=>!size(f)||size(f)<=maxBytes;
 const rank=(a,b)=>(Number(b.height)||0)-(Number(a.height)||0)||(Number(b.tbr)||0)-(Number(a.tbr)||0);
 const video=formats.filter(f=>f?.format_id&&f.vcodec&&f.vcodec!=='none'&&fits(f));
 const progressive=video.filter(f=>f.acodec&&f.acodec!=='none').sort((a,b)=>Number(b.ext==='mp4')-Number(a.ext==='mp4')||rank(a,b));
 if(progressive.length)return progressive[0];
 const onlyVideo=video.filter(f=>f.acodec==='none').sort(rank);
 const audio=formats.filter(f=>f?.format_id&&f.vcodec==='none'&&f.acodec&&f.acodec!=='none'&&fits(f))
  .sort((a,b)=>(Number(b.abr)||0)-(Number(a.abr)||0));
 if(onlyVideo.length&&audio.length){
  const v=onlyVideo.find(x=>!size(x)||!size(audio[0])||size(x)+size(audio[0])<=maxBytes)||onlyVideo.at(-1);
  return {...v,selector:v.format_id+'+'+audio[0].format_id};
 }
 return onlyVideo[0]||null;
}

export async function prepareVideoDownload(url,platform,{executor,resolve=resolveShareLink,douyinFetch=downloadDouyinPlayback,tiktokFetch=downloadTikTokVideo}={}){
 if(!['tiktok','douyin',...GENERIC_VIDEO_PLATFORMS].includes(platform))
  throw new VideoDownloadError('VIDEO_PLATFORM_UNSUPPORTED','Nền tảng chưa hỗ trợ tải video.');
 if(running>=2)throw new VideoDownloadError('VIDEO_BUSY','Máy chủ miễn phí đang tải một video khác.',429);
 const u=new URL(url);
 if(u.protocol!=='https:')throw new VideoDownloadError('INVALID_URL','Liên kết không hợp lệ.');
 if(GENERIC_VIDEO_PLATFORMS.includes(platform)&&!validateSocialUrl(url,platform))throw new VideoDownloadError('INVALID_URL','Liên kết không thuộc nền tảng đã chọn.');
 running++;let dir;
 try{
 let target=url;
 if(platform==='tiktok'||platform==='douyin'){
  const expanded=await resolve(url,platform);
  if(!expanded.ok)throw new VideoDownloadError('SHORT_LINK_FAILED','Không mở được liên kết rút gọn.');
  if(expanded.detectedType==='image')throw new VideoDownloadError('NOT_A_VIDEO','Đây là bài đăng ảnh.');
  target=expanded.url;
 }

  let directDouyinError=null;
  if(platform==='douyin'){
   try{
    const source=await douyinFetch(target);
    return {...source,quality:{height:null,formatId:'douyin-play_addr'}};
   }catch(e){directDouyinError=e?.code||'DOUYIN_DIRECT_UNAVAILABLE';}
  }
  // TikTok: yt-dlp first (proven on Render), then the pure-JS web-page path (src/tiktok-video.mjs),
  // which needs no Python/ffmpeg and is the path usable on Cloudflare Workers.
  // TIKTOK_VIDEO_ORDER=web-first tries the web path first.
  const webFirst=platform==='tiktok'&&process.env.TIKTOK_VIDEO_ORDER==='web-first';
  const viaWeb=async()=>{const r=await tiktokFetch(target);return {data:Buffer.from(r.data.buffer,r.data.byteOffset,r.data.byteLength),mime:'video/mp4',filename:'NawDownloader-video.mp4',quality:r.quality,sourceKind:r.sourceKind}};
  if(webFirst){try{return await viaWeb()}catch{}}
  try{
   return await viaYtDlp();
  }catch(e){
   if(platform!=='tiktok'||webFirst)throw e;
   try{return await viaWeb()}
   catch(webError){
    if(e instanceof VideoDownloadError){e.message+=' Nguồn web TikTok: '+(webError?.code||'UNKNOWN')+'.';e.webFallback=webError?.code||'UNKNOWN'}
    throw e;
   }
  }
  async function viaYtDlp(){
    let run=executor;
    if(!run){try{({default:run}=await import('youtube-dl-exec'))}
     catch{throw new VideoDownloadError('VIDEO_TOOL_MISSING','Chưa cài bộ trích xuất video.',503)}}
    let metadata;
    try{
     metadata=await run(target,{dumpSingleJson:true,skipDownload:true,noWarnings:true,
      noPlaylist:true,noCacheDir:true}, {timeout:25000,maxBuffer:5*1024*1024});
    }catch{throw new VideoDownloadError('VIDEO_METADATA_FAILED',platform==='douyin'?
      'Douyin hạn chế yt-dlp và không tải được nguồn phát trực tiếp ('+(directDouyinError||'UNKNOWN')+').':
      'Chưa đọc được metadata video công khai.')}
    if(Number(metadata.duration)>600)throw new VideoDownloadError('VIDEO_TOO_LONG','Bản miễn phí chỉ hỗ trợ video tối đa 10 phút.');
    // TikTok/Douyin add a platform watermark to some variants: strict gate. Other platforms do not.
    const variant=['tiktok','douyin'].includes(platform)?chooseNoWatermarkFormat(metadata.formats,platform):chooseBestFormat(metadata.formats);
    if(!variant)throw new VideoDownloadError('VIDEO_NO_CLEAN_SOURCE',
      platform==='douyin'?'Douyin không cung cấp định dạng video đã xác minh không logo.':platform!=='tiktok'?'Không tìm thấy định dạng video phù hợp (tối đa 35 MB).':
      'Không tìm thấy nguồn phát video không logo trong các định dạng TikTok trả về. Không dùng nguồn download_addr có thể gắn watermark.');
    dir=await mkdtemp(join(tmpdir(),'naw-video-'));
    const outfile=join(dir,'naw-video.%(ext)s');
    try{
     await run(target,{format:String(variant.selector||variant.format_id),output:outfile,
      noPlaylist:true,noWarnings:true,noCacheDir:true,restrictFilenames:true,
      noOverwrites:true,maxFilesize:'35M',mergeOutputFormat:'mp4'},
      {timeout:60000,maxBuffer:2*1024*1024});
    }catch{throw new VideoDownloadError('VIDEO_DOWNLOAD_FAILED','Không tải được tệp video gốc đã chọn.')}
    const files=await readdir(dir);
    const name=files.find(x=>/^naw-video\.mp4$/i.test(x));
    if(!name)throw new VideoDownloadError('VIDEO_OUTPUT_MISSING','Nguồn video không tạo được tệp MP4.');
    const file=join(dir,name),fs=await stat(file);
    if(!fs.isFile()||fs.size<512||fs.size>SIZE)
     throw new VideoDownloadError('VIDEO_SIZE_INVALID','Video không hợp lệ hoặc vượt giới hạn 35 MB.');
    return {data:await readFile(file),mime:'video/mp4',filename:'NawDownloader-video.mp4',
     quality:{height:Number(variant.height)||null,formatId:variant.format_id}};
  }
 }finally{
  if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{});
  running--;
 }
}
