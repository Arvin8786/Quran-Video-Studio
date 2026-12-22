import {createHmac,timingSafeEqual} from 'node:crypto';
const SESSION_DAYS=90;
const b64=value=>Buffer.from(value).toString('base64url');
const same=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
const sign=(secret,body)=>createHmac('sha256',secret).update(body).digest('base64url');
/** A signed sign-in token the browser keeps instead of the long access key. It names the owner and expires. */
export function createSessionToken(secret,email,now=Date.now(),days=SESSION_DAYS){
 const body=b64(JSON.stringify({email,exp:now+days*86400000}));
 return `st1.${body}.${sign(secret,`st1.${body}`)}`;
}
export function readSessionToken(secret,token,now=Date.now()){
 if(!secret||typeof token!=='string')return null;
 const [version,body,signature,...extra]=token.split('.');
 if(version!=='st1'||!body||!signature||extra.length||!same(signature,sign(secret,`st1.${body}`)))return null;
 try{const data=JSON.parse(Buffer.from(body,'base64url').toString());return typeof data.email==='string'&&data.exp>now?data:null;}catch{return null;}
}
/** Checks a Google sign-in credential and the owner list. Anyone else is refused, even with a valid Google account. */
export async function verifyGoogleCredential(credential,{clientId,owners,fetchImpl=fetch,now=Date.now()}){
 if(!clientId||!owners.length)throw Object.assign(new Error('Google sign-in is not set up on this server.'),{status:503});
 if(typeof credential!=='string'||credential.length<20||credential.length>4096)throw Object.assign(new Error('Google sign-in did not return a valid credential.'),{status:400});
 const response=await fetchImpl(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,{signal:AbortSignal.timeout(15000)});
 const info=await response.json().catch(()=>({}));
 const email=String(info.email||'').toLowerCase();
 const valid=response.ok&&info.aud===clientId&&['accounts.google.com','https://accounts.google.com'].includes(info.iss)&&String(info.email_verified)==='true'&&Number(info.exp)*1000>now;
 if(!valid)throw Object.assign(new Error('Google could not verify this sign-in. Try again.'),{status:401});
 if(!owners.includes(email))throw Object.assign(new Error('This Google account is not allowed to use this studio.'),{status:403});
 return email;
}
/** @param {{key?:string,allowedOrigins?:string[],production?:boolean,sessionSecret?:string,googleLogin?:{clientId:string,owners:string[]}|null}} options */
export function studioAccess({key='',allowedOrigins=[],production=false,sessionSecret='',googleLogin=null}){
 const loginReady=!!(googleLogin?.clientId&&googleLogin.owners?.length&&sessionSecret);
 return (req,res,next)=>{
  const origin=req.get('Origin');
  const ownOrigin=`${req.get('x-forwarded-proto')||req.protocol}://${req.get('host')}`;
  if(origin&&origin!==ownOrigin&&!allowedOrigins.includes(origin))return res.status(403).json({success:false,error:'This site is not allowed to use the publishing service.'});
  if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, Idempotency-Key');res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  if(req.method==='OPTIONS')return res.sendStatus(204);
  if(req.path==='/api/health')return res.json({status:'ok',requiresKey:!!key||loginReady,configured:!production||!!key||loginReady,googleLogin:loginReady?{clientId:googleLogin.clientId}:null});
  if(!req.path.startsWith('/api/'))return next();
  // The Google sign-in exchange has to be reachable before anyone holds a key or token.
  if(req.path==='/api/login/google'&&req.method==='POST')return next();
  if(production&&!key&&!loginReady)return res.status(503).json({success:false,error:'The publishing service needs STUDIO_ACCESS_KEY or Google sign-in configured by its owner.'});
  if(key||loginReady){
   const supplied=(req.get('Authorization')||'').replace(/^Bearer /,'');
   const keyOk=!!key&&same(key,supplied);
   const sessionOk=loginReady&&!!readSessionToken(sessionSecret,supplied)&&googleLogin.owners.includes(readSessionToken(sessionSecret,supplied).email);
   if(!keyOk&&!sessionOk)return res.status(401).json({success:false,error:loginReady?'Sign in with Google, or enter the access key, in Settings.':'Enter the publishing service access key in Settings.'});
  }
  next();
 };
}
