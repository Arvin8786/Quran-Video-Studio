/** Copies text and says whether it worked. Tries the modern API, then the older selection method that phones need. */
export async function copyText(text){
  if(!text)return false;
  try{if(globalThis.navigator?.clipboard?.writeText&&globalThis.isSecureContext!==false){await navigator.clipboard.writeText(text);return true;}}catch{}
  return legacyCopy(text);
}
/**
 * Copies straight away, inside the tap that called it. iPhone Safari refuses the modern clipboard once the share
 * menu has taken over the screen, and by then the older method is no longer inside the tap either, so the older
 * method runs first, at once, and the modern one runs beside it.
 */
export function copyTextNow(text){
  if(!text)return Promise.resolve(false);
  const copied=legacyCopy(text);
  let modern=Promise.resolve(false);
  try{if(globalThis.navigator?.clipboard?.writeText&&globalThis.isSecureContext!==false)modern=navigator.clipboard.writeText(text).then(()=>true,()=>false);}catch{}
  return modern.then(ok=>ok||copied);
}
function legacyCopy(text){
  if(typeof document==='undefined')return false;
  const el=document.createElement('textarea');
  el.value=text;el.setAttribute('aria-hidden','true');el.contentEditable='true';
  // 16px stops iOS zooming in; fixed and transparent keeps the page from jumping.
  el.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px;';
  const active=document.activeElement;
  document.body.appendChild(el);
  try{
    el.focus({preventScroll:true});el.select();el.setSelectionRange(0,text.length);
    const range=document.createRange();range.selectNodeContents(el);const selection=getSelection();selection?.removeAllRanges();selection?.addRange(range);el.setSelectionRange(0,text.length);
    return !!document.execCommand('copy');
  }catch{return false;}
  finally{el.remove();try{active?.focus?.({preventScroll:true});}catch{}}
}
