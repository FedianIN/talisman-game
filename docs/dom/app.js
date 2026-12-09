(function () {
'use strict';
const $ = s => document.querySelector(s);
const E = window.Engine, HERO = E.HERO, W = E.W;
const COLORS = ['#f87171', '#60a5fa', '#4ade80', '#facc15', '#e879f9'];
const PREFIX = 'zamok-', MAXP = 5;
const net = { role: null, peer: null, conns: [], hostConn: null, me: null, code: '' };
let lobby = [], state = null;
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rnd = n => Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');
function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; }
function status(m) { $('#status').textContent = m; $('#status2').textContent = m; }
const heroImg = (i, px) => '<img src="' + HERO[i].icon + '" alt="" style="border-radius:50%;width:' + px + 'px;height:' + px + 'px">';

/* ---------- лобби: данные ---------- */
function freeHero() { for (let i = 0; i < HERO.length; i++) if (!lobby.some(p => p.hero === i)) return i; return 0; }
function addToLobby(name, owner, want) { lobby.push({ name, owner, hero: (want >= 0 && want < HERO.length && !lobby.some(p => p.hero === want)) ? want : freeHero() }); }

/* ---------- главная ---------- */
let pref = [0, 1, 2];
function renderNames() {
  const n = +$('#cnt').value, box = $('#names'), old = [...box.querySelectorAll('input')].map(i => i.value);
  box.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const wrap = document.createElement('div'); wrap.className = 'pn';
    const inp = document.createElement('input');
    inp.placeholder = 'Имя игрока ' + (i + 1); inp.maxLength = 12; inp.value = old[i] || '';
    wrap.appendChild(inp);
    const lab = document.createElement('div'); lab.className = 'hint'; lab.textContent = 'Выбери героя:'; wrap.appendChild(lab);
    const row = document.createElement('div'); row.className = 'heroes';
    HERO.forEach((h, hi) => {
      const bt = document.createElement('button');
      bt.type = 'button'; bt.className = 'hero' + (pref[i] === hi ? ' sel' : '');
      bt.innerHTML = heroImg(hi, 56) + '<span>' + h.name + '</span>'; bt.title = h.name + ': ' + h.txt;
      bt.disabled = pref.slice(0, n).some((x, j) => j !== i && x === hi);
      bt.onclick = () => { pref[i] = hi; renderNames(); };
      row.appendChild(bt);
    });
    wrap.appendChild(row); box.appendChild(wrap);
  }
}
function getNames() {
  const v = [...$('#names').querySelectorAll('input')].map(i => i.value.trim());
  if (v.some(x => !x)) { status('Впиши имена всех игроков'); return null; }
  return v;
}
const getHeroes = () => pref.slice(0, +$('#cnt').value);
$('#cnt').onchange = renderNames; renderNames();
const q = new URLSearchParams(location.search).get('room');
if (q) $('#code').value = q.toUpperCase().slice(0, 4);

