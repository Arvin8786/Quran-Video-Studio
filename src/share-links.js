/** Where each platform lives on the web, used on computers and when the phone app is not installed. */
export const SHARE_APPS=[['tiktok','TikTok'],['facebook','Facebook'],['youtube','YouTube'],['instagram','Instagram'],['threads','Threads'],['muse','Muse']];
const WEB={tiktok:'https://www.tiktok.com/creator-center/upload',instagram:'https://www.instagram.com/',threads:'https://www.threads.com/',muse:'https://muse.ai/',facebook:'https://www.facebook.com/',youtube:'https://studio.youtube.com/'};
const IOS={tiktok:'tiktok://',instagram:'instagram://app',threads:'barcelona://',facebook:'fb://',youtube:'youtube://'};
const ANDROID_PACKAGE={instagram:'com.instagram.android',threads:'com.instagram.barcelona',facebook:'com.facebook.katana',youtube:'com.google.android.youtube'};
/** Apps with no published custom address: their normal web address opens the app on a phone that has it, and the website otherwise. */
const UNIVERSAL=new Set(['muse']);
export function deviceKind(userAgent='',maxTouchPoints=0){
  if(/android/i.test(userAgent))return 'android';
  if(/iphone|ipad|ipod/i.test(userAgent)||(/macintosh/i.test(userAgent)&&maxTouchPoints>1))return 'ios';
  return 'desktop';
}
/** The address that opens the app on a phone, or the website on a computer. Apps that are not installed fall back to the website. */
export function appLink(platform,userAgent='',maxTouchPoints=0){
  const web=WEB[platform];if(!web)throw new Error(`Unknown app: ${platform}`);
  const kind=deviceKind(userAgent,maxTouchPoints);
  if(UNIVERSAL.has(platform))return {kind,url:web,web,universal:true};
  if(kind==='ios')return {kind,url:IOS[platform],web};
  if(kind==='android'){
    const fallback=`S.browser_fallback_url=${encodeURIComponent(web)}`;
    return {kind,web,url:ANDROID_PACKAGE[platform]?`intent://#Intent;package=${ANDROID_PACKAGE[platform]};${fallback};end`:`intent://#Intent;scheme=${IOS[platform].split(':')[0]};${fallback};end`};
  }
  return {kind,url:web,web};
}
/** The caption each app wants, ready to paste. */
export function shareCaption(platform,{title='',description='',hashtags=[]}={}){
  const tags=count=>hashtags.slice(0,count).join(' ');
  if(platform==='youtube')return `${title}\n\n${description}`.trim();
  if(platform==='tiktok')return `${title} ${tags(6)}`.trim();
  if(platform==='threads')return `${title}\n\n${tags(2)}`.trim().slice(0,500);
  if(platform==='instagram')return `${title}\n\n${tags(8)}`.trim();
  return `${title}\n\n${tags(5)}`.trim();
}

/** Title, description and hashtags in one block: what Share copies and Copy caption gives. Hashtags already in the description are not repeated. */
export function fullCaption({title='',description='',hashtags=[]}={}){
  const missing=hashtags.filter(tag=>!description.includes(tag));
  return [title,description,missing.join(' ')].filter(Boolean).join('\n\n').trim();
}
