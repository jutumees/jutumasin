const DECKS2 = window.DECKS;
const PARTY_DECKS = window.PARTY_DECKS;
const PARTY_KEYS = Object.keys(PARTY_DECKS);
const DECK_KEYS = ["MIX", ...Object.keys(DECKS2), "Party", "PartyEveryone", ...PARTY_KEYS];
const TINTS2 = window.TINTS;
const t = (key, values) => I18n.t(key, values);
const isPartyDeck = key => ["Party", "PartyEveryone"].includes(key) || Object.hasOwn(PARTY_DECKS, key);
const isPartyCard = card => isPartyDeck(card.__deck) || card.id?.startsWith('party-');
const deckTitle = key => key && key !== 'MIX' ? t(key[0].toLowerCase() + key.slice(1) + 'Title') : key || '—';
const hasWheel = key => key === 'PartyDare' || key === 'PartyDareOnly';
const playerLimit = 16;
const nameLimit = 25;
let draftPlayers = [];
const wheel = new PartyWheel(document.getElementById('playerWheel'));
let setupDeck = 'PartyDare';
let resumeAfterSetup = false;
let wheelWinner = '';

let cadence = new AdCadence();
let transitionTimer = null;
let adRequest = 0;
let adActive = false;
let webBreakActive = false;
const SAVE_KEY = 'jutumasin.v2';
const RETIRED_CARDS = new Set(['party-dare-057', 'party-dare-only-057', 'party-dare-only-067']);

const State = {
  deckKey: null,
  cards: [],
  index: 0,
  histories: {},
  bests: {},
  viewDeckKey: null,
  viewMode: "menu",
  viewPos: 0,
  players: [],
  draftPlayers: [],
  noRepeat: false
};

const el = {
  menu: document.getElementById("menuScreen"),
  date: document.getElementById("dateScreen"),
  party: document.getElementById("partyScreen"),
  setup: document.getElementById("setupScreen"),
  about: document.getElementById("aboutScreen"),
  game: document.getElementById("gameScreen"),
  history: document.getElementById("historyScreen"),
  best: document.getElementById("bestScreen"),
  menuGrid: document.getElementById("menuGrid"),
  aboutBtn: document.getElementById("aboutBtn"),
  deck: document.getElementById("deck"),
  historyDeck: document.getElementById("historyDeck"),
  bestDeck: document.getElementById("bestDeck"),
  deckName: document.getElementById("deckName"),
  progress: document.getElementById("progress"),
  historyName: document.getElementById("historyName"),
  historyPos: document.getElementById("historyPos"),
  bestName: document.getElementById("bestName"),
  bestPos: document.getElementById("bestPos"),
  controls: document.getElementById("controls"),
  btnBack: document.getElementById("btnBack"),
  btnMenu: document.getElementById("btnMenu"),
  btnNext: document.getElementById("btnNext"),
  brandHome: document.getElementById("brandHome"),
  setupHeading: document.getElementById('setupHeading'),
  nameInput: document.getElementById('playerInput'),
  playerList: document.getElementById('playerList'),
  playerCount: document.getElementById('playerCount'),
  playerError: document.getElementById('playerError'),
  wheelPanel: document.getElementById('wheelPanel'),
  wheelStatus: document.getElementById('wheelStatus'),
  spin: document.getElementById('spinWheel'),
  editPlayers: document.getElementById('editPlayers'),
  playerForm: document.getElementById('playerForm')
};

function setDeckTheme(key){
  if(key) document.body.setAttribute("data-deck", isPartyDeck(key) ? "Party" : key);
  else document.body.removeAttribute("data-deck");
}

function showScreen(name){
  if(webBreakActive) return;
  cancelTransition();
  dismissAd();
  for(const screen of ['menu', 'date', 'party', 'setup', 'about', 'game', 'history', 'best']){
    el[screen].classList.toggle('active', name === screen);
  }
  if(name !== 'game'){
    wheel.cancel();
    wheelWinner = '';
  }
  el[name].scrollTop = 0;
  State.viewMode = name;
  document.body.setAttribute("data-view", name);

  if(['menu', 'about', 'date'].includes(name)) setDeckTheme("");
  if(name === "party" || name === 'setup') setDeckTheme("Party");

  updateButtons();
  saveGame();
}

