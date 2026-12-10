/* ==========================================================================
   JUGA · Expéditions : fiche colis après chaque vente, page de suivi,
   rappels quand un colis n'est pas déposé dans le délai.
   Les données sont rangées dans l'article (champ envoi), donc synchronisées
   avec Supabase comme le reste du stock.
   ========================================================================== */
const COLIS_STEPS=[
  ['emballe','Emballer l’article','Protège-le, ajoute un petit mot si tu veux.'],
  ['bordereau','Imprimer et coller le bordereau','Bordereau Vinted ou code à présenter au point relais.'],
  ['depose','Déposer le colis','Au point relais ou au bureau de poste.'],
  ['livre','Colis livré','L’acheteur a reçu sa commande.']
];
const HOUR=36e5;
function colisDelay(){return (typeof jugaRule==='function'?jugaRule('colis'):48)*HOUR;}
function colisOf(a){return a&&a.statut==='Vendu'&&a.envoi?a.envoi:null;}
function colisState(a,now=Date.now()){
  const e=colisOf(a);if(!e)return null;
  const s=e.etapes||{};
  const due=(a.vente||e.cree)+colisDelay();
  if(s.livre)return {key:'livre',label:'Livré',due,late:false};
  if(s.depose)return {key:'transit',label:'En transit',due,late:false};
  return {key:'todo',label:'À expédier',due,late:now>due,left:due-now};
}
function colisLeft(ms){
  const h=Math.round(Math.abs(ms)/HOUR);
  const txt=h>72?Math.round(h/24)+' j':h<1?'moins d’1 h':h+' h';
  return ms<0?'En retard de '+txt:'Reste '+txt;
}
function colisUpdate(id,mutate){
  const data=Store.all(),item=data.find(a=>a.id===id);
  if(!item||!item.envoi)return null;
  item.envoi={...item.envoi,etapes:{...(item.envoi.etapes||{})}};
  mutate(item.envoi);
  Store.set(data);colisRefresh();
  return item;
}
function colisStart(id){
  const data=Store.all(),item=data.find(a=>a.id===id);
  if(!item||item.statut!=='Vendu')return;
  if(!item.envoi)item.envoi={cree:Date.now(),etapes:{},suivi:'',acheteur:''};
  Store.set(data);
}

