/* ==========================================================================
   JUGA · Animations (v9)
   Réglables une par une dans Réglages › Animations, enregistrées sur l'appareil :
   - écran de lancement
   - chiffres qui défilent (une seule fois, puis seulement quand la valeur change)
   - changement d'onglet (fondu + cartes en cascade)
   - lumière qui suit le curseur (ordinateur)
   - effets au survol (cartes et boutons)
   Remplace l'ancien counters.js, qui relançait les chiffres à chaque redessin.
   ========================================================================== */
(()=>{
'use strict';
const KEY='juga-motion';
const DEFAULT={mode:'auto',lancement:true,chiffres:true,onglets:true,curseur:true,survol:true};
const FX=['lancement','chiffres','onglets','curseur','survol'];
const root=document.documentElement;
function prefs(){
  let p={};
  try{p=JSON.parse(localStorage.getItem(KEY)||'null')||{};}catch(e){}
  if(!p.mode)p.mode=localStorage.getItem('fusiona-anim')==='on'?'on':'auto';
  return {...DEFAULT,...p};
}
function save(patch){localStorage.setItem(KEY,JSON.stringify({...prefs(),...patch}));updateControls();}
const motionOn=()=>root.dataset.motion==='on'&&!document.hidden;

/* ---------- Réglage global branché sur l'ancien système (data-motion) ---------- */
const baseUpdate=updateControls;
updateControls=function(){
  const p=prefs();
  forceMotion=p.mode==='on';
  baseUpdate();
  if(p.mode==='off'){root.dataset.motion='off';stopCounters();}
  for(const k of FX)root.dataset['fx'+k[0].toUpperCase()+k.slice(1)]=root.dataset.motion==='on'&&p[k]?'on':'off';
  if(root.dataset.fxChiffres!=='on')resetCounters();
};
$('motion-toggle').onclick=()=>{const p=prefs();save({mode:p.mode==='on'?'auto':'on'});toast(prefs().mode==='on'?'Animations activées':'Animations selon l’appareil');};

/* ======================================================================
   1. CHIFFRES QUI DÉFILENT
   La première fois qu'un chiffre s'affiche, il monte depuis zéro. Ensuite il ne
   bouge que si sa valeur change (de l'ancienne valeur vers la nouvelle).
   ====================================================================== */
const METRICS='#period-metrics .metric-value,#revenue-value,#goal-percent,#volume-total,#hour-total,#watch-balance,#kpis b,.stock-wheel strong,#overview-stock b,.hb>b,.big,#team-total,.preview-metric b,#preview-price,.sum b,.pc>b,.t2 td.r,#b-out .pr>b,#watch-list td:nth-child(n+2):nth-child(-n+5)>span,.dl-num,.dl-hero b,.dl-hello p>b,.dl-big,.tm-kpis b,.j9-kpis b';
const FORMAT=/^[+-]?\d+(?:,\d+)?(?:\s*(?:€|%|j)|\s*\/\s*\d+)?$/;
const main=document.querySelector('main');
const shown=new Map();      /* emplacement → dernier texte affiché */
const seen=new WeakMap();   /* nœud texte déjà traité */
const pending=new Map(),running=new Map();
let frame=0,queued=false;
const counting=()=>root.dataset.fxChiffres==='on'&&motionOn();
const num=t=>{const m=String(t||'').match(/[+-]?\d+(?:,\d+)?/);return m?Number(m[0].replace(',','.')):0;};
function slot(node,i){
  const page=node.closest('.pg');
  return (page?page.id:'')+'|'+(node.id||'')+'|'+(node.closest('[id]')?.id||'')+'|'+node.className+'|'+i;
}
function frameText(it,e){
  let first=true;
  return it.label.replace(/[+-]?\d+(?:,\d+)?/g,tok=>{
    const prec=(tok.split(',')[1]||'').length;
    const target=Number(tok.replace(',','.'));
    const from=first&&it.single?it.from:0;first=false;
    const v=(from+(target-from)*e).toFixed(prec).replace('.',',');
    return tok.startsWith('+')&&!v.startsWith('-')?'+'+v:v;
  });
}
function draw(now){
  frame=0;
  for(const [node,it] of running){
    if(!node.isConnected||node.firstChild!==it.text){running.delete(node);continue;}
    const t=counting()?Math.min(1,(now-it.start)/it.duration):1;
    const e=1-Math.pow(1-t,4);
    if(t>=1){
      it.text.data=it.label;running.delete(node);
      node.classList.remove('fx-counting');node.classList.add('fx-counted');
      setTimeout(()=>node.classList.remove('fx-counted'),600);
      if(node.closest('#p-dash'))playCounterTone();
      continue;
    }
    it.text.data=frameText(it,e);
  }
  if(running.size)frame=requestAnimationFrame(draw);
}
const visible='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const en of entries){
    const node=en.target,it=pending.get(node);
    if(!it||!en.isIntersecting)continue;
    visible.unobserve(node);pending.delete(node);
    if(!counting()||node.firstChild!==it.text)continue;
    shown.set(it.key,it.label);
    it.text.data=frameText(it,0);
    it.start=performance.now();running.set(node,it);node.classList.add('fx-counting');
  }
  if(running.size&&!frame)frame=requestAnimationFrame(draw);
}):null;
function resetCounters(){
  if(visible)visible.disconnect();pending.clear();
  for(const [node,it] of running)if(node.firstChild===it.text){it.text.data=it.label;node.classList.remove('fx-counting');}
  running.clear();cancelAnimationFrame(frame);frame=0;
}
function scan(){
  queued=false;
  if(!visible||!main)return;
  if(document.querySelector('#juga-intro[open],#auth:not(.off)'))return;
  const nodes=main.querySelectorAll('.pg.on :is('+METRICS+')');
  let i=0;
  for(const node of nodes){
    i++;
    const text=node.firstChild;
    if(!text||text.nodeType!==3||node.childNodes.length!==1||seen.get(node)===text)continue;
    seen.set(node,text);
    if(running.has(node)&&running.get(node).text!==text)running.delete(node);
    const label=text.data,key=slot(node,i),before=shown.get(key);
    const single=(label.match(/[+-]?\d+(?:,\d+)?/g)||[]).length===1;
    if(before===label||!counting()||!FORMAT.test(label)||!/[1-9]/.test(label)||(before!=null&&!single)){shown.set(key,label);continue;}
    const from=before!=null&&single?num(before):0;
    /* « shown » n'est mis à jour qu'au démarrage réel : si l'écran est redessiné
       entre-temps avec la même valeur, l'animation part quand même. */
    pending.set(node,{text,label,key,from,single,duration:before==null?1100:700});
    visible.observe(node);
  }
}
function schedule(){if(!queued){queued=true;queueMicrotask(scan);}}
if(main){
  new MutationObserver(recs=>{if(recs.some(r=>r.type==='attributes'||r.addedNodes.length&&!r.target.closest?.('svg,.probe-tip')))schedule();})
    .observe(main,{subtree:true,childList:true,characterData:false});
  for(const p of main.querySelectorAll('.pg'))new MutationObserver(schedule).observe(p,{attributes:true,attributeFilter:['class']});
}
$('auth')&&new MutationObserver(schedule).observe($('auth'),{attributes:true,attributeFilter:['class']});
$('juga-intro')?.addEventListener('close',schedule);
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetCounters();else schedule();});