/* ---------- хозяин комнаты ---------- */
$('#create').onclick = () => {
  const names = getNames(); if (!names) return;
  status('Создаём комнату…');
  net.role = 'host'; net.me = 'host';
  (function tryOpen() {
    const code = rnd(4), peer = new Peer(PREFIX + code);
    peer.on('open', () => {
      net.peer = peer; net.code = code;
      lobby = []; const hs = getHeroes(); names.forEach((n, i) => addToLobby(n, 'host', hs[i]));
      peer.on('connection', c => { c.on('data', m => hostMsg(c, m)); c.on('close', () => hostLeft(c)); });
      showLobby();
    });
    peer.on('error', e => { if (e.type === 'unavailable-id') tryOpen(); else status('Ошибка сети: ' + e.type); });
  })();
};
const sendTo = (c, m) => { if (c.open) c.send(m); };
function broadcastLobby() { const m = { k: 'lobby', players: lobby, code: net.code }; net.conns.forEach(c => sendTo(c, m)); renderLobby(); }
function hostMsg(c, m) {
  if (m.k === 'join') {
    if (!net.conns.includes(c)) net.conns.push(c);
    const owner = c.peer;
    if (state) {
      if (state.players.some(p => p.owner === owner)) { E.setOffline(state, owner, false); broadcast(); }
      else sendTo(c, { k: 'err', m: 'Игра уже идёт' });
      return;
    }
    const names = (m.names || []).slice(0, 3).map(n => String(n).slice(0, 12));
    if (!names.length || lobby.filter(p => p.owner !== owner).length + names.length > MAXP) return sendTo(c, { k: 'err', m: 'В комнате нет места (максимум 5 игроков)' });
    lobby = lobby.filter(p => p.owner !== owner); names.forEach((n, i) => addToLobby(n, owner, (m.heroes || [])[i]));
    broadcastLobby();
  } else if (m.k === 'hero') setHero(c.peer, m.idx, m.hero);
  else if (m.k === 'act') hostAct(c.peer, m.a);
}
function setHero(owner, idx, hero) {
  if (state) return;
  const p = lobby[idx];
  if (!p || !(p.owner === owner || (owner === 'host' && p.owner === 'bot')) || !(hero >= 0 && hero < HERO.length) || lobby.some(x => x.hero === hero)) return;
  p.hero = hero; broadcastLobby();
}
function hostLeft(c) {
  net.conns = net.conns.filter(x => x !== c);
  if (!state) { lobby = lobby.filter(p => p.owner !== c.peer); broadcastLobby(); }
  else { E.setOffline(state, c.peer, true); broadcast(); }
}
function hostAct(owner, a) {
  if (!state) return;
  if (a.t === 'restart') { if (owner === 'host' && state.phase === 'over') startGame(); return; }
  if (E.act(state, owner, a)) return;
  broadcast();
}
function startGame() {
  state = E.newGame(lobby.map(p => ({ name: p.name, owner: p.owner, hero: p.hero })));
  broadcast();
}
function broadcast() {
  state.ver++;
  net.conns.forEach(c => sendTo(c, { k: 'state', s: state }));
  render();
  state.fx = null;
  botSchedule();
}
/* ---------- компьютерные игроки (думает хозяин комнаты) ---------- */
let botTimer = null;
function botSchedule() {
  clearTimeout(botTimer);
  if (!state || state.phase === 'over' || net.role !== 'host') return;
  const p = actorOf(state);
  if (p.owner !== 'bot') return;
  const ver = state.ver, ms = state.phase === 'battle' || state.phase === 'ack' ? 1500 : 1000;
  botTimer = setTimeout(() => {
    if (!state || state.ver !== ver) return;
    const a = Bot.decide(state);
    if (!a || E.act(state, 'bot', a)) E.testing.endTurn(state);
    broadcast();
  }, ms);
}

/* ---------- выход ---------- */
function leave() { try { net.peer && net.peer.destroy(); } catch (e) {} location.href = location.pathname; }
$('#backLobby').onclick = () => { if (confirm(net.role === 'host' ? 'Закрыть комнату и вернуться в начало? Остальные игроки будут отключены.' : 'Выйти из комнаты и вернуться в начало?')) leave(); };
$('#backGame').onclick = () => { if (confirm(net.role === 'host' ? 'Прервать игру и вернуться в начало? Игра закончится для всех.' : 'Выйти из игры в начало?')) leave(); };

/* ---------- лобби ---------- */
function showLobby() {
  show('lobby'); $('#lobbyCode').textContent = net.code;
  $('#lobbyLink').textContent = 'Ссылка для входа: ' + location.origin + location.pathname + '?room=' + net.code;
  $('#hostCtl').hidden = net.role !== 'host'; $('#clientWait').hidden = net.role === 'host';
  renderLobby();
}
function renderLobby() {
  const ul = $('#lobbyList'); ul.innerHTML = '';
  lobby.forEach((p, i) => {
    const li = document.createElement('li');
    li.textContent = p.name + (p.owner === 'bot' ? ' (компьютер)' : p.owner === net.me ? ' (этот компьютер)' : '');
    li.insertAdjacentHTML('afterbegin', heroImg(p.hero, 34) + ' ');
    if (p.owner === 'bot' && net.role === 'host') {
      const x = document.createElement('button'); x.textContent = 'Убрать'; x.className = 'alt'; x.style.cssText = 'float:right;padding:2px 10px;font-size:14px';
      x.onclick = () => { lobby.splice(i, 1); broadcastLobby(); }; li.appendChild(x);
    }
    if (p.owner === net.me || (net.role === 'host' && p.owner === 'bot')) {
      const row = document.createElement('div'); row.className = 'heroes';
      HERO.forEach((h, hi) => {
        const b = document.createElement('button');
        b.innerHTML = heroImg(hi, 56) + '<span>' + h.name + '</span>'; b.className = 'hero' + (hi === p.hero ? ' sel' : ''); b.title = h.txt;
        b.disabled = hi !== p.hero && lobby.some(x => x.hero === hi);
        b.onclick = () => { if (net.role === 'host') setHero('host', i, hi); else if (net.hostConn) net.hostConn.send({ k: 'hero', idx: i, hero: hi }); };
        row.appendChild(b);
      });
      li.appendChild(row);
    }
    ul.appendChild(li);
  });
  const ab = $('#addBot'); ab.disabled = lobby.length >= MAXP; ab.style.opacity = lobby.length >= MAXP ? .5 : 1;
  const b = $('#start'); b.disabled = lobby.length < 2; b.style.opacity = lobby.length < 2 ? .5 : 1;
  b.textContent = lobby.length < 2 ? 'Нужно минимум 2 игрока' : 'Начать игру';
}
const BOT_NAMES = ['Робот', 'Гном', 'Дракончик', 'Скелетик', 'Крыска'];
$('#addBot').onclick = () => {
  if (lobby.length >= MAXP) return;
  addToLobby(BOT_NAMES[lobby.filter(p => p.owner === 'bot').length % BOT_NAMES.length], 'bot'); broadcastLobby();
};
$('#start').onclick = () => { if (lobby.length >= 2) startGame(); };