function buildMenu(){
  const items = [
    { title:t('mixTitle'), sub:t('mixSubtitle'), icon:'assets/mix.png', action:()=>startMixedGame(), big:true },
    ...Object.keys(DECKS2).map(key => ({
      title:t(key.toLowerCase() + 'Title'), sub:t(key.toLowerCase() + 'Subtitle'),
      icon:`assets/${key.toLowerCase()}.png`, action:()=>startGame(key)
    }))
  ];
  el.menuGrid.innerHTML = "";
  items.forEach(it=>{
    const c=document.createElement("button");
    c.type = 'button';
    c.className="choice" + (it.big ? " big" : "");
    c.innerHTML = `
      <img class="choiceIcon" src="${it.icon}" alt="" aria-hidden="true">
      <span class="choiceText"><strong>${it.title}</strong><small>${it.sub}</small></span>
    `;
    c.addEventListener("click", it.action);
    el.menuGrid.appendChild(c);
  });
}

function updateButtons(){
  const awaitingPlayer = needsPlayer();
  el.wheelPanel.hidden = !awaitingPlayer || adActive || webBreakActive;
  el.spin.disabled = wheel.spinning || adActive || webBreakActive;
  el.editPlayers.disabled = wheel.spinning || adActive || webBreakActive;
  if(webBreakActive){ el.btnBack.disabled = true; el.btnNext.disabled = true; return; }
  if(transitionTimer !== null || adActive || webBreakActive){
    el.btnBack.disabled = true;
    el.btnNext.disabled = !adActive;
    el.btnNext.textContent = adActive ? t('continue') : t('next');
    return;
  }
  el.btnNext.textContent = t('next');
  if(State.viewMode === "history"){
    const list = State.histories[State.viewDeckKey] || [];
    el.btnBack.disabled = !(list.length && State.viewPos > 0);
    el.btnNext.disabled = !(list.length && State.viewPos < list.length - 1);
  } else if(State.viewMode === "best"){
    const list = State.bests[State.viewDeckKey] || [];
    el.btnBack.disabled = !(list.length && State.viewPos > 0);
    el.btnNext.disabled = !(list.length && State.viewPos < list.length - 1);
  } else if(State.viewMode === "game"){
    el.btnBack.disabled = State.index <= 0 || wheel.spinning;
    el.btnNext.disabled = State.index >= State.cards.length || awaitingPlayer;
  } else {
    el.btnBack.disabled = false;
    el.btnNext.disabled = false;
  }
}

function startGame(deckKey, sources = {[deckKey]: DECKS2[deckKey] || PARTY_DECKS[deckKey]}){
  cadence.newDeck();
  setDeckTheme(deckKey);

  State.deckKey = deckKey;
  State.cards = shuffle(Object.entries(sources).flatMap(([key, cards]) =>
    cards.map(card => ({...card, __deck:key}))));
  State.index = 0;
  if(!State.histories[deckKey]) State.histories[deckKey] = [];
  if(!State.bests[deckKey]) State.bests[deckKey] = [];
  el.deckName.textContent = t('deckLabel', {deck:deckTitle(deckKey)});
  showScreen("game");
  renderStack();
  updateProgress();
  buildMenu();
}

function startMixedGame(){
  startGame("MIX", DECKS2);
}

function openList(mode, deckKey){
  State.viewDeckKey = deckKey;
  State.viewPos = 0;

  setDeckTheme(deckKey === "MIX" ? "Dating" : deckKey);

  if(mode==="history"){
    el.historyName.textContent = t('historyLabel', {deck:deckTitle(deckKey)});
    showScreen("history");
    renderViewCard();
    updateViewPos();
  } else {
    el.bestName.textContent = t('bestLabel', {deck:deckTitle(deckKey)});
    showScreen("best");
    renderViewCard();
    updateViewPos();
  }
}

function updateProgress(){ el.progress.textContent = adActive ? t('ad') : String(State.index + 1); }

function renderStack(){
  el.deck.innerHTML = "";
  const top  = State.cards[State.index];
  const next = State.cards[State.index + 1];
  if(needsPlayer()){
    wheel.draw(State.players);
    refreshWheelStatus();
  } else {
    if(next && (!hasWheel(State.deckKey) || next.player)) el.deck.appendChild(makeCard(next, true, "game"));
    if(top) el.deck.appendChild(makeCard(top, false, "game"));
    fitCards(el.deck);
  }
  if(!top) leaveGame();
  updateButtons();
}

// Shrink card text until it fits, so long cards are never cut off.
function fitCards(host){
  for(const inner of host.querySelectorAll('.inner')){
    const parts = [...inner.querySelectorAll('.desc,.title,.cardPlayer')];
    parts.forEach(node=>node.style.fontSize = '');
    if(!inner.clientHeight) continue;
    for(let i = 0; i < 40 && inner.scrollHeight > inner.clientHeight + 1; i++){
      let changed = false;
      for(const node of parts){
        const size = parseFloat(getComputedStyle(node).fontSize);
        const floor = node.classList.contains('desc') ? 16 : 14;
        if(size > floor){ node.style.fontSize = Math.max(floor, size * .94) + 'px'; changed = true; }
      }
      if(!changed) break;
    }
  }
}

