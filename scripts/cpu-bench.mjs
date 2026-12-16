import {buildZip} from '../src/photo-download.mjs';
import {parseTikTokPhotoHtml} from '../src/tiktok-photos.mjs';
const t=(label,fn,n=5)=>{fn();const s=process.cpuUsage();const w=performance.now();for(let i=0;i<n;i++)fn();const u=process.cpuUsage(s);console.log(label.padEnd(48),((u.user+u.system)/1000/n).toFixed(2),'ms CPU/op');};
// synthetic hydration page ~1.2 MB with an imagePost of 12 images
const images=Array.from({length:12},(_,i)=>({imageURL:{urlList:['https://p16-sign.tiktokcdn.com/img'+i+'.jpeg?x='+'a'.repeat(300)]},imageWidth:1080,imageHeight:1440}));
const filler=Array.from({length:3000},(_,i)=>({id:String(i),desc:'x'.repeat(300),stats:{a:i}}));
const html='<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">'+JSON.stringify({__DEFAULT_SCOPE__:{'webapp.video-detail':{itemInfo:{itemStruct:{imagePost:{images}}}},filler}})+'</script></html>';
console.log('html bytes',html.length);
t('parse TikTok hydration page (1.2 MB)',()=>parseTikTokPhotoHtml(html));
const v=Buffer.alloc(20*1024*1024,7);
t('ZIP (CRC32) of 2 × 20 MB videos',()=>buildZip([{name:'a.mp4',data:v},{name:'b.mp4',data:v}]),2);
const p=Buffer.alloc(400*1024,3);
t('ZIP of 3 × 400 KB photos',()=>buildZip([{name:'1.jpg',data:p},{name:'2.jpg',data:p},{name:'3.jpg',data:p}]));
import {readFileSync} from 'node:fs';
import {extractM4a} from '../src/m4a.mjs';
const mp4=readFileSync(new URL('../tests/fixtures/av-interleaved.mp4',import.meta.url));
t('M4A remux of fixture ('+mp4.length+' B)',()=>extractM4a(mp4));
