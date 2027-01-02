import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';

// Real MediaRecorder and static build. External recitation bytes are local fixtures.
// No social credentials or live publication requests are used.
const root=path.resolve(import.meta.dirname,'..');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'quran-pages-'));
const prefix='/Quran-Video-Studio/';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let server,service,chrome,socket;const timings=[];
async function until(check,message,timeout=20000){const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(100);}throw new Error(message);}
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return `http://127.0.0.1:${server.address().port}`;}
try{
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=440:duration=0.6','-c:a','libmp3lame',path.join(temporary,'audio.mp3')]);
 const audio=fs.readFileSync(path.join(temporary,'audio.mp3'));
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=640x360:rate=30:duration=4','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(temporary,'scene.mp4')]);
 const scene=fs.readFileSync(path.join(temporary,'scene.mp4'));const sceneRequests=[];
 const apiRequests=[];
 server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname.includes('/api/'))apiRequests.push(url.pathname);
  if(!url.pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  const name=decodeURIComponent(url.pathname.slice(prefix.length))||'index.html';
  const file=path.resolve(root,'dist',name);
  if(!file.startsWith(path.join(root,'dist')+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain'}[path.extname(file)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime});fs.createReadStream(file).pipe(res);
 });
 const origin=await listen(server);
 const probe=http.createServer();const debugOrigin=await listen(probe);const debugPort=new URL(debugOrigin).port;await new Promise(resolve=>probe.close(resolve));
 chrome=spawn(process.env.CHROME_BIN||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required',`--user-data-dir=${temporary}/chrome`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore',detached:true});
 let tab;await until(async()=>{try{tab=(await(await fetch(`${debugOrigin}/json/list`)).json()).find(item=>item.type==='page');return !!tab;}catch{return false;}},'Chromium did not start');
 socket=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
 let id=0;const pending=new Map(),errors=[],audioUrls=new Set(),googleRequests=[];
 const send=(method,params={})=>new Promise((resolve,reject)=>{const messageId=++id;pending.set(messageId,{resolve,reject});socket.send(JSON.stringify({id:messageId,method,params}));});
 const fulfill=(requestId,body,mime)=>send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:mime},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(body).toString('base64')});
 socket.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(message.id){const call=pending.get(message.id);pending.delete(message.id);message.error?call?.reject(new Error(JSON.stringify(message.error))):call?.resolve(message.result);}
  else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
  else if(message.method==='Fetch.requestPaused'){
   const {requestId,request}=message.params;const url=new URL(request.url);let response;const header=name=>Object.entries(request.headers||{}).find(([key])=>key.toLowerCase()===name)?.[1];
   if(request.method==='OPTIONS'&&['www.googleapis.com'].includes(url.hostname)){response=send('Fetch.fulfillRequest',{requestId,responseCode:204,responseHeaders:[{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET, POST, PUT'},{name:'Access-Control-Allow-Headers',value:'authorization, content-type, x-upload-content-type, x-upload-content-length'}],body:''});}
   else if(url.hostname==='accounts.google.com'&&url.pathname==='/gsi/client'){googleRequests.push('signin-library');response=fulfill(requestId,"window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>setTimeout(()=>o.callback({access_token:'fixture-google-token',expires_in:3600}),20)}),hasGrantedAllScopes:()=>true,revoke:(t,c)=>c&&c()}}};",'application/javascript');}
   else if(url.hostname==='www.googleapis.com'&&url.pathname==='/youtube/v3/channels'){googleRequests.push('channel:'+header('authorization'));response=fulfill(requestId,JSON.stringify({items:[{id:'UC-fixture',snippet:{title:'Fixture Channel',customUrl:'@fixture'}}]}),'application/json');}
   else if(url.hostname==='www.googleapis.com'&&url.pathname==='/upload/youtube/v3/videos'&&url.searchParams.get('uploadType')==='resumable'){googleRequests.push('start:'+header('x-upload-content-length'));response=send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Expose-Headers',value:'Location'},{name:'Location',value:'https://www.googleapis.com/upload/youtube/v3/videos?upload_id=fixture'}],body:''});}
   else if(url.hostname==='www.googleapis.com'&&url.searchParams.get('upload_id')==='fixture'){googleRequests.push('upload:'+request.method);response=fulfill(requestId,JSON.stringify({id:'fixture-video',status:{privacyStatus:'public'}}),'application/json');}
   else if(url.hostname==='videos.pexels.com'){sceneRequests.push('pexels');response=send('Fetch.failRequest',{requestId,errorReason:'ConnectionRefused'});}
   else if(url.hostname==='assets.mixkit.co'&&url.pathname.endsWith('.mp4')){sceneRequests.push('mixkit');response=fulfill(requestId,scene,'video/mp4');}
   else if(url.hostname==='everyayah.com'){audioUrls.add(url.pathname);response=fulfill(requestId,audio,'audio/mpeg');}
   else if(url.hostname==='fonts.googleapis.com')response=fulfill(requestId,'','text/css');
   else if(url.protocol==='https:')response=send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
   else response=send('Fetch.continueRequest',{requestId});
   response.catch(error=>{if(!error.message.includes('Invalid InterceptionId'))errors.push(error.message);});
  }
 });
 const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});if(result.exceptionDetails)throw new Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
 const click=label=>evaluate(`(()=>{const buttons=[...document.querySelectorAll('button')];const button=buttons.find(b=>b.getAttribute('aria-label')===${JSON.stringify(label)})||buttons.find(b=>b.textContent.trim()===${JSON.stringify(label)})||buttons.find(b=>b.textContent.includes(${JSON.stringify(label)}));if(!button)throw new Error('Missing button: '+${JSON.stringify(label)});if(button.disabled)throw new Error('Disabled button: '+${JSON.stringify(label)});button.click();})()`);
 const contains=text=>evaluate(`(document.body?.innerText||'').includes(${JSON.stringify(text)})`);
 const setInput=(label,value)=>evaluate(`(()=>{const input=document.querySelector('[aria-label="'+${JSON.stringify(label)}+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await send('Runtime.enable');await send('Page.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 await send('Browser.setDownloadBehavior',{behavior:'allow',downloadPath:temporary});
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:origin+prefix});
 await until(()=>contains('Ready: THE REALITY OF DEATH'),'Bundled lesson did not load from project path');
 // The lesson library: long, shown a page at a time, and searchable by reference or by the words of a verse.
 const lessonCount=()=>evaluate("document.querySelectorAll('.lesson-option').length");
 assert.ok(await evaluate("Number(document.querySelector('.lesson-count').textContent.match(/^\\d+/)[0])>=900"),'The lesson library is not loaded');
 assert.equal(await lessonCount(),40);assert.equal(await evaluate("performance.getEntriesByType('resource').some(entry=>entry.name.includes('lesson-words'))"),false,'Verse words should wait for a search');
 await click('Show more lessons');await until(async()=>await lessonCount()===80,'More lessons did not appear');
 await setInput('Search lessons','seventy cubits');await until(async()=>await lessonCount()===1&&await contains('I Wish I Had Not Been Given It'),'Verse words were not searched');
 await setInput('Search lessons','2:255');await until(async()=>await lessonCount()===1,'A reference did not find its lesson');
 await click('Ayat al-Kursi');await until(()=>contains('Ready: Ayat al-Kursi (1 Ayats)'),'A new lesson did not load its verses');
 // Before an export the panel previews two lines, so check what "Copy description" really copies.
 await evaluate("window.__copied='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.__copied=text;}},configurable:true})");
 await click('Copy description');await until(()=>evaluate("window.__copied.length>0"),'The description was not copied');const caption=await evaluate('window.__copied');
 assert.ok(caption.includes('Neither drowsiness overtakes Him nor sleep')&&caption.includes('(Quran 2:255, Saheeh International translation, via QuranEnc.com)'),`The caption does not quote the verse and name the translation: ${caption}`);
 await evaluate('delete navigator.clipboard');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await delay(150);
 await setInput('Search lessons','');await until(async()=>await lessonCount()===40,'Clearing the search did not restore the lessons');
 assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true,'The lesson list overflows a phone');
 const typing=await evaluate("(async()=>{const input=document.querySelector('[aria-label=\"Search lessons\"]'),set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;const start=performance.now();for(const value of ['m','me','mer','merc','mercy']){set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(requestAnimationFrame);}return Math.round((performance.now()-start)/5);})()");
 console.log(`::notice title=Lesson search::${typing} ms per key on a phone-sized page`);
 await evaluate("document.querySelector('.lesson-list').scrollIntoView({block:'center'})");const phoneShot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/studio-lessons-phone.png',Buffer.from(phoneShot.data,'base64'));
 await setInput('Search lessons','');await evaluate("window.scrollTo(0,0)");
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1100,deviceScaleFactor:1,mobile:false});await delay(150);
 assert.equal(await evaluate("document.querySelector('[aria-label=\"Render engine\"]').value"),'browser');
 await click('Connect');await until(()=>contains('Post to YouTube straight from this page'),'YouTube did not offer direct sign-in without a server');
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
 await click('Publishing service settings');await until(()=>contains('Set up your publishing server'),'Service setup did not open');
 await setInput('Service URL','https://arvin8786.github.io/auth/callback');await click('Save connection');await until(()=>contains('This is a GitHub Pages address'),'A Pages callback was accepted as the publishing service');
 assert.equal(await evaluate("document.querySelector('a[href*=\"render.com/deploy\"]')?.textContent.includes('Deploy on Render')"),true);
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
 await click('Full Surahs');await until(()=>contains('Ready: Al-Fatihah'),'Complete Surah did not load');
 assert.equal(await evaluate("document.querySelector('[aria-label=\"Choose a Surah\"]').options.length"),115);
 assert.equal(await contains('7 verses'),true);
 await evaluate("window.__recordedVerses=[];new MutationObserver(()=>{const match=document.querySelector('.render-overlay strong')?.textContent.match(/(?:Recording|Creating) verse (\\d+) of 7/);if(match&&!window.__recordedVerses.includes(Number(match[1])))window.__recordedVerses.push(Number(match[1]));}).observe(document.body,{childList:true,subtree:true,characterData:true});");
 const exported=new Set();let lastFile;
 const newExport=async(pattern,timeout=60000)=>{let found;await until(()=>{found=fs.readdirSync(temporary).find(name=>pattern.test(name)&&!name.endsWith('.crdownload')&&!exported.has(name));return !!found;},'Complete video was not downloaded',timeout);exported.add(found);lastFile=path.join(temporary,found);return lastFile;};
 const inspect=file=>{const media=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));return {media,video:media.streams.find(stream=>stream.codec_type==='video'),sound:media.streams.find(stream=>stream.codec_type==='audio')};};
 const exportAndWait=async(timeout=60000)=>{await evaluate('window.__lastExport=null');await click('Export video');await until(()=>evaluate('!!window.__lastExport'),'Export did not finish',timeout);return evaluate('window.__lastExport');};

 const chooseSize=size=>evaluate(`(()=>{const select=document.querySelector('[aria-label="Export size"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'${size}');select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 // Before: the old real-time recorder, kept as the fallback.
 await evaluate("localStorage.setItem('proease_export_engine','recorder')");
 const before=await exportAndWait();assert.equal(before.fast,false);await until(()=>contains('video ready in'),'Recorded export did not finish');
 const recorded=inspect(await newExport(/_Full_1080p\./));assert.ok(Number(recorded.media.format.duration)>=4.15,'Recorded seven-verse video was cut short');
 assert.deepEqual(await evaluate('window.__recordedVerses'),[1,2,3,4,5,6,7]);
 await evaluate("localStorage.removeItem('proease_export_engine');window.__recordedVerses=[]");
 // After: the faster-than-real-time renderer.
 const support=await evaluate("new Promise(resolve=>{const read=()=>{const select=document.querySelector('[aria-label=\"Export size\"]');if(select)resolve([...select.options].map(option=>[option.value,!option.disabled]));else setTimeout(read,100);};read();})");
 assert.equal(await evaluate("document.querySelector('[aria-label=\"Export size\"]').value"),'720p','720p should be the default size');
 await chooseSize('1080p');
 const after=await exportAndWait();assert.equal(after.fast,true,'The fast renderer was not used in Chrome');
 await until(()=>contains('video ready in'),'Full export did not finish');
 // Open-in-app buttons: five apps; on a computer they open the website in a new tab.
 assert.deepEqual(await evaluate("[...document.querySelectorAll('.app-share-button')].map(button=>button.lastChild.textContent.trim())"),['TikTok','Instagram','Facebook','YouTube','Threads','Muse']);
 // The finished video shows its title and description, and the TikTok and Instagram buttons are in view, not folded away.
 assert.ok(await evaluate("(()=>{const box=document.querySelector('.caption-preview');return !!box&&box.textContent.includes('Al-Fatihah')})()"),'The caption preview with the title is missing');
 assert.ok(await evaluate("!document.querySelector('.post-to-app .app-share-button').closest('details')"),'TikTok and Instagram buttons should not be hidden');
 assert.equal(await evaluate("document.querySelector('[aria-label=\"Render engine\"] option[value=service]').textContent"),'Processing service · not set up');
 await evaluate("window.__opened=[];window.open=url=>{window.__opened.push(url);return null;}");
 await click('Threads');await until(()=>evaluate('window.__opened.length===1'),'Threads button did not open anything');
 assert.match(await evaluate('window.__opened[0]'),/^https:\/\/www\.threads\.com\//);
 const file=await newExport(/_Full_1080p\./);const {media,video,sound}=inspect(file);
 assert.equal(video.width,1920);assert.equal(video.height,1080);assert.ok(sound,'Recitation audio is missing');
 assert.ok(Number(media.format.duration)>=4.15,`Full seven-verse audio was cut short: ${media.format.duration}s`);
 const verses=await evaluate('window.__recordedVerses');assert.ok(verses.length&&verses.at(-1)===7&&verses.every((value,index)=>!index||value>verses[index-1]),`Verse progress was wrong: ${verses}`);
 timings.push(`Surah Al-Fatihah 1080p: ${before.seconds.toFixed(1)}s recorded, ${after.seconds.toFixed(1)}s fast (${(before.seconds/after.seconds).toFixed(1)}x)`);
 // Browsers without a built-in audio encoder (iPhone Safari) must still get the fast export, with bundled AAC audio.
 await evaluate('window.__nativeAudioEncoder=window.AudioEncoder;delete window.AudioEncoder;window.__recordedVerses=[]');
 const noAudioEncoder=await exportAndWait();assert.equal(noAudioEncoder.fast,true,'Without AudioEncoder the export fell back to real-time recording');
 const bundled=inspect(await newExport(/_Full_1080p\./));assert.equal(bundled.sound?.codec_name,'aac','Bundled AAC audio is missing');
 assert.ok(Number(bundled.media.format.duration)>=4.15,'Bundled-audio export was cut short');
 timings.push(`Surah Al-Fatihah 1080p without a built-in audio encoder: ${noAudioEncoder.seconds.toFixed(1)}s fast`);
 await evaluate('window.AudioEncoder=window.__nativeAudioEncoder');
 // Higher sizes where this browser can encode them.
 for(const [size,width,height] of [['720p',1280,720],['1440p',2560,1440],['2160p',3840,2160]]){
  if(!support.find(([value,available])=>value===size&&available)){timings.push(`${size}: not supported by this browser`);continue;}
  await evaluate(`(()=>{const select=document.querySelector('[aria-label="Export size"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'${size}');select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  const result=await exportAndWait(180000);assert.equal(result.size,size);
  const higher=inspect(await newExport(new RegExp(`_Full_${size}\\.`),60000));assert.equal(higher.video.width,width);assert.equal(higher.video.height,height);assert.ok(higher.sound);
  timings.push(`Surah Al-Fatihah ${size}: ${result.seconds.toFixed(1)}s fast, ${(result.bytes/1048576).toFixed(1)} MB`);
 }
 await evaluate(`(()=>{const select=document.querySelector('[aria-label="Export size"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'1080p');select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 assert.equal(audioUrls.size>=7,true);assert.deepEqual(apiRequests,[],'The static build tried to use a nonexistent Pages API');
 assert.equal(await evaluate("!!document.querySelector('[aria-label=\"Download full video\"]')"),true);
 // Publish to YouTube from the static page, with no server, through Google's browser sign-in.
 await click('Connect');await until(()=>contains('Post to YouTube straight from this page'),'YouTube sign-in did not open');
 await setInput('Google OAuth client ID','fixture-client.apps.googleusercontent.com');await click('Sign in with Google');
 await until(()=>contains('YouTube connected: Fixture Channel'),'Direct YouTube sign-in did not connect');
 await click('Publish video');await until(()=>contains('Uploaded to YouTube'),'Direct YouTube upload did not finish');
 assert.deepEqual(googleRequests.filter(item=>!item.startsWith('signin')),['channel:Bearer fixture-google-token',`start:${fs.statSync(lastFile).size}`,'upload:PUT']);
 await click('Done');assert.deepEqual(apiRequests,[],'Direct YouTube publishing used a server API');
 const screenshot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/quran-pages-desktop.png',Buffer.from(screenshot.data,'base64'));
 // A cancelled recording must never expose a new, incomplete download.
 // Nature: the Pexels scene fails here, so its Mixkit backup must load; then compare a one-minute export.
 await click('Nature Loop');await click('Scenery');
 await until(()=>evaluate("document.querySelector('video')?.readyState>=2&&document.querySelector('video').src.includes('mixkit')"),'The backup scene did not load after the first source failed');
 assert.ok(sceneRequests.includes('pexels')&&sceneRequests.includes('mixkit'));
 await click('Content');
 const setLength=seconds=>evaluate(`(()=>{const select=document.querySelector('[aria-label="Nature video length"]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(select,'${seconds}');select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await setLength(60);
 await evaluate("localStorage.setItem('proease_export_engine','recorder')");const natureBefore=await exportAndWait(150000);await evaluate("localStorage.removeItem('proease_export_engine')");assert.equal(natureBefore.fast,false);await newExport(/_nature_.*_Full_1080p\./);
 const natureAfter=await exportAndWait(150000);assert.equal(natureAfter.fast,true);
 const natureFile=inspect(await newExport(/_nature_.*_Full_1080p\./));assert.ok(Number(natureFile.media.format.duration)>=59.5,`Nature video was cut short: ${natureFile.media.format.duration}s`);assert.ok(natureFile.sound,'Nature sound is missing');
 timings.push(`One-minute nature video 1080p: ${natureBefore.seconds.toFixed(1)}s recorded, ${natureAfter.seconds.toFixed(1)}s fast (${(natureBefore.seconds/natureAfter.seconds).toFixed(1)}x)`);
 // A cancelled export must never expose a new, incomplete download.
 await setLength(3600);const downloads=new Set(fs.readdirSync(temporary));
 await click('Export video');await until(()=>evaluate("!!document.querySelector('.render-overlay')"),'Long export did not start');await delay(1500);await click('Cancel export');
 await until(()=>contains('Video processing cancelled.'),'Export cancellation did not settle');
 assert.equal(await evaluate("!!document.querySelector('[aria-label=\"Download full video\"]')"),false);
 await delay(500);const extra=fs.readdirSync(temporary).filter(name=>!downloads.has(name));assert.deepEqual(extra,[],`A cancelled export left a file. Status: ${await evaluate("document.querySelector('.preview-status')?.innerText")}`);
 // Connect a separate local service through the same cross-origin interface used on Pages.
 let serviceCalls=0;
 service=http.createServer((req,res)=>{
  res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
  if(req.method==='OPTIONS'){res.writeHead(204);res.end();return;}
  // The open health check tells the dialog whether to offer Google sign-in; it never carries a key.
  if(req.url==='/api/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({status:'ok',requiresKey:true,configured:true,googleLogin:null}));return;}
  assert.equal(req.headers.authorization,'Bearer fixture-studio-key');serviceCalls++;
  // A free server: connected at first, then restarted with an empty disk until the browser restores it.
  const facebook={facebook:{id:'facebook',connected:true,accountName:'Fixture Page',handle:'@fixture-page',autoPost:true}};
  if(req.url==='/api/auth/restore'){let body='';req.on('data',chunk=>body+=chunk);req.on('end',()=>{restoreBodies.push(JSON.parse(body).vault);serviceRestarted=false;res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({restored:true}));});return;}
  res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({sessions:serviceRestarted?{}:facebook,vault:serviceRestarted?undefined:'fixture-vault-123',configuredProviders:{},callbackUrl:'https://service.example/auth/callback'}));
 });
 let serviceRestarted=false;const restoreBodies=[];
 const serviceOrigin=await listen(service);
 await click('Publishing service settings');await setInput('Service URL','https://service.example/invalid-path');await click('Save connection');await until(()=>contains('Enter an HTTPS service origin'),'Invalid service URL was accepted');
 await setInput('Service URL',serviceOrigin);await setInput('Studio access key','fixture-studio-key');await click('Save connection');await until(()=>contains('Publishing service connected.'),'Configured publishing service did not connect');assert.equal(serviceCalls,1);
 assert.equal(await evaluate("sessionStorage.getItem('proease_service_key')"),'fixture-studio-key');
 await until(()=>evaluate("JSON.parse(localStorage.getItem('proease_session_vault')||'{}').vault==='fixture-vault-123'"),'The encrypted connection copy was not kept');
 serviceRestarted=true;await evaluate("window.dispatchEvent(new Event('proease-service-change'))");
 await until(()=>restoreBodies.length===1,'A restarted, empty server was not given its connections back');
 assert.deepEqual(restoreBodies,['fixture-vault-123']);await until(()=>contains('@fixture-page'),'Restored connection was not shown');
 await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape'});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await delay(150);
 assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true,'Static mobile interface overflows');
 assert.deepEqual(errors,[],'Uncaught browser errors');
 for(const line of timings)console.log(`::notice title=Export timing::${line}`);
 console.log(`GitHub Pages checks passed: 114 bundled Surahs, all seven verses, ${Number(media.format.duration).toFixed(2)}s complete ${path.extname(file)} video/audio, ${timings.join('; ')}, cancellation, cross-origin service/key setup and mobile layout.`);
}catch(error){
 console.log(`::error title=Pages test::${String(error?.stack||error).replace(/\r?\n/g,'%0A').slice(0,3000)}`);
 for(const line of timings)console.log(`::notice title=Export timing::${line}`);
 throw error;
}finally{
 socket?.close();server?.closeAllConnections();server?.close();service?.closeAllConnections();service?.close();if(chrome)try{process.kill(-chrome.pid,'SIGTERM');}catch{}
 await delay(250);fs.rmSync(temporary,{recursive:true,force:true});
}