/* Carte d'un colis, réutilisée dans la page et dans la fiche. */
function colisCard(a,{compact=false}={}){
  const e=a.envoi,st=colisState(a),s=e.etapes||{};
  const card=document.createElement('article');card.className='colis-card '+st.key+(st.late?' late':'');
  const head=document.createElement('div');head.className='colis-head';
  const ph=document.createElement('div');ph.className='colis-ph';
  if(a.photos&&a.photos[0]){const im=new Image();im.src=a.photos[0];im.alt='';im.loading='lazy';ph.append(im);}else ph.textContent='📦';
  const info=document.createElement('div');
  info.append(teamNode('strong',nm(a)),teamNode('small',eur(a.vendu)+' · vendu le '+new Date(a.vente).toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+(e.acheteur?' · '+e.acheteur:'')));
  const pill=teamNode('span',st.key==='todo'?colisLeft(st.left):st.label);pill.className='colis-pill '+st.key+(st.late?' late':'');
  head.append(ph,info,pill);card.append(head);

  const list=document.createElement('ol');list.className='colis-steps';
  COLIS_STEPS.forEach(([key,label,help],i)=>{
    const li=document.createElement('li');const done=!!s[key];
    const prevDone=i===0||!!s[COLIS_STEPS[i-1][0]];
    li.className=done?'done':prevDone?'next':'';
    const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(done));
    b.setAttribute('aria-label',(done?'Annuler : ':'Valider : ')+label);
    b.innerHTML='<span class="tick" aria-hidden="true"></span>';
    const txt=document.createElement('div');txt.append(teamNode('b',label));
    txt.append(teamNode('small',done?'Fait le '+new Date(s[key]).toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):help));
    b.onclick=()=>colisUpdate(a.id,env=>{
      if(env.etapes[key]){for(const [k] of COLIS_STEPS.slice(i))env.etapes[k]=null;}
      else{for(const [k] of COLIS_STEPS.slice(0,i+1))env.etapes[k]=env.etapes[k]||Date.now();}
    });
    li.append(b,txt);list.append(li);
  });
  card.append(list);

  const more=document.createElement('div');more.className='colis-more';
  const track=document.createElement('label');track.textContent='Numéro de suivi';
  const tIn=document.createElement('input');tIn.value=e.suivi||'';tIn.placeholder='Facultatif';tIn.autocomplete='off';
  tIn.onchange=()=>colisUpdate(a.id,env=>{env.suivi=tIn.value.trim();});
  track.append(tIn);
  const buyer=document.createElement('label');buyer.textContent='Acheteur';
  const bIn=document.createElement('input');bIn.value=e.acheteur||'';bIn.placeholder='Pseudo (facultatif)';bIn.autocomplete='off';
  bIn.onchange=()=>colisUpdate(a.id,env=>{env.acheteur=bIn.value.trim();});
  buyer.append(bIn);
  more.append(track,buyer);
  if(!compact||st.key!=='todo')card.append(more);else{const d=document.createElement('details');d.className='colis-extra';d.append(teamNode('summary','Suivi et acheteur'),more);card.append(d);}

  const actions=document.createElement('div');actions.className='colis-actions';
  const copy=document.createElement('button');copy.type='button';copy.className='btn s p';copy.textContent='Copier un message pour l’acheteur';
  copy.onclick=async()=>{
    const msg=s.depose
      ?'Bonjour, votre colis a bien été déposé'+(e.suivi?' (numéro de suivi : '+e.suivi+')':'')+'. Merci pour votre achat et bonne journée !'
      :'Bonjour, merci pour votre achat ! Je prépare votre colis et je le dépose très rapidement. Bonne journée !';
    try{await navigator.clipboard.writeText(msg);toast('Message copié');}catch{prompt('Copie ce message :',msg);}
  };
  actions.append(copy);
  if(!compact){
    const open=document.createElement('button');open.type='button';open.className='btn s p';open.textContent='Voir l’article';
    open.onclick=()=>edit(a.id);
    const stop=document.createElement('button');stop.type='button';stop.className='btn s p';stop.textContent='Ne plus suivre';
    stop.onclick=()=>{if(!confirm('Retirer ce colis du suivi ? La vente reste enregistrée.'))return;const D=Store.all(),it=D.find(x=>x.id===a.id);if(it){delete it.envoi;Store.set(D);colisRefresh();}};
    actions.append(open,stop);
  }
  card.append(actions);
  return card;
}

