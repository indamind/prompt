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
  const start = source.getBoundingClientRect();
  const width = end.width * .91, height = width * 284 / 550;
  const cassette = document.getElementById('moving-tape').cloneNode(true);
  cassette.removeAttribute('id');
  cassette.className = 'flying-tape ' + theme;
  const text = cassette.querySelector('b');
  text.removeAttribute('id');
  text.textContent = label;
  cassette.setAttribute('aria-hidden','true');
  Object.assign(cassette.style,{left:(end.left+(end.width-width)/2)+'px',top:(end.top+(end.height-height)/2)+'px',width:width+'px',height:height+'px'});
  document.body.append(cassette);
  moving = cassette;
  const dx = start.left + start.width/2 - end.left - end.width/2;
  const dy = start.top + start.height/2 - end.top - end.height/2;
  readout.textContent = 'LOAD · ' + channels[theme].number;
  cassette.animate([
    {transform:'translate('+dx+'px,'+dy+'px) rotate(-5deg) scale(.66)',opacity:.15},
    {offset:.22,transform:'translate('+dx*.75+'px,'+(dy*.72-12)+'px) rotate(-3deg) scale(.94)',opacity:1},
    {offset:.68,transform:'translate(0,0) scale(1,.73)',opacity:1},
    {transform:'translate(0,-2px) scale(.94,.06)',opacity:.1}
  ],{duration:680,easing:'cubic-bezier(.27,.65,.25,1)',fill:'forwards'});
  pauseTimer = setTimeout(() => { deck.classList.add('loading'); pauseTimer = setTimeout(finish,260); },420);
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
  if(moving || deck.classList.contains('rewinding')) return;
  clearTimeout(sceneTimer); deck.classList.remove('haunted');
  const takes=[['horn','Поправляет рожок'],['wipe','Протирает стекло'],['dog','Чибончик в кадре']];
  const take=takes[takeIndex++%takes.length]; scene(take[0]);
  osd.textContent='Дубль '+String((takeIndex-1)%3+1).padStart(2,'0');
  document.getElementById('announce').textContent=take[1];
  sceneTimer=setTimeout(()=>{scene('');osd.textContent=!ejected.hidden?'EJECT ▴':tuning.classList.contains('signal')?'TRACKING ↻':'▶ PLAY';},2050);
});

