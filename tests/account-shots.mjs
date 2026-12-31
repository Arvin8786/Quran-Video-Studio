import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';

// Sign-up, account and members screens at phone size: node tests/account-shots.mjs <dist folder>
// Uses a build made with VITE_ACCOUNT_PREVIEW=true, whose accounts are a stand-in kept in the page: no Firebase,
// no real people. The person signing up here uses owner@example.com, which the stand-in treats as the owner.
const root=path.resolve(import.meta.dirname,'..');
const dist=path.resolve(process.argv[2]||path.join(root,'dist'));
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'quran-account-'));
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
 const shot=async name=>{const image=await send('Page.captureScreenshot',{format:'jpeg',quality:60});fs.writeFileSync(`/tmp/signup-${name}.jpg`,Buffer.from(image.data,'base64'));};
 const click=async selector=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)throw new Error('missing ${selector}');el.click();return true;})()`);
 const clickText=async (selector,text)=>evaluate(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(selector)})].find(item=>item.textContent.includes(${JSON.stringify(text)}));if(!el)throw new Error('missing ${text}');el.click();return true;})()`);
 const setValue=async (selector,value)=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});const proto=el.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,${JSON.stringify(String(value))});el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);

 await send('Runtime.enable');await send('Page.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
 await send('Page.navigate',{url:`${origin}${prefix}`});
 await until(()=>evaluate(`!!document.querySelector('.account-card')`),'The sign-up screen did not show');await delay(800);
 assert.equal(await evaluate(`!!document.querySelector('.main-nav')`),false,'The studio must wait for sign-up');
 assert.equal(await evaluate(`document.querySelector('.news-box input').checked`),false,'The news box must start unticked');
 await shot('1-welcome');
 await setValue('input[autocomplete="name"]','Dr Facts');await setValue('input[type="email"]','owner@example.com');await setValue('input[type="password"]','sample-pass');
 await evaluate(`document.querySelector('.privacy-note').open=true`);await delay(300);
 await evaluate(`document.querySelector('.news-box').scrollIntoView({block:'start'})`);await delay(300);await shot('2-register');
 await clickText('.account-form button[type="submit"]','Create account');
 await until(()=>evaluate(`!!document.querySelector('.main-nav')`),'The studio did not open after sign-up');await delay(800);
 await click('.mobile-menu');await delay(500);
 const nav=await evaluate(`document.querySelector('.main-nav').innerText`);assert.match(nav,/Members/,'The owner sees Members');
 await click('.rail-account');await until(()=>evaluate(`!!document.querySelector('.account-dialog')`),'Account did not open');await delay(400);
 assert.equal(await evaluate(`document.querySelector('.account-dialog .news-box input').checked`),false,'Sign-up kept the news box unticked');
 await shot('3-account');
 await evaluate(`document.querySelector('.account-dialog [aria-label="Close"]').click()`);await delay(300);
 await click('.mobile-menu');await delay(400);await clickText('.main-nav button','Members');
 await until(()=>evaluate(`document.querySelectorAll('.member-row').length>=4`),'Members did not list');await delay(400);
 await shot('4-members');
 const counts=await evaluate(`[...document.querySelectorAll('.members-summary strong')].map(n=>n.textContent)`);
 console.log(`::notice title=Members page::${counts[0]} members, ${counts[1]} asked for news (sample people only).`);
 assert.deepEqual(errors,[],'The page threw no errors');
 console.log('Sign-up screens checked.');
}catch(error){console.log(`::error title=Sign-up screens::${error.message}`);process.exitCode=1;}
finally{try{socket?.close();}catch{}chrome?.kill('SIGKILL');server?.close();}
