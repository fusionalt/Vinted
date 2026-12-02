// Identify background colours on the perimeter, then remove only matching
// pixels reachable from an edge. Enclosed logos and labels stay in the mask.
function edgeMask(image) {
  const {width:w,height:h,data} = image;
  const bins = new Map();
  function sample(i) {
    const k = i*4;
    if(data[k+3]<128) return;
    const key = (data[k]>>5)*64+(data[k+1]>>5)*8+(data[k+2]>>5);
    const bin = bins.get(key) || [0,0,0,0];
    for(let c=0;c<3;c++) bin[c]+=data[k+c];
    bin[3]++; bins.set(key,bin);
  }
  for(let x=0;x<w;x++){sample(x);sample((h-1)*w+x);}
  for(let y=1;y<h-1;y++){sample(y*w);sample(y*w+w-1);}
  const colors = [...bins.values()].sort((a,b)=>b[3]-a[3]).slice(0,5)
    .filter(b=>b[3]>=(w+h)*.045).map(b=>b.slice(0,3).map(v=>v/b[3]));
  const seen=new Uint8Array(w*h), removed=new Uint8Array(w*h), queue=new Int32Array(w*h);
  let head=0,tail=0;
  function visit(i) {
    if(seen[i]) return;
    seen[i]=1;
    const k=i*4;
    if(data[k+3] && !colors.some(rgb=>(data[k]-rgb[0])**2+(data[k+1]-rgb[1])**2+(data[k+2]-rgb[2])**2<40**2))return;
    queue[tail++]=i;removed[i]=1;
  }
  for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}
  for(let y=1;y<h-1;y++){visit(y*w);visit(y*w+w-1);}
  while(head<tail){
    const i=queue[head++],x=i%w;
    if(x)visit(i-1);if(x<w-1)visit(i+1);
    if(i>=w)visit(i-w);if(i+w<w*h)visit(i+w);
  }
  const reliable=tail<w*h*.96 && tail>w*h*.025;
  for(let i=0;i<w*h;i++){
    const k=i*4;
    data[k]=data[k+1]=data[k+2]=255;
    data[k+3]=reliable && removed[i]?0:255;
  }
  return reliable;
}

