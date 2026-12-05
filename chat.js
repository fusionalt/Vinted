let chatAccount,chatChannel,chatRows=new Map(),chatReady=false,chatSending=false;
let chatCursor=0,chatOlder=false,chatLoading=false,chatUnread=0,chatRetry=null,chatLastTyping=0,chatTypingTimer;
let chatAuthor='',chatLive=false;
const chatText=$('chat-text');
$('chat-find').addEventListener('input',()=>chatDraw());
function chatVisible(){return document.body.dataset.pg==='chat'&&!document.hidden;}
function chatBadge(n){
  chatUnread=n;
  $('n-chat').textContent=n?'Messagerie · '+n:'Messagerie';
}
function chatControls(){
  chatText.disabled=!chatReady||!chatAuthor||chatSending;
  $('chat-send').disabled=chatText.disabled||!chatText.value.trim();
  for(const button of $('chat-authors').children){
    const active=button.dataset.name===chatAuthor;
    button.classList.toggle('on',active);button.setAttribute('aria-pressed',String(active));button.disabled=chatSending;
  }
}
function chatOpen(){
  chatConnect();chatBadge(0);chatDraw(true);
  if(chatAccount)chatSync(chatAccount);
}
function chatDraw(bottom=false){
  const log=$('chat-log'),nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<70;
  log.replaceChildren();
  const query=$('chat-find').value.trim().toLocaleLowerCase('fr');
  const rows=[...chatRows.values()].filter(row=>!query || (row.author+' '+row.body).toLocaleLowerCase('fr').includes(query)).sort((a,b)=>a.seq-b.seq);
  let lastDay;
  for(const row of rows){
    const block=teamNode('article','');block.className='chat-bubble';block.classList.toggle('mine',row.author===chatAuthor);
    const date=new Date(row.created_at);
    const day=date.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    if(day!==lastDay){const divider=teamNode('time',day);divider.className='chat-day';log.append(divider);lastDay=day;}
    block.append(teamNode('small',row.author+' · '+date.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})),teamNode('p',row.body));
    log.append(block);
  }
  if(chatReady&&!rows.length)log.append(teamNode('p',query?'Aucun message chargé ne correspond.':'Votre conversation commence ici.'));
  $('chat-older').hidden=!chatOlder;
  if(bottom||nearEnd)log.scrollTop=log.scrollHeight;
  chatControls();
}
function chatAdd(row,notify=false){
  if(row.user_id!==chatAccount||chatRows.has(row.seq))return;
  chatRows.set(row.seq,row);
  if(notify&&!chatVisible()&&row.author!==chatAuthor){
    chatBadge(chatUnread+1);toast('Nouveau message de '+row.author);
  }
  if(notify&&row.author!==chatAuthor)$('chat-typing').textContent='';
}
async function chatSync(owner){
  if(chatLoading||owner!==uid)return;
  chatLoading=true;
  try{
    // Re-read a small overlap: sequence numbers can commit out of order.
    let newest=Math.max(0,chatCursor-50);
    const initial=!chatReady, priorSize=chatRows.size;
    do{
      let query=sb.from('juga_messages').select('*').eq('user_id',owner);
      if(!initial)query=query.gt('seq',newest);
      const {data,error}=await query.order('seq',{ascending:!initial}).limit(50);
      if(owner!==uid||owner!==chatAccount)return;
      if(error)throw error;
      if(initial)chatOlder=data.length===50;
      for(const row of data)chatCursor=Math.max(chatCursor,row.seq);
      data.forEach(row=>chatAdd(row,!initial));
      if(initial||data.length<50)break;
      newest=data.at(-1).seq;
    }while(true);
    chatReady=true;$('chat-status').textContent=chatLive?'Conversation connectée.':'Actualisation automatique des messages.';
    $('chat-retry').hidden=$('chat-setup').hidden=true;if(initial||priorSize!==chatRows.size)chatDraw();
  }catch(e){
    if(owner===chatAccount){
      $('chat-status').textContent=chatError(e);$('chat-retry').hidden=false;
      $('chat-setup').hidden=!['42P01','PGRST205','42501'].includes(e.code);
    }
  }finally{if(chatAccount===owner)chatLoading=false;}
}
function chatConnect(){
  const owner=uid||null;if(owner===chatAccount)return;
  if(chatChannel){sb.removeChannel(chatChannel);chatChannel=null;}
  chatLive=false;$('chat-send-status').textContent='';$('chat-retry').hidden=$('chat-setup').hidden=true;
  chatAccount=owner;chatCursor=0;chatRows=new Map();chatReady=chatSending=chatLoading=chatOlder=false;
  chatRetry=null;chatLastTyping=0;clearTimeout(chatTypingTimer);chatBadge(0);
  chatText.value='';$('chat-typing').textContent='';$('chat-room').hidden=!owner;
  $('chat-status').textContent=owner?'Chargement des messages…':'Connecte-toi au compte partagé pour accéder à la conversation.';
  chatAuthor=owner?localStorage.getItem('juga-chat-author:'+owner)||'':'';
  chatDraw();if(!owner)return;
  chatSync(owner);
  try{chatChannel=sb.channel('juga-chat-'+owner)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'juga_messages',filter:'user_id=eq.'+owner},change=>{
      if(uid!==owner)return;chatAdd(change.new,true);chatDraw();
    })
    .on('postgres_changes',{event:'*',schema:'public',table:'juga_typing',filter:'user_id=eq.'+owner},change=>{
      const row=change.new;
      if(uid!==owner||!row?.author||row.author===chatAuthor||Date.now()-Date.parse(row.touched_at)>6000)return;
      $('chat-typing').textContent=row.author+' écrit…';clearTimeout(chatTypingTimer);
      chatTypingTimer=setTimeout(()=>$('chat-typing').textContent='',4500);
    }).subscribe(status=>{
      if(uid!==owner)return;chatLive=status==='SUBSCRIBED';
      if(chatLive)chatSync(owner);
      else if(chatReady)$('chat-status').textContent='Actualisation automatique des messages.';
    });}catch{chatLive=false;}
}
$('chat-older').onclick=async()=>{
  const owner=uid;if(!owner||!chatRows.size)return;
  const btn=$('chat-older');btn.disabled=true;
  try{
    let min=Infinity;for(const seq of chatRows.keys())min=Math.min(seq,min);
    const {data,error}=await sb.from('juga_messages').select('*').eq('user_id',owner).lt('seq',min).order('seq',{ascending:false}).limit(50);
    if(uid!==owner)return;if(error)throw error;
    const log=$('chat-log'),height=log.scrollHeight,top=log.scrollTop;
    data.forEach(row=>chatAdd(row));chatOlder=data.length===50;chatDraw();
    log.scrollTop=log.scrollHeight-height+top;
  }catch{if(uid===owner)toast('Historique indisponible. Réessaie.');}
  finally{btn.disabled=false;}
};
$('chat-authors').onclick=e=>{
  const name=e.target.closest('button')?.dataset.name;
  if(!uid||chatSending||!['Gatien','Jules'].includes(name))return;
  chatAuthor=name;localStorage.setItem('juga-chat-author:'+uid,name);chatRetry=null;
  $('chat-typing').textContent='';chatDraw();if(!chatText.disabled)chatText.focus();
};
function chatError(error){
  if(['42P01','PGRST205'].includes(error?.code))return 'Tables de messagerie absentes. Exécute messagerie.sql dans le SQL Editor de ton projet Supabase, puis réessaie.';
  if(error?.code==='42501')return 'Supabase refuse l’accès. Réexécute messagerie.sql sur le projet du site, puis réessaie.';
  if(['PGRST301','PGRST303'].includes(error?.code))return 'Session expirée. Reconnecte-toi au compte partagé.';
  return 'Connexion au service de messagerie impossible'+(error?.code?' ('+error.code+')':'')+'.';
}
$('chat-retry').onclick=()=>{if(uid)chatSync(uid);};
chatText.oninput=()=>{
  chatControls();const now=Date.now();
  if(!uid||!chatReady||!chatAuthor||!chatText.value.trim()||now-chatLastTyping<2000)return;
  chatLastTyping=now;
  sb.from('juga_typing').upsert({user_id:uid,author:chatAuthor,touched_at:new Date().toISOString()},{onConflict:'user_id,author'}).then(()=>{},()=>{});
};
$('chat-form').onsubmit=async e=>{
  e.preventDefault();const owner=uid,body=chatText.value.trim(),author=chatAuthor;
  if(!owner||!body||!author||!chatReady||chatSending)return;
  if(!chatRetry||chatRetry.body!==body||chatRetry.author!==author)chatRetry={request_id:crypto.randomUUID(),user_id:owner,author,body};
  chatSending=true;$('chat-send-status').textContent='Envoi…';chatControls();
  try{
    const {data,error}=await sb.from('juga_messages').insert(chatRetry).select().single();
    if(uid!==owner)return;
    if(error&&error.code!=='23505')throw error;
    let confirmed=data;
    if(!confirmed){
      const read=await sb.from('juga_messages').select('*').eq('user_id',owner).eq('request_id',chatRetry.request_id).single();
      if(uid!==owner)return;
      if(read.error||!read.data)throw read.error||Error();
      confirmed=read.data;
    }
    chatAdd(confirmed);$('chat-send-status').textContent='Message envoyé.';
    if(uid!==owner)return;chatText.value='';chatRetry=null;chatDraw(true);
  }catch(error){
    if(uid===owner){
      $('chat-send-status').textContent='Envoi non confirmé. '+chatError(error)+' Ton texte est conservé.';
      $('chat-retry').hidden=false;
      $('chat-setup').hidden=!['42P01','PGRST205','42501'].includes(error.code);
    }
  }
  finally{if(uid===owner){chatSending=false;chatControls();chatText.focus();}}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&uid){if(chatVisible())chatBadge(0);chatSync(uid);}});
let lastChatPoll=0;
setInterval(()=>{
  if(document.hidden||!uid)return;
  const now=Date.now(),delay=chatVisible()&&!chatLive?3500:15000;
  if(now-lastChatPoll>=delay){lastChatPoll=now;chatSync(uid);}
},3500);
window.addEventListener('online',()=>{if(uid)chatSync(uid);});
chatConnect();
