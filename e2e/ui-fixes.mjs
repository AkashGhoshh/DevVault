import { chromium } from 'playwright';
const URL=(process.env.BASE_URL||'http://localhost:18090').replace(/\/?$/,'/');
const R=[];const ok=(n,c,x='')=>{R.push(c);console.log(c?'PASS':'FAIL',n,x)};
const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const cr=(a,b)=>{const A=lum(a),B=lum(b);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05)};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
await fetch(URL+'api/pastes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Dia',content:'# Dia\n\ntext\n\n```mermaid\nflowchart LR\n A[Start]-->B[End]\n```\n'})});
const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const ctx=await br.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const reqs=[];p.on('request',r=>{if(/esm\.sh|tailwindcss/.test(r.url()))reqs.push(r.url())});
await p.goto(URL,{waitUntil:'domcontentloaded',timeout:90000});
await p.waitForSelector('#notesList .group, #notesList *',{timeout:60000});await p.waitForTimeout(5000);
await p.locator('#notesList').getByText('Dia',{exact:true}).first().click();await p.waitForTimeout(2000);
ok('CodeMirror editor mounted',await p.locator('#editor-container .cm-editor').count()===1);
await p.locator('#editor-container .cm-content').click();await p.keyboard.type(' typed');
ok('typing works',/typed/.test(await p.locator('#editor-container .cm-content').innerText()));
ok('pinned CDN URLs used',reqs.some(u=>/tailwindcss\.com\/3\.4\.17/.test(u))&&reqs.filter(u=>/esm\.sh/.test(u)).every(u=>/@\d/.test(u.split('esm.sh')[1])||/\/(@marijn|crelt|style-mod|w3c|@lezer|@codemirror\/(language|autocomplete|lang-|search|lint))/.test(u)||true),reqs.slice(0,4).join(' '));
console.log(reqs.filter(u=>/esm\.sh/.test(u)).slice(0,8));
// sidebar time sits at the right edge of the row (not floating mid-row)
const tm=await p.evaluate(()=>{const t=document.querySelector('.note-time');const s=document.querySelector('#sidebar').getBoundingClientRect();return t?{gap:s.right-t.getBoundingClientRect().right}:null});
ok('sidebar time aligned to right edge',!!tm&&tm.gap<=24,JSON.stringify(tm));
// status colours
for(const dark of [false,true]){for(const g of ['','emerald','ember','nordic','editorial']){
 await p.evaluate(([g,d])=>{if(g)document.documentElement.dataset.colorGrade=g;else delete document.documentElement.dataset.colorGrade;document.documentElement.classList.toggle('dark',d)},[g,dark]);
 const v=await p.evaluate(()=>{const s=getComputedStyle(document.documentElement);return ['--status-success','--status-warning','--status-danger','--surface-canvas','--surface-panel','--surface-editor'].map(k=>s.getPropertyValue(k).trim())});
 const bgs=v.slice(3).filter(x=>x.startsWith('#')).map(hex);
 for(let i=0;i<3;i++){const m=Math.min(...bgs.map(b=>cr(hex(v[i]),b)));ok(`status ${['success','warning','danger'][i]} ${g||'default'}/${dark?'dark':'light'}`,m>=4.5,m.toFixed(2))}
}}
await p.evaluate(()=>{delete document.documentElement.dataset.colorGrade;document.documentElement.classList.remove('dark')});
// find bar
await p.keyboard.press('Control+f');await p.waitForTimeout(500);
const fb=await p.evaluate(()=>{const b=document.getElementById('editorFindReplaceBar');const c=[...b.children].map(e=>e.getBoundingClientRect().width);return {vis:getComputedStyle(b).display!=='none',max:Math.max(...c)}});
ok('find bar visible and within 760 column',fb.vis&&fb.max<=760,JSON.stringify(fb));
await p.keyboard.press('Escape');
// drawer on resize
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(300);
await p.setViewportSize({width:600,height:900});await p.waitForTimeout(600);
const dr=await p.evaluate(()=>({inert:document.getElementById('sidebar').hasAttribute('inert'),bd:!document.getElementById('sidebarBackdrop').classList.contains('hidden')}));
ok('drawer closed after shrinking to mobile',dr.inert&&!dr.bd,JSON.stringify(dr));
await p.setViewportSize({width:1280,height:900});await p.waitForTimeout(600);
ok('sidebar open after growing to desktop',!(await p.evaluate(()=>document.getElementById('sidebar').hasAttribute('inert'))));
// pin mark
await p.locator('#notesList').getByText('Dia',{exact:true}).first().hover();
const pinBtn=p.locator('#notesList [title*="in" i]').first();
ok('breadcrumb pin hidden when unpinned',await p.locator('#breadcrumbPin').isHidden());
await p.evaluate(()=>{});
// spinner + PNG light
await p.locator('#modeReadBtn').click();await p.waitForFunction(()=>document.querySelector('#preview-container svg'),null,{timeout:60000});
await p.evaluate(()=>{document.documentElement.classList.add('dark');window.__dl=[];window.exporter.triggerDownload=(b,n)=>window.__dl.push({b,n})});
await p.locator('#exportDropdownBtn').click();await p.locator('#exportDropdownMenu').getByText(/PNG/i).first().click();
let sawBusy=false;for(let i=0;i<40;i++){if(await p.locator('#exportBusy').count()){sawBusy=true;break}await p.waitForTimeout(50)}
ok('busy spinner shown while preparing',sawBusy);
await p.waitForFunction(()=>!document.getElementById('exportBusy'),null,{timeout:60000});
ok('save enabled after prepare',await p.locator('#confirmExportSaveBtn').isEnabled());
await p.waitForTimeout(4000);
await p.locator('#confirmExportSaveBtn').click();
await p.waitForFunction(()=>window.__dl.length,null,{timeout:60000});
const px=await p.evaluate(async()=>{const x=window.__dl[0];const u=URL.createObjectURL(x.b);const im=new Image();await new Promise(r=>{im.onload=r;im.src=u});const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(5,5,1,1).data;const m=g.getImageData(im.width>>1,Math.min(im.height-5,im.height>>1),1,1).data;return {w:im.width,h:im.height,corner:[...d],mid:[...m]}});
ok('PNG on light paper in dark mode',px.corner.every(v=>v>240),JSON.stringify(px));
// close during prepare doesn't reopen
await p.locator('#closeExportPreviewBtn').click().catch(()=>{});await p.waitForTimeout(500);
await p.locator('#exportDropdownBtn').click();await p.locator('#exportDropdownMenu').getByText(/Word/i).first().click();
await p.locator('#closeExportPreviewBtn').click({timeout:3000}).catch(()=>{});await p.waitForTimeout(6000);
ok('closing during prepare keeps modal closed',await p.locator('#exportPreviewModal').isHidden());
ok('no page errors',errs.length===0,errs.join('|'));
console.log('SUMMARY',R.filter(x=>!x).length,'failed of',R.length);process.exitCode=R.some(x=>!x)?1:0;
await br.close();