/* ---------- гость ---------- */
$('#join').onclick = () => {
  const names = getNames(); if (!names) return;
  const code = $('#code').value.trim().toUpperCase();
  if (code.length !== 4) return status('Впиши код из 4 букв');
  status('Подключаемся…');
  net.role = 'client';
  const id = sessionStorage.getItem('zamok_cid') || ('zamokc-' + rnd(10));
  sessionStorage.setItem('zamok_cid', id);
  const connect = pid => {
    const peer = pid ? new Peer(pid) : new Peer();
    const timer = setTimeout(() => status('Не удалось подключиться. Проверь код и попробуй ещё раз.'), 15000);
    peer.on('open', myid => {
      net.peer = peer; net.me = myid; net.code = code;
      const c = peer.connect(PREFIX + code, { reliable: true });
      net.hostConn = c;
      c.on('open', () => { clearTimeout(timer); c.send({ k: 'join', names, heroes: getHeroes() }); });
      c.on('data', clientMsg);
      c.on('close', () => { status('Связь с комнатой потеряна. Обнови страницу и войди снова.'); if (state) $('#abody').innerHTML = '<div class="msg">Связь потеряна. Обнови страницу (F5) и войди тем же кодом.</div>'; });
    });
    peer.on('error', e => {
      clearTimeout(timer);
      if (e.type === 'unavailable-id') { peer.destroy(); connect(null); }
      else if (e.type === 'peer-unavailable') status('Комната с таким кодом не найдена');
      else status('Ошибка сети: ' + e.type);
    });
  };
  connect(id);
};
function clientMsg(m) {
  if (m.k === 'lobby') { lobby = m.players; net.code = m.code; if (!state) showLobby(); }
  else if (m.k === 'state') { state = m.s; render(); }
  else if (m.k === 'err') { status(m.m); alert(m.m); }
}
function dispatch(a) {
  if (net.role === 'host') hostAct('host', a);
  else if (net.hostConn && net.hostConn.open) net.hostConn.send({ k: 'act', a });
}

/* ---------- вертушка ---------- */
const COL = { d: '#fff3c4', sword: '#ffb74d', aim: '#90caf9', teeth: '#ef9a9a', run: '#a5d6a7' };
const GLYPH = {
  sword: '<path d="M-9,-10L9,10M9,-10L-9,10M-11,-6l5,-5M11,-6l-5,-5" stroke="#2a1a00" stroke-width="3" fill="none" stroke-linecap="round"/>',
  aim: '<circle r="8" fill="none" stroke="#0d3b66" stroke-width="3"/><path d="M-13,0H13M0,-13V13" stroke="#0d3b66" stroke-width="2.5"/>',
  teeth: '<path d="M-11,-5L-5.5,7L0,-5L5.5,7L11,-5" fill="#fff" stroke="#a31515" stroke-width="3" stroke-linejoin="round"/>',
  run: '<circle cx="2" cy="-10" r="3.6" fill="#1b5e20"/><path d="M2,-5L-1,3L-7,10M-1,3L5,6L5,12M2,-4L8,-1M2,-4L-5,-3" stroke="#1b5e20" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
};
const SPINTXT = { sword: 'Шпаги', aim: 'Прицел', teeth: 'Зубы!', run: 'Бегущий человечек' };
function buildWheel() {
  const pt = (r, a) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)].map(x => x.toFixed(1)).join(',');
  let g = '';
  E.WHEEL.forEach((k, i) => {
    const a0 = i * 22.5 - 11.25, a1 = a0 + 22.5, kind = k[0] === 'd' ? 'd' : k;
    g += '<path d="M100,100L' + pt(95, a0) + 'A95,95 0 0 1 ' + pt(95, a1) + 'Z" fill="' + COL[kind] + '" stroke="#5a4a1a" stroke-width="1.5"/>';
    g += '<g transform="translate(100,100) rotate(' + i * 22.5 + ') translate(0,-68)">' +
      (kind === 'd' ? '<text text-anchor="middle" dominant-baseline="central" font-size="24" font-weight="800" fill="#2a1a00">' + k.slice(1) + '</text>' : GLYPH[kind]) + '</g>';
  });
  return '<div id="ptr"></div><svg id="wheel" viewBox="0 0 200 200"><g id="wheelg">' + g + '</g><circle cx="100" cy="100" r="97" fill="none" stroke="#f5c542" stroke-width="5"/><circle cx="100" cy="100" r="13" fill="#2a2250" stroke="#f5c542" stroke-width="3"/></svg>';
}
$('#action').innerHTML = '<div id="wheelbox">' + buildWheel() + '</div><div class="spinres" id="spinres"></div><div id="abody"></div>';
let rot = 0, lastSpin = 0;
function spinWheel(sp) {
  if (!sp || sp.id === lastSpin) return;
  lastSpin = sp.id;
  const target = -(sp.idx * 22.5), cur = ((rot % 360) + 360) % 360;
  rot += 1080 + ((target - cur) % 360 + 360) % 360;
  $('#wheelg').style.transform = 'rotate(' + rot + 'deg)';
  $('#spinres').textContent = sp.k[0] === 'd' ? 'Выпало: ' + sp.k.slice(1) : SPINTXT[sp.k];
  sfx('roll');
}

