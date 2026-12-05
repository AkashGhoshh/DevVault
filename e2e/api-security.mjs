import { chromium } from 'playwright';
const URL=(process.env.BASE_URL||'http://localhost:18090').replace(/\/?$/,'/');const R=[];const ok=(n,c,x='')=>{R.push(c);console.log(c?'PASS':'FAIL',n,x)};
const api=async(path,o={},tok)=>{const h={'Content-Type':'application/json',...(tok?{Authorization:'Bearer '+tok}:{})};return fetch(URL+'api/'+path,{...o,headers:h})};
const TOK=process.env.TOK;
if(TOK){
 ok('401 without token',(await api('pastes')).status===401);
 ok('401 wrong token',(await api('pastes',{},'nope')).status===401);
 ok('health open',(await api('health')).status===200);
 ok('200 with token',(await api('pastes',{},TOK)).status===200);
 ok('static open',(await fetch(URL)).status===200);
}
const t=TOK;
const mk=await (await api('pastes',{method:'POST',body:JSON.stringify({title:'Conf',content:'v1'})},t)).json();
ok('create has version 0 and Z timestamp',mk.version===0&&/Z$/.test(mk.createdAt),JSON.stringify([mk.version,mk.createdAt]));
const u1=await api('pastes/'+mk.id,{method:'PUT',body:JSON.stringify({title:'Conf',content:'v2',version:0})},t);
const j1=await u1.json();ok('update with current version ok, bumped',u1.status===200&&j1.version===1,u1.status+' '+j1.version);
const u2=await api('pastes/'+mk.id,{method:'PUT',body:JSON.stringify({title:'Conf',content:'stale',version:0})},t);
ok('stale version -> 409',u2.status===409,String(u2.status));
const u3=await api('pastes/'+mk.id,{method:'PUT',body:JSON.stringify({title:'Conf',content:'noversion'})},t);
ok('no version still allowed',u3.status===200);
const big=await api('pastes',{method:'POST',body:JSON.stringify({title:'x',content:'a'.repeat(5000001)})},t);
ok('oversize -> 413',big.status===413,String(big.status));
const res=await Promise.all(Array.from({length:20},(_,i)=>api('pastes/'+mk.id,{method:'PUT',body:JSON.stringify({title:'Conf',content:'c'+i})},t).then(r=>r.status)));
ok('parallel unversioned PUTs only 200/409',res.every(s=>s===200||s===409),res.join(','));
const lst=await (await api('pastes',{},t)).json();ok('ordered by id',lst.every((p,i)=>i===0||lst[i-1].id<p.id));
// browser: two tabs same note
const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const ctx=await br.newContext({viewport:{width:1280,height:900}});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let prompted=0;p.on('dialog',async d=>{prompted++;await d.accept(TOK||'')});
if(TOK){await p.goto(URL,{waitUntil:'domcontentloaded',timeout:90000});}
await p.goto(URL,{waitUntil:'domcontentloaded',timeout:90000});await p.waitForTimeout(6000);
if(TOK)ok('token prompt shown once and app loads notes',prompted>=1&&await p.locator('#notesList').getByText('Conf',{exact:true}).count()>0,'prompts='+prompted);
await p.locator('#notesList').getByText('Conf',{exact:true}).first().click();await p.waitForTimeout(1500);
// another client edits the same note behind this tab's back
const cur=await (await api('pastes/'+mk.id,{},t)).json();
await api('pastes/'+mk.id,{method:'PUT',body:JSON.stringify({title:'Conf',content:'OTHER TAB TEXT',version:cur.version})},t);
await p.locator('#editor-container .cm-content').click();await p.keyboard.press('Control+End');await p.keyboard.type(' mine');
await p.waitForTimeout(5000);
const all=await (await api('pastes',{},t)).json();
const main=all.find(x=>x.id===mk.id);const copy=all.find(x=>/\(other edit\)/.test(x.title));
ok('my edit saved on the note',/mine/.test(main.content),main.content.slice(0,40));
ok('other tab version preserved as copy',!!copy&&/OTHER TAB TEXT/.test(copy.content),copy&&copy.title);
ok('no page errors',errs.length===0,errs.join('|'));
console.log('SUMMARY',R.filter(x=>!x).length,'failed of',R.length);process.exitCode=R.some(x=>!x)?1:0;await br.close();
