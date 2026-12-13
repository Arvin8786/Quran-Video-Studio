// Reports whether each curated scene can be loaded by the studio: it must answer, be a video,
// and allow cross-origin use (the preview and the fast export both read its pixels).
import {PRESET_VIDEOS} from '../src/backgrounds.js';
const urls=[...new Set(PRESET_VIDEOS.flatMap(video=>video.sources))];
const origin='https://arvin8786.github.io';
const results=await Promise.all(urls.map(async url=>{
  try{
    const response=await fetch(url,{headers:{Range:'bytes=0-1023',Origin:origin},signal:AbortSignal.timeout(20000)});
    const type=response.headers.get('content-type')||'',cors=response.headers.get('access-control-allow-origin')||'';
    await response.body?.cancel();
    const ok=response.ok&&/video|octet-stream/.test(type)&&(cors==='*'||cors===origin);
    return {url,ok,detail:`${response.status} ${type||'no type'} cors=${cors||'none'}`};
  }catch(error){return {url,ok:false,detail:error.message};}
}));
for(const result of results)console.log(`${result.ok?'::notice':'::warning'} title=Scene ${result.ok?'ok':'failed'}::${result.url} ${result.detail}`);
const broken=PRESET_VIDEOS.filter(video=>!video.sources.some(url=>results.find(result=>result.url===url)?.ok));
console.log(`::notice title=Scene summary::${results.filter(result=>result.ok).length} of ${results.length} clips usable; scenes with no usable source: ${broken.map(video=>video.title).join(', ')||'none'}`);
