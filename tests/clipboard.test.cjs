const {test}=require('node:test');
const assert=require('node:assert/strict');
const clipboard=import('../src/clipboard.js');
const fakeDocument=(result)=>{const log={appended:0,removed:0,copied:[],selected:0};
 const el={style:{},setAttribute(){},focus(){},select(){log.selected++;},setSelectionRange(){},remove(){log.removed++;},set value(v){this._v=v;},get value(){return this._v;}};
 global.document={createElement:()=>el,body:{appendChild(){log.appended++;}},activeElement:null,createRange:()=>({selectNodeContents(){}}),execCommand:name=>{log.copied.push([name,el.value]);if(result instanceof Error)throw result;return result;}};
 global.getSelection=()=>({removeAllRanges(){},addRange(){}});
 return log;};
test('Copying uses the browser clipboard when it is available',async()=>{
 const {copyText}=await clipboard;let written='';
 Object.defineProperty(global,'navigator',{value:{clipboard:{writeText:async text=>{written=text;}}},configurable:true});global.isSecureContext=true;
 assert.equal(await copyText('Title ✨'),true);assert.equal(written,'Title ✨');
});
test('A phone that refuses the clipboard API still copies through selection, and cleans up',async()=>{
 const {copyText}=await clipboard;
 Object.defineProperty(global,'navigator',{value:{clipboard:{writeText:async()=>{throw new Error('denied');}}},configurable:true});
 const log=fakeDocument(true);
 assert.equal(await copyText('Caption text'),true);
 assert.deepEqual(log.copied,[['copy','Caption text']]);assert.equal(log.removed,1);
});
test('A failed copy says so instead of pretending, and empty text is never copied',async()=>{
 const {copyText}=await clipboard;
 Object.defineProperty(global,'navigator',{value:{},configurable:true});
 fakeDocument(false);assert.equal(await copyText('x'),false);
 fakeDocument(new Error('blocked'));assert.equal(await copyText('x'),false);
 assert.equal(await copyText(''),false);
});
test('720p exports are 720 x 1280 portrait or 1280 x 720 landscape and use a smaller bitrate',async()=>{
 const {EXPORT_SIZES,exportDimensions,exportBitrate}=await import('../src/browser-renderer.js');
 assert.equal(EXPORT_SIZES[0][0],'720p');
 assert.deepEqual(exportDimensions('720p','9:16'),{width:720,height:1280});
 assert.deepEqual(exportDimensions('720p','16:9'),{width:1280,height:720});
 assert.ok(exportBitrate('720p')<exportBitrate('1080p'));
});
