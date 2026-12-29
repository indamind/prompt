
/* ============================================================
   НАСТРОЙКИ — меняй здесь
   ============================================================ */
const CONFIG = {
  siteName: "архив",
  tagline:  "промпты и наработки",
  handle:   "@indamindbot",
  handleUrl: "https://t.me/indamindbot",      // ссылка на тег @indamindbot
  links: {                                    // ссылки в меню и подвале ("" = скрыть строку)
    "Мой канал": "https://t.me/your_cai",
    "Канал бота": "https://t.me/indamindbot",
    "Гардероб": "https://indamind.github.io/costumes/"
  }
};

const HORNS = '<svg class="horns" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15C9.2 13 6.8 9.2 6 3c2.9 2.4 5 5.9 6 12zm0 0c2.8-2 5.2-5.8 6-12-2.9 2.4-5 5.9-6 12z"/></svg>';

let DATA = [];
const PER_PAGE = 12;
const state = { category: "Все", query: "", tag: "", page: 1, nsfwOk: false };
const els = {};

function init(){
  DATA = Array.isArray(window.PROMPTS) ? window.PROMPTS : [];
  document.querySelectorAll("[data-site-name]").forEach(n => n.textContent = CONFIG.siteName);
  document.querySelectorAll("[data-tagline]").forEach(n => n.textContent = CONFIG.tagline);
  document.querySelectorAll("[data-handle]").forEach(n => {
    n.textContent = CONFIG.handle;
    if(n.tagName === "A" && CONFIG.handleUrl){ n.href = CONFIG.handleUrl; n.target = "_blank"; n.rel = "noopener"; }
  });
  fillLinks();

  els.grid = document.getElementById("grid");
  if(!els.grid) return;
  els.chips  = document.getElementById("chips");
  els.search = document.getElementById("search");
  els.tagFilter = document.getElementById("tag-filter");
  els.count  = document.getElementById("count");
  els.random = document.getElementById("random");
  els.clear  = document.getElementById("clear");
  els.empty  = document.getElementById("empty");
  els.modal  = document.getElementById("modal");
  els.pager  = document.getElementById("pager");
  els.nsfwgate = document.getElementById("nsfwgate");
  try { state.nsfwOk = sessionStorage.getItem("nsfw_ok") === "1"; } catch(e){}

  buildChips();
  setupNsfwGate();
  bindControls();
  bindModal();
  render();
}

function fillLinks(){
  const entries = Object.entries(CONFIG.links).filter(([_, u]) => u);
  // подвал
  document.querySelectorAll("[data-links]").forEach(holder=>{
    holder.innerHTML = "";
    entries.forEach(([label, url])=>{
      const a = document.createElement("a");
      a.href = url; a.textContent = label; a.target = "_blank"; a.rel = "noopener";
      holder.appendChild(a);
    });
    if(!holder.children.length) holder.remove();
  });
  // верхнее меню (розовые ссылки)
  document.querySelectorAll("[data-links-nav]").forEach(holder=>{
    holder.innerHTML = "";
    entries.forEach(([label, url])=>{
      const a = document.createElement("a");
      a.className = "ext"; a.href = url; a.textContent = label; a.target = "_blank"; a.rel = "noopener";
      holder.appendChild(a);
    });
  });
}

function categories(){
  const set = new Set(DATA.map(p=>p.category).filter(Boolean));
  const rest = [...set].filter(c=>c!=="NSFW 21+").sort((a,b)=>a.localeCompare(b,"ru"));
  const out = ["Все", ...rest];
  if(set.has("NSFW 21+")) out.push("NSFW 21+");
  return out;
}

function setupNsfwGate(){
  const yes = document.getElementById("nsfwyes");
  const no  = document.getElementById("nsfwno");
  if(yes) yes.addEventListener("click", ()=>{ state.nsfwOk = true; try{ sessionStorage.setItem("nsfw_ok","1"); }catch(e){} render(); });
  if(no)  no.addEventListener("click", ()=>{
    state.category = "Все"; state.tag = ""; state.page = 1;
    [...els.chips.children].forEach((c,i)=>c.setAttribute("aria-pressed", i===0));
    render();
  });
}

