function jugiaDraft(text, now = new Date()) {
  const weekdays = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  let date = '', start = '', end = '', member = '';
  let title = text.replace(/^(?:jugia[, ]+)?(?:ajoute[r]?|planifie[r]?|programme[r]?|prévois|note)\s+/i,'')
    .replace(/\b(?:au|dans (?:mon|le)) (?:planning|calendrier)\b/gi,'')
    .replace(/(?:après[- ]demain|demain|aujourd['’]hui|\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?\b)/i, match=>{
      const word=match.toLowerCase().split(' ')[0], weekday=weekdays.indexOf(word);
      const offset=weekday>=0?(weekday-now.getDay()+7)%7||7:/^après/i.test(match)?2:word==='demain'?1:0;
      date=dayKey(shiftDay(now,offset));return '';
    }).replace(/(?:\ble\s+)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/,(_,d,m,y)=>{
      const candidate=new Date(Number(y||now.getFullYear()),Number(m)-1,Number(d),12);
      if(candidate.getMonth()===Number(m)-1 && candidate.getDate()===Number(d))date=dayKey(candidate);
      return '';
    }).replace(/(?:\bde\s+|à\s+)?\b(\d{1,2})\s*(?:h(?:eures?)?|:)\s*(\d{2})?\b/gi,(_,h,m)=>{
      const value=Number(h)<24 && Number(m||0)<60?timeAt(Number(h)*60+Number(m||0)):'';
      if(!start)start=value;else end=value;
      return '';
    }).replace(/\bpour (Gatien|Jules)\b/i,(_,name)=>{member=/gatien/i.test(name)?'Gatien':'Jules';return '';})
    .replace(/^[\s,:–-]+|[\s,:–-]+$/g,'').replace(/\s{2,}/g,' ').trim();
  const kind=/photo/i.test(title)?'Photos':/expédi|envoyer|colis/i.test(title)?'Expédition':/achet|achat/i.test(title)?'Achat':'Autre';
  return {title,date,start,end,kind,member};
}

function jugiaRecap(now=new Date()){
  const key=dayKey(now), sameDay=value=>value && dayKey(new Date(value))===key;
  const stock=workspaceStock(), sales=stock.filter(i=>i.statut==='Vendu' && sameDay(i.vente));
  const priced=sales.filter(i=>Number.isFinite(i.vendu));
  const revenue=priced.reduce((sum,i)=>sum+i.vendu,0);
  const knownCosts=priced.filter(i=>Number.isFinite(i.achat));
  const profit=knownCosts.reduce((sum,i)=>sum+i.vendu-cout(i),0);
  const lines=[now.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})+' · '+(teamMember||'En commun'),
    sales.length+' vente(s) · '+eur(revenue)+' de chiffre d’affaires'+(priced.length<sales.length?' (prix connus)':''),
    eur(profit)+' de bénéfice sur '+knownCosts.length+' vente(s) chiffrée(s)',
    stock.filter(i=>sameDay(i.ajout)).length+' article(s) ajouté(s) au stock'];
  if(uid&&!BLOADED)lines.push('Planning en cours de chargement.');
  else {
    const events=BUD.events.filter(i=>inWorkspace(i)&&i.date===key).sort((a,b)=>a.start.localeCompare(b.start));
    lines.push(events.length?'Au planning\n'+events.map(i=>i.start+' · '+i.title).join('\n'):'Aucun événement prévu aujourd’hui.');
  }
  return lines.join('\n');
}

(()=>{
  const dialog=$('jugia'),query=$('jugia-query'),reply=$('jugia-answer'),form=$('jugia-form'),mic=$('jugia-mic');
  let voice=null,revision=0;
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  mic.hidden=!Recognition;
  $('jugia-open').onclick=()=>{
    $('jugia-scope').textContent='Espace '+(teamMember||'en commun')+(GUEST?' · Mode invité temporaire':'');
    reply.textContent='';query.value='';dialog.showModal();query.focus();
  };
  $('jugia-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{revision++;voice?.abort();form.querySelector('[type=submit]').disabled=false;});
  $('jugia-recap').onclick=()=>{revision++;form.querySelector('[type=submit]').disabled=false;reply.textContent=jugiaRecap();};
  mic.onclick=()=>{
    if(voice){voice.stop();return;}
    const listener=new Recognition();voice=listener;listener.lang='fr-FR';
    listener.onresult=e=>{if(dialog.open){query.value=e.results[0][0].transcript;reply.textContent='Vérifie la transcription puis envoie ta demande.';}};
    listener.onerror=()=>{if(dialog.open)reply.textContent='Dictée indisponible. Tu peux écrire ta demande.';};
    listener.onend=()=>{voice=null;mic.textContent='Dicter';};
    try{listener.start();mic.textContent='Terminer la dictée';}catch{voice=null;reply.textContent='Micro indisponible. Tu peux écrire ta demande.';}
  };
  async function interpret(text){
    if(/\b(récap|recap|résum[ée]|bilan)|ma journée/i.test(text))return {recap:true};
    const draft=jugiaDraft(text);
    if(draft.date||draft.start||/ajout|plani|programme|rendez-vous/i.test(text))return draft;
    const model=window.LanguageModel;
    const options={expectedInputs:[{type:'text',languages:['fr']}],expectedOutputs:[{type:'text',languages:['fr']}]};
    if(model && await model.availability(options)==='available'){
      const session=await model.create(options);
      try{
        const result=(await session.prompt('Classe cette demande pour un assistant de revente. Réponds avec un seul mot : BILAN pour un résumé de la journée, AGENDA pour créer un événement, AUTRE sinon.\nDemande : '+text)).trim().toUpperCase();
        if(result==='BILAN')return {recap:true};
        if(result==='AGENDA')return draft;
      }finally{session.destroy();}
    }
    return null;
  }
  form.onsubmit=async e=>{
    e.preventDefault();const text=query.value.trim();if(!text)return;
    const ticket=++revision,button=form.querySelector('[type=submit]');
    button.disabled=true;reply.textContent='Jugia lit ta demande…';
    try{
      const answer=await interpret(text);
      if(ticket!==revision||!dialog.open)return;
      if(!answer){reply.textContent='Essaie « Fais-moi un bilan » ou « Ajoute demain à 14 h une séance photo ». ';return;}
      if(answer.recap){reply.textContent=jugiaRecap();return;}
      if(uid&&!BLOADED){reply.textContent='Le planning se charge. Réessaie dans un instant.';return;}
      if(teamMember&&answer.member&&answer.member!==teamMember){reply.textContent='Ouvre l’espace '+answer.member+' ou En commun pour préparer cet événement.';return;}
      dialog.close();openEvent(answer.date,answer.start||'09:00');
      const fields=$('plan-form').elements;
      fields.title.value=answer.title;
      fields.start.value=answer.start;
      fields.end.value=answer.end||(answer.start?timeAt(Math.min(1439,minutes(answer.start)+60)):'');
      fields.kind.value=answer.kind;fields.member.value=teamMember||answer.member;
      for(const field of [fields.kind,fields.member])field.dispatchEvent(new Event('change',{bubbles:true}));
      $('plan-form-title').textContent='Proposition de Jugia';
    }catch{if(ticket===revision)reply.textContent='Essaie « Bilan du jour » ou « Planifie les photos demain à 14 h ».';}
    finally{if(ticket===revision)button.disabled=false;}
  };
})();
