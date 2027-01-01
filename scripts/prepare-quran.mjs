import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {QURAN_LESSONS,indexWords} from '../src/quran-lessons.js';
const require=createRequire(import.meta.url),root=path.dirname(require.resolve('quran-json/package.json')),out=new URL('../public/quran/',import.meta.url);
const english=JSON.parse(fs.readFileSync(path.join(root,'dist/quran_en.json'),'utf8')),roman=JSON.parse(fs.readFileSync(path.join(root,'dist/quran_transliteration.json'),'utf8'));
fs.mkdirSync(out,{recursive:true});
// English: QuranEnc's Saheeh International when saved in data/translations/en.json (reuse allowed with credit);
// otherwise the copy that comes with quran-json.
// QuranEnc's texts put footnote numbers such as [2] inside verses. A video cannot show the footnotes, so the owner
// chose (1 Jan 2027) to hide the numbers on screen; the saved text in data/translations/ stays exactly as published.
const ENGLISH_SOURCE='quranenc';
const hideFootnoteNumbers=text=>String(text).replace(/([.!?,;:])\[\d+\]\1/g,'$1').replace(/\s?\[\d+\]/g,'');
const quranEncEnglish=(()=>{const file=new URL('../data/translations/en.json',import.meta.url);return ENGLISH_SOURCE==='quranenc'&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;})();
const chapters=[],translations=[];let count=0;
for(let index=0;index<english.length;index++){
 const chapter=english[index],translit=roman[index];if(chapter.id!==translit.id||chapter.verses.length!==translit.verses.length)throw new Error('Quran datasets do not align');
 chapters.push({number:chapter.id,name:chapter.name,englishName:chapter.transliteration,translation:chapter.translation,numberOfAyahs:chapter.total_verses});
 const verses=chapter.verses.map((verse,i)=>{if(verse.id!==translit.verses[i].id)throw new Error('Verse IDs do not align');return{numberInSurah:verse.id,arabic:verse.text,translation:quranEncEnglish?hideFootnoteNumbers(quranEncEnglish.surahs[index][i]):verse.translation,transliteration:translit.verses[i].transliteration};});count+=verses.length;translations.push(verses.map(verse=>verse.translation));
 fs.writeFileSync(new URL(`${chapter.id}.json`,out),JSON.stringify(verses));
}
if(chapters.length!==114||count!==6236)throw new Error('Quran dataset is incomplete');
if(quranEncEnglish&&quranEncEnglish.surahs.some((verses,i)=>verses.length!==chapters[i].numberOfAyahs))throw new Error('English meaning does not match the Quran text');
fs.writeFileSync(new URL('chapters.json',out),JSON.stringify(chapters));
// Words of each lesson's translation, loaded only when somebody searches the lessons.
fs.writeFileSync(new URL('lesson-words.json',out),JSON.stringify(Object.fromEntries(QURAN_LESSONS.map(lesson=>[lesson.key,indexWords(translations[lesson.surahNumber-1].slice(lesson.startAyah-1,lesson.endAyah).join(' '))]))));
fs.copyFileSync(path.join(root,'LICENSE.txt'),new URL('LICENSE.txt',out));
fs.writeFileSync(new URL('ATTRIBUTION.md',out),'Quran JSON 3.1.2, Risan Bagja Pradana — https://github.com/risan/quran-json\nArabic text: The Noble Quran Encyclopedia — https://quranenc.com/\nEnglish translation: Umm Muhammad (Saheeh International) — https://tanzil.net/trans/en.sahih\nTransliteration: Tanzil — https://tanzil.net/trans/en.transliteration\n\nUpstream license is preserved in LICENSE.txt. Changes: English/transliteration datasets combined and split by Surah. Verse wording is unchanged.\n');
// Malay and Tamil meanings, saved in data/translations/ by the "Fetch translations" workflow.
const languages=['en'],credits=[],versions={};
for(const language of ['ms','ta']){
 const file=new URL(`../data/translations/${language}.json`,import.meta.url);
 if(!fs.existsSync(file))continue;
 const data=JSON.parse(fs.readFileSync(file,'utf8'));
 if(data.surahs?.length!==114||data.surahs.some((verses,i)=>verses.length!==chapters[i].numberOfAyahs))throw new Error(`${language} meaning does not match the Quran text`);
 fs.mkdirSync(new URL(`${language}/`,out),{recursive:true});
 data.surahs.forEach((verses,i)=>fs.writeFileSync(new URL(`${language}/${i+1}.json`,out),JSON.stringify(data.source==='QuranEnc.com'?verses.map(hideFootnoteNumbers):verses)));
 languages.push(language);if(data.version)versions[language]=data.version;credits.push(`${data.name}: ${data.translator}, from ${data.source}${data.version?` (version ${data.version})`:''}. ${data.terms}`);
}
if(quranEncEnglish)versions.en=quranEncEnglish.version;
fs.writeFileSync(new URL('meanings.json',out),JSON.stringify({languages,versions}));
if(credits.length)fs.appendFileSync(new URL('ATTRIBUTION.md',out),'\n'+credits.join('\n')+'\n');
if(quranEncEnglish)fs.appendFileSync(new URL('ATTRIBUTION.md',out),`English (used in place of the copy above): Saheeh International, from QuranEnc.com (version ${quranEncEnglish.version}). ${quranEncEnglish.terms} Footnote numbers are hidden on screen because the footnotes cannot be shown; the words are unchanged.\n`);
console.log(`Prepared ${chapters.length} Surahs and ${count} verses with upstream attribution.`);
