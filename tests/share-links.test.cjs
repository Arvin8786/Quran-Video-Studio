const {test}=require('node:test');
const assert=require('node:assert/strict');
const links=import('../src/share-links.js');
const ANDROID='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126 Mobile Safari/537.36';
const IPHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1';
const DESKTOP='Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126 Safari/537.36';
test('The share list has TikTok, Facebook, YouTube, Instagram, Threads and Muse',async()=>{
 const {SHARE_APPS}=await links;assert.deepEqual(SHARE_APPS.map(([id])=>id),['tiktok','facebook','youtube','instagram','threads','muse']);
});
test('A phone opens the app, an Android phone without it lands on the website, and a computer opens the website',async()=>{
 const {appLink,SHARE_APPS}=await links;
 for(const [id] of SHARE_APPS.filter(([id])=>id!=='muse')){
  const ios=appLink(id,IPHONE);assert.equal(ios.kind,'ios');assert.match(ios.url,/^[a-z0-9]+:\/\//);assert.match(ios.web,/^https:\/\//);
  const android=appLink(id,ANDROID);assert.equal(android.kind,'android');assert.match(android.url,/^intent:\/\/#Intent;/);assert.ok(android.url.includes(encodeURIComponent(android.web)),'Android needs a website fallback');assert.ok(android.url.endsWith(';end'));
  const desktop=appLink(id,DESKTOP);assert.equal(desktop.kind,'desktop');assert.equal(desktop.url,desktop.web);
 }
 assert.equal(appLink('threads',IPHONE).url,'barcelona://');
 assert.match(appLink('threads',ANDROID).url,/package=com\.instagram\.barcelona/);
 assert.equal((await links).deviceKind('Mozilla/5.0 (Macintosh; Intel Mac OS X)',5),'ios');
 assert.throws(()=>appLink('myspace',IPHONE),/Unknown app/);
});
test('Each app gets a caption in its own shape and Threads stays within 500 characters',async()=>{
 const {shareCaption}=await links;
 const meta={title:'The Reality Of Death',description:'Long description',hashtags:['#a','#b','#c','#d','#e','#f','#g','#h','#i']};
 assert.equal(shareCaption('youtube',meta),'The Reality Of Death\n\nLong description');
 assert.equal(shareCaption('tiktok',meta),'The Reality Of Death #a #b #c #d #e #f');
 assert.equal(shareCaption('facebook',meta),'The Reality Of Death\n\n#a #b #c #d #e');
 assert.equal(shareCaption('instagram',meta).split('#').length-1,8);
 assert.equal(shareCaption('threads',meta),'The Reality Of Death\n\n#a #b');
 assert.ok(shareCaption('threads',{title:'x'.repeat(900),hashtags:[]}).length<=500);
 assert.equal(shareCaption('tiktok',{}),'');
});
test('Muse has no custom address, so a phone uses its normal web address and nothing else is invented',async()=>{
 const {appLink,shareCaption}=await links;
 for(const agent of [IPHONE,ANDROID,DESKTOP]){const link=appLink('muse',agent);assert.equal(link.url,'https://muse.ai/');assert.equal(link.web,link.url);}
 assert.equal(appLink('muse',IPHONE).universal,true);
 assert.equal(shareCaption('muse',{title:'T',hashtags:['#a','#b','#c']}),'T\n\n#a #b #c');
});

test('the full caption has the title, description and any hashtags not already in it',async()=>{
 const {fullCaption}=await import('../src/share-links.js');
 assert.equal(fullCaption({title:'T',description:'D #a',hashtags:['#a','#b']}),'T\n\nD #a\n\n#b');
 assert.equal(fullCaption({title:'T'}),'T');
});
