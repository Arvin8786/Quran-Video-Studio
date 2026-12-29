const {test}=require('node:test');
const assert=require('node:assert/strict');
const posters=import('../src/poster-renderer.js');
const hadith=import('../src/hadith-source.js');
const measure=size=>text=>text.length*size*.5;

test('Poster text wraps to the width and shrinks until it fits',async()=>{
 const {wrapWords,fitText}=await posters;
 const lines=wrapWords('one two three four five six',60,measure(10));
 assert.ok(lines.length>1);
 for(const line of lines)assert.ok(measure(10)(line)<=60||!line.includes(' '));
 assert.equal(lines.join(' '),'one two three four five six','No word is lost or changed');
 const fit=fitText('word '.repeat(40),{width:400,height:300,max:60,min:20,measureAt:measure});
 assert.ok(fit&&fit.size<60&&fit.size>=20);
 assert.equal(fitText('word '.repeat(2000),{width:200,height:100,max:40,min:24,measureAt:measure}),null,'Too long gives no fit instead of tiny text');
});

test('Hadith come only from Sahih al-Bukhari and Sahih Muslim, word for word, with the reference',async()=>{
 const {HADITH_COLLECTIONS,fetchHadith,hadithCaption}=await hadith;
 assert.deepEqual(HADITH_COLLECTIONS.map(item=>item.name),['Sahih al-Bukhari','Sahih Muslim']);
 const asked=[];
 const fake=async url=>{asked.push(url);const arabic=url.includes('/ara-');return {ok:true,status:200,json:async()=>({metadata:{name:'x',section:{'1':'Revelation'}},hadiths:[{hadithnumber:7,text:arabic?'نص':'  The exact words.  ',reference:{book:1,hadith:7}}]})};};
 const found=await fetchHadith('muslim',7,fake);
 assert.equal(found.english,'The exact words.');
 assert.equal(found.arabic,'نص');
 assert.equal(found.reference,'Sahih Muslim 7');
 assert.equal(found.detail,'Revelation · Book 1, Hadith 7');
 assert.match(found.credit,/Abdul Hamid Siddiqui/);
 assert.ok(asked.every(url=>url.startsWith('https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/')));
 assert.ok(asked.some(url=>url.endsWith('/eng-muslim/7.min.json'))&&asked.some(url=>url.endsWith('/ara-muslim/7.min.json')));
 assert.match(hadithCaption(found),/^The exact words\.\n\nSahih Muslim 7/);
});

test('A missing hadith says so, and a busy mirror falls back to the other',async()=>{
 const {fetchHadith}=await hadith;
 await assert.rejects(fetchHadith('bukhari',99999,async()=>({ok:false,status:404})),error=>error.notFound===true);
 await assert.rejects(fetchHadith('bukhari','abc',async()=>{throw new Error('no call');}),error=>error.notFound===true);
 const hosts=[];
 const flaky=async url=>{hosts.push(new URL(url).hostname);if(url.includes('jsdelivr'))return {ok:false,status:503};return {ok:true,status:200,json:async()=>({metadata:{section:{}},hadiths:[{hadithnumber:1,text:'Words'}]})};};
 const found=await fetchHadith('bukhari',1,flaky);
 assert.equal(found.english,'Words');
 assert.ok(hosts.includes('raw.githubusercontent.com'));
});

test('The random picker only returns a short hadith',async()=>{
 const {randomShortHadith,SHORT_HADITH}=await hadith;
 let call=0;
 const fake=async url=>({ok:true,status:200,json:async()=>({metadata:{section:{}},hadiths:[{hadithnumber:1,text:url.includes('/eng-')&&++call<3?'x'.repeat(SHORT_HADITH+1):'Short words.'}]})});
 const found=await randomShortHadith('bukhari',{fetcher:fake,random:()=>0.5});
 assert.equal(found.english,'Short words.');
});
