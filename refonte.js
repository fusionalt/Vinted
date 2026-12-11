/* ==========================================================================
   JUGA · Nouvel article en 4 étapes, et Verdict d'achat avec panier de chine
   ========================================================================== */

/* ---------- Nouvel article : assistant Photos → Infos → Prix → Annonce ---------- */
(()=>{
  const page=$('p-new'),card=page.querySelector('.entry-layout > .card'),aside=page.querySelector('.listing-preview');
  const sets=[...card.querySelectorAll(':scope > fieldset.entry-step')];
  const byLegend=t=>sets.find(f=>f.querySelector('legend')?.textContent.includes(t));
  const fsOwner=byLegend('Affectation'),fsId=byLegend('Identité'),fsPhoto=byLegend('Photographies'),fsPrice=byLegend('Prix');
  const STEPS=[
    {t:'Photos',h:'Ajoute tes photos',p:'La première photo sert de couverture. Tu peux aussi scanner l’étiquette pour remplir la marque et la taille.'},
    {t:'Infos',h:'Qu’est-ce que tu vends ?',p:'Vérifie ce qui a été lu sur l’étiquette et complète.'},
    {t:'Prix',h:'Prix et rentabilité',p:'Indique ton prix d’achat : Juga calcule le bénéfice et te montre tes ventes comparables.'},
    {t:'Annonce',h:'Ton annonce est prête',p:'Choisis la plateforme, copie le titre et la description, puis enregistre l’article.'}
  ];
  S.wz=1;

  const nav=document.createElement('ol');nav.className='wiz-steps';nav.setAttribute('aria-label','Étapes');
  nav.innerHTML=STEPS.map((s,i)=>`<li><button type="button" data-step="${i+1}"><i>${i+1}</i><span>${s.t}</span></button></li>`).join('');
  page.querySelector('.entry-layout').before(nav);

  const panes=STEPS.map((s,i)=>{
    const p=document.createElement('div');p.className='wiz-pane';p.dataset.step=i+1;
    p.innerHTML=`<div class="wiz-head"><h2>${s.h}</h2><p>${s.p}</p></div>`;
    return p;
  });
  const title=$('f-titre');title.classList.add('wiz-title');
  title.after(...panes);
  panes[0].append(fsPhoto);
  const scanEcho=document.createElement('div');scanEcho.className='wiz-scan';scanEcho.id='wiz-scan';scanEcho.hidden=true;
  panes[1].append(scanEcho,fsId,fsOwner);
  const sugg=document.createElement('div');sugg.className='wiz-sugg';sugg.id='wiz-sugg';
  panes[2].append(fsPrice,sugg);
  const tpl=card.querySelector(':scope > details');
  const out=$('out'),saveB=$('save');
  const genB=card.querySelector(':scope > button[onclick="gen()"]'),resetB=card.querySelector(':scope > button[onclick="reset()"]');
  genB.textContent='Générer l’annonce';
  const genRow=document.createElement('div');genRow.className='wiz-gen';genRow.append(genB);
  panes[3].append(genRow,out,tpl);

  const foot=document.createElement('div');foot.className='wiz-nav';
  foot.innerHTML=`<button type="button" class="btn s" id="wiz-prev">← Précédent</button><span class="wiz-spacer"></span><button type="button" class="btn" id="wiz-next">Continuer →</button>`;
  card.append(foot);
  resetB.className='btn s wiz-reset';resetB.textContent='Vider';
  foot.querySelector('.wiz-spacer').after(resetB);
  foot.append(saveB);

  /* la scan de l'étiquette (app.js) écrit dans #scan-s : on le rappelle à l'étape 2 */
  const scanS=$('scan-s');
  if(scanS)new MutationObserver(()=>{const t=scanS.textContent.trim();scanEcho.hidden=!t.startsWith('Lu');scanEcho.textContent='✨ '+t;}).observe(scanS,{childList:true,characterData:true,subtree:true});

  const done=n=>n===1?S.photos.length>0:n===2?!!($('nom').value.trim()&&$('marque').value.trim()):n===3?num('achat')!==null&&num('prix')!==null:out.style.display==='block';
  function show(n){
    S.wz=Math.max(1,Math.min(4,n));
    for(const p of panes)p.hidden=+p.dataset.step!==S.wz;
    for(const b of nav.querySelectorAll('button')){
      const k=+b.dataset.step;b.parentNode.className=(k===S.wz?'on ':'')+(done(k)?'done':'');
      b.querySelector('i').textContent=done(k)&&k!==S.wz?'✓':k;
      if(k===S.wz)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
    }
    $('wiz-prev').hidden=S.wz===1;
    $('wiz-next').hidden=S.wz===4;
    const small=matchMedia('(max-width:700px)').matches;
    $('wiz-prev').textContent=small?'←':'← Précédent';
    $('wiz-next').textContent=small?'Continuer →':S.wz===1&&!S.photos.length?'Continuer sans photo →':'Continuer : '+STEPS[S.wz]?.t.toLowerCase()+' →';
    saveB.hidden=S.wz!==4&&!S.edit;
    if(S.wz===3)suggest();
    if(S.wz===4&&$('nom').value.trim()&&$('marque').value.trim())gen();
    previewArticle();progress();
  }
  window.wizardStep=show;
  nav.addEventListener('click',e=>{const b=e.target.closest('[data-step]');if(b)show(+b.dataset.step);});
  $('wiz-prev').onclick=()=>{show(S.wz-1);page.scrollIntoView({block:'start'});};
  $('wiz-next').onclick=()=>{show(S.wz+1);page.scrollIntoView({block:'start'});};

  /* ventes comparables pour aider à fixer le prix */
  function suggest(){
    const kind=$('nom').value.trim(),brand=$('marque').value.trim();
    sugg.replaceChildren();
    if(!kind&&!brand){sugg.innerHTML='<p class="note">Indique l’article et la marque (étape 2) pour voir tes ventes comparables.</p>';return;}
    const rows=comparableSales(workspaceStock(),{kind,brand,category:S.fc,condition:''});
    const h=document.createElement('h3');h.textContent='Tes ventes comparables';sugg.append(h);
    if(!rows.length){const p=document.createElement('p');p.className='note';p.textContent='Pas encore de vente « '+[kind,brand].filter(Boolean).join(' ')+' » dans ton historique (12 mois). Le prix se base sur ta marge voulue.';sugg.append(p);return;}
    const low=saleQuantile(rows,.25),med=saleQuantile(rows,.5),high=saleQuantile(rows,.75);
    sugg.append(rangeStrip(rows.map(r=>r.vendu),{low,high,mark:num('prix'),markLabel:'Ton prix'}));
    const p=document.createElement('p');p.className='note';
    p.textContent=rows.length+(rows.length>1?' ventes':' vente')+' · moitié centrale '+eur(low)+' – '+eur(high)+(rows.length<5?' · peu de ventes, prends-le comme un repère':'');
    sugg.append(p);
    const row=document.createElement('div');row.className='wiz-chips';
    for(const [t,v] of [['Prudent',low],['Médiane',med],['Haut',high]]){
      const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=t+' : '+eur(Math.round(v));
      b.onclick=()=>{$('prix').value=Math.round(v);calc('prix');previewArticle();suggest();};
      row.append(b);
    }
    sugg.append(row);
  }

  /* aperçu : anneau de progression */
  const ring=document.createElement('div');ring.className='wiz-progress';
  ring.innerHTML='<div class="wiz-ring" id="wiz-ring"><b></b></div><div><b id="wiz-left"></b><small id="wiz-next-hint"></small></div>';
  aside.append(ring);
  aside.querySelector('h2').textContent='Aperçu de l’annonce';
  function progress(){
    const k=[1,2,3,4].filter(done).length,pct=Math.round(k/4*100);
    $('wiz-ring').style.setProperty('--p',pct+'%');$('wiz-ring').querySelector('b').textContent=pct+' %';
    const miss=[1,2,3,4].filter(n=>!done(n));
    $('wiz-left').textContent=miss.length?'Encore '+miss.length+(miss.length>1?' étapes':' étape'):'Tout est prêt';
    $('wiz-next-hint').textContent=miss.length?miss.map(n=>STEPS[n-1].t).join(', '):'Tu peux enregistrer l’article.';
  }
  page.addEventListener('input',()=>{progress();if(S.wz===3)clearTimeout(suggest.t),suggest.t=setTimeout(suggest,250);});
  page.addEventListener('click',()=>setTimeout(()=>{progress();},0));

  /* les fonctions existantes ramènent à la bonne étape */
  const baseReset=reset;reset=function(){baseReset();out.style.display='none';show(1);};
  const baseEdit=edit;edit=function(id){baseEdit(id);out.style.display='none';show(2);};
  const baseSave=save;save=function(){
    const need=!$('nom').value.trim()||!$('marque').value.trim()?2:(num('achat')===null||num('achat')<0)?3:0;
    if(need&&need!==S.wz)show(need);
    baseSave();
  };
  const baseThumbs=thumbs;thumbs=function(){baseThumbs();if(S.wz===1)show(1);else progress();};
  show(1);
})();

