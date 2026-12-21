/** Copies text and says whether it worked. Tries the modern API, then the older selection method that phones need. */
export async function copyText(text){
  if(!text)return false;
  try{if(globalThis.navigator?.clipboard?.writeText&&globalThis.isSecureContext!==false){await navigator.clipboard.writeText(text);return true;}}catch{}
  return legacyCopy(text);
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
