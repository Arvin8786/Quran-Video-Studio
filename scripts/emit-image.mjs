import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
// Prints a screenshot as GitHub annotations (base64 JPEG in pieces), so it can be read where artifacts cannot.
// Usage: node scripts/emit-image.mjs /tmp/phone-1-choose.png
const file=process.argv[2];
if(!fs.existsSync(file)){console.log(`::warning title=Screenshot::${file} was not made`);process.exit(0);}
const jpeg=file.replace(/\.png$/,'.jpg');
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',file,'-q:v','7',jpeg]);
const data=fs.readFileSync(jpeg).toString('base64'),size=30000,parts=Math.ceil(data.length/size),name=file.split('/').pop();
for(let index=0;index<parts;index++)console.log(`::notice title=IMG ${name} ${index+1}/${parts}::${data.slice(index*size,(index+1)*size)}`);
