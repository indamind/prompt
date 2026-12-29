'use strict';

const channels = {
  rouge: {name:'Малиновый эфир',number:'01'},
  lune: {name:'Лунная запись',number:'02'},
  ghost: {name:'Мёртвый канал',number:'03'},
  lost: {name:'Чужая запись',number:'04'}
};
const deck = document.getElementById('set');
const glass = deck.querySelector('.glass');
const readout = document.getElementById('readout');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let selected = 'rouge';
let serial = 0;
let moving = null;
let pauseTimer;
let ghostTimer;
let sceneTimer, trackingTimer, rewindTimer, takeIndex=0, randomHistory=[];
let unlocked=false;
try { unlocked=localStorage.getItem('indamind-vhs-lost')==='1'; } catch {}
const lostTape=document.querySelector('[data-tape="lost"]');
lostTape.hidden=!unlocked;
const osd=glass.querySelector('.osd span');
const tuning=document.getElementById('tuning');
const ejected=document.getElementById('ejected');
const ticker=document.getElementById('tv-ticker');
function scene(name) {
  if(name) glass.dataset.scene=name; else delete glass.dataset.scene;
}
function stopRewind() {
  clearTimeout(rewindTimer);
  deck.classList.remove('rewinding');
  document.body.classList.remove('rewinding');
  ticker.hidden=true;
}
function resetPlayback(){
  clearTimeout(sceneTimer); clearTimeout(trackingTimer); stopRewind();
  scene(''); osd.textContent='▶ PLAY'; tuning.classList.remove('signal'); ejected.hidden=true;
}
function channelScene(theme) {
  if(theme==='lost' && !reduced.matches){
    scene('chair'); sceneTimer=setTimeout(()=>{scene('peek'); sceneTimer=setTimeout(()=>scene(''),1000);},1200);
  }
  if(theme==='ghost' && !unlocked){
    trackingTimer=setTimeout(()=>{ tuning.classList.add('signal'); osd.textContent='TRACKING ↻'; tuning.title='Повернуть ручку трекинга'; },2700);
  }
}
function randomPlay() {
  if(deck.classList.contains('rewinding')) return;
  const list=visible().filter(accessible);
  if(!list.length) return;
  const candidates=list.filter(p=>!randomHistory.includes(p));
  const pool=candidates.length?candidates:[list.slice().sort((a,b)=>randomHistory.indexOf(a)-randomHistory.indexOf(b))[0]];
  const pick=pool[Math.floor(Math.random()*pool.length)];
  const finish=()=>{
    stopRewind();
    if(!visible().includes(pick)||!accessible(pick)) return;
    randomHistory=randomHistory.filter(p=>p!==pick).concat(pick).slice(-5);
    openModal(DATA.indexOf(pick));
  };
  if(reduced.matches) { finish(); return; }
  deck.classList.add('rewinding'); document.body.classList.add('rewinding');
  const previews=list.filter(p=>p!==pick);
  const frames=[];
  while(frames.length<3 && previews.length) frames.push(previews.splice(Math.floor(Math.random()*previews.length),1)[0]);
  frames.push(pick); let i=0;
  function show() {
    ticker.hidden=false; ticker.textContent='◀◀  '+frames[i].title;
    rewindTimer=setTimeout(++i<frames.length?show:finish,i===frames.length?300:135);
  }
  show();
}

function tune(theme) {
  const ch = channels[theme];
  resetPlayback();
  selected = theme;
  takeIndex = 0;
  document.getElementById('screen-hit').hidden = !(theme==='lost' && unlocked);
  document.documentElement.dataset.theme = theme;
  document.getElementById('tv-number').textContent = 'CH ' + ch.number;
  readout.textContent = 'PLAY · ' + ch.number;
  channelScene(theme);
  document.querySelectorAll('[data-tape]').forEach(button => button.setAttribute('aria-pressed', button.dataset.tape === theme));
  try { localStorage.setItem('indamind-vhs-theme',theme); } catch {}
}