/* ---------- отрисовка ---------- */
const actorOf = s => s.battle ? s.players[s.battle.pid] : s.players[s.turn];
const KIND = { '.': 'yard', r: 'room', '#': 'wall', D: 'door', W: 'win', S: 'start', T: 'car' };
const WHAT = { potion: 'Зелье', planks: 'Баррикада', key: 'Ключ', crystal: 'Кристалл' };
let lastFxVer = 0, ovKey = '';
function render() {
  const s = state; if (!s) return;
  show('game');
  const act = actorOf(s), mine = act.owner === net.me && s.phase !== 'over';
  renderBoard(s, mine);
  renderPlayers(s, act);
  spinWheel(s.spin);
  renderAction(s, act, mine);
  renderOverlay(s, act, mine);
  $('#log').innerHTML = s.log.slice().reverse().map(t => '<div>' + esc(t) + '</div>').join('');
  if (s.fx && s.ver !== lastFxVer) { lastFxVer = s.ver; playFx(s.fx); }
}
function eligibleMon(s, m) { return s.mons.length < 2 || m.id !== s.lastMon; }
function renderBoard(s, mine) {
  let h = '';
  const hl = new Set();
  if (mine && s.opts && (s.phase === 'move' || s.phase === 'gmove')) Object.keys(s.opts).forEach(k => hl.add(+k));
  if (mine && s.phase === 'groll') s.mons.filter(m => eligibleMon(s, m)).forEach(m => hl.add(m.cell));
  const me = s.phase !== 'over' ? actorOf(s) : null;
  for (let i = 0; i < E.N; i++) {
    const k = E.kindAt(i), cls = ['cl', KIND[k]];
    if (k === 'T') cls.push(i === 10 ? 'l' : 'r');
    if (E.isPath(i)) cls.push('path');
    if (hl.has(i)) cls.push('hl');
    let inner = '', title = '';
    if (s.decor && s.decor[i] && !s.down[i]) inner += '<div class="dec ' + s.decor[i] + '" style="background-image:url(img/' + (s.decor[i] === 'rug' ? 'd_rug' : 'd_' + s.decor[i]) + '.png?v=20261209f)"></div>';
    if (s.down[i]) inner += '<div class="cd" style="background-image:url(img/' + ['o_chest', 'o_crate', 'o_barrel', 'o_pot', 'o_chest2'][s.down[i].v | 0] + '.png?v=20261209f)"></div>';
    if (s.boards.includes(i)) inner += '<div class="brd"></div>';
    const m = s.mons.find(x => x.cell === i);
    if (m) { const d = E.MON[m.k]; inner += '<div class="mon' + (d.boss ? ' boss' : '') + (s.gsel === m.id ? ' sel' : '') + '" style="background-image:url(' + d.art + ')"></div>'; title = d.name; }
    if (s.piles[i]) inner += '<div class="pile"></div>';
    const ps = s.players.filter(p => p.alive && p.cell === i);
    if (ps.length) inner += '<div class="toks' + (ps.length > 1 ? ' many' : '') + '">' + ps.map(p => '<div class="tok' + (me && p === me && s.phase !== 'groll' ? ' me' : '') + '" style="--c:' + COLORS[p.id] + ';background-image:url(' + HERO[p.hero].icon + ')" title="' + esc(p.name) + '"></div>').join('') + '</div>';
    if (k === 'S') title = 'Сломанная повозка: старт'; if (k === 'T') title = 'Врата Башни: финиш';
    if (s.down[i]) title = 'Закрытая карта';
    if (s.piles[i]) title += (title ? ', ' : '') + 'здесь лежат вещи';
    h += '<div class="' + cls.join(' ') + '" data-i="' + i + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + inner + '</div>';
  }
  $('#board').innerHTML = h;
}
$('#board').addEventListener('click', e => {
  const c = e.target.closest('.cl'); if (!c || !state) return;
  const s = state, i = +c.dataset.i, act = actorOf(s);
  if (act.owner !== net.me) return;
  if (s.phase === 'move' && s.opts && String(i) in s.opts) dispatch({ t: 'move', dest: i });
  else if (s.phase === 'gmove' && s.opts && String(i) in s.opts) dispatch({ t: 'gmove', dest: i });
  else if (s.phase === 'groll') { const m = s.mons.find(x => x.cell === i); if (m && eligibleMon(s, m)) dispatch({ t: 'gspin', m: m.id }); }
});
function hearts(n) { return n > 10 ? '<img src="img/s_heart.svg" alt=""> ×' + n : '<img src="img/s_heart.svg" alt="">'.repeat(Math.max(0, n)); }
function chip(art, txt) { return '<span class="chip"><i style="background-image:url(' + art + ')"></i>' + txt + '</span>'; }
function renderPlayers(s, act) {
  $('#players').innerHTML = s.players.map(p => {
    const hd = HERO[p.hero];
    let chips = '';
    if (p.alive) {
      p.w.forEach(k => chips += chip(E.WEAPON[k].art, E.WEAPON[k].name));
      if (p.potions) chips += chip(E.ITEM.potion.art, 'Зелье ×' + p.potions);
      if (p.planks) chips += chip(E.ITEM.planks.art, 'Баррикада ×' + p.planks);
      if (p.key) chips += chip(E.ITEM.key.art, 'Ключ');
      if (p.crystal) chips += chip(E.ITEM.crystal.art, 'Кристалл');
      p.back.forEach(k => chips += chip(HERO[k].icon, 'друг: ' + HERO[k].name));
    }
    return '<div class="pl' + (p === act && s.phase !== 'over' ? ' cur' : '') + (p.alive ? '' : ' ghost') + '" style="--c:' + COLORS[p.id] + '">' +
      '<div class="ic2" data-hero="' + p.hero + '" style="background-image:url(' + hd.icon + ')" title="Нажми, чтобы рассмотреть героя"></div>' +
      '<div class="nm">' + esc(p.name) + ' · ' + hd.name + (p.owner === 'bot' ? ' (компьютер)' : p.owner === net.me ? ' (ты)' : '') + (s.offline.includes(p.owner) ? ' (не в сети)' : '') + '</div>' +
      '<div class="st">' + (p.alive ? '<span class="hearts">' + hearts(p.hearts) + '</span><div class="chips">' + chips + '</div>' : 'Дух замка: играет за монстров') + '</div></div>';
  }).join('');
}
const btn = (label, a, cls) => '<button class="' + (cls || '') + '" data-a="' + esc(JSON.stringify(a)) + '">' + label + '</button>';
function renderAction(s, act, mine) {
  let h = '';
  if (s.phase === 'over') {
    h += '<div class="win">' + (s.winners.length ? 'Победа!<br>' + s.winners.map(i => esc(s.players[i].name)).join(', ') + ' открыл(и) Врата Башни.' : 'Все герои съедены.<br>Монстры победили!') + '</div>';
    h += net.role === 'host' ? '<div class="btns">' + btn('Сыграть ещё раз', { t: 'restart' }, 'big') + '</div>' : '<div class="wait">Хозяин комнаты может начать новую игру.</div>';
    $('#abody').innerHTML = h; return;
  }
  h += '<div class="turn">' + esc(act.name) + ' · ' + HERO[act.hero].name + (mine ? ' — твой ход!' : '') + '</div>';
  h += '<div class="msg">' + esc(s.msg) + '</div>';
  if (mine) {
    const bs = [];
    const adjB = E.nbrs(act.cell).filter(c => s.boards.includes(c));
    switch (s.phase) {
      case 'roll':
        bs.push(btn('Крутить вертушку', { t: 'spin' }, 'big'));
        bs.push(btn('Остаться на месте', { t: 'stay' }, 'alt'));
        if (E.canDrive(s, act)) bs.push(btn('Уехать через Врата Башни!', { t: 'drive' }, 'big'));
        adjB.forEach(c => {
          if (act.w.includes('fireball')) bs.push(btn('Пробить баррикаду огненным шаром', { t: 'break', cell: c, how: 'fireball' }, 'alt'));
          if (E.hasMelee(act) || E.hasRanged(act)) bs.push(btn('Пробить баррикаду оружием (вертушка)', { t: 'break', cell: c, how: 'spin' }, 'alt'));
        });
        break;
      case 'move': h += '<div class="msg"><b>Нажми на подсвеченную клетку на поле.</b></div>'; if (!s.battle) bs.push(btn('Остаться на месте', { t: 'stay' }, 'alt')); break;
      case 'flee': bs.push(btn('Крутить вертушку: бежим!', { t: 'spin' }, 'big')); break;
      case 'end': {
        s.passed.filter(c => E.nbrs(act.cell).includes(c) && 'DW'.includes(E.kindAt(c)) && !s.boards.includes(c) && act.planks > 0 && !s.mons.some(m => m.cell === c) && !s.players.some(p => p.alive && p.cell === c))
          .forEach(c => bs.push(btn('Закрыть баррикадой ' + (E.kindAt(c) === 'D' ? 'дверь' : 'окно'), { t: 'board', cell: c }, 'alt')));
        if (E.canDrive(s, act)) bs.push(btn('Уехать через Врата Башни!', { t: 'drive' }, 'big'));
        if (act.potions) bs.push(btn('Выпить зелье', { t: 'heal' }, 'alt sm'));
        const near = s.players.filter(p => p !== act && p.alive && (E.nbrs(act.cell).includes(p.cell) || (p.cell === act.cell && E.isShared(p.cell))));
        near.forEach(p => {
          const items = [];
          if (act.key) items.push(['key', 'Ключ']); if (act.crystal) items.push(['crystal', 'Кристалл']);
          if (act.potions) items.push(['potion', 'Зелье']); if (act.planks) items.push(['planks', 'Баррикада']);
          act.w.forEach(k => items.push(['w:' + k, E.WEAPON[k].name]));
          if (items.length) h += '<div class="hint">Передать игроку ' + esc(p.name) + ':</div><div class="opt">' + items.map(([w, n]) => btn(n, { t: 'give', to: p.id, what: w }, 'alt sm')).join('') + '</div>';
        });
        bs.push(btn('Закончить ход', { t: 'done' }, 'big'));
        break;
      }
      case 'groll': {
        h += '<div class="msg"><b>Ты дух замка. Нажми на открытого монстра на поле (подсвечены), чтобы походить им.</b></div>';
        s.mons.forEach(m => E.nbrs(m.cell).filter(c => s.boards.includes(c)).forEach(c => { if (eligibleMon(s, m)) bs.push(btn('Ломать баррикаду: ' + E.MON[m.k].name, { t: 'gbreak', m: m.id, cell: c }, 'alt')); }));
        bs.push(btn('Пропустить ход', { t: 'gstay' }, 'alt'));
        break;
      }
      case 'gmove': h += '<div class="msg"><b>Нажми на подсвеченную клетку.</b></div>'; bs.push(btn('Пропустить ход', { t: 'gstay' }, 'alt')); break;
      case 'ack': case 'battle': h += '<div class="msg">Смотри на карту в центре экрана.</div>'; break;
    }
    h += '<div class="btns">' + bs.join('') + '</div>';
  } else h += '<div class="wait">Ждём: ходит ' + esc(act.name) + '…</div>';
  $('#abody').innerHTML = h;
}
for (const sel of ['#abody', '#cardov']) $(sel).addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b) dispatch(JSON.parse(b.dataset.a));
});

