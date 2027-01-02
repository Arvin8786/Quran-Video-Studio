import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {QURAN_LESSONS,indexWords} from '../src/quran-lessons.js';
// Builds public/quran/ from texts that may be used in a commercial setting:
//   Arabic text and Surah names: Quran JSON 3.1.2 (CC BY 4.0), Arabic from The Noble Quran Encyclopedia (QuranEnc.com).
//   English meaning: Saheeh International from QuranEnc.com, saved in data/translations/en.json. QuranEnc allows
//   republishing with credit and the version number. Its footnote numbers such as [2] are hidden on screen, because a
//   video cannot show the footnotes (the owner's choice, 1 Jan 2027); the saved text stays as published.
// The English letters that used to sit under the Arabic came from Tanzil, which is for non-commercial use only, so
// they are no longer included.
const require=createRequire(import.meta.url),root=path.dirname(require.resolve('quran-json/package.json')),out=new URL('../public/quran/',import.meta.url);
const arabic=JSON.parse(fs.readFileSync(path.join(root,'dist/quran_en.json'),'utf8'));
const english=JSON.parse(fs.readFileSync(new URL('../data/translations/en.json',import.meta.url),'utf8'));
const hideFootnoteNumbers=text=>String(text).replace(/([.!?,;:])\[\d+\]\1/g,'$1').replace(/\s?\[\d+\]/g,'');
fs.mkdirSync(out,{recursive:true});
fs.rmSync(new URL('ms/',out),{recursive:true,force:true});
const chapters=[],translations=[];let count=0;
for(let index=0;index<arabic.length;index++){
 const chapter=arabic[index],meaning=english.surahs[index];
 if(!meaning||meaning.length!==chapter.verses.length)throw new Error(`English meaning does not match Surah ${chapter.id}`);
 chapters.push({number:chapter.id,name:chapter.name,englishName:chapter.transliteration,translation:chapter.translation,numberOfAyahs:chapter.total_verses});
 const verses=chapter.verses.map((verse,i)=>({numberInSurah:verse.id,arabic:verse.text,translation:hideFootnoteNumbers(meaning[i])}));
 count+=verses.length;translations.push(verses.map(verse=>verse.translation));
 fs.writeFileSync(new URL(`${chapter.id}.json`,out),JSON.stringify(verses));
}
if(chapters.length!==114||count!==6236)throw new Error('Quran dataset is incomplete');
fs.writeFileSync(new URL('chapters.json',out),JSON.stringify(chapters));
// Words of each lesson's translation, loaded only when somebody searches the lessons.
fs.writeFileSync(new URL('lesson-words.json',out),JSON.stringify(Object.fromEntries(QURAN_LESSONS.map(lesson=>[lesson.key,indexWords(translations[lesson.surahNumber-1].slice(lesson.startAyah-1,lesson.endAyah).join(' '))]))));
fs.copyFileSync(path.join(root,'LICENSE.txt'),new URL('LICENSE.txt',out));
fs.writeFileSync(new URL('ATTRIBUTION.md',out),`Arabic text and Surah names: Quran JSON 3.1.2, Risan Bagja Pradana (CC BY 4.0, LICENSE.txt) — https://github.com/risan/quran-json — Arabic from The Noble Quran Encyclopedia — https://quranenc.com/
English meaning: Saheeh International, from QuranEnc.com (version ${english.version}). ${english.terms} Footnote numbers are hidden on screen because the footnotes cannot be shown; the words are unchanged.
`);
// Tamil meaning, saved in data/translations/ by the "Fetch translations" workflow (QuranEnc, reuse allowed with credit).
const languages=['en'],credits=[],versions={en:english.version};
for(const language of ['ta']){
 const file=new URL(`../data/translations/${language}.json`,import.meta.url);
 if(!fs.existsSync(file))continue;
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 if(data.surahs?.length!==114||data.surahs.some((verses,i)=>verses.length!==chapters[i].numberOfAyahs))throw new Error(`${language} meaning does not match the Quran text`);
 fs.mkdirSync(new URL(`${language}/`,out),{recursive:true});
 data.surahs.forEach((verses,i)=>fs.writeFileSync(new URL(`${language}/${i+1}.json`,out),JSON.stringify(data.source==='QuranEnc.com'?verses.map(hideFootnoteNumbers):verses)));
 languages.push(language);if(data.version)versions[language]=data.version;credits.push(`${data.name}: ${data.translator}, from ${data.source}${data.version?` (version ${data.version})`:''}. ${data.terms}`);
}
fs.writeFileSync(new URL('meanings.json',out),JSON.stringify({languages,versions}));
if(credits.length)fs.appendFileSync(new URL('ATTRIBUTION.md',out),credits.join('\n')+'\n');
console.log(`Prepared ${chapters.length} Surahs and ${count} verses with upstream attribution.`);
