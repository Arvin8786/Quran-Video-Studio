const {test}=require('node:test');
const assert=require('node:assert/strict');
const storage=()=>{const values=new Map();return{getItem:key=>values.has(key)?values.get(key):null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};};
const backgrounds=import('../src/backgrounds.js');
const renderer=import('../src/browser-renderer.js');

test('Every curated scene has a working backup from another library',async()=>{
 const {PRESET_VIDEOS,backgroundSources}=await backgrounds;
 assert.ok(PRESET_VIDEOS.length>=40);
 assert.equal(new Set(PRESET_VIDEOS.map(video=>video.id)).size,PRESET_VIDEOS.length,'Scene ids must be unique');
 for(const video of PRESET_VIDEOS){
  const sources=backgroundSources(video.videoUrl);
  assert.equal(sources[0],video.videoUrl);
  assert.ok(sources.length>=2,`${video.title} has no backup`);
  assert.ok(sources.every(url=>url.startsWith('https://')));
  assert.ok(sources.some(url=>!url.includes(video.provider==='Pexels'?'pexels':'mixkit')),`${video.title} backs up only to its own library`);
 }
 assert.deepEqual(backgroundSources('blob:upload'),['blob:upload']);
});

test('Search uses only libraries with a key, mixes results and survives one library failing',async()=>{
 const {searchBackgrounds,saveSearchKey,backgroundSources}=await backgrounds;
 global.localStorage=storage();
 global.fetch=async url=>{if(url.startsWith('https://images-api.nasa.gov/'))return Response.json({collection:{items:[]}});throw new Error('Unexpected '+url);};
 assert.deepEqual((await searchBackgrounds('sea')).missingKeys,['pexels','pixabay']);
 saveSearchKey('pexels','pk');saveSearchKey('pixabay','xk');
 const calls=[];
 global.fetch=async(url,init={})=>{calls.push({url,init});
  if(url.startsWith('https://api.pexels.com/'))return Response.json({videos:[{id:1,image:'https://images.pexels.com/1.jpg',user:{name:'A'},video_files:[{file_type:'video/mp4',width:1280,link:'https://videos.pexels.com/1-720.mp4'},{file_type:'video/mp4',width:1920,link:'https://videos.pexels.com/1-1080.mp4'}]}]});
  if(url.startsWith('https://pixabay.com/api/videos/'))return Response.json({hits:[{id:2,tags:'sea, waves',videos:{large:{url:'https://cdn.pixabay.com/2-large.mp4',thumbnail:'https://cdn.pixabay.com/2.jpg'},medium:{url:'https://cdn.pixabay.com/2-medium.mp4'}}}]});
  if(url.startsWith('https://commons.wikimedia.org/w/api.php'))return Response.json({query:{pages:{
   '7':{pageid:7,index:2,title:'File:Waves.webm',imageinfo:[{url:'https://upload.wikimedia.org/wikipedia/commons/a/ab/Waves.webm',thumburl:'https://upload.wikimedia.org/w.jpg',mime:'video/webm',extmetadata:{LicenseShortName:{value:'CC BY-SA 4.0'}}}]},
   '8':{pageid:8,index:1,title:'File:Sea.webm',imageinfo:[{url:'https://upload.wikimedia.org/wikipedia/commons/c/cd/Sea.webm',thumburl:'https://upload.wikimedia.org/s.jpg',mime:'video/webm',extmetadata:{LicenseShortName:{value:'Public domain'},ObjectName:{value:'Calm sea'}}}]},
   '9':{pageid:9,index:3,title:'File:Old.ogv',imageinfo:[{url:'https://upload.wikimedia.org/wikipedia/commons/e/ef/Old.ogv',mime:'video/ogg',extmetadata:{LicenseShortName:{value:'CC0'}}}]}}}});
  if(url.startsWith('https://images-api.nasa.gov/search?q=sea%20waves&media_type=video'))return Response.json({collection:{items:[{data:[{nasa_id:'ocean waves 1',title:'Ocean from orbit'}],links:[{href:'https://images-assets.nasa.gov/video/x/thumb.jpg',render:'image'}]}]}});
  throw new Error('Unexpected '+url);};
 const {results,errors,missingKeys}=await searchBackgrounds('sea waves',{webm:true});
 assert.deepEqual(missingKeys,[]);
 assert.deepEqual(results.map(item=>item.provider),['Pexels','Pixabay','NASA','Wikimedia Commons']);
 // Commons: only the public-domain WebM clip, with its smaller copies tried first.
 assert.equal(results[3].title,'Calm sea');
 assert.deepEqual(results[3].sources.slice(0,2),['https://upload.wikimedia.org/wikipedia/commons/transcoded/c/cd/Sea.webm/Sea.webm.720p.vp9.webm','https://upload.wikimedia.org/wikipedia/commons/transcoded/c/cd/Sea.webm/Sea.webm.480p.vp9.webm']);
 assert.equal(results[3].sources.at(-1),'https://upload.wikimedia.org/wikipedia/commons/c/cd/Sea.webm');
 // A browser that cannot play WebM does not search Commons at all.
 calls.length=0;await searchBackgrounds('sea waves',{webm:false});assert.ok(!calls.some(call=>call.url.includes('wikimedia')));
 // NASA needs no key: its clips come with smaller sizes as backups.
 assert.deepEqual(results[2].sources,['https://images-assets.nasa.gov/video/ocean%20waves%201/ocean%20waves%201~medium.mp4','https://images-assets.nasa.gov/video/ocean%20waves%201/ocean%20waves%201~small.mp4','https://images-assets.nasa.gov/video/ocean%20waves%201/ocean%20waves%201~orig.mp4']);
 assert.equal(results[0].sources[0],'https://videos.pexels.com/1-1080.mp4');
 assert.deepEqual(backgroundSources('https://videos.pexels.com/1-1080.mp4'),['https://videos.pexels.com/1-1080.mp4','https://videos.pexels.com/1-720.mp4']);
 assert.deepEqual(errors,[]);
 assert.equal(calls.find(call=>call.url.startsWith('https://api.pexels.com/')).init.headers.Authorization,'pk');
 assert.ok(calls.find(call=>call.url.startsWith('https://pixabay.com/')).url.includes('key=xk'));
});