/* ======================================================================
   2. CHANGEMENT D'ONGLET : la page arrive en fondu, ses cartes en cascade
   ====================================================================== */
const CASCADE='.hero,.card,.dl-grid>*,.tm-col,.td-layout>*,.stk-layout>*,.g2>*,.g3>*';
let lastPage=document.body.dataset.pg;
const baseGo=go;
go=function(page){
  const entering=page!==lastPage;
  const r=baseGo.apply(this,arguments);
  lastPage=document.body.dataset.pg;
  if(entering){const id='p-'+page+'|';for(const k of [...shown.keys()])if(k.startsWith(id))shown.delete(k);}
  if(entering&&root.dataset.fxOnglets==='on'&&motionOn()){
    const panel=$('p-'+page);
    if(panel){
      let i=0;
      for(const el of panel.querySelectorAll(CASCADE)){
        if(el.parentElement.closest('.card'))continue;
        if(i>12)break;
        el.style.setProperty('--fx-i',i++);el.classList.add('fx-rise');
      }
      panel.classList.remove('fx-in');void panel.offsetWidth;panel.classList.add('fx-in');
      clearTimeout(panel.fxT);
      panel.fxT=setTimeout(()=>{panel.classList.remove('fx-in');panel.querySelectorAll('.fx-rise').forEach(el=>el.classList.remove('fx-rise'));},1300);
    }
  }
  schedule();
  return r;
};

