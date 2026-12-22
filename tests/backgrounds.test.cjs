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
 assert.deepEqual((await searchBackgrounds('sea')).missingKeys,['pexels','pixabay','coverr']);
 saveSearchKey('pexels','pk');saveSearchKey('pixabay','xk');saveSearchKey('coverr','ck');
 const calls=[];
 global.fetch=async(url,init={})=>{calls.push({url,init});
  if(url.startsWith('https://api.pexels.com/'))return Response.json({videos:[{id:1,image:'https://images.pexels.com/1.jpg',user:{name:'A'},video_files:[{file_type:'video/mp4',width:1280,link:'https://videos.pexels.com/1-720.mp4'},{file_type:'video/mp4',width:1920,link:'https://videos.pexels.com/1-1080.mp4'}]}]});
  if(url.startsWith('https://pixabay.com/api/videos/'))return Response.json({hits:[{id:2,tags:'sea, waves',videos:{large:{url:'https://cdn.pixabay.com/2-large.mp4',thumbnail:'https://cdn.pixabay.com/2.jpg'},medium:{url:'https://cdn.pixabay.com/2-medium.mp4'}}}]});
  if(url.startsWith('https://api.coverr.co/'))return new Response('{}',{status:429});
  throw new Error('Unexpected '+url);};
 const {results,errors,missingKeys}=await searchBackgrounds('sea waves');
 assert.deepEqual(missingKeys,[]);
 assert.deepEqual(results.map(item=>item.provider),['Pexels','Pixabay']);
 assert.equal(results[0].sources[0],'https://videos.pexels.com/1-1080.mp4');
 assert.deepEqual(backgroundSources('https://videos.pexels.com/1-1080.mp4'),['https://videos.pexels.com/1-1080.mp4','https://videos.pexels.com/1-720.mp4']);
 assert.match(errors[0],/Coverr search limit/);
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
