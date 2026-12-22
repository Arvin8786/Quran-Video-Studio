import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';

// Safari's engine (WebKit) on Linux, through Playwright: which export path it takes, and how long it needs.
// This is the closest a cloud machine gets to an iPhone. It is not an iPhone: WebKit on Linux has a
// different video encoder and no Apple video chip, so it shows the path, not phone speed.
const {webkit}=await import('playwright');
const dist=path.resolve(process.argv[2]||'dist'),prefix='/Quran-Video-Studio/';
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'quran-webkit-'));
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=330:duration=8','-c:a','libmp3lame','-b:a','128k',path.join(temporary,'audio.mp3')]);
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','testsrc2=size=1280x720:rate=30:duration=6','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',path.join(temporary,'scene.mp4')]);
const audio=fs.readFileSync(path.join(temporary,'audio.mp3')),scene=fs.readFileSync(path.join(temporary,'scene.mp4'));
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');const file=path.resolve(dist,decodeURIComponent(url.pathname.slice(prefix.length))||'index.html');
 if(!url.pathname.startsWith(prefix)||!file.startsWith(dist+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm'}[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await webkit.launch();
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
 const page=await context.newPage();
 await page.route('**/*',route=>{const url=new URL(route.request().url());
  if(url.hostname==='127.0.0.1')return route.continue();
  if(url.hostname==='everyayah.com')return route.fulfill({status:200,contentType:'audio/mpeg',headers:{'Access-Control-Allow-Origin':'*'},body:audio});
  if(url.pathname.endsWith('.mp4'))return route.fulfill({status:200,contentType:'video/mp4',headers:{'Access-Control-Allow-Origin':'*'},body:scene});
  return route.abort();});
 await page.goto(`http://127.0.0.1:${server.address().port}${prefix}`);
 const features=await page.evaluate(()=>({VideoEncoder:typeof VideoEncoder,VideoFrame:typeof VideoFrame,AudioEncoder:typeof AudioEncoder,OfflineAudioContext:typeof OfflineAudioContext,MediaRecorder:typeof MediaRecorder,share:typeof navigator.share,opfs:typeof navigator.storage?.getDirectory,writable:typeof FileSystemFileHandle!=='undefined'&&'createWritable' in FileSystemFileHandle.prototype,userAgent:navigator.userAgent}));
 console.log(`::notice title=WebKit features::${JSON.stringify(features)}`);
 // textContent: on a phone-sized page the status line sits on the hidden style step.
 await page.waitForFunction(()=>document.body.textContent.includes('Ready: THE REALITY OF DEATH'),null,{timeout:90000});
 await page.waitForTimeout(1500);
 // A picture of the verse as WebKit draws it with the bundled font. On a phone the preview is on step 2.
 await page.locator('.stepper button').nth(1).click().catch(()=>{});await page.waitForTimeout(1500);
 await page.locator('canvas[aria-label="Video preview"]').screenshot({path:'/tmp/webkit-new.jpg',type:'jpeg',quality:70}).catch(error=>console.log(`::warning title=WebKit picture::${error.message}`));
 const mode=await page.evaluate(()=>document.querySelector('.export-mode')?.textContent.replace(/\s+/g,' ')||'(mode line not shown)');
 console.log(`::notice title=WebKit export mode::${mode}`);
 await page.evaluate(()=>{window.__lastExport=null;document.querySelector('.export-action').click();});
 const started=Date.now();
 await page.waitForFunction(()=>window.__lastExport||/could not|cannot|not supported/i.test(document.querySelector('.preview-status')?.textContent||''),null,{timeout:300000});
 const result=await page.evaluate(()=>window.__lastExport||{failed:document.querySelector('.preview-status')?.textContent});
 console.log(`::notice title=WebKit export::${((Date.now()-started)/1000).toFixed(1)}s from tap, ${JSON.stringify(result)}`);
 // The live site as it is now, with the real internet and Google's font, for comparison.
 try{
  const live=await context.newPage();await live.goto('https://arvin8786.github.io/Quran-Video-Studio/',{waitUntil:'load',timeout:60000});
  await live.waitForFunction(()=>document.body.textContent.includes('Ready: THE REALITY OF DEATH'),null,{timeout:60000});await live.waitForTimeout(4000);
  await live.locator('canvas[aria-label="Video preview"]').screenshot({path:'/tmp/webkit-live.jpg',type:'jpeg',quality:70});
  console.log(`::notice title=WebKit live site::${JSON.stringify(await live.evaluate(()=>[...document.fonts].filter(face=>face.family.includes('Amiri')).map(face=>`${face.weight} ${face.status}`)))}`);
 }catch(error){console.log(`::warning title=WebKit live site::${String(error?.message||error).slice(0,500)}`);}
}catch(error){console.log(`::warning title=WebKit export::${String(error?.message||error).slice(0,1500)}`);}
finally{await browser.close();server.close();fs.rmSync(temporary,{recursive:true,force:true});}
