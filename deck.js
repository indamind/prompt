document.addEventListener('DOMContentLoaded',()=>{
 const root=document.querySelector('#catalog'),chips=root.querySelector('#chips'),count=root.querySelector('#count'),meter=root.querySelector('.meter'),views=root.querySelector('.library-views');
 const display=meter.lastElementChild;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let last='',revision=0;
 function half(glyph,bottom){
  const piece=document.createElement('i');
  piece.dataset.glyph=glyph;
  if(bottom)piece.className='lower';
  return piece;
 }
 function settle(cell,glyph){
  cell.replaceChildren(half(glyph,false),half(glyph,true));
 }
 async function roll(cell,from,to,delay,id){
  settle(cell,from);
  if(from===to)return;
  const digits=/^[0-9]$/;
  const steps=digits.test(to)&&digits.test(from)?Math.min(3,(Number(to)-Number(from)+10)%10):1;
  for(let n=1;n<=steps;n++){
   if(id!==revision)return;
   const next=n===steps?to:String((Number(from)+1)%10);
   const upper=half(from,false),lower=half(next,true);
   cell.replaceChildren(half(next,false),half(from,true),upper,lower);
   const wait=n===1?delay:0,ms=n===steps?84:52;
   const a=upper.animate([{transform:'rotateX(0deg)',filter:'brightness(1)'},{transform:'rotateX(-90deg)',filter:'brightness(.35)'}],{duration:ms,delay:wait,fill:'both',easing:'ease-in'});
   const b=lower.animate([{transform:'rotateX(90deg)',filter:'brightness(.5)'},{transform:'rotateX(0deg)',filter:'brightness(1)'}],{duration:ms,delay:wait+ms,fill:'both',easing:'ease-out'});
   await Promise.all([a.finished,b.finished]);
   from=next;
  }
  if(id===revision)settle(cell,to);
 }
 function flipTo(value){
  if(last===value)return;
  const id=++revision,prev=last||'0'.repeat(value.length);
  last=value;
  display.setAttribute('aria-label',value);
  const size=Math.max(prev.length,value.length);
  const jobs=Array.from(value.padStart(size), (glyph,i)=>{
   const cell=document.createElement('span');
   cell.className='flap-cell';
   cell.setAttribute('aria-hidden','true');
   return {cell,glyph,old:prev.padStart(size)[i]};
  });
  display.replaceChildren(...jobs.map(j=>j.cell));
  Promise.all(jobs.map(({cell,glyph,old},i)=>{
   if(reduce.matches||!cell.animate)return settle(cell,glyph);
   return roll(cell,old,glyph,(size-i-1)*65,id);
  })).then(()=>{if(id===revision)jobs.filter(j=>j.glyph===' ').forEach(j=>j.cell.remove())});
 }
 function update(){
 const view=views.querySelector('[aria-pressed=true]').dataset.view;
 meter.firstElementChild.textContent=view==='catalogue'?'Найдено':view==='stars'?'На полке':'Микстейпы';
 flipTo(view==='catalogue'?count.textContent:view==='stars'?root.querySelector('#stars-count').textContent:'♫');
 }
 const observer=new MutationObserver(update);
 for(const el of [views,count]) observer.observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed'],characterData:true});
 update();
 document.addEventListener('channelchange',()=>requestAnimationFrame(()=>{
 const shelf=root.querySelector('.shelf');
 if(!shelf.hidden && shelf.getBoundingClientRect().top<0) shelf.scrollIntoView({block:'start',behavior:'instant'});
 }));

});
