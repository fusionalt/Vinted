/* ==========================================================================
   JUGA · Tableau de bord allégé
   Quatre blocs : la carte des chiffres, À faire aujourd'hui, Dernières
   ventes et Argent qui dort. L'ancien tableau de bord reste en dessous,
   replié dans « Statistiques détaillées ». Ce fichier ne change aucune
   donnée par lui-même : il lit le stock, l'objectif et la checklist du jour.
   ========================================================================== */
(()=>{
'use strict';
if(typeof dash!=='function')return;
const DAY=864e5,MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const btn=(txt,cls,fn)=>{const b=el('button',cls,txt);b.type='button';if(fn)b.onclick=fn;return b;};
const NS='http://www.w3.org/2000/svg';
const svgEl=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const k in attrs)n.setAttribute(k,attrs[k]);return n;};
const gain=a=>(+a.vendu||0)-cout(a);
const signed=v=>(v>0?'+':v<0?'−':'')+eur(Math.abs(v));

/* Réglages de la carte (mémorisés sur l'appareil) */
const HERO_KEY='juga-dash-hero';
function heroPrefs(){let p;try{p=JSON.parse(localStorage.getItem(HERO_KEY));}catch(e){p=null;}
  p=p||{};if(!['benef','ca','ventes'].includes(p.metric))p.metric='benef';if(!['semaine','mois','annee'].includes(p.period))p.period='mois';return p;}
function saveHero(p){try{localStorage.setItem(HERO_KEY,JSON.stringify(p));}catch(e){}}

/* Période en cours et période précédente « au même moment » */
function periodOf(kind,now=new Date()){
  const y=now.getFullYear(),m=now.getMonth();
  if(kind==='semaine'){
    const start=new Date(y,m,now.getDate()-((now.getDay()+6)%7));
    const buckets=[...Array(7)].map((_,i)=>{const d=new Date(start.getFullYear(),start.getMonth(),start.getDate()+i);return {from:+d,to:+new Date(d.getFullYear(),d.getMonth(),d.getDate()+1),label:d.toLocaleDateString('fr-FR',{weekday:'short'})};});
    const prevStart=new Date(start.getFullYear(),start.getMonth(),start.getDate()-7);
    return {from:+start,to:+new Date(start.getFullYear(),start.getMonth(),start.getDate()+7),buckets,prev:{from:+prevStart,to:+now-7*DAY},vs:'la semaine dernière au même moment',short:'sem. dernière',first:'lun.',last:'dim.'};
  }
  if(kind==='annee'){
    const buckets=[...Array(12)].map((_,i)=>({from:+new Date(y,i,1),to:+new Date(y,i+1,1),label:MONTHS[i]}));
    const prevNow=new Date(y-1,m,Math.min(now.getDate(),new Date(y-1,m+1,0).getDate()),now.getHours(),now.getMinutes());
    return {from:+new Date(y,0,1),to:+new Date(y+1,0,1),buckets,prev:{from:+new Date(y-1,0,1),to:+prevNow},vs:(y-1)+' à la même date',short:String(y-1),first:'janv.',last:'déc.'};
  }
  const days=new Date(y,m+1,0).getDate();
  const buckets=[...Array(days)].map((_,i)=>({from:+new Date(y,m,i+1),to:+new Date(y,m,i+2),label:String(i+1)}));
  const pm=new Date(y,m-1,1),pDays=new Date(pm.getFullYear(),pm.getMonth()+1,0).getDate();
  const prevNow=new Date(pm.getFullYear(),pm.getMonth(),Math.min(now.getDate(),pDays),now.getHours(),now.getMinutes());
  return {from:+new Date(y,m,1),to:+new Date(y,m+1,1),buckets,prev:{from:+pm,to:+prevNow},vs:MONTHS[pm.getMonth()]+' au même jour',short:MONTHS[pm.getMonth()],first:'1 '+SHORT(now),last:days+' '+SHORT(now),days};
}
const SHORT=d=>d.toLocaleDateString('fr-FR',{month:'short'});
const VAL={benef:gain,ca:a=>+a.vendu||0,ventes:()=>1};
const fmtVal=(metric,v)=>metric==='ventes'?String(v):metric==='benef'?signed(v):eur(v);

