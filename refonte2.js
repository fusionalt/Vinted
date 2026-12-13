/* ==========================================================================
   JUGA · Refonte (2) : Aujourd'hui, Expéditions, Budget, Messagerie,
   Planning, Tâches et apports.
   Ce fichier ne change pas les données : il réutilise les fonctions
   existantes (today, budget, chatDraw, renderPlanning, teamRender…)
   et réorganise leur affichage.
   ========================================================================== */
(()=>{
'use strict';
const DAY=864e5;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const btn=(txt,cls,fn)=>{const b=el('button',cls,txt);b.type='button';if(fn)b.onclick=fn;return b;};
const isoDay=d=>dayKey(d);
const fmtDay=(t,o)=>new Date(t).toLocaleDateString('fr-FR',o);
const fmtTime=t=>new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
const KIND_TONE=['achat','photos','expedition','autre'];
function thumb(a,cls='rf-thumb'){
  const t=el('span',cls);
  if(a&&a.photos&&a.photos[0]){const im=new Image();im.src=a.photos[0];im.alt='';im.loading='lazy';t.append(im);}
  else t.textContent=(a&&(a.marque||a.nom)||'?').trim().charAt(0).toUpperCase();
  return t;
}
function ring(done,total,size=76){
  const r=(size-10)/2,c=2*Math.PI*r,p=total?done/total:0;
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');
  svg.setAttribute('viewBox','0 0 '+size+' '+size);svg.setAttribute('width',size);svg.setAttribute('height',size);svg.setAttribute('aria-hidden','true');
  for(const [cls,len] of [['bg',c],['fg',c*p]]){
    const k=document.createElementNS(NS,'circle');k.setAttribute('cx',size/2);k.setAttribute('cy',size/2);k.setAttribute('r',r);
    k.setAttribute('class','rf-ring-'+cls);if(cls==='fg'&&!len)k.setAttribute('stroke-opacity','0');k.setAttribute('stroke-dasharray',len+' '+c);svg.append(k);
  }
  return svg;
}

/* ======================================================================
   1. AUJOURD'HUI · checklist du jour
   ====================================================================== */
function todayStore(){
  /* v9 : les cases cochées sont aussi enregistrées avec le budget, donc partagées entre téléphone et ordi */
  const ws=teamMember||'commun',key='juga-today:'+ws,bk='today_'+ws,date=isoDay(new Date());
  let s;try{s=JSON.parse(localStorage.getItem(key));}catch(e){s=null;}
  if(!s||s.date!==date)s={date,seen:{},checked:[]};
  const synced=!!(uid&&BLOADED),remote=synced?BUD[bk]:null;
  if(remote&&remote.date===date){
    for(const [k,v] of Object.entries(remote.seen||{}))if(!s.seen[k])s.seen[k]={...v,sub:''};
    s.checked=[...new Set(remote.checked||[])];
  }
  return {s,save:()=>{
    try{localStorage.setItem(key,JSON.stringify(s));}catch(e){}
    if(!synced)return;
    const seen={};for(const [k,v] of Object.entries(s.seen))seen[k]={label:v.label,sec:v.sec};
    const next={date:s.date,seen,checked:s.checked.slice().sort()};
    if(JSON.stringify(next)!==JSON.stringify(BUD[bk]||null)){BUD[bk]=next;bsave();}
  }};
}
function todayTasks(){
  const d=workspaceStock(),now=Date.now(),age=a=>Math.floor((now-a.ajout)/DAY),out=[];
  if(typeof colisState==='function'){
    d.filter(a=>colisOf(a)).map(a=>({a,st:colisState(a,now)})).filter(r=>r.st.key==='todo').sort((x,y)=>x.st.due-y.st.due)
      .forEach(({a,st})=>out.push({sec:'colis',key:'colis:'+a.id,a,sub:colisLeft(st.left),bad:st.late,act:'Fiche colis',fn:()=>openColis(a.id)}));
  }
  d.filter(a=>a.statut==='Réservé'&&a.reserve&&now-a.reserve>3*DAY)
    .forEach(a=>out.push({sec:'resa',key:'resa:'+a.id,a,sub:'Réservé depuis '+Math.floor((now-a.reserve)/DAY)+' j',auto:true,act:'Remettre en vente',fn:()=>{res(a.id);today();}}));
  d.filter(a=>a.statut==='En vente'&&age(a)>=DORM&&!a.majVinted&&!(a.baisseAuto&&now-a.baisseAuto<DORM*DAY)).sort((x,y)=>x.ajout-y.ajout).forEach(a=>{
    const np=Math.min(a.prix,Math.max(Math.round(a.prix*(1-DROP/100)),Math.ceil(cout(a))));
    if(np>=a.prix)out.push({sec:'prix',key:'prix:'+a.id,a,sub:age(a)+' j en vente · '+eur(a.prix)+' (déjà au prix plancher)',act:'Examiner',fn:()=>edit(a.id)});
    else out.push({sec:'prix',key:'prix:'+a.id,a,sub:age(a)+' j en vente · '+eur(a.prix)+' → '+eur(np),auto:true,act:'Baisser',fn:()=>{
      const D=Store.all(),x=D.find(y=>y.id===a.id);if(!x)return;x.prix=np;Store.set(D);toast('Prix baissé à '+eur(np));today();
    }});
  });
  d.filter(a=>a.statut!=='Vendu'&&a.majVinted).forEach(a=>out.push({sec:'vinted',key:'vinted:'+a.id+':'+a.prix,a,sub:'Nouveau prix : '+eur(a.prix)+(a.majVinted.avant?' (avant '+eur(a.majVinted.avant)+')':''),auto:true,act:'C’est fait sur Vinted',fn:()=>{
    const D=Store.all(),x=D.find(y=>y.id===a.id);if(!x)return;delete x.majVinted;Store.set(D);toast('Noté ✓');today();
  }}));
  d.filter(a=>a.statut!=='Vendu'&&!(a.photos&&a.photos.length))
    .forEach(a=>out.push({sec:'photos',key:'photos:'+a.id,a,sub:'Aucune photo',act:'Ajouter',fn:()=>edit(a.id)}));
  d.filter(a=>a.statut==='En stock')
    .forEach(a=>out.push({sec:'vente',key:'vente:'+a.id,a,sub:a.location||'En stock, pas encore en ligne',act:'Préparer la fiche',fn:()=>edit(a.id)}));
  return out;
}
const TODAY_SECS=[['colis','Colis à expédier','📦'],['vinted','Prix à changer sur Vinted','🔁'],['resa','Réservations à relancer','⏳'],['prix','Prix à baisser','↘'],['photos','Photos à préparer','📷'],['vente','À mettre en vente','🏷']];
const TODAY_PILL={colis:['colis à expédier','colis à expédier'],vinted:['prix à changer sur Vinted','prix à changer sur Vinted'],resa:['réservation à relancer','réservations à relancer'],prix:['prix à baisser','prix à baisser'],photos:['article sans photo','articles sans photo'],vente:['article à mettre en vente','articles à mettre en vente']};
const todayOpen=new Set();
function renderToday(){
  const o=$('t-out');if(!o)return;
  const {s,save}=todayStore(),tasks=todayTasks(),open=new Set(tasks.map(t=>t.key));
  for(const t of tasks)s.seen[t.key]={label:nm(t.a),sec:t.sec,sub:t.sub};
  s.checked=s.checked.filter(k=>s.seen[k]);
  save();
  const doneKeys=Object.keys(s.seen).filter(k=>!open.has(k)||s.checked.includes(k));
  const total=Object.keys(s.seen).length,done=doneKeys.length;
  o.replaceChildren();o.className='td-layout';
  const main=el('div','td-main'),side=el('aside','td-side');

  /* En-tête : anneau de progression */
  const head=el('section','card td-head');
  const rw=el('div','td-ring');rw.append(ring(done,total,84),el('b','',total?Math.round(done/total*100)+' %':'—'));
  const txt=el('div','td-head-txt');
  txt.append(el('small','',fmtDay(Date.now(),{weekday:'long',day:'numeric',month:'long'})));
  txt.append(el('h2','',!total?'Rien à faire aujourd’hui ✓':done===total?'Tout est fait, bravo ✓':(total-done)+' tâche'+(total-done>1?'s':'')+' à faire'));
  txt.append(el('p','',total?done+' sur '+total+' faites aujourd’hui. Coche une ligne quand c’est réglé : elle compte dans ta progression.':'Les colis, prix à baisser, photos et réservations apparaissent ici.'));
  const pills=el('div','td-pills');
  for(const [k,label,ico] of TODAY_SECS){const n=tasks.filter(t=>t.sec===k&&!s.checked.includes(t.key)).length;if(n){const p=el('span','td-pill td-'+k,ico+' '+n+' '+TODAY_PILL[k][n>1?1:0]);pills.append(p);}}
  txt.append(pills);head.append(rw,txt);main.append(head);

  /* Sections de la checklist */
  for(const [k,label,ico] of TODAY_SECS){
    const rows=tasks.filter(t=>t.sec===k);
    const doneHere=doneKeys.filter(key=>s.seen[key].sec===k&&!open.has(key));
    if(!rows.length&&!doneHere.length)continue;
    const card=el('section','card td-sec td-'+k);
    const h=el('h2','');h.append(el('span','td-ico',ico),document.createTextNode(label),el('small','',' · '+rows.filter(t=>!s.checked.includes(t.key)).length));
    card.append(h);
    const list=el('ul','td-list');
    const limit=todayOpen.has(k)?Infinity:5;
    rows.forEach((t,i)=>{
      const checked=s.checked.includes(t.key);
      const li=el('li','td-row'+(checked?' done':'')+(t.bad?' bad':''));if(i>=limit)li.hidden=true;
      const box=btn('','td-check',()=>{
        const at=s.checked.indexOf(t.key);if(at<0)s.checked.push(t.key);else s.checked.splice(at,1);save();renderToday();
      });
      box.setAttribute('aria-pressed',String(checked));box.setAttribute('aria-label',(checked?'Décocher ':'Cocher ')+nm(t.a));
      const info=el('div','td-info');
      const name=btn(nm(t.a),'td-name',()=>edit(t.a.id));
      info.append(name,el('small',t.bad?'bad':'',t.sub));
      const act=btn(t.act,'btn s'+(k==='colis'||k==='prix'?'':' p'),()=>{if(t.auto&&!s.checked.includes(t.key)){s.checked.push(t.key);save();}t.fn();});
      li.append(box,thumb(t.a),info,act);list.append(li);
    });
    for(const key of doneHere){
      const li=el('li','td-row done gone');
      const box=el('span','td-check');box.setAttribute('aria-hidden','true');
      const info=el('div','td-info');info.append(el('span','td-name',s.seen[key].label),el('small','','Réglé aujourd’hui'));
      li.append(box,el('span','rf-thumb','✓'),info);list.append(li);
    }
    card.append(list);
    if(rows.length>5){
      const more=btn(todayOpen.has(k)?'Réduire':'Voir les '+(rows.length-5)+' autres','td-more',()=>{todayOpen.has(k)?todayOpen.delete(k):todayOpen.add(k);renderToday();});
      card.append(more);
    }
    main.append(card);
  }
  if(!total){const v=el('div','card vide','Rien à faire : tout est à jour ✓');main.append(v);}

  /* Colonne de droite : agenda du jour */
  const ag=el('section','card td-agenda');
  const ah=el('div','td-side-head');ah.append(el('h2','','Agenda du jour'),btn('+ Événement','btn s p',()=>openEvent(isoDay(new Date()))));
  ag.append(ah);
  const todayKey=isoDay(new Date());
  const events=(BUD.events||[]).filter(inWorkspace).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  const todays=events.filter(e=>e.date===todayKey),next=events.find(e=>e.date>todayKey);
  if(!todays.length)ag.append(el('p','note','Rien de prévu aujourd’hui.'));
  for(const e of todays.length?todays:next?[next]:[]){
    const b=btn('','td-event',()=>openEvent(e.date,e.start,e));b.dataset.kind=String(planColors.indexOf(e.kind));colorEvent(b,e);
    const d=el('span','');d.append(el('strong','',e.title),el('small','',(e.date===todayKey?'':fmtDay(e.date+'T12:00',{weekday:'short',day:'numeric',month:'short'})+' · ')+e.kind+' · '+(e.member||'En commun')));
    b.append(el('time','',e.start),d);ag.append(b);
  }
  ag.append(btn('Ouvrir le planning →','td-link',()=>go('plan')));
  side.append(ag);

  /* Ce mois-ci */
  const nw=new Date(),V=workspaceStock().filter(a=>a.statut==='Vendu'&&a.vente&&new Date(a.vente).getMonth()===nw.getMonth()&&new Date(a.vente).getFullYear()===nw.getFullYear());
  const benef=V.reduce((t,a)=>t+a.vendu-cout(a),0),ob=goalGet();
  const left=new Date(nw.getFullYear(),nw.getMonth()+1,0).getDate()-nw.getDate();
  const m=el('section','card td-month');
  m.append(el('h2','','Ce mois-ci'));
  const big=el('strong','td-big',eur(benef));m.append(el('small','','Bénéfice'),big);
  if(ob){
    const bar=el('div','td-bar');const i=el('i');i.style.width=Math.max(0,Math.min(100,benef/ob*100))+'%';bar.append(i);
    m.append(bar,el('p','note',Math.round(Math.max(0,benef/ob*100))+' % de l’objectif ('+eur(ob)+') · '+(benef>=ob?'objectif atteint ✓':'il manque '+eur(ob-benef))));
  }else m.append(el('p','note','Pas d’objectif réglé. Tu peux en mettre un depuis le tableau de bord.'));
  const g=el('div','td-mini');
  g.append(el('span','',V.length+' vente'+(V.length>1?'s':'')),el('span','',left+' jour'+(left>1?'s':'')+' restant'+(left>1?'s':'')));
  m.append(g);side.append(m);

  o.append(main,side);
}
today=renderToday;
window.jugaTodayTasks=todayTasks;window.jugaTodayStore=todayStore;window.jugaThumb=thumb;

/* ======================================================================
   2. EXPÉDITIONS · couleurs d'urgence
   ====================================================================== */
if(typeof colisCard==='function'){
  const baseCard=colisCard;
  colisCard=function(a,opts){
    const card=baseCard(a,opts),st=colisState(a);
    if(!st)return card;
    let tone='calm',share=0;
    if(st.key==='todo'){
      const delay=colisDelay();share=Math.max(0,Math.min(1,1-st.left/delay));
      tone=st.late?'late':st.left<delay/2?'soon':'ok';
    }else tone=st.key==='livre'?'done':'transit';
    card.classList.add('u-'+tone);
    if(st.key==='todo'){
      const meter=el('div','colis-meter');meter.setAttribute('role','img');
      meter.setAttribute('aria-label',st.late?'Délai dépassé':'Délai consommé à '+Math.round(share*100)+' %');
      const i=el('i');i.style.width=Math.round(share*100)+'%';meter.append(i);
      const lbl=el('small','colis-meter-txt',st.late?'Délai dépassé · à déposer au plus vite':tone==='soon'?'Plus de la moitié du délai écoulée':'Dans les temps');
      card.querySelector('.colis-head')?.after(meter,lbl);
    }
    return card;
  };
  const basePage=colisPage;
  colisPage=function(){
    basePage();
    const list=$('colis-list');if(!list||list.querySelector('.colis-legend')||!list.querySelector('.colis-grid'))return;
    const lg=el('div','colis-legend');
    for(const [cls,t] of [['ok','Dans les temps'],['soon','Moins de la moitié du délai'],['late','En retard'],['transit','En transit'],['done','Livré']]){const s=el('span','lg-'+cls,t);lg.append(s);}
    list.prepend(lg);
  };
}

/* ======================================================================
   3. BUDGET · porte-monnaie + enveloppes
   ====================================================================== */
function moneyMoves(){
  const moves=[];
  if(budgetOption('ventes'))workspaceStock().filter(a=>a.statut==='Vendu'&&a.vente).forEach(a=>moves.push({t:a.vente,label:'Vente · '+nm(a),v:+a.vendu||0,kind:'vente'}));
  BUD.apports.filter(inWorkspace).forEach(x=>moves.push({t:x.date||x.id,label:(x.label||'Apport')+(x.member?' · '+x.member:''),v:x.montant,kind:'apport'}));
  teamRows.filter(r=>r.kind==='money'&&(!teamMember||r.member===teamMember)).forEach(r=>moves.push({t:Date.parse(r.created_at)||0,label:(r.label||'Apport')+' · '+(r.member||'En commun'),v:Number(r.cents)/100,kind:'apport'}));
  BUD.depenses.filter(x=>inWorkspace(x)&&x.statut!=='Envie').forEach(x=>moves.push({t:x.date||x.id,label:x.label+(x.statut==='En route'?' · en route':''),v:-x.montant,kind:'depense'}));
  return moves.sort((a,b)=>b.t-a.t);
}
let movesAll=false;
function waterfall(s){
  const steps=[['Apports',s.ap,'up'],['Ventes',s.ve,'up'],['Dépensé',-s.rec,'down'],['En route',-s.route,'down'],['Solde',null,'total'],['Envies',-s.env,'wish'],['Après envies',null,'after']];
  let run=0,lo=0,hi=0;const bars=[];
  for(const [label,v,kind] of steps){
    if(v===null){const val=run;bars.push({label,from:0,to:val,val,kind});lo=Math.min(lo,val);hi=Math.max(hi,val);continue;}
    const from=run;run+=v;bars.push({label,from,to:run,val:v,kind});lo=Math.min(lo,from,run);hi=Math.max(hi,from,run);
  }
  const span=(hi-lo)||1,wrap=el('div','bw-fall');
  if(lo<0){const z=el('i','bw-zero');z.style.bottom=(-lo/span*100)+'%';wrap.append(z);}
  for(const b of bars){
    const col=el('div','bw-col bw-'+b.kind+(b.val<0&&b.kind!=='down'&&b.kind!=='wish'?' neg':''));
    const track=el('div','bw-track'),bar=el('i');
    const a=Math.min(b.from,b.to),z=Math.max(b.from,b.to);
    bar.style.bottom=((a-lo)/span*100)+'%';bar.style.height=Math.max(1,(z-a)/span*100)+'%';
    track.append(bar);
    const e0=v=>Math.round(v).toLocaleString('fr-FR')+' €';
    const lab=el('b','',(b.kind==='down'||b.kind==='wish')&&b.val?'−'+e0(-b.val):e0(b.val));lab.title=eur(b.val);
    col.append(lab,track,el('small','',b.label));
    wrap.append(col);
  }
  return wrap;
}
if(typeof budget==='function'){
  const baseBudget=budget;
  budget=function(){
    baseBudget();
    const o=$('b-out'),kan=o&&o.querySelector('.kan');if(!kan)return;
    const s=bstat(),cap=budgetOption('plafond');
    const D=BUD.depenses.filter(inWorkspace),mp=D.filter(x=>x.statut!=='Envie'&&isMois(x.date)).reduce((t,x)=>t+x.montant,0);
    const chips=$('b-v'),capIn=$('b-cap');
    const [soldeCard,g3,capCard]=[...o.children];
    const top=el('section','bw-top');

    /* Porte-monnaie */
    const hero=el('div','bw-hero');
    hero.append(el('small','bw-eyebrow','Porte-monnaie · '+(teamMember||'En commun')));
    hero.append(el('span','bw-lbl','Solde disponible'),el('strong','bw-solde'+(s.solde<0?' bad':''),eur(s.solde)));
    const after=el('p','bw-after');after.append(document.createTextNode('Après envies : '),el('b',s.apres<0?'bad':'',eur(s.apres)));hero.append(after);
    const split=el('div','bw-split');
    for(const [l,v] of [['Apports',s.ap],['Ventes',s.ve],['Dépensé',s.rec+s.route]]){const c=el('div','');c.append(el('small','',l),el('b','',eur(v)));split.append(c);}
    hero.append(split);
    if(chips){chips.classList.add('bw-chips');hero.append(chips);}
    const capBox=el('div','bw-cap');
    const capHead=el('div','bw-cap-head');capHead.append(el('small','','Plafond du mois'),el('span','',cap?eur(mp)+' / '+eur(cap):'non réglé'));
    const bar=el('div','bw-cap-bar'+(cap&&mp>cap?' over':cap&&mp>cap*.8?' near':''));const bi=el('i');bi.style.width=(cap?Math.min(100,mp/cap*100):0)+'%';bar.append(bi);
    capBox.append(capHead,bar);
    if(capIn){const lab=el('label','bw-cap-in');lab.append(document.createTextNode('Régler (€)'),capIn);capBox.append(lab);}
    hero.append(capBox);
    top.append(hero);

    /* Cascade */
    const flow=el('section','card bw-flow');
    flow.append(el('h2','','D’où vient l’argent, où il part'));
    flow.append(waterfall(s));
    flow.append(el('p','note','Solde = apports + ventes − dépensé − en route. « Après envies » retire aussi ce qui n’est pas encore acheté.'));
    top.append(flow);

    /* Mouvements */
    const mv=el('section','card bw-moves');
    const mh=el('div','bw-moves-head');mh.append(el('h2','','Mouvements'));mv.append(mh);
    const moves=moneyMoves(),ul=el('ul','bw-list');
    (movesAll?moves:moves.slice(0,7)).forEach(m=>{
      const li=el('li','bw-'+m.kind);
      li.append(el('span','bw-dot',m.v>=0?'+':'−'));
      const t=el('div','');t.append(el('strong','',m.label),el('small','',m.t?fmtDay(m.t,{day:'numeric',month:'short'}):''));li.append(t);
      li.append(el('b','',(m.v>=0?'+':'−')+eur(Math.abs(m.v))));ul.append(li);
    });
    if(!moves.length)ul.append(el('li','bw-empty','Aucun mouvement pour l’instant.'));
    mv.append(ul);
    if(moves.length>7)mv.append(btn(movesAll?'Réduire':'Tout afficher ('+moves.length+')','td-more',()=>{movesAll=!movesAll;budget();}));
    top.append(mv);

    for(const n of [soldeCard,g3,capCard])n&&n.remove();
    o.prepend(top);

    /* Enveloppes (colonnes Envie / En route / Reçu) */
    kan.classList.add('bw-envs');
    const base=Math.max(1,s.ap+s.ve);
    [...kan.querySelectorAll(':scope > .col')].forEach((c,i)=>{
      c.classList.add('bw-env','bw-env-'+['envie','route','recu'][i]);
      const k=['Envie','En route','Reçu'][i],sum=D.filter(x=>x.statut===k).reduce((t,x)=>t+x.montant,0);
      const m=el('div','bw-env-meter');const mi=el('i');mi.style.width=Math.min(100,sum/base*100)+'%';m.append(mi);
      c.querySelector('h3')?.after(m,el('small','bw-env-note',Math.round(sum/base*100)+' % de l’argent entré'));
    });
  };
}

/* ======================================================================
   4. MESSAGERIE · chat + fil d'activité + articles partagés
   ====================================================================== */
const ART_RE=/\[#([^\]\s]+)\]/;
let chatView=localStorage.getItem('juga-chat-view')||'Tout';
function chatActivity(){
  const since=Date.now()-14*DAY,ev=[];
  for(const a of workspaceStock()){
    if(a.ajout>since)ev.push({t:a.ajout,ico:'＋',txt:'Nouvel article : '+nm(a),a});
    if(a.statut==='Vendu'&&a.vente>since)ev.push({t:a.vente,ico:'€',txt:'Vendu : '+nm(a)+' à '+eur(a.vendu),a,tone:'ok'});
    const s=a.envoi&&a.envoi.etapes||{};
    if(s.depose>since)ev.push({t:s.depose,ico:'📦',txt:'Colis déposé : '+nm(a),a});
    if(s.livre>since)ev.push({t:s.livre,ico:'✓',txt:'Colis livré : '+nm(a),a,tone:'ok'});
  }
  return ev.sort((x,y)=>x.t-y.t).slice(-40);
}
function articleCard(a,small){
  const c=el('div','cx-art'+(small?' small':''));
  c.append(thumb(a));
  const i=el('div','');i.append(el('strong','',nm(a)),el('small','',[a.statut,a.statut==='Vendu'?eur(a.vendu):eur(a.prix),a.taille].filter(Boolean).join(' · ')));
  c.append(i,btn('Ouvrir','btn s p',()=>edit(a.id)));
  return c;
}
function avatar(name){const s=el('span','cx-av cx-av-'+(name===teamMembers[1]?'j':name===teamMembers[0]?'g':'x'),(name||'?').charAt(0));s.setAttribute('aria-hidden','true');return s;}
function chatSide(rows){
  let side=$('cx-side');
  if(!side){
    side=el('aside','card cx-side');side.id='cx-side';
    $('p-chat').append(side);$('p-chat').classList.add('cx-on');
  }
  side.hidden=$('chat-room').hidden;
  side.replaceChildren(el('h2','','Partagé dans la conversation'));
  const seen=new Map();
  for(const r of rows.slice().reverse()){const m=ART_RE.exec(r.body||'');if(m&&!seen.has(m[1])){const a=Store.all().find(x=>String(x.id)===m[1]);if(a)seen.set(m[1],a);}}
  if(!seen.size)side.append(el('p','note','Joins un article avec « 📎 Article » : il apparaîtra ici.'));
  for(const a of [...seen.values()].slice(0,8))side.append(articleCard(a,true));
  const act=chatActivity().slice(-5).reverse();
  side.append(el('h2','','Dernière activité'));
  if(!act.length)side.append(el('p','note','Rien ces 14 derniers jours.'));
  const ul=el('ul','cx-mini');
  for(const e of act){const li=el('li','');li.append(el('span','cx-ico',e.ico),el('span','',e.txt),el('small','',fmtDay(e.t,{day:'numeric',month:'short'})));ul.append(li);}
  side.append(ul);
}
function chatExtras(){
  if($('cx-tools'))return;
  const log=$('chat-log');
  const tabs=el('div','cx-tabs');tabs.id='cx-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Afficher');
  for(const v of ['Tout','Messages','Activité'])tabs.append(btn(v,'chip',()=>{chatView=v;localStorage.setItem('juga-chat-view',v);chatDraw(true);}));
  log.before(tabs);
  const tools=el('div','cx-tools');tools.id='cx-tools';
  const quick=el('div','cx-quick');
  for(const q of ['Je m’en occupe 👍','C’est envoyé 📦','On baisse le prix ?','Dispo pour les photos ?','Bien reçu, merci !'])
    quick.append(btn(q,'chip',()=>{const t=$('chat-text');if(t.disabled)return;t.value=(t.value.trim()?t.value.trim()+' ':'')+q;t.focus();t.dispatchEvent(new Event('input',{bubbles:true}));}));
  const attach=btn('📎 Article','btn s p cx-attach',()=>openPicker());
  tools.append(attach,quick);
  $('chat-form').prepend(tools);
  /* Choix d'un article à joindre */
  const dlg=document.createElement('dialog');dlg.id='cx-pick';dlg.setAttribute('aria-labelledby','cx-pick-title');
  dlg.innerHTML='<div class="set-head"><h2 id="cx-pick-title">Joindre un article</h2><button class="ic" type="button" aria-label="Fermer">×</button></div><input type="search" id="cx-pick-q" placeholder="Nom, marque, taille…" aria-label="Chercher un article"><div class="cx-pick-list"></div>';
  dlg.querySelector('.ic').onclick=()=>dlg.close();
  document.body.append(dlg);
  const q=dlg.querySelector('#cx-pick-q'),list=dlg.querySelector('.cx-pick-list');
  function fill(){
    const term=q.value.trim().toLocaleLowerCase('fr');list.replaceChildren();
    const items=workspaceStock().filter(a=>!term||(nm(a)+' '+(a.marque||'')+' '+(a.taille||'')).toLocaleLowerCase('fr').includes(term)).sort((x,y)=>(y.ajout||0)-(x.ajout||0)).slice(0,30);
    if(!items.length)list.append(el('p','note','Aucun article ne correspond.'));
    for(const a of items){
      const b=btn('','cx-pick-item',()=>{
        const t=$('chat-text'),line='📎 '+nm(a)+' · '+(a.statut==='Vendu'?eur(a.vendu):eur(a.prix))+' [#'+a.id+']';
        t.value=(t.value.trim()?t.value.trim()+'\n':'')+line;dlg.close();t.focus();t.dispatchEvent(new Event('input',{bubbles:true}));
      });
      const i=el('span','');i.append(el('strong','',nm(a)),el('small','',a.statut+' · '+eur(a.statut==='Vendu'?a.vendu:a.prix)));
      b.append(thumb(a),i);list.append(b);
    }
  }
  q.oninput=fill;
  function openPicker(){if($('chat-text').disabled){toast('Choisis d’abord qui écrit ('+teamMembers.join(' ou ')+').');return;}q.value='';fill();dlg.showModal();q.focus();}
}
if(typeof chatDraw==='function'){
  chatDraw=function(bottom=false){
    chatExtras();
    const log=$('chat-log'),nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<70;
    log.replaceChildren();
    for(const b of $('cx-tabs').children){const on=b.textContent===chatView;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}
    const query=$('chat-find').value.trim().toLocaleLowerCase('fr');
    const msgs=[...chatRows.values()].sort((a,b)=>a.seq-b.seq);
    const items=[];
    if(chatView!=='Activité')for(const r of msgs)if(!query||(r.author+' '+r.body).toLocaleLowerCase('fr').includes(query))items.push({t:Date.parse(r.created_at),msg:r});
    if(chatView!=='Messages'&&chatReady)for(const e of chatActivity())if(!query||e.txt.toLocaleLowerCase('fr').includes(query))items.push({t:e.t,act:e});
    items.sort((x,y)=>x.t-y.t);
    let lastDay,lastAuthor;
    for(const it of items){
      const day=fmtDay(it.t,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
      if(day!==lastDay){const dv=el('time','chat-day',day);log.append(dv);lastDay=day;lastAuthor=null;}
      if(it.act){
        const e=it.act,row=el('div','cx-act'+(e.tone?' '+e.tone:''));
        row.append(el('span','cx-ico',e.ico),el('span','',e.txt),el('small','',fmtTime(e.t)));
        if(e.a)row.onclick=()=>edit(e.a.id);
        log.append(row);lastAuthor=null;continue;
      }
      const r=it.msg,mine=r.author===chatAuthor;
      const wrap=el('div','cx-msg'+(mine?' mine':'')+(lastAuthor===r.author?' cont':''));
      wrap.append(avatar(r.author));
      const block=el('article','chat-bubble');block.classList.toggle('mine',mine);
      block.append(el('small','',r.author+' · '+fmtTime(it.t)));
      const m=ART_RE.exec(r.body||'');
      const text=(r.body||'').replace(/^📎 .*\[#[^\]\s]+\]\s*$/m,'').trim();
      if(text)block.append(el('p','',text));
      if(m){const a=Store.all().find(x=>String(x.id)===m[1]);if(a)block.append(articleCard(a));else block.append(el('p','note','📎 Article supprimé ou introuvable'));}
      wrap.append(block);log.append(wrap);lastAuthor=r.author;
    }
    if(chatReady&&!items.length)log.append(el('p','note',query?'Aucun élément chargé ne correspond.':chatView==='Activité'?'Aucune activité ces 14 derniers jours.':'Votre conversation commence ici.'));
    $('chat-older').hidden=!chatOlder||chatView==='Activité';
    if(bottom||nearEnd)log.scrollTop=log.scrollHeight;
    chatSide(msgs);
    chatControls();
  };
}

/* ======================================================================
   5. PLANNING · couleurs par type, vue liste, panneau latéral, filtres
   ====================================================================== */
if(typeof renderPlanning==='function'){
  const PF={kinds:new Set(planColors),member:'Tous'};
  try{const k=JSON.parse(localStorage.getItem('juga-plan-kinds'));if(Array.isArray(k)&&k.length)PF.kinds=new Set(k.filter(x=>planColors.includes(x)));}catch(e){}
  const pass=e=>PF.kinds.has(e.kind||'Autre')&&(PF.member==='Tous'||(PF.member==='En commun'?!e.member:e.member===PF.member));
  const filtering=()=>document.body.dataset.pg==='plan'&&(PF.kinds.size<planColors.length||PF.member!=='Tous');
  /* Bouton « Liste » */
  const modes=$('plan-modes');
  if(modes&&!modes.querySelector('[data-mode="liste"]')){const b=el('button','chip','Liste');b.dataset.mode='liste';modes.prepend(b);}
  const savedMode=localStorage.getItem('juga-plan-mode');
  if(savedMode&&['liste','jour','semaine','mois'].includes(savedMode))planState.mode=savedMode;
  else if(matchMedia('(max-width: 700px)').matches)planState.mode='liste';
  modes.addEventListener('click',e=>{const m=e.target.dataset&&e.target.dataset.mode;if(m)localStorage.setItem('juga-plan-mode',m);});

  function drawList(items){
    const grid=$('plan-grid');grid.className='plan-list';grid.replaceChildren();delete grid.dataset.days;
    const start=monday(planState.date),end=shiftDay(start,27),todayKey=isoDay(new Date());
    $('plan-period').textContent=fmtDay(start,{day:'numeric',month:'short'})+' – '+fmtDay(end,{day:'numeric',month:'short',year:'numeric'});
    const visible=items.filter(i=>i.date>=isoDay(start)&&i.date<=isoDay(end));
    if(!visible.length){
      const p=el('div','plan-empty');p.append(el('strong','','Rien de prévu sur ces 4 semaines'),btn('+ Ajouter un événement','btn s p',()=>openEvent(isoDay(planState.date))));grid.append(p);return;
    }
    const byDay=new Map();for(const i of visible){if(!byDay.has(i.date))byDay.set(i.date,[]);byDay.get(i.date).push(i);}
    for(const [key,list] of byDay){
      const sec=el('section','pl-day'+(key===todayKey?' today':'')+(key<todayKey?' past':''));
      const d=new Date(key+'T12:00');
      const h=el('div','pl-day-head');
      const date=el('div','pl-date');date.append(el('b','',String(d.getDate())),el('span','',fmtDay(d,{weekday:'long'})+(key===todayKey?' · aujourd’hui':'')),el('small','',fmtDay(d,{month:'long'})));
      h.append(date,btn('+','ic pl-add',()=>openEvent(key)));h.lastChild.setAttribute('aria-label','Ajouter un événement le '+fmtDay(d,{dateStyle:'full'}));
      sec.append(h);
      for(const e of list){
        const b=btn('','pl-event',()=>openEvent(e.date,e.start,e));b.dataset.kind=String(planColors.indexOf(e.kind));b.dataset.event=e.id;colorEvent(b,e);
        const t=el('span','pl-time');t.append(el('b','',e.start),el('small','',e.end));
        const i=el('span','pl-info');i.append(el('strong','',e.title),el('small','',e.kind+' · '+(e.member||'En commun')));
        b.append(t,i);sec.append(b);
      }
      grid.append(sec);
    }
  }
  function drawSide(all){
    let side=$('plan-side');
    if(!side){
      side=el('aside','plan-side');side.id='plan-side';
      const shell=document.querySelector('#p-plan .plan-shell');
      const wrap=el('div','plan-wrap');shell.before(wrap);wrap.append(side,shell);
    }
    side.replaceChildren();
    /* Mini-mois */
    const ref=planState.date,first=new Date(ref.getFullYear(),ref.getMonth(),1,12),startM=monday(first),todayKey=isoDay(new Date());
    const mm=el('section','card pm');
    const mh=el('div','pm-head');
    mh.append(btn('‹','ic',()=>{planState.date=new Date(ref.getFullYear(),ref.getMonth()-1,1,12);renderPlanning();}));
    mh.append(el('strong','',fmtDay(first,{month:'long',year:'numeric'})));
    mh.append(btn('›','ic',()=>{planState.date=new Date(ref.getFullYear(),ref.getMonth()+1,1,12);renderPlanning();}));
    mh.firstChild.setAttribute('aria-label','Mois précédent');mh.lastChild.setAttribute('aria-label','Mois suivant');
    mm.append(mh);
    const g=el('div','pm-grid');
    for(const w of ['L','M','M','J','V','S','D'])g.append(el('span','pm-wd',w));
    const selKey=isoDay(ref);
    for(let i=0;i<42;i++){
      const d=shiftDay(startM,i),k=isoDay(d);
      if(i>=35&&d.getMonth()!==ref.getMonth())break;
      const b=btn(String(d.getDate()),'pm-day',()=>{planState.date=d;if(planState.mode==='mois')planState.mode='semaine';renderPlanning();});
      if(d.getMonth()!==ref.getMonth())b.classList.add('out');
      if(k===todayKey)b.classList.add('today');
      if(k===selKey)b.classList.add('sel');
      const kinds=[...new Set(all.filter(e=>e.date===k&&pass(e)).map(e=>planColors.indexOf(e.kind)))].slice(0,3);
      if(kinds.length){const dots=el('span','pm-dots');for(const x of kinds){const dt=el('i');dt.dataset.kind=String(x);dots.append(dt);}b.append(dots);}
      b.setAttribute('aria-label',fmtDay(d,{dateStyle:'full'}));
      g.append(b);
    }
    mm.append(g);side.append(mm);
    /* Filtres */
    const f=el('section','card pf');
    f.append(el('h2','','Types'));
    const kinds=el('div','pf-kinds');
    planColors.forEach((k,i)=>{
      const n=all.filter(e=>e.kind===k).length;
      const b=btn('','pf-kind',()=>{
        if(PF.kinds.has(k)){if(PF.kinds.size>1)PF.kinds.delete(k);}else PF.kinds.add(k);
        localStorage.setItem('juga-plan-kinds',JSON.stringify([...PF.kinds]));planState.signature='';renderPlanning();
      });
      b.dataset.kind=String(i);b.setAttribute('aria-pressed',String(PF.kinds.has(k)));
      b.append(el('i'),el('span','',k),el('small','',String(n)));kinds.append(b);
    });
    f.append(kinds);
    if(!teamMember){
      f.append(el('h2','','Qui'));
      const who=el('div','pf-who');
      for(const m of ['Tous',...teamMembers,'En commun']){
        const b=btn(m,'chip',()=>{PF.member=m;planState.signature='';renderPlanning();});
        b.classList.toggle('on',PF.member===m);b.setAttribute('aria-pressed',String(PF.member===m));who.append(b);
      }
      f.append(who);
    }
    side.append(f);
    /* À venir */
    const up=el('section','card pu');up.append(el('h2','','À venir'));
    const nowKey=todayKey,nowTime=new Date().toTimeString().slice(0,5);
    const next=all.filter(e=>pass(e)&&(e.date>nowKey||(e.date===nowKey&&e.end>=nowTime))).slice(0,5);
    if(!next.length)up.append(el('p','note','Rien de prévu pour l’instant.'));
    for(const e of next){
      const b=btn('','pu-item',()=>{planState.date=new Date(e.date+'T12:00');renderPlanning();openEvent(e.date,e.start,e);});
      b.dataset.kind=String(planColors.indexOf(e.kind));colorEvent(b,e);
      const i=el('span','');i.append(el('strong','',e.title),el('small','',(e.date===nowKey?'Aujourd’hui':fmtDay(e.date+'T12:00',{weekday:'short',day:'numeric',month:'short'}))+' · '+e.start+' · '+(e.member||'En commun')));
      b.append(el('i'),i);up.append(b);
    }
    side.append(up);
  }
  const basePlan=renderPlanning;
  renderPlanning=function(){
    const all=BUD.events,filter=filtering();
    if(filter)BUD.events=all.filter(pass);
    try{basePlan();}finally{BUD.events=all;}
    if(document.body.dataset.pg!=='plan')return;
    const items=all.filter(inWorkspace).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
    if(planState.mode==='liste')drawList(items.filter(pass));
    drawSide(items);
    $('p-plan').classList.toggle('pl-listing',planState.mode==='liste');
  };
  /* Légende sous la barre d'outils */
  const tb=document.querySelector('#p-plan .plan-toolbar');
  if(tb&&!document.querySelector('.plan-legend')){
    const lg=el('div','plan-legend');
    planColors.forEach((k,i)=>{const s=el('span','');s.dataset.kind=String(i);s.append(el('i'),document.createTextNode(k));lg.append(s);});
    tb.after(lg);
  }
}

/* ======================================================================
   6. TÂCHES ET APPORTS · kanban + équilibre du duo
   ====================================================================== */
function memberApports(name){
  return teamContributions(name)+BUD.apports.filter(x=>x.member===name).reduce((t,x)=>t+x.montant,0);
}
if(typeof teamRender==='function'){
  const baseTeam=teamRender;
  teamRender=function(){
    baseTeam();
    const page=$('p-team');if(!page)return;
    page.classList.add('tm-on');
    const names=teamMembers;
    /* Équilibre du duo */
    let duo=$('tm-duo');
    if(!duo){duo=el('section','tm-duo');duo.id='tm-duo';$('team-profiles').after(duo);}
    duo.replaceChildren();
    /* v9 : les ventes « En commun » sont réparties selon la part réglée (50/50 par défaut) */
    const commun=Store.all().filter(a=>!a.member&&a.statut==='Vendu'),share=communShare();
    const stats=names.map((n,i)=>{
      const tasks=teamRows.filter(r=>r.kind==='task'&&r.member===n);
      const sold=Store.all().filter(a=>a.member===n&&a.statut==='Vendu'),part=i?1-share:share;
      const ca=sold.reduce((t,a)=>t+(+a.vendu||0),0)+part*commun.reduce((t,a)=>t+(+a.vendu||0),0);
      const benef=sold.reduce((t,a)=>t+(+a.vendu||0)-cout(a),0)+part*commun.reduce((t,a)=>t+(+a.vendu||0)-cout(a),0);
      return {n,i,part,done:tasks.filter(r=>r.done).length,open:tasks.filter(r=>!r.done).length,sales:sold.length,communSales:commun.length,ca,benef,ap:memberApports(n)};
    });
    const totalAp=stats.reduce((t,s)=>t+s.ap,0);
    const bal=el('div','card tm-balance');
    bal.append(el('h2','','Équilibre des apports'));
    const bar=el('div','tm-bar');
    for(const s of stats){const i=el('i','tm-'+(s.i?'jules':'gatien'));i.style.flexGrow=String(totalAp?s.ap:1);i.title=s.n+' · '+eur(s.ap);bar.append(i);}
    const leg=el('div','tm-bar-leg');
    for(const s of stats){const l=el('span','tm-'+(s.i?'jules':'gatien'));l.append(el('i'),el('b','',s.n),document.createTextNode(' '+eur(s.ap)+(totalAp?' · '+Math.round(s.ap/totalAp*100)+' %':'')));leg.append(l);}
    bal.append(bar,leg);
    if(totalAp&&stats.length===2){
      const diff=Math.abs(stats[0].ap-stats[1].ap),more=stats[0].ap>stats[1].ap?stats[0]:stats[1],less=more===stats[0]?stats[1]:stats[0];
      bal.append(el('p','note',diff<0.01?'Apports à égalité.':more.n+' a apporté '+eur(diff)+' de plus. Pour équilibrer, '+less.n+' devrait mettre '+eur(diff/2)+'.'));
    }else bal.append(el('p','note','Aucun apport attribué à '+teamMembers.join(' ou ')+' pour l’instant.'));
    duo.append(bal);
    for(const s of stats){
      const c=el('div','card tm-person tm-'+(s.i?'jules':'gatien'));
      const h=el('div','tm-person-head');h.append(avatar(s.n),el('h2','',s.n),btn('Planning','btn s p',()=>{selectWorkspace(s.n);go('plan');}));c.append(h);
      const g=el('div','tm-kpis');
      for(const [l,v] of [['Tâches faites',s.done+' / '+(s.done+s.open)],['Ventes',String(s.sales)+(s.communSales?' + '+s.communSales+' en commun':'')],['CA ventes',eur(s.ca)],['Bénéfice',eur(s.benef)],['Apports',eur(s.ap)]]){const k=el('div','');k.append(el('small','',l),el('b','',v));g.append(k);}
      c.append(g);
      if(s.communSales)c.append(el('p','note','Ventes en commun comptées à '+Math.round(s.part*100)+' % (Réglages › Équipe).'));
      duo.append(c);
    }
    /* Kanban des tâches */
    const rows=teamRows.filter(r=>r.kind==='task'&&(!teamMember||r.member===teamMember));
    let kb=$('tm-kanban');
    if(!kb){kb=el('div','tm-kanban');kb.id='tm-kanban';$('team-tasks').before(kb);}
    kb.replaceChildren();
    const cols=[['À faire',r=>!r.done&&!r.en_cours,'todo'],['En cours',r=>!r.done&&!!r.en_cours,'doing'],['Fait',r=>r.done,'done']];
    for(const [title,test,cls] of cols){
      const list=rows.filter(test),col=el('section','tm-col tm-'+cls);
      const h=el('h3','');h.append(document.createTextNode(title),el('span','tm-count',String(list.length)));col.append(h);
      const shown=cls==='done'?list.slice(0,8):list;
      for(const r of shown){
        const card=el('article','tm-task');
        card.append(el('strong','',r.label));
        const art=Store.all().find(a=>String(a.id)===r.article);
        const meta=el('div','tm-meta');
        if(r.member)meta.append(avatar(r.member),el('span','',r.member));else meta.append(el('span','tm-free','Libre'));
        if(art){const l=btn('🏷 '+nm(art),'tm-art',()=>edit(art.id));meta.append(l);}
        card.append(meta);
        const acts=el('div','tm-acts');
        const busy=!teamReady||teamBusy.has(r.id);
        const add=(t,fn,cls2='btn s p')=>{const b=btn(t,cls2,fn);b.disabled=busy;acts.append(b);};
        if(cls==='todo'&&!r.member)for(const m of teamMembers)add('→ '+m,()=>teamWrite('update',r,{member:m}));
        if(cls==='todo'&&r.member){add('▶ Commencer',()=>teamWrite('update',r,{en_cours:true}),'btn s');add('Libérer',()=>teamWrite('update',r,{member:''}));}
        if(cls==='doing'){add('✓ Terminer',()=>teamWrite('update',r,{done:true,en_cours:false}),'btn s');add('⏸ Pause',()=>teamWrite('update',r,{en_cours:false}));}
        if(cls==='done')add('Rouvrir',()=>teamWrite('update',r,{done:false}));
        card.append(acts);col.append(card);
      }
      if(list.length>shown.length)col.append(el('p','note','+ '+(list.length-shown.length)+' plus anciennes'));
      if(!list.length)col.append(el('p','tm-empty',cls==='todo'?'Rien à faire':cls==='doing'?'Personne n’a de tâche en cours':'Aucune tâche terminée'));
      kb.append(col);
    }
  };
  if(document.body.dataset.pg==='team'||$('p-team').classList.contains('on'))teamRender();
}
})();