function loadTape(theme, source, label) {
  if(theme==="lost" && !unlocked) return;
  resetPlayback();
  const turn = ++serial;
  clearTimeout(pauseTimer);
  if (moving) { moving.remove(); moving = null; }
  document.querySelectorAll('.in-deck,.engaged').forEach(el=>el.classList.remove('in-deck','engaged'));
  deck.classList.remove('loading','haunted');
  const finish = () => {
    if (serial !== turn) return;
    if (moving) { moving.remove(); moving = null; }
    tune(theme);
    document.getElementById('announce').textContent = 'Загружена кассета «' + label + '»';
    pauseTimer = setTimeout(() => deck.classList.remove('loading'), 180);
  };
  if (reduced.matches || !Element.prototype.animate) { finish(); return; }
  const end = deck.querySelector('.slot').getBoundingClientRect();
  if (end.bottom < 0 || end.top > innerHeight) { finish(); return; }
  const station=deck.closest('.station'),slot=deck.querySelector('.slot');
  if(moving===null) station.querySelectorAll('.in-deck').forEach(el=>el.classList.remove('in-deck'));
  const box=station.getBoundingClientRect();
  const original=document.querySelector('[data-tape="'+theme+'"]');
  const start=original.getBoundingClientRect();
  const flight=document.createElement('div'),caseEl=document.createElement('div');
  flight.className='flight';
  flight.setAttribute('aria-hidden','true');
  caseEl.className='reel-case';
  const face=document.createElement('div');
  face.className='reel-face';
  const edge=document.createElement('div');
  edge.className='tape '+theme;
  edge.innerHTML=original.innerHTML;
  caseEl.append(face,edge);flight.append(caseEl);
  const x=start.left+start.width/2-end.left-end.width/2;
  const y=start.top-end.top;
  const w=end.width*.96;
  Object.assign(flight.style,{width:w+'px',height:start.height+'px',left:end.left-box.left+end.width*.02+'px',top:end.top-box.top+'px'});
  station.append(flight);
  original.classList.add('in-deck');
  moving=flight;
  readout.textContent='LOAD · '+channels[theme].number;
  const timing={duration:1390,fill:'both'};
  const frame=(offset,dx,dy,scale,tilt,shade=1)=>({offset,transform:'translate('+dx+'px,'+dy+'px) rotate('+tilt+'deg) scale('+scale+')',filter:'brightness('+shade+')',easing:'cubic-bezier(.3,.04,.24,1)'});
  const height=end.height/start.height;
  caseEl.style.transformOrigin='center top';
  const travel=caseEl.animate([
    frame(0,x,y,start.width/w,0),
    frame(.26,x*.82,y*.62,start.width/w*1.1,x>0?4:-4,1.2),
    frame(.57,0,end.height*1.44,1,0),
    frame(.69,0,end.height*.95,.99,0),
    frame(.89,0,-start.height*.12,.97,0,.78),
    frame(1,0,-start.height*1.02,.96,0,.32)
  ],timing);
  face.animate([{transform:'rotateX(90deg)'},{offset:.29,transform:'rotateX(66deg)'},{offset:.57,transform:'rotateX(73deg)'},{offset:.72,transform:'rotateX(79deg)'},{transform:'rotateX(85deg)'}],timing);
  edge.style.transformOrigin='center top';
  edge.animate([{transform:'scaleY(1)'},{offset:.28,transform:'scaleY(.9)'},{offset:.57,transform:'scaleY('+height+')'},{transform:'scaleY('+height+')'}],timing);
  flight.animate([{clipPath:'inset(-200% -500% -500%)'},{offset:.46,clipPath:'inset(-200% -500% -500%)'},{offset:.56,clipPath:'inset(0 -500% -500%)'},{clipPath:'inset(0 -500% -500%)'}],timing);
  slot.classList.add('engaged');
  pauseTimer=setTimeout(()=>deck.classList.add('loading'),1160);
  travel.onfinish=()=>{
    if(serial!==turn)return;
    original.classList.remove('in-deck');
    slot.classList.remove('engaged');
    finish();
    if(original.animate)original.animate([{opacity:0},{opacity:1}],{duration:380});
  };

}