/* Objectif de bénéfice du mois (même réglage que l'ancien tableau de bord) */
function monthGoal(V,now=new Date()){
  const goal=+localStorage.getItem(budgetKey('fusiona-obj'))||0;
  const done=V.filter(a=>{const d=new Date(a.vente);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear();}).reduce((s,a)=>s+gain(a),0);
  const left=new Date(now.getFullYear(),now.getMonth()+1,0).getDate()-now.getDate();
  return {goal,done,left,pct:goal>0?Math.round(done/goal*100):null};
}
function goalRing(g,size){
  const r=50,c=2*Math.PI*r,p=g.pct==null?0:Math.max(0,Math.min(1,g.pct/100));
  const svg=svgEl('svg',{viewBox:'0 0 120 120',width:size,height:size,class:'dl-ring','aria-hidden':'true'});
  svg.append(svgEl('circle',{cx:60,cy:60,r,class:'bg'}));
  if(p>0)svg.append(svgEl('circle',{cx:60,cy:60,r,class:'fg','stroke-dasharray':(c*p)+' '+c,transform:'rotate(-90 60 60)'}));
  const t1=svgEl('text',{x:60,y:g.goal?62:66,class:'t1','text-anchor':'middle'});t1.textContent=g.pct==null?'—':g.pct+' %';
  svg.append(t1);
  const t2=svgEl('text',{x:60,y:g.goal?82:86,class:'t2','text-anchor':'middle'});t2.textContent=g.goal?'de '+eur(g.goal):'objectif';svg.append(t2);
  return svg;
}
function openStats(focusGoal){
  const box=$('dl-more');if(box)box.open=true;
  if(focusGoal)setTimeout(()=>{const o=$('obj');if(o){o.scrollIntoView({behavior:'smooth',block:'center'});o.focus({preventScroll:true});}},60);
}

