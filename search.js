(()=>{
  const dialog=$('global-search'),input=$('search-input'),results=$('search-results');
  let matches=[],active=-1;
  const normalize=text=>String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function activate(i,scroll=true){
    if(!matches.length)return;
    active=(i+matches.length)%matches.length;
    const options=results.querySelectorAll('[role=option]');
    options.forEach((node,j)=>node.setAttribute('aria-selected',String(j===active)));
    input.setAttribute('aria-activedescendant',options[active].id);
    if(scroll)options[active].scrollIntoView({block:'nearest'});
  }
  function choose(i){
    const match=matches[i];if(!match)return;
    dialog.close();match.run();
  }
  function render(){
    const query=input.value.trim(),words=normalize(query).split(/\s+/);
    results.replaceChildren();matches=[];active=-1;input.removeAttribute('aria-activedescendant');
    function group(name,entries){
      const found=entries.filter(item=>words.every(w=>normalize(item.label+' '+(item.meta||'')).includes(w))).slice(0,12);
      if(!found.length)return;
      const section=document.createElement('div');section.setAttribute('role','group');section.setAttribute('aria-label',name);
      section.append(teamNode('h3',name));results.append(section);
      for(const entry of found){
        const i=matches.push(entry)-1,node=document.createElement('div');
        node.id='suggestion-'+i;node.setAttribute('role','option');node.append(teamNode('strong',entry.label));
        if(entry.meta)node.append(teamNode('small',entry.meta));
        node.onmousedown=e=>e.preventDefault();node.onclick=()=>choose(i);section.append(node);
      }
    }
    const pages=[...$('main-nav').querySelectorAll('button')].map(button=>({label:button.textContent,run:()=>button.click()}));
    const articles=workspaceStock().map(item=>({label:nm(item),meta:[item.marque,item.taille,item.cat,item.statut].filter(Boolean).join(' · '),run:()=>edit(item.id)}));
    if(query)group('Articles',articles);
    group('Pages',pages);
    group('Espaces',['','Gatien','Jules'].map(member=>({label:member||'En commun',run:()=>selectWorkspace(member)})));
    if(query){
      const section=document.createElement('div');section.setAttribute('role','group');section.setAttribute('aria-label','Recherches externes');
      section.append(teamNode('h3','Recherches externes'));results.append(section);
      for(const [name,base] of [['Vinted','https://www.vinted.fr/catalog?search_text='],['Leboncoin','https://www.leboncoin.fr/recherche?text=']]){
        const label='Chercher « '+query+' » sur '+name+' ↗',node=teamNode('div',label);
        const i=matches.push({run:()=>window.open(base+encodeURIComponent(query),'_blank','noopener,noreferrer')})-1;
        node.id='suggestion-'+i;node.setAttribute('role','option');node.onmousedown=e=>e.preventDefault();node.onclick=()=>choose(i);section.append(node);
      }
    }
    activate(0,false);
  }
  function open(){
    if(document.querySelector('dialog[open],#auth:not(.off)'))return;
    dialog.showModal();input.value='';render();input.focus();
  }
  $('search-open').onclick=open;
  document.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()!=='q'||e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.target.isContentEditable||e.target.closest?.('input,textarea,select,[role=textbox]'))return;
    open();
  });
  input.oninput=render;input.onkeydown=e=>{
    if(e.isComposing)return;
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();activate(active+(e.key==='ArrowDown'?1:-1));}
    if(e.key==='Enter'){e.preventDefault();choose(active);}
  };
  document.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='q' && dialog.open && e.target!==input)e.preventDefault();
  });
})();
