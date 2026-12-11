/* ==========================================================================
   JUGA · Mon stock, version « tableau de pilotage »
   - panneau de filtres à gauche (statut, marque, taille, état, catégorie,
     âge en stock, raccourcis) avec le nombre d'articles pour chaque choix ;
   - trois affichages : Liste (tableau), Galerie (cartes photo), Colonnes ;
   - sélection multiple avec actions groupées (baisser, réserver, supprimer).
   ========================================================================== */
(()=>{
  const norm=v=>String(v||'').trim().toLocaleLowerCase('fr');
  const day=864e5;
  const sizeOrder=['xxs','xs','s','m','l','xl','xxl','xxxl'];
  const sortSizes=(a,b)=>{
    const ia=sizeOrder.indexOf(norm(a)),ib=sizeOrder.indexOf(norm(b));
    if(ia>=0&&ib>=0)return ia-ib;if(ia>=0)return -1;if(ib>=0)return 1;
    const na=parseFloat(a),nb=parseFloat(b);
    if(Number.isFinite(na)&&Number.isFinite(nb))return na-nb;
    return String(a).localeCompare(String(b),'fr');
  };
  const STATUTS=['En vente','En stock','Réservé','Vendu'];
  const STATUT_COL={'En vente':'var(--acc)','En stock':'var(--stock-idle)','Réservé':'var(--reserve)','Vendu':'var(--ok)'};
  const SORTS=['Plus récents','Plus anciens','Prix croissant','Prix décroissant','Rentabilité','Nom'];
  const newFilters=()=>({statut:new Set(),marque:new Set(),taille:new Set(),etat:new Set(),cat:new Set(),age:0,dort:false,photo:false});
  S.fx=newFilters();S.sel=new Set();S.vue=localStorage.getItem('juga-stock-vue')||'Liste';
  if(!['Liste','Galerie','Colonnes'].includes(S.vue))S.vue='Liste';
  S.tri='Plus récents';S.st='Tous';S.cat='Tous';S.moreBrands=false;

  const age=a=>Math.max(0,Math.floor((Date.now()-(a.ajout||Date.now()))/day));
  const sold=a=>a.statut==='Vendu';
  const price=a=>sold(a)?a.vendu:a.prix;
  const gain=a=>(price(a)||0)-cout(a);
  const dormant=a=>a.statut==='En vente'&&age(a)>=DORM;
  const noPhoto=a=>!(a.photos&&a.photos.length);

  /* ---------- Mise en page ---------- */
  const page=$('p-stock');
  const oldCard=page.querySelector(':scope > .card');
  oldCard.classList.add('stk-legacy');
  const hero=page.querySelector('.hero');
  const head=document.createElement('div');head.className='stk-head';
  head.innerHTML=`<p class="stk-sum" id="stk-sum"></p><div class="stk-views" role="group" aria-label="Affichage du stock" id="stk-views"></div>`;
  hero.append(head);

  const layout=document.createElement('div');layout.className='stk-layout';
  layout.innerHTML=`<aside class="card stk-facets" id="stk-facets" aria-label="Filtres du stock">
      <div class="stk-fhead"><button type="button" class="stk-ftoggle" id="stk-ftoggle" aria-expanded="false">Filtres <span id="stk-fcount"></span></button><button type="button" class="stk-link" id="stk-clear">Effacer</button></div>
      <div class="stk-fbody" id="stk-fbody"></div>
    </aside>
    <div class="stk-main">
      <div class="stk-tools">
        <div class="stk-search" id="stk-search"></div>
        <label class="stk-sort">Trier<select id="stk-sort">${SORTS.map(s=>`<option>${s}</option>`).join('')}</select></label>
      </div>
      <div class="stk-bar" id="stk-bar"></div>
      <div id="stk-view"></div>
      <div class="stk-foot" id="stk-foot"></div>
    </div>`;
  oldCard.after(layout);
  /* la recherche existante (#q) est déplacée dans la barre d'outils */
  const q=$('q');q.placeholder='Rechercher : marque, taille, emplacement…';q.setAttribute('aria-label','Rechercher un article');
  $('stk-search').append(q);
  /* l'ancien conteneur #liste reste en place mais n'est plus utilisé */
  $('liste').hidden=true;
  $('stk-sort').onchange=e=>{S.tri=e.target.value;stock();};

  const views=$('stk-views');
  for(const [v,ic] of [['Liste','☰'],['Galerie','▦'],['Colonnes','▥']]){
    const b=document.createElement('button');b.type='button';b.dataset.v=v;b.innerHTML=`<span aria-hidden="true">${ic}</span> ${v}`;
    b.onclick=()=>{S.vue=v;localStorage.setItem('juga-stock-vue',v);stock();};
    views.append(b);
  }
  $('stk-ftoggle').onclick=()=>{
    const f=$('stk-facets'),open=!f.classList.contains('open');
    f.classList.toggle('open',open);$('stk-ftoggle').setAttribute('aria-expanded',String(open));
  };
  $('stk-clear').onclick=()=>{S.fx=newFilters();q.value='';stock();};

  /* ---------- Filtrage ---------- */
  const fieldOf={statut:a=>a.statut,marque:a=>norm(a.marque),taille:a=>norm(a.taille),etat:a=>a.etat,cat:a=>a.cat};
  function textMatch(a){
    const t=norm(q.value);if(!t)return true;
    return norm([titre(a),a.cat,a.source,a.location,a.member].join(' ')).includes(t);
  }
  function match(a,skip){
    const f=S.fx;
    for(const k of Object.keys(fieldOf)){if(k!==skip&&f[k].size&&!f[k].has(fieldOf[k](a)))return false;}
    if(skip!=='age'&&f.age&&(sold(a)||age(a)<f.age))return false;
    if(skip!=='dort'&&f.dort&&!dormant(a))return false;
    if(skip!=='photo'&&f.photo&&!noPhoto(a))return false;
    return textMatch(a);
  }
  window.stockFilter=a=>match(a);

  /* ---------- Panneau de filtres ---------- */
  function facet(title,key,options,{chips=false,limit=0}={}){
    const wrap=document.createElement('div');wrap.className='stk-facet';
    const h=document.createElement('div');h.className='stk-ftitle';h.textContent=title;wrap.append(h);
    const box=document.createElement('div');box.className=chips?'stk-chips':'stk-list';
    let shown=options;
    if(limit&&!S.moreBrands&&options.length>limit){shown=options.filter((o,i)=>i<limit||S.fx[key].has(o.value));}
    for(const o of shown){
      const on=S.fx[key].has(o.value);
      const b=document.createElement('button');b.type='button';b.className=(chips?'stk-chip':'stk-opt')+(on?' on':'')+(o.n?'':' zero');
      b.setAttribute('aria-pressed',String(on));
      if(chips)b.textContent=o.label;
      else{
        const l=document.createElement('span');l.className='stk-olabel';
        if(o.dot){const d=document.createElement('i');d.className='stk-dot';d.style.background=o.dot;l.append(d);}
        else{const c=document.createElement('i');c.className='stk-check';c.setAttribute('aria-hidden','true');l.append(c);}
        l.append(document.createTextNode(o.label));
        const n=document.createElement('b');n.textContent=o.n;
        b.append(l,n);
      }
      b.title=o.label+' · '+o.n+(o.n>1?' articles':' article');
      b.onclick=()=>{const s=S.fx[key];s.has(o.value)?s.delete(o.value):s.add(o.value);stock();};
      box.append(b);
    }
    wrap.append(box);
    if(limit&&options.length>limit){
      const more=document.createElement('button');more.type='button';more.className='stk-link';
      more.textContent=S.moreBrands?'Afficher moins':'+ '+(options.length-limit)+(options.length-limit>1?' marques':' marque');
      more.onclick=()=>{S.moreBrands=!S.moreBrands;stock();};wrap.append(more);
    }
    return wrap;
  }
  function options(items,key,label,order){
    const pool=items.filter(a=>match(a,key)),m=new Map();
    for(const a of items){const v=fieldOf[key](a);if(v&&!m.has(v))m.set(v,label?label(a):v);}
    const out=[...m.entries()].map(([value,lab])=>({value,label:lab,n:pool.filter(a=>fieldOf[key](a)===value).length}));
    out.sort(order||((x,y)=>y.n-x.n||x.label.localeCompare(y.label,'fr')));
    return out;
  }
  function drawFacets(items){
    const body=$('stk-fbody');body.replaceChildren();
    const pool=items.filter(a=>match(a,'statut'));
    body.append(facet('Statut','statut',STATUTS.map(s=>({value:s,label:s,dot:STATUT_COL[s],n:pool.filter(a=>a.statut===s).length}))));
    const brands=options(items,'marque',a=>String(a.marque).trim());
    if(brands.length)body.append(facet('Marque','marque',brands,{limit:5}));
    const sizes=options(items,'taille',a=>String(a.taille).trim().toUpperCase(),(x,y)=>sortSizes(x.label,y.label));
    if(sizes.length)body.append(facet('Taille','taille',sizes,{chips:true}));
    const states=options(items,'etat',null,(x,y)=>ETATS.indexOf(x.value)-ETATS.indexOf(y.value));
    if(states.length)body.append(facet('État','etat',states));
    const cats=options(items,'cat',null,(x,y)=>CATS.indexOf(x.value)-CATS.indexOf(y.value));
    if(cats.length>1)body.append(facet('Catégorie','cat',cats));

    /* âge minimum en stock */
    const ag=document.createElement('div');ag.className='stk-facet';
    ag.innerHTML=`<label class="stk-ftitle" for="stk-age">En stock depuis au moins</label><div class="stk-age"><input type="range" id="stk-age" min="0" max="120" step="5"><output id="stk-age-o"></output></div>`;
    body.append(ag);
    const r=ag.querySelector('input'),o=ag.querySelector('output');
    const say=v=>o.textContent=+v?v+' j':'Tous';
    r.value=S.fx.age;say(r.value);
    r.style.setProperty('--p',(r.value/120*100)+'%');
    r.oninput=()=>{say(r.value);r.style.setProperty('--p',(r.value/120*100)+'%');};
    r.onchange=()=>{S.fx.age=+r.value;stock();};

    /* raccourcis */
    const sc=document.createElement('div');sc.className='stk-facet';
    const t=document.createElement('div');t.className='stk-ftitle';t.textContent='Raccourcis';sc.append(t);
    const row=document.createElement('div');row.className='stk-chips';
    for(const [key,text,test] of [['dort','Qui dorment',dormant],['photo','Sans photo',noPhoto]]){
      const n=items.filter(a=>match(a,key)&&test(a)).length;
      const b=document.createElement('button');b.type='button';b.className='stk-chip'+(S.fx[key]?' on':'');
      b.setAttribute('aria-pressed',String(S.fx[key]));
      b.innerHTML=`${text} <b></b>`;b.querySelector('b').textContent=n;
      b.onclick=()=>{S.fx[key]=!S.fx[key];stock();};
      row.append(b);
    }
    sc.append(row);body.append(sc);
  }
  function activeCount(){
    const f=S.fx;return ['statut','marque','taille','etat','cat'].reduce((s,k)=>s+f[k].size,0)+(f.age?1:0)+(f.dort?1:0)+(f.photo?1:0);
  }

  /* ---------- Rendu : éléments communs ---------- */
  function pill(a){
    if(dormant(a))return `<span class="stk-pill dorm">Dort ${age(a)} j</span>`;
    const c={'En vente':'sale','En stock':'idle','Réservé':'res','Vendu':'sold'}[a.statut]||'idle';
    return `<span class="stk-pill ${c}">${esc(a.statut)}</span>`;
  }
  function thumb(a,cls='stk-th'){
    const p=a.photos&&a.photos[0];
    return `<span class="${cls}">${p?`<img loading="lazy" src="${esc(p)}" alt="">`:`<span aria-hidden="true">${esc((a.cat||'?').charAt(0))}</span>`}</span>`;
  }
  const sub=a=>[a.taille&&(/^taille\b/i.test(a.taille)?a.taille:'Taille '+a.taille),a.etat,!teamMember&&a.member].filter(Boolean).join(' · ');
  const signed=n=>(n>=0?'+':'')+eur(n);
  function ageCell(a){
    if(sold(a)){
      const d=a.vente&&a.ajout?Math.max(0,Math.round((new Date(a.vente)-a.ajout)/day)):null;
      return `<span class="stk-age-txt">${d===null?'Vendu':'Vendu en '+d+' j'}</span>`;
    }
    const n=age(a),col=n<DORM?'var(--acc)':n<DORM*2?'var(--warn)':'var(--bad)';
    return `<span class="stk-ageb"><i><u style="width:${Math.min(100,n/(DORM*2)*100)}%;background:${col}"></u></i><span>${n} j</span></span>`;
  }

  function sortItems(d){
    const T={'Plus récents':(a,b)=>b.ajout-a.ajout,'Plus anciens':(a,b)=>a.ajout-b.ajout,'Prix croissant':(a,b)=>price(a)-price(b),'Prix décroissant':(a,b)=>price(b)-price(a),'Rentabilité':(a,b)=>gain(b)-gain(a),'Nom':(a,b)=>titre(a).localeCompare(titre(b),'fr')};
    return d.sort(T[S.tri]||T['Plus récents']);
  }

  function drawList(d,z){
    const all=d.length&&d.every(a=>S.sel.has(a.id));
    z.innerHTML=`<div class="card stk-table-wrap"><table class="stk-table"><thead><tr>
      <th class="c-cb"><input type="checkbox" id="stk-all" aria-label="Tout sélectionner" ${all?'checked':''}></th>
      <th>Article</th><th>Statut</th><th>En stock depuis</th><th class="r">Coût</th><th class="r">Prix</th><th class="r">Marge</th><th class="c-loc">Emplacement</th><th class="c-act"><span class="sr">Actions</span></th>
    </tr></thead><tbody>${d.map(a=>`<tr class="${S.sel.has(a.id)?'sel':''}" data-id="${a.id}">
      <td class="c-cb"><input type="checkbox" data-sel="${a.id}" aria-label="Sélectionner ${esc(titre(a))}" ${S.sel.has(a.id)?'checked':''}></td>
      <td class="c-art"><button type="button" class="stk-art" data-edit="${a.id}">${thumb(a)}<span><b>${esc(nm(a))}</b><small>${esc(sub(a))}</small></span></button></td>
      <td class="c-st">${pill(a)}</td>
      <td class="c-age">${ageCell(a)}</td>
      <td class="r c-cost">${cout(a)>0?eur(cout(a)):'Gratuit'}</td>
      <td class="r c-price"><b>${price(a)==null?'—':eur(price(a))}</b></td>
      <td class="r c-gain ${gain(a)>=0?'ok':'bad'}">${price(a)==null?'—':signed(gain(a))}</td>
      <td class="c-loc">${esc(a.location||'—')}</td>
      <td class="c-act"><div class="ac">${sold(a)?'':`<button class="btn s p stk-sell" data-a="sell" data-i="${a.id}">Vendu</button>`}<button class="btn s p" data-a="menu" data-i="${a.id}" aria-label="Plus d’actions">⋯</button></div></td>
    </tr>`).join('')}</tbody></table></div>`;
    $('stk-all').onchange=e=>{for(const a of d)e.target.checked?S.sel.add(a.id):S.sel.delete(a.id);stock();};
  }
  function drawGallery(d,z){
    z.innerHTML=`<div class="gr stk-gallery">${d.map(a=>`<div class="it ${S.sel.has(a.id)?'sel':''}"><div class="ph">${a.photos&&a.photos[0]?`<img loading="lazy" src="${esc(a.photos[0])}" alt="">`:'Pas de photo'}${pill(a)}<label class="stk-gsel"><input type="checkbox" data-sel="${a.id}" aria-label="Sélectionner" ${S.sel.has(a.id)?'checked':''}></label></div><div class="bd"><div class="br">${esc(a.marque||a.cat)}</div><div class="nm">${esc(nm(a))}</div><div class="sb">${esc(sub(a))}</div><div class="pc"><b>${price(a)==null?'—':eur(price(a))}</b><span class="mg ${gain(a)>=0?'ok':'bad'}">${signed(gain(a))}</span></div><div class="ft"><span>Achat ${cout(a)>0?eur(cout(a)):'gratuit'}</span><span>${sold(a)?'':age(a)+' j'}</span></div><div class="ac">${sold(a)?'':`<button class="btn p" data-a="sell" data-i="${a.id}">Vendu</button>`}<button class="btn s p" data-a="menu" data-i="${a.id}" aria-label="Plus d’actions">⋯</button></div></div></div>`).join('')}</div>`;
  }
  function drawColumns(d,z){
    const col=s=>{
      const list=d.filter(a=>a.statut===s);
      const shown=s==='Vendu'?list.filter(a=>a.vente&&Date.now()-new Date(a.vente)<=30*day):list;
      return `<section class="stk-col" data-drop="${s}"><h3><i class="stk-dot" style="background:${STATUT_COL[s]}"></i>${s==='Vendu'?'Vendu (30 j)':s}<b>${shown.length}</b></h3>
        ${shown.map(a=>`<div class="stk-kc" draggable="${sold(a)?'false':'true'}" data-drag="${a.id}">${thumb(a,'stk-kth')}<div><b>${esc(nm(a))}</b><small>${price(a)==null?'—':eur(price(a))} · ${sold(a)?`<span class="ok">${signed(gain(a))}</span>`:dormant(a)?`<span class="warn">dort ${age(a)} j</span>`:age(a)+' j'}</small></div><button class="btn s p" data-a="menu" data-i="${a.id}" aria-label="Actions">⋯</button></div>`).join('')||'<p class="stk-empty">Rien ici</p>'}
      </section>`;
    };
    z.innerHTML=`<p class="stk-hint">Glisse une carte dans une autre colonne pour changer son statut.</p><div class="stk-cols">${STATUTS.map(col).join('')}</div>`;
    for(const c of z.querySelectorAll('[data-drag]'))c.ondragstart=e=>{e.dataTransfer.setData('text/plain',c.dataset.drag);c.classList.add('drag');};
    for(const c of z.querySelectorAll('[data-drop]')){
      c.ondragover=e=>{e.preventDefault();c.classList.add('over');};
      c.ondragleave=()=>c.classList.remove('over');
      c.ondrop=e=>{
        e.preventDefault();c.classList.remove('over');
        const id=+e.dataTransfer.getData('text/plain'),to=c.dataset.drop;
        const D=Store.all(),a=D.find(x=>x.id===id);if(!a||a.statut===to)return;
        if(a.statut==='Vendu'){toast('Un article vendu ne peut pas changer de colonne.');return;}
        if(to==='Vendu'){sell(id);return;}
        applyArticleStatus(a,to);Store.set(D);toast(nm(a)+' : '+to);stock();
      };
    }
  }

  /* ---------- Barre d'actions et pied de liste ---------- */
  function drawBar(d){
    const bar=$('stk-bar');bar.replaceChildren();
    const items=Store.all().filter(a=>S.sel.has(a.id));
    if(items.length){
      bar.className='stk-bar on';
      const n=document.createElement('b');n.textContent=items.length+(items.length>1?' sélectionnés':' sélectionné');bar.append(n);
      const open=items.filter(a=>!sold(a));
      const act=(text,fn,cls='')=>{const b=document.createElement('button');b.type='button';b.className='btn s sm '+cls;b.textContent=text;b.onclick=fn;bar.append(b);return b;};
      if(open.length)act('↘ Baisser de '+DROP+' %',()=>{
        const D=Store.all();let n=0;
        for(const a of D)if(S.sel.has(a.id)&&!sold(a)&&a.prix>0){const np=Math.max(Math.round(a.prix*(1-DROP/100)),Math.ceil(cout(a)));if(np<a.prix){a.prix=np;n++;}}
        Store.set(D);toast(n?n+(n>1?' prix baissés':' prix baissé'):'Prix déjà au plus bas (coût couvert)');stock();
      });
      const allRes=open.length&&open.every(a=>a.statut==='Réservé');
      if(open.length)act(allRes?'Remettre en vente':'Réserver',()=>{
        const D=Store.all();for(const a of D)if(S.sel.has(a.id)&&!sold(a))applyArticleStatus(a,allRes?'En vente':'Réservé');
        Store.set(D);toast(allRes?'Remis en vente':'Articles réservés');stock();
      });
      if(open.some(a=>a.statut==='En stock'))act('Mettre en vente',()=>{
        const D=Store.all();for(const a of D)if(S.sel.has(a.id)&&a.statut==='En stock')applyArticleStatus(a,'En vente');
        Store.set(D);toast('Articles mis en vente');stock();
      });
      act('Supprimer',()=>{
        if(!confirm('Supprimer '+items.length+(items.length>1?' articles ?':' article ?')))return;
        Store.set(Store.all().filter(a=>!S.sel.has(a.id)));S.sel.clear();toast('Supprimé');stock();
      },'danger');
      act('Annuler la sélection',()=>{S.sel.clear();stock();},'ghost');
    }else bar.className='stk-bar';
    /* filtres actifs */
    const tags=document.createElement('div');tags.className='stk-tags';
    const tag=(text,undo)=>{const b=document.createElement('button');b.type='button';b.className='filter-tag';b.textContent=text+' ×';b.setAttribute('aria-label','Retirer le filtre '+text);b.onclick=()=>{undo();stock();};tags.append(b);};
    const f=S.fx;
    for(const k of ['statut','marque','taille','etat','cat'])for(const v of f[k]){
      const label=k==='marque'?(Store.all().find(a=>norm(a.marque)===v)?.marque||v):k==='taille'?'Taille '+v.toUpperCase():v;
      tag(label,()=>f[k].delete(v));
    }
    if(f.age)tag(f.age+' j et +',()=>f.age=0);
    if(f.dort)tag('Qui dorment',()=>f.dort=false);
    if(f.photo)tag('Sans photo',()=>f.photo=false);
    if(tags.children.length){bar.append(tags);bar.classList.add('tags');}
  }
  function drawFoot(d,total){
    const foot=$('stk-foot');
    const pick=S.sel.size?Store.all().filter(a=>S.sel.has(a.id)):d;
    const c=pick.reduce((s,a)=>s+cout(a),0),p=pick.reduce((s,a)=>s+(price(a)||0),0);
    foot.innerHTML=`<span>${d.length} ${d.length>1?'articles affichés':'article affiché'} sur ${total}</span><span>${S.sel.size?'Sélection':'Total affiché'} : coût <b>${eur(c)}</b> · prix <b>${eur(p)}</b> · marge <b class="${p-c>=0?'ok':'bad'}">${signed(p-c)}</b></span>`;
  }

  /* ---------- Rendu principal ---------- */
  stock=function(){
    const items=workspaceStock();
    const ids=new Set(items.map(a=>a.id));for(const id of [...S.sel])if(!ids.has(id))S.sel.delete(id);
    const open=items.filter(a=>!sold(a));
    $('stk-sum').textContent=`${open.length} ${open.length>1?'articles':'article'} en stock · valeur d’achat ${eur(open.reduce((s,a)=>s+cout(a),0))} · potentiel de vente ${eur(open.reduce((s,a)=>s+(a.prix||0),0))}`;
    for(const b of views.children){const on=b.dataset.v===S.vue;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}
    $('stk-sort').value=S.tri;
    drawFacets(items);
    const n=activeCount();$('stk-fcount').textContent=n?'('+n+')':'';$('stk-clear').hidden=!n&&!q.value;
    const d=sortItems(items.filter(a=>match(a)));
    $('cnt').textContent='· '+d.length+(d.length>1?' articles':' article');
    const z=$('stk-view');
    if(!d.length){z.innerHTML=`<div class="card vide">${items.length?'Aucun article ne correspond à ces filtres.':'Ton stock est vide : ajoute ton premier article.'}</div>`;}
    else if(S.vue==='Galerie')drawGallery(d,z);
    else if(S.vue==='Colonnes')drawColumns(d,z);
    else drawList(d,z);
    drawBar(d);drawFoot(d,items.length);
  };

  /* clics dans la liste : sélection et ouverture de la fiche */
  $('stk-view').addEventListener('change',e=>{
    const id=e.target.dataset&&e.target.dataset.sel;if(!id)return;
    e.target.checked?S.sel.add(+id):S.sel.delete(+id);stock();
  });
  $('stk-view').addEventListener('click',e=>{
    const b=e.target.closest('[data-edit]');if(b)edit(+b.dataset.edit);
  });

  /* Raccourci depuis l'alerte « articles qui dorment » du tableau de bord */
  window.showDormant=()=>{S.fx=newFilters();S.fx.dort=true;S.tri='Plus anciens';q.value='';go('stock');};
  const dormCard=$('c-dorm')?.closest('.card');
  if(dormCard){
    const h=dormCard.querySelector('h2');
    const link=document.createElement('button');link.type='button';link.className='day-link';link.textContent='Tout voir dans le stock →';link.onclick=()=>showDormant();
    h.after(link);
  }
})();
