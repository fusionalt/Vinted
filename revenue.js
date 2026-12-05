const salesWindows={day:[1,24],week:[7,7],month:[30,30],year:[365,12]};
let salesWindow='week';
const salesDay=86400000;
function salesReport(items,windowName,end){
  const [days,count]=salesWindows[windowName],span=days*salesDay;
  const start=end-span,prior=start-span;
  const series=()=>Array.from({length:count},()=>({sales:0,profit:0,count:0,average:0}));
  const current=series(),previous=series();
  for(const item of items){
    if(item.statut!=='Vendu'||!item.vente||!Number.isFinite(item.vendu))continue;
    const time=new Date(item.vente).getTime();
    if(!Number.isFinite(time)||time<=prior||time>end)continue;
    const recent=time>start,bins=recent?current:previous;
    const i=Math.min(count-1,Math.max(0,Math.ceil((time-(recent?start:prior))/span*count)-1));
    bins[i].count++;bins[i].sales+=item.vendu;bins[i].profit+=item.vendu-cout(item);
  }
  function totals(bins){
    const t={sales:0,count:0,profit:0};for(const bin of bins){
      bin.average=bin.count?bin.sales/bin.count:0;
      t.sales+=bin.sales;t.profit+=bin.profit;t.count+=bin.count;
    }
    t.average=t.count?t.sales/t.count:null;return t;
  }
  return {current,previous,total:totals(current),priorTotal:totals(previous),start,end,span,count};
}
function sparkPath(values,w,h){
  const min=Math.min(...values),range=Math.max(...values)-min;
  const coords=values.map((v,i)=>[2+(w-4)*i/(values.length-1),range?h-3-(h-6)*(v-min)/range:h/2]);
  return coords.map(([x,y],i)=>{
    if(!i)return 'M'+x+' '+y;
    const [px,py]=coords[i-1],mid=(px+x)/2;
    return 'C'+mid+' '+py+' '+mid+' '+y+' '+x+' '+y;
  }).join(' ');
}
function renderInventoryBoard(items){
  const lanes=['En stock','En vente','Réservé','Vendu'];
  const columns=lanes.map(status=>{
    const group=items.filter(item=>item.statut===status);
    const column=document.createElement('section');
    const heading=document.createElement('h3');
    heading.textContent=status;
    const count=document.createElement('span');
    count.textContent=group.length;
    heading.append(count);
    column.append(heading);
    for(const item of group.slice(0,3)){
      const button=document.createElement('button');
      button.type='button';
      const name=document.createElement('strong');
      name.textContent=titre(item);
      const detail=document.createElement('small');
      detail.textContent=[item.marque,eur(status==='Vendu'?item.vendu:item.prix)].filter(Boolean).join(' · ');
      button.append(name,detail);
      button.onclick=()=>edit(item.id);
      column.append(button);
    }
    if(!group.length){
      const empty=document.createElement('small');
      empty.textContent='Aucun article';
      column.append(empty);
    }
    return column;
  });
  document.getElementById('board-lanes').replaceChildren(...columns);
}
function renderRevenue(items){
  renderInventoryBoard(items);
  const report=salesReport(items,salesWindow,Date.now());
  const fmt=(v,k)=>v==null?'—':k==='count'?String(v):eur(v);
  const dayFmt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short'});
  const hourFmt=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'});
  const label=t=>(salesWindow==='day'?hourFmt:dayFmt).format(t);
  const endLabel=(i,offset)=>label(report.start+report.span*(i+1)/report.count-offset);
  $('revenue-range').textContent=({day:'24 dernières heures',week:'7 derniers jours',month:'30 derniers jours',year:'365 derniers jours'})[salesWindow]+' · '+dayFmt.format(report.start)+' – '+dayFmt.format(report.end);
  $('revenue-value').textContent=eur(report.total.sales);
  const metrics=[['sales','Chiffre d’affaires'],['count','Articles vendus'],['profit','Bénéfice réalisé'],['average','Panier moyen']];
  $('period-metrics').innerHTML=metrics.map(([k,title])=>{
    const v=report.total[k],previous=report.priorTotal[k];
    const change=previous===null||previous===0||v===null?null:Math.round((v-previous)/Math.abs(previous)*100);
    const delta=change===null?'Sans référence':(change>0?'+':'')+change+' %';
    const values=report.current.filter(b=>k!=='average'||b.count>0).map(b=>b[k]);
    const spark=values.length>1?sparkPath(values,118,26):'';
    return `<article class="card period-card"><div class="tile-title"><h2>${title}</h2><small class="metric-delta" data-trend="${Math.sign(change||0)}" title="Période précédente : ${fmt(previous,k)}">${delta}</small></div><strong class="metric-value">${fmt(v,k)}</strong><svg viewBox="0 0 118 26" aria-hidden="true"><path d="${spark}"/></svg></article>`;
  }).join('');
  const box=$('revenue-chart'),old=chartSnapshot(box),compare=$('sales-compare').checked;
  const high=Math.max(1,...report.current.map(b=>b.sales),...(compare?report.previous.map(b=>b.sales):[]));
  const rough=high/3,power=10**Math.floor(Math.log10(rough)),step=[1,2,2.5,5,10].find(v=>v*power>=rough)*power;
  const left=24,right=475,base=149,top=16;
  const x=i=>left+i*(right-left)/(report.count-1),y=v=>base-(base-top)*v/(3*step);
  const line=(bins,previous)=>`<polyline points="${bins.map((b,i)=>x(i)+','+y(b.sales)).join(' ')}" stroke="${previous?'#ffdabd':'#fff'}" fill="none"/>`;
  const ticks=Array.from({length:4},(_,i)=>`<path class="rev-grid" d="M${left} ${y(i*step)}H${right}"/><text x="498" y="${y(i*step)+4}">${(i*step).toLocaleString('fr-FR',{notation:'compact'})} €</text>`).join('');
  const width=Math.min(32,(right-left)/report.count*.64);
  const bars=report.current.map((bin,i)=>{
    const height=base-y(bin.sales);
    return `<rect class="sales-column" x="${x(i)-width/2}" y="${base-height}" width="${width}" height="${height}" rx="${Math.min(5,width/2)}" fill="url(#sales-column-fill)"/>`;
  }).join('');
  box.innerHTML=`<svg viewBox="0 0 568 176" aria-label="Revenus en euros. Flèches gauche et droite pour explorer."><defs><linearGradient id="sales-column-fill" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#57f5ff"/><stop offset=".46" stop-color="#18baff"/><stop offset="1" stop-color="#475cff"/></linearGradient><linearGradient id="rev-fill" x2="0" y2="1"><stop stop-color="#fff5df" stop-opacity=".38"/><stop offset="1" stop-color="#fff5df" stop-opacity=".02"/></linearGradient></defs>${ticks}${bars}<path class="rev-fill" fill="url(#rev-fill)"/>${line(report.current,false)}${compare?line(report.previous,true):''}<text x="10" y="170">${endLabel(0,0)}</text><text x="489" y="170" text-anchor="end">${endLabel(report.count-1,0)}</text></svg>`;
  const svg=box.firstElementChild,lines=svg.querySelectorAll('polyline');
  chartProbe(box,lines[0],report.current.map((b,i)=>endLabel(i,0)),i=>eur(report.current[i].sales)+(compare?' · '+endLabel(i,report.span)+' : '+eur(report.previous[i].sales):''),top,base);
  const curve=lines[0].previousElementSibling,fill=svg.querySelector('.rev-fill');
  const paintFill=()=>fill.setAttribute('d',curve.getAttribute('d')+'L'+right+' '+base+'H'+left+'Z');
  paintFill();svg.addEventListener('chartframe',paintFill);
  if(compare)lines[1].previousElementSibling.setAttribute('stroke-dasharray','4 5');
  if(old.lines.length)morphChart(box,old);
  else if(document.documentElement.dataset.motion==='on')svg.animate?.([{opacity:.25},{opacity:1}],{duration:750});
}
document.addEventListener('DOMContentLoaded',()=>{
$('sales-period').onclick=e=>{
  const value=e.target.closest('button')?.dataset.window;if(!salesWindows[value])return;
  salesWindow=value;for(const b of $('sales-period').children)b.setAttribute('aria-pressed',String(b.dataset.window===value));
  renderRevenue(workspaceStock());
};
$('sales-compare').onchange=()=>renderRevenue(workspaceStock());

});

// The operational clock follows the team's Paris timezone across devices.
const deskTime=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'});
const deskDate=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Paris'});
function refreshDeskClock(){
  const now=new Date();
  for(const [id,value] of [['desk-clock',deskTime.format(now)],['desk-date',deskDate.format(now)]]){
    const node=document.getElementById(id);if(node.textContent!==value)node.textContent=value;
  }
}
refreshDeskClock();
setInterval(()=>{if(!document.hidden)refreshDeskClock();},15000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDeskClock();});
