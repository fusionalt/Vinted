// Atelier photo : détourage par les bords, baguette magique, pinceau,
// contours adoucis et recadrage automatique sur l'article.

// Repère les couleurs du fond sur le pourtour puis retire seulement les pixels
// proches de ces couleurs et reliés au bord. Les logos et étiquettes enfermés
// dans l'article restent dans le masque.
function edgeMask(image,tolerance=40) {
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
  const colors = [...bins.values()].sort((a,b)=>b[3]-a[3]).slice(0,6)
    .filter(b=>b[3]>=(w+h)*.04).map(b=>b.slice(0,3).map(v=>v/b[3]));
  const removed=floodRemove(image,colors,tolerance,edgeSeeds(w,h));
  let count=0;for(let i=0;i<w*h;i++)count+=removed[i];
  const reliable=count<w*h*.96 && count>w*h*.025;
  writeMask(image,reliable?removed:null);
  cleanMask(image);
  return reliable;
}
function edgeSeeds(w,h){
  const seeds=[];
  for(let x=0;x<w;x++)seeds.push(x,(h-1)*w+x);
  for(let y=1;y<h-1;y++)seeds.push(y*w,y*w+w-1);
  return seeds;
}
// Couleurs comparées en espace pondéré (plus proche de la perception que le RVB brut).
function colorClose(data,k,rgb,tol){
  const dr=data[k]-rgb[0],dg=data[k+1]-rgb[1],db=data[k+2]-rgb[2];
  const rm=(data[k]+rgb[0])/2;
  return (2+rm/256)*dr*dr+4*dg*dg+(2+(255-rm)/256)*db*db<tol*tol*9;
}
function floodRemove(image,colors,tolerance,seeds){
  const {width:w,height:h,data}=image;
  const seen=new Uint8Array(w*h),removed=new Uint8Array(w*h),queue=new Int32Array(w*h);
  let head=0,tail=0;
  function visit(i){
    if(seen[i])return;seen[i]=1;
    const k=i*4;
    if(data[k+3] && !colors.some(rgb=>colorClose(data,k,rgb,tolerance)))return;
    queue[tail++]=i;removed[i]=1;
  }
  for(const s of seeds)visit(s);
  while(head<tail){
    const i=queue[head++],x=i%w;
    if(x)visit(i-1);if(x<w-1)visit(i+1);
    if(i>=w)visit(i-w);if(i+w<w*h)visit(i+w);
  }
  return removed;
}
function writeMask(image,removed){
  const {width:w,height:h,data}=image;
  for(let i=0;i<w*h;i++){
    const k=i*4;
    data[k]=data[k+1]=data[k+2]=255;
    data[k+3]=removed && removed[i]?0:255;
  }
}
// Supprime les petites taches isolées de fond restées dans l'article et
// les petits îlots d'article perdus dans le fond.
function cleanMask(image){
  const {width:w,height:h,data}=image,n=w*h,label=new Int32Array(n).fill(-1),queue=new Int32Array(n);
  const min=Math.max(12,n*.0004);
  for(let start=0;start<n;start++){
    if(label[start]>=0)continue;
    const on=data[start*4+3]>127;let head=0,tail=0;queue[tail++]=start;label[start]=start;
    while(head<tail){
      const i=queue[head++],x=i%w;
      for(const j of [x?i-1:-1,x<w-1?i+1:-1,i-w,i+w]){
        if(j<0||j>=n||label[j]>=0||(data[j*4+3]>127)!==on)continue;
        label[j]=start;queue[tail++]=j;
      }
    }
    if(tail<min)for(let q=0;q<tail;q++)data[queue[q]*4+3]=on?0:255;
  }
}

