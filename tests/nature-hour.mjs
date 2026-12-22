import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';

// A real one-hour nature video, made in headless Chrome from the static build, then checked with ffprobe and ffmpeg:
// its length, that sound and picture end together, that every frame and sound packet decodes, and how smooth the joins are.
const root=path.resolve(import.meta.dirname,'..'),dist=path.join(root,'dist'),prefix='/Quran-Video-Studio/';
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'quran-hour-'));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const notes=[];const note=line=>{notes.push(line);console.log(`::notice title=One-hour nature video::${line}`);};
let server,chrome,socket;
async function until(check,message,timeout=20000){const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(250);}throw new Error(message);}
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return `http://127.0.0.1:${server.address().port}`;}
try{
 // A twelve-second scene that is not a natural loop (a moving test pattern with a clock), the hardest case for the join.
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=1280x720:rate=30:duration=12','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(temporary,'scene.mp4')]);
 const scene=fs.readFileSync(path.join(temporary,'scene.mp4'));
 server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');const file=path.resolve(dist,decodeURIComponent(url.pathname.slice(prefix.length))||'index.html');
  if(!url.pathname.startsWith(prefix)||!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);});
 const origin=await listen(server);
 const probe=http.createServer();const debugOrigin=await listen(probe);const debugPort=new URL(debugOrigin).port;await new Promise(resolve=>probe.close(resolve));
 chrome=spawn(process.env.CHROME_BIN||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',`--user-data-dir=${temporary}/chrome`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore',detached:true});
 let tab;await until(async()=>{try{tab=(await(await fetch(`${debugOrigin}/json/list`)).json()).find(item=>item.type==='page');return !!tab;}catch{return false;}},'Chrome did not start');
 socket=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
 let id=0;const pending=new Map(),errors=[];
 const send=(method,params={})=>new Promise((resolve,reject)=>{const messageId=++id;pending.set(messageId,{resolve,reject});socket.send(JSON.stringify({id:messageId,method,params}));});
 socket.addEventListener('message',event=>{const message=JSON.parse(event.data);
  if(message.id){const call=pending.get(message.id);pending.delete(message.id);message.error?call?.reject(new Error(JSON.stringify(message.error))):call?.resolve(message.result);}
  else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
  else if(message.method==='Fetch.requestPaused'){const {requestId,request}=message.params;const url=new URL(request.url);let response;
   if(url.pathname.endsWith('.mp4')&&url.protocol==='https:')response=send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'video/mp4'},{name:'Access-Control-Allow-Origin',value:'*'}],body:scene.toString('base64')});
   else if(url.protocol==='https:')response=send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
   else response=send('Fetch.continueRequest',{requestId});
   response.catch(()=>{});}});
 const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
 const select=(label,value)=>evaluate(`(()=>{const select=document.querySelector('[aria-label="${label}"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'${value}');select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await send('Runtime.enable');await send('Page.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temporary});
 await send('Page.navigate',{url:origin+prefix});
 await until(()=>evaluate("document.body.textContent.includes('Ready')"),'The studio did not load',40000);
 await evaluate("[...document.querySelectorAll('[role=tab]')].find(tab=>tab.getAttribute('aria-label')==='Nature Loop').click()");
 await until(()=>evaluate("!!document.querySelector('[aria-label=\"Nature video length\"]')"),'Nature settings missing');
 await select('Nature video length','3600');await select('Nature soundtrack','stream');
 await until(()=>evaluate("document.querySelector('video')?.readyState>=2"),'The scene did not load',30000);
 await until(()=>evaluate("!!document.querySelector('[aria-label=\"Export size\"]')&&!document.querySelector('[aria-label=\"Export size\"] option[value=\"720p\"]').disabled"),'Export sizes not ready');
 await select('Export size','720p');
 const sizeLine=await evaluate("document.querySelector('.nature-size')?.innerText||''");note(`Shown before export: ${sizeLine}`);
 const started=Date.now();await evaluate("window.__lastExport=null;document.querySelector('.export-action').click()");
 await until(()=>evaluate('!!window.__lastExport'),'The one-hour export did not finish',40*60000);
 const result=await evaluate('window.__lastExport');note(`Made in ${((Date.now()-started)/1000).toFixed(0)} s in headless Chrome on a GitHub runner (${result.fast?'fast export':'recorded'}, ${(result.bytes/2**30).toFixed(2)} GB)`);
 let file;await until(()=>{file=fs.readdirSync(temporary).find(name=>name.endsWith('.mp4')&&name.includes('nature'));return !!file;},'The video was not saved',10*60000);
 file=path.join(temporary,file);await until(()=>fs.statSync(file).size===result.bytes,'The saved file is incomplete',10*60000);
 const media=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));
 const video=media.streams.find(stream=>stream.codec_type==='video'),sound=media.streams.find(stream=>stream.codec_type==='audio');
 const total=Number(media.format.duration),videoLength=Number(video.duration),soundLength=Number(sound.duration);
 note(`Length ${total.toFixed(2)} s; picture ${videoLength.toFixed(2)} s (${video.codec_name} ${video.width}x${video.height}); sound ${soundLength.toFixed(2)} s (${sound.codec_name})`);
 assert.ok(Math.abs(total-3600)<1,`Wrong length: ${total}`);assert.ok(Math.abs(videoLength-soundLength)<0.25,`Sound and picture end apart: ${videoLength} vs ${soundLength}`);
 // Decode every frame and every sound packet; any decoder error fails the check.
 const decodeErrors=execFileSync('ffmpeg',['-v','error','-i',file,'-f','null','-'],{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:64*2**20});
 assert.equal(decodeErrors.trim(),'','The file does not decode cleanly');note('Every frame and sound packet of the hour decodes without an error');
 // Sound joins: the loop repeats every 48 s. Compare the biggest sample-to-sample step near a join with ordinary moments.
 const pcm=execFileSync('ffmpeg',['-v','error','-ss','90','-t','12','-i',file,'-map','0:a','-ac','1','-f','f32le','-'],{maxBuffer:64*2**20});
 const samples=new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4),rate=48000,join=Math.round((96-90)*rate);
 const step=(from,to)=>{let most=0;for(let index=Math.max(1,from);index<Math.min(samples.length,to);index++)most=Math.max(most,Math.abs(samples[index]-samples[index-1]));return most;};
 const atJoin=step(join-2400,join+2400),usual=[1,2,3,8,9,10].map(second=>step(second*rate-2400,second*rate+2400));const usualMax=Math.max(...usual);
 note(`Sound at the 96 s join: largest step ${atJoin.toFixed(4)}, ordinary moments up to ${usualMax.toFixed(4)}`);
 assert.ok(atJoin<=usualMax*1.5+0.002,'A click at the sound loop join');
 // Picture joins: the 12 s scene loops every 11 s after its 1 s cross-fade. Compare frame-to-frame change at a join with the rest.
 const frames=execFileSync('ffmpeg',['-v','error','-ss','20','-t','4','-i',file,'-vf','scale=64:36,format=gray','-f','rawvideo','-'],{maxBuffer:64*2**20});
 const size=64*36,count=Math.floor(frames.length/size),changes=[];for(let index=1;index<count;index++){let sum=0;for(let pixel=0;pixel<size;pixel++)sum+=Math.abs(frames[index*size+pixel]-frames[(index-1)*size+pixel]);changes.push(sum/size);}
 const joinIndex=Math.round((22-20)*30)-1,sorted=[...changes].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)];
 note(`Picture at the 22 s loop join: change ${changes[joinIndex]?.toFixed(2)} per pixel; typical frame-to-frame change ${median.toFixed(2)}; largest in the 4 s around it ${Math.max(...changes).toFixed(2)}`);
 assert.deepEqual(errors.filter(error=>!/AbortError/.test(error)),[],'Uncaught browser errors');
}catch(error){console.log(`::error title=One-hour nature video::${String(error?.stack||error).replace(/\r?\n/g,'%0A').slice(0,3000)}`);for(const line of notes)console.log(`::notice title=One-hour nature video::${line}`);throw error;}
finally{socket?.close();server?.closeAllConnections();server?.close();if(chrome)try{process.kill(-chrome.pid,'SIGTERM');}catch{}await delay(250);fs.rmSync(temporary,{recursive:true,force:true});}
