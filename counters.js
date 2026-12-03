/* Only visible readouts are animated. Application writes replace the text
   node; animation frames update its data without touching the model. */
(()=>{
  const metrics='#period-metrics .metric-value,#revenue-value,#goal-percent,#volume-total,#hour-total,#watch-balance,#kpis b,.stock-wheel strong,#overview-stock b,.hb>b,.big,#team-total,.preview-metric b,#preview-price,.sum b,.pc>b,.t2 td.r,#b-out .pr>b,#watch-list td:nth-child(n+2):nth-child(-n+5)>span';
  const main=document.querySelector('main');
  const pending=new Map(),running=new Map(),known=new WeakMap();
  let tick=0,scanQueued=false;
  const enabled=()=>document.documentElement.dataset.motion==='on'&&!document.hidden;
  function paint(now){
    tick=0;
    for(const [node,item] of running){
      if(!node.isConnected || node.firstChild!==item.text){running.delete(node);continue;}
      const t=enabled()?Math.min(1,(now-item.start)/1100):1;
      const eased=t*t*(3-2*t);
      item.text.data=t===1?item.label:item.label.replace(/[+-]?\d+(?:,\d+)?/g,token=>{
        const precision=token.split(',')[1]?.length||0;
        const value=(Number(token.replace(',','.'))*eased).toFixed(precision).replace('.',',');
        return token.startsWith('+')?'+'+value:value;
      });
      if(t===1){running.delete(node);if(node.closest('#p-dash') && enabled())playCounterTone();}
    }
    if(running.size)tick=requestAnimationFrame(paint);
  }
  if(!('IntersectionObserver' in window))return;
  const visibility=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const node=entry.target,item=pending.get(node);
      if(!item||!entry.isIntersecting)continue;
      visibility.unobserve(node);pending.delete(node);
      if(!enabled()||node.firstChild!==item.text)continue;
      item.start=performance.now();running.set(node,item);
    }
    if(running.size&&!tick)tick=requestAnimationFrame(paint);
  });
  function reset(){
    visibility.disconnect();pending.clear();
    for(const [node,item] of running)if(node.firstChild===item.text)item.text.data=item.label;
    running.clear();cancelAnimationFrame(tick);tick=0;
  }
  function scan(){
    scanQueued=false;
    for(const node of pending.keys())if(!node.isConnected||!node.closest('.pg.on')){
      pending.delete(node);visibility.unobserve(node);
    }
    if(!enabled()||document.querySelector('#juga-intro[open],#auth:not(.off)'))return;
    for(const node of main.querySelectorAll('.pg.on :is('+metrics+')')){
      const text=node.firstChild;
      if(!text||text.nodeType!==3||node.childNodes.length!==1||known.get(node)===text)continue;
      known.set(node,text);
      const label=text.data;
      if(!/^[+-]?\d+(?:,\d+)?(?:\s*(?:€|%|j)|\s*\/\s*\d+)?$/.test(label)||!/[1-9]/.test(label))continue;
      pending.set(node,{text,label});visibility.observe(node);
    }
  }
  function schedule(){if(!scanQueued){scanQueued=true;queueMicrotask(scan);}}
  const changes=new MutationObserver(records=>{
    if(records.some(r=>r.type==='attributes'||r.addedNodes.length && !r.target.closest?.('svg,.probe-tip')))schedule();
  });
  changes.observe(main,{subtree:true,childList:true});
  for(const panel of main.querySelectorAll('.pg'))changes.observe(panel,{attributes:true,attributeFilter:['class'],subtree:false,childList:true});
  const auth=document.getElementById('auth');if(auth)changes.observe(auth,{attributes:true,attributeFilter:['class']});
  new MutationObserver(()=>{if(!enabled())reset();else schedule();}).observe(document.documentElement,{attributes:true,attributeFilter:['data-motion']});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)reset();else schedule();});
  document.getElementById('juga-intro').addEventListener('close',schedule);
  schedule();
})();
