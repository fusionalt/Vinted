function overview(articles) {
  renderRevenue(articles);
  const oldHour=chartSnapshot($('hour-chart')),oldVolume=chartSnapshot($('volume-chart'));
  const now = new Date();
  const days = Number($('volume-period').value);
  const dayAt = offset => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  const labels = Array.from({length:days}, (_,i) => dayAt(i-days+1));
  const daily = Array(days).fill(0);
  const byDay = new Map(labels.map((d,i) => [d.getTime(),i]));
  const today = Array(24).fill(0), yesterday = Array(24).fill(0);
  const statuses = ['En stock','En vente','Réservé','Vendu'];
  const counts = statuses.map(status => articles.filter(a => a.statut === status).length);
  for (const article of articles) {
    if (article.statut !== 'Vendu' || !article.vente || !Number.isFinite(article.vendu)) continue;
    const sale = new Date(article.vente);
    if (sale > now) continue;
    const hour = sale.getHours();
    const index = byDay.get(sale.setHours(0,0,0,0));
    if (index === undefined) continue;
    daily[index] += article.vendu;
    if (index === days-1) today[hour] += article.vendu;
    if (index === days-2) yesterday[hour] += article.vendu;
  }
  for (let i=1;i<24;i++) { today[i]+=today[i-1]; yesterday[i]+=yesterday[i-1]; }
  const maxHour = Math.max(1,...today,...yesterday);
  const hourlyPoints = values => values.map((v,i) => (3+i*714/23)+','+(100-v/maxHour*89)).join(' ');
  $('hour-chart').innerHTML = `<svg viewBox="0 0 720 116" role="img" aria-label="Ventes cumulées aujourd’hui et hier"><path d="M3 100H717" class="chart-grid"/><polyline points="${hourlyPoints(yesterday)}" class="chart-previous"/><polyline points="${hourlyPoints(today.slice(0,now.getHours()+1))}" class="chart-line"/><circle cx="${3+now.getHours()*714/23}" cy="${100-today[now.getHours()]/maxHour*89}" r="2" class="chart-point"/><text x="3" y="115">00:00</text><text x="717" y="115" text-anchor="end">23:00</text></svg>`;
  $('hour-total').textContent=eur(today[now.getHours()]);
  const width=600, left=8, right=520, top=18, bottom=177;
  const rawStep=Math.max(1,...daily)/4, magnitude=10**Math.floor(Math.log10(rawStep));
  const step=([1,2,2.5,5,10].find(n=>n*magnitude>=rawStep) || 10)*magnitude;
  const x=i=>left+i*(right-left)/(days-1), y=v=>bottom-v/(4*step)*(bottom-top);
  const grid=Array.from({length:5},(_,i)=>`<path class="chart-grid" d="M${left} ${y(i*step)}H${right}"/><text x="${right+9}" y="${y(i*step)+4}">${(i*step).toLocaleString('fr-FR',{notation:'compact'})} €</text>`).join('');
  const formatDate=d=>d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  $('volume-total').textContent=eur(daily.reduce((a,b)=>a+b,0));
  const box=$('volume-chart');
  box.innerHTML=`<svg viewBox="0 0 ${width} 201" tabindex="0" role="group" aria-label="Ventes par jour. Flèches gauche et droite pour consulter un montant."><defs><linearGradient id="sales-wash" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="var(--accent)" stop-opacity=".24"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".015"/></linearGradient></defs>${grid}<polygon fill="url(#sales-wash)" points="${left},${bottom} ${daily.map((v,i)=>x(i)+','+y(v)).join(' ')} ${right},${bottom}"/><polyline class="chart-line" points="${daily.map((v,i)=>x(i)+','+y(v)).join(' ')}"/><circle class="chart-point" r="4" visibility="hidden"/><text x="${left}" y="198">${formatDate(labels[0])}</text><text x="${right}" y="198" text-anchor="end">${formatDate(now)}</text></svg><output hidden></output>`;
  box.querySelector('circle').remove();
  box.querySelector('output').remove();
  chartProbe(box,box.querySelector('polyline'),labels.map(formatDate),i=>eur(daily[i]),top,bottom);
  const hourBox=$('hour-chart');
  const hours=Array.from({length:24},(_,i)=>String(i).padStart(2,'0')+' h');
  chartProbe(hourBox,hourBox.querySelector('.chart-previous'),hours,i=>
    (i<=now.getHours()?'Aujourd’hui '+eur(today[i])+' · ':'')+'Hier '+eur(yesterday[i]),8,100);
  morphChart(box,oldVolume);morphChart(hourBox,oldHour);
  $('volume-period').onchange=()=>{stopCounters();overview(workspaceStock());animateData('dash');};
  const colors=['var(--stock-idle)','var(--accent)','var(--reserve)','var(--ok)'];
  const total = counts.reduce((sum,n)=>sum+n,0);
  const share=total?Math.round(counts[3]/total*100):0;
  $('sold-share').textContent=share+' %';$('sales-ring').style.setProperty('--share',share+'%');
  const rings=counts.map((count,i)=>{
    const pct=total?100*count/total:0,r=54-i*7;
    return `<circle cx="60" cy="60" r="${r}" stroke="var(--l)"/><circle cx="60" cy="60" r="${r}" stroke="${colors[i]}" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 60 60)"/>`;
  }).join('');
  const wheel = document.createElement('div');
  wheel.className='stock-wheel stock-orbits';
  wheel.innerHTML='<svg viewBox="0 0 120 120" aria-hidden="true" fill="none" stroke-width="4">'+rings+'</svg><div><strong>'+total+'</strong><span>articles</span></div>';
  const legend = document.createElement('div');
  legend.innerHTML = statuses.map((s,i)=>`<p><i style="background:${colors[i]}"></i>${s}<b>${counts[i]}</b></p>`).join('');
  $('overview-stock').replaceChildren(wheel,legend);
}
/* Capture the current geometry, including an interrupted transition. */
function chartSnapshot(box) {
  const lines = [...box.querySelectorAll('polyline')].map(line =>
    Array.from(line.points, p => [p.x,p.y]));
  const bars = [...box.querySelectorAll('rect')].map(bar =>
    ['x','y','width','height'].map(name=>Number(bar.getAttribute(name))));
  return {lines,bars};
}
function sampleSeries(values,t) {
  const index=Math.max(0,Math.min(1,t))*(values.length-1);
  const a=values[Math.floor(index)], b=values[Math.ceil(index)], f=index%1;
  return a.map((v,k)=>v+(b[k]-v)*f);
}
function morphChart(box,previous) {
  const target=chartSnapshot(box), svg=box.querySelector('svg');
  if(!svg || !box.clientWidth || document.hidden || document.documentElement.dataset.motion!=='on')return;
  const lines=[...svg.querySelectorAll('polyline')], bars=[...svg.querySelectorAll('rect')];
  const area=svg.querySelector('polygon'), dots=[...svg.querySelectorAll('circle:not(.probe-dot)')];
  const mix=(a,b,t)=>a+(b-a)*t;
  function paint(t) {
    target.lines.forEach((points,i)=>{
      const old=previous.lines[i];
      if(!old?.length || !points.length)return;
      const frame=points.map((p,j)=>{
        const start=sampleSeries(old,j/Math.max(1,points.length-1));
        return p.map((v,k)=>mix(start[k],v,t));
      });
      const coords=frame.map(p=>p.join(',')).join(' ');
      lines[i].setAttribute('points',coords);
      if(area)area.setAttribute('points',frame[0][0]+',177 '+coords+' '+frame.at(-1)[0]+',177');
      if(box.id==='hour-chart' && i===1 && dots[0]){
        dots[0].setAttribute('cx',frame.at(-1)[0]);dots[0].setAttribute('cy',frame.at(-1)[1]);
      }
      if(box.id==='c-mois')frame.forEach(([x,y],j)=>{
        const point=dots[i*points.length+j];
        if(point){point.setAttribute('cx',x);point.setAttribute('cy',y);}
      });
    });
    bars.forEach((node,i)=>{
      const end=target.bars[i], prior=previous.bars.at(i-target.bars.length);
      const start=prior || [end[0],end[1]+end[3],end[2],0];
      ['x','y','width','height'].forEach((key,k)=>node.setAttribute(key,mix(start[k],end[k],t)));
    });
    svg.dispatchEvent(new Event('chartframe'));
  }
  if(JSON.stringify(previous)===JSON.stringify(target))return;
  const start=performance.now();paint(0);
  function step(now){
    if(!svg.isConnected)return;
    const t=document.hidden || !box.clientWidth || document.documentElement.dataset.motion!=='on'?1:Math.min(1,(now-start)/820);
    paint(t*t*(3-2*t));if(t<1)requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* Follow the visible segment. Report the nearest measured sample in the tip. */
function chartProbe(box,line,labels,describe,top,bottom) {
  const svg=box.querySelector('svg'),ns='http://www.w3.org/2000/svg';
  // Keep the measured vertices for navigation. Draw monotone cubic segments
  // with horizontal tangents at each sample so extrema never overshoot.
  const sources=box.id==='hour-chart'?[]:[...svg.querySelectorAll('polyline')];
  const curves=sources.map(series=>{
    const path=document.createElementNS(ns,'path');path.setAttribute('fill','none');
    path.setAttribute('stroke',series.getAttribute('stroke')||'var(--brand)');
    path.setAttribute('stroke-width','2.3');path.setAttribute('vector-effect','non-scaling-stroke');
    series.before(path);series.style.opacity='0';return path;
  });
  function updateCurves(){
    sources.forEach((series,j)=>{
      const points=Array.from(series.points);
      const path=points.map((p,i)=>{
        if(!i)return 'M'+p.x+' '+p.y;
        const prev=points[i-1],dx=(p.x-prev.x)/3;
        return 'C'+(prev.x+dx)+' '+prev.y+' '+(p.x-dx)+' '+p.y+' '+p.x+' '+p.y;
      }).join(' ');
      curves[j].setAttribute('d',path);
      if(box.id==='volume-chart'){
        const polygon=svg.querySelector('polygon');
        if(polygon){
          let wash=svg.querySelector('.curve-wash');
          if(!wash){wash=document.createElementNS(ns,'path');wash.setAttribute('class','curve-wash');wash.setAttribute('fill','url(#sales-wash)');polygon.before(wash);polygon.style.opacity='0';}
          wash.setAttribute('d',path+'L'+points.at(-1).x+' 177H'+points[0].x+'Z');
        }
      }
    });
  }
  updateCurves();svg.addEventListener('chartframe',updateCurves);
  const marker=document.createElementNS(ns,'g'),guide=document.createElementNS(ns,'line'),dot=document.createElementNS(ns,'circle');
  marker.setAttribute('visibility','hidden');marker.style.pointerEvents='none';
  guide.setAttribute('class','probe-line');guide.setAttribute('y1',top);guide.setAttribute('y2',bottom);
  dot.setAttribute('class','probe-dot');dot.setAttribute('r',4);
  marker.append(guide,dot);svg.append(marker);
  const tip=document.createElement('output');tip.className='probe-tip';tip.hidden=true;box.append(tip);
  svg.setAttribute('tabindex','0');svg.setAttribute('role','group');
  let position=null;
  function show(f){
    position=Math.max(0,Math.min(1,f));
    const points=line.points;
    const n=position*(points.length-1),a=points[Math.floor(n)],b=points[Math.ceil(n)];
    const x=a.x+(b.x-a.x)*(n%1);
    const u=n%1;
    let y=a.y+(b.y-a.y)*(sources.length?u*u*(3-2*u):u);
    if(box.id==='hour-chart'){
      const current=svg.querySelector('.chart-line').points;
      if(n<=current.length-1){
        const left=current[Math.floor(n)],right=current[Math.ceil(n)];
        y=left.y+(right.y-left.y)*(n%1);
      }
    }
    guide.setAttribute('x1',x);guide.setAttribute('x2',x);
    dot.setAttribute('cx',x);dot.setAttribute('cy',y);marker.setAttribute('visibility','visible');
    const i=Math.round(position*(labels.length-1));
    tip.textContent=labels[i]+' · '+describe(i);tip.hidden=false;
    const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM()),r=box.getBoundingClientRect();
    const half=tip.offsetWidth/2;
    tip.style.left=Math.max(half,Math.min(r.width-half,p.x-r.left))+'px';
    tip.style.top=Math.max(tip.offsetHeight+6,p.y-r.top-6)+'px';
  }
  function hide(){position=null;tip.hidden=true;marker.setAttribute('visibility','hidden');}
  function track(e){
    const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()).x;
    const points=line.points,first=points[0].x,last=points[points.length-1].x;
    show((x-first)/(last-first||1));
  }
  svg.onpointermove=svg.onpointerdown=track;svg.onpointerleave=hide;
  svg.onfocus=()=>show(1);svg.onblur=hide;
  svg.onkeydown=e=>{
    if(e.key==='Escape'){hide();return;}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    show(e.key==='Home'?0:e.key==='End'?1:(Math.round((position??1)*(labels.length-1))+(e.key==='ArrowLeft'?-1:1))/Math.max(1,labels.length-1));
  };
  svg.addEventListener('chartframe',()=>{if(position!==null)show(position);});
}