function buildChips(){
  els.chips.innerHTML = "";
  categories().forEach(cat=>{
    const b = document.createElement("button");
    b.className = "chip" + (cat==="NSFW 21+" ? " chip--nsfw" : ""); b.textContent = cat;
    b.setAttribute("aria-pressed", cat === state.category);
    b.addEventListener("click", ()=>{
      if ((state.category === "NSFW 21+") !== (cat === "NSFW 21+")) state.tag = "";
      state.category = cat; state.page = 1;
      [...els.chips.children].forEach(c=>c.setAttribute("aria-pressed", c===b));
      render();
      document.dispatchEvent(new CustomEvent("channelchange",{detail:cat}));
    });
    els.chips.appendChild(b);
  });
}

function bindControls(){
  els.tagFilter.addEventListener("click", () => {
    state.tag = ""; state.page = 1;
    render();
    els.search.focus({preventScroll:true});
  });
  els.search.addEventListener("input", e=>{ state.query = e.target.value.trim().toLowerCase(); state.page = 1; render(); });
  els.clear.addEventListener("click", ()=>{
    state.category = "Все"; state.tag = ""; state.query = ""; state.page = 1; els.search.value = "";
    [...els.chips.children].forEach((c,i)=>c.setAttribute("aria-pressed", i===0));
    render();
  });
  els.random.addEventListener("click", randomPlay);
}

function visible(){
  const NS = "NSFW 21+";
  return DATA.filter(p=>{
    const isNs = p.category === NS;
    if(state.category === NS){ if(!isNs) return false; }
    else if(isNs){ return false; }
    const okCat = state.category === "Все" || p.category === state.category;
    if(!okCat) return false;
    if(state.tag && !(p.tags || []).some(tag => tag.trim().toLowerCase() === state.tag.toLowerCase())) return false;
    if(!state.query) return true;
    return [p.title,p.category,p.note,(p.tags||[]).join(" "),p.prompt].join(" ").toLowerCase().includes(state.query);
  });
}

function render(){
  stopRewind();
  const list = visible();
  els.tagFilter.hidden = !state.tag;
  if (state.tag) {
    els.tagFilter.querySelector("span").textContent = state.tag;
    els.tagFilter.setAttribute("aria-label", "Снять фильтр по тегу «" + state.tag + "»");
  }
  els.count.textContent = list.length;
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  if(state.page > pages) state.page = pages;
  if(state.page < 1) state.page = 1;
  const start = (state.page - 1) * PER_PAGE;
  const slice = list.slice(start, start + PER_PAGE);
  els.grid.innerHTML = "";
  els.empty.hidden = list.length > 0;
  const locked = state.category === "NSFW 21+" && !state.nsfwOk;
  if (!locked) slice.forEach(p=> els.grid.appendChild(card(p, DATA.indexOf(p))));
  els.random.disabled = locked || !list.length;
  if(els.nsfwgate) els.nsfwgate.hidden = !locked;
  renderPager(locked ? 0 : pages);
}

function renderPager(pages){
  els.pager.innerHTML = "";
  if(pages <= 1) return;
  const mk = (label, page, opt={})=>{
    const b = document.createElement("button");
    b.textContent = label;
    if(opt.current) b.setAttribute("aria-current","true");
    if(opt.disabled){ b.disabled = true; }
    else if(page){ b.addEventListener("click", ()=> goPage(page)); }
    return b;
  };
  els.pager.appendChild(mk("←", state.page-1, { disabled: state.page===1 }));
  pageNumbers(state.page, pages).forEach(n=>{
    if(n === "…"){ const s=document.createElement("span"); s.className="pager__gap"; s.textContent="…"; els.pager.appendChild(s); }
    else els.pager.appendChild(mk(String(n), n, { current: n===state.page }));
  });
  els.pager.appendChild(mk("→", state.page+1, { disabled: state.page===pages }));
}