test('Export sizes keep the frame shape and raise the bitrate',async()=>{
 const {exportDimensions,exportBitrate,videoEncoderCandidates}=await renderer;
 assert.deepEqual(exportDimensions('1080p','16:9'),{width:1920,height:1080});
 assert.deepEqual(exportDimensions('1440p','16:9'),{width:2560,height:1440});
 assert.deepEqual(exportDimensions('2160p','9:16'),{width:2160,height:3840});
 assert.ok(exportBitrate('2160p')>exportBitrate('1440p')&&exportBitrate('1440p')>exportBitrate('1080p'));
 const candidates=videoEncoderCandidates(3840,2160,32_000_000);
 assert.ok(candidates.some(([name,config])=>name==='avc'&&config.codec==='avc1.640033'));
 assert.ok(candidates.every(([,config])=>config.width===3840&&config.height===2160));
});

test('A phone that only manages some sizes still gets fast export, at the closest smaller size',async()=>{
 const {usableExportSize,exportPathReason,estimateExportBytes}=await renderer;
 const support={fast:true,sizes:{'720p':true,'1080p':true,'1440p':false,'2160p':false}};
 assert.equal(usableExportSize('2160p',support),'1080p');
 assert.equal(usableExportSize('720p',support),'720p');
 assert.equal(usableExportSize('1080p',{fast:true,sizes:{'720p':true,'1080p':false}}),'720p');
 assert.equal(usableExportSize('720p',{fast:false,sizes:{}}),'1080p');
 // The reason shown for real-time recording names what the browser lacks.
 assert.match(exportPathReason({videoEncoder:false}),/iOS 16\.4/);
 assert.match(exportPathReason({videoEncoder:true,videoFrame:true,offlineAudio:true,audioEncoder:false,wasm:false}),/sound track/);
 assert.match(exportPathReason({videoEncoder:true,videoFrame:true,offlineAudio:true,audioEncoder:true,anySize:false}),/video size/);
 assert.equal(exportPathReason({videoEncoder:true,videoFrame:true,offlineAudio:true,audioEncoder:true,anySize:true}),'');
 // One minute at 720p is about 30 MB.
 const megabytes=estimateExportBytes('720p',60)/1048576;assert.ok(megabytes>28&&megabytes<32,`${megabytes}`);
});