function needsPlayer(){
  const card = State.cards[State.index];
  return State.viewMode === 'game' && hasWheel(State.deckKey) && Boolean(card && !card.player);
}

function refreshWheelStatus(){
  el.wheelStatus.classList.toggle('winner', Boolean(wheelWinner));
  el.wheelStatus.textContent = wheelWinner;
}

function openPlayerSetup(deckKey, resume = false){
  setupDeck = deckKey;
  resumeAfterSetup = resume;
  el.setupHeading.textContent = deckTitle(deckKey);
  draftPlayers = (State.draftPlayers?.length ? State.draftPlayers : State.players).slice(0, playerLimit);
  el.nameInput.value = '';
  el.playerError.textContent = '';
  renderPlayerList();
  showScreen('setup');
  if(matchMedia('(pointer: fine)').matches) el.nameInput.focus();
}

function validPlayers(names){
  return Array.isArray(names) && names.length >= 2 && names.length <= playerLimit &&
    names.every(name => typeof name === 'string' && name.trim() && Array.from(name).length <= nameLimit) &&
    new Set(names.map(name => name.normalize('NFC').toLowerCase())).size === names.length;
}

const sameName = (a, b) => a.normalize('NFC').toLowerCase() === b.normalize('NFC').toLowerCase();

function renderPlayerList(){
  el.playerList.innerHTML = '';
  draftPlayers.forEach((name, index)=>{
    const item = document.createElement('li');
    item.className = 'playerChip';
    item.style.setProperty('--hue', String(315 + (index * 11) % 40));
    const number = document.createElement('span');
    number.className = 'playerNum';
    number.textContent = String(index + 1);
    const label = document.createElement('span');
    label.className = 'playerName';
    label.textContent = name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'removePlayer';
    remove.textContent = '×';
    remove.setAttribute('aria-label', t('removePlayer', {name}));
    remove.addEventListener('click', ()=>{
      draftPlayers.splice(index, 1);
      el.playerError.textContent = '';
      renderPlayerList();
    });
    item.append(number, label, remove);
    el.playerList.appendChild(item);
  });
  el.playerCount.textContent = `${draftPlayers.length} / ${playerLimit}`;
  State.draftPlayers = draftPlayers.slice();
  saveGame();
}

function addPlayerFromInput(){
  const names = el.nameInput.value.split(/[\n,]/).map(name=>name.trim().replace(/\s+/g, ' ')).filter(Boolean);
  if(!names.length) return false;
  for(const raw of names){
    const name = Array.from(raw).slice(0, nameLimit).join('');
    if(draftPlayers.length >= playerLimit){ el.playerError.textContent = t('playerFull'); break; }
    if(draftPlayers.some(existing=>sameName(existing, name))){ el.playerError.textContent = t('playerDuplicate'); continue; }
    draftPlayers.push(name);
    el.playerError.textContent = '';
  }
  el.nameInput.value = '';
  renderPlayerList();
  el.nameInput.focus();
  return true;
}

el.nameInput.addEventListener('keydown', event=>{
  if(event.key !== 'Enter') return;
  event.preventDefault();
  if(!addPlayerFromInput() && draftPlayers.length >= 2) el.playerForm.requestSubmit();
});
el.nameInput.addEventListener('input', ()=>{ el.playerError.textContent = ''; });
document.getElementById('addPlayer').addEventListener('click', addPlayerFromInput);

el.playerForm.addEventListener('submit', event=>{
  event.preventDefault();
  if(el.nameInput.value.trim()) addPlayerFromInput();
  const players = draftPlayers.slice();
  if(!validPlayers(players)){
    el.playerError.textContent = t('playerInvalid');
    el.nameInput.focus();
    return;
  }
  State.players = players;
  State.draftPlayers = [];
  if(!resumeAfterSetup){ startGame(setupDeck); return; }
  setDeckTheme(State.deckKey);
  showScreen('game');
  renderStack();
  updateProgress();
});
el.editPlayers.addEventListener('click', ()=>openPlayerSetup(State.deckKey, true));
el.spin.addEventListener('click', ()=>{
  if(!needsPlayer() || adActive || webBreakActive || wheel.spinning) return;
  const card = State.cards[State.index];
  const previous = State.noRepeat ? State.cards[State.index - 1]?.player : null;
  wheel.spin((player, reveal)=>{
    if(reveal){
      card.player = player;
      wheelWinner = '';
      renderStack();
      el.deck.querySelector('.swipeCard:last-child .title').focus();
      saveGame();
    } else {
      wheelWinner = player;
      refreshWheelStatus();
    }
  }, previous);
  refreshWheelStatus();
  updateButtons();
});
const noRepeat = document.getElementById('noRepeat');
noRepeat.checked = Boolean(State.noRepeat);
noRepeat.addEventListener('change', ()=>{ State.noRepeat = noRepeat.checked; saveGame(); });

