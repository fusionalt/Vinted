// Keep the form's select as the source of truth, including dynamically rendered
// budget fields, disabled options and values assigned by the workspace switch.
(()=>{
  const popup=document.createElement('div');
  popup.id='juga-options';popup.setAttribute('role','listbox');popup.tabIndex=-1;
  let select=null,options=[],active=0,search='',lastTyped=0;
  const eligible=el=>el instanceof HTMLSelectElement&&!el.multiple&&el.size<=1&&!el.matches(':disabled');
  function close(focus=false){
    if(!select)return;
    const field=select;select=null;
    field.setAttribute('aria-expanded','false');field.removeAttribute('aria-controls');
    popup.remove();if(focus&&field.isConnected)field.focus({preventScroll:true});
  }
  function mark(index){
    active=Math.max(0,Math.min(options.length-1,index));
    [...popup.children].forEach((el,i)=>el.classList.toggle('highlight',i===active));
    const el=popup.children[active];if(!el)return;
    popup.setAttribute('aria-activedescendant',el.id);
    if(el.offsetTop<popup.scrollTop)popup.scrollTop=el.offsetTop;
    else if(el.offsetTop+el.offsetHeight>popup.scrollTop+popup.clientHeight)popup.scrollTop=el.offsetTop+el.offsetHeight-popup.clientHeight;
  }
  function place(){
    if(!select?.isConnected||!select.getClientRects().length){close();return;}
    const r=select.getBoundingClientRect(),width=Math.min(innerWidth-16,Math.max(156,r.width));
    popup.style.width=width+'px';popup.style.left=Math.max(8,Math.min(innerWidth-width-8,r.left))+'px';
    const below=innerHeight-r.bottom-12,above=r.top-12;
    const up=below<Math.min(240,popup.scrollHeight)&&above>below;
    popup.style.maxHeight=Math.max(48,Math.min(300,up?above:below))+'px';
    popup.style.top=(up?Math.max(4,r.top-popup.offsetHeight-4):r.bottom+4)+'px';
  }
  function choose(index){
    const option=options[index],field=select;
    if(!option||!field)return;
    const changed=field.selectedIndex!==option.index;
    field.selectedIndex=option.index;close(true);
    if(changed)for(const type of ['input','change'])field.dispatchEvent(new Event(type,{bubbles:true}));
  }
  function open(field){
    if(field===select){close(true);return;}
    close();options=[...field.options].filter(o=>!o.hidden&&!o.disabled&&!o.closest('optgroup[disabled]'));
    if(!options.length)return;
    select=field;search='';field.setAttribute('aria-controls',popup.id);field.setAttribute('aria-expanded','true');
    popup.setAttribute('aria-label',field.getAttribute('aria-label')||field.labels?.[0]?.firstChild?.textContent?.trim()||'Options');
    popup.replaceChildren();
    options.forEach((option,i)=>{
      const row=document.createElement('div');row.id='juga-choice-'+i;row.setAttribute('role','option');
      row.setAttribute('aria-selected',String(option.selected));row.textContent=option.label;
      row.onclick=()=>choose(i);popup.append(row);
    });
    (field.closest('dialog[open]')||document.body).append(popup);
    if(popup.showPopover){popup.setAttribute('popover','manual');popup.showPopover();}
    place();mark(Math.max(0,options.indexOf(field.selectedOptions[0])));popup.focus({preventScroll:true});
  }
  document.addEventListener('pointerdown',e=>{
    if(eligible(e.target)&&e.button===0){e.preventDefault();open(e.target);}
    else if(!popup.contains(e.target))close();
  },true);
  document.addEventListener('mousedown',e=>{if(eligible(e.target))e.preventDefault();},true);
  document.addEventListener('click',e=>{if(eligible(e.target)){e.preventDefault();if(e.detail===0&&!select)open(e.target);}},true);
  document.addEventListener('keydown',e=>{
    if(!select){
      if(eligible(e.target)&&['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key)){e.preventDefault();open(e.target);}
      return;
    }
    if(e.ctrlKey||e.metaKey)return;
    if(e.key==='Tab'){close(true);return;}
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true);return;}
    if(['Enter',' '].includes(e.key)){e.preventDefault();choose(active);return;}
    if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
      e.preventDefault();mark(e.key==='Home'?0:e.key==='End'?options.length-1:active+(e.key==='ArrowDown'?1:-1));return;
    }
    if(e.key.length===1){e.preventDefault();e.stopPropagation();
      const now=performance.now();search=(now-lastTyped>700?'':search)+e.key.toLocaleLowerCase('fr');lastTyped=now;
      const i=options.findIndex(o=>o.label.toLocaleLowerCase('fr').startsWith(search));if(i>=0)mark(i);
    }
  },true);
  document.addEventListener('focusin',e=>{if(select&&e.target!==select&&!popup.contains(e.target))close();});
  document.addEventListener('close',()=>close(),true);
  window.addEventListener('resize',()=>{if(select)place();});
  document.addEventListener('scroll',e=>{if(select&&!popup.contains(e.target))place();},true);
  new MutationObserver(()=>{if(select&&!select.isConnected)close();}).observe(document.body,{childList:true,subtree:true});
})();
