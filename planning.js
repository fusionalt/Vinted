const planState={date:new Date(),mode:'semaine',editing:null,signature:''};
const planColors=['Achat','Photos','Expédition','Autre'];
function dayKey(d){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function shiftDay(d,n){return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);}
function monday(d){return shiftDay(d,-((d.getDay()+6)%7));}
function minutes(time){const [h,m]=time.split(':').map(Number);return h*60+m;}
function timeAt(m){return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
function planButton(label,action,style){
  const button=document.createElement('button');button.type='button';button.className=style;
  button.textContent=label;button.onclick=action;return button;
}
const validTint=value=>/^#[0-9a-f]{6}$/i.test(value||'');
let chosenTint='';
function setTint(value){
  chosenTint=validTint(value)?value.toLowerCase():'';
  const swatches=$('event-swatches');
  const defaults=['#ce6756','#c89532','#39867c','#8467a8','#467bad'];
  const recent=BUD.events.map(e=>e.color).filter(validTint).reverse();
  const values=['',...new Set([...defaults,chosenTint,...recent].filter(Boolean))].slice(0,14);
  swatches.replaceChildren();
  for(const color of values){
    const b=planButton(color?'':'Catégorie',()=>{setTint(color);[...swatches.children].find(n=>n.dataset.color===color)?.focus();},'tint-choice');
    b.dataset.color=color;
    if(color){b.style.setProperty('--swatch',color);b.setAttribute('aria-label','Couleur '+color);}
    b.setAttribute('aria-pressed',String(color===chosenTint));swatches.append(b);
  }
  $('event-tint').value=chosenTint||defaults[0];
}
$('event-tint').oninput=e=>setTint(e.target.value);
function colorEvent(node,item){
  if(validTint(item.color)){
    node.style.setProperty('--line',item.color);
    node.style.setProperty('--pastel','color-mix(in srgb,'+item.color+' 29%,white)');
  }
}
function animatePlan(target,direction=0){
  if(!target||document.hidden||reducedMotion.matches||document.documentElement.dataset.motion!=='on'||!target.animate)return;
  target.getAnimations().forEach(a=>a.cancel());
  target.animate([{opacity:.55,transform:'translate('+direction*12+'px,4px)'},{opacity:1,transform:'translate(0,0)'}],{duration:420,easing:'cubic-bezier(.2,.7,.25,1)'});
}
function eventChip(item){
  const b=planButton(item.title,()=>openEvent(item.date,item.start,item),'event-chip');
  b.dataset.event=item.id;colorEvent(b,item);
  b.dataset.kind=String(planColors.indexOf(item.kind));
  const small=document.createElement('small');small.textContent=item.start+' – '+item.end+' · '+(item.member||'En commun');
  b.append(small);b.title=item.title+' · '+small.textContent;return b;
}
function openEvent(date,start='09:00',item=null){
  if(uid&&!BLOADED){toast('Chargement du planning en cours');return;}
  const f=$('plan-form').elements;
  planState.editing=item?{...item}:null;
  setTint(item?.color);
  f.title.value=item?.title||'';f.date.value=date;f.start.value=start;
  f.end.value=item?.end||timeAt(Math.min(1439,minutes(start)+60));
  f.kind.value=item?.kind||'Achat';f.member.value=item?.member||teamMember;
  f.member.disabled=!!teamMember;f.end.setCustomValidity('');
  $('plan-delete').hidden=!item;$('plan-form-title').textContent=item?'Modifier l’événement':'Nouvel événement';
  $('plan-editor').showModal();f.title.focus();
}
let miniDate=new Date(),miniSignature='';
function selectMini(d,direction=0){
  miniDate=d;renderPlanning();animatePlan($('agenda-mini'),direction);
}
$('mini-prev').onclick=()=>selectMini(shiftDay(miniDate,-7),-1);
$('mini-next').onclick=()=>selectMini(shiftDay(miniDate,7),1);
$('mini-today').onclick=()=>selectMini(new Date());
$('mini-add').onclick=()=>openEvent(dayKey(miniDate));
$('mini-full').onclick=()=>{planState.date=miniDate;planState.mode='jour';go('plan');};
function renderMini(items,now){
  const key=dayKey(miniDate),today=dayKey(now),week=monday(miniDate);
  const days=Array.from({length:7},(_,i)=>shiftDay(week,i));
  const weekItems=items.filter(i=>i.date>=dayKey(days[0])&&i.date<=dayKey(days[6]));
  const onDay=weekItems.filter(i=>i.date===key);
  const future=items.find(i=>i.date>key && i.date>=today);
  const signature=JSON.stringify([key,today,weekItems,future,teamMember,BLOADED]);
  if(signature===miniSignature)return;miniSignature=signature;
  $('mini-number').textContent=miniDate.getDate();$('mini-weekday').textContent=miniDate.toLocaleDateString('fr-FR',{weekday:'long'});
  $('mini-month').textContent=miniDate.toLocaleDateString('fr-FR',{month:'long',year:'numeric'});
  const strip=$('agenda-week');strip.replaceChildren();
  for(const d of days){
    const k=dayKey(d),b=planButton('',()=>selectMini(d),'day-number');
    b.append(teamNode('small',d.toLocaleDateString('fr-FR',{weekday:'short'}).replace('.','')),teamNode('strong',d.getDate()));
    b.dataset.events=String(weekItems.some(i=>i.date===k));b.setAttribute('aria-label',d.toLocaleDateString('fr-FR',{dateStyle:'full'}));b.setAttribute('aria-pressed',String(k===key));
    if(k===today)b.setAttribute('aria-current','date');strip.append(b);
  }
  const list=$('agenda-mini');list.replaceChildren();
  if(!onDay.length)list.append(teamNode('p',uid&&!BLOADED?'Chargement du planning…':'Aucun rendez-vous ce jour.'));
  for(const item of onDay.length?onDay:future?[future]:[]){
    const b=planButton('',()=>openEvent(item.date,item.start,item),'agenda-entry');
    b.dataset.kind=String(planColors.indexOf(item.kind));colorEvent(b,item);
    const detail=teamNode('span','');detail.append(teamNode('strong',item.title),teamNode('small',(item.date===key?'':new Date(item.date+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'})+' · ')+item.kind+' · '+(item.member||'En commun')));
    b.append(teamNode('time',item.start),detail);list.append(b);
  }
}
function renderPlanning(){
  const {date,mode}=planState,now=new Date(),today=dayKey(now);
  const items=BUD.events.filter(inWorkspace).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  renderMini(items,now);
  if(document.body.dataset.pg!=='plan')return;
  $('plan-status').textContent=GUEST?'Mode invité · événements temporaires.':!BLOADED?'Chargement du planning…':'';
  $('plan-add').disabled=!!uid&&!BLOADED;
  const signature=JSON.stringify([items,mode,dayKey(date),today,teamMember,!!uid,BLOADED,now.getHours(),now.getMinutes()]);
  if(signature===planState.signature)return;planState.signature=signature;
  for(const b of $('plan-modes').children){b.classList.toggle('on',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode));}
  const monthly=mode==='mois',first=monthly?monday(new Date(date.getFullYear(),date.getMonth(),1)):mode==='semaine'?monday(date):date;
  const last=new Date(date.getFullYear(),date.getMonth()+1,0);
  const count=monthly?Math.ceil((((new Date(date.getFullYear(),date.getMonth(),1).getDay()+6)%7)+last.getDate())/7)*7:mode==='semaine'?7:1;
  const dates=Array.from({length:count},(_,i)=>shiftDay(first,i));
  const format=(d,opts)=>d.toLocaleDateString('fr-FR',opts);
  $('plan-period').textContent=monthly?format(date,{month:'long',year:'numeric'}):mode==='jour'?format(date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):format(first,{day:'numeric',month:'short'})+' – '+format(dates.at(-1),{day:'numeric',month:'short',year:'numeric'});
  const grid=$('plan-grid');grid.className=monthly?'month-grid':'time-grid';grid.replaceChildren();
  if(monthly){
    for(const d of dates.slice(0,7))grid.append(teamNode('strong',format(d,{weekday:'short'})));
    for(const d of dates){
      const key=dayKey(d),cell=document.createElement('div');cell.className='month-cell';cell.dataset.outside=String(d.getMonth()!==date.getMonth());
      const b=planButton(String(d.getDate()),()=>openEvent(key),'day-number');b.setAttribute('aria-label','Créer le '+key);if(key===today)b.classList.add('current');
      cell.append(b);cell.onclick=e=>{if(e.target===cell)openEvent(key);};
      for(const item of items.filter(i=>i.date===key))cell.append(eventChip(item));grid.append(cell);
    }
    return;
  }
  const visible=items.filter(i=>i.date>=dayKey(first)&&i.date<=dayKey(dates.at(-1)));
  const low=Math.min(8,...visible.map(i=>Math.floor(minutes(i.start)/60))),high=Math.max(20,...visible.map(i=>Math.ceil(minutes(i.end)/60)));
  const slot=48;grid.style.setProperty('--days',count);grid.dataset.days=count;
  grid.append(teamNode('span',''));
  for(const d of dates){
    const button=planButton(format(d,{weekday:'short',day:'numeric'}),()=>{planState.date=d;planState.mode='jour';renderPlanning();},'day-number');
    if(dayKey(d)===today)button.classList.add('current');grid.append(button);
  }
  const axis=document.createElement('div');axis.className='time-axis';
  for(let h=low;h<high;h++)axis.append(teamNode('span',timeAt(h*60)));grid.append(axis);
  for(const d of dates){
    const key=dayKey(d),col=document.createElement('div');col.className='time-column';col.style.height=(high-low)*slot+'px';grid.append(col);
    for(let h=low;h<high;h++){
      const b=planButton('',()=>openEvent(key,timeAt(h*60)),'time-slot');b.setAttribute('aria-label','Créer le '+key+' à '+h+' h');col.append(b);
    }
    const group=[];let end=0;
    function place(){
      const lanes=[];const buttons=[];
      for(const item of group){
        const a=minutes(item.start),b=minutes(item.end);
        let lane=lanes.findIndex(stop=>stop<=a);if(lane<0)lane=lanes.length;lanes[lane]=b;
        const chip=eventChip(item);chip.style.top=((a/60-low)*slot)+'px';chip.style.height=Math.max(18,(b-a)*slot/60-2)+'px';
        buttons.push([chip,lane]);col.append(chip);
      }
      for(const [chip,lane] of buttons){chip.style.left=(100*lane/lanes.length)+'%';chip.style.width='calc('+100/lanes.length+'% - 3px)';}
      group.length=0;
    }
    for(const item of visible.filter(i=>i.date===key)){const a=minutes(item.start);if(a>=end){place();end=0;}group.push(item);end=Math.max(end,minutes(item.end));}place();
    const clock=now.getHours()+now.getMinutes()/60;
    if(key===today&&clock>=low&&clock<high){const mark=document.createElement('i');mark.className='now-line';mark.style.top=(clock-low)*slot+'px';col.append(mark);}
  }
}
$('plan-modes').onclick=e=>{if(e.target.dataset.mode){planState.mode=e.target.dataset.mode;renderPlanning();animatePlan($('plan-grid'));}};
function movePlan(n){
  const s=planState,d=s.date;s.date=s.mode==='mois'?new Date(d.getFullYear(),d.getMonth()+n,1,12):shiftDay(d,n*(s.mode==='jour'?1:7));renderPlanning();animatePlan($('plan-grid'),n);
}
$('plan-prev').onclick=()=>movePlan(-1);$('plan-next').onclick=()=>movePlan(1);
$('plan-today').onclick=()=>{planState.date=new Date();renderPlanning();animatePlan($('plan-grid'));};$('plan-add').onclick=()=>openEvent(dayKey(planState.date));
$('plan-cancel').onclick=()=>$('plan-editor').close();
$('plan-form').oninput=()=>$('plan-form').elements.end.setCustomValidity('');
$('plan-form').onsubmit=e=>{
  e.preventDefault();const f=e.currentTarget.elements,title=f.title.value.trim();if(!title){f.title.focus();return;}
  if(f.end.value<=f.start.value){f.end.setCustomValidity('La fin doit suivre le début.');f.end.reportValidity();return;}
  if(!GUEST&&(!uid||!BLOADED))return;
  const prior=planState.editing,current=prior&&BUD.events.find(i=>i.id===prior.id);
  if(prior&&!current){$('plan-editor').close();toast('Cet événement a été supprimé.');return;}
  const item={title,color:chosenTint,date:f.date.value,start:f.start.value,end:f.end.value,kind:f.kind.value,member:teamMember||f.member.value};
  const savedId=current?.id||crypto.randomUUID();
  if(current){for(const k of Object.keys(item))if(item[k]!== (k==='color'?(prior.color||''):prior[k]))current[k]=item[k];}
  else BUD.events.push({id:savedId,...item});
  planState.date=new Date(item.date+'T12:00');if(document.body.dataset.pg==='dash')miniDate=planState.date;bsave();$('plan-editor').close();renderPlanning();
  animatePlan([...$('plan-grid').querySelectorAll('[data-event]')].find(el=>el.dataset.event===savedId));
};
$('plan-delete').onclick=()=>{
  if(!planState.editing||!confirm('Supprimer cet événement du planning ?'))return;
  BUD.events=BUD.events.filter(i=>i.id!==planState.editing.id);bsave();$('plan-editor').close();renderPlanning();
};
const palette=$('palette');
function applyPalette(value){
  document.documentElement.dataset.palette=value;
  if(['console','nuit','noir'].includes(value))delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme='clair';
  palette.value=value;localStorage.setItem('juga-appearance-v2',value);localStorage.setItem('juga-palette',value);localStorage.setItem('fusiona-theme',['console','nuit','noir'].includes(value)?'sombre':'clair');
}
applyPalette(document.documentElement.dataset.palette||'console');
palette.onchange=()=>applyPalette(palette.value);
renderPlanning();
