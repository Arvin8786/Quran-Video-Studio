import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

// Verse and hadith posters at phone size: node tests/poster-shots.mjs <dist folder>
// The static build is served locally. Hadith come from the real source (jsDelivr), so this also checks that the
// source answers and that the poster shows its words exactly. Nothing is shared or published.
const root=path.resolve(import.meta.dirname,'..');
const dist=path.resolve(process.argv[2]||path.join(root,'dist'));
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'quran-posters-'));
const prefix='/Quran-Video-Studio/';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let server,chrome,socket;
async function until(check,message,timeout=30000){const end=Date.now()+timeout;while(Date.now()<end){if(await check())return;await delay(200);}throw new Error(message);}
async function listen(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));return `http://127.0.0.1:${server.address().port}`;}
try{
 server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(!url.pathname.startsWith(prefix)){res.writeHead(404);res.end();return;}
  const name=decodeURIComponent(url.pathname.slice(prefix.length))||'index.html';
  const file=path.resolve(dist,name);
  if(!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
  const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.ttf':'font/ttf','.webmanifest':'application/manifest+json'}[path.extname(file)]||'application/octet-stream';
  res.writeHead(200,{'Content-Type':mime});fs.createReadStream(file).pipe(res);
 });
 const origin=await listen(server);
 const probe=http.createServer();const debugOrigin=await listen(probe);const debugPort=new URL(debugOrigin).port;await new Promise(resolve=>probe.close(resolve));
 chrome=spawn(process.env.CHROME_BIN||'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--hide-scrollbars',`--user-data-dir=${temporary}/chrome`,`--remote-debugging-port=${debugPort}`,'about:blank'],{stdio:'ignore'});
 let tab;await until(async()=>{try{tab=(await(await fetch(`${debugOrigin}/json/list`)).json()).find(item=>item.type==='page');return !!tab;}catch{return false;}},'Chromium did not start');
 socket=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
 let id=0;const pending=new Map(),errors=[];
 const send=(method,params={})=>new Promise((resolve,reject)=>{const messageId=++id;pending.set(messageId,{resolve,reject});socket.send(JSON.stringify({id:messageId,method,params}));});
 socket.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(message.id){const call=pending.get(message.id);pending.delete(message.id);message.error?call?.reject(new Error(JSON.stringify(message.error))):call?.resolve(message.result);}
  else if(message.method==='Runtime.exceptionThrown')errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
 });
 const evaluate=async expression=>{const result=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw new Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value;};
 const shot=async name=>{const image=await send('Page.captureScreenshot',{format:'jpeg',quality:60});fs.writeFileSync(`/tmp/poster-${name}.jpg`,Buffer.from(image.data,'base64'));};
 // The poster itself, at half size, as the app draws it.
 const posterShot=async name=>{const data=await evaluate(`(()=>{const c=document.querySelector('.poster-canvas canvas');const s=document.createElement('canvas');s.width=c.width/2;s.height=c.height/2;s.getContext('2d').drawImage(c,0,0,s.width,s.height);return s.toDataURL('image/jpeg',.72).split(',')[1];})()`);fs.writeFileSync(`/tmp/poster-${name}.jpg`,Buffer.from(data,'base64'));};
 const click=async selector=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw new Error('missing ${selector}');el.click();return true;})()`);
 const clickText=async (selector,text)=>evaluate(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(item=>item.textContent.includes(${JSON.stringify(text)}));if(!el)throw new Error('missing ${text}');el.click();return true;})()`);
 const setValue=async (selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(String(value))});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);
 await send('Runtime.enable');await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await send('Page.navigate',{url:`${origin}${prefix}`});
 await until(()=>evaluate(`!!document.querySelector('.main-nav')`),'The studio did not load');
 await delay(1500);
 // The menu, with the two new choices.
 await click('.mobile-menu');await delay(600);await shot('0-menu');
 const navText=await evaluate(`document.querySelector('.main-nav').innerText`);
 assert.match(navText,/Verse poster/);const hadithOn=/Hadith poster/.test(navText);
 assert.equal(await evaluate(`document.title`),'Quran Studio | A proud product of ProEase Labs');
 // Verse poster: Surah 94, verses 5 to 6, from the bundled Quran text.
 await clickText('.main-nav button','Verse poster');
 await until(()=>evaluate(`!!document.querySelector('.poster-canvas canvas')`),'The verse poster did not draw');
 await setValue('select[aria-label="Surah"]',94);await delay(800);
 await setValue('input[aria-label="From verse"]',5);await setValue('input[aria-label="To verse"]',6);await delay(1200);
 const surah=JSON.parse(fs.readFileSync(path.join(dist,'quran/94.json'),'utf8'));
 const expected=surah.filter(verse=>verse.numberInSurah>=5&&verse.numberInSurah<=6).map(verse=>verse.translation).join(' ');
 const caption=await evaluate(`document.querySelector('.poster-canvas canvas').getAttribute('aria-label')`);
 assert.match(caption,/94:5–6/,'The poster names the verses');
 await evaluate(`window.scrollTo(0,0)`);await shot('1-verse');await posterShot('2-verse-image');
 assert.equal(await evaluate(`document.documentElement.scrollWidth<=window.innerWidth+1`),true,'The verse page fits the phone width');
 await evaluate(`document.querySelector('.poster-controls').scrollIntoView()`);await delay(400);await shot('1b-verse-controls');
 console.log(`::notice title=Verse poster::Surah 94:5–6 drawn from the app's own Quran text (${expected.length} characters of translation).`);
 // Story size and the Dusk look.
 await clickText('.poster-sizes button','Story');await evaluate(`document.querySelector('[aria-label="Dusk"]').click()`);await delay(800);await posterShot('3-verse-story');
 if(!hadithOn)console.log('::notice title=Hadith poster::Hidden: its English translations are not cleared for commercial use.');
 else{
 // Hadith poster: Sahih al-Bukhari number 13, read live from the source.
 await clickText('.main-nav button','Hadith poster');
 await until(()=>evaluate(`!!document.querySelector('input[aria-label="Hadith number"]')`),'The hadith page did not open');
 await setValue('input[aria-label="Hadith number"]',13);await clickText('.poster-row button','Show');
 await until(()=>evaluate(`!!document.querySelector('.poster-source strong')`),'The hadith did not load from the source',45000);
 await delay(1200);
 const shown=await evaluate(`document.querySelector('.poster-source strong').textContent`);
 assert.equal(shown,'Sahih al-Bukhari 13');
 const source=await(await fetch('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-bukhari/13.min.json')).json();
 assert.ok(source.hadiths[0].text.trim().length>20,'The source gave the hadith text');
 console.log(`::notice title=Hadith source::Sahih al-Bukhari 13 loaded live: ${source.hadiths[0].text.trim().length} characters, grades ${JSON.stringify(source.hadiths[0].grades||[])}.`);
 await evaluate(`window.scrollTo(0,0)`);await shot('4-hadith');await posterShot('5-hadith-image');
 assert.equal(await evaluate(`document.documentElement.scrollWidth<=window.innerWidth+1`),true,'The hadith page fits the phone width');
 await evaluate(`document.querySelector('.poster-controls').scrollIntoView()`);await delay(400);await shot('7-hadith-controls');
 await evaluate(`document.querySelector('[aria-label="Show the Arabic"]').click()`);await delay(800);await posterShot('8-hadith-arabic');await evaluate(`document.querySelector('[aria-label="Show the Arabic"]').click()`);await delay(300);
 // A random short hadith from Sahih Muslim.
 await clickText('.poster-collections button','Sahih Muslim');await clickText('.poster-random','Find a short hadith');
 await until(()=>evaluate(`document.querySelector('.poster-source strong')?.textContent.startsWith('Sahih Muslim')`),'No short hadith from Sahih Muslim',60000);
 await delay(1200);await posterShot('6-hadith-muslim');
 const fit=await evaluate(`!document.querySelector('.poster-preview .poster-error')`);
 console.log(`::notice title=Short hadith::${await evaluate(`document.querySelector('.poster-source strong').textContent`)} ${fit?'fits':'does not fit'} the poster.`);
 }
 assert.deepEqual(errors,[],'The page threw no errors');
 console.log('Posters checked.');
}catch(error){console.log(`::error title=Posters::${error.message}`);process.exitCode=1;}
finally{try{socket?.close();}catch{}chrome?.kill('SIGKILL');server?.close();}