function pageNumbers(cur, total){
  if(total <= 7) return Array.from({length: total}, (_,i)=> i+1);
  const set = new Set([1, 2, total-1, total, cur-1, cur, cur+1]);
  const arr = [...set].filter(n=> n>=1 && n<=total).sort((a,b)=> a-b);
  const out = []; let prev = 0;
  arr.forEach(n=>{ if(n - prev > 1) out.push("…"); out.push(n); prev = n; });
  return out;
}

function goPage(p){
  state.page = p;
  render();
  const grid = document.getElementById("grid");
  if(grid && grid.scrollIntoView) grid.scrollIntoView({ behavior:"smooth", block:"start" });
}

function num(i){ return String(i+1).padStart(2,"0"); }

const COPY_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

const spineCategories = ['Автономия юзера','Сюжет и напряжение','Реализм и логика','Антиповтор','Мир и NPC','Персонаж','Отношения','Стиль и язык','Быт и телесность','Объём и детализация','Стили РП','События и рандом','Своя жизнь персонажа','Навыки и компетентность','Сюжет','NSFW 21+'];
const spineColors = ['#873f48','#415878','#927046','#596244','#80464b','#475d79','#824954','#896846','#376362','#6d5068','#844235','#425971','#825869','#82543f','#565266','#78323c'];
function cardContent(p, idx){
  const media = p.image ? `<img class="card-image" alt="" loading="lazy" src="${esc(p.image)}">` : '';
  return `<div class="shell-label">
    <div class="card-head"><span class="index">№ ${num(idx)}</span><span class="card-category">${esc(p.category || '')}</span>
      <button type="button" class="card-star" aria-label="В мои кассеты">☆</button><button type="button" class="card__copy" aria-label="Копировать промпт">${COPY_ICON}</button></div>
    ${media}<h3>${esc(p.title || "Без названия")}</h3>
    <p class="excerpt">${esc(p.note || p.prompt || "")}</p></div>
    <div class="transport" aria-hidden="true"><i class="reel left"></i><span class="film-scale"></span><i class="reel right"></i></div>
    <div class="card-bottom"><span>Открыть запись</span><span aria-hidden="true">↗</span></div>`;
}
function card(p, idx){
  const el = document.createElement("article");
  el.className = "card";
  el.id = "p-"+idx;
  el.setAttribute("role","button");
  el.setAttribute("tabindex","0");
  el.setAttribute("aria-label", (p.title||"Запись")+" — открыть");
  const id = spineCategories.indexOf(p.category);
  const art = id < 0 ? 14 : id;
  el.style.setProperty('--band',spineColors[art]);
  el.style.setProperty('--print', (art%4*100/3)+'% '+(Math.floor(art/4)*100/3)+'%');
  el.innerHTML = '<span class="spine-mark" aria-hidden="true">VHS</span><span class="spine-art" aria-hidden="true"></span>'+cardContent(p, idx);
  el.querySelector('h3').title=p.title||'';
  if((p.title||'').length>24) el.classList.add('long-title');

  el.addEventListener("click", ()=> openModal(idx));
  el.addEventListener("keydown", e=>{ if(e.target === el && (e.key==="Enter"||e.key===" ")){ e.preventDefault(); openModal(idx); }});
  const star = el.querySelector(".card-star");
  paintStar(star, idx, true);
  star.addEventListener("click", event => { event.stopPropagation(); flipStar(idx); });
  const cp = el.querySelector(".card__copy");
  if(cp) cp.addEventListener("click", e=>{ e.stopPropagation(); copy(p.prompt, cp); });
  return el;
}

/* ---------- модалка ---------- */
let lastFocus = null;