/* ---------- 1. La carte des chiffres ---------- */
function hero(V){
  const p=heroPrefs(),per=periodOf(p.period),now=Date.now(),f=VAL[p.metric];
  const inRange=(a,from,to)=>a.vente>=from&&a.vente<to;
  const cur=V.filter(a=>inRange(a,per.from,per.to)),prev=V.filter(a=>inRange(a,per.prev.from,per.prev.to));
  const total=cur.reduce((s,a)=>s+f(a),0),before=prev.reduce((s,a)=>s+f(a),0),diff=total-before;
  const card=el('section','dl-hero');card.setAttribute('aria-label','Chiffres de la période');

  const tabs=el('div','dl-tabs');
  const group=(items,key,label)=>{const g=el('div','dl-tabgroup');g.setAttribute('role','group');g.setAttribute('aria-label',label);
    for(const [v,t] of items){const b=btn(t,'',()=>{p[key]=v;saveHero(p);dashLite();});b.setAttribute('aria-pressed',String(p[key]===v));g.append(b);}return g;};
  tabs.append(group([['benef','Bénéfice'],['ca','Chiffre d’affaires'],['ventes','Ventes']],'metric','Chiffre affiché'),
              group([['semaine','Semaine'],['mois','Mois'],['annee','Année']],'period','Période'));
  card.append(tabs);

  const top=el('div','dl-hero-top'),txt=el('div','');
  txt.append(el('div','dl-num'+(p.metric==='benef'&&total<0?' neg':''),fmtVal(p.metric,total)));
  const unit=p.metric==='ventes'?(diff===1||diff===-1?' vente':' ventes'):'';
  const cmp=el('div','dl-cmp '+(diff>0?'up':diff<0?'down':'flat'));
  cmp.append(document.createTextNode((diff>0?'▲ ':diff<0?'▼ ':'= ')+(diff?(p.metric==='ventes'?Math.abs(diff)+unit:eur(Math.abs(diff))):'pareil')+' '),el('span','dl-long','vs '+per.vs),el('span','dl-short','vs '+per.short));
  txt.append(cmp);
  const g=monthGoal(V),ringBtn=btn('','dl-goal',()=>openStats(true));
  ringBtn.setAttribute('aria-label',g.goal?'Objectif de bénéfice du mois : '+g.pct+' %, modifier':'Régler l’objectif de bénéfice du mois');
  ringBtn.title=g.goal?'Objectif du mois · cliquer pour le modifier':'Régler l’objectif du mois';
  ringBtn.append(goalRing(g,112));
  top.append(txt,ringBtn);card.append(top);

  /* Ligne de repères : CA, ventes, délai de vente */
  const meta=el('div','dl-meta');
  const ca=cur.reduce((s,a)=>s+(+a.vendu||0),0);
  const dur=x=>{const r=x.filter(a=>a.ajout&&a.vente>=a.ajout);return r.length?Math.round(r.reduce((s,a)=>s+(a.vente-a.ajout)/DAY,0)/r.length):null;};
  const d1=dur(cur),d0=dur(prev);
  const part=(label,value)=>{const s=el('span','');s.append(document.createTextNode(label),el('b','',value));return s;};
  const ben=cur.reduce((s,a)=>s+gain(a),0),nb=cur.length+(cur.length>1?' ventes':' vente');
  if(p.metric!=='ca')meta.append(part('CA ',eur(ca)));
  if(p.metric!=='benef')meta.append(part('Bénéfice ',signed(ben)));
  if(p.metric!=='ventes')meta.append(el('span','',nb));
  if(d1!=null){const s=part('Vendu en moyenne en ',d1+' j');if(d0!=null&&d0!==d1){const t=el('em',d1<d0?'up':'down',(d1<d0?' ▼ ':' ▲ ')+Math.abs(d1-d0)+' j');t.title=d1<d0?'Plus rapide qu’avant':'Plus lent qu’avant';s.append(t);}meta.append(s);}
  card.append(meta);

  /* Barres de la période */
  const vals=per.buckets.map(b=>V.filter(a=>inRange(a,b.from,b.to)).reduce((s,a)=>s+f(a),0));
  const pace=p.metric==='benef'&&p.period==='mois'&&g.goal>0?g.goal/per.days:null;
  const max=Math.max(1,...vals.map(v=>Math.max(0,v)),pace||0);
  const bars=el('div','dl-bars');bars.setAttribute('role','img');
  bars.setAttribute('aria-label','Détail '+(p.period==='annee'?'par mois':'par jour')+' : '+per.buckets.map((b,i)=>b.label+' '+fmtVal(p.metric,vals[i])).join(', '));
  per.buckets.forEach((b,i)=>{
    const fut=b.from>now,on=now>=b.from&&now<b.to,v=vals[i];
    const bar=el('i',fut?'fut':on?'on':v<0?'neg':'');
    bar.style.height=fut?'4%':Math.max(3,Math.max(0,v)/max*100)+'%';
    bar.title=b.label+' · '+fmtVal(p.metric,v);bars.append(bar);
  });
  if(pace){const line=el('div','dl-pace');line.style.bottom=(pace/max*100)+'%';line.append(el('em','','rythme objectif'));bars.append(line);}
  card.append(bars);
  const axis=el('div','dl-axis');axis.append(el('span','',per.first),el('span','',p.period==='annee'?'':'aujourd’hui'),el('span','',per.last));
  card.append(axis);
  return card;
}