/* ---------- карты ---------- */
function gc(cls, art, kind, name, txt) {
  return '<div class="gc ' + cls + '"><img src="' + art + '" alt=""><div class="gk">' + kind + '</div><div class="gn">' + esc(name) + '</div><div class="gt">' + esc(txt) + '</div></div>';
}
function shownCard(c) {
  if (c.t === 'w') { const d = E.WEAPON[c.k]; return gc('w', d.art, 'Оружие', d.name, d.txt); }
  if (c.t === 'i') { const d = E.ITEM[c.k]; return gc('i', d.art, 'Вещь', d.name, d.txt); }
  const d = HERO[c.k]; return gc('h', d.art, 'Спасённый друг', d.name, 'Друг лежит в рюкзаке и заменит тебя, когда съедят. ' + d.txt);
}
function renderOverlay(s, act, mine) {
  const ov = $('#cardov');
  let key = '', cards = '', body = '';
  if (s.phase === 'ack' && s.shown) {
    key = 'ack' + s.ver; cards = shownCard(s.shown);
    body = '<div class="turn">' + esc(act.name) + ' нашёл карту!</div>' + (mine ? '<div class="btns">' + btn('Забрать', { t: 'ok' }, 'big') + '</div>' : '<div class="wait">Ждём…</div>');
  } else if (s.phase === 'battle' && s.battle) {
    const m = s.mons.find(x => x.id === s.battle.foe), d = E.MON[m.k], hd = HERO[act.hero];
    key = 'b' + m.id + '-' + act.id + '-' + act.hero;
    cards = gc(d.boss ? 'boss' : 'mon', d.art, d.boss ? 'БОСС' : 'Монстр', d.name, d.txt) + gc('h', hd.art, 'Герой', act.name + ' · ' + hd.name, hd.txt);
    const bs = [];
    if (mine) {
      bs.push(btn('Крутить вертушку', { t: 'fight' }, 'big'));
      if (act.w.includes('fireball') && !d.boss) bs.push(btn('Применить Огненный шар', { t: 'fireball' }, 'alt'));
      if (act.w.includes('msword') && d.boss) bs.push(btn('Применить Волшебный Меч', { t: 'msword' }, 'alt'));
      if (act.potions) bs.push(btn('Выпить зелье', { t: 'heal' }, 'alt'));
    }
    body = '<div class="turn">Бой! ' + esc(act.name) + ' против ' + d.name + '</div><div class="hearts">' + hearts(act.hearts) + '</div><div class="msg">' + esc(s.msg) + '</div>' +
      (mine ? '<div class="btns">' + bs.join('') + '</div>' : '<div class="wait">Ждём…</div>');
  }
  if (!key) { ov.hidden = true; ov.innerHTML = ''; ovKey = ''; return; }
  if (key !== ovKey) { ov.innerHTML = '<div class="cwrap"><div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center">' + cards + '</div><div class="cbody"></div></div>'; ovKey = key; }
  ov.querySelector('.cbody').innerHTML = body; ov.hidden = false;
}
document.addEventListener('click', e => {
  const hb = e.target.closest('[data-hero]'), ov = $('#heroov');
  if (hb) { const d = HERO[+hb.dataset.hero]; ov.innerHTML = gc('h', d.art, 'Герой', d.name, d.txt + ' Жизней в начале: ' + d.hp + '.'); ov.hidden = false; }
  else if (!ov.hidden) ov.hidden = true;
});