for (const theme of Object.keys(channels)) {
  const img = new Image(); img.src = 'assets/'+theme+'.webp';
}
try { const stored=localStorage.getItem('indamind-vhs-theme');if ((stored!=="lost" || unlocked) && Object.hasOwnProperty.call(channels, stored)) selected=stored; } catch {}
tune(selected);
document.querySelectorAll('[data-tape]').forEach(button => button.addEventListener('click', () => loadTape(button.dataset.tape,button,channels[button.dataset.tape].name)));
function labelCategory(name){
  document.querySelector('#filter-toggle span').textContent = name;
  document.getElementById('section-label').textContent = name === 'Все' ? 'Все записи' : name;
}
document.addEventListener('channelchange',event=>{
  labelCategory(event.detail);
  const filters = document.querySelector('.filters');
  filters.classList.remove('expanded');
  document.getElementById('filter-toggle').setAttribute('aria-expanded','false');
});
for (const id of ['clear','nsfwno']) document.getElementById(id).addEventListener('click',()=>labelCategory('Все'));
document.getElementById('filter-toggle').addEventListener('click',event=>{
  const open=document.querySelector('.filters').classList.toggle('expanded');
  event.currentTarget.setAttribute('aria-expanded',open);
});
function scheduleGhost(){
  clearTimeout(ghostTimer);
  deck.classList.remove('haunted');
  if (document.hidden || reduced.matches) return;
  ghostTimer=setTimeout(()=>{
    if ((selected==='rouge'||selected==='lune') && !glass.dataset.scene && !deck.classList.contains('rewinding') && !deck.classList.contains('loading')) deck.classList.add('haunted');
    ghostTimer=setTimeout(scheduleGhost,400);
  },30000+Math.random()*18000);
}
document.addEventListener('visibilitychange',scheduleGhost);
if(reduced.addEventListener) reduced.addEventListener('change',scheduleGhost);
scheduleGhost();

tuning.addEventListener('click',()=>{
  if(moving) return;
  if(selected==='ghost' && !unlocked && tuning.classList.contains('signal')){
    tuning.classList.remove('signal'); ejected.hidden=false; osd.textContent='EJECT ▴'; readout.textContent='EJECT'; ejected.focus({preventScroll:true}); return;
  }
  if(selected==='ghost' && !unlocked) { feedback('Подожди сигнала TRACKING на экране'); return; }
  deck.classList.add('adjusting'); setTimeout(()=>deck.classList.remove('adjusting'),450);
  feedback('Трекинг настроен');
});
ejected.addEventListener('click',()=>{
  unlocked=true; lostTape.hidden=false;
  try { localStorage.setItem('indamind-vhs-lost','1'); } catch {}
  loadTape('lost',tuning,channels.lost.name); lostTape.focus({preventScroll:true});
  feedback('Найдена четвёртая кассета · Чужая запись');
});
document.getElementById('screen-hit').addEventListener('click',()=>{
  if(selected!=='lost' || !unlocked || moving || deck.classList.contains('rewinding')) return;
  clearTimeout(sceneTimer); deck.classList.remove('haunted');
  const takes=[['horn','Поправляет рожок'],['wipe','Протирает стекло'],['dog','Чибончик в кадре']];
  const take=takes[takeIndex++%takes.length]; scene(take[0]);
  osd.textContent='Дубль '+String((takeIndex-1)%3+1).padStart(2,'0');
  document.getElementById('announce').textContent=take[1];
  sceneTimer=setTimeout(()=>{scene('');osd.textContent=!ejected.hidden?'EJECT ▴':tuning.classList.contains('signal')?'TRACKING ↻':'▶ PLAY';},2050);
});