/* ---------- Petit graphique : ventes en points, moitié centrale en bande ---------- */
function rangeStrip(values,{low,high,mark,markLabel}={}){
  const max=Math.max(...values,mark||0,high||0)*1.15||1,x=v=>Math.max(0,Math.min(100,v/max*100));
  const el=document.createElement('div');el.className='v-range';
  let html='<div class="v-track"></div>';
  if(Number.isFinite(low)&&Number.isFinite(high))html+=`<i class="v-band" style="left:${x(low)}%;width:${Math.max(1,x(high)-x(low))}%"></i>`;
  html+=values.map(v=>`<i class="v-dot" style="left:${x(v)}%" title="${eur(v)}"></i>`).join('');
  if(Number.isFinite(mark)&&mark!==null)html+=`<i class="v-mark${x(mark)>58?' flip':''}" style="left:${x(mark)}%"><em>${esc(markLabel||'')} ${eur(mark)}</em></i>`;
  html+=`<div class="v-scale"><span>0 €</span><span>${eur(Math.round(max))}</span></div>`;
  el.innerHTML=html;
  return el;
}

/* ---------- Verdict d'achat : jauge instantanée + panier de chine ---------- */
(()=>{
  const page=$('p-verdict'),form=page.querySelector('.decision-input');
  form.querySelector('h2').textContent='Article repéré';
  /* le prix demandé passe en gros, juste sous l'état */
  const priceLabel=$('v-prix').closest('label');
  const big=document.createElement('div');big.className='v-big';
  big.innerHTML='<label for="v-prix">Prix demandé par le vendeur</label><div class="v-big-in"></div>';
  big.querySelector('.v-big-in').append($('v-prix'));
  const euro=document.createElement('span');euro.textContent='€';euro.setAttribute('aria-hidden','true');big.querySelector('.v-big-in').append(euro);
  priceLabel.remove();
  $('v-condition').closest('label').after(big);
  $('v-prix').placeholder='0';$('v-prix').inputMode='decimal';
  const refLabel=$('v-ref').closest('label');refLabel.firstChild.textContent='Revente envisagée (€, facultatif)';

  const basket=document.createElement('section');basket.className='v-basket';basket.id='v-basket';
  page.append(basket);

  const gaugeSvg=t=>{
    const a=Math.PI*(1-t),cx=100,cy=100,r=72;
    const nx=cx+r*Math.cos(a),ny=cy-r*Math.sin(a);
    const arc=(t0,t1,col)=>{const a0=Math.PI*(1-t0),a1=Math.PI*(1-t1),R=80;return `<path d="M${cx+R*Math.cos(a0)} ${cy-R*Math.sin(a0)} A${R} ${R} 0 0 1 ${cx+R*Math.cos(a1)} ${cy-R*Math.sin(a1)}" stroke="${col}" stroke-width="18" fill="none"/>`;};
    return `<svg viewBox="0 0 200 118" role="img" aria-hidden="true">${arc(0,.325,'#dc2626')}${arc(.34,.66,'#f59e0b')}${arc(.675,1,'#10b981')}<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="currentColor"/></svg>`;
  };

  let last=null;
  verdict=function(){
    const o=$('v-out'),price=$('v-prix').valueAsNumber,fees=$('v-fees').valueAsNumber,goal=$('v-marge').valueAsNumber,manual=$('v-ref').valueAsNumber;
    last=null;
    const empty=text=>{o.innerHTML=`<div class="card v-empty">${gaugeSvg(.5)}<p></p></div>`;o.querySelector('p').textContent=text;};
    if(![price,fees,goal].every(v=>Number.isFinite(v)&&v>=0)||!$('v-ref').validity.valid){empty('Tape le prix demandé : le verdict s’affiche ici en direct.');drawBasket();return;}
    const criteria={kind:$('v-type').value,brand:$('v-marque').value,category:S.vc,condition:$('v-condition').value};
    const rows=comparableSales(workspaceStock(),criteria);
    const median=saleQuantile(rows,.5),low=saleQuantile(rows,.25),high=saleQuantile(rows,.75);
    const scenario=Number.isFinite(manual);
    const detailed=Boolean(criteria.kind.trim()&&criteria.brand.trim());
    const supported=detailed&&rows.length>=5&&high-low<=median*.5;
    if(!scenario&&!rows.length){empty('Aucune vente comparable dans ton historique sur 12 mois. Indique une revente envisagée pour simuler, ou change le type ou la marque.');drawBasket();return;}
    const resale=scenario?manual:low,cost=price+fees,gainV=resale-cost;
    const ceiling=Math.floor((resale/(1+goal/100)-fees)*100+1e-8)/100;
    const breakeven=resale-fees;
    const tone=gainV<0?'pass':price>ceiling?'nego':'buy';
    const label={pass:'Passer',nego:'À négocier',buy:'Acheter'}[tone];
    let t;
    if(tone==='pass')t=Math.max(.04,.32*(1-Math.min(1,(price-breakeven)/Math.max(breakeven,1))));
    else if(tone==='nego')t=.34+.32*Math.max(0,Math.min(1,(breakeven-price)/Math.max(breakeven-ceiling,.01)));
    else t=.68+.3*Math.max(0,Math.min(1,ceiling>0?(ceiling-price)/ceiling:1));
    const durations=rows.filter(r=>r.ajout).map(r=>(new Date(r.vente)-new Date(r.ajout))/864e5).filter(d=>Number.isFinite(d)&&d>=0).sort((a,b)=>a-b);
    const delay=durations.length?Math.round(saleQuantile(durations.map(v=>({vendu:v})),.5)):null;
    const trust=scenario?['sim','Simulation avec ta revente']:supported?['ok','Prix groupés · fiable']:['warn',!detailed?'Précise type et marque':rows.length<5?'Moins de 5 ventes · à confirmer':'Prix dispersés · à confirmer'];
    const why=tone==='pass'?'Au prix de revente retenu, tu perdrais de l’argent.':tone==='nego'?'Rentable, mais sous ta marge visée. Ton prix plafond pour l’atteindre : '+(ceiling<0?'inaccessible':eur(ceiling))+'.':'Ta marge visée est atteinte à ce prix.';
    o.innerHTML=`<article class="card v-result ${tone}">
      <div class="v-gauge">${gaugeSvg(t)}<div class="v-glabels"><span>Passer</span><span>Négocier</span><span>Acheter</span></div></div>
      <div class="v-main">
        <div class="v-pills"><span class="v-verdict">${label}</span><span class="v-trust ${trust[0]}">${trust[1]}</span></div>
        <div class="v-gain"><strong class="${gainV<0?'bad':'ok'}">${(gainV>=0?'+':'')+eur(gainV)}</strong><span>de bénéfice estimé</span></div>
        <p class="v-why"></p>
        <div class="v-minis">
          <div><span>Coût total</span><b>${eur(cost)}</b></div>
          <div><span>${scenario?'Revente saisie':'Revente prudente'}</span><b>${eur(resale)}</b></div>
          <div><span>Prix plafond</span><b>${ceiling<0?'—':eur(ceiling)}</b></div>
          <div><span>Vendu en</span><b>${delay===null?'—':'~'+delay+' j'}</b></div>
        </div>
      </div></article>
      ${rows.length?`<article class="card v-comps"><div class="v-comps-h"><b></b><span class="v-trust ${trust[0]}">${rows.length} ${rows.length>1?'ventes':'vente'}</span></div><div class="v-comps-chart"></div><p class="note">Moitié centrale ${eur(low)} – ${eur(high)} · médiane ${eur(median)}. Le verdict utilise le bas de la fourchette, pour rester prudent.</p><details><summary>Voir les ventes</summary><ul></ul></details></article>`:''}
      <div class="v-actions"></div>`;
    o.querySelector('.v-why').textContent=why;
    if(rows.length){
      o.querySelector('.v-comps-h b').textContent='Tes ventes comparables (12 mois)';
      o.querySelector('.v-comps-chart').append(rangeStrip(rows.map(r=>r.vendu),{low,high,mark:cost,markLabel:'Prix demandé + frais'}));
      const ul=o.querySelector('ul');for(const r of rows){const li=document.createElement('li');li.textContent=titre(r)+' · '+eur(r.vendu)+' · '+new Date(r.vente).toLocaleDateString('fr-FR');ul.append(li);}
    }
    const acts=o.querySelector('.v-actions');
    if(tone!=='buy'&&ceiling>=0){
      const box=document.createElement('div');box.className='card v-msg';
      const p=document.createElement('p');p.id='v-msg';p.textContent='Bonjour, seriez-vous d’accord pour '+eur(Math.max(0,ceiling))+' ? Merci !';
      const s=document.createElement('small');s.textContent='Message de négociation prêt';
      const b=document.createElement('button');b.type='button';b.className='btn s sm';b.textContent='Copier le message';b.onclick=()=>cp('v-msg',b);
      box.append(s,p,b);acts.append(box);
    }
    const label2=[up($('v-type').value.trim()),$('v-marque').value.trim()].filter(Boolean).join(' ')||'Article repéré';
    last={label:label2,buy:Math.round(cost*100),sell:Math.round(resale*100)};
    const add=document.createElement('button');add.type='button';add.className='btn v-add';add.textContent='＋ Ajouter au panier de chine';
    add.onclick=addToBasket;acts.append(add);
    drawBasket();
  };

  function addToBasket(){
    if(!last)return;
    if(uid&&!BLOADED){toast('Budget en cours de chargement, réessaie dans un instant.');return;}
    BUD.viseur.push({id:crypto.randomUUID(),member:teamMember||'',label:last.label,kind:'Toutes saisons',buy:last.buy,sell:last.sell});
    bsave();toast('Ajouté au panier de chine');drawBasket();
    $('v-basket').scrollIntoView({behavior:'smooth',block:'start'});
  }

  function drawBasket(){
    const z=$('v-basket');if(!z)return;
    const ready=!uid||BLOADED,known=ready&&(!uid||teamReady);
    const balance=Math.round(bstat().solde*100);
    const rows=planWatch(BUD.viseur.filter(inWorkspace),balance);
    const chosen=rows.filter(r=>r.priority);
    const spend=chosen.reduce((s,r)=>s+r.buy,0),profit=chosen.reduce((s,r)=>s+r.gain,0);
    z.innerHTML=`<div class="v-bhead"><div><h2>Panier de chine</h2><p>Ajoute ce que tu repères en friperie : Juga classe les achats du plus rentable au moins rentable, dans la limite de ton budget.</p></div>
      <div class="card v-bstats"><div><span>Budget dispo</span><b>${known?eur(balance/100):'—'}</b></div><div><span>Panier conseillé</span><b class="acc">${eur(spend/100)}</b></div><div><span>Bénéfice attendu</span><b class="ok">+${eur(profit/100)}</b></div></div></div>
      <div class="v-bgrid"></div>
      ${rows.length?`<div class="card v-bbar"><b>Budget utilisé</b><div class="v-bmeter"></div><span>${eur(spend/100)} / ${known?eur(balance/100):'—'}</span><button type="button" class="btn s sm" onclick="go('watch')">Comparateur détaillé →</button></div>`:''}`;
    const grid=z.querySelector('.v-bgrid');
    if(!rows.length){grid.innerHTML='<div class="card vide">Ton panier est vide. Fais un verdict au-dessus puis « Ajouter au panier de chine ».</div>';return;}
    const maxRoi=Math.max(...rows.map(r=>Number.isFinite(r.roi)?r.roi:0),1);
    rows.forEach((r,i)=>{
      const tone=r.priority?'buy':r.reason==='À reporter'?'nego':'pass';
      const text=r.priority?'Acheter':r.reason==='À reporter'?'À reporter':r.reason==='Hors budget'?'Hors budget':'Passer';
      const c=document.createElement('article');c.className='card v-bcard '+tone;
      c.innerHTML=`<div class="v-btop"><span class="v-rank">${r.priority||'–'}</span><button type="button" class="v-x" aria-label="Retirer du panier">×</button></div><b class="v-bname"></b><small class="v-bwho"></small>
        <dl><div><dt>Coût</dt><dd>${eur(r.buy/100)}</dd></div><div><dt>Revente</dt><dd>${eur(r.sell/100)}</dd></div><div><dt>Bénéfice</dt><dd class="${r.gain>=0?'ok':'bad'}">${(r.gain>=0?'+':'')+eur(r.gain/100)}</dd></div><div><dt>Rendement</dt><dd>${r.buy?'×'+(r.sell/r.buy).toFixed(1).replace('.',','):'—'}</dd></div></dl>
        <div class="v-roi"><i style="width:${Math.max(4,Math.min(100,(Number.isFinite(r.roi)?r.roi:maxRoi)/maxRoi*100))}%"></i></div><span class="v-tag">${known?text:'En attente du budget'}</span>`;
      c.querySelector('.v-bname').textContent=r.label;
      c.querySelector('.v-bwho').textContent=r.member||'En commun';
      c.querySelector('.v-x').onclick=()=>{BUD.viseur=BUD.viseur.filter(x=>x.id!==r.id);bsave();drawBasket();};
      grid.append(c);
    });
    const meter=z.querySelector('.v-bmeter');
    if(meter&&balance>0){
      const cols=['#10b981','#34d399','var(--acc)','#60a5fa','#a78bfa','#f59e0b'];
      chosen.forEach((r,i)=>{const s=document.createElement('i');s.style.width=Math.min(100,r.buy/balance*100)+'%';s.style.background=cols[i%cols.length];s.title=r.label+' · '+eur(r.buy/100);meter.append(s);});
    }
  }
  window.drawBasket=drawBasket;
  const basePull=pull;pull=async function(){const r=await basePull();if(document.body.dataset.pg==='verdict')drawBasket();return r;};
  const baseGo=go;go=function(page){baseGo(page);if(page==='verdict')drawBasket();};
})();
