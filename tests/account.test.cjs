const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const account=import('../src/account.js');

test('Members keep only a name, the email and the news choice',async()=>{
 const {memberRecord}=await account;
 const record=memberRecord({name:'  Aisyah   Rahman ',email:' Aisyah@Example.com',newsOptIn:false,phone:'0123',address:'x'},1000);
 assert.deepEqual(Object.keys(record).sort(),['app','createdAt','email','name','newsOptIn','updatedAt']);
 assert.equal(record.name,'Aisyah Rahman');assert.equal(record.email,'aisyah@example.com');assert.equal(record.newsOptIn,false);
 const later=memberRecord({name:'Aisyah',email:'aisyah@example.com',newsOptIn:true},2000,record);
 assert.equal(later.createdAt,1000,'Joining date stays');assert.equal(later.newsOptInAt,2000);
 const again=memberRecord({name:'Aisyah',email:'aisyah@example.com',newsOptIn:true},3000,later);
 assert.equal(again.newsOptInAt,2000,'The date they asked for news stays');
});

test('News is off unless the box is ticked, and the box starts unticked',()=>{
 const gate=fs.readFileSync('src/AccountGate.jsx','utf8');
 assert.match(gate,/const \[news, setNews\] = useState\(false\)/);
 assert.match(gate,/\[news, setNews\] = useState\(false\), \[busy/);
 assert.match(gate,/Optional\. Quran Studio works the same either way\./);
 assert.match(gate,/lang="ms"/,'The privacy note has a Malay version');
 assert.match(gate,/Delete my account/);
});

test('The members export is safe to open in a spreadsheet',async()=>{
 const {membersCsv}=await account;
 const csv=membersCsv([{name:'=HYPERLINK("x")',email:'a@b.c',newsOptIn:true,createdAt:Date.UTC(2026,11,31)},{name:'Kumar, S',email:'k@b.c',newsOptIn:false}]);
 const lines=csv.split('\n');
 assert.equal(lines[0],'Name,Email,News from ProEase Labs,Joined');
 assert.ok(lines[1].startsWith(`"'=HYPERLINK(""x"")"`),lines[1]);
 assert.ok(lines[1].endsWith(',Yes,2026-12-31'));
 assert.ok(lines[2].startsWith('"Kumar, S",k@b.c,No'));
});

test('Database rules: only the owner lists members; each person touches only their own record',()=>{
 const rules=fs.readFileSync('firestore.rules','utf8');
 assert.match(rules,/allow list: if isOwner\(\);/);
 assert.match(rules,/allow get: if isSelf\(uid\) \|\| isOwner\(\);/);
 assert.match(rules,/hasOnly\(\['name', 'email', 'newsOptIn', 'newsOptInAt', 'app', 'createdAt', 'updatedAt'\]\)/);
 assert.match(rules,/match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
 assert.match(rules,/email_verified == true/);
});

test('Sign-in stays off until the Firebase settings are set on Render',async()=>{
 const {ACCOUNTS_ON}=await account;
 if(!process.env.VITE_FIREBASE_CONFIG)assert.equal(ACCOUNTS_ON,false);
});

test('Firebase settings are read from the plain config or from JSON',async()=>{
 const {parseFirebaseConfig}=await import('../src/firebase-config.js');
 const plain=`const firebaseConfig = {\n  apiKey: "AIzaTest",\n  authDomain: "demo.firebaseapp.com",\n  projectId: "demo",\n  appId: "1:2:web:3",\n};`;
 assert.deepEqual(parseFirebaseConfig(plain),{apiKey:'AIzaTest',authDomain:'demo.firebaseapp.com',projectId:'demo',appId:'1:2:web:3'});
 assert.equal(parseFirebaseConfig('{"apiKey":"AIzaTest","projectId":"demo"}').projectId,'demo');
 assert.equal(parseFirebaseConfig(''),null);
 assert.equal(parseFirebaseConfig('{"projectId":"demo"}'),null);
 assert.equal(parseFirebaseConfig('not a config'),null);
});
