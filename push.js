/* ==========================================================================
   JUGA · Rappels de colis même quand l'app est fermée (Web Push).
   Le serveur est la fonction Supabase « colis-rappel ». Ici : abonner ou
   désabonner l'appareil, et envoyer une notification de test.
   ========================================================================== */
(()=>{
'use strict';
const FN=SBURL+'/functions/v1/colis-rappel';
const supported='serviceWorker' in navigator&&'PushManager' in window&&typeof Notification==='function';
const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const iOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const unb64u=t=>Uint8Array.from(atob(t.replace(/-/g,'+').replace(/_/g,'/')+'==='.slice((t.length+3)%4)),c=>c.charCodeAt(0));
function device(){
  const ua=navigator.userAgent;
  const os=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)||iOS&&!/iPhone/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Mac/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':'Appareil';
  const nav=/Edg\//.test(ua)?'Edge':/Firefox\//.test(ua)?'Firefox':/Chrome\//.test(ua)?'Chrome':/Safari\//.test(ua)?'Safari':'';
  return (os+(nav?' · '+nav:'')).slice(0,60);
}
async function publicKey(){
  const res=await fetch(FN+'?cle=1',{headers:{apikey:SBKEY}});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||!data.publicKey)throw new Error(data.error||'Le serveur de rappels n’est pas encore installé (voir NOTIFICATIONS.md).');
  return data.publicKey;
}
async function registration(){
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,ko)=>setTimeout(()=>ko(new Error('Le mode hors ligne de Juga n’est pas prêt. Recharge la page.')),8000))]);
  return reg;
}
async function currentSub(){if(!supported)return null;try{return await (await registration()).pushManager.getSubscription();}catch{return null;}}
async function enable(){
  if(!uid)throw new Error('Connecte-toi d’abord : les rappels sont liés au compte.');
  const perm=await Notification.requestPermission();
  if(perm!=='granted')throw new Error(perm==='denied'?'Les notifications sont bloquées. Autorise-les dans les réglages du navigateur ou du téléphone.':'Tu n’as pas autorisé les notifications.');
  const key=await publicKey(),reg=await registration();
  let sub=await reg.pushManager.getSubscription();
  const same=sub&&sub.options&&sub.options.applicationServerKey&&btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey)))===btoa(String.fromCharCode(...unb64u(key)));
  if(sub&&!same){await sub.unsubscribe();sub=null;}
  if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:unb64u(key)});
  const j=sub.toJSON();
  const {error}=await sb.from('juga_push').upsert({endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,appareil:device()},{onConflict:'endpoint'});
  if(error){
    await sub.unsubscribe().catch(()=>{});
    throw new Error(/does not exist|schema cache/.test(error.message)?'Il manque la table dans Supabase : lance notifications.sql.':'Enregistrement refusé par Supabase : '+error.message);
  }
}
async function disable(){
  const sub=await currentSub();if(!sub)return;
  if(uid)await sb.from('juga_push').delete().eq('endpoint',sub.endpoint);
  await sub.unsubscribe();
}
async function test(){
  const {data}=await sb.auth.getSession();const token=data&&data.session&&data.session.access_token;
  if(!token)throw new Error('Connecte-toi d’abord.');
  const res=await fetch(FN,{method:'POST',headers:{apikey:SBKEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{"test":true}'});
  const out=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(out.error||'Le serveur ne répond pas.');
  if(!out.ok)throw new Error('Le service de notifications a refusé l’envoi ('+(out.errors||[]).join(', ')+').');
  return out;
}

/* Ligne affichée dans Réglages › Règles */
window.jugaPushRow=function(){
  const box=document.createElement('div');box.className='push-row';
  const state=document.createElement('p');state.className='set-note';state.textContent='Vérification…';
  const problem=document.createElement('p');problem.className='set-note push-error';problem.hidden=true;
  const actions=document.createElement('div');actions.className='row';
  box.append(state,problem,actions);
  const button=(text,cls,fn)=>{const b=document.createElement('button');b.type='button';b.className='btn s'+(cls?' '+cls:'');b.textContent=text;
    b.onclick=async()=>{const all=actions.querySelectorAll('button');all.forEach(x=>x.disabled=true);problem.hidden=true;try{const msg=await fn();if(msg)toast(msg);}catch(e){const m=e.message||String(e);toast(m);problem.textContent='⚠ '+m;problem.hidden=false;}finally{refresh();}};
    actions.append(b);};
  async function refresh(){
    actions.replaceChildren();
    if(!supported){
      state.textContent=iOS&&!standalone?'Sur iPhone et iPad : ajoute d’abord Juga à l’écran d’accueil (bouton Partager › « Sur l’écran d’accueil »), puis ouvre Juga depuis l’icône. Il faut iOS 16.4 ou plus récent.':'Ce navigateur ne permet pas les notifications quand l’app est fermée.';
      return;
    }
    if(!uid){state.textContent=typeof GUEST!=='undefined'&&GUEST?'Pas disponible en mode invité : connecte-toi.':'Connecte-toi pour activer les rappels.';return;}
    const sub=await currentSub();
    if(Notification.permission==='denied'){state.textContent='Notifications bloquées pour Juga. Autorise-les dans les réglages du navigateur ou du téléphone.';return;}
    let saved=true;
    if(sub){const r=await sb.from('juga_push').select('endpoint').eq('endpoint',sub.endpoint);saved=!r.error&&r.data&&r.data.length>0;}
    if(sub&&!saved){
      state.textContent='Autorisé sur cet appareil, mais pas enregistré sur le serveur : les rappels n’arriveront pas.';
      button('Réactiver','p',async()=>{await enable();return 'Rappels activés ✓';});
    }else if(sub){
      state.textContent='Activé sur cet appareil ✓ Tu recevras un rappel quand un colis a dépassé la moitié du délai, puis s’il est en retard (pas entre 22 h et 8 h).';
      button('Envoyer un test','p',async()=>{await test();return 'Notification de test envoyée.';});
      button('Désactiver sur cet appareil','',async()=>{await disable();return 'Rappels désactivés sur cet appareil.';});
    }else{
      state.textContent='Pas activé sur cet appareil. À faire sur chaque téléphone ou ordinateur qui doit recevoir les rappels.';
      button('Activer sur cet appareil','p',async()=>{await enable();return 'Rappels activés ✓';});
    }
  }
  refresh();
  return box;
};

/* Clic sur une notification : ouvrir la page Expéditions */
function openFromLink(){if(location.hash==='#colis'){history.replaceState(null,'',location.pathname+location.search);setTimeout(()=>{try{go('colis');}catch{}},600);}}
if(document.readyState==='complete')openFromLink();else addEventListener('load',openFromLink);
if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.juga==='go'&&e.data.page){try{go(e.data.page);}catch{}}});
})();