/* ---------- Page Expéditions ---------- */
(()=>{
  const section=document.createElement('section');section.className='pg';section.id='p-colis';
  section.innerHTML=`<div class="hero"><h1>Expéditions</h1><p>Chaque vente devient un colis à suivre, de l’emballage à la livraison.</p></div>
  <div class="colis-stats" id="colis-stats"></div>
  <div class="colis-bar"><div class="row" id="colis-filter"></div><button type="button" class="btn s" id="colis-add">Suivre une vente passée</button></div>
  <div id="colis-list"></div>`;
  document.querySelector('main').append(section);
  HERO.colis=['Expéditions','Chaque vente devient un colis à suivre.'];
  const navBtn=document.createElement('button');navBtn.id='n-colis';navBtn.textContent='Expéditions';navBtn.onclick=()=>go('colis');
  $('main-nav').append(navBtn);
  if(typeof jugaBuildNav==='function')jugaBuildNav();

  S.colis='À expédier';
  window.colisPage=function(){
    const all=workspaceStock().filter(colisOf),now=Date.now();
    const rows=all.map(a=>({a,st:colisState(a,now)}));
    const todo=rows.filter(r=>r.st.key==='todo'),late=todo.filter(r=>r.st.late),transit=rows.filter(r=>r.st.key==='transit');
    const delivered=rows.filter(r=>r.st.key==='livre'&&now-(r.a.envoi.etapes.livre||0)<30*864e5);
    const stats=$('colis-stats');stats.replaceChildren();
    for(const [label,value,cls] of [['À expédier',todo.length,''],['En retard',late.length,late.length?'bad':''],['En transit',transit.length,''],['Livrés (30 j)',delivered.length,'']]){
      const c=document.createElement('div');c.className='card colis-stat';c.append(teamNode('small',label));const b=teamNode('b',String(value));if(cls)b.className=cls;c.append(b);stats.append(c);
    }
    chips('colis-filter',['À expédier','En transit','Livrés','Tous'],()=>S.colis,v=>{S.colis=v;colisPage();});
    const map={'À expédier':'todo','En transit':'transit','Livrés':'livre'};
    const shown=rows.filter(r=>S.colis==='Tous'||r.st.key===map[S.colis])
      .sort((x,y)=>x.st.key==='todo'&&y.st.key==='todo'?x.st.due-y.st.due:(y.a.vente||0)-(x.a.vente||0));
    const list=$('colis-list');list.replaceChildren();
    if(!shown.length){
      const empty=document.createElement('div');empty.className='card colis-empty';
      empty.append(teamNode('strong',S.colis==='À expédier'?'Aucun colis à préparer':'Rien ici pour le moment'));
      empty.append(teamNode('p',all.length?'Change de filtre pour voir les autres colis.':'Dès que tu enregistres une vente, sa fiche colis apparaît ici.'));
      list.append(empty);return;
    }
    const grid=document.createElement('div');grid.className='colis-grid';
    for(const {a} of shown)grid.append(colisCard(a));
    list.append(grid);
  };
  $('colis-add').onclick=()=>{
    const recent=workspaceStock().filter(a=>a.statut==='Vendu'&&!a.envoi).sort((x,y)=>(y.vente||0)-(x.vente||0)).slice(0,30);
    const dlg=$('colis-pick');const list=dlg.querySelector('.colis-pick-list');list.replaceChildren();
    if(!recent.length)list.append(teamNode('p','Toutes tes ventes sont déjà suivies.'));
    for(const a of recent){
      const b=document.createElement('button');b.type='button';
      b.append(teamNode('strong',nm(a)),teamNode('small',eur(a.vendu)+' · '+new Date(a.vente).toLocaleDateString('fr-FR')));
      b.onclick=()=>{colisStart(a.id);dlg.close();S.colis='À expédier';colisPage();colisRefresh();};
      list.append(b);
    }
    dlg.showModal();
  };
  const pick=document.createElement('dialog');pick.id='colis-pick';pick.setAttribute('aria-labelledby','colis-pick-title');
  pick.innerHTML='<div class="set-head"><h2 id="colis-pick-title">Suivre une vente passée</h2><button class="ic" type="button" aria-label="Fermer">×</button></div><div class="colis-pick-list"></div>';
  pick.querySelector('.ic').onclick=()=>pick.close();
  document.body.append(pick);

  /* ---------- Fiche colis juste après une vente ---------- */
  const sheet=document.createElement('dialog');sheet.id='colis-dialog';sheet.setAttribute('aria-labelledby','colis-title');
  sheet.innerHTML='<div class="set-head"><div><h2 id="colis-title">Fiche colis</h2><p class="note" id="colis-sub"></p></div><button class="ic" type="button" aria-label="Fermer">×</button></div><div id="colis-sheet"></div><div class="colis-sheet-foot"><button type="button" class="btn s" id="colis-later">Plus tard</button><button type="button" class="btn" id="colis-goto">Voir toutes les expéditions</button></div>';
  document.body.append(sheet);
  sheet.querySelector('.set-head .ic').onclick=()=>sheet.close();
  $('colis-later').onclick=()=>sheet.close();
  $('colis-goto').onclick=()=>{sheet.close();go('colis');};
  let sheetId=null;
  window.openColis=(id,fresh)=>{
    colisStart(id);
    const a=Store.all().find(x=>x.id===id);if(!a)return;
    sheetId=id;
    $('colis-sub').textContent=fresh?'Vente enregistrée ✓ Coche chaque étape au fur et à mesure. À déposer sous '+Math.round(colisDelay()/HOUR)+' h.':'Coche chaque étape au fur et à mesure.';
    $('colis-sheet').replaceChildren(colisCard(a,{compact:true}));
    if(!sheet.open)sheet.showModal();
    colisRefresh();
  };
  sheet.addEventListener('close',()=>{sheetId=null;});

  /* ---------- Rafraîchissements, badge, rappels ---------- */
  window.colisRefresh=function(){
    const rows=workspaceStock().filter(colisOf).map(a=>colisState(a)).filter(s=>s.key==='todo');
    const late=rows.filter(s=>s.late).length;
    if(typeof jugaBadge==='function')jugaBadge('colis',rows.length,late>0);
    if(document.body.dataset.pg==='colis')colisPage();
    if(sheetId!==null&&sheet.open){const a=Store.all().find(x=>x.id===sheetId);if(a&&a.envoi)$('colis-sheet').replaceChildren(colisCard(a,{compact:true}));}
    colisBanner();
  };
  function colisBanner(){
    let box=$('colis-alert');
    const late=workspaceStock().filter(colisOf).map(a=>({a,st:colisState(a)})).filter(r=>r.st.key==='todo');
    if(!late.length){box?.remove();return;}
    if(!box){box=document.createElement('button');box.type='button';box.id='colis-alert';box.onclick=()=>{S.colis='À expédier';go('colis');};}
    const lateN=late.filter(r=>r.st.late).length;
    box.className='colis-alert'+(lateN?' late':'');
    box.replaceChildren(teamNode('b',lateN?lateN+(lateN>1?' colis en retard':' colis en retard'):late.length+(late.length>1?' colis à expédier':' colis à expédier')),
      teamNode('span',lateN?'Le délai de '+Math.round(colisDelay()/HOUR)+' h est dépassé. Ouvre les expéditions →':'Prochain délai : '+colisLeft(Math.min(...late.map(r=>r.st.left)))+' →'));
    const dashPg=$('p-dash'),anchor=dashPg.querySelector('.hero');
    if(box.parentElement!==dashPg)anchor?anchor.after(box):dashPg.prepend(box);
  }
  function notifyLate(){
    if(typeof Notification!=='function'||Notification.permission!=='granted')return;
    let seen;try{seen=new Set(JSON.parse(localStorage.getItem('juga-colis-notifies')||'[]'));}catch{seen=new Set();}
    for(const a of Store.all().filter(colisOf)){
      const st=colisState(a);
      if(st.key==='todo'&&st.late&&!seen.has(a.id)){
        try{new Notification('Colis en retard',{body:nm(a)+' n’est pas encore déposé.',icon:'assets/icon-192.png',tag:'colis-'+a.id});}catch{}
        seen.add(a.id);
      }
    }
    localStorage.setItem('juga-colis-notifies',JSON.stringify([...seen].slice(-200)));
  }
  setInterval(()=>{if(!document.hidden){colisRefresh();notifyLate();}},5*60e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){colisRefresh();notifyLate();}});

  /* Brancher la page, l'accueil et « Aujourd'hui » */
  const baseGo=go;
  go=function(page){baseGo(page);if(page==='colis')colisPage();colisRefresh();};
  const baseToday=today;
  today=function(){
    baseToday();
    const out=$('t-out');
    const rows=workspaceStock().filter(colisOf).map(a=>({a,st:colisState(a)})).filter(r=>r.st.key==='todo').sort((x,y)=>x.st.due-y.st.due);
    if(!rows.length)return;
    out.querySelector('.vide')?.remove();
    const c=document.createElement('div');c.className='card';
    c.append(teamNode('h2','Colis à expédier'));
    for(const {a,st} of rows){
      const r=document.createElement('div');r.className='hb';r.style.gridTemplateColumns='1fr auto auto';
      const t=teamNode('span',nm(a)),info=teamNode('span',colisLeft(st.left));info.className=st.late?'bad':'pr';
      const b=document.createElement('button');b.className='btn s p';b.textContent='Fiche colis';b.onclick=()=>openColis(a.id);
      r.append(t,info,b);c.append(r);
    }
    out.children[0]?out.children[0].after(c):out.append(c);
  };
  const baseSet=Store.set;
  Store.set=d=>{const r=baseSet(d);queueMicrotask(()=>colisRefresh());return r;};
  colisRefresh();
})();