test('Nature sounds repeat exactly, and the sound loop is a whole number of audio frames',async()=>{
 const {birdCalls,streamLevel,chance}=await import('../src/nature-sounds.js');
 assert.deepEqual(birdCalls(100,130),birdCalls(100,130),'The same moments must give the same bird calls');
 const pieces=[...birdCalls(100,110),...birdCalls(110,120)],whole=birdCalls(100,120);
 assert.deepEqual(pieces,whole,'Calls made in pieces must match calls made in one go');
 assert.ok(whole.length>5&&whole.every(call=>call.from>1500&&call.from<7000&&call.duration<0.2));
 assert.ok(chance(5)>=0&&chance(5)<1&&chance(5)===chance(5));
 assert.ok([0,1,5.5,100].every(time=>streamLevel(time)>0.1&&streamLevel(time)<0.6));
 const {AUDIO_LOOP_SECONDS}=await import('../src/fast-renderer.js');
 assert.equal(AUDIO_LOOP_SECONDS,48);assert.equal(AUDIO_LOOP_SECONDS*48000%1024,0);assert.equal(AUDIO_LOOP_SECONDS*48000%960,0);
 const {NATURE_SOUND_OPTIONS,NATURE_LENGTH_OPTIONS,longestExport,estimateExportBytes,isLongScene}=await renderer;
 assert.ok(['stream','birds'].every(sound=>NATURE_SOUND_OPTIONS.some(([value])=>value===sound)));
 assert.equal(Math.max(...NATURE_LENGTH_OPTIONS.map(([value])=>value)),3600);
 // An hour at 720p is about 1.1 GB; a phone holding the file in memory manages about 20 minutes.
 const hour=estimateExportBytes('720p',3600,isLongScene('nature',3600))/2**30;assert.ok(hour>1&&hour<1.3,`${hour}`);
 const minutes=longestExport({bytes:350*2**20},'720p','nature')/60;assert.ok(minutes>15&&minutes<25,`${minutes}`);
});

test('captions name the size that was exported, not always 1080p',async()=>{
 const {qualityLabel}=await renderer;
 assert.equal(qualityLabel('720p'),'720p HD');
 assert.equal(qualityLabel('1080p'),'1080p Full HD');
 assert.equal(qualityLabel('2160p'),'4K Ultra HD');
 const studio=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/Studio.jsx'),'utf8');
 assert.equal((studio.match(/1080p Full HD/g)||[]).length,1,'only the default may say 1080p Full HD');
 assert.match(studio,/quality: qualityLabel\(/);
});

test('length estimate before the recitation loads is close to the real length',async()=>{
 const {recitationSeconds}=await renderer;
 const fs=require('node:fs'),path=require('node:path');
 const baqarah=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../public/quran/2.json'),'utf8'));
 const kursi=[{...baqarah[254],audioUrl:'a'}];
 const guess=recitationSeconds(kursi);
 assert.ok(guess>45&&guess<75,`Ayat al-Kursi guessed at ${guess} s, real is about 60 s`);
 assert.equal(recitationSeconds(kursi,{a:61.2}),61.2,'loaded audio gives the real length');
 assert.equal(recitationSeconds(kursi,{a:60},2),30,'playback speed shortens it');
});

test('Only free libraries: no Coverr, Pexels says it has paused new keys, and the search screen credits each library',async()=>{
 const {SEARCH_PROVIDERS,FREE_SEARCH_PROVIDERS}=await backgrounds;
 assert.deepEqual(SEARCH_PROVIDERS.map(item=>item.id),['pexels','pixabay']);
 assert.deepEqual(FREE_SEARCH_PROVIDERS.map(item=>item.id),['nasa','commons']);
 assert.match(SEARCH_PROVIDERS.find(item=>item.id==='pexels').note,/paused new keys/);
 const view=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/StudioView.jsx'),'utf8');
 assert.doesNotMatch(view,/coverr/i);assert.match(view,/commons\.wikimedia\.org/);assert.match(view,/images\.nasa\.gov/);
 assert.match(view,/\{provider\.note\}/);
});

test('The Quran Studio logo is the app icon and the logo inside the app',()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),manifest=JSON.parse(fs.readFileSync(path.join(root,'public/manifest.webmanifest'),'utf8'));
 assert.match(html,/rel="apple-touch-icon"[^>]*brand\/apple-touch-icon\.png/);assert.match(html,/rel="manifest"/);
 for(const icon of manifest.icons)assert.ok(fs.existsSync(path.join(root,'public',icon.src)),icon.src);
 const view=fs.readFileSync(path.join(root,'src/StudioView.jsx'),'utf8');
 for(const cls of ['brand-logo','topbar-logo','footer-logo','help-logo'])assert.match(view,new RegExp(cls));
});

test('Quran Studio links to the ProEase Labs homepage and its WhatsApp',async()=>{
 const {PROEASE_LABS_HOME,PROEASE_LABS_WHATSAPP}=await import('../src/proease-links.js');
 assert.equal(PROEASE_LABS_HOME,'https://proease-labs.onrender.com/');
 assert.match(PROEASE_LABS_WHATSAPP,/^https:\/\/wa\.me\/601154443154\?text=/);
 const view=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../src/StudioView.jsx'),'utf8');
 assert.match(view,/Visit ProEase Labs/);assert.match(view,/Click here to view the ProEase Labs homepage/);assert.match(view,/WhatsApp ProEase Labs/);
});