function bindModal(){
  document.getElementById("m-tags").addEventListener("click", event => {
    const button = event.target.closest("button[data-tag]");
    if (!button) return;
    const scope = DATA[Number(els.modal.dataset.idx)].category === "NSFW 21+" ? "NSFW 21+" : "Все";
    closeModal();
    changeView("catalogue");
    state.category = scope;
    state.tag = button.dataset.tag.trim();
    state.query = ""; els.search.value = "";

    const categoryButton = [...els.chips.children].find(chip => chip.textContent === scope);
    categoryButton.click();
    els.tagFilter.focus({preventScroll:true});
    els.tagFilter.scrollIntoView({block:"center"});
  });
  els.modal.querySelectorAll("[data-close]").forEach(b=> b.addEventListener("click", closeModal));
  document.addEventListener("keydown", e=>{ if(e.key==="Escape" && els.modal.classList.contains("open")) closeModal(); });
  document.getElementById("m-copy").addEventListener("click", function(){ copy(this._text || "", this); });
}

function openModal(idx){
  const p = DATA[idx];
  if(!accessible(p)) return;
  stopRewind();
  els.modal.dataset.idx = idx;
  const categoryIndex = spineCategories.indexOf(p.category);
  const design = categoryIndex < 0 ? 14 : categoryIndex;
  els.modal.style.setProperty('--band',spineColors[design]);
  els.modal.style.setProperty('--print', (design%4*100/3)+'% '+(Math.floor(design/4)*100/3)+'%');
  setupRecord(idx);
  lastFocus = document.activeElement;
  const panel = els.modal.querySelector(".modal__panel");
  const media = document.getElementById("m-media");
  if(p.image){ panel.classList.remove("no-media"); media.innerHTML = `<img src="${esc(p.image)}" alt="">`; }
  else { panel.classList.add("no-media"); media.innerHTML = ""; }
  const kind = p.image ? "образ" : "блок";
  document.getElementById("m-look").innerHTML = HORNS + " " + kind + " № " + num(idx) + (p.category ? " · " + esc(p.category) : "");
  document.getElementById("m-title").textContent = p.title || "Без названия";
  const note = document.getElementById("m-note");
  note.textContent = p.note || ""; note.style.display = p.note ? "" : "none";
  const tags = (p.tags || []).filter(Boolean);
  document.getElementById("m-tag-group").hidden = tags.length === 0;
  document.getElementById("m-tags").innerHTML = tags.map(tag =>
    `<li><button type="button" class="tag" data-tag="${esc(tag)}" aria-label="Найти записи с тегом «${esc(tag)}»">${esc(tag)}</button></li>`
  ).join("");
  document.getElementById("m-prompt").textContent = p.prompt || "";
  const copyBtn = document.getElementById("m-copy");
  copyBtn._text = p.prompt || ""; copyBtn.textContent = "Копировать промпт"; copyBtn.classList.remove("is-copied");
  els.modal.classList.add("open");
  panel.scrollTop = 0;
  document.getElementById("m-prompt").scrollTop = 0;
  els.modal.setAttribute("aria-hidden","false");
  document.body.style.overflow = "hidden";
  els.modal.querySelector(".modal__close").focus();
}

function closeModal(){
  els.modal.classList.remove("open");
  els.modal.setAttribute("aria-hidden","true");
  document.body.style.overflow = "";
  if(lastFocus) lastFocus.focus();
}

/* ---------- копирование ---------- */
async function copy(text, btn){
  if (!text) return false;
  let ok = false;
  const stamp = btn.closest(".card,.modal__panel,.mix-editor")?.querySelector(".shell-label,.record-label,.mix-label");
  const recordId = els.modal.dataset.idx;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const focus = document.activeElement;
    const ta = document.createElement("textarea");
    ta.value=text; ta.style.cssText="position:fixed;opacity:0"; document.body.append(ta); ta.select();
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove(); if (focus) focus.focus({preventScroll:true});
  }
  if (!ok) { feedback("Копирование недоступно. Выдели текст и скопируй вручную."); return false; }
  feedback("Скопировано в буфер обмена");
  if (btn.id === "m-copy" && els.modal.dataset.idx !== recordId) return true;
  if (stamp) { stamp.classList.add("stamped"); clearTimeout(stamp.stampTimer); stamp.stampTimer=setTimeout(()=>stamp.classList.remove("stamped"),1200); }
  return true;
}

function esc(s){ return String(s).replace(/[&<>"']/g, c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

document.addEventListener("DOMContentLoaded", init);
  