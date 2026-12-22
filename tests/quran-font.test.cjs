const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
// The studio draws Quran text with the Amiri font bundled in the app (SIL Open Font License), never a system font.
// A letter or mark that font lacks would be dropped or drawn by another font, so check every character of every verse.
const opentype=require('opentype.js');
const files=path.resolve(__dirname,'../node_modules/@fontsource/amiri/files');
const base=path.resolve(__dirname,'../public/quran');
const surahs=Array.from({length:114},(_,i)=>JSON.parse(fs.readFileSync(path.join(base,`${i+1}.json`),'utf8')));
// Characters that shape text but are not drawn as glyphs of their own.
const INVISIBLE=new Set([0x20,0x200c,0x200d,0x200e,0x200f,0xa0]);
function covered(weight){
 const set=new Set();
 for(const subset of ['arabic','latin','latin-ext']){
  const buffer=fs.readFileSync(path.join(files,`amiri-${subset}-${weight}-normal.woff`));
  const font=opentype.parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));
  for(const code of Object.keys(font.tables.cmap.glyphIndexMap))set.add(Number(code));
 }
 return set;
}
test('The bundled Quran font has a glyph for every letter and mark of all 6,236 verses (and so of the 2,711 in lessons)',async()=>{
 const {QURAN_LESSONS}=await import('../src/quran-lessons.js');
 for(const weight of [700,400]){
  const glyphs=covered(weight),missing=new Map();
  surahs.forEach((verses,index)=>verses.forEach(verse=>{
   // What the studio draws: the verse and its end-of-verse mark with the number.
   for(const character of verse.arabic+` \u06DD${verse.numberInSurah}`){const code=character.codePointAt(0);if(!INVISIBLE.has(code)&&!glyphs.has(code)){const key=`U+${code.toString(16).toUpperCase().padStart(4,'0')}`;if(!missing.has(key))missing.set(key,`${index+1}:${verse.numberInSurah}`);}}
  }));
  assert.deepEqual([...missing],[],`Amiri ${weight} lacks: ${[...missing].map(([code,where])=>`${code} (first in ${where})`).join(', ')}`);
 }
 const lessonVerses=QURAN_LESSONS.reduce((sum,lesson)=>sum+lesson.endAyah-lesson.startAyah+1,0);
 assert.equal(lessonVerses,2711);
});
test('The app loads its own copy of the Arabic font, not one from another website',()=>{
 const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
 assert.doesNotMatch(html,/family=Amiri/,'Amiri should not come from Google Fonts');
 const main=fs.readFileSync(path.resolve(__dirname,'../src/main.tsx'),'utf8');
 assert.match(main,/@fontsource\/amiri\/700\.css/);assert.match(main,/@fontsource\/amiri\/400\.css/);
 assert.match(fs.readFileSync(path.resolve(__dirname,'../node_modules/@fontsource/amiri/LICENSE'),'utf8'),/SIL Open Font License/);
});
