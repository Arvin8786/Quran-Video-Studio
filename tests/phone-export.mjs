import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';

// Phone-sized export check and timing, run against one build: node tests/phone-export.mjs <dist folder> <label>
// It loads the studio at iPhone size, slows the page's main thread four times and its downloads to a phone
// connection, then exports a recitation lesson over a moving scene and over the plain gradient.
// The "after" build is also walked through its three steps, with a stand-in for the phone's share menu.
// Recitation and scenery bytes are local fixtures; nothing is published.
const root=path.resolve(import.meta.dirname,'..');
const dist=path.resolve(process.argv[2]||path.join(root,'dist')),label=process.argv[3]||'after';
const walkSteps=label==='after';
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'quran-phone-'));
const prefix='/Quran-Video-Studio/';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// A phone on a decent 4G connection: 150 ms to start, then 1.5 MB a second.
const LATENCY=150,BYTES_PER_SECOND=1.5*1024*1024,CPU_SLOWDOWN=4;
let server,chrome,socket;const results=[];
// If anything stalls, say where and stop, rather than leaving the check running for hours.
let stage='starting';const watchdog=setTimeout(()=>{console.log(`::error title=Phone export (${label})::Stalled at: ${stage}`);process.exit(1);},15*60000);watchdog.unref();
async function until(check,message,timeout=20000){const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(150);}throw new Error(message);}
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return `http://127.0.0.1:${server.address().port}`;}
try{
 // Eight-second verses and a twelve-second 720p scene, close to the real recitations and stock clips.
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=330:duration=8','-c:a','libmp3lame','-b:a','128k',path.join(temporary,'audio.mp3')]);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=1280x720:rate=30:duration=12','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',path.join(temporary,'scene.mp4')]);
 const audio=fs.readFileSync(path.join(temporary,'audio.mp3')),scene=fs.readFileSync(path.join(temporary,'scene.mp4'));
 server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  const file=path.resolve(dist,decodeURIComponent(url.pathname.slice(prefix.length))||'index.html');
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime});fs.createReadStream(file).pipe(res);
 });
 const origin=await listen(server);
 const probe=http.createServer();const debugOrigin=await listen(probe);const debugPort=new URL(debugOrigin).port;await new Promise(resolve=>probe.close(resolve));
 chrome=spawn(process.env.CHROME_BIN||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required',`--user-data-dir=${temporary}/chrome`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore',detached:true});
 let tab;await until(async()=>{try{tab=(await(await fetch(`${debugOrigin}/json/list`)).json()).find(item=>item.type==='page');return !!tab;}catch{return false;}},'Chrome did not start');
 socket=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
 let id=0;const pending=new Map(),errors=[];let sceneBytes=0;
 const send=(method,params={})=>new Promise((resolve,reject)=>{const messageId=++id;pending.set(messageId,{resolve,reject});socket.send(JSON.stringify({id:messageId,method,params}));});
 // Fixture bytes arrive as slowly as they would on the phone connection above.
 const fulfill=async(requestId,body,mime)=>{await delay(LATENCY+body.length/BYTES_PER_SECOND*1000);return send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:mime},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Content-Length',value:String(body.length)}],body:Buffer.from(body).toString('base64')});};
 socket.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(message.id){const call=pending.get(message.id);pending.delete(message.id);message.error?call?.reject(new Error(JSON.stringify(message.error))):call?.resolve(message.result);}
  else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
  else if(message.method==='Fetch.requestPaused'){
   const {requestId,request}=message.params;const url=new URL(request.url);let response;
   if(['videos.pexels.com','assets.mixkit.co'].includes(url.hostname)&&url.pathname.endsWith('.mp4')){sceneBytes+=scene.length;response=fulfill(requestId,scene,'video/mp4');}
   else if(url.hostname==='everyayah.com')response=fulfill(requestId,audio,'audio/mpeg');
   else if(url.hostname==='fonts.googleapis.com')response=send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/css'}],body:''});
   else if(url.protocol==='https:')response=send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
   else response=send('Fetch.continueRequest',{requestId});
   response.catch(error=>{if(!error.message.includes('Invalid InterceptionId'))errors.push(error.message);});
  }
 });
 const evaluate=async expression=>{stage=`evaluate ${expression.slice(0,80)}`;const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
 const click=text=>evaluate(`(()=>{const buttons=[...document.querySelectorAll('button')].filter(button=>button.offsetParent!==null);const button=buttons.find(b=>b.getAttribute('aria-label')===${JSON.stringify(text)})||buttons.find(b=>b.textContent.trim()===${JSON.stringify(text)})||buttons.find(b=>b.textContent.includes(${JSON.stringify(text)}));if(!button)throw new Error('Missing visible button: '+${JSON.stringify(text)});if(button.disabled)throw new Error('Disabled button: '+${JSON.stringify(text)});button.click();})()`);
 // textContent, not innerText: on a phone the preview's status line sits on step 2 and is hidden on step 1.
 const contains=text=>evaluate(`(document.body?.textContent||'').includes(${JSON.stringify(text)})`);
 const visible=selector=>evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(selector)});if(!node)return false;const box=node.getBoundingClientRect();return box.width>0&&box.height>0;})()`);
 const shot=async name=>{stage=`screenshot ${name}`;for(const [format,extension] of [['png','png'],['jpeg','jpg']]){const image=await send('Page.captureScreenshot',format==='jpeg'?{format,quality:62}:{format});fs.writeFileSync(`/tmp/phone-${name}.${extension}`,Buffer.from(image.data,'base64'));}};
 await send('Runtime.enable');await send('Page.enable');await send('Network.enable');
 // No browser cache, so every export really downloads its scene and recitation, as on a first visit.
 await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temporary});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5});
 await send('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'});
 // A stand-in for the phone's share menu, present from the start as on a real phone, so the button reads "Share video".
 if(walkSteps)await send('Page.addScriptToEvaluateOnNewDocument',{source:"window.__shared=null;window.__copied='';Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new DOMException('Document is not focused.','NotAllowedError');}}});document.execCommand=command=>{if(command!=='copy')return false;const box=document.activeElement;window.__copied=box&&'value' in box?box.value:String(getSelection());return true;};Object.defineProperty(navigator,'canShare',{configurable:true,value:data=>!!data?.files?.length});Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__copiedBeforeShare=window.__copied;window.__shared={files:data.files.map(file=>[file.name,file.type,file.size]),text:data.text||''};}});"});
 await send('Page.navigate',{url:origin+prefix});
 await until(()=>contains('Ready: THE REALITY OF DEATH'),'The studio did not load',40000);
 await send('Emulation.setCPUThrottlingRate',{rate:CPU_SLOWDOWN});
 await until(()=>evaluate("!!document.querySelector('[aria-label=\"Export size\"]')"),'Export settings missing');
 const exportOnce=async(name,timeout=240000)=>{
  await evaluate('window.__lastExport=null');
  if(walkSteps){await click('Export & share');}else await evaluate("document.querySelector('.export-action')?.scrollIntoView({block:'center'})");
  await delay(4000); // the time it takes to glance at the export step before pressing Export
  const started=Date.now();await evaluate("document.querySelector('.export-action').click()");
  await until(()=>evaluate('!!window.__lastExport'),`${name}: export did not finish`,timeout);
  const result=await evaluate('window.__lastExport');result.wall=(Date.now()-started)/1000;
  results.push(`${label} · ${name}: ${result.wall.toFixed(1)}s from tap to finished video (${result.fast?'fast':'recorded'}, ${result.size}${result.downloadSeconds?`, ${result.downloadSeconds.toFixed(1)}s of it downloading`:''})`);
  if(result.phases)console.log(`::notice title=Export phases (${label})::${name}: app ${result.seconds?.toFixed?.(1)}s; ready to build after ${await evaluate('window.__exportPrep||0')} ms; ${result.phases.map(([phase,ms])=>`${phase} ${ms}`).join(', ')}`);
  return result;
 };
 if(walkSteps){
  // Step 1 shows only the content; the step bar moves on.
  assert.equal(await visible('.step-bar'),true,'The phone step bar is missing');
  assert.equal(await visible('.export-column'),false,'Export should wait for step 3 on a phone');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'Step 1 overflows a phone');
  await evaluate('window.scrollTo(0,0)');await shot('1-choose');
  // Step 2: reciter and the language of the meaning. Malay is chosen, so the style step shows it.
  await click('Reciter');await until(()=>visible('.meaning-options'),'Step 2 did not show the reciter and language');
  assert.equal(await visible('[aria-label="Reciter"]'),true,'The reciter choice is not on step 2');
  await evaluate('window.scrollTo(0,0)');await delay(300);await shot('1b-voice');
  if(await evaluate("[...document.querySelectorAll('.meaning-options button')].some(b=>b.textContent.includes('Bahasa Melayu'))")){
   await click('Bahasa Melayu');await delay(1500);
   console.log(`::notice title=Meaning language::Malay chosen; first verse now reads: ${String(await evaluate("document.querySelector('.meaning-options .active')?.textContent||''")).slice(0,60)}`);
  }else console.log('::warning title=Meaning language::Malay is not in this build');
  await click('Style');await until(()=>visible('.preview-panel'),'The style step did not show the preview');
  assert.equal(await visible('.lesson-list'),false,'The lesson list should not show on the style step');
  await evaluate('window.scrollTo(0,0)');await delay(400);await shot('2-style');
  await click('Export');await until(()=>visible('.export-action'),'Step 3 did not show the export button');
  assert.equal(await contains('Fast export'),true,'The export mode is not shown');
  await evaluate('window.scrollTo(0,0)');await delay(300);await shot('3-export');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'Step 3 overflows a phone');
 }
 // Lesson over a moving scene, at the default size.
 await evaluate("localStorage.removeItem('proease_export_engine')");
 const scenic=await exportOnce('4-verse lesson over a moving scene');
 if(walkSteps){
  assert.equal(await visible('.result-card'),true,'The finished video card is not shown');
  assert.equal(await visible('.share-action'),true,'The Share button is not shown on the finished video');
  assert.equal(await visible('.result-video'),true,'The finished video is not playable on the page');
  // Stand in for the phone's share menu and check that the video file itself is handed over.
  assert.equal(await evaluate("document.querySelector('.share-action').textContent.trim()"),'Share video','The main button should read Share video on a phone that can share files');
  await click('Share video');
  await until(()=>evaluate('!!window.__shared'),'Share did not hand the video to the share menu');
  const shared=await evaluate('window.__shared');assert.equal(shared.files.length,1);assert.equal(shared.files[0][1],'video/mp4');assert.ok(shared.files[0][2]>10000);
  // The same tap copies the title and description, ready to paste in TikTok or Instagram, and the card shows them.
  // iPhone Safari refuses the modern clipboard here, so the stand-in refuses it too: the copy must happen inside the tap.
  const copied=await evaluate('window.__copied');const title=await evaluate("document.querySelector('.caption-preview strong').textContent");
  assert.ok(title&&copied.startsWith(title),'Share did not copy the caption with the title');assert.equal(await evaluate('window.__copiedBeforeShare'),copied,'The caption must be copied before the share menu opens, inside the tap');assert.ok(copied.length>title.length+40,'Share did not copy the description');
  await until(()=>contains('Caption copied'),'Share did not say the caption was copied');
  assert.equal(await visible('.post-to-app'),true,'The TikTok and Instagram help is not shown');
  await evaluate("document.querySelector('.result-card').scrollIntoView({block:'start'})");await delay(400);await shot('4-finished');
  assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'The finished video card overflows a phone');
 }
 if(walkSteps){
  // A long verse (Ayat al-Kursi) in a real export: take a frame from the finished file to look at the Arabic.
  // The lesson list lives on step 1.
  await click('Choose');await until(()=>evaluate("!!document.querySelector('[aria-label=\"Search lessons\"]')"),'Step 1 did not open');
  await evaluate("(()=>{const input=document.querySelector('[aria-label=\"Search lessons\"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'2:255');input.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await until(()=>evaluate("document.querySelectorAll('.lesson-option').length===1"),'Ayat al-Kursi was not found');
  await evaluate("document.querySelector('.lesson-option').click()");await until(()=>contains('Ready: Ayat al-Kursi'),'Ayat al-Kursi did not load');
  await exportOnce('Ayat al-Kursi, one long verse');
  const video=await evaluate("(async()=>{const response=await fetch(document.querySelector('.result-video').src);const bytes=new Uint8Array(await response.arrayBuffer());let text='';for(let index=0;index<bytes.length;index+=32768)text+=String.fromCharCode(...bytes.subarray(index,index+32768));return btoa(text);})()");
  fs.writeFileSync('/tmp/phone-long-verse.mp4',Buffer.from(video,'base64'));
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-ss','3','-i','/tmp/phone-long-verse.mp4','-frames:v','1','-vf','scale=540:-2','-q:v','7','/tmp/phone-5-frame.jpg']);
 }
 // The same lesson over the plain gradient: no scene to download.
 await evaluate("(()=>{const tab=[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent.trim()==='Scenery');tab?.click();})()");await delay(300);
 await evaluate("(()=>{const button=[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Studio gradient'));if(!button)throw new Error('Studio gradient button missing');button.click();})()");await delay(800);
 const plain=await exportOnce('4-verse lesson over the studio gradient');
 // Forced real-time recording, the path older iPhones take.
 await evaluate("localStorage.setItem('proease_export_engine','recorder')");
 const recorded=await exportOnce('same lesson recorded in real time');
 await evaluate("localStorage.removeItem('proease_export_engine')");
 if(walkSteps)assert.equal(await contains('Recorded in real time'),true,'The recorded path is not explained');
 assert.ok(scenic&&plain&&recorded);
 const real=errors.filter(error=>!/AbortError|NotAllowedError/.test(error));assert.deepEqual(real,[],'Uncaught browser errors');
 for(const line of results)console.log(`::notice title=Phone export timing::${line}`);
 console.log(`Phone-sized export (${label}) passed. ${results.join('; ')}`);
}catch(error){
 console.log(`::error title=Phone export (${label})::${String(error?.stack||error).replace(/\r?\n/g,'%0A').slice(0,3000)}`);
 for(const line of results)console.log(`::notice title=Phone export timing::${line}`);
 if(label==='after')throw error;
}finally{
 socket?.close();server?.closeAllConnections();server?.close();if(chrome)try{process.kill(-chrome.pid,'SIGTERM');}catch{}
 await delay(250);fs.rmSync(temporary,{recursive:true,force:true});
}
