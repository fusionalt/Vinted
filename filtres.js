/* ==========================================================================
   JUGA · Filtres combinés du stock : marque, taille, état, catégorie,
   articles qui dorment, sans photo. Se combinent avec la recherche et le statut.
   ========================================================================== */
(()=>{
  S.ff={marque:'',taille:'',etat:'',dort:false,photo:false};
  const card=document.querySelector('#p-stock .card');
  const box=document.createElement('div');box.className='stock-filters';box.id='stock-filters';
  box.innerHTML=`<div class="filter-fields">
    <label>Marque<select id="ff-marque"></select></label>
    <label>Taille<select id="ff-taille"></select></label>
    <label>État<select id="ff-etat"></select></label>
  </div>
  <div class="filter-toggles">
    <button type="button" class="chip" id="ff-dort" aria-pressed="false">Qui dorment</button>
    <button type="button" class="chip" id="ff-photo" aria-pressed="false">Sans photo</button>
    <button type="button" class="filter-clear" id="ff-clear" hidden>Effacer les filtres</button>
  </div>
  <div class="filter-active" id="ff-active" aria-live="polite"></div>`;
  const status=$('f-st');
  status.after(box);
  const norm=v=>String(v||'').trim().toLocaleLowerCase('fr');
  const sizeOrder=['xxs','xs','s','m','l','xl','xxl','xxxl'];
  function sortSizes(a,b){
    const ia=sizeOrder.indexOf(norm(a)),ib=sizeOrder.indexOf(norm(b));
    if(ia>=0&&ib>=0)return ia-ib;if(ia>=0)return -1;if(ib>=0)return 1;
    const na=parseFloat(a),nb=parseFloat(b);
    if(Number.isFinite(na)&&Number.isFinite(nb))return na-nb;
    return String(a).localeCompare(String(b),'fr');
  }
  function fill(id,values,current,all){
    const sel=$(id);
    const seen=new Map();for(const v of values){const k=norm(v);if(k&&!seen.has(k))seen.set(k,String(v).trim());}
    const list=[...seen.values()];
    list.sort(id==='ff-taille'?sortSizes:(a,b)=>a.localeCompare(b,'fr'));
    sel.replaceChildren(new Option(all,''),...list.map(v=>new Option(v,norm(v))));
    sel.value=current&&seen.has(current)?current:'';
    if(current&&!seen.has(current)){S.ff[id.slice(3)]='';}
  }
  function refreshOptions(){
    const items=workspaceStock();
    fill('ff-marque',items.map(a=>a.marque),S.ff.marque,'Toutes les marques');
    fill('ff-taille',items.map(a=>a.taille),S.ff.taille,'Toutes les tailles');
    fill('ff-etat',ETATS.filter(e=>items.some(a=>a.etat===e)),S.ff.etat,'Tous les états');
  }
  window.stockFilter=a=>{
    const f=S.ff;
    if(f.marque&&norm(a.marque)!==f.marque)return false;
    if(f.taille&&norm(a.taille)!==f.taille)return false;
    if(f.etat&&norm(a.etat)!==f.etat)return false;
    if(f.dort&&!(a.statut==='En vente'&&(Date.now()-a.ajout)/864e5>=DORM))return false;
    if(f.photo&&a.photos&&a.photos.length)return false;
    return true;
  };
  function describe(){
    const parts=[];const f=S.ff;
    const label=id=>$(id).selectedOptions[0]?.textContent;
    if(f.marque)parts.push(['marque',label('ff-marque')]);
    if(f.taille)parts.push(['taille','Taille '+label('ff-taille')]);
    if(f.etat)parts.push(['etat',label('ff-etat')]);
    if(f.dort)parts.push(['dort','Dort depuis '+DORM+' j ou plus']);
    if(f.photo)parts.push(['photo','Sans photo']);
    if(S.cat&&S.cat!=='Tous')parts.push(['cat',S.cat]);
    const active=$('ff-active');active.replaceChildren();
    for(const [key,text] of parts){
      const b=document.createElement('button');b.type='button';b.className='filter-tag';b.textContent=text+' ×';
      b.setAttribute('aria-label','Retirer le filtre '+text);
      b.onclick=()=>{if(key==='cat'){S.cat='Tous';chips('f-c',['Tous',...CATS],()=>S.cat,v=>{S.cat=v;stock();});}else S.ff[key]=typeof S.ff[key]==='boolean'?false:'';stock();};
      active.append(b);
    }
    $('ff-clear').hidden=!parts.length;
    $('ff-dort').setAttribute('aria-pressed',String(f.dort));$('ff-dort').classList.toggle('on',f.dort);
    $('ff-photo').setAttribute('aria-pressed',String(f.photo));$('ff-photo').classList.toggle('on',f.photo);
  }
  for(const key of ['marque','taille','etat'])$('ff-'+key).onchange=e=>{S.ff[key]=e.target.value;stock();};
  $('ff-dort').onclick=()=>{S.ff.dort=!S.ff.dort;stock();};
  $('ff-photo').onclick=()=>{S.ff.photo=!S.ff.photo;stock();};
  $('ff-clear').onclick=()=>{
    S.ff={marque:'',taille:'',etat:'',dort:false,photo:false};S.cat='Tous';$('q').value='';
    chips('f-c',['Tous',...CATS],()=>S.cat,v=>{S.cat=v;stock();});stock();
  };
  const base=stock;
  stock=function(){refreshOptions();base();describe();};
  /* Raccourci depuis l'alerte « articles qui dorment » du tableau de bord */
  window.showDormant=()=>{S.ff={marque:'',taille:'',etat:'',dort:true,photo:false};S.st='Tous';go('stock');};
  const dormCard=$('c-dorm')?.closest('.card');
  if(dormCard){
    const h=dormCard.querySelector('h2');
    const link=document.createElement('button');link.type='button';link.className='day-link';link.textContent='Tout voir dans le stock →';link.onclick=()=>showDormant();
    h.after(link);
  }
})();
