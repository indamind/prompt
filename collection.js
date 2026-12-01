'use strict';

const collectionKey = 'indamind.video.collection.v1';
let collection = readCollection();
let currentView = 'catalogue';
let activeMix = collection.mixes[0]?.id;
let feedbackTimer;
const byId = id => document.getElementById(id);
const accessible = p => Boolean(p && (p.category !== 'NSFW 21+' || state.nsfwOk));
const recordKey = p => JSON.stringify([p.category,p.title]);

function readCollection() {
  let obj;
  try { obj=JSON.parse(localStorage.getItem(collectionKey)); } catch {}
  const strings = items => Array.isArray(items) ? [...new Set(items.filter(k=>typeof k==='string'))] : [];
  return {
    stars:strings(obj?.stars),
    mixes:Array.isArray(obj?.mixes) ? obj.mixes.filter(m=>m && typeof m.id==='string' && typeof m.name==='string').map(m=>({id:m.id,name:m.name,items:strings(m.items)})) : []
  };
}
function saveCollection() {
  try { localStorage.setItem(collectionKey,JSON.stringify(collection)); }
  catch { feedback('Браузер разрешает сохранить подборку только до закрытия страницы.'); }
  byId('stars-count').textContent=collection.stars.length;
}
function makeMix(name) {
  const mix={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),name:name.trim().slice(0,64),items:[]};
  collection.mixes.push(mix);
  activeMix=mix.id;
  return mix;
}
function feedback(message) {
  const box=byId('feedback');
  box.textContent=message; box.hidden=false;
  clearTimeout(feedbackTimer); feedbackTimer=setTimeout(()=>box.hidden=true,2300);
}
function paintStar(btn,idx,compact) {
  const on=collection.stars.includes(recordKey(DATA[idx]));
  const label=on?'Убрать из моих кассет':'В мои кассеты';
  btn.textContent=compact?(on?'★':'☆'):(on?'★ На моей полке':'☆ На мою полку');
  btn.title=label; btn.setAttribute('aria-label',label); btn.setAttribute('aria-pressed',String(on));
}
function flipStar(idx) {
  if (!accessible(DATA[idx])) return;
  const key=recordKey(DATA[idx]);
  const on=collection.stars.includes(key);
  collection.stars=on?collection.stars.filter(k=>k!==key):[...collection.stars,key];
  const btn=byId('p-'+idx)?.querySelector('.card-star');
  if (btn) paintStar(btn,idx,true);
  paintStar(byId('m-star'),idx,false);
  feedback(on?'Кассета снята с полки':'Кассета на твоей полке');
  saveCollection(); renderPersonal();
}
function changeView(view) {
  stopRewind();
  currentView=view;
  document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
  document.querySelector('.shelf').hidden=view!=='catalogue';
  document.querySelector('.searchbar').hidden=view!=='catalogue';
  byId('personal').hidden=view==='catalogue';
  renderPersonal();
}
function getMix() {
  return collection.mixes.find(m=>m.id===activeMix) || collection.mixes[0];
}
function mixOptions(selected) {
  return collection.mixes.map(m=>'<option value="'+esc(m.id)+'" '+(m.id===selected?'selected':'')+'>'+esc(m.name)+'</option>').join('');
}
function setupRecord(idx) {
  paintStar(byId('m-star'),idx,false);
  byId('mix-picker').hidden=true;
  byId('m-mix').setAttribute('aria-expanded','false');
  byId('picker-result').textContent='';
  byId('modal').querySelector('.record-label').classList.remove('stamped');
}
function populatePicker() {
  const dest=byId('mix-destination');
  dest.innerHTML=mixOptions(getMix()?.id)+'<option value="">＋ Новый микстейп</option>';
  byId('new-mix-name').value='';
  updatePicker();
}
function updatePicker() {
  const create=!byId('mix-destination').value;
  byId('new-mix-label').hidden=!create;
  byId('new-mix-name').required=create;
}
function renderPersonal() {
  if(currentView==='catalogue') return;
  const pane=byId('personal');
  const indices=new Map(DATA.map((p,i)=>[recordKey(p),i]));
  function spines(keys,mix) {
    return keys.map((key,pos)=>{
      const idx=indices.get(key),p=DATA[idx],ok=accessible(p);
      const title=ok?p.title:(p?'Закрытая кассета · 21+':'Запись недоступна');
      return '<li class="spine"><button class="spine-open" data-open="'+(ok?idx:'')+'" '+(ok?'':'disabled')+'><span class="spine-code">'+(mix?String(pos+1).padStart(2,'0'):'VHS')+'</span><span>'+esc(title)+'</span></button><div class="spine-tools">'+(mix?'<button data-op="up" data-pos="'+pos+'" aria-label="Передвинуть выше" '+(pos===0?'disabled':'')+'>↑</button><button data-op="down" data-pos="'+pos+'" aria-label="Передвинуть ниже" '+(pos===keys.length-1?'disabled':'')+'>↓</button>':'')+'<button data-op="remove" data-pos="'+pos+'" aria-label="Убрать с полки">×</button></div></li>';
    }).join('');
  }
  if(currentView==='stars') {
    pane.innerHTML='<section class="personal-section"><h3>Мои кассеты</h3>'+(collection.stars.length?'<ol class="spine-list">'+spines(collection.stars,false)+'</ol>':'<p>Нажми ☆ на этикетке промпта, чтобы поставить кассету сюда.</p>')+'</section>';
    return;
  }
  const m=getMix();
  const canCopy=m && m.items.length && m.items.every(k=>accessible(DATA[indices.get(k)]));
  pane.innerHTML='<section class="personal-section"><h3>Микстейпы</h3><form id="create-mixtape" class="mix-form"><label>Новый микстейп<input maxlength="64" required placeholder="Мой slow burn"></label><button class="mini-action">Создать</button></form>'+
    (m?'<div class="mix-editor"><label class="mix-select">Выбрать микстейп<select id="mix-current">'+mixOptions(m.id)+'</select></label><div class="mix-label"><small>INDAMIND / MIXTAPE</small><h4>'+esc(m.name)+'</h4></div>'+
      (m.items.length?'<ol class="spine-list">'+spines(m.items,true)+'</ol>':'<p>Открой промпт в каталоге и нажми «В микстейп».</p>')+
      '<button class="mini-action" id="copy-mix" '+(canCopy?'':'disabled')+'>Копировать сборку</button>'+
      (m.items.length&&!canCopy?'<p>Для копирования открой закрытый раздел или убери недоступные кассеты.</p>':'')+'</div>':'<p>Собери несколько промптов в нужном порядке и скопируй их одним нажатием.</p>')+'</section>';
}
document.addEventListener('DOMContentLoaded',()=>{
  byId('stars-count').textContent=collection.stars.length;
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>changeView(b.dataset.view));
  document.querySelectorAll('a[href="#catalog"]').forEach(a=>a.addEventListener('click',()=>changeView('catalogue')));
  byId('m-star').onclick=()=>flipStar(Number(els.modal.dataset.idx));
  byId('m-mix').onclick=()=>{
    const form=byId('mix-picker'); form.hidden=!form.hidden; byId('m-mix').setAttribute('aria-expanded',String(!form.hidden));
    if(!form.hidden) { populatePicker(); (collection.mixes.length?byId('mix-destination'):byId('new-mix-name')).focus(); }
  };
  byId('mix-destination').onchange=updatePicker;
  byId('mix-picker').onsubmit=e=>{
    e.preventDefault();
    const p=DATA[Number(els.modal.dataset.idx)];
    if(!accessible(p)) return;
    let m=collection.mixes.find(m=>m.id===byId('mix-destination').value);
    if(!m) {
      const name=byId('new-mix-name').value.trim();
      if(!name) { byId('new-mix-name').focus(); return; }
      m=makeMix(name);
    }
    const key=recordKey(p),already=m.items.includes(key);
    if(!already) m.items.push(key);
    activeMix=m.id; saveCollection(); renderPersonal();
    byId('picker-result').textContent=(already?'Уже есть в «':'Записано в «')+m.name+'»';
    byId('mix-picker').hidden=true; byId('m-mix').setAttribute('aria-expanded','false'); byId('m-mix').focus();
  };
  const pane=byId('personal');
  pane.onsubmit=e=>{
    if(e.target.id!=='create-mixtape') return;
    e.preventDefault(); const input=e.target.querySelector('input'); if(!input.value.trim()) {input.focus();return;}
    makeMix(input.value); saveCollection(); renderPersonal(); byId('mix-current').focus();
  };
  pane.onchange=e=>{if(e.target.id==='mix-current'){activeMix=e.target.value; renderPersonal(); byId('mix-current').focus();}};
  pane.onclick=e=>{
    const b=e.target.closest('button');
    if(!b || b.disabled) return;
    if(b.hasAttribute('data-open')) {openModal(Number(b.dataset.open));return;}
    const m=getMix();
    if(b.id==='copy-mix' && m) {
      const records=m.items.map(k=>DATA.find(p=>recordKey(p)===k));
      if(records.length && records.every(accessible)) copy(records.map(p=>p.prompt).join('\n\n'),b);
      return;
    }
    if(!b.dataset.op) return;
    const items=currentView==='stars'?collection.stars:m.items, pos=Number(b.dataset.pos), op=b.dataset.op;
    let next=pos;
    if(op==='remove') items.splice(pos,1);
    else { next=pos+(op==='up'?-1:1); if(next<0||next>=items.length) return; [items[pos],items[next]]=[items[next],items[pos]]; }
    saveCollection();renderPersonal();
    if(currentView==='stars') render();
    (pane.querySelector('[data-op="'+op+'"][data-pos="'+Math.min(next,items.length-1)+'"]:not(:disabled)')||pane.querySelector('.spine-open:not(:disabled)')||document.querySelector('[data-view][aria-pressed=true]')).focus({preventScroll:true});
  };
});
window.addEventListener('storage',event=>{
  if(event.key!==collectionKey && event.key!==null) return;
  collection=readCollection();
  byId('stars-count').textContent=collection.stars.length;
  renderPersonal();
  if(els.grid) els.grid.querySelectorAll('.card').forEach(el=>paintStar(el.querySelector('.card-star'),Number(el.id.slice(2)),true));
  if(els.modal?.classList.contains('open')) {
    paintStar(byId('m-star'),Number(els.modal.dataset.idx),false);
    if(!byId('mix-picker').hidden) populatePicker();
  }
});