(()=>{
  const dialog=$('photo-studio'),view=$('studio-view'),video=$('studio-video'),file=$('studio-file');
  const source=document.createElement('canvas'),mask=document.createElement('canvas'),cut=document.createElement('canvas'),small=document.createElement('canvas');
  const brush=mask.getContext('2d',{willReadFrequently:true}),ctx=view.getContext('2d');
  const textures=new Map();
  let generation=0,url='',ready=false,before=false,stroke=null,history=[],frame=0,layout=null,layoutDirty=true;
  function info(text){$('studio-status').textContent=text;}
  function release(){
    video.pause();video.removeAttribute('src');video.load();
    if(url)URL.revokeObjectURL(url);
    url='';
  }
  function clean(){
    generation++;release();cancelAnimationFrame(frame);frame=0;ready=false;stroke=null;history=[];before=false;layout=null;layoutDirty=true;
    file.value='';view.hidden=video.hidden=$('studio-frame').hidden=true;
    $('studio-empty').hidden=false;$('studio-tools').disabled=$('studio-use').disabled=$('studio-download').disabled=true;
    $('studio-before').setAttribute('aria-pressed','false');$('studio-before').textContent='Voir l’original';
    info('');
  }
  dialog.onclose=()=>{clean();for(const canvas of [source,mask,cut,view,small])canvas.width=1;};
  $('studio-close').onclick=()=>dialog.close();
  async function loadTexture(kind) {
    if(textures.has(kind))return;
    const img=new Image();img.src='studio-'+kind+'.webp';await img.decode();textures.set(kind,img);
  }

  /* Cadrage : place l'article au centre d'un format carré ou portrait. */
  function bbox(){
    const {width:w,height:h}=mask,d=brush.getImageData(0,0,w,h).data;
    let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>127){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
    if(x1<0)return null;
    const k=source.width/w;
    return {x:x0*k,y:y0*k,w:(x1-x0+1)*k,h:(y1-y0+1)*k};
  }
  function computeLayout(){
    const fmt=$('studio-format').value,sw=source.width,sh=source.height;
    if(fmt==='original')return {w:sw,h:sh,s:1,tx:0,ty:0};
    const box=bbox();if(!box)return {w:sw,h:sh,s:1,tx:0,ty:0};
    const ratio=fmt==='square'?1:.75,H=Math.min(1400,Math.max(sw,sh)),W=Math.round(H*ratio),m=.1;
    const s=Math.min(W*(1-2*m)/box.w,H*(1-2*m)/box.h,3);
    return {w:W,h:H,s,tx:W/2-s*(box.x+box.w/2),ty:H/2-s*(box.y+box.h/2)+H*.02};
  }
  function ensureLayout(){
    if(!layoutDirty&&layout)return;
    layout=computeLayout();layoutDirty=false;
    if(view.width!==layout.w||view.height!==layout.h){view.width=layout.w;view.height=layout.h;}
  }

  function draw(){
    frame=0;if(!ready)return;
    if(!stroke)ensureLayout();
    const {w,h,s,tx,ty}=layout;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
    if(before){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.setTransform(s,0,0,s,tx,ty);ctx.drawImage(source,0,0);ctx.setTransform(1,0,0,1,0,0);return;}
    const kind=dialog.querySelector('[name=backdrop]:checked').value,img=textures.get(kind);
    ctx.fillStyle=$('studio-color').value;ctx.fillRect(0,0,w,h);
    if(kind!=='plain' && img){
      const k=Math.max(w/img.width,h/img.height);
      ctx.drawImage(img,(w-img.width*k)/2,(h-img.height*k)/2,img.width*k,img.height*k);
    }
    const daylight=ctx.createLinearGradient(0,0,w,h);
    daylight.addColorStop(0,'rgba(255,255,255,.09)');daylight.addColorStop(1,'rgba(35,28,21,.06)');
    ctx.fillStyle=daylight;ctx.fillRect(0,0,w,h);
    const fg=cut.getContext('2d'),soft=Number($('studio-soft').value);
    fg.globalCompositeOperation='source-over';fg.clearRect(0,0,cut.width,cut.height);fg.drawImage(source,0,0);
    fg.globalCompositeOperation='destination-in';
    if(soft)fg.filter='blur('+(soft*source.width/1000).toFixed(2)+'px)';
    fg.drawImage(mask,0,0,cut.width,cut.height);
    fg.filter='none';fg.globalCompositeOperation='source-over';
    ctx.save();ctx.setTransform(s,0,0,s,tx,ty);
    ctx.shadowColor='rgba(25,21,17,.24)';ctx.shadowBlur=Math.max(w,h)*.008;ctx.shadowOffsetY=Math.max(w,h)*.004;
    ctx.drawImage(cut,0,0);ctx.restore();
  }
  function repaint(){if(!frame)frame=requestAnimationFrame(draw);}
  function detect(){
    // Recalcule le masque à partir de la photo réduite, avec la sensibilité choisie.
    const b=small.getContext('2d',{willReadFrequently:true});
    const pixels=b.getImageData(0,0,small.width,small.height);
    const reliable=edgeMask(pixels,Number($('studio-tolerance').value));
    brush.clearRect(0,0,mask.width,mask.height);brush.putImageData(pixels,0,0);
    layoutDirty=true;
    return reliable;
  }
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
    mask.width=small.width=Math.max(1,Math.round(w*k));mask.height=small.height=Math.max(1,Math.round(h*k));
    small.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0,small.width,small.height);
    const reliable=detect();
    await Promise.all(['carpet','oak'].map(loadTexture));
    if(token!==generation || !dialog.open)return;
    ready=true;view.hidden=false;video.hidden=$('studio-frame').hidden=$('studio-empty').hidden=true;
    $('studio-tools').disabled=$('studio-use').disabled=$('studio-download').disabled=false;$('studio-undo').disabled=true;history=[];
    info(reliable?'Vérifie les contours. Touche une zone de fond restante avec la baguette pour l’effacer.':'Fond difficile à isoler. Augmente la sensibilité ou utilise la baguette et le pinceau.');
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
  $('studio-soft').oninput=repaint;
  $('studio-format').onchange=()=>{layoutDirty=true;repaint();};
  let toleranceTimer=0;
  $('studio-tolerance').oninput=()=>{
    if(!ready)return;clearTimeout(toleranceTimer);
    toleranceTimer=setTimeout(()=>{snapshot();detect();repaint();},120);
  };
  $('studio-before').onclick=e=>{
    before=!before;e.currentTarget.setAttribute('aria-pressed',String(before));
    e.currentTarget.textContent=before?'Voir le résultat':'Voir l’original';repaint();
  };
  function point(e){
    const r=view.getBoundingClientRect(),{s,tx,ty}=layout;
    const vx=(e.clientX-r.left)*view.width/r.width,vy=(e.clientY-r.top)*view.height/r.height;
    const k=mask.width/source.width;
    return [(vx-tx)/s*k,(vy-ty)/s*k];
  }
  function snapshot(){
    history.push(brush.getImageData(0,0,mask.width,mask.height));
    if(history.length>12)history.shift();
    $('studio-undo').disabled=false;
  }
  function wand(pos){
    const x=Math.round(pos[0]),y=Math.round(pos[1]);
    if(x<0||y<0||x>=small.width||y>=small.height)return;
    const photo=small.getContext('2d',{willReadFrequently:true}).getImageData(0,0,small.width,small.height);
    const k=(y*small.width+x)*4,d=photo.data,color=[d[k],d[k+1],d[k+2]];
    const removed=floodRemove(photo,[color],Number($('studio-tolerance').value),[y*small.width+x]);
    const current=brush.getImageData(0,0,mask.width,mask.height);
    for(let i=0;i<removed.length;i++)if(removed[i])current.data[i*4+3]=0;
    brush.putImageData(current,0,0);layoutDirty=true;repaint();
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
    snapshot();
    if($('studio-brush').value==='wand'){wand(point(e));return;}
    view.setPointerCapture(e.pointerId);stroke={id:e.pointerId,pos:point(e)};paint(e);
  };
  view.onpointermove=paint;view.onlostpointercapture=()=>{stroke=null;repaint();};
  $('studio-undo').onclick=()=>{const last=history.pop();if(last)brush.putImageData(last,0,0);$('studio-undo').disabled=!history.length;layoutDirty=true;repaint();};
  // Photo finale plus légère : elle est enregistrée dans la fiche et synchronisée.
  function exportJpeg(maxSide,quality){
    before=false;draw();
    const k=Math.min(1,maxSide/Math.max(view.width,view.height));
    if(k===1)return view.toDataURL('image/jpeg',quality);
    const out=document.createElement('canvas');out.width=Math.round(view.width*k);out.height=Math.round(view.height*k);
    out.getContext('2d').drawImage(view,0,0,out.width,out.height);
    return out.toDataURL('image/jpeg',quality);
  }
  $('studio-download').onclick=()=>{
    if(!ready)return;
    const wasOriginal=before;
    const link=document.createElement('a');
    link.download='juga-annonce.jpg';
    link.href=exportJpeg(1600,.92);
    link.click();
    before=wasOriginal;draw();
  };
  $('studio-use').onclick=()=>{
    if(!ready)return;
    S.photos.push(exportJpeg(1000,.84));thumbs();dialog.close();toast('Photo ajoutée à la fiche');
  };
})();
