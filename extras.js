/* CoreLink extras: data folder (streamed saves), speed/ETA, cancel, clipboard history, paste-to-send, voice notes, share target, PIN lock, light theme */
(function(G){
const ST=G.localStorage||{getItem(){return null},setItem(){}},J=(k,d)=>{try{return JSON.parse(ST.getItem(k))||d}catch{return d}};
const DLX=G.DLX={out:{},dir:null,dirName:'',clips:J('dlx_clips',[])};
const fm=b=>b<1024?b+' B':b<1048576?(b/1024).toFixed(1)+' KB':b<1073741824?(b/1048576).toFixed(1)+' MB':(b/1073741824).toFixed(2)+' GB';
DLX.dur=s=>{s=Math.max(0,Math.round(s));return s>=3600?Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m':s>=60?Math.floor(s/60)+'m '+s%60+'s':s+'s'};
DLX.eta=(done,size,t0,now=Date.now())=>{const el=Math.max(.2,(now-t0)/1000),sp=done/el;return fm(Math.round(sp))+'/s'+(size>done&&sp>0?' · '+DLX.dur((size-done)/sp)+' left':'')};
DLX.safe=n=>String(n).replace(/[\\/:*?"<>|]/g,'_').slice(0,180)||'file';
DLX.addClip=t=>{if(!t)return;t=String(t).slice(0,20000);const o=DLX.clips.find(c=>c.t===t),pin=o&&o.pin;DLX.clips=DLX.clips.filter(c=>c.t!==t);DLX.clips.unshift({t,pin:!!pin,ts:Date.now()});let n=0;DLX.clips=DLX.clips.filter(c=>c.pin||++n<=20);ST.setItem('dlx_clips',JSON.stringify(DLX.clips))};
DLX.pin=t=>{const c=DLX.clips.find(x=>x.t===t);if(c){c.pin=!c.pin;ST.setItem('dlx_clips',JSON.stringify(DLX.clips))}};
DLX.hash=async p=>[...new Uint8Array(await G.crypto.subtle.digest('SHA-256',new TextEncoder().encode('dl:'+p)))].map(b=>b.toString(16).padStart(2,'0')).join('');

/* ---- multi-device (PC host keeps several phones connected; one is active) ---- */
DLX.did=ST.getItem('dlx_did')||(()=>{const d=Math.random().toString(36).slice(2,12);ST.setItem('dlx_did',d);return d})();
DLX.conns=new Map();DLX.known=J('dlx_known',{});DLX.rev=J('dlx_rev',[]);
const sv=()=>{ST.setItem('dlx_known',JSON.stringify(DLX.known));ST.setItem('dlx_rev',JSON.stringify(DLX.rev))};
const nm=c=>c.dn||'Device',sw=c=>{conn=c;if(typeof peerName!=='undefined')peerName=nm(c);typeof paintStat==='function'&&paintStat()};
DLX.revoked=d=>DLX.rev.some(r=>r.did===d);
DLX.reg=c=>{const o=DLX.conns.get(c.did);if(o&&o!==c&&o!==conn){try{o.close()}catch{}}DLX.conns.set(c.did,c);c.rx=Date.now();DLX.known[c.did]={n:c.dn,ts:Date.now()};sv()};
DLX.keep=(o,c)=>{const k=!!(o&&o.open&&o.did&&c.did&&o.did!==c.did);if(k)o.rx=Date.now();if(typeof peerName!=='undefined'&&c.dn)peerName=c.dn;return k};
DLX.gone=c=>{if(DLX.conns.get(c.did)===c)DLX.conns.delete(c.did)};
DLX.fallback=c=>{DLX.gone(c);const x=[...DLX.conns.values()].find(y=>y!==c&&y.open&&y.ok);if(!x)return false;sw(x);onUp(true);typeof toast==='function'&&toast('Switched to '+nm(x));return true};
DLX.bg=(c,m)=>{if(typeof role==='undefined'||role!=='host'||!c.ok||c===conn||!m)return false;c.rx=Date.now();
  if(m.t==='ping'){try{c.send({t:'pong',n:m.n})}catch{}return true}
  if(m.t==='hello'){c.dn=m.name||c.dn;if(DLX.known[c.did])DLX.known[c.did].n=c.dn;sv();return true}
  if(['chat','fstart','clip','alarm'].includes(m.t)){promote(c);sw(c);typeof toast==='function'&&toast('Switched to '+nm(c));onData(m)}
  return true};
DLX.switchTo=d=>{const c=DLX.conns.get(d);if(c&&c.open&&c!==conn){promote(c);sw(c)}};
DLX.revoke=d=>{if(!DLX.revoked(d))DLX.rev.push({did:d,n:(DLX.known[d]||{}).n||'Device'});delete DLX.known[d];sv();const c=DLX.conns.get(d);if(c){try{c.send({t:'deny'})}catch{}setTimeout(()=>{try{c.close()}catch{}},200)}};
DLX.allow=d=>{DLX.rev=DLX.rev.filter(r=>r.did!==d);sv()};
DLX.reset=()=>{DLX.conns.forEach(c=>{try{c.send({t:'deny'});setTimeout(()=>c.close(),200)}catch{}});key=rid(16);LS.set('dl_key',key);DLX.known={};sv();typeof showQR==='function'&&showQR()};
setInterval(()=>{DLX.conns.forEach(c=>{if(c===conn)return;if(!c.open||Date.now()-(c.rx||0)>25000){DLX.gone(c);try{c.close()}catch{}return}try{c.send({t:'ping',n:Date.now()})}catch{}})},2500);
if(typeof document==='undefined'||!document.body)return;
const $=s=>document.querySelector(s),tt=m=>typeof toast==='function'&&toast(m);
/* ---- storage folder: OPFS by default, a real PC folder when chosen ---- */
let _dbp=null;
function openDB(){if(_dbp)return _dbp;_dbp=new Promise(res=>{try{const q=indexedDB.open('dlx',2);
  q.onupgradeneeded=()=>{const db=q.result;if(!db.objectStoreNames.contains('k'))db.createObjectStore('k');if(!db.objectStoreNames.contains('queue'))db.createObjectStore('queue',{keyPath:'id',autoIncrement:true})};
  q.onsuccess=()=>res(q.result);q.onerror=()=>res(null)}catch{res(null)}});return _dbp}
const idb=(m,k,v)=>openDB().then(db=>new Promise(r=>{if(!db)return r(null);const s=db.transaction('k',m==='get'?'readonly':'readwrite').objectStore('k'),x=m==='get'?s.get(k):s.put(v,k);x.onsuccess=()=>r(x.result);x.onerror=()=>r(null)}));
const qAdd=file=>openDB().then(db=>new Promise(r=>{if(!db)return r(null);const tx=db.transaction('queue','readwrite');tx.objectStore('queue').add({file,name:file.webkitRelativePath||file.name,size:file.size,type:file.type,ts:Date.now()});tx.oncomplete=()=>r(1);tx.onerror=()=>r(null)}));
const qAll=()=>openDB().then(db=>new Promise(r=>{if(!db)return r([]);const q=db.transaction('queue').objectStore('queue').getAll();q.onsuccess=()=>r(q.result||[]);q.onerror=()=>r([])}));
const qDel=id=>openDB().then(db=>new Promise(r=>{if(!db)return r(null);const tx=db.transaction('queue','readwrite');tx.objectStore('queue').delete(id);tx.oncomplete=()=>r(1);tx.onerror=()=>r(null)}));
DLX.qAdd=qAdd;DLX.qAll=qAll;DLX.qDel=qDel;
async function initDir(){
  try{const h=await idb('get','dir');if(h&&await h.queryPermission({mode:'readwrite'})==='granted'){DLX.dir=await h.getDirectoryHandle('CoreLink',{create:true});DLX.dirName=h.name+'/CoreLink';return}}catch{}
  try{const r=await navigator.storage.getDirectory();DLX.dir=await r.getDirectoryHandle('CoreLink',{create:true});DLX.dirName='CoreLink (app storage)'}catch{DLX.dir=null}}
DLX.pick=async()=>{try{const h=await showDirectoryPicker({mode:'readwrite'});await idb('set','dir',h);DLX.dir=await h.getDirectoryHandle('CoreLink',{create:true});DLX.dirName=h.name+'/CoreLink';tt('Saving to '+DLX.dirName)}catch(e){if(e&&e.name!=='AbortError')tt('Folder access is not available here')}paint()};
DLX.regrant=async()=>{try{const h=await idb('get','dir');if(h&&await h.requestPermission({mode:'readwrite'})==='granted')await initDir()}catch{}paint()};
/* ---- transfers: stream to disk, speed/ETA, cancel ---- */
const _at=addTransfer;addTransfer=function(n,s,snd){const r=_at(n,s,snd),b=document.createElement('button');b.className='sec';b.textContent='✕ Cancel';b.style.cssText='padding:4px 10px;font-size:.75rem;margin-top:6px';b.onclick=()=>{r.cancelled=1;b.remove();r.st.textContent='Cancelled';if(r.id)send({t:'fcancel',id:r.id},1)};r.el.appendChild(b);r.cb=b;return r};
function done(f,fh,extra){f.row.cb&&f.row.cb.remove();f.row.bar.value=1;f.row.st.textContent='';fh.getFile().then(file=>{window.histSave&&histSave(f.name,f.size,f.type,'in',file,f.row);const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=f.name;a.textContent='⬇ Save '+f.name;f.row.st.append('Saved to '+DLX.dirName+' ✓ · ',a);if((f.type||'').startsWith('image/')){const i=new Image();i.src=u;f.row.el.appendChild(i)}else if((f.type||'').startsWith('audio/')){const au=document.createElement('audio');au.controls=1;au.src=u;f.row.el.appendChild(au)}});typeof notify==='function'&&notify('Received '+f.name)}
const _od=onData;onData=function(m){
  if(m&&m.t==='fcancel'){const r=DLX.out[m.id];if(r){r.cancelled=1;r.st.textContent='Cancelled by other device'}const f=incoming[m.id];if(f){delete incoming[m.id];f.w&&f.w.abort().catch(()=>{});f.row.st.textContent='Cancelled by other device';f.row.cb&&f.row.cb.remove()}return}
  if(m&&m.t==='fstart'&&DLX.dir){_od(m);const f=incoming[m.id];if(f){f.row.id=m.id;f.wq=DLX.dir.getFileHandle(Date.now().toString(36)+'_'+DLX.safe(m.name),{create:true}).then(async h=>{f.fh=h;f.w=await h.createWritable()}).catch(e=>{f.err=e})}return}
  if(m&&m.t==='chunk'){const f=incoming[m.id];if(f&&f.wq){if(f.row.cancelled){delete incoming[m.id];send({t:'fcancel',id:m.id},1);f.wq.then(()=>f.w&&f.w.abort()).catch(()=>{});return}
    f.wq=f.wq.then(()=>f.w&&f.w.write(m.d));f.got+=m.d.byteLength;f.row.bar.value=f.size?f.got/f.size:1;f.row.st.textContent=DLX.eta(f.got,f.size,f.t0);return}}
  if(m&&m.t==='fend'){const f=incoming[m.id];if(f&&f.wq){delete incoming[m.id];f.wq.then(()=>{if(f.err||!f.w)throw f.err||0;return f.w.close()}).then(()=>done(f,f.fh)).catch(()=>{f.row.st.textContent='Could not save file to the folder'});return}}
  return _od(m)};
/* ---- offline send queue: files/photos/folders queued when offline, auto-sent (in order) once reconnected, survives reload ---- */
DLX.renderQueue=async()=>{
  const trs=$('#trs');if(!trs)return;
  let q=$('#dlxq');if(!q){q=document.createElement('div');q.id='dlxq';q.style.cssText='display:flex;flex-direction:column;gap:8px;margin-bottom:4px';trs.parentNode.insertBefore(q,trs)}
  const items=await qAll();q.innerHTML='';
  items.forEach(it=>{const row=document.createElement('div');row.className='tr';
    row.innerHTML='<div>⏳ '+esc(it.name)+' ('+fm(it.size)+')</div><div class="mut">Queued · will send automatically when '+(typeof N==='function'?esc(N()):'the other device')+' is online</div>';
    const x=document.createElement('button');x.className='sec';x.textContent='✕ Remove';x.style.cssText='align-self:flex-start;padding:4px 10px;font-size:.75rem';
    x.onclick=async()=>{await qDel(it.id);DLX.renderQueue()};row.appendChild(x);q.appendChild(row)});
};
DLX.flushQueue=async()=>{const items=await qAll();if(!items.length)return;tt('Sending '+items.length+' queued item'+(items.length>1?'s':'')+'…');
  for(const it of items){if(!(typeof conn!=='undefined'&&conn&&conn.open))break;try{await sendFile(new File([it.file],it.name,{type:(it.file&&it.file.type)||it.type||''}))}catch{break}await qDel(it.id)}
  DLX.renderQueue()};
if(typeof sendFiles==='function'){const _sendFiles=sendFiles;
  sendFiles=async function(l){l=[...l];
    if(!(typeof conn!=='undefined'&&conn&&conn.open)){for(const f of l)await qAdd(f);DLX.renderQueue();tt(l.length>1?l.length+' files queued · will send when online':'Queued · will send when online');return}
    return _sendFiles(l)};}
if(typeof onUp==='function'){const _onUp=onUp;onUp=function(rep){_onUp(rep);DLX.flushQueue()}}
DLX.renderQueue();
if(typeof clipIn==='function'){const _ci=clipIn;clipIn=function(t){DLX.addClip(t);return _ci.apply(this,arguments)}}
if(typeof clipOut==='function'){const _co=clipOut;clipOut=async function(){await _co.apply(this,arguments);if(typeof lastClip==='string')DLX.addClip(lastClip)}}
/* ---- paste-to-send ---- */
document.addEventListener('paste',e=>{const fl=[...(e.clipboardData&&e.clipboardData.files||[])];if(!fl.length)return;e.preventDefault();const named=fl.map(f=>f.name&&f.name!=='image.png'?f:new File([f],'pasted-'+Date.now()+'.png',{type:f.type}));if(typeof sendFiles==='function')sendFiles(named);else named.forEach(f=>sendFile(f))});
/* ---- voice notes ---- */
let rec=null;const mic=document.createElement('button');mic.className='sec';mic.innerHTML='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>';mic.title='Voice note';
mic.onclick=async()=>{if(rec){rec.stop();return}try{const s=await navigator.mediaDevices.getUserMedia({audio:true}),ch=[];rec=new MediaRecorder(s);rec.ondataavailable=e=>ch.push(e.data);rec.onstop=()=>{s.getTracks().forEach(t=>t.stop());const b=new Blob(ch,{type:rec.mimeType||'audio/webm'});rec=null;mic.innerHTML='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3"/></svg>';mic.classList.remove('bad');const f=new File([b],'voice-'+Date.now()+'.webm',{type:b.type});if(typeof sendFiles==='function')sendFiles([f]);else sendFile(f)};rec.start();mic.textContent='Stop';mic.classList.add('bad')}catch{tt('Microphone is not available')}};
const bs=$('#bSend');bs&&bs.parentNode.insertBefore(mic,bs);
/* ---- share target: ?text= &url= &title= ---- */
const q=new URLSearchParams(location.search),sh=[q.get('title'),q.get('text'),q.get('url')].filter(Boolean).join('\n');
if(sh){let n=0;const iv=setInterval(()=>{if(typeof conn!=='undefined'&&conn&&conn.open){clearInterval(iv);sendChat(sh);history.replaceState(null,'',location.pathname)}else if(++n>40){clearInterval(iv);const c=$('#cin');c&&(c.value=sh);history.replaceState(null,'',location.pathname)}},500)}
/* ---- light theme ---- */
const st=document.createElement('style');st.textContent='html.dlx-light body{--bg:#f4efe6;--fg:#201c16;--mut:#6b6355;--s1:#ffffffaa;--s2:#0000001a;--ln:#0000001f;--pop:#fff;--hdr:#ffffffd9;--link:#a04a08}html.dlx-light #aurora i{opacity:.18}.dlxm{position:fixed;inset:0;z-index:30;background:#0008;display:flex;align-items:center;justify-content:center;padding:14px}.dlxm .card{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:var(--pop)}.dlxm h3{margin:14px 0 6px;font-size:1rem}.dlxc{display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px dashed var(--ln)}.dlxc span{flex:1;word-break:break-word;font-size:.88rem;max-height:3.2em;overflow:hidden}.dlxc button{padding:4px 9px;font-size:.78rem}#dlxLock{position:fixed;inset:0;z-index:99;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px}';document.head.appendChild(st);
const setLight=on=>{document.documentElement.classList.toggle('dlx-light',on);ST.setItem('dlx_light',on?'1':'0')};setLight(ST.getItem('dlx_light')==='1');
/* ---- PIN lock ---- */
function lock(){if(!ST.getItem('dlx_pin')||$('#dlxLock'))return;const d=document.createElement('div');d.id='dlxLock';d.innerHTML='<div style="font-size:1.3rem;font-weight:600">Enter your PIN</div><input type="password" inputmode="numeric" id="dlxp" style="max-width:200px;text-align:center" autocomplete="off"><div class="mut" id="dlxe"></div>';document.body.appendChild(d);const i=$('#dlxp');i.focus();i.oninput=async()=>{if(await DLX.hash(i.value)===ST.getItem('dlx_pin'))d.remove();else if(i.value.length>=8){$('#dlxe').textContent='Wrong PIN';i.value=''}}}
let hid=0;document.addEventListener('visibilitychange',()=>{if(document.hidden)hid=Date.now();else if(hid&&Date.now()-hid>60000)lock()});lock();
/* ---- "More" panel ---- */
const fb=document.createElement('button');fb.innerHTML='<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18.5" cy="12" r="1.5"/></svg>';fb.className='sec fab';fb.setAttribute('aria-label','More');fb.title='Clipboard, storage, security';fb.style.cssText='position:fixed;right:calc(env(safe-area-inset-right) + 60px);top:calc(env(safe-area-inset-top) + 8px);z-index:14;width:42px;height:42px;padding:0;border-radius:50%';document.body.appendChild(fb);
const pn=document.createElement('div');pn.className='dlxm';pn.style.display='none';pn.innerHTML='<div class="card"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h2 style="margin:0;font-size:1.2rem">More</h2><button id="dlxX">Done</button></div><div id="dlxb"></div></div>';document.body.appendChild(pn);
$('#dlxX').onclick=()=>pn.style.display='none';pn.onclick=e=>{if(e.target===pn)pn.style.display='none'};fb.onclick=()=>{pn.style.display='flex';paint()};
async function paint(){const b=$('#dlxb');if(!b)return;
  b.innerHTML='<h3>Devices</h3><div id="dlxv"></div><h3>Data folder</h3><div class="mut" id="dlxd"></div><div class="row" style="margin-top:6px"><button class="sec" id="dlxP">Choose folder on this device</button><button class="sec hidden" id="dlxR">Reconnect folder</button></div><div id="dlxf" style="margin-top:6px"></div><h3>Clipboard history</h3><input type="text" id="dlxs" placeholder="Search clips"><div id="dlxl"></div><h3>Look &amp; security</h3><div class="row"><button class="sec" id="dlxT">Toggle light / dark</button><button class="sec" id="dlxK">Set / change PIN</button><button class="sec" id="dlxN">Remove PIN</button></div>';

  const dv=$('#dlxv');if(typeof role!=='undefined'&&role==='host'){const ids=new Set([...Object.keys(DLX.known),...DLX.conns.keys()]);
    const row=(n,st,btns)=>{const r=document.createElement('div');r.className='dlxc';const s=document.createElement('span');s.textContent=n+' · '+st;r.appendChild(s);btns.forEach(([l,f])=>{const b=document.createElement('button');b.className='sec';b.textContent=l;b.onclick=()=>{f();setTimeout(paint,300)};r.appendChild(b)});dv.appendChild(r)};
    ids.forEach(d=>{const c=DLX.conns.get(d),on=c&&c.open,nme=(DLX.known[d]||{}).n||(c&&nm(c))||'Device';row((on?'Online · ':'')+nme,on?(c===conn?'active':'connected'):'offline',[...(on&&c!==conn?[['Switch',()=>DLX.switchTo(d)]]:[]),['Revoke',()=>DLX.revoke(d)]])});
    if(!ids.size)dv.innerHTML='<div class="mut">No devices yet.</div>';
    DLX.rev.forEach(r=>row('Blocked · '+r.n,'revoked',[['Allow again',()=>DLX.allow(r.did)]]));
    const ar=document.createElement('div');ar.className='row';ar.style.marginTop='6px';const add=document.createElement('button');add.className='sec';add.textContent='Add device (show QR)';add.onclick=()=>{pn.style.display='none';const q=$('#bQR');q&&q.click()};const rs=document.createElement('button');rs.className='sec';rs.textContent='🔑 New pairing code';rs.onclick=()=>{if(confirm('This disconnects every device. They must scan the new QR code to pair again. Continue?')){DLX.reset();paint()}};ar.append(add);dv.appendChild(ar);
    const n=document.createElement('div');n.className='mut';n.style.marginTop='4px';n.textContent='Messages and files go to the active device. A standby device that sends you a message becomes active automatically.';dv.appendChild(n)}
  else dv.innerHTML='<div class="mut">This device connects to your PC. Manage all devices from the PC version.</div>';
  $('#dlxd').textContent='Received files and voice notes are saved to: '+(DLX.dirName||'nowhere (storage unavailable)')+(G.showDirectoryPicker?'':'. Phones keep this in private app storage; use Save to export a file.');
  $('#dlxP').onclick=DLX.pick;if(!G.showDirectoryPicker)$('#dlxP').classList.add('hidden');
  try{const h=await idb('get','dir');if(h&&!DLX.dirName.startsWith(h.name)){$('#dlxR').classList.remove('hidden');$('#dlxR').onclick=DLX.regrant}}catch{}
  try{const fl=$('#dlxf');for await(const[n,h]of DLX.dir.entries()){const r=document.createElement('div');r.className='dlxc';const s=document.createElement('span');s.textContent=n.replace(/^[a-z0-9]+_/,'');const a=document.createElement('button');a.className='sec';a.textContent='Use';a.onclick=async()=>{const f=await h.getFile(),l=document.createElement('a');l.href=URL.createObjectURL(f);l.download=s.textContent;l.click()};const x=document.createElement('button');x.className='sec';x.textContent='Delete';x.onclick=async()=>{await DLX.dir.removeEntry(n);paint()};r.append(s,a,x);fl.appendChild(r)}}catch{}
  const lst=()=>{const k=$('#dlxs').value.toLowerCase(),l=$('#dlxl');l.innerHTML='';const cs=DLX.clips.filter(c=>c.t.toLowerCase().includes(k)).sort((a,b)=>b.pin-a.pin);if(!cs.length)l.innerHTML='<div class="mut">Nothing here yet. Clips you send or receive show up here.</div>';cs.forEach(c=>{const r=document.createElement('div');r.className='dlxc';const s=document.createElement('span');s.textContent=c.t;const cp=document.createElement('button');cp.className='sec';cp.textContent='Copy';cp.onclick=()=>{navigator.clipboard.writeText(c.t);tt('Copied')};const p=document.createElement('button');p.className='sec';p.textContent=c.pin?'Unpin':'Pin';p.onclick=()=>{DLX.pin(c.t);lst()};r.append(s,cp,p);l.appendChild(r)})};
  $('#dlxs').oninput=lst;lst();
  $('#dlxT').onclick=()=>setLight(!document.documentElement.classList.contains('dlx-light'));
  $('#dlxK').onclick=async()=>{const p=prompt('New PIN (4-8 digits)');if(p&&/^\d{4,8}$/.test(p)){ST.setItem('dlx_pin',await DLX.hash(p));tt('PIN set')}else if(p)tt('Use 4 to 8 digits')};
  $('#dlxN').onclick=()=>{ST.setItem('dlx_pin','');tt('PIN removed')}}
initDir();
})(typeof window!=='undefined'?window:globalThis);