/* ======================================================================
   3. LUMIÈRE QUI SUIT LE CURSEUR + reflet sur la carte survolée
   ====================================================================== */
const glow=document.createElement('div');glow.id='fx-glow';glow.setAttribute('aria-hidden','true');document.body.prepend(glow);
let px=0,py=0,ptarget=null,praf=0;
function paintPointer(){
  praf=0;
  root.style.setProperty('--mx',px+'px');root.style.setProperty('--my',py+'px');
  const card=ptarget&&ptarget.closest&&ptarget.closest('.card,.it,.tm-task,.f');
  if(card){const b=card.getBoundingClientRect();card.style.setProperty('--cx',(px-b.left)+'px');card.style.setProperty('--cy',(py-b.top)+'px');}
}
addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||root.dataset.fxCurseur!=='on')return;
  px=e.clientX;py=e.clientY;ptarget=e.target;
  if(!praf)praf=requestAnimationFrame(paintPointer);
  root.classList.add('fx-pointer');
},{passive:true});
document.addEventListener('pointerleave',()=>root.classList.remove('fx-pointer'));

/* ======================================================================
   4. RÉGLAGES › ANIMATIONS
   ====================================================================== */
const before=window.jugaSettingsTab;
window.jugaSettingsTab=(tab,panel,api)=>{
  if(before)before(tab,panel,api);
  if(tab!=='motion')return;
  const {row,seg,toggle,render}=api;
  const p=prefs();
  const set=patch=>{save(patch);render();};
  panel.append(row('Animations','« Selon l’appareil » coupe tout si le téléphone demande de réduire les animations.',seg([['auto','Selon l’appareil'],['on','Toujours'],['off','Aucune']],p.mode,v=>set({mode:v})),true));
  if(p.mode==='auto'&&root.dataset.motion!=='on'){
    const n=document.createElement('p');n.className='set-note';n.textContent='Ton appareil demande de réduire les animations : elles sont coupées. Choisis « Toujours » pour les garder.';panel.append(n);
  }
  if(p.mode==='off')return;
  const items=[
    ['lancement','Écran de lancement','Le logo Juga à l’ouverture de l’app (une fois par session).'],
    ['chiffres','Chiffres qui défilent','Les montants montent jusqu’à leur valeur quand tu ouvres un onglet ou quand ils changent. Jamais en boucle.'],
    ['onglets','Changement d’onglet','La page arrive en fondu et ses cartes apparaissent en cascade.'],
    ['curseur','Lumière qui suit le curseur','Un halo discret derrière la souris et un reflet sur la carte survolée. Ordinateur uniquement.'],
    ['survol','Effets au survol','Les cartes se soulèvent légèrement, les boutons réagissent au clic.']
  ];
  for(const [k,t,h] of items)panel.append(row(t,h,toggle(!!p[k],v=>set({[k]:v}))));
  panel.append(row('Son des compteurs','Un petit son quand les chiffres du tableau de bord finissent de défiler.',toggle(counterSound,v=>{if(v!==counterSound)$('sound-toggle').click();render();})));
  const replay=document.createElement('button');replay.type='button';replay.className='btn s';replay.textContent='Revoir l’écran de lancement';
  replay.onclick=()=>{$('settings')?.close();playIntro();};
  panel.append(row('Aperçu','',replay));
};
/* Rejouer l'écran de lancement depuis les réglages */
function playIntro(){
  const intro=$('juga-intro');if(!intro||intro.open)return;
  if(window.jugaPlayIntro){window.jugaPlayIntro();return;}
  intro.classList.remove('jx-out');intro.showModal();
  const finish=()=>{intro.classList.add('jx-out');setTimeout(()=>{if(intro.open)intro.close();intro.classList.remove('jx-out');},520);};
  const t=setTimeout(finish,1750);
  intro.querySelector('.jx-skip').onclick=()=>{clearTimeout(t);finish();};
}

reducedMotion.addEventListener('change',()=>updateControls());
updateControls();
schedule();
})();