/* ---------- звук и эффекты ---------- */
let mute = localStorage.getItem('zamok_mute') === '1';
function paintSnd() { $('#sndBtn').textContent = mute ? 'Звук выкл' : 'Звук'; }
$('#sndBtn').onclick = () => { mute = !mute; localStorage.setItem('zamok_mute', mute ? '1' : '0'); paintSnd(); };
paintSnd();
function sfx(k) {
  if (mute) return;
  try {
    sfx.ctx = sfx.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const a = sfx.ctx; if (a.state === 'suspended') a.resume();
    const t = a.currentTime;
    const n = (f, d, off, ty, v) => { const o = a.createOscillator(), g = a.createGain(); o.type = ty || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(v || .1, t + off); g.gain.exponentialRampToValueAtTime(.001, t + off + d);
      o.connect(g); g.connect(a.destination); o.start(t + off); o.stop(t + off + d + .02); };
    if (k === 'roll') for (let i = 0; i < 9; i++) n(250 + Math.random() * 350, .05, i * .1, 'square', .04);
    else if (k === 'win' || k === 'heal') [523, 659, 784, 1047].forEach((f, i) => n(f, .24, i * .09, 'triangle', .13));
    else if (k === 'lose') [330, 262, 196].forEach((f, i) => n(f, .3, i * .15, 'sawtooth', .07));
  } catch (e) { }
}
const STAMP = { win: 'ПОБЕДА!', lose: 'УКУС!', heal: 'ЖИЗНЬ +' };
function playFx(k) {
  const d = document.createElement('div'); d.className = 'fxflash ' + k; document.body.appendChild(d);
  const t = document.createElement('div'); t.className = 'stamp2 ' + k; t.textContent = STAMP[k]; document.body.appendChild(t);
  setTimeout(() => { d.remove(); t.remove(); }, 1500);
  setTimeout(() => sfx(k), 700);
}

