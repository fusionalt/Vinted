function overview(articles) {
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
  const svg=box.firstElementChild, tip=box.lastElementChild, point=svg.querySelector('circle');
  let selected=days-1;
  function select(i) {
    selected=Math.max(0,Math.min(days-1,i));
    point.setAttribute('cx',x(selected)); point.setAttribute('cy',y(daily[selected]));
    point.setAttribute('visibility','visible');
    tip.hidden=false; tip.textContent=formatDate(labels[selected])+' · '+eur(daily[selected]);
    tip.style.left='clamp(70px,'+(x(selected)/width*100)+'%,calc(100% - 70px))'; tip.style.top=(y(daily[selected])/201*100)+'%';
  }
  function hide(){ tip.hidden=true; point.setAttribute('visibility','hidden'); }
  function track(event){ const rect=svg.getBoundingClientRect(); select(Math.round((((event.clientX-rect.left)/rect.width)*width-left)/(right-left)*(days-1))); }
  svg.onpointermove=track; svg.onpointerdown=track; svg.onpointerleave=hide;
  svg.onfocus=()=>select(selected); svg.onblur=hide;
  svg.onkeydown=e=>{ if (['ArrowLeft','ArrowRight'].includes(e.key)) { e.preventDefault(); select(selected+(e.key==='ArrowRight'?1:-1)); } };
  $('volume-period').onchange=()=>{stopCounters();overview(workspaceStock());animateData('dash');};
  const colors=['var(--stock-idle)','var(--accent)','var(--reserve)','var(--ok)'];
  const total = counts.reduce((sum,n)=>sum+n,0);
  let start = 0;
  const slices = counts.map((count,i) => {
    const from = start;
    start += total ? count / total * 100 : 0;
    return colors[i]+' '+from+'% '+start+'%';
  });
  const wheel = document.createElement('div');
  wheel.className = 'stock-wheel';
  wheel.style.background = total ? 'conic-gradient('+slices.join(',')+')' : 'var(--l)';
  wheel.innerHTML = '<div><strong>'+total+'</strong><span>articles</span></div>';
  const legend = document.createElement('div');
  legend.innerHTML = statuses.map((s,i)=>`<p><i style="background:${colors[i]}"></i>${s}<b>${counts[i]}</b></p>`).join('');
  $('overview-stock').replaceChildren(wheel,legend);
}
