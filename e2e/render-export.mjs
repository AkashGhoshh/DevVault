import { chromium } from 'playwright';
const URL=(process.env.BASE_URL||'http://localhost:18090').replace(/\/?$/,'/');
const R=[]; const ok=(n,c,x='')=>{R.push([c?'PASS':'FAIL',n,x]); if(!c) console.log('FAIL',n,x)};
const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const cr=(a,b)=>{const A=lum(a),B=lum(b);return (Math.max(A,B)+.05)/(Math.min(A,B)+.05)};
const rgb=s=>(s.match(/[\d.]+/g)||[0,0,0]).slice(0,3).map(Number);
const big='# Heavy\n\n'+Array.from({length:12},(_,i)=>`## Section ${i}\n\nLorem **bold** *it* ~~s~~ \`code\` [link](https://x.y) ${'text '.repeat(40)}\n`).join('\n')
+'\n| A | B | C | D |\n|---|---|---|---|\n'+Array.from({length:40},(_,i)=>`| r${i} | ${'long cell '.repeat(6)} | ${i*3.14} | 日本語 |`).join('\n')
+'\n\n```mermaid\nflowchart TD\n'+Array.from({length:30},(_,i)=>`  N${i}[Node number ${i} label]-->N${i+1}[Node ${i+1}]`).join('\n')+'\n```\n\n```mermaid\nsequenceDiagram\n  A->>B: hi\n  B-->>A: yo\n  loop x\n   A->>B: again\n  end\n```\n\n```mermaid\npie title Pets\n "Dogs":386\n "Cats":85\n```\n\n```js\nconst x = 1; // code\nfunction f(){return x}\n```\n\n> quote\n\n- [ ] task\n- [x] done\n\n$$E=mc^2$$\n\n<details><summary>Sum</summary>inner</details>\n\n<div style="color:red">raw html</div>\n\n<script>window.__xss=1</script><img src=x onerror="window.__xss=2">\n';
const small='# Small\n\ntext\n';
const notes=[['Heavy',big],['Small',small],['Empty','']];
for(const [t,c] of notes) await fetch(URL+'api/pastes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:t,content:c})});
const br=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const ctx=await br.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
const p=await ctx.newPage(); const errs=[];
p.on('pageerror',e=>errs.push('PE '+e.message)); p.on('console',m=>{if(m.type()==='error'&&!/net::|favicon|Failed to load resource|Error loading image/.test(m.text()))errs.push('CE '+m.text())});
await p.goto(URL,{waitUntil:'domcontentloaded',timeout:90000});
await p.waitForSelector('#notesList',{timeout:60000}); await p.waitForTimeout(4000);
async function open(t){await p.locator('#notesList').getByText(t,{exact:true}).first().click(); await p.waitForTimeout(1500)}
await p.locator('#modeReadBtn').click().catch(()=>{});
await open('Heavy'); 
// wait for mermaid
await p.waitForFunction(()=>document.querySelectorAll('#preview-container svg').length>=3,null,{timeout:60000}).catch(()=>{});
ok('mermaid 3 diagrams rendered',await p.locator('#preview-container .code-block-card svg, #preview-container svg').count()>=3);
ok('table rendered',await p.locator('#preview-container table').count()>=1);
ok('xss script not executed',await p.evaluate(()=>!window.__xss),'xss='+await p.evaluate(()=>window.__xss));
ok('no script/onerror in preview DOM',await p.evaluate(()=>!document.querySelector('#preview-container script')&&![...document.querySelectorAll('#preview-container [onerror]')].length));
const grades=['','emerald','ember','nordic','editorial'];
async function theme(g,dark){await p.evaluate(([g,d])=>{if(g)document.documentElement.dataset.colorGrade=g;else delete document.documentElement.dataset.colorGrade;document.documentElement.classList.toggle('dark',d)},[g,dark]);await p.waitForTimeout(400)}
const sel=['#preview-container','#preview-container h2','#preview-container a','#preview-container th','#preview-container td','#preview-container blockquote','#preview-container pre','#preview-container code','#preview-container summary','#sidebar','#noteTitleInput','#statusBar','#notesList'];
for(const g of grades)for(const d of [false,true]){await theme(g,d);
 const tag=`[${g||'default'}/${d?'dark':'light'}]`;
 const res=await p.evaluate(sel=>{const bgOf=e=>{while(e){const c=getComputedStyle(e).backgroundColor;const m=c.match(/[\d.]+/g);if(m&&(m.length<4||+m[3]>.5))return c;e=e.parentElement}return 'rgb(255,255,255)'};
  return sel.map(s=>{const e=document.querySelector(s);if(!e)return [s,null];const cs=getComputedStyle(e);return [s,cs.color,bgOf(e)]})},sel);
 for(const [s,fg,bg] of res){if(!fg)continue;const r=cr(rgb(fg),rgb(bg)); if(s.includes(' a')) {ok(`${tag} contrast ${s}`,r>=3,r.toFixed(2));} else ok(`${tag} contrast ${s}`,r>=4.5,r.toFixed(2)+` ${fg} on ${bg}`)}
 // svg diagram contrast: text vs node fill in diagrams on this theme
 const dg=await p.evaluate(()=>{const s=document.querySelector('#preview-container svg');if(!s)return null;const b=s.getBoundingClientRect();return [b.width,b.height]});
 ok(`${tag} diagram visible`,!!dg&&dg[0]>50&&dg[1]>50,JSON.stringify(dg));
 await p.screenshot({path:`shot-${g||'default'}-${d?'dark':'light'}.png`});
}
await theme('',false);
// exports
await p.evaluate(()=>{window.__dl=[];window.exporter.triggerDownload=(blob,name)=>{window.__dl.push({name,size:blob.size,type:blob.type,blob});}}).catch(()=>{});
for(const n of ['Heavy','Small','Empty'])for(const d of [false,true])for(const f of ['pdf','docx','png','md','zip']){
 await theme('',d); await open(n); await p.evaluate(()=>{window.__dl=[]});
 const tag=`export ${n} ${d?'dark':'light'} ${f}`;
 try{
  await p.evaluate(([f,n])=>{const a=window.__notes||null;},[f,n]);
  await p.locator('#exportDropdownBtn').click({timeout:8000});
  const map={pdf:'PDF',docx:'Word',png:'PNG',md:'Markdown',zip:'ZIP'};
  await p.locator('#exportDropdownMenu').getByText(new RegExp(map[f],'i')).first().click({timeout:8000});
  await p.waitForSelector('#exportPreviewModal:not(.hidden)',{timeout:90000}).catch(()=>{});
  await p.waitForFunction(()=>{const e=document.getElementById('exportSheetContent');return e&&e.innerText.length>=0&&!/preparing/i.test(e.innerText)},null,{timeout:90000});
  await p.waitForTimeout(f==='md'||f==='zip'?500:6000);
  const sheet=await p.evaluate(()=>{const e=document.getElementById('exportSheetContent');return {t:e.innerText.length,imgs:e.querySelectorAll('img[data-export-diagram]').length,svg:e.querySelectorAll('svg').length}});
  if(n==='Heavy'&&(f==='pdf'||f==='docx'||f==='png'))ok(tag+' diagrams as images',sheet.imgs>=3,JSON.stringify(sheet));
  if(f==='pdf'){ok(tag+' preview nonempty',n==='Empty'||sheet.t>0,JSON.stringify(sheet))}
  else{
   await p.locator('#confirmExportSaveBtn').click({timeout:8000});
   await p.waitForFunction(()=>window.__dl.length>0,null,{timeout:90000});
   const d0=await p.evaluate(async()=>{const x=window.__dl[0];const b=new Uint8Array(await x.blob.arrayBuffer());return {name:x.name,size:x.size,head:Array.from(b.slice(0,8)),text:new TextDecoder().decode(b.slice(0,400))}});
   const sig={png:[137,80,78,71],zip:[80,75],docx:null,md:null}[f];
   const sigok=!sig||sig.every((v,i)=>d0.head[i]===v);
   ok(tag+' file ok',d0.size>(n==='Empty'?0:50)&&sigok,`${d0.name} ${d0.size}`);
   if(f==='docx'&&n==='Heavy'){ok(tag+' mhtml structure',/MIME-Version/i.test(d0.text)&&/multipart\/related/.test(d0.text)&&/\.doc$/.test(d0.name),d0.name)}
  }
 }catch(e){ok(tag,false,e.message.split('\n')[0])}
 await p.keyboard.press('Escape'); await p.locator('#closeExportPreviewBtn').click({timeout:1500}).catch(()=>{}); await p.waitForTimeout(300);
}
ok('no uncaught page/console errors',errs.length===0,errs.slice(0,5).join(' | '));
const f=R.filter(r=>r[0]==='FAIL');
console.log('SUMMARY',f.length,'failed of',R.length);process.exitCode=f.length?1:0;
await br.close();