/* ---------- правила с картинками ---------- */
function rulesHtml() {
  const th = (img, name, note, cls) => '<div class="th ' + (cls || '') + '"><img src="' + img + '" alt=""><b>' + name + '</b>' + (note ? '<br>' + note : '') + '</div>';
  const gl = (k, name, note) => '<div class="th"><div class="gl"><svg viewBox="-16 -16 32 32">' + GLYPH[k] + '</svg></div><b>' + name + '</b><br>' + note + '</div>';
  const M = E.MON, Wp = E.WEAPON, I = E.ITEM;
  return '' +
  '<h4>Цель игры</h4><p>Замок полон монстров. Найдите <b>Ключ</b> и <b>Кристалл силы</b> и принесите их к <b>Вратам Башни</b> (справа вверху). Потом нажмите «Уехать» и победите! Предметы могут нести разные игроки, главное, чтобы оба оказались на клетках Врат.</p>' +
  '<div class="row">' + th('img/c_key.jpg', 'Ключ', '') + '<div class="arrow">+</div>' + th('img/c_crystal.jpg', 'Кристалл', '') + '<div class="arrow">→</div>' + th('img/t_gate_l.jpg', 'Врата', 'победа!', 'tl') + th('img/t_gate_r.jpg', '', '', 'tl') + '</div>' +
  '<h4>Твой ход</h4><p>Крути вертушку: цифра показывает, на сколько клеток можно пойти (можно меньше). Ходить можно только по прямой, не по диагонали. Через стены не пройти: заходи в <b>двери</b> и <b>окна</b>. Стоять на одной клетке с другим игроком нельзя, но проходить через друга можно.</p>' +
  '<div class="row">' + th('img/t_door.jpg', 'Дверь', '', 'tl') + th('img/t_window.jpg', 'Окно', '', 'tl') + th('img/t_wall.jpg', 'Стена', 'не пройти', 'tl') + '<div class="th rd"><img src="img/o_chest.png" alt="" style="border:0;border-radius:0;object-fit:contain"><b>Сундук, ящик, бочка</b><br>там карта: остановись и открой</div></div>' +
  '<h4>Вертушка</h4><div class="row">' + gl('sword', 'Шпаги', 'бьёт холодное оружие') + gl('aim', 'Прицел', 'стреляет дальнее оружие') + gl('teeth', 'Зубы', 'тебя укусили: −1 жизнь') + gl('run', 'Бегущий', 'ты убежал от монстра') + '</div>' +
  '<p>На ходу нужна цифра, в бою не цифра. Если выпало не то, вертушку крутят снова.</p>' +
  '<h4>Бой</h4><p>Открыл монстра — он сразу нападает! Крути вертушку, пока не победишь, не убежишь или тебя не съедят. У каждого монстра одна жизнь.</p>' +
  '<div class="box"><b>Шпаги</b> убивают, если у тебя холодное оружие:</div><div class="row">' + ['dagger', 'axe', 'crossbow'].map(k => th(Wp[k].art, Wp[k].name, '')).join('') + '</div>' +
  '<div class="box"><b>Прицел</b> убивает, если у тебя дальнее оружие:</div><div class="row">' + ['bow', 'staff', 'wand'].map(k => th(Wp[k].art, Wp[k].name, '')).join('') + '</div>' +
  '<div class="box">Особые карты:</div><div class="row">' + th(Wp.fireball.art, 'Огненный шар', 'убивает любого монстра, кроме Огра') + th(Wp.msword.art, 'Волшебный Меч', 'убивает только Огра') + '</div>' +
  '<h4>Монстры</h4><div class="row">' + ['skeleton', 'goblin', 'rat'].map(k => th(M[k].art, M[k].name, 'ходит на 1 меньше')).join('') + th(M.wolf.art, M.wolf.name, 'ходит на 1 больше') + th(M.spider.art, M.spider.name, 'ходит как выпало') + th(M.ogre.art, M.ogre.name, 'БОСС') + '</div>' +
  '<h4>Вещи</h4><div class="row">' + th(I.potion.art, 'Зелье', '+1 жизнь (у Феи +2)') + th(I.planks.art, 'Баррикада', 'закрывает дверь или окно') + '</div>' +
  '<p>Баррикаду ставят на дверь или окно, через которые ты прошёл. Пробить её можно оружием по вертушке или огненным шаром, встав рядом.</p>' +
  '<h4>Если тебя съели</h4><p>Твои вещи остаются на этой клетке: любой игрок может их подобрать, а монстр может их охранять. Ты не выбываешь: играешь за <b>монстров</b>, двигаешь открытых монстров и нападаешь на живых героев.</p>' +
  '<h4>Герои</h4><div class="row">' + HERO.map(d => th(d.art, d.name, d.txt)).join('') + '</div>' +
  '<p>Если игроков меньше пяти, в замке спрятаны жетоны героев. Найденный друг заменит тебя, когда тебя съедят. В конце хода, стоя рядом, можно передавать вещи друг другу.</p>';
}
$('#rulesBody').innerHTML = rulesHtml(); $('#rulesBody2').innerHTML = rulesHtml();
})();