function applyCardTint(innerEl, card){
  if(document.body.getAttribute("data-deck") !== "MIX") return;
  const src = card.__deck;
  const t = TINTS2[src];
  if(!t) return;
  innerEl.style.setProperty("--cardA", t.A);
  innerEl.style.setProperty("--cardB", t.B);
}

function deckIconForCard(card){
  const key = card.__deck || State.viewDeckKey || State.deckKey;
  if(isPartyDeck(key)) return "assets/party.png";
  const icons = {
    MIX: "assets/mix.png",
    Dating: "assets/dating.png",
    Spicy: "assets/spicy.png",
    Couples: "assets/couples.png"
  };
  return icons[key] || icons[State.deckKey] || icons[State.viewDeckKey] || "";
}

function makeCard(card, isBehind, mode){
  const content = I18n.cardText(card);
  const choosing = content.dare && !card.choice && mode === "game";
  const wrap = document.createElement("div");
  wrap.className = "swipeCard";
  wrap.inert = isBehind;
  if(card.__emptyView) wrap.dataset.emptyView = "true";
  wrap.style.transform = isBehind ? "translate3d(0, 10px, 0) scale(0.96)" : "translate3d(0,0,0)";
  wrap.style.opacity = isBehind ? "0.93" : "1";

  const inner = document.createElement("div");
  inner.className = "inner";
  applyCardTint(inner, card);
  const footIcon = deckIconForCard(card);

  inner.innerHTML = `
    <div class="title"></div>
    <div class="desc"></div>
    <div class="foot">
      ${footIcon ? `<img class="cardTypeIcon" src="${footIcon}" alt="" aria-hidden="true">` : ""}
      <span></span>
    </div>
  `;
  const title = inner.querySelector('.title');
  title.textContent = card.choice ? t(card.choice === 'dare' ? 'dareChoice' : 'truthChoice') : content.title;
  inner.querySelector('.desc').textContent = choosing ? '' : card.choice === 'dare' ? content.dare : content.desc;
  if(card.player || card.__deck === 'PartyTruth'){
    const turn = document.createElement('div');
    turn.className = 'cardTurn';
    if(card.player){
      const label = document.createElement('span');
      label.className = 'cardTurnLabel';
      label.textContent = t('turnLabel');
      turn.appendChild(label);
    }
    const who = document.createElement('div');
    who.className = 'cardPlayer';
    who.textContent = card.player || t('allAnswer');
    turn.appendChild(who);
    title.before(turn);
  }
  if(choosing && !isBehind){
    const choices = document.createElement('div');
    choices.className = 'cardChoices';
    for(const choice of ['truth', 'dare']){
      const button = document.createElement('button');
      button.className = 'ctrl';
      button.type = 'button';
      button.textContent = t(choice + 'Choice');
      button.addEventListener('click', ()=>{
        if(transitionTimer !== null || adActive || webBreakActive) return;
        card.choice = choice;
        renderStack();
        el.deck.querySelector('.swipeCard:last-child .title').focus();
        saveGame();
      });
      choices.appendChild(button);
    }
    inner.querySelector('.desc').after(choices);
  }
  title.tabIndex = -1;
  inner.querySelector('.foot span').textContent = content.foot || '';
  wrap.appendChild(inner);

  if(mode === "game"){
    const starBtn = document.createElement("button");
    starBtn.className = "starBtn";
    starBtn.type = "button";
    starBtn.setAttribute("aria-label", t("favourite"));
    starBtn.innerHTML = "<span>★</span>";
    starBtn.addEventListener("click", ()=>{
      const top = el.deck.querySelector(".swipeCard:last-child");
      if(top === wrap) markBestAndNext(wrap);
    });
    wrap.appendChild(starBtn);
  }

  if(!isBehind){
    if(mode==="game") attachSwipeGame(wrap);
    if(mode==="view") attachSwipeView(wrap);
  }
  return wrap;
}

