const {test}=require('node:test');
const assert=require('node:assert/strict');
async function request({key='private-fixture-key',production=true,origin='https://owner.github.io',token='',method='GET',path='/api/auth/status'}={}){
 const {studioAccess}=await import('../server/access.js');let status=200,body,next=false;const headers={};
 const middleware=studioAccess({key,allowedOrigins:['https://owner.github.io'],production});
 middleware({method,path,protocol:'https',get:name=>({'Origin':origin,'host':'service.example','Authorization':token&&`Bearer ${token}`})[name]}, {status:value=>{status=value;return{json:value=>{body=value;}};},json:value=>{body=value;},setHeader:(name,value)=>{headers[name]=value;},sendStatus:value=>{status=value;}},()=>{next=true;});
 return{status,body,headers,next};
}
test('Cross-origin Pages requests need the correct private studio key',async()=>{
 assert.equal((await request()).status,401);assert.equal((await request({token:'wrong'})).status,401);
 const allowed=await request({token:'private-fixture-key'});assert.equal(allowed.next,true);assert.equal(allowed.headers['Access-Control-Allow-Origin'],'https://owner.github.io');
 assert.equal((await request({token:'private-fixture-key',origin:'https://other.example'})).status,403);
});
test('CORS preflight works without a key; production APIs cannot start unprotected',async()=>{
 assert.equal((await request({method:'OPTIONS'})).status,204);assert.equal((await request({key:''})).status,503);
 const health=await request({path:'/api/health'});assert.equal(health.body.status,'ok');assert.equal(health.body.requiresKey,true);assert.doesNotMatch(JSON.stringify(health.body),/private-fixture/);
 assert.equal((await request({key:'',production:false,origin:undefined})).next,true);
});

test('A Google sign-in token opens the studio for the owner only, expires, and cannot be forged',async()=>{
 const {studioAccess,createSessionToken,readSessionToken}=await import('../server/access.js');
 const secret='fixture-session-secret',owners=['owner@example.com'];
 const run=(token,options={})=>{let status=200,next=false;
  studioAccess({key:'',allowedOrigins:[],production:true,sessionSecret:secret,googleLogin:{clientId:'client.apps.example',owners},...options})({method:'GET',path:'/api/auth/status',protocol:'https',get:name=>({host:'service.example',Authorization:token&&`Bearer ${token}`})[name]},{status:value=>{status=value;return{json(){}};},json(){},setHeader(){},sendStatus(){}},()=>{next=true;});
  return{status,next};};
 const good=createSessionToken(secret,'owner@example.com');
 assert.equal(run(good).next,true);
 assert.equal(run('').status,401);
 assert.equal(run(createSessionToken('another-secret','owner@example.com')).status,401);
 assert.equal(run(createSessionToken(secret,'stranger@example.com')).status,401);
 assert.equal(run(createSessionToken(secret,'owner@example.com',Date.now()-100*86400000)).status,401);
 const [version,body,signature]=good.split('.');const forged=`${version}.${Buffer.from(JSON.stringify({email:'stranger@example.com',exp:Date.now()+1e9})).toString('base64url')}.${signature}`;
 assert.equal(run(forged).status,401);assert.equal(readSessionToken(secret,forged),null);
 assert.equal(run(good,{sessionSecret:''}).status,503);
});
test('Google credentials are accepted only for this client, a verified email and a listed owner',async()=>{
 const {verifyGoogleCredential}=await import('../server/access.js');
 const credential='x'.repeat(40),now=Date.now(),exp=String(Math.floor(now/1000)+600);
 const fake=info=>async()=>({ok:true,json:async()=>info});
 const base={aud:'client.apps.example',iss:'https://accounts.google.com',email:'Owner@Example.com',email_verified:'true',exp};
 const options=extra=>({clientId:'client.apps.example',owners:['owner@example.com'],now,fetchImpl:fake({...base,...extra})});
 assert.equal(await verifyGoogleCredential(credential,options({})),'owner@example.com');
 for(const [extra,status] of [[{aud:'other'},401],[{iss:'https://evil.example'},401],[{email_verified:'false'},401],[{exp:String(Math.floor(now/1000)-5)},401],[{email:'stranger@example.com'},403]])
  await assert.rejects(verifyGoogleCredential(credential,options(extra)),error=>error.status===status);
 await assert.rejects(verifyGoogleCredential(credential,{...options({}),owners:[]}),error=>error.status===503);
 await assert.rejects(verifyGoogleCredential('short',options({})),error=>error.status===400);
});
