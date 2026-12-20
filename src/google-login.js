import {normalizeServiceUrl} from './service.js';
/** The Google sign-in client ID the server publishes, or '' when the server only uses an access key. */
export async function googleLoginClientId(base){
  let origin;try{origin=normalizeServiceUrl(base||'');}catch{return '';}
  if(!origin)return '';
  try{const response=await fetch(`${origin}/api/health`,{signal:AbortSignal.timeout(65000)});const data=await response.json();return data?.googleLogin?.clientId||'';}catch{return '';}
}
let identityLoading=null;
export function loadGoogleIdentity(){
  if(globalThis.google?.accounts?.id)return Promise.resolve();
  identityLoading||=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
    script.onload=()=>resolve();script.onerror=()=>{identityLoading=null;reject(new Error('Google sign-in could not load. Check your connection and try again.'));};
    document.head.appendChild(script);
  });
  return identityLoading;
}
/** Draws Google's own sign-in button; onCredential receives the signed credential. */
export async function renderGoogleButton(container,clientId,onCredential){
  await loadGoogleIdentity();
  google.accounts.id.initialize({client_id:clientId,callback:response=>onCredential(response.credential),ux_mode:'popup',auto_select:false});
  container.textContent='';
  google.accounts.id.renderButton(container,{theme:'outline',size:'large',text:'signin_with',shape:'pill',width:Math.min(300,container.clientWidth||300)});
}
/** Trades Google's credential for the server's long-lived sign-in token. */
export async function exchangeGoogleCredential(base,credential){
  const origin=normalizeServiceUrl(base);
  const response=await fetch(`${origin}/api/login/google`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({credential}),signal:AbortSignal.timeout(65000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok||!data.token)throw new Error(data.error||'Google sign-in did not work. Try again.');
  return {token:data.token,email:data.email||''};
}