function attachSwipeGame(cardEl){
  let sx=0, sy=0, dx=0, dy=0, dragging=false;
  let rafId=0;

  function applyDrag(){
    rafId=0;
    const rot = clamp(dx/14, -18, 18);
    cardEl.style.transform = `translate3d(${dx}px, ${dy}px, 0) rotate(${rot}deg)`;
  }

  function scheduleDrag(){
    if(!rafId) rafId = requestAnimationFrame(applyDrag);
  }

  function finishDrag(){
    if(rafId){
      cancelAnimationFrame(rafId);
      rafId=0;
      applyDrag();
    }
    cardEl.classList.remove("dragging");
    document.body.classList.remove("isDraggingCard");
  }

  cardEl.addEventListener("pointerdown", (e)=>{
    if(transitionTimer !== null || adActive || webBreakActive) return;
    if(e.target.closest("button")) return;
    dragging=true;
    cardEl.setPointerCapture(e.pointerId);
    sx=e.clientX; sy=e.clientY;
    dx=0; dy=0;
    cardEl.classList.add("dragging");
    document.body.classList.add("isDraggingCard");
    cardEl.style.transition="none";
  });

  cardEl.addEventListener("pointermove", (e)=>{
    if(!dragging) return;
    dx=e.clientX-sx; dy=e.clientY-sy;
    scheduleDrag();
  });

  cardEl.addEventListener("pointerup", ()=>{
    if(!dragging) return;
    dragging=false;
    finishDrag();
    cardEl.style.transition="transform 180ms ease, opacity 180ms ease";

    const tX=120, tY=130;
    if(dy < -tY && Math.abs(dx) < 140) markBestAndNext(cardEl);
    else if(dx > tX) nextCard(cardEl);
    else if(dx < -tX) prevCard();
    else cardEl.style.transform="translate3d(0,0,0) rotate(0deg)";
  });

  cardEl.addEventListener("pointercancel", ()=>{
    if(!dragging) return;
    dragging=false;
    finishDrag();
    cardEl.style.transition="transform 180ms ease, opacity 180ms ease";
    cardEl.style.transform="translate3d(0,0,0) rotate(0deg)";
  });
}

function nextCard(cardEl){
  completeCard(cardEl, false);
}

function markBestAndNext(cardEl){
  completeCard(cardEl, true);
}

function completeCard(cardEl, best){
  if(transitionTimer !== null || adActive || webBreakActive || State.viewMode !== 'game' || State.index >= State.cards.length || needsPlayer()) return;
  promoteNextCard(cardEl);
  animateOut(cardEl, best ? 0 : 520, best ? -620 : -40, best ? 0 : 18);
  transitionTimer = setTimeout(()=>{
    transitionTimer = null;
    pushHistory(best ? 'PARIM' : 'EDASI', best);
    syncPlayClock();
    const due = cadence.complete(State.index);
    State.index++;
    renderStack(); updateProgress(); buildMenu(); saveGame();
    if(due && State.viewMode === 'game') showAdCard();
  }, 210);
  updateButtons();
}

function promoteNextCard(cardEl){
  const nextEl = cardEl.previousElementSibling;
  if(!nextEl || !nextEl.classList.contains("swipeCard")) return;

  nextEl.style.transition = "transform 210ms cubic-bezier(.2,.8,.2,1), opacity 210ms ease";
  requestAnimationFrame(()=>{
    nextEl.style.transform = "translate3d(0,0,0) scale(1)";
    nextEl.style.opacity = "1";
  });
}

function prevCard(){
  if(transitionTimer !== null || adActive || webBreakActive || wheel.spinning) return;
  if(State.index <= 0){ renderStack(); return; }
  undoHistoryForIndex(State.index - 1);
  State.index--;
  updateProgress();
  renderStack();
  buildMenu();
  saveGame();
}

