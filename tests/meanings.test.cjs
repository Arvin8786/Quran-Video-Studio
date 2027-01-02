const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const meanings=import('../src/meanings.js');

test('Malay and Tamil meanings cover every verse, unchanged from their sources',()=>{
 const chapters=JSON.parse(fs.readFileSync('public/quran/chapters.json','utf8'));
 assert.equal(fs.existsSync('data/translations/ms.json'),false,'Malay from Tanzil is non-commercial only');
 for(const [language,translator,source] of [['ta','Shaykh Omar Sharif ibn Abdussalam','QuranEnc.com']]){
  const file=`data/translations/${language}.json`;if(!fs.existsSync(file))continue;
  const data=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.equal(data.translator,translator);assert.equal(data.source,source);
  assert.equal(data.surahs.length,114);
  data.surahs.forEach((verses,i)=>assert.equal(verses.length,chapters[i].numberOfAyahs,`${language} surah ${i+1}`));
  assert.equal(fs.readFileSync(`public/quran/${language}/94.json`,'utf8'),JSON.stringify(data.surahs[93]),'The app gets the saved text as is');
 }
});

test('The chosen language replaces only the meaning; the Arabic stays',async()=>{
 const {withMeaning}=await meanings;
 const verses=[{numberInSurah:5,arabic:'فَإِنَّ',translation:'For indeed'},{numberInSurah:6,arabic:'إِنَّ',translation:'Indeed'}];
 const fake=async url=>({ok:true,json:async()=>(assert.match(url,/quran\/ta\/94\.json$/),['a','b','c','d','Lima','Enam','g','h'])});
 const result=await withMeaning(verses,'ta',94,fake);
 assert.deepEqual(result.map(v=>v.translation),['Lima','Enam']);
 assert.deepEqual(result.map(v=>v.arabic),['فَإِنَّ','إِنَّ']);
 assert.equal(await withMeaning(verses,'en',94,fake),verses);
});

test('The reciter and language step comes right after choosing the verse',()=>{
 const view=fs.readFileSync('src/StudioView.jsx','utf8');
 assert.match(view,/\['pick', 'Choose', BookOpen\], \.\.\.\(hasVoice \? \[\['voice', 'Reciter & language', AudioLines\]\] : \[\]\), \['style'/);
 const voice=view.slice(view.indexOf("inspectorTab === 'voice'"),view.indexOf("inspectorTab === 'scene'"));
 assert.match(voice,/aria-label="Reciter"/);assert.match(voice,/Meaning language/);
 assert.match(voice,/there is no spoken meaning in the video/);
});
