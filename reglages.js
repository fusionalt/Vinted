/* ==========================================================================
   JUGA · Réglages : apparence (par appareil), règles de vente (partagées),
   navigation regroupée et barre d'onglets mobile. Chargé en dernier.
   ========================================================================== */
(()=>{
  const root=document.documentElement;
  const LOOK_KEY='juga-look-v3';
  const ACCENTS=[
    ['Bleu JUGA','#2f6bff'],['Indigo','#5b5bf0'],['Violet','#8b5cf6'],['Rose','#e5487f'],
    ['Corail','#f0644b'],['Ambre','#f59e0b'],['Émeraude','#10b981'],['Turquoise','#0ea5b7'],['Graphite','#64748b']
  ];
  const DEFAULT_LOOK={mode:'auto',acc:'#2f6bff',density:'comfy',radius:'soft',font:'inter',bg:'halo',rail:'wide',chart:'line'};
  const dark=matchMedia('(prefers-color-scheme: dark)');

  /* ---------- Apparence ---------- */
  function readLook(){try{return {...DEFAULT_LOOK,...JSON.parse(localStorage.getItem(LOOK_KEY)||'{}')};}catch{return {...DEFAULT_LOOK};}}
  let look=readLook();
  function onAccent(hex){
    const n=parseInt(hex.slice(1),16),c=[n>>16,n>>8&255,n&255].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});
    const L=.2126*c[0]+.7152*c[1]+.0722*c[2];
    // Texte blanc tant qu'il reste lisible (contraste ≥ 3 pour les boutons en gras).
    return 1.05/(L+.05)>=3?'#ffffff':'#0b0d12';
  }
  function applyLook(){
    const mode=look.mode==='auto'?(dark.matches?'dark':'light'):look.mode;
    root.dataset.skin='juga';root.dataset.mode=mode;
    root.dataset.density=look.density;root.dataset.radius=look.radius;root.dataset.font=look.font;
    root.dataset.bg=look.bg;root.dataset.rail=look.rail;root.dataset.chart=look.chart;
    root.style.setProperty('--acc',look.acc);root.style.setProperty('--on-acc',onAccent(look.acc));
    // Les anciennes feuilles lisent data-palette et data-theme.
    root.dataset.palette=mode==='dark'?'console':'pro';
    if(mode==='light')root.dataset.theme='clair';else delete root.dataset.theme;
    const meta=document.querySelector('meta[name=theme-color]');
    if(meta)meta.content=mode==='dark'?'#0d1015':'#ffffff';
    if(typeof dash==='function'&&document.body.dataset.pg==='dash')requestAnimationFrame(()=>{try{dash();}catch{}});
  }
  function saveLook(patch){look={...look,...patch};localStorage.setItem(LOOK_KEY,JSON.stringify(look));applyLook();renderSettings();}
  dark.addEventListener('change',()=>{if(look.mode==='auto')applyLook();});
  applyLook();

  /* ---------- Règles de vente (partagées via le budget Supabase) ---------- */
  const RULES={dorm:['regle_dorm',30],baisse:['regle_baisse',10],colis:['regle_colis',48]};
  function rule(name){
    const [key,def]=RULES[name];
    const v=Number(typeof BUD==='object'&&BUD?BUD[key]:NaN);
    if(Number.isFinite(v)&&v>0)return v;
    const local=Number(localStorage.getItem('juga-'+key));
    return Number.isFinite(local)&&local>0?local:def;
  }
  function applyRules(){DORM=rule('dorm');DROP=Math.min(90,rule('baisse'));}
  function setRule(name,value){
    const [key]=RULES[name];
    BUD[key]=value;localStorage.setItem('juga-'+key,String(value));
    if(typeof bsave==='function')bsave();
    applyRules();
    const page=document.body.dataset.pg;if(page)go(page);
  }
  window.jugaRule=rule;

  /* ---------- Navigation regroupée ---------- */
  const nav=$('main-nav');
  const GROUPS=[
    ['Pilotage',['n-dash','n-today']],
    ['Stock et ventes',['n-stock','n-new','n-colis']],
    ['Achats',['n-verdict','n-watch','n-budget']],
    ['Équipe',['n-chat','n-plan','n-team']]
  ];
  const LABELS={'n-watch':'Comparateur','n-verdict':'Verdict d’achat','n-team':'Tâches et apports'};
  for(const [id,label] of Object.entries(LABELS)){const b=$(id);if(b)b.textContent=label;}
  if(typeof HERO==='object'){HERO.watch=['Comparateur d’achats','Classe tes prochains achats avant de dépenser.'];}
  const watchTitle=document.querySelector('#p-watch .hero h1');if(watchTitle)watchTitle.textContent=HERO.watch[0];
  function buildNav(){
    const used=new Set();
    const frag=document.createDocumentFragment();
    for(const [title,ids] of GROUPS){
      const buttons=ids.map(id=>$(id)).filter(Boolean);
      if(!buttons.length)continue;
      const h=document.createElement('div');h.className='nav-group';h.textContent=title;h.setAttribute('aria-hidden','true');
      frag.append(h,...buttons);buttons.forEach(b=>used.add(b));
    }
    for(const b of [...nav.querySelectorAll('button')])if(!used.has(b))frag.append(b);
    nav.replaceChildren(frag);
  }
  window.jugaBuildNav=buildNav;
  buildNav();

  /* Badge numérique sur un bouton de menu ou d'onglet */
  window.jugaBadge=(page,count,late)=>{
    for(const b of document.querySelectorAll('#n-'+page+',#tabbar [data-go="'+page+'"]')){
      let badge=b.querySelector('.nav-badge');
      if(!badge){badge=document.createElement('span');badge.className='nav-badge';badge.setAttribute('aria-hidden','true');b.append(badge);}
      badge.textContent=count?String(count):'';badge.classList.toggle('late',!!late);
      b.setAttribute('aria-label',(b.dataset.label||b.firstChild?.textContent||'').trim()+(count?' · '+count+(late?' en retard':' à traiter'):''));
    }
  };

  /* Le fil d'Ariane ne doit pas reprendre le chiffre du badge. */
  const baseGo=go;
  go=function(page){
    applyRules();
    baseGo(page);
    const btn=$('n-'+page),label=$('desk-location');
    if(btn&&label)label.textContent=[...btn.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||label.textContent;
    for(const t of document.querySelectorAll('#tabbar [data-go]'))t.classList.toggle('on',t.dataset.go===page);
    $('tabbar')?.querySelector('[data-go=more]')?.classList.toggle('on',!['dash','stock','new','colis'].includes(page));
  };

  /* ---------- Barre d'onglets mobile ---------- */
  const tabbar=document.createElement('div');tabbar.id='tabbar';tabbar.setAttribute('role','navigation');tabbar.setAttribute('aria-label','Onglets');
  for(const [page,icon,label,cls] of [['dash','◧','Accueil'],['stock','▦','Stock'],['new','＋','Ajouter','tab-new'],['colis','⬚','Colis'],['more','☰','Menu']]){
    const b=document.createElement('button');b.type='button';b.dataset.go=page;b.dataset.label=label;if(cls)b.className=cls;
    const i=document.createElement('i');i.textContent=icon;i.setAttribute('aria-hidden','true');
    b.append(i,document.createTextNode(label));
    b.onclick=()=>{
      if(page==='more'){const t=$('nav-toggle');const open=t.getAttribute('aria-expanded')!=='true';t.click();if(open)scrollTo({top:0,behavior:'smooth'});return;}
      if(page==='new'&&typeof reset==='function'&&!S.edit)reset();
      go(page);
    };
    tabbar.append(b);
  }
  document.body.append(tabbar);
  $('nav-toggle').textContent='Menu';
  const navToggle=$('nav-toggle');
  new MutationObserver(()=>{if(navToggle.textContent==='Options')navToggle.textContent='Menu';}).observe(navToggle,{childList:true});

  /* ---------- Fenêtre Réglages ---------- */
  const openBtn=document.createElement('button');openBtn.type='button';openBtn.className='settings-open';
  openBtn.innerHTML='<span aria-hidden="true">⚙</span><span>Réglages</span>';openBtn.title='Réglages et personnalisation';
  $('nav-tools').prepend(openBtn);
  const dlg=document.createElement('dialog');dlg.id='settings';dlg.setAttribute('aria-labelledby','settings-title');
  dlg.innerHTML=`<div class="set-head"><h2 id="settings-title">Réglages</h2><button class="ic" type="button" aria-label="Fermer les réglages">×</button></div>
  <div class="set-body"><div class="set-tabs" role="tablist" aria-label="Rubriques"></div><div class="set-panel" role="tabpanel"></div></div>`;
  document.body.append(dlg);
  dlg.querySelector('.set-head .ic').onclick=()=>dlg.close();
  let tab='look';
  const TABS=[['look','Apparence'],['rules','Ventes et colis'],['team','Équipe'],['app','Application']];
  const tabs=dlg.querySelector('.set-tabs'),panel=dlg.querySelector('.set-panel');
  for(const [id,label] of TABS){
    const b=document.createElement('button');b.type='button';b.role='tab';b.dataset.tab=id;b.textContent=label;
    b.onclick=()=>{tab=id;renderSettings();};tabs.append(b);
  }
  function row(title,help,control,full){
    const r=document.createElement('div');r.className='set-row'+(full?' full':'');
    const t=document.createElement('div');const b=document.createElement('b');b.textContent=title;t.append(b);
    if(help){const s=document.createElement('small');s.textContent=help;t.append(s);}
    r.append(t,control);return r;
  }
  function seg(options,value,onPick){
    const w=document.createElement('div');w.className='seg';w.setAttribute('role','group');
    for(const [v,l] of options){
      const b=document.createElement('button');b.type='button';b.textContent=l;b.setAttribute('aria-pressed',String(v===value));
      b.onclick=()=>onPick(v);w.append(b);
    }
    return w;
  }
  function numField(value,unit,min,max,onSet){
    const w=document.createElement('div');w.className='num-field';
    const i=document.createElement('input');i.type='number';i.min=min;i.max=max;i.step=1;i.value=value;i.inputMode='numeric';
    i.onchange=()=>{const v=Math.round(i.valueAsNumber);if(Number.isFinite(v)&&v>=min&&v<=max)onSet(v);else{i.value=value;toast('Valeur entre '+min+' et '+max);}};
    const u=document.createElement('span');u.textContent=unit;w.append(i,u);return w;
  }
  function toggle(on,onFlip){return seg([[true,'Activé'],[false,'Désactivé']],on,onFlip);}
  function renderSettings(){
    if(!dlg.open)return;
    for(const b of tabs.children)b.setAttribute('aria-selected',String(b.dataset.tab===tab));
    panel.replaceChildren();
    if(tab==='look'){
      const modes=document.createElement('div');modes.className='set-preview';
      for(const [v,l,bg] of [['light','Clair','linear-gradient(90deg,#fff 30%,#f1f4f9 30%)'],['dark','Sombre','linear-gradient(90deg,#0d1015 30%,#181c24 30%)'],['auto','Automatique','linear-gradient(135deg,#fff 50%,#11141a 50%)']]){
        const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed',String(look.mode===v));
        const i=document.createElement('i');i.style.background=bg;b.append(i,document.createTextNode(l));b.onclick=()=>saveLook({mode:v});modes.append(b);
      }
      panel.append(row('Thème','« Automatique » suit le réglage clair/sombre de ton appareil.',modes,true));
      const sw=document.createElement('div');sw.className='swatches';
      for(const [name,hex] of ACCENTS){
        const b=document.createElement('button');b.type='button';b.style.setProperty('--c',hex);b.title=name;b.setAttribute('aria-label',name);
        b.setAttribute('aria-pressed',String(look.acc.toLowerCase()===hex));b.onclick=()=>saveLook({acc:hex});sw.append(b);
      }
      const custom=document.createElement('label');custom.title='Couleur personnalisée';
      const pick=document.createElement('input');pick.type='color';pick.value=look.acc;pick.setAttribute('aria-label','Couleur personnalisée');
      pick.oninput=()=>{look.acc=pick.value;root.style.setProperty('--acc',pick.value);root.style.setProperty('--on-acc',onAccent(pick.value));};
      pick.onchange=()=>saveLook({acc:pick.value});
      custom.append(pick,document.createTextNode('Autre'));sw.append(custom);
      panel.append(row('Couleur d’accent','Boutons, liens, graphiques et éléments actifs.',sw,true));
      panel.append(row('Fond de page','',seg([['plain','Uni'],['halo','Halo'],['grid','Quadrillage']],look.bg,v=>saveLook({bg:v}))));
      panel.append(row('Graphique des ventes','Style du graphique principal du tableau de bord.',seg([['line','Courbe'],['bars','Barres']],look.chart,v=>saveLook({chart:v}))));
      panel.append(row('Police','',seg([['inter','Moderne'],['rounded','Arrondie'],['serif','Éditoriale'],['mono','Technique']],look.font,v=>saveLook({font:v}))));
      panel.append(row('Arrondis','',seg([['sharp','Nets'],['soft','Doux'],['round','Ronds']],look.radius,v=>saveLook({radius:v}))));
      panel.append(row('Densité','« Compacte » affiche plus d’informations à l’écran.',seg([['comfy','Confortable'],['compact','Compacte']],look.density,v=>saveLook({density:v}))));
      panel.append(row('Menu latéral','Sur ordinateur uniquement.',seg([['wide','Large'],['compact','Icônes']],look.rail,v=>saveLook({rail:v}))));
      const reset=document.createElement('button');reset.type='button';reset.className='btn s';reset.textContent='Rétablir l’apparence par défaut';
      reset.onclick=()=>{look={...DEFAULT_LOOK};localStorage.removeItem(LOOK_KEY);applyLook();renderSettings();};
      panel.append(row('Réinitialiser','L’apparence est propre à cet appareil.',reset));
    }
    if(tab==='rules'){
      panel.append(row('Alerte « article qui dort »','Un article en vente sans changement depuis ce nombre de jours est signalé.',numField(rule('dorm'),'jours',3,365,v=>setRule('dorm',v))));
      panel.append(row('Baisse de prix suggérée','Le prix proposé ne descend jamais sous le coût d’achat et les frais.',numField(rule('baisse'),'%',1,60,v=>setRule('baisse',v))));
      panel.append(row('Délai d’expédition','Au-delà, un colis non déposé passe en retard.',numField(rule('colis'),'heures',6,240,v=>setRule('colis',v))));
      const perm=typeof Notification==='function'?Notification.permission:'unsupported';
      const nb=document.createElement('button');nb.type='button';nb.className='btn s';
      nb.textContent=perm==='granted'?'Notifications activées ✓':perm==='denied'?'Bloquées dans le navigateur':perm==='unsupported'?'Non disponible ici':'Activer les notifications';
      nb.disabled=perm!=='default';
      nb.onclick=async()=>{try{await Notification.requestPermission();}catch{}renderSettings();};
      panel.append(row('Rappels quand Juga est ouvert','Une notification quand un colis dépasse le délai, tant que Juga est ouvert. Sur iPhone et iPad : ajoute d’abord Juga à l’écran d’accueil.',nb));
      if(typeof jugaPushRow==='function')panel.append(row('Rappels même quand Juga est fermé','Le serveur vérifie les colis toutes les 15 minutes et prévient chaque appareil activé.',jugaPushRow(),true));
      const note=document.createElement('p');note.className='set-note';
      note.textContent='Ces règles sont partagées entre '+workspaceNames.join(' et ')+' (enregistrées avec le budget du compte).';
      panel.append(note);
    }
    if(tab==='app'){
      const motion=$('motion-toggle'),sound=$('sound-toggle');
      panel.append(row('Animations','Par défaut, Juga suit le réglage « réduire les animations » de l’appareil.',seg([[true,'Toujours'],[false,'Selon l’appareil']],motion.getAttribute('aria-pressed')==='true',v=>{if(String(v)!==motion.getAttribute('aria-pressed'))motion.click();renderSettings();})));
      panel.append(row('Son des compteurs','Un petit son quand les chiffres du tableau de bord finissent de s’animer.',toggle(sound.getAttribute('aria-pressed')==='true',v=>{if(String(v)!==sound.getAttribute('aria-pressed'))sound.click();renderSettings();})));
      const keys=document.createElement('div');keys.className='set-note';
      keys.innerHTML='<b>Raccourcis clavier</b><br><kbd>Q</kbd> rechercher partout · <kbd>N</kbd> nouvel article · <kbd>Échap</kbd> fermer une fenêtre';
      panel.append(row('Raccourcis','',keys,true));
      const install=document.createElement('p');install.className='set-note';
      install.textContent='Installer Juga comme une app : sur iPhone/iPad, bouton Partager → « Sur l’écran d’accueil ». Sur ordinateur, icône d’installation dans la barre d’adresse.';
      panel.append(row('Application','',install,true));
    }
    /* v9 : réglages ajoutés par juga9.js (équipe, baisse automatique, bilans…) */
    if(typeof window.jugaSettingsTab==='function')window.jugaSettingsTab(tab,panel,{row,seg,numField,toggle,render:renderSettings});
  }
  openBtn.onclick=()=>{dlg.showModal();renderSettings();};
  window.openSettings=t=>{if(t)tab=t;openBtn.click();};

  applyRules();
  const page=document.body.dataset.pg||'dash';go(page);
})();
