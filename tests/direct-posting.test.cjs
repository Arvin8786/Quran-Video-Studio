const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('Direct social posting is paused by default and only comes back with VITE_DIRECT_POSTING=true',async()=>{
 const {DIRECT_POSTING}=await import('../src/service.js');
 assert.equal(DIRECT_POSTING,false);
});
test('Every posting screen and the account/auto-post logic sit behind the switch',()=>{
 const view=fs.readFileSync('src/StudioView.jsx','utf8'),studio=fs.readFileSync('src/Studio.jsx','utf8');
 const guarded=text=>{const at=view.indexOf(text);assert.ok(at>0,text+' missing');const before=view.slice(0,at);assert.ok(before.lastIndexOf('{DIRECT_POSTING&&<>')>before.lastIndexOf('</>}'),text+' is not behind the posting switch');};
 for(const text of ['Connected channels','Publish after export','Connect publishing service'])guarded(text);
 const sidebar=view.slice(view.indexOf('<nav className="main-nav">'),view.indexOf('</nav>'));
 for(const text of ['Social Accounts','Publishing history'])assert.ok(!sidebar.includes(text),text+' was removed from the sidebar');
 assert.ok(studio.includes('if(!DIRECT_POSTING){setServiceState({connected:false,error:\'\'});'),'The status/account sync must not run while posting is paused');
});
