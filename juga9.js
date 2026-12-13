/* ==========================================================================
   JUGA · Version 9
   - Prénoms de l'équipe réglables (chaque compte = une équipe séparée)
   - Baisse automatique des prix en vente, avec rappel « à changer sur Vinted »
   - Étiquettes QR pour les sacs et bacs de rangement
   - Récap annuel et alerte DAC7
   - Annonce rédigée par Jugia
   - Réglages : part des ventes en commun, bilans par notification
   Chargé en dernier : il s'appuie sur les fonctions globales des autres fichiers.
   ========================================================================== */
(()=>{
'use strict';
const h=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const button=(text,cls,fn)=>{const b=h('button',cls,text);b.type='button';if(fn)b.onclick=fn;return b;};
const bud=()=>{try{return BUD;}catch(e){return null;}};
const ready=()=>!uid||BLOADED;
const DAYMS=864e5;
const DEFAULT_NAMES=['Gatien','Jules'];
const DAC7={ventes:30,montant:2000};
const pageNow=()=>document.body.dataset.pg||'dash';
function refresh(){try{go(pageNow());}catch(e){}}
function dialog(id,title){
  let d=$(id);
  if(!d){d=h('dialog','j9-dlg');d.id=id;document.body.append(d);d.addEventListener('click',e=>{if(e.target===d)d.close();});}
  d.replaceChildren();
  const head=h('div','j9-head');head.append(h('h2','',title),button('×','j9-x',()=>d.close()));
  const body=h('div','j9-body');d.append(head,body);
  return {d,body};
}

/* ======================================================================
   1. ÉQUIPE · prénoms réglables
   ====================================================================== */
function teamNames(){
  const b=bud(),n=b&&b.equipe&&Array.isArray(b.equipe.noms)?b.equipe.noms.map(x=>String(x||'').trim()):null;
  return n&&n.length===2&&n.every(Boolean)&&n[0]!==n[1]?n:DEFAULT_NAMES.slice();
}
/* Remplace les prénoms partout dans l'interface (listes, boutons d'espace, auteurs du chat). */
function applyNames(next,render=true){
  const old=workspaceNames.slice();
  if(old.join('|')===next.join('|'))return false;
  const map=new Map(old.map((o,i)=>[o,next[i]]));
  workspaceNames.splice(0,workspaceNames.length,...next);
  for(const o of document.querySelectorAll('option')){
    const v=o.hasAttribute('value')?o.value:o.textContent;
    if(!map.has(v))continue;
    if(o.hasAttribute('value'))o.value=map.get(v);
    if(o.textContent===v)o.textContent=map.get(v);
  }
  for(const n of document.querySelectorAll('[data-member],[data-name]')){
    for(const key of ['member','name']){
      const v=n.dataset[key];
      if(v&&map.has(v)){n.dataset[key]=map.get(v);if(n.textContent.trim()===v)n.textContent=map.get(v);}
    }
  }
  try{localStorage.setItem('juga-equipe',JSON.stringify(next));}catch(e){}
  if(map.has(teamMember)){teamMember=map.get(teamMember);localStorage.setItem('fusiona-espace',teamMember);}
  else if(!teamMember){const saved=localStorage.getItem('fusiona-espace');if(saved&&next.includes(saved)&&!old.includes(saved))teamMember=saved;}
  if(render){try{teamRender();}catch(e){}refresh();}
  return true;
}
/* Renommer après coup : on déplace aussi les données déjà rangées sous l'ancien prénom. */
async function renameTeam(next){
  const old=workspaceNames.slice(),map=new Map(old.map((o,i)=>[o,next[i]]).filter(([a,b])=>a!==b));
  if(!map.size)return;
  if(uid&&sb){
    for(const [o,n] of map){
      const r=await sb.from('fusiona_equipe').update({member:n}).eq('user_id',uid).eq('member',o);
      if(r.error){
        const sqlMissing=['23514','PGRST204','42703'].includes(r.error.code);
        throw Error(sqlMissing?'Lance d’abord le fichier juga-v9.sql dans Supabase (SQL Editor), puis réessaie.':'Renommage impossible : '+r.error.message);
      }
    }
  }else if(typeof teamRows!=='undefined'){for(const r of teamRows)if(map.has(r.member))r.member=map.get(r.member);}
  const D=Store.all();let n=0;
  for(const a of D)if(map.has(a.member)){a.member=map.get(a.member);n++;}
  if(n)Store.set(D);
  const b=bud();
  for(const k of ['apports','depenses','viseur','events'])for(const x of b[k]||[])if(map.has(x.member))x.member=map.get(x.member);
  for(const k of Object.keys(b)){
    const i=k.lastIndexOf('_');if(i<1)continue;
    const who=k.slice(i+1);
    if(map.has(who)){b[k.slice(0,i)+'_'+map.get(who)]=b[k];delete b[k];}
  }
  for(const [o,nw] of map){
    for(const prefix of ['fusiona-obj_','juga-today:']){
      const v=localStorage.getItem(prefix+o);if(v!=null){localStorage.setItem(prefix+nw,v);localStorage.removeItem(prefix+o);}
    }
  }
  b.equipe={noms:next.slice()};
  bsave();
  applyNames(next);
}
function isNewAccount(){
  const b=bud();
  if(!uid||!BLOADED||!b||b.equipe)return false;
  if(Store.all().length)return false;
  if(['apports','depenses','viseur','events'].some(k=>(b[k]||[]).length))return false;
  return !Object.keys(b).some(k=>/^(regle_|plafond_|objectif)/.test(k));
}
function onboarding(){
  if(!isNewAccount()||$('j9-welcome')?.open)return;
  const {d,body}=dialog('j9-welcome','Bienvenue sur Juga');
  d.querySelector('.j9-x').remove();
  body.append(h('p','','Ton compte est l’espace de ton équipe : vos articles, ventes et messages ne sont visibles que par vous. Comment s’appellent les deux membres ?'));
  const f=h('form','j9-form');
  const inputs=[1,2].map(i=>{const l=h('label','','Prénom '+i);const x=h('input');x.required=true;x.maxLength=24;x.autocomplete='off';l.append(x);f.append(l);return x;});
  const msg=h('p','j9-err');
  const ok=button('Commencer','btn');ok.type='submit';
  f.append(msg,ok);
  f.onsubmit=e=>{
    e.preventDefault();
    const names=inputs.map(x=>x.value.trim().replace(/\s+/g,' '));
    if(names.some(n=>!n)){msg.textContent='Indique les deux prénoms.';return;}
    if(names[0].toLowerCase()===names[1].toLowerCase()){msg.textContent='Les deux prénoms doivent être différents.';return;}
    const b=bud();b.equipe={noms:names};bsave();applyNames(names);d.close();
    toast('Bienvenue '+names.join(' et ')+' !');
  };
  body.append(f);
  d.addEventListener('cancel',e=>e.preventDefault());
  d.showModal();inputs[0].focus();
}

/* ======================================================================
   2. OBJECTIF DU MOIS · reprise de l'ancien objectif enregistré sur l'appareil
   ====================================================================== */
function migrateGoal(){
  const b=bud();if(!b||!BLOADED||!uid)return;
  let changed=false;
  for(const m of ['',...workspaceNames]){
    const k=m?'objectif_'+m:'objectif',lk=m?'fusiona-obj_'+m:'fusiona-obj';
    if(b[k]==null){const v=+localStorage.getItem(lk)||0;if(v>0){b[k]=v;changed=true;}}
  }
  if(changed)bsave();
}

/* ======================================================================
   3. BAISSE AUTOMATIQUE DES PRIX (articles « En vente »)
   ====================================================================== */
function dropCfg(){
  const c=(bud()||{}).baisse_auto||{};
  return {on:!!c.on,jours:+c.jours>0?Math.round(+c.jours):30,pct:+c.pct>0?Math.min(60,Math.round(+c.pct)):10};
}
function setDrop(patch){const b=bud();b.baisse_auto={...dropCfg(),...patch};bsave();autoDrop();}
function autoDrop(){
  const c=dropCfg();
  if(!c.on||!ready())return 0;
  const D=Store.all(),now=Date.now();let n=0;
  for(const a of D){
    if(a.statut!=='En vente'||!(a.prix>0))continue;
    const since=Math.max(a.enVente||a.ajout||now,a.baisseAuto||0);
    if(now-since<c.jours*DAYMS)continue;
    const np=Math.max(Math.round(a.prix*(1-c.pct/100)),Math.ceil(cout(a)));
    a.baisseAuto=now;
    if(np>=a.prix)continue; /* déjà au prix plancher : on note juste la date */
    a.majVinted={avant:a.majVinted&&a.majVinted.avant||a.prix,le:now};
    a.prix=np;n++;
  }
  if(n||D.some(a=>a.baisseAuto===now)){Store.set(D);}
  if(n){toast(n+' prix baissé'+(n>1?'s':'')+' automatiquement · à changer sur Vinted (voir Aujourd’hui)');refresh();}
  return n;
}
setInterval(autoDrop,36e5);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')autoDrop();});

/* ======================================================================
   4. ÉTIQUETTES QR DE RANGEMENT
   ====================================================================== */
const QR_LIB='https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
function loadQR(){
  if(window.qrcode)return Promise.resolve();
  return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=QR_LIB;s.onload=ok;s.onerror=()=>ko(Error('Impossible de charger le générateur de QR codes. Vérifie la connexion.'));document.head.append(s);});
}
function qrSvg(text,margin){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag(4,margin==null?8:margin);}
const placeKey=s=>String(s||'').trim().toLowerCase();
const placeLink=loc=>location.origin+location.pathname+'#rangement='+encodeURIComponent(loc);
function places(){
  const m=new Map();
  for(const a of Store.all()){
    const loc=String(a.location||'').trim();if(!loc)continue;
    const waiting=a.statut!=='Vendu'||(typeof colisOf==='function'&&colisOf(a)&&!(a.envoi&&a.envoi.etapes&&(a.envoi.etapes.depose||a.envoi.etapes.livre)));
    const k=placeKey(loc),p=m.get(k)||{loc,n:0};if(waiting)p.n++;m.set(k,p);
  }
  return [...m.values()].sort((x,y)=>x.loc.localeCompare(y.loc,'fr',{numeric:true}));
}
function openLabels(){
  const {d,body}=dialog('j9-labels','Étiquettes de rangement');
  body.append(h('p','note','Colle une étiquette sur chaque sac ou bac. En la scannant avec l’appareil photo du téléphone, Juga s’ouvre sur la liste de ce qu’il contient.'));
  const list=h('div','j9-places'),chosen=new Set();
  const draw=()=>{
    list.replaceChildren();
    const all=places();
    for(const x of extra)if(!all.some(p=>placeKey(p.loc)===placeKey(x)))all.push({loc:x,n:0});
    if(!all.length)list.append(h('p','tm-empty','Aucun emplacement pour l’instant. Indique un emplacement dans la fiche des articles, ou ajoute-en un ci-dessous.'));
    for(const p of all){
      const l=h('label','j9-place'),c=h('input');c.type='checkbox';c.checked=chosen.has(p.loc);
      c.onchange=()=>{c.checked?chosen.add(p.loc):chosen.delete(p.loc);go2.disabled=!chosen.size;};
      l.append(c,h('b','',p.loc),h('small','',p.n+' article'+(p.n>1?'s':'')));list.append(l);
    }
  };
  const extra=[];
  const add=h('form','j9-row'),inp=h('input');inp.placeholder='Nouvel emplacement (ex. Sac 4, Bac bleu)';inp.maxLength=40;
  const addB=button('Ajouter','btn s');addB.type='submit';add.append(inp,addB);
  add.onsubmit=e=>{e.preventDefault();const v=inp.value.trim();if(!v)return;extra.push(v);chosen.add(v);inp.value='';draw();go2.disabled=false;};
  const tools=h('div','j9-row');
  const allB=button('Tout cocher','btn s',()=>{places().forEach(p=>chosen.add(p.loc));extra.forEach(x=>chosen.add(x));draw();go2.disabled=!chosen.size;});
  const go2=button('Imprimer les étiquettes','btn',()=>printLabels([...chosen]));go2.disabled=true;
  tools.append(allB,go2);
  /* Format d'étiquette (imprimante thermique) + aperçu en taille réelle */
  const fmtBox=h('div','j9-fmt');
  const prev=h('div','j9-lab-prev');
  const drawFmt=()=>{
    const cur=labelFormat();
    fmtBox.replaceChildren(h('b','','Format'));
    const seg=h('div','j9-seg');
    for(const [k,f] of Object.entries(LABEL_FORMATS)){
      const b=button(f.nom,'chip'+(k===cur?' on':''),()=>{localStorage.setItem('juga-label-format',k);drawFmt();});
      b.setAttribute('aria-pressed',String(k===cur));seg.append(b);
    }
    fmtBox.append(seg,h('small','',LABEL_FORMATS[cur].aide));
    const sample=[...chosen][0]||places()[0]?.loc||'Sac 3';
    loadQR().then(()=>{prev.innerHTML=`<div class="j9-tl-wrap" data-f="${cur}">${labelHTML(sample,cur)}</div><small>Aperçu en taille réelle</small>`;})
      .catch(()=>{prev.textContent='Aperçu indisponible hors connexion.';});
  };
  body.append(list,add,fmtBox,prev,tools);draw();drawFmt();d.showModal();
}
/* Impression dans la page (pas de fenêtre pop-up, plus fiable sur iPhone). */
function printSheet(html,pageCss){
  let box=$('j9-print');
  if(!box){box=h('div');box.id='j9-print';document.body.append(box);}
  box.innerHTML=html;
  $('j9-page')?.remove();
  if(pageCss){const st=h('style');st.id='j9-page';st.textContent='@media print{'+pageCss+'}';document.head.append(st);}
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  document.body.classList.add('j9-printing');
  const done=()=>{document.body.classList.remove('j9-printing');box.replaceChildren();$('j9-page')?.remove();removeEventListener('afterprint',done);};
  addEventListener('afterprint',done);
  setTimeout(()=>window.print(),80);
}
const escH=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* Étiquettes pour imprimante thermique : une étiquette par page, noir pur, sans bordure. */
const LABEL_FORMATS={
  '50x30':{nom:'50 × 30 mm',w:50,h:30,aide:'Le format le plus courant des petites imprimantes thermiques.'},
  '40x30':{nom:'40 × 30 mm',w:40,h:30,aide:'Pour les rouleaux plus étroits.'},
  '62x29':{nom:'62 × 29 mm',w:62,h:29,aide:'Rouleaux Brother DK (QL-500, QL-700, QL-800…).'},
  '57x32':{nom:'Ticket 57 mm',w:57,h:32,aide:'Imprimante à tickets de caisse 57 mm : coupe entre chaque étiquette.'},
  'a4':{nom:'Feuille A4',w:50,h:30,aide:'Planche de 27 étiquettes 50 × 30 mm à découper, pour une imprimante classique.'}
};
function labelFormat(){const k=localStorage.getItem('juga-label-format');return LABEL_FORMATS[k]?k:'50x30';}
function labelHTML(loc,fmt){
  const f=LABEL_FORMATS[fmt]||LABEL_FORMATS['50x30'];
  const n=String(loc).length,scale=f.w<45?.82:f.w>55?1.12:1;
  const size=(n<=6?17:n<=10?14:n<=16?11:n<=24?9:7.5)*scale;
  return `<div class="tl" style="--w:${f.w}mm;--h:${f.h}mm;--fs:${size.toFixed(1)}pt">${qrSvg(placeLink(loc),0)}<div class="tx"><span class="k">JUGA</span><b>${escH(loc)}</b><small>Scanne pour voir le contenu</small></div></div>`;
}
async function printLabels(locs){
  if(!locs.length)return;
  try{await loadQR();}catch(e){toast(e.message);return;}
  const fmt=labelFormat(),f=LABEL_FORMATS[fmt];
  const cards=locs.map(loc=>labelHTML(loc,fmt)).join('');
  const page=fmt==='a4'?'@page{size:A4;margin:8mm}':`@page{size:${f.w}mm ${f.h}mm;margin:0}`;
  printSheet(`<div class="j9-tls" data-f="${fmt}">${cards}</div>`,page);
}
function openPlace(loc){
  const k=placeKey(loc);
  const items=Store.all().filter(a=>placeKey(a.location)===k);
  const toShip=items.filter(a=>a.statut==='Vendu'&&typeof colisOf==='function'&&colisOf(a)&&!(a.envoi&&a.envoi.etapes&&(a.envoi.etapes.depose||a.envoi.etapes.livre)));
  const live=items.filter(a=>a.statut!=='Vendu');
  const {d,body}=dialog('j9-place','📦 '+loc);
  const section=(title,rows,fn)=>{
    if(!rows.length)return;
    body.append(h('h3','j9-sub',title+' · '+rows.length));
    const ul=h('ul','j9-items');
    for(const a of rows){
      const li=h('li');const b=button('','j9-item',()=>{d.close();fn(a);});
      const ph=a.photos&&a.photos[0];
      const im=h(ph?'img':'span','j9-thumb');if(ph){im.src=ph;im.alt='';}
      const t=h('span','j9-item-t');t.append(h('b','',nm(a)),h('small','',[a.taille&&'taille '+a.taille,a.statut,a.prix?eur(a.prix):''].filter(Boolean).join(' · ')));
      b.append(im,t);li.append(b);ul.append(li);
    }
    body.append(ul);
  };
  section('À expédier',toShip,a=>openColis(a.id));
  section('Dans ce rangement',live,a=>edit(a.id));
  if(!toShip.length&&!live.length)body.append(h('p','tm-empty','Rien n’est rangé ici pour l’instant.'));
  body.append(button('＋ Ranger un nouvel article ici','btn s',()=>{d.close();reset();go('new');const f=$('storage-place');if(f)f.value=loc;}));
  d.showModal();
}
/* Lien ouvert depuis une étiquette : on attend que le stock soit chargé. */
let pendingPlace=null;
function readHash(){
  const m=location.hash.match(/^#rangement=(.+)$/);
  if(m){pendingPlace=decodeURIComponent(m[1]);history.replaceState(null,'',location.pathname+location.search);}
  if(location.hash==='#inscription'){
    history.replaceState(null,'',location.pathname+location.search);
    wantSignup=true;
    setTimeout(()=>{if(wantSignup&&!uid){wantSignup=false;authView('signup');}},1500);
  }
}
/* Lien « Créer un compte » de la page vitrine : on montre l'inscription au lieu de la connexion. */
let wantSignup=false;
const baseAuthView=authView;
authView=function(v,...rest){if(wantSignup&&v==='login'){wantSignup=false;v='signup';}return baseAuthView.call(this,v,...rest);};
function tryPlace(tries=0){
  if(!pendingPlace)return;
  const loaded=GUEST||uid&&Store.all().length||tries>40;
  if(!loaded){setTimeout(()=>tryPlace(tries+1),500);return;}
  const loc=pendingPlace;pendingPlace=null;openPlace(loc);
}
addEventListener('hashchange',()=>{readHash();tryPlace();});

/* ======================================================================
   5. RÉCAP ANNUEL + ALERTE DAC7
   ====================================================================== */
const soldIn=(year,member)=>Store.all().filter(a=>a.statut==='Vendu'&&a.vente&&new Date(a.vente).getFullYear()===year&&(member==null||(a.member||'')===member));
const sum=(V,f)=>V.reduce((t,a)=>t+(+f(a)||0),0);
function dac7Mode(){return (bud()||{}).dac7==='personne'?'personne':'compte';}
function dac7(year=new Date().getFullYear()){
  const groups=dac7Mode()==='personne'?workspaceNames.map(n=>[n,soldIn(year,n)]):[['Le compte Vinted',soldIn(year)]];
  return groups.map(([who,V])=>{
    const n=V.length,ca=sum(V,a=>a.vendu);
    const level=n>=DAC7.ventes||ca>=DAC7.montant?'atteint':n>=DAC7.ventes*.8||ca>=DAC7.montant*.8?'proche':'ok';
    return {who,n,ca,level};
  });
}
function dac7Text(g){
  return g.who+' : '+g.n+' vente'+(g.n>1?'s':'')+' et '+eur(g.ca)+' cette année'+(g.level==='atteint'?' · seuil DAC7 dépassé':' · seuil DAC7 bientôt atteint');
}
function dac7Banner(){
  const box=$('dl');if(!box||!uid&&!GUEST)return;
  box.parentElement.querySelector(':scope > .j9-dac7')?.remove();
  const hot=dac7().filter(g=>g.level!=='ok');
  if(!hot.length)return;
  const bad=hot.some(g=>g.level==='atteint');
  const card=h('section','card j9-dac7'+(bad?' bad':''));
  card.append(h('b','',(bad?'⚠ ':'ℹ ')+'Seuil DAC7'));
  for(const g of hot)card.append(h('p','',dac7Text(g)));
  card.append(h('small','','Au-delà de 30 ventes ou 2 000 € dans l’année, Vinted transmet tes ventes aux impôts. Ce n’est pas forcément un impôt à payer, mais garde tes preuves d’achat.'));
  card.append(button('Voir le récap annuel →','dl-link',()=>openRecap()));
  box.before(card);
}
function recapData(year,member){
  const V=soldIn(year,member);
  const months=Array.from({length:12},(_,m)=>{const M=V.filter(a=>new Date(a.vente).getMonth()===m);return {m,n:M.length,ca:sum(M,a=>a.vendu),b:sum(M,a=>a.vendu-cout(a))};});
  const brands=new Map();for(const a of V){const k=a.marque||'Sans marque';const x=brands.get(k)||{k,n:0,b:0};x.n++;x.b+=a.vendu-cout(a);brands.set(k,x);}
  return {V,n:V.length,ca:sum(V,a=>a.vendu),cost:sum(V,cout),b:sum(V,a=>a.vendu-cout(a)),months,brands:[...brands.values()].sort((x,y)=>y.b-x.b).slice(0,5)};
}
const MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
function openRecap(){
  const {d,body}=dialog('j9-recap','Récap annuel');
  const years=[...new Set(Store.all().filter(a=>a.statut==='Vendu'&&a.vente).map(a=>new Date(a.vente).getFullYear()).concat(new Date().getFullYear()))].sort((a,b)=>b-a);
  let year=years[0],member=teamMember?teamMember:null;
  const bar=h('div','j9-row');
  const ys=h('select');for(const y of years)ys.append(new Option(String(y),y));ys.onchange=()=>{year=+ys.value;draw();};
  const ms=h('select');ms.append(new Option('Toute l’équipe',''));for(const n of workspaceNames)ms.append(new Option(n,n));ms.append(new Option('En commun','§'));
  ms.value=member==null?'':member;ms.onchange=()=>{member=ms.value===''?null:ms.value==='§'?'':ms.value;draw();};
  bar.append(ys,ms);
  const out=h('div','j9-recap');
  const acts=h('div','j9-row');
  acts.append(button('Imprimer / PDF','btn',()=>printRecap(year,member)),button('Exporter les ventes (CSV)','btn s',()=>csv(year,member)));
  function draw(){
    const r=recapData(year,member);out.replaceChildren();
    const k=h('div','j9-kpis');
    for(const [l,v] of [['Ventes',String(r.n)],['Chiffre d’affaires',eur(r.ca)],['Coût des articles vendus',eur(r.cost)],['Bénéfice',eur(r.b)],['Panier moyen',r.n?eur(r.ca/r.n):'—']]){const x=h('div');x.append(h('small','',l),h('b','',v));k.append(x);}
    out.append(k);
    const box=h('div','j9-dac7-line');
    for(const x of dac7(year))box.append(h('p',x.level==='ok'?'':'warn',x.who+' : '+x.n+' / '+DAC7.ventes+' ventes · '+eur(x.ca)+' / '+eur(DAC7.montant)+(x.level==='atteint'?' · seuil DAC7 dépassé':x.level==='proche'?' · seuil DAC7 proche':' · sous le seuil DAC7')));
    out.append(box);
    const t=h('table','j9-table');t.innerHTML='<thead><tr><th>Mois</th><th>Ventes</th><th>CA</th><th>Bénéfice</th></tr></thead>';
    const tb=h('tbody');for(const m of r.months){const tr=h('tr');tr.append(h('td','',MONTHS[m.m]),h('td','',String(m.n)),h('td','',eur(m.ca)),h('td','',eur(m.b)));tb.append(tr);}
    t.append(tb);out.append(t);
    if(r.brands.length){out.append(h('h3','j9-sub','Marques les plus rentables'));const ul=h('ul','j9-brands');for(const x of r.brands)ul.append(h('li','',x.k+' · '+x.n+' vente'+(x.n>1?'s':'')+' · '+eur(x.b)));out.append(ul);}
    out.append(h('p','note','Les chiffres viennent des ventes enregistrées dans Juga. Pour ta déclaration, vérifie-les avec le relevé annuel de Vinted.'));
  }
  body.append(bar,out,acts);draw();d.showModal();
}
function printRecap(year,member){
  const r=recapData(year,member),who=member==null?'Toute l’équipe':member||'En commun';
  printSheet(`<div class="j9-rec"><h1>JUGA · Récap ${year}</h1><p>${escH(who)} · édité le ${new Date().toLocaleDateString('fr-FR')}</p>
  <div class="k"><div><small>Ventes</small><b>${r.n}</b></div><div><small>Chiffre d’affaires</small><b>${eur(r.ca)}</b></div><div><small>Coût des articles</small><b>${eur(r.cost)}</b></div><div><small>Bénéfice</small><b>${eur(r.b)}</b></div><div><small>Panier moyen</small><b>${r.n?eur(r.ca/r.n):'—'}</b></div></div>
  <table><thead><tr><th>Mois</th><th>Ventes</th><th>CA</th><th>Bénéfice</th></tr></thead><tbody>${r.months.map(m=>`<tr><td>${MONTHS[m.m]}</td><td>${m.n}</td><td>${eur(m.ca)}</td><td>${eur(m.b)}</td></tr>`).join('')}</tbody></table>
  <p>Seuil DAC7 : 30 ventes ou 2 000 € dans l’année. ${dac7(year).map(g=>escH(g.who)+' : '+g.n+' ventes, '+eur(g.ca)).join(' · ')}</p>
  <p>Chiffres issus des ventes enregistrées dans Juga. À vérifier avec le relevé annuel de Vinted.</p></div>`);
}
function csv(year,member){
  const r=recapData(year,member),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',n=v=>String(Math.round((+v||0)*100)/100).replace('.',',');
  const lines=[['Date de vente','Article','Marque','Taille','Espace','Prix d’achat','Frais','Prix de vente','Bénéfice'].map(q).join(';')];
  for(const a of r.V.slice().sort((x,y)=>x.vente-y.vente))lines.push([new Date(a.vente).toLocaleDateString('fr-FR'),a.nom,a.marque,a.taille,a.member||'En commun',n(a.achat),n(a.frais),n(a.vendu),n(a.vendu-cout(a))].map((v,i)=>i>=5?v:q(v)).join(';'));
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['﻿'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  link.download='juga-ventes-'+year+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000);
}

/* ======================================================================
   6. ANNONCE RÉDIGÉE PAR JUGIA
   ====================================================================== */
const ANNONCE_PROMPT='Tu rédiges des annonces Vinted en français pour des revendeurs de vêtements. Titre de 60 caractères maximum : type d’article, marque, couleur, taille. Description de 4 à 8 lignes : ce qu’est l’article, l’état décrit honnêtement, les détails fournis, l’envoi soigné. N’invente aucune information absente de la fiche (matière, mesures, défauts, année). Ton simple et pro, 3 émojis maximum. Termine par 3 à 5 hashtags utiles. Réponds en JSON {"titre":string,"description":string}.';
function fiche(){
  const v=read();
  return {article:v.nom,marque:v.marque,taille:v.taille,couleur:v.couleur,etat:v.etat,categorie:v.cat,details:v.details,prix:v.prix};
}
async function writeAd(){
  const f=fiche();
  if(!f.article||!f.marque){toast('Indique au moins l’article et la marque.');return null;}
  const request=JSON.stringify({fiche:f});
  const model=window.LanguageModel;
  if(model){
    const options={expectedInputs:[{type:'text',languages:['fr']}],expectedOutputs:[{type:'text',languages:['fr']}]};
    let session;
    try{
      if(await model.availability(options)==='available'){
        session=await model.create({...options,initialPrompts:[{role:'system',content:ANNONCE_PROMPT}]});
        const r=JSON.parse((await session.prompt(request)).replace(/^\s*```(?:json)?|```\s*$/g,''));
        if(r&&r.titre&&r.description)return r;
      }
    }catch(e){}finally{session?.destroy();}
  }
  if(uid&&sb){
    const {data,error}=await sb.functions.invoke('jugia',{body:{mode:'annonce',fiche:f}});
    if(!error&&data&&typeof data.titre==='string'&&typeof data.description==='string')return data;
  }
  throw Error(uid?'Jugia n’est pas disponible pour le moment (voir ACTIVER-JUGIA.md).':'Connecte-toi pour utiliser Jugia.');
}
function adButton(){
  const out=$('out'),gen=document.querySelector('button[onclick="gen()"]');if(!out||$('j9-ad'))return;
  const b=button('✧ Rédiger avec Jugia','btn s j9-ad');b.id='j9-ad';
  b.onclick=async()=>{
    b.disabled=true;const label=b.textContent;b.textContent='Jugia écrit…';
    try{const r=await writeAd();if(r){$('o-t').textContent=r.titre.trim().slice(0,100);$('o-d').textContent=r.description.trim();out.style.display='block';toast('Annonce rédigée par Jugia · relis-la avant de publier');}}
    catch(e){toast(e.message);}
    finally{b.disabled=false;b.textContent=label;}
  };
  if(gen)gen.after(b);else out.prepend(b);
}

/* ======================================================================
   7. RÉGLAGES (onglets « Ventes et colis » et « Équipe »)
   ====================================================================== */
function bilansCfg(){const c=(bud()||{}).bilans||{};return {jour:c.jour!==false,semaine:c.semaine!==false,mois:c.mois!==false};}
async function sendBilan(kind){
  const {data}=await sb.auth.getSession();const token=data&&data.session&&data.session.access_token;
  if(!token)throw Error('Connecte-toi d’abord.');
  const res=await fetch(SBURL+'/functions/v1/colis-rappel',{method:'POST',headers:{apikey:SBKEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({bilan:kind})});
  const out=await res.json().catch(()=>({}));
  if(!res.ok)throw Error(out.error||'Le serveur ne répond pas.');
  if(!out.ok)throw Error('Aucun appareil n’a reçu le bilan. Active d’abord les rappels sur cet appareil.');
}
window.jugaSettingsTab=(tab,panel,{row,seg,numField,toggle,render})=>{
  const b=bud();
  if(tab==='rules'){
    const c=dropCfg();
    panel.append(row('Baisse automatique des prix','Pour les articles « En vente » depuis trop longtemps. Le prix ne descend jamais sous le coût d’achat et les frais.',toggle(c.on,v=>{setDrop({on:v});render();})));
    if(c.on){
      panel.append(row('Baisser après','Sans vente pendant ce nombre de jours (compté depuis la mise en vente ou la dernière baisse).',numField(c.jours,'jours',3,365,v=>setDrop({jours:v}))));
      panel.append(row('Baisser de','',numField(c.pct,'%',1,60,v=>setDrop({pct:v}))));
      panel.append(h('p','set-note','Juga ne peut pas modifier tes annonces Vinted : chaque baisse apparaît dans Aujourd’hui › « Prix à changer sur Vinted ».'));
    }
    const bc=bilansCfg();
    const setB=(k,v)=>{b.bilans={...bilansCfg(),[k]:v};bsave();render();};
    panel.append(row('Bilan du jour','Chaque soir à 21 h : ventes, chiffre d’affaires et bénéfice du jour.',toggle(bc.jour,v=>setB('jour',v))));
    panel.append(row('Bilan de la semaine','Le dimanche à 21 h, à la place du bilan du jour.',toggle(bc.semaine,v=>setB('semaine',v))));
    panel.append(row('Bilan du mois','Le dernier jour du mois à 21 h, avec l’objectif du mois.',toggle(bc.mois,v=>setB('mois',v))));
    const test=h('div','seg');
    for(const [k,l] of [['jour','Jour'],['semaine','Semaine'],['mois','Mois']]){
      const x=button(l,'',async()=>{x.disabled=true;try{await sendBilan(k);toast('Bilan envoyé ✓');}catch(e){toast(e.message);}finally{x.disabled=false;}});test.append(x);
    }
    panel.append(row('Recevoir un bilan maintenant','Les bilans arrivent sur les appareils où les rappels sont activés (juste au-dessus).',test));
  }
  if(tab==='team'){
    const names=workspaceNames.slice();
    const f=h('form','j9-names');
    const ins=names.map((n,i)=>{const x=h('input');x.value=n;x.maxLength=24;x.required=true;x.setAttribute('aria-label','Prénom '+(i+1));f.append(x);return x;});
    const save=button('Renommer','btn s');save.type='submit';f.append(save);
    f.onsubmit=async e=>{
      e.preventDefault();
      const next=ins.map(x=>x.value.trim().replace(/\s+/g,' '));
      if(next.some(n=>!n)||next[0].toLowerCase()===next[1].toLowerCase()){toast('Deux prénoms différents, s’il te plaît.');return;}
      if(next.join('|')===workspaceNames.join('|'))return;
      if(uid&&!BLOADED){toast('Le budget se charge encore, réessaie dans un instant.');return;}
      if(!confirm('Renommer '+workspaceNames.join(' et ')+' en '+next.join(' et ')+' ?\nLes articles, tâches, apports et dépenses suivent le nouveau prénom. Les anciens messages gardent l’ancien.'))return;
      save.disabled=true;
      try{await renameTeam(next);toast('Équipe renommée ✓');render();}catch(err){toast(err.message);save.disabled=false;}
    };
    panel.append(row('Membres de l’équipe','Chaque compte Juga est l’espace d’une équipe : ses données ne sont visibles que par elle.',f,true));
    const share=Math.round(communShare()*100);
    panel.append(row('Ventes « En commun »','Part de '+names[0]+' dans les statistiques par personne. '+names[1]+' : '+(100-share)+' %.',numField(share,'%',0,100,v=>{b.partage_commun=v;bsave();render();try{teamRender();}catch(e){}})));
    panel.append(row('Comptes Vinted','Pour l’alerte DAC7 (30 ventes ou 2 000 € par an et par compte).',seg([['compte','Un compte pour l’équipe'],['personne','Un compte chacun']],dac7Mode(),v=>{b.dac7=v;bsave();render();refresh();})));
    const tools=h('div','j9-row');
    tools.append(button('📄 Récap annuel','btn s',()=>openRecap()),button('🏷 Étiquettes de rangement','btn s',()=>openLabels()),button('🌐 Page vitrine','btn s',()=>window.open('vitrine.html','_blank')));
    panel.append(row('Outils','',tools,true));
  }
};

/* ======================================================================
   8. BRANCHEMENTS
   ====================================================================== */
function afterBudget(){
  if(uid&&!BLOADED)return;
  applyNames(teamNames());
  migrateGoal();
  onboarding();
  autoDrop();
}
const baseLoad=loadBud;
loadBud=async function(){const r=await baseLoad.apply(this,arguments);afterBudget();return r;};
const baseGuest=guest;
guest=function(){const r=baseGuest.apply(this,arguments);applyNames(teamNames());autoDrop();return r;};
const baseLeave=leave;
leave=function(){const r=baseLeave.apply(this,arguments);applyNames(DEFAULT_NAMES.slice());return r;};
if(typeof teamRender==='function'){
  const baseTeam=teamRender;
  teamRender=function(){if(!uid||BLOADED)applyNames(teamNames(),false);return baseTeam.apply(this,arguments);};
}
const baseDash=dash;
dash=function(){const r=baseDash.apply(this,arguments);try{dac7Banner();moreTools();}catch(e){console.error('Juga v9',e);}return r;};
function moreTools(){
  const more=$('dl-more');if(!more||more.querySelector('.j9-tools'))return;
  const row=h('div','j9-row j9-tools');
  row.append(button('📄 Récap annuel','btn s',()=>openRecap()),button('🏷 Étiquettes de rangement','btn s',()=>openLabels()));
  more.append(row);
}
const baseStock=stock;
stock=function(){const r=baseStock.apply(this,arguments);try{stockButton();}catch(e){}return r;};
function stockButton(){
  const hero=document.querySelector('#p-stock .hero');if(!hero||hero.querySelector('.j9-labels-btn'))return;
  hero.append(button('🏷 Étiquettes de rangement','btn s j9-labels-btn',()=>openLabels()));
}
adButton();stockButton();
try{const cached=JSON.parse(localStorage.getItem('juga-equipe')||'null');if(Array.isArray(cached)&&cached.length===2&&cached.every(x=>typeof x==='string'&&x))applyNames(cached,false);}catch(e){}
readHash();tryPlace();
window.juga9={openRecap,openLabels,openPlace,autoDrop,dac7,applyNames,renameTeam,onboarding};
})();