/* ---------- 2. À faire aujourd'hui ---------- */
function todo(){
  const card=el('section','card dl-todo');
  const getTasks=window.jugaTodayTasks,getStore=window.jugaTodayStore;
  const head=el('div','dl-head');head.append(el('h2','','À faire aujourd’hui'));
  if(!getTasks||!getStore){head.append(btn('Ouvrir →','dl-link',()=>go('today')));card.append(head);return card;}
  const {s,save}=getStore(),tasks=getTasks(),open=new Set(tasks.map(t=>t.key));
  for(const t of tasks)s.seen[t.key]={label:nm(t.a),sec:t.sec,sub:t.sub};
  s.checked=s.checked.filter(k=>s.seen[k]);save();
  const total=Object.keys(s.seen).length,done=Object.keys(s.seen).filter(k=>!open.has(k)||s.checked.includes(k)).length;
  head.append(btn((total?done+' / '+total+' · ':'')+'Tout voir →','dl-link',()=>go('today')));
  card.append(head);
  const bar=el('div','dl-progress');const i=el('i');i.style.width=(total?done/total*100:0)+'%';bar.append(i);card.append(bar);

  const list=el('ul','dl-list');
  const todayKey=dayKey(new Date()),hhmm=new Date().toTimeString().slice(0,5);
  const events=(typeof BUD==='object'&&BUD&&BUD.events||[]).filter(e=>e.date===todayKey&&inWorkspace(e)).sort((a,b)=>(a.start||'').localeCompare(b.start||''));
  const pending=tasks.filter(t=>!s.checked.includes(t.key)).sort((a,b)=>(b.bad?1:0)-(a.bad?1:0));
  const shown=pending.slice(0,6);
  for(const t of shown){
    const li=el('li','dl-row'+(t.bad?' bad':''));
    const box=btn('','dl-check',()=>{s.checked.push(t.key);save();dashLite();});
    box.setAttribute('aria-label','Cocher '+nm(t.a));
    const label={colis:'Déposer ',resa:'Relancer ',prix:'Baisser ',photos:'Photographier ',vente:'Mettre en vente '}[t.sec]||'';
    const name=btn(label+nm(t.a),'dl-name',t.sec==='colis'?t.fn:()=>edit(t.a.id));
    const tag=t.sec==='colis'?(t.bad?'retard':t.sub):t.sec==='prix'?(Math.floor((Date.now()-t.a.ajout)/DAY)+' j'):t.sec==='resa'?'réservé':'';
    li.append(box,name,el('small',t.bad?'bad':'',tag));list.append(li);
  }
  for(const e of events){
    const li=el('li','dl-row dl-evt'+((e.end||e.start)<hhmm?' past':''));
    li.append(el('span','dl-time',e.start||''),btn(e.title+(e.member&&!teamMember?' · '+e.member:''),'dl-name',()=>openEvent(e.date,e.start,e)),el('small','','agenda'));
    list.append(li);
  }
  const rest=pending.length-shown.length;
  if(!pending.length&&!events.length)list.append(el('li','dl-empty',total?'Tout est fait, bravo ✓':'Rien à faire aujourd’hui ✓'));
  card.append(list);
  if(rest>0)card.append(btn('+ '+rest+' autre'+(rest>1?'s':'')+' dans Aujourd’hui','dl-more-link',()=>go('today')));
  return card;
}

/* ---------- 3. Dernières ventes ---------- */
function sales(V){
  const card=el('section','card dl-sales');
  const head=el('div','dl-head');head.append(el('h2','','Dernières ventes'),btn('Tout voir →','dl-link',()=>{if(typeof S==='object'){S.st='Vendu';}go('stock');}));
  card.append(head);
  const list=el('ul','dl-sold');
  const last=V.filter(a=>a.vente).sort((a,b)=>b.vente-a.vente).slice(0,4);
  if(!last.length)list.append(el('li','dl-empty','Pas encore de vente. La première apparaîtra ici.'));
  const when=t=>{const h=(Date.now()-t)/36e5;if(h<1)return 'À l’instant';if(h<24&&new Date(t).getDate()===new Date().getDate())return 'Il y a '+Math.floor(h)+' h';
    const d=Math.floor((new Date().setHours(0,0,0,0)-new Date(t).setHours(0,0,0,0))/DAY);if(d===1)return 'Hier';if(d<7)return new Date(t).toLocaleDateString('fr-FR',{weekday:'long'}).replace(/^./,c=>c.toUpperCase());
    return new Date(t).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});};
  for(const a of last){
    const li=el('li','');const th=window.jugaThumb?window.jugaThumb(a,'rf-thumb dl-th'):el('span','dl-th');
    const info=el('button','dl-info');info.type='button';info.onclick=()=>edit(a.id);
    info.append(el('b','',nm(a)),el('small','',when(a.vente)+(a.member?' · par '+a.member:'')));
    const money=el('div','dl-money');money.append(el('b','',eur(a.vendu)),el('small',gain(a)>=0?'ok':'bad',signed(gain(a))));
    li.append(th,info,money);list.append(li);
  }
  card.append(list);return card;
}

