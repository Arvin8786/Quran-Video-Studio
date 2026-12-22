import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
// Prints a screenshot as GitHub annotations (base64 JPEG in pieces of 4,000 characters, the most one annotation keeps),
// so it can be read where workflow artifacts cannot. A step keeps ten notices, so each step prints one batch of ten.
// Usage: node scripts/emit-image.mjs <file.png> <batch 0, 1 or 2> (uses file.jpg beside it when there is one)
const file=process.argv[2],batch=Number(process.argv[3]||0);
const jpeg=file.replace(/\.(png|jpg)$/,'.jpg');
if(!fs.existsSync(jpeg)&&fs.existsSync(file))execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',file,'-q:v','6',jpeg]);
if(!fs.existsSync(jpeg)){console.log(`::warning title=Screenshot::${file} was not made`);process.exit(0);}
const data=fs.readFileSync(jpeg).toString('base64'),size=4000,parts=Math.ceil(data.length/size),name=file.split('/').pop();
if(parts>30)console.log(`::warning title=Screenshot::${name} needs ${parts} pieces; only 30 are printed`);
for(let index=batch*10;index<Math.min(parts,batch*10+10);index++)console.log(`::notice title=IMG ${name} ${index+1}/${parts}::${data.slice(index*size,(index+1)*size)}`);
