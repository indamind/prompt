(()=>{
const lower=document.querySelector('.dial.small'),upper=document.querySelector('#tuning');
let angle=22;
upper.style.rotate='22deg';
upper.addEventListener('click',()=>upper.style.rotate=(angle+=75)+'deg');
function sync(){lower.style.rotate=(22+Object.keys(channels).indexOf(selected)*80)+'deg'}
sync();
new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
function step(n){
 if(moving)return;
 const keys=Object.keys(channels).filter(k=>k!=='lost'||unlocked);
 const k=keys[(keys.indexOf(selected)+n+keys.length)%keys.length];
 document.querySelector('[data-tape="'+k+'"]').click();
}
lower.onclick=()=>step(1);
for(const knob of [lower,upper]){
 knob.onkeydown=e=>{if(['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();let n=['ArrowRight','ArrowUp'].includes(e.key)?1:-1;if(knob===lower)step(n);else{angle+=75*(n-1);upper.click()}}};
}
const canvas=document.querySelector('.rain'),ctx=canvas.getContext('2d');
const drops=Array.from({length:82},(_,i)=>{
 const near=i%4===0;
 return {x:Math.random()*176,y:Math.random()*580,v:(near?.38:.22)+Math.random()*.17,
 length:(near?15:7)+Math.random()*7,opacity:(near?.48:.27)*(.5+Math.random()*.5),width:near?1.25:.8};
});
let last=0;
function rain(now){
 if(!document.hidden&&!reduced.matches&&now-last>24){
 const dt=Math.min(48,now-last);last=now;
 ctx.clearRect(0,0,176,580);
 ctx.save();
 ctx.beginPath();
 ctx.moveTo(2,62);ctx.lineTo(148,0);ctx.lineTo(171,0);ctx.lineTo(171,569);ctx.lineTo(2,549);ctx.closePath();
 ctx.rect(56,27,84,268);ctx.clip('evenodd');
 for(const d of drops){
 d.y+=d.v*dt;d.x-=d.v*dt*.073;
 if(d.y>603||d.x<0){d.y=-4;d.x=Math.random()*212}
 ctx.strokeStyle='rgba(179,197,233,'+d.opacity+')';ctx.lineWidth=d.width;
 ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x+d.length*.073,d.y-d.length);ctx.stroke()
 }
 ctx.restore();
 }
 requestAnimationFrame(rain)
}
requestAnimationFrame(rain)
})();