function animateOut(cardEl, tx, ty, rot){
  cardEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg)`;
  cardEl.style.opacity = "0";
}

function cardKey(card){
  return I18n.migrate(card).id || (card.title||"") + "||" + (card.desc||"");
}

function pushHistory(otsus, maybeBest){
  const dk = State.deckKey;
  const card = State.cards[State.index];
  if(!State.histories[dk]) State.histories[dk] = [];

  const entry = { idx: State.index, card, otsus };
  State.histories[dk].push(entry);

  if(maybeBest){
    if(!State.bests[dk]) State.bests[dk] = [];
    const key = cardKey(card);
    const exists = State.bests[dk].some(x => cardKey(x.card) === key);
    if(!exists) { State.bests[dk].push({ card }); entry.addedBest = true; }
  }
}

function undoHistoryForIndex(idx){
  const dk = State.deckKey;
  const h = State.histories[dk] || [];
  const position = dk === 'MIX' ? h.findLastIndex(entry => !isPartyCard(entry.card)) : h.length - 1;
  const last = h[position];
  if(!last || last.idx !== idx) return;

  h.splice(position, 1);

  if(last.addedBest){
    const key = cardKey(last.card);
    State.bests[dk] = (State.bests[dk] || []).filter(x => cardKey(x.card) !== key);
  }
}

function attachSwipeView(cardEl){
  let sx=0, dx=0, dragging=false;
  let rafId=0;

  function applyDrag(){
    rafId=0;
    const rot = clamp(dx/18, -12, 12);
    cardEl.style.transform = `translate3d(${dx}px, 0px, 0) rotate(${rot}deg)`;
  }

  function scheduleDrag(){
    if(!rafId) rafId = requestAnimationFrame(applyDrag);
  }

  function finishDrag(){
    if(rafId){
      cancelAnimationFrame(rafId);
      rafId=0;
      applyDrag();
    }
    cardEl.classList.remove("dragging");
    document.body.classList.remove("isDraggingCard");
  }

  cardEl.addEventListener("pointerdown",(e)=>{
    dragging=true; cardEl.setPointerCapture(e.pointerId);
    sx=e.clientX; dx=0;
    cardEl.classList.add("dragging");
    document.body.classList.add("isDraggingCard");
    cardEl.style.transition="none";
  });
  cardEl.addEventListener("pointermove",(e)=>{
    if(!dragging) return;
    dx=e.clientX-sx;
    scheduleDrag();
  });
  cardEl.addEventListener("pointerup",()=>{
    if(!dragging) return;
    dragging=false; finishDrag();
    cardEl.style.transition="transform 180ms ease, opacity 180ms ease";
    const t=110;
    if(dx<-t || dx>t){
      if(cardEl.dataset.emptyView === "true") closeEmptyView(cardEl, dx < 0 ? -1 : 1);
      else swipeViewStep(cardEl, dx < 0 ? -1 : 1);
    }
    else cardEl.style.transform = "translate3d(0,0,0) rotate(0deg)";
  });
  cardEl.addEventListener("pointercancel",()=>{
    if(!dragging) return;
    dragging=false; finishDrag();
    cardEl.style.transition="transform 180ms ease, opacity 180ms ease";
    cardEl.style.transform = "translate3d(0,0,0) rotate(0deg)";
  });
}

function closeEmptyView(cardEl, dir){
  if(transitionTimer !== null) return;
  cardEl.style.transform = `translate3d(${dir > 0 ? 520 : -520}px, 0, 0) rotate(${dir > 0 ? 12 : -12}deg)`;
  cardEl.style.opacity = "0";
  transitionTimer = setTimeout(()=>{
    transitionTimer = null;
    showScreen("menu");
    buildMenu();
  }, 190);
}

function swipeViewStep(cardEl, dir){
  if(transitionTimer !== null) return;
  const dk = State.viewDeckKey;
  const mode = State.viewMode;
  const list = (mode==="history") ? (State.histories[dk] || []) : (State.bests[dk] || []);
  if(!list.length) return;

  const nextPos = clamp(State.viewPos + dir, 0, list.length - 1);
  if(nextPos === State.viewPos){
    cardEl.style.transform = "translate3d(0,0,0) rotate(0deg)";
    return;
  }

  const tx = dir > 0 ? 520 : -520;
  cardEl.style.transform = `translate3d(${tx}px, 0, 0) rotate(${dir > 0 ? 12 : -12}deg)`;
  cardEl.style.opacity = "0";
  transitionTimer = setTimeout(()=>{
    transitionTimer = null;
    State.viewPos = nextPos;
    renderViewCard();
    updateViewPos();
  }, 190);
}

function renderViewCard(){
  const dk = State.viewDeckKey;
  const mode = State.viewMode;

  let list, host;
  if(mode==="history"){ list = State.histories[dk] || []; host = el.historyDeck; }
  else { list = State.bests[dk] || []; host = el.bestDeck; }

  host.innerHTML = "";
  const item = list[State.viewPos];

  if(!item){
    const emptyText = mode === "best"
      ? t('emptyBest')
      : t('emptyHistory');
    const empty = makeCard({title:t('emptyTitle'), desc:emptyText, foot:"• " + deckTitle(dk), __emptyView:true}, false, "view");
    host.appendChild(empty);
    updateButtons();
    return;
  }

  const c = makeCard(item.card, false, "view");
  host.appendChild(c);
  fitCards(host);
  updateButtons();
}

function updateViewPos(){
  const dk = State.viewDeckKey;
  const mode = State.viewMode;
  const list = (mode==="history") ? (State.histories[dk] || []) : (State.bests[dk] || []);
  const pos = list.length ? (State.viewPos + 1) : 0;
  if(mode==="history") el.historyPos.textContent = String(pos);
  else el.bestPos.textContent = String(pos);
  updateButtons();
}

function viewStep(dir){
  if(transitionTimer !== null) return;
  const dk = State.viewDeckKey;
  const mode = State.viewMode;
  const list = (mode==="history") ? (State.histories[dk] || []) : (State.bests[dk] || []);
  if(!list.length) return;
  State.viewPos = clamp(State.viewPos + dir, 0, list.length - 1);
  renderViewCard();
  updateViewPos();
}

el.brandHome.addEventListener("click", ()=>{ showScreen("menu"); buildMenu(); });
el.aboutBtn.addEventListener("click", ()=>{ showScreen("about"); });
document.getElementById('openDate').addEventListener('click', ()=>{ buildMenu(); showScreen('date'); });
document.getElementById('openParty').addEventListener('click', ()=>showScreen('party'));

function leaveGame(){
  const parent = {
    game: isPartyDeck(State.deckKey) ? 'party' : 'date',
    history:'date', best:'date', setup:'party'
  };
  showScreen(parent[State.viewMode] || 'menu');
  buildMenu();
}

el.btnMenu.addEventListener("click", leaveGame);
document.querySelectorAll('#partyGrid button').forEach(button =>
  button.addEventListener('click', ()=>{
    const key = button.dataset.deck;
    if(hasWheel(key)) openPlayerSetup(key);
    else startGame(key);
  }));

el.btnNext.addEventListener("click", ()=>{
  if(adActive){ dismissAd(); updateButtons(); return; }
  if(State.viewMode==="game"){
    const top = el.deck.querySelector(".swipeCard:last-child");
    if(top) nextCard(top);
  } else if(State.viewMode==="history" || State.viewMode==="best"){
    viewStep(+1);
  } else if(State.viewMode==="about"){
    showScreen("menu"); buildMenu();
  }
});

el.btnBack.addEventListener("click", ()=>{
  if(State.viewMode==="game"){
    prevCard();
  } else if(State.viewMode==="history" || State.viewMode==="best"){
    viewStep(-1);
  } else if(State.viewMode==="about"){
    showScreen("menu"); buildMenu();
  }
});

function shuffle(arr){
  for(let i=arr.length-1;i>0;i--){
    const j = Math.floor(Math.random()*(i+1));
    [arr[i],arr[j]]=[arr[j],arr[i]];
  }
  return arr;
}
function clamp(v,min,max){ return Math.max(min, Math.min(max,v)); }

function cancelTransition(){
  if(transitionTimer !== null) clearTimeout(transitionTimer);
  transitionTimer = null;
  document.body.classList.remove('isDraggingCard');
}

let playClockAt = performance.now();
let playClockRunning = false;
function syncPlayClock(){
  const now = performance.now();
  if(playClockRunning) cadence.addPlayTime(now - playClockAt);
  playClockAt = now;
  playClockRunning = State.viewMode === 'game' && !adActive && !webBreakActive && !document.hidden;
}
function saveGame(){
  syncPlayClock();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({state: State, cadence})); }
  catch(error){ console.warn('Game storage unavailable', error); }
}

function restoreGame(){
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const s = saved?.state;
    const validCard = c => c && typeof c.title === 'string' && typeof c.desc === 'string';
    const validMap = map => map && typeof map === 'object' && Object.entries(map).every(([key, entries]) =>
      DECK_KEYS.includes(key) && Array.isArray(entries) && entries.every(e => validCard(e.card)));
    if(!s || !Array.isArray(s.cards) || !s.cards.every(validCard) || !Number.isInteger(s.index)
      || s.index < 0 || s.index > s.cards.length || !validMap(s.histories) || !validMap(s.bests)
      || (s.deckKey !== null && !DECK_KEYS.includes(s.deckKey))) return;
    Object.assign(State, {deckKey:s.deckKey, cards:s.cards, index:s.index, histories:s.histories, bests:s.bests});
    if(validPlayers(s.players)) State.players = s.players;
    if(Array.isArray(s.draftPlayers) && s.draftPlayers.length <= playerLimit
      && s.draftPlayers.every(name=>typeof name === 'string' && name.trim() && Array.from(name).length <= nameLimit))
      State.draftPlayers = s.draftPlayers;
    State.noRepeat = s.noRepeat === true;
    if(['party', 'date'].includes(s.viewMode)) State.viewMode = s.viewMode;
    State.cards.forEach(I18n.migrate);
    // Deleted cards never come up again in a saved game.
    State.cards = State.cards.filter((card, i) => i < State.index || !RETIRED_CARDS.has(card.id));
    for(const store of [State.histories, State.bests]) {
      for(const key of Object.keys(store)){
        store[key] = store[key].filter(entry=>{
          I18n.migrate(entry.card);
          return !window.isHandRaise(entry.card) && !window.isHandRaise(I18n.cardText(entry.card));
        });
      }
    }
    cadence = new AdCadence(saved.cadence);
    if(State.deckKey === 'MIX') removePartyFromSavedMix();
  } catch(error){ console.warn('Saved game could not be restored', error); }
}

function removePartyFromSavedMix(){
  const cards = State.cards;
  if(!cards.some(isPartyCard)) return;

  const positions = [0];
  for(const card of cards) positions.push(positions[positions.length - 1] + Number(!isPartyCard(card)));
  for(const entry of State.histories.MIX || []){
    const original = cards[entry.idx];
    if(original && original.id === entry.card.id && !isPartyCard(original)) entry.idx = positions[entry.idx];
  }
  State.index = positions[State.index];
  cadence.highest = positions[clamp(cadence.highest + 1, 0, cards.length)] - 1;
  State.cards = cards.filter(card => !isPartyCard(card));
}

function showAdCard(){
  if(!window.AndroidApp) {
    window.WebAds?.showBreak({
      before(){ webBreakActive = true; syncPlayClock(); updateButtons(); },
      after(){ webBreakActive = false; syncPlayClock(); updateProgress(); updateButtons(); }
    });
    return;
  }
  adActive = true;
  syncPlayClock();
  const request = ++adRequest;
  el.deck.classList.add('adActive');
  el.progress.textContent = t('ad');
  updateButtons();
  const r = el.deck.getBoundingClientRect();
  window.AndroidApp.showAd(request, r.x, r.y, r.width, r.height);
}
function dismissAd(){
  if(!adActive) return;
  adActive = false;
  syncPlayClock();
  adRequest++;
  window.AndroidApp?.dismissAd();
  el.deck.classList.remove('adActive');
  updateProgress();
}
window.onNativeAdFinished = request => {
  if(request !== adRequest || !adActive) return;
  adActive = false;
  syncPlayClock();
  el.deck.classList.remove('adActive');
  updateProgress(); updateButtons();
};
window.androidBack = () => {
  if(adActive){ dismissAd(); updateButtons(); return true; }
  if(State.viewMode === 'menu') return false;
  leaveGame(); return true;
};
window.setPrivacyOptionsRequired = required => {
  document.getElementById('privacyOptions').hidden = !required;
};
document.getElementById('privacyOptions').addEventListener('click', ()=>window.AndroidApp?.privacyOptions());
new ResizeObserver(()=>{
  fitCards(el.deck);
  if(adActive){
    const r = el.deck.getBoundingClientRect();
    window.AndroidApp.resizeAd(r.x, r.y, r.width, r.height);
  }
}).observe(el.deck);
document.addEventListener('visibilitychange', saveGame);
restoreGame();
noRepeat.checked = State.noRepeat;
I18n.apply();
refreshLanguageLabels();
buildMenu();
if(['Party', 'PartyEveryone'].includes(State.deckKey)){
  State.cards = [];
  State.index = 0;
  State.deckKey = null;
  showScreen('party');
} else if(State.viewMode === 'party'){
  showScreen('party');
} else if(State.cards.length && State.index < State.cards.length){
  if(hasWheel(State.deckKey) && !State.players.length){
    openPlayerSetup(State.deckKey, true);
  } else {
    setDeckTheme(State.deckKey);
    showScreen('game');
    renderStack();
    updateProgress();
  }
} else {
  showScreen(State.viewMode === 'date' ? 'date' : 'menu');
}

// Re-render translated text without changing shuffled cards, position or ad cadence.
function refreshLanguageLabels(){
  el.deckName.textContent = t('deckLabel', {deck:deckTitle(State.deckKey)});
  el.historyName.textContent = t('historyLabel', {deck:deckTitle(State.viewDeckKey)});
  el.bestName.textContent = t('bestLabel', {deck:deckTitle(State.viewDeckKey)});
}
document.getElementById('languageToggle').addEventListener('click', () => {
  cancelTransition();
  I18n.setLanguage(I18n.language === 'et' ? 'en' : 'et');
  refreshLanguageLabels();
  if(State.viewMode === 'setup'){
    el.setupHeading.textContent = deckTitle(setupDeck);
    if(el.playerError.textContent) el.playerError.textContent = t('playerInvalid');
    renderPlayerList();
  }
  buildMenu();
  if(State.viewMode === 'game') { renderStack(); updateProgress(); }
  if(State.viewMode === 'history' || State.viewMode === 'best') { renderViewCard(); updateViewPos(); }
  updateButtons();
  saveGame();
});

// Website offline play: after one visit the service worker serves the cached game.
if('serviceWorker' in navigator && !window.AndroidApp && !navigator.webdriver && location.protocol === 'https:'){
  addEventListener('load', ()=>navigator.serviceWorker.register('sw.js').catch(error=>console.warn('Offline cache unavailable', error)));
}
