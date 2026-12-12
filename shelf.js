// CoreLink shelf: each device shares files/folders once, the other device browses them live and pulls what it wants.
(()=>{
const mine=new Map(),theirs=[];let cur='',q='',shared=false;
const css=document.createElement('style');css.textContent=`
#shelf{border:1px solid var(--ln);border-radius:var(--r);padding:14px;margin:10px 0;background:var(--s1)}
#shelf h3{margin:0 0 2px;font-size:15px}#shelf .row{gap:8px;flex-wrap:wrap;margin:8px 0}
#shl{display:flex;flex-direction:column;gap:2px;max-height:46vh;overflow:auto;margin-top:6px}
.shi{display:flex;align-items:center;gap:10px;padding:7px 6px;border-radius:8px;cursor:pointer}
.shi:hover{background:color-mix(in srgb,var(--a1) 10%,transparent)}
.shi .ic{width:38px;height:38px;border-radius:8px;display:grid;place-items:center;background:color-mix(in srgb,var(--a1) 14%,transparent);font-size:18px;flex:none;overflow:hidden}
.shi .ic img{width:100%;height:100%;object-fit:cover}
.shi .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.shi .mut{font-size:12px;flex:none}.crumb{font-size:13px;margin:4px 0}.crumb a{color:var(--a1);cursor:pointer}`;
document.head.appendChild(css);
const box=document.createElement('div');box.id='shelf';
box.innerHTML=`<h3>Shared files</h3><div class="mut" id="shs">Share a few files or a whole folder from this device. The other device can then look through them and pull what it needs, without you sending anything.</div>
<div class="row"><button id="shMine" class="sec">Share from this device</button><button id="shLook">Look at <span id="shWho">their</span> files</button><button id="shStop" class="sec hidden">Stop sharing</button></div>
<input type="file" id="shF" multiple hidden><input type="file" id="shD" webkitdirectory multiple hidden>
<div class="crumb" id="shc"></div><input type="text" id="shq" placeholder="Search their files" class="hidden"><div id="shl"></div>`;
const hook=()=>{const p=document.querySelector('#p-files');if(!p||p.querySelector('#shelf'))return;p.insertBefore(box,p.firstChild)};
const who=()=>typeof N==='function'?N():'Other device';
const ext=n=>(n.split('.').pop()||'').toLowerCase();
const isImg=n=>/^(jpe?g|png|gif|webp|bmp|avif)$/.test(ext(n));
const icon=n=>isImg(n)?'🖼':/^(mp4|mkv|mov|webm|avi)$/.test(ext(n))?'🎞':/^(mp3|wav|m4a|ogg|flac)$/.test(ext(n))?'🎵':/^(pdf)$/.test(ext(n))?'📕':/^(zip|rar|7z)$/.test(ext(n))?'🗜':'📄';
const $s=s=>box.querySelector(s);
function add(file,path){const id=Math.random().toString(36).slice(2,10);mine.set(id,{file,id,n:file.name,s:file.size,y:file.type,p:path||file.webkitRelativePath||file.name});}
async function walk(h,pre,out){for await(const [n,e] of h.entries()){if(out.length>5000)return;if(e.kind==='file'){try{const f=await e.getFile();f._p=pre+n;out.push(f)}catch{}}else await walk(e,pre+n+'/',out)}}
async function shareDir(){
  if(window.showDirectoryPicker){try{const h=await showDirectoryPicker({mode:'read'}),out=[];toast('Reading folder…');await walk(h,h.name+'/',out);out.forEach(f=>add(f,f._p));return pushList()}catch(e){if(e.name==='AbortError')return}}
  $s('#shD').click();
}
function items(){return[...mine.values()].map(({id,n,s,y,p})=>({id,n,s,y,p}))}
function pushList(){
  shared=mine.size>0;$s('#shStop').classList.toggle('hidden',!shared);
  $s('#shs').textContent=shared?`Sharing ${mine.size} file${mine.size>1?'s':''} with ${who()}. They can browse and download them any time while both devices are online.`:'Nothing shared from this device yet.';
  if(!conn||!conn.open)return;const l=items();send({t:'sh_start',n:l.length},1);
  for(let i=0;i<l.length;i+=150)send({t:'sh_list',l:l.slice(i,i+150)},1);send({t:'sh_end'},1);
}
async function thumb(id){const m=mine.get(id);if(!m||!isImg(m.n)||m.s>25e6)return;try{const b=await createImageBitmap(m.file),k=Math.min(1,96/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=b.width*k;c.height=b.height*k;c.getContext('2d').drawImage(b,0,0,c.width,c.height);send({t:'sh_th',id,d:c.toDataURL('image/jpeg',.6)},1)}catch{}}
const fmtS=n=>typeof fmt==='function'?fmt(n):n+' B';
const th={};
function paint(){
  const l=$s('#shl'),f=q.toLowerCase();l.innerHTML='';
  const c=$s('#shc'),parts=cur?cur.split('/'):[];c.innerHTML='';
  if(theirs.length){const r=document.createElement('a');r.textContent=who()+' files';r.onclick=()=>{cur='';paint()};c.append(r);let acc='';parts.forEach(p=>{acc+=(acc?'/':'')+p;const a=document.createElement('a'),t=acc;a.textContent=p;a.onclick=()=>{cur=t;paint()};c.append(' / ',a)})}
  const dirs=new Set(),files=[];
  theirs.forEach(i=>{if(f){if(i.n.toLowerCase().includes(f))files.push(i);return}
    const p=i.p||i.n;if(cur&&!p.startsWith(cur+'/'))return;const rest=cur?p.slice(cur.length+1):p,k=rest.indexOf('/');if(k>-1)dirs.add(rest.slice(0,k));else files.push(i)});
  const row=(ic,name,meta,fn,thumbId)=>{const d=document.createElement('div');d.className='shi';d.innerHTML='<div class="ic"></div><div class="nm"></div><div class="mut"></div>';
    const I=d.children[0];if(thumbId&&th[thumbId]){const im=new Image();im.src=th[thumbId];I.append(im)}else I.textContent=ic;
    d.children[1].textContent=name;d.children[2].textContent=meta;d.onclick=fn;l.append(d);return d};
  [...dirs].sort().forEach(d=>row('📁',d,'',()=>{cur=(cur?cur+'/':'')+d;paint()}));
  files.sort((a,b)=>a.n.localeCompare(b.n)).forEach((i,k)=>{row(icon(i.n),i.n,fmtS(i.s),()=>{send({t:'sh_get',id:i.id});toast('Asked '+who()+' for '+i.n)},i.id);if(isImg(i.n)&&!th[i.id]&&k<40){th[i.id]='…';send({t:'sh_thumb',id:i.id},1)}});
  if(files.length>1&&!f){const b=document.createElement('button');b.className='sec';b.style.margin='8px 0';b.textContent='Get all '+files.length+' files here';b.onclick=()=>{files.forEach(i=>send({t:'sh_get',id:i.id},1));toast('Requested '+files.length+' files')};l.append(b)}
  if(!dirs.size&&!files.length)l.innerHTML='<div class="mut" style="padding:8px">Nothing here yet. Ask '+who()+' to tap “Share from this device”.</div>';
}
function msg(m){
  switch(m.t){
    case 'sh_req':pushList();break;
    case 'sh_start':theirs.length=0;break;
    case 'sh_list':theirs.push(...m.l);break;
    case 'sh_end':$s('#shq').classList.remove('hidden');paint();break;
    case 'sh_thumb':thumb(m.id);break;
    case 'sh_th':th[m.id]=m.d;if($s('#shl'))paint();break;
    case 'sh_get':{const e=mine.get(m.id);if(e)sendFile(e.file);break}
  }
}
const _o=onData;onData=function(m){if(m&&typeof m.t==='string'&&m.t.startsWith('sh_')){msg(m);return}_o(m)};
const _u=onUp;onUp=function(r){_u.apply(this,arguments);if(mine.size)setTimeout(pushList,400)};
const go=()=>{hook();$s('#shWho').textContent=who();
  $s('#shMine').onclick=()=>{const m=document.createElement('div');m.className='row';sheet('Share from this device','Pick what the other device may browse. It can only read what you pick here.',[['Some files',()=>$s('#shF').click()],['A whole folder',shareDir],['Cancel',()=>{},'sec']])};
  $s('#shF').onchange=e=>{[...e.target.files].forEach(f=>add(f));e.target.value='';pushList()};
  $s('#shD').onchange=e=>{[...e.target.files].forEach(f=>add(f));e.target.value='';pushList()};
  $s('#shLook').onclick=()=>{if(!send({t:'sh_req'}))return;cur='';theirs.length=0;$s('#shl').innerHTML='<div class="mut" style="padding:8px">Asking '+who()+'…</div>'};
  $s('#shStop').onclick=()=>{mine.clear();pushList()};
  $s('#shq').oninput=e=>{q=e.target.value;paint()};};
if(document.readyState!=='loading')go();else addEventListener('DOMContentLoaded',go);
})();
