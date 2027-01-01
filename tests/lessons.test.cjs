const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
const library=import('../src/quran-lessons.js');
const base=path.resolve(__dirname,'../public/quran');const read=name=>JSON.parse(fs.readFileSync(path.join(base,name),'utf8'));
const surahs=Array.from({length:114},(_,i)=>read(`${i+1}.json`));
const passage=lesson=>surahs[lesson.surahNumber-1].slice(lesson.startAyah-1,lesson.endAyah);
const label=lesson=>`${lesson.surahNumber}:${lesson.startAyah}-${lesson.endAyah} ${lesson.title}`;
// Verses in each surah, taken from Tanzil rather than from the dataset the app bundles.
const TANZIL_COUNTS=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
// The Arabic of all 6,236 verses was compared letter by letter with Tanzil's Uthmani text on
// 22 December 2026. If this changes, compare the new text again before updating it.
const ARABIC_SHA256='39ff52afa15b2e3f1027dda4dfbcfeec5b4001a19430ccc3e141a2d0f1b490c0';

test('The bundled Arabic is the text that was compared with Tanzil',()=>{
 assert.deepEqual(surahs.map(verses=>verses.length),TANZIL_COUNTS);
 assert.equal(crypto.createHash('sha256').update(surahs.flat().map(verse=>verse.arabic).join('\n')).digest('hex'),ARABIC_SHA256);
});
test('Every lesson points at verses that exist',async()=>{
 const {QURAN_LESSONS,SURAH_NAMES,LESSON_VERSE_COUNT}=await library;
 assert.ok(QURAN_LESSONS.length>=900,`Only ${QURAN_LESSONS.length} lessons`);
 assert.deepEqual(SURAH_NAMES,read('chapters.json').map(chapter=>chapter.englishName));
 let verses=0;
 for(const lesson of QURAN_LESSONS){
  assert.ok(Number.isInteger(lesson.startAyah)&&lesson.startAyah>=1&&lesson.endAyah>=lesson.startAyah&&lesson.endAyah<=TANZIL_COUNTS[lesson.surahNumber-1],`No such passage: ${label(lesson)}`);
  assert.deepEqual(passage(lesson).map(verse=>verse.numberInSurah),Array.from({length:lesson.endAyah-lesson.startAyah+1},(_,i)=>lesson.startAyah+i),label(lesson));
  assert.equal(lesson.surahName,SURAH_NAMES[lesson.surahNumber-1]);verses+=passage(lesson).length;
 }
 assert.equal(verses,LESSON_VERSE_COUNT);
});
test('No verse, title or key is used twice',async()=>{
 const {QURAN_LESSONS,LESSON_THEMES}=await library;const used=new Map();
 for(const lesson of QURAN_LESSONS)for(const verse of passage(lesson)){const id=`${lesson.surahNumber}:${verse.numberInSurah}`;assert.ok(!used.has(id),`${id} is in both "${used.get(id)}" and "${lesson.title}"`);used.set(id,lesson.title);}
 for(const field of ['key','title'])assert.equal(new Set(QURAN_LESSONS.map(lesson=>lesson[field].toLowerCase())).size,QURAN_LESSONS.length,`A ${field} is repeated`);
 assert.equal(new Set(LESSON_THEMES.map(theme=>theme.id)).size,LESSON_THEMES.length);
 for(const theme of LESSON_THEMES)assert.equal(QURAN_LESSONS.filter(lesson=>lesson.category===theme.id).length,theme.count);
});
const ENDS_ON_PURPOSE=new Set(['3:14-15','37:99-107','56:1-10','18:37-39','21:103-103','16:30-31']);
test('Passages start and stop at a sentence, fit a video, and avoid known misprints',async()=>{
 const {QURAN_LESSONS,lessonQuote}=await library;
 // Typing slips in the bundled translation. They would be burned into a video, so no lesson uses those verses.
 const misprints=/\b(angles|stone alters|prostate|lightening|will sent|Khidh r|has to come to you|laying)\b/;
 for(const lesson of QURAN_LESSONS){
  const verses=passage(lesson),next=surahs[lesson.surahNumber-1][lesson.endAyah];
  assert.doesNotMatch(verses[0].translation,/^[a-z]/,`Starts mid-sentence: ${label(lesson)}`);
  // QuranEnc's English marks an Arabic sentence that carries on with a comma or dash. These passages still end on
  // the verse their title is about, so they stop there on purpose.
  if(!ENDS_ON_PURPOSE.has(`${lesson.surahNumber}:${lesson.startAyah}-${lesson.endAyah}`))assert.doesNotMatch(verses.at(-1).translation,/[,;:\-–—]\s*$/,`Stops mid-sentence: ${label(lesson)}`);
  if(next)assert.doesNotMatch(next.translation,/^[a-z]/,`The next verse finishes the sentence: ${label(lesson)}`);
  const quote=lessonQuote(verses);assert.ok(quote.length<=1300,`Too long for a caption: ${label(lesson)}`);
  assert.ok(verses.map(verse=>verse.arabic.replace(/[^\u0621-\u064a\u0671]/g,'')).join('').length<=400,`Too long for a short: ${label(lesson)}`);
  assert.doesNotMatch(quote,misprints,label(lesson));
  assert.ok(lesson.title.length<=34,`Title too long: ${label(lesson)}`);assert.ok([...lesson.badge].length<=52,`Badge too long: ${lesson.badge}`);
 }
});
test('Captions quote the translation word for word',async()=>{
 const {QURAN_LESSONS,DEFAULT_LESSON,lessonQuote,lessonReference,lessonVerses,lessonTitle}=await library;
 assert.equal(DEFAULT_LESSON.title,'THE REALITY OF DEATH');assert.equal(lessonTitle(DEFAULT_LESSON),'The Reality Of Death');
 for(const lesson of QURAN_LESSONS)for(const verse of passage(lesson))assert.ok(lessonQuote(passage(lesson)).includes(verse.translation),label(lesson));
 const kursi=QURAN_LESSONS.find(lesson=>lesson.key==='q2_255_255');
 assert.equal(lessonVerses(kursi),'255');assert.equal(lessonReference(kursi),'Quran 2:255');assert.doesNotMatch(lessonQuote(passage(kursi)),/\(255\)/);
});
test('Lessons can be found by title, surah, theme, reference and the words of a verse',async()=>{
 const {QURAN_LESSONS,searchLessons}=await library;const words=read('lesson-words.json');
 assert.deepEqual(Object.keys(words),QURAN_LESSONS.map(lesson=>lesson.key));
 const titles=(...args)=>searchLessons(...args).map(lesson=>lesson.title);
 assert.equal(searchLessons('').length,QURAN_LESSONS.length);
 assert.ok(titles('kursi').includes('Ayat al-Kursi'));assert.ok(titles('baqarah').includes('Ayat al-Kursi'));
 assert.deepEqual(titles('2:255'),['Ayat al-Kursi']);assert.deepEqual(titles('59:23'),['His Beautiful Names']);
 assert.ok(searchLessons('12:').every(lesson=>lesson.surahNumber===12)&&searchLessons('12:').length>5);
 assert.ok(searchLessons('ar rad').length&&searchLessons("Ar-Ra'd").length===searchLessons('ar rad').length);
 assert.deepEqual(titles('hoopoe'),['The Hoopoe Is Missing']);
 assert.equal(titles('mustard seed')[0],'A Mustard Seed of Good');assert.ok(titles('mustard seed','all',words).includes('The Scales of Justice'));
 assert.ok(titles('patience','sabr',words).length&&searchLessons('patience','sabr',words).every(lesson=>lesson.category==='sabr'));
 assert.deepEqual(searchLessons('no-matching-lesson','all',words),[]);assert.deepEqual(searchLessons('???'),[]);
});
test('Filtering the whole library stays quick',async()=>{
 const {searchLessons}=await library;const words=read('lesson-words.json');searchLessons('warm up','all',words);
 const started=performance.now();for(const query of ['m','me','mer','merc','mercy','mercy of','mercy of allah','2:','2:2','2:28'])searchLessons(query,'all',words);
 assert.ok((performance.now()-started)/10<50,'A search takes too long for a phone');
});
