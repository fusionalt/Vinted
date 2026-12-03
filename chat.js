let chatAccount,chatChannel,chatRows=new Map(),chatReady=false,chatSending=false;
let chatCursor=0,chatOlder=false,chatLoading=false,chatUnread=0,chatRetry=null,chatLastTyping=0,chatTypingTimer;
const chatAuthor=$('chat-author'),chatText=$('chat-text');
function chatVisible(){return document.body.dataset.pg==='chat'&&!document.hidden;}
function chatBadge(n){
  chatUnread=n;
  $('n-chat').textContent=n?'Messagerie · '+n:'Messagerie';
}
function chatControls(){
  chatText.disabled=!chatReady||!chatAuthor.value||chatSending;
  $('chat-send').disabled=chatText.disabled||!chatText.value.trim();
  chatAuthor.disabled=chatSending;
}
function chatOpen(){
  chatConnect();chatBadge(0);chatDraw(true);
  if(chatAccount)chatSync(chatAccount);
}
function chatDraw(bottom=false){
  const log=$('chat-log'),nearEnd=log.scrollHeight-log.scrollTop-log.clientHeight<70;
  log.replaceChildren();
  const rows=[...chatRows.values()].sort((a,b)=>a.seq-b.seq);
  for(const row of rows){
    const block=teamNode('article','');block.className='chat-bubble';block.classList.toggle('mine',row.author===chatAuthor.value);
    const date=new Date(row.created_at);
    block.append(teamNode('small',row.author+' · '+date.toLocaleString('fr-FR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})),teamNode('p',row.body));
    log.append(block);
  }
  if(chatReady&&!rows.length)log.append(teamNode('p','Votre conversation commence ici.'));
  $('chat-older').hidden=!chatOlder;
  if(bottom||nearEnd)log.scrollTop=log.scrollHeight;
  chatControls();
}
function chatAdd(row,notify=false){
  if(row.user_id!==chatAccount||chatRows.has(row.seq))return;
  chatRows.set(row.seq,row);
  if(notify&&!chatVisible()&&row.author!==chatAuthor.value){
    chatBadge(chatUnread+1);toast('Nouveau message de '+row.author);
  }
  if(row.author!==chatAuthor.value)$('chat-typing').textContent='';
}
async function chatSync(owner){
  if(chatLoading||owner!==uid)return;
  chatLoading=true;
  try{
    let newest=chatCursor;
    const initial=!chatReady;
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
    chatReady=true;$('chat-status').textContent='';chatDraw();
  }catch(e){
    if(owner===chatAccount)$('chat-status').textContent=['42P01','PGRST205'].includes(e.code)?'Active la messagerie avec le fichier messagerie.sql dans Supabase.':'Connexion indisponible. Nouvelle tentative automatique.';
  }finally{if(chatAccount===owner)chatLoading=false;}
}
function chatConnect(){
  const owner=uid||null;if(owner===chatAccount)return;
  if(chatChannel){sb.removeChannel(chatChannel);chatChannel=null;}
  chatAccount=owner;chatCursor=0;chatRows=new Map();chatReady=chatSending=chatLoading=chatOlder=false;
  chatRetry=null;chatLastTyping=0;clearTimeout(chatTypingTimer);chatBadge(0);
  chatText.value='';$('chat-typing').textContent='';$('chat-room').hidden=!owner;
  $('chat-status').textContent=owner?'Chargement des messages…':'Connecte-toi au compte partagé pour accéder à la conversation.';
  chatAuthor.value=owner?localStorage.getItem('juga-chat-author:'+owner)||'':'';
  chatDraw();if(!owner)return;
  chatChannel=sb.channel('juga-chat-'+owner)
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'juga_messages',filter:'user_id=eq.'+owner},change=>{
      if(uid!==owner)return;chatAdd(change.new,true);chatDraw();
    })
    .on('postgres_changes',{event:'*',schema:'public',table:'juga_typing',filter:'user_id=eq.'+owner},change=>{
      const row=change.new;
      if(uid!==owner||!row?.author||row.author===chatAuthor.value||Date.now()-Date.parse(row.touched_at)>6000)return;
      $('chat-typing').textContent=row.author+' écrit…';clearTimeout(chatTypingTimer);
      chatTypingTimer=setTimeout(()=>$('chat-typing').textContent='',4500);
    }).subscribe(status=>{if(status==='SUBSCRIBED'&&uid===owner)chatSync(owner);});
  chatSync(owner);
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
chatAuthor.onchange=()=>{
  if(!uid)return;
  localStorage.setItem('juga-chat-author:'+uid,chatAuthor.value);chatRetry=null;
  $('chat-typing').textContent='';chatDraw();
};
chatText.oninput=()=>{
  chatControls();const now=Date.now();
  if(!uid||!chatReady||!chatAuthor.value||!chatText.value.trim()||now-chatLastTyping<2000)return;
  chatLastTyping=now;
  sb.from('juga_typing').upsert({user_id:uid,author:chatAuthor.value,touched_at:new Date().toISOString()},{onConflict:'user_id,author'}).then(()=>{},()=>{});
};
$('chat-form').onsubmit=async e=>{
  e.preventDefault();const owner=uid,body=chatText.value.trim(),author=chatAuthor.value;
  if(!owner||!body||!author||!chatReady||chatSending)return;
  if(!chatRetry||chatRetry.body!==body||chatRetry.author!==author)chatRetry={request_id:crypto.randomUUID(),user_id:owner,author,body};
  chatSending=true;chatControls();
  try{
    const {data,error}=await sb.from('juga_messages').insert(chatRetry).select().single();
    if(uid!==owner)return;
    if(error&&error.code!=='23505')throw error;
    if(data)chatAdd(data);else await chatSync(owner);
    if(uid!==owner)return;chatText.value='';chatRetry=null;chatDraw(true);
  }catch{if(uid===owner)toast('Envoi non confirmé. Tu peux réessayer.');}
  finally{if(uid===owner){chatSending=false;chatControls();chatText.focus();}}
};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&uid){if(chatVisible())chatBadge(0);chatSync(uid);}});
setInterval(()=>{if(!document.hidden&&uid)chatSync(uid);},15000);
chatConnect();
