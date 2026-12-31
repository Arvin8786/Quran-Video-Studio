import fs from 'node:fs';
// Downloads the Malay and Tamil meanings once, exactly as their publishers give them, into data/translations/.
// Run by the "Fetch translations" workflow; the files are then kept in the repository so builds never depend on
// these sites. Nothing is reworded: each verse's text is stored as the source returned it.
//   Malay: Abdullah Muhammad Basmeih, from Tanzil (tanzil.net). Tanzil: "for non-commercial purposes only".
//   Tamil: Shaykh Omar Sharif ibn Abdussalam, from QuranEnc (quranenc.com), republished with credit and version.
const out=new URL('../data/translations/',import.meta.url);fs.mkdirSync(out,{recursive:true});
const COUNTS=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const check=(surahs,name)=>{if(surahs.length!==114)throw new Error(`${name}: ${surahs.length} surahs`);surahs.forEach((verses,i)=>{if(verses.length!==COUNTS[i])throw new Error(`${name}: surah ${i+1} has ${verses.length} verses, expected ${COUNTS[i]}`);verses.forEach((text,j)=>{if(typeof text!=='string'||!text.trim())throw new Error(`${name}: ${i+1}:${j+1} is empty`);});});};
const get=async(url,type='json')=>{for(let attempt=1;;attempt++){try{const response=await fetch(url,{headers:{'User-Agent':'quran-studio-build'}});if(!response.ok)throw new Error(`${response.status} for ${url}`);return type==='json'?await response.json():await response.text();}catch(error){if(attempt>=4)throw error;await new Promise(resolve=>setTimeout(resolve,2000*attempt));}}};

// Tamil, QuranEnc.
const list=await get('https://quranenc.com/api/v1/translations/list/');
const tamilInfo=(list.translations||list).find(item=>item.key==='tamil_omar');
if(!tamilInfo)throw new Error('QuranEnc no longer lists tamil_omar');
const tamil=[];
for(let surah=1;surah<=114;surah++){const data=await get(`https://quranenc.com/api/v1/translation/sura/tamil_omar/${surah}`);tamil.push(data.result.sort((a,b)=>Number(a.aya)-Number(b.aya)).map(item=>String(item.translation)));}
check(tamil,'Tamil');
fs.writeFileSync(new URL('ta.json',out),JSON.stringify({language:'ta',name:'Tamil',translator:'Shaykh Omar Sharif ibn Abdussalam',source:'QuranEnc.com',sourceKey:'tamil_omar',version:tamilInfo.version,lastUpdate:tamilInfo.last_update,terms:'Republished unchanged with credit to QuranEnc.com and its version number.',surahs:tamil}));

// Malay, Tanzil (text with sura|aya numbers).
let raw='';
for(const url of ['https://tanzil.net/trans/?transID=ms.basmeih&type=txt-2','https://tanzil.net/trans/ms.basmeih']){try{raw=await get(url,'text');if(/^\d+\|\d+\|/m.test(raw))break;}catch(error){console.log(`::warning::${error.message}`);}}
const malay=Array.from({length:114},()=>[]);let header=[];
for(const line of raw.split(/\r?\n/)){const match=line.match(/^(\d+)\|(\d+)\|(.*)$/);if(match)malay[Number(match[1])-1][Number(match[2])-1]=match[3];else if(line.startsWith('#'))header.push(line.replace(/^#\s?/,''));}
check(malay,'Malay');
fs.writeFileSync(new URL('ms.json',out),JSON.stringify({language:'ms',name:'Bahasa Melayu',translator:'Abdullah Muhammad Basmeih',source:'Tanzil.net',sourceKey:'ms.basmeih',terms:'Tanzil: for non-commercial purposes only; otherwise permission is needed from the translator or publisher. Shown unchanged.',notice:header.join('\n').trim(),surahs:malay}));
console.log('Saved Malay and Tamil meanings: 114 surahs, 6236 verses each.');