(()=>{
  const dialog=$('photo-studio'),view=$('studio-view'),video=$('studio-video'),file=$('studio-file');
  const source=document.createElement('canvas'),mask=document.createElement('canvas'),cut=document.createElement('canvas');
  const brush=mask.getContext('2d',{willReadFrequently:true}),ctx=view.getContext('2d');
  const textures=new Map();
  let generation=0,url='',ready=false,before=false,stroke=null,history=[],frame=0;
  function info(text){$('studio-status').textContent=text;}
  function release(){
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url='';
  }
  function clean(){
    generation++;release();cancelAnimationFrame(frame);frame=0;ready=false;stroke=null;history=[];before=false;
    file.value='';view.hidden=video.hidden=$('studio-frame').hidden=true;
    $('studio-empty').hidden=false;$('studio-tools').disabled=$('studio-use').disabled=$('studio-download').disabled=true;
    $('studio-before').setAttribute('aria-pressed','false');$('studio-before').textContent='Voir l’original';
    info('');
  }
  dialog.onclose=()=>{clean();for(const canvas of [source,mask,cut,view])canvas.width=1;};
  $('studio-close').onclick=()=>dialog.close();
  async function loadTexture(kind) {
    if(textures.has(kind))return;
    const img=new Image();img.src='studio-'+kind+'.webp';await img.decode();textures.set(kind,img);
  }
  function draw(){
    frame=0;if(!ready)return;
    const w=view.width,h=view.height;
    ctx.clearRect(0,0,w,h);
    if(before){ctx.drawImage(source,0,0);return;}
    const kind=dialog.querySelector('[name=backdrop]:checked').value,img=textures.get(kind);
    ctx.fillStyle=$('studio-color').value;ctx.fillRect(0,0,w,h);
    if(kind!=='plain' && img){
      const k=Math.max(w/img.width,h/img.height);
      ctx.drawImage(img,(w-img.width*k)/2,(h-img.height*k)/2,img.width*k,img.height*k);
    }
    const daylight=ctx.createLinearGradient(0,0,w,h);
    daylight.addColorStop(0,'rgba(255,255,255,.09)');daylight.addColorStop(1,'rgba(35,28,21,.06)');
    ctx.fillStyle=daylight;ctx.fillRect(0,0,w,h);
    const fg=cut.getContext('2d');
    fg.clearRect(0,0,w,h);fg.drawImage(source,0,0);
    fg.globalCompositeOperation='destination-in';fg.drawImage(mask,0,0,w,h);fg.globalCompositeOperation='source-over';
    ctx.save();ctx.shadowColor='rgba(25,21,17,.22)';ctx.shadowBlur=Math.max(w,h)*.006;ctx.shadowOffsetY=Math.max(w,h)*.003;
    ctx.drawImage(cut,0,0);ctx.restore();
  }
  function repaint(){if(!frame)frame=requestAnimationFrame(draw);}
  async function prepare(media,token){
    if(token!==generation || !dialog.open)return;
    const w=media.videoWidth||media.naturalWidth,h=media.videoHeight||media.naturalHeight;
    if(!w||!h)throw Error();
    const scale=Math.min(1,1400/Math.max(w,h));
    for(const canvas of [source,cut,view]){
      canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
    }
    source.getContext('2d').drawImage(media,0,0,source.width,source.height);
    const k=Math.min(1,680/Math.max(w,h));
    mask.width=Math.max(1,Math.round(w*k));mask.height=Math.max(1,Math.round(h*k));
    brush.drawImage(source,0,0,mask.width,mask.height);
    const pixels=brush.getImageData(0,0,mask.width,mask.height);
    const reliable=edgeMask(pixels);brush.putImageData(pixels,0,0);
    await Promise.all(['carpet','oak'].map(loadTexture));
    if(token!==generation || !dialog.open)return;
    ready=true;view.hidden=false;video.hidden=$('studio-frame').hidden=$('studio-empty').hidden=true;
    $('studio-tools').disabled=$('studio-use').disabled=$('studio-download').disabled=false;$('studio-undo').disabled=true;
    info(reliable?'Vérifie les contours avant d’ajouter la photo.':'Fond difficile à isoler. Efface le fond au pinceau.');
    draw();
  }
  async function imageFrom(src,token){
    try{const img=new Image();img.src=src;await img.decode();await prepare(img,token);}
    catch{if(token===generation)info('Impossible de préparer cette image. Vérifie le format et les fonds de l’atelier.');}
  }
  function open(src){
    dialog.showModal();clean();
    if(src){info('Détourage en cours…');imageFrom(src,generation);}
  }
  $('studio-open').onclick=()=>open();
  $('th').addEventListener('click',e=>{const img=e.target.closest('button.prepare-thumb')?.parentElement.querySelector('img');if(img)open(img.src);});
  file.onchange=()=>{
    const media=file.files[0];if(!media)return;
    clean();url=URL.createObjectURL(media);const token=generation;
    if(media.type.startsWith('video/')){
      $('studio-empty').hidden=true;video.hidden=false;video.src=url;
      video.onloadeddata=()=>{if(token===generation)$('studio-frame').hidden=false;};
      video.onerror=()=>{if(token===generation)info('Cette vidéo ne peut pas être lue sur cet appareil.');};
      info('Place la vidéo sur l’image qui te convient.');
    }else{info('Détourage en cours…');imageFrom(url,token);}
  };
  $('studio-frame').onclick=()=>{video.pause();prepare(video,generation).catch(()=>info('Impossible de préparer cette image.'));};
  dialog.querySelectorAll('[name=backdrop]').forEach(r=>r.onchange=repaint);
  $('studio-color').oninput=()=>{dialog.querySelector('[value=plain]').checked=true;repaint();};
  $('studio-before').onclick=e=>{
    before=!before;e.currentTarget.setAttribute('aria-pressed',String(before));
    e.currentTarget.textContent=before?'Voir le résultat':'Voir l’original';repaint();
  };
  function point(e){
    const r=view.getBoundingClientRect();
    return [(e.clientX-r.left)*mask.width/r.width,(e.clientY-r.top)*mask.height/r.height];
  }
  function paint(e){
    if(stroke?.id!==e.pointerId)return;
    const pos=point(e);
    brush.save();brush.globalCompositeOperation=$('studio-brush').value==='erase'?'destination-out':'source-over';
    brush.lineWidth=Math.max(2,Math.min(mask.width,mask.height)*Number($('studio-size').value)/100);
    brush.lineCap='round';brush.strokeStyle=brush.fillStyle='#fff';
    brush.beginPath();brush.moveTo(...stroke.pos);brush.lineTo(...pos);brush.stroke();
    brush.beginPath();brush.arc(...pos,brush.lineWidth/2,0,Math.PI*2);brush.fill();brush.restore();
    stroke.pos=pos;repaint();
  }
  view.onpointerdown=e=>{
    if(!ready||before||stroke)return;
    view.setPointerCapture(e.pointerId);history.push(brush.getImageData(0,0,mask.width,mask.height));
    if(history.length>8)history.shift();
    $('studio-undo').disabled=false;stroke={id:e.pointerId,pos:point(e)};paint(e);
  };
  view.onpointermove=paint;view.onlostpointercapture=()=>stroke=null;
  $('studio-undo').onclick=()=>{const last=history.pop();if(last)brush.putImageData(last,0,0);$('studio-undo').disabled=!history.length;repaint();};
  $('studio-download').onclick=()=>{
    if(!ready)return;
    const wasOriginal=before;
    before=false;draw();
    const link=document.createElement('a');
    link.download='juga-annonce.jpg';
    link.href=view.toDataURL('image/jpeg',.92);
    link.click();
    before=wasOriginal;draw();
  };
  $('studio-use').onclick=()=>{
    if(!ready)return;before=false;draw();
    S.photos.push(view.toDataURL('image/jpeg',.88));thumbs();dialog.close();toast('Photo ajoutée à la fiche');
  };
})();
