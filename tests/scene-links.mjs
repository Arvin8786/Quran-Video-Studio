// Checks that every curated scene and its thumbnail still loads, and that the browser may read the video
// (the fast export reads the file's bytes, which needs the library to allow other sites). Needs the internet.
import assert from 'node:assert/strict';
import {PRESET_VIDEOS} from '../src/backgrounds.js';
const ORIGIN='https://arvin8786.github.io';
async function check(url,{video=false}={}){
 for(let attempt=0;attempt<3;attempt++){
  try{
   const response=await fetch(url,{headers:{Origin:ORIGIN,Range:'bytes=0-1023'},signal:AbortSignal.timeout(20000)});
   await response.body?.cancel();
   const cors=response.headers.get('access-control-allow-origin');
   return {ok:response.ok,status:response.status,cors:!video||cors==='*'||cors===ORIGIN,type:response.headers.get('content-type')||''};
  }catch(error){if(attempt===2)return {ok:false,status:String(error.message||error)};await new Promise(resolve=>setTimeout(resolve,1500));}
 }
}
const problems=[];
await Promise.all(PRESET_VIDEOS.map(async scene=>{
 const main=await check(scene.videoUrl,{video:true});
 if(!main.ok)problems.push(`${scene.title}: video ${main.status} ${scene.videoUrl}`);
 else if(!main.cors)problems.push(`${scene.title}: video does not allow other sites to read it`);
 else if(!/video|octet-stream/.test(main.type))problems.push(`${scene.title}: not a video (${main.type})`);
 const thumb=await check(scene.thumb);if(!thumb.ok)problems.push(`${scene.title}: thumbnail ${thumb.status} ${scene.thumb}`);
}));
try{
// NASA's video library: the search, the files it points to, and whether the browser may read them.
const nasa=await fetch('https://images-api.nasa.gov/search?q=earth%20from%20space&media_type=video',{headers:{Origin:ORIGIN}});
console.log(`::notice title=NASA search::status ${nasa.status}, CORS ${nasa.headers.get('access-control-allow-origin')}`);
const items=(await nasa.json()).collection?.items||[];
for(const item of items.slice(0,3)){
 const id=item.data?.[0]?.nasa_id,base=`https://images-assets.nasa.gov/video/${encodeURIComponent(id)}/${encodeURIComponent(id)}`;
 for(const size of ['medium','orig','small']){const result=await check(`${base}~${size}.mp4`,{video:true});console.log(`::notice title=NASA file::${id} ~${size}: ${result.status}, readable by the app: ${result.cors}`);}
}
}catch(error){console.log(`::warning title=NASA check::${error.message}`);}
try{
// Wikimedia Commons: a public-domain search, its smaller copy, and whether the browser may read it.
const commons=await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrsearch=filetype:video%20ocean%20waves&gsrlimit=40&prop=imageinfo&iiprop=url|mime|extmetadata&iiextmetadatafilter=LicenseShortName',{headers:{Origin:ORIGIN,'User-Agent':'QuranVideoStudio-check/1.0'}});
const pages=Object.values((await commons.json()).query?.pages||{}).filter(page=>/webm/.test(page.imageinfo?.[0]?.mime||'')&&/^(public domain|pd|cc0)/i.test(page.imageinfo[0].extmetadata?.LicenseShortName?.value||''));
console.log(`::notice title=Commons search::status ${commons.status}, ${pages.length} free WebM clips for "ocean waves"`);
for(const page of pages.slice(0,3)){const url=page.imageinfo[0].url,match=/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(.+\/([^/]+))$/.exec(url);
 for(const candidate of [`${match[1]}/transcoded/${match[2]}/${match[3]}.720p.vp9.webm`,url]){const result=await check(candidate,{video:true});console.log(`::notice title=Commons file::${page.title} ${candidate.endsWith('vp9.webm')?'720p':'original'}: ${result.status}, readable by the app: ${result.cors}`);}}
}catch(error){console.log(`::warning title=Commons check::${error.message}`);}
for(const problem of problems)console.log(`::error title=Scene link::${problem}`);
const failing=new Set(problems.map(problem=>problem.split(':')[0]));console.log(`::notice title=Scenes::${PRESET_VIDEOS.length - failing.size} of ${PRESET_VIDEOS.length} scenes load fully`);
assert.equal(problems.length,0,problems.join('\n'));
