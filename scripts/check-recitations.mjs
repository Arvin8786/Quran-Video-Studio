// Checks that every reciter offered has a recording of every verse in the lesson library.
// Reads each reciter's file list once instead of requesting thousands of recordings.
import fs from 'node:fs';
import {QURAN_LESSONS} from '../src/quran-lessons.js';
const studio=fs.readFileSync(new URL('../src/Studio.jsx',import.meta.url),'utf8');
const folders=[...studio.matchAll(/^\s+folder: '([^']+)'/gm)].map(match=>match[1]);
if(!folders.length)throw new Error('No reciter folders found in src/Studio.jsx');
const pad=number=>String(number).padStart(3,'0');
const wanted=QURAN_LESSONS.flatMap(lesson=>Array.from({length:lesson.endAyah-lesson.startAyah+1},(_,i)=>`${pad(lesson.surahNumber)}${pad(lesson.startAyah+i)}.mp3`));
let failed=false;
for(const folder of folders){
 try{
  const response=await fetch(`https://everyayah.com/data/${folder}/`,{signal:AbortSignal.timeout(60000)});
  if(!response.ok)throw new Error(`HTTP ${response.status}`);
  const listed=new Set((await response.text()).match(/\b\d{6}\.mp3/g)||[]);
  const missing=wanted.filter(name=>!listed.has(name));
  if(missing.length)failed=true;
  console.log(`::${missing.length?'warning':'notice'} title=Recitations::${folder}: ${wanted.length-missing.length} of ${wanted.length} lesson verses have a recording${missing.length?`; missing ${missing.slice(0,10).join(', ')}`:''}`);
 }catch(error){failed=true;console.log(`::warning title=Recitations::${folder}: could not be checked (${error.message})`);}
}
if(failed)process.exitCode=1;