/* ---------- 4. Argent qui dort ---------- */
function sleeping(E){
  const now=Date.now(),age=a=>Math.floor((now-a.ajout)/DAY);
  const L=E.filter(a=>a.statut==='En vente'&&age(a)>=DORM).sort((a,b)=>a.ajout-b.ajout);
  const card=el('section','card dl-dort'+(L.length?'':' calm'));card.id='dl-dort';
  card.append(el('small','dl-label','Argent qui dort'));
  const total=L.reduce((s,a)=>s+(+a.prix||0),0);
  card.append(el('strong','dl-big',eur(total)));
  card.append(el('p','dl-note',L.length?L.length+' article'+(L.length>1?'s':'')+' en vente depuis plus de '+DORM+' jours':'Aucun article ne dort depuis plus de '+DORM+' jours ✓'));
  if(L.length){
    const list=el('ul','dl-dl');
    for(const a of L.slice(0,3)){const li=el('li','');li.append(btn(nm(a),'dl-name',()=>edit(a.id)),el('small','',age(a)+' j · '+eur(a.prix)));list.append(li);}
    card.append(list);
    const newPrice=a=>Math.min(a.prix,Math.max(Math.round(a.prix*(1-DROP/100)),Math.ceil(cout(a))));
    const can=L.filter(a=>newPrice(a)<a.prix);
    const row=el('div','dl-actions');
    if(can.length)row.append(btn('Baisser de '+DROP+' %','btn s p',()=>{
      const before=can.reduce((s,a)=>s+a.prix,0),after=can.reduce((s,a)=>s+newPrice(a),0);
      if(!confirm('Baisser le prix de '+can.length+' article'+(can.length>1?'s':'')+' de '+DROP+' % ?\n\nTotal : '+eur(before)+' → '+eur(after)+'\nLes prix ne descendent jamais sous le coût d’achat.'))return;
      const D=Store.all(),ids=new Set(can.map(a=>a.id));D.forEach(x=>{if(ids.has(x.id))x.prix=newPrice(x);});Store.set(D);
      toast(can.length+' prix baissé'+(can.length>1?'s':''));dash();
    }));
    row.append(btn('Voir les '+L.length+' →','dl-link',()=>typeof showDormant==='function'?showDormant():go('stock')));
    card.append(row);
  }
  return card;
}

/* ---------- Assemblage ---------- */
function dashLite(){
  const page=$('p-dash');if(!page)return;
  let box=$('dl'),more=$('dl-more');
  if(!box){
    box=el('div','dl');box.id='dl';page.prepend(box);
    more=el('details','dl-stats');more.id='dl-more';
    const sum=el('summary','','Statistiques détaillées');more.append(sum);
    const inner=el('div','dl-stats-in');
    [...page.children].filter(n=>n!==box).forEach(n=>inner.append(n));
    more.append(inner);page.append(more);
    page.classList.add('dl-on');
  }
  const d=workspaceStock(),V=d.filter(a=>a.statut==='Vendu'),E=d.filter(a=>a.statut!=='Vendu');
  const g=monthGoal(V),now=new Date();

  const hello=el('div','dl-hello'),ht=el('div','');
  ht.append(el('h1','',teamMember?'Bonjour '+teamMember+' 👋':'Bonjour 👋'));
  const sub=el('p','');sub.append(document.createTextNode(now.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}).replace(/^./,c=>c.toUpperCase())+' · '));
  if(g.goal){sub.append(el('b','',g.pct+' %'),document.createTextNode(' de l’objectif'+(g.pct>=100?', objectif atteint ✓':', il reste '+g.left+' jour'+(g.left>1?'s':'')+'.')));}
  else{const b=btn('Régler un objectif du mois','dl-inline',()=>openStats(true));sub.append(b);}
  ht.append(sub);hello.append(ht);
  const pills=el('div','dl-pills');
  if(typeof colisState==='function'){
    const todo=d.filter(a=>colisOf(a)).map(a=>colisState(a)).filter(s=>s&&s.key==='todo'),late=todo.filter(s=>s.late).length;
    if(todo.length)pills.append(btn('📦 '+(late?late+' colis en retard':todo.length+' colis à déposer')+' · Ouvrir →','dl-pill'+(late?' bad':''),()=>go('colis')));
  }
  const dormant=E.filter(a=>a.statut==='En vente'&&(Date.now()-a.ajout)/DAY>=DORM).length;
  if(dormant)pills.append(btn('↘ '+dormant+' article'+(dormant>1?'s':'')+' dorm'+(dormant>1?'ent':''),'dl-pill',()=>$('dl-dort')?.scrollIntoView({behavior:'smooth',block:'center'})));
  hello.append(pills);

  const grid=el('div','dl-grid');
  grid.append(hero(V),todo(),sales(V),sleeping(E));
  box.replaceChildren(hello,grid);
}
const baseDash=dash;
dash=function(){
  try{baseDash.apply(this,arguments);}
  finally{try{dashLite();}catch(e){console.error('Tableau de bord allégé',e);}}
};
window.dashLite=dashLite;
if(document.body.dataset.pg==='dash')dash();
})();
