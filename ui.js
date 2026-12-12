/* CoreLink v12 UI helpers: device avatar, sidebar status, date separators, grouped bubbles, shortcuts. Purely visual; no app logic. */
(function(){
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const ICO=p=>'<svg class="i '+p[0]+'" viewBox="0 0 24 24" aria-hidden="true">'+p[1]+'</svg>';

/* send button becomes an icon */
const bs=$('#bSend');
if(bs){bs.setAttribute('aria-label','Send message');bs.title='Send (Enter)';bs.innerHTML=ICO(['','<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>'])}
const mic=document.querySelector('.bar button[title="Voice note"]');if(mic)mic.setAttribute('aria-label','Voice note');

/* avatar on the device page (phone when this is the PC, PC when this is the phone) */
const live=$('.live');
if(live&&!live.querySelector('.avatar')){
  const a=document.createElement('div');a.className='avatar';a.setAttribute('aria-hidden','true');
  a.innerHTML=ICO(['ph','<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>'])+ICO(['pc','<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16v4"/>']);
  live.prepend(a);
}

/* sidebar: live connection card + shortcut hints */
const nav=$('nav');
if(nav&&!nav.querySelector('.sbstat')){
  const s=document.createElement('div');s.className='sbstat';s.setAttribute('role','status');
  s.innerHTML='<i class="dot"></i><div><b></b><small></small></div>';nav.appendChild(s);
  const nb=s.querySelector('b'),ns=s.querySelector('small');
  const sync=()=>{const t=$('#otherTitle'),st=$('#stat');nb.textContent=(t&&t.textContent&&t.textContent!=='Device'?t.textContent:'Other device');ns.textContent=(st&&st.textContent)||''};
  const mo=new MutationObserver(sync);
  ['#otherTitle','#stat'].forEach(q=>{const e=$(q);e&&mo.observe(e,{childList:true,characterData:true,subtree:true})});sync();
}
$$('nav button[data-t]').forEach((b,i)=>{b.title=(b.textContent||'').trim()+' (Alt+'+(i+1)+')';if(!b.querySelector('.kbd')){const k=document.createElement('em');k.className='kbd';k.textContent='Alt '+(i+1);b.appendChild(k)}});

/* chat: date separators and grouped bubbles */
const box=$('#msgs');
if(box){
  const same=(a,b)=>a.toDateString()===b.toDateString();
  const label=ts=>{const d=new Date(ts),t=new Date(),y=new Date(t-864e5);
    return same(d,t)?'Today':same(d,y)?'Yesterday':d.toLocaleDateString([],{weekday:'short',day:'numeric',month:'short',year:d.getFullYear()===t.getFullYear()?undefined:'numeric'})};
  let busy=false;
  const obs=new MutationObserver(deco);
  function deco(){
    if(busy)return;busy=true;obs.disconnect();
    try{
      const stick=box.scrollHeight-box.scrollTop-box.clientHeight<160,q=($('#qs')||{}).value;
      $$('#msgs .dsep').forEach(e=>e.remove());
      let prev=null;
      $$('#msgs .m').forEach(m=>{
        const ts=+m.dataset.ts||0,day=ts?new Date(ts).toDateString():'',me=m.classList.contains('me');
        if(day&&(!prev||prev.day!==day)){const s=document.createElement('div');s.className='dsep';s.textContent=label(ts);if(q)s.style.display='none';box.insertBefore(s,m)}
        m.classList.toggle('cont',!!(prev&&prev.me===me&&prev.day===day&&ts-prev.ts<3e5));
        prev={me,day,ts};
      });
      if(stick)box.scrollTop=box.scrollHeight;
    }finally{busy=false;obs.observe(box,{childList:true})}
  }
  const qs=$('#qs');qs&&qs.addEventListener('input',()=>$$('#msgs .dsep').forEach(s=>s.style.display=qs.value?'none':''));
  deco();
}

/* keyboard: Alt+1/2/3 tabs, Ctrl/Cmd+K jump to the message box, Esc closes settings */
addEventListener('keydown',e=>{
  const app=$('#app');if(!app||app.classList.contains('hidden'))return;
  if(e.altKey&&!e.ctrlKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){const b=$$('nav button[data-t]')[+e.key-1];if(b){e.preventDefault();b.click()}}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();const c=$('nav button[data-t="chat"]');c&&c.click();const i=$('#cin');i&&i.focus()}
  else if(e.key==='Escape'){const s=$('#set');if(s&&!s.classList.contains('hidden'))$('#bSetDone').click()}
});
})();
