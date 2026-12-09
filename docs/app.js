(function () {
'use strict';
const $ = s => document.querySelector(s);
const HEROES = [['🧙', '#a78bfa'], ['🧝', '#4ade80'], ['🤴', '#60a5fa'], ['🧚', '#f87171'],
  ['🦸', '#fb923c'], ['🧛', '#e879f9'], ['🐱', '#facc15'], ['🦊', '#2dd4bf']];
window.HERO_EMOJI = HEROES.map(h => h[0]);
function freeHero() { for (let i = 0; i < HEROES.length; i++) if (!lobby.some(p => p.hero === i)) return i; return 0; }
function addToLobby(name, owner, want) { lobby.push({ name, owner, hero: (want >= 0 && want < HEROES.length && !lobby.some(p => p.hero === want)) ? want : freeHero() }); }
const PREFIX = 'tlsm-';
const net = { role: null, peer: null, conns: [], hostConn: null, me: null, code: '' };
let lobby = [];
let state = null;
let boardBuilt = false;

function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; }
function status(m) { $('#status').textContent = m; $('#status2').textContent = m; }
const rnd = n => Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random() * 24)]).join('');

/* ---------- home ---------- */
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
    HEROES.forEach((h, hi) => {
      const bt = document.createElement('button');
      bt.type = 'button'; bt.className = 'hero' + (pref[i] === hi ? ' sel' : '');
      bt.innerHTML = Art.hero(hi, '92px') + '<span>' + Art.HEROES[hi].name + '</span>';
      bt.title = Art.HEROES[hi].title + ': ' + Art.HEROES[hi].motto;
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
function getHeroes() { return pref.slice(0, +$('#cnt').value); }
$('#cnt').onchange = renderNames; renderNames();
const q = new URLSearchParams(location.search).get('room');
if (q) $('#code').value = q.toUpperCase().slice(0, 4);

/* ---------- host ---------- */
$('#create').onclick = () => {
  const names = getNames(); if (!names) return;
  status('Создаём комнату…');
  net.role = 'host'; net.me = 'host';
  (function tryOpen() {
    const code = rnd(4), peer = new Peer(PREFIX + code);
    peer.on('open', () => {
      net.peer = peer; net.code = code;
      lobby = []; const hs = getHeroes(); names.forEach((n, i) => addToLobby(n, 'host', hs[i]));
      peer.on('connection', c => {
        c.on('data', m => hostMsg(c, m));
        c.on('close', () => hostLeft(c));
      });
      showLobby();
    });
    peer.on('error', e => { if (e.type === 'unavailable-id') tryOpen(); else status('Ошибка сети: ' + e.type); });
  })();
};

function sendTo(c, m) { if (c.open) c.send(m); }
function broadcastLobby() {
  const m = { k: 'lobby', players: lobby, code: net.code };
  net.conns.forEach(c => sendTo(c, m)); renderLobby();
}
function hostMsg(c, m) {
  if (m.k === 'join') {
    if (!net.conns.includes(c)) net.conns.push(c);
    const owner = c.peer;
    if (state) {
      if (state.players.some(p => p.owner === owner)) { Engine.setOffline(state, owner, false); broadcast(); }
      else sendTo(c, { k: 'err', m: 'Игра уже идёт' });
      return;
    }
    const names = (m.names || []).slice(0, 3).map(n => String(n).slice(0, 12));
    if (!names.length || lobby.length + names.length > 4) return sendTo(c, { k: 'err', m: 'В комнате нет места (максимум 4 игрока)' });
    lobby = lobby.filter(p => p.owner !== owner); names.forEach((n, i) => addToLobby(n, owner, (m.heroes || [])[i]));
    broadcastLobby();
  } else if (m.k === 'hero') {
    setHero(c.peer, m.idx, m.hero);
  } else if (m.k === 'act') {
    hostAct(c.peer, m.a);
  }
}
function setHero(owner, idx, hero) {
  if (state) return;
  const p = lobby[idx];
  if (!p || !(p.owner === owner || (owner === 'host' && p.owner === 'bot'))) return;
  if (!(hero >= 0 && hero < HEROES.length) || lobby.some(q => q.hero === hero)) return;
  p.hero = hero; broadcastLobby();
}
function hostLeft(c) {
  net.conns = net.conns.filter(x => x !== c);
  if (!state) { lobby = lobby.filter(p => p.owner !== c.peer); broadcastLobby(); }
  else { Engine.setOffline(state, c.peer, true); broadcast(); }
}
function hostAct(owner, a) {
  if (!state) return;
  if (a.t === 'restart') { if (owner === 'host' && state.phase === 'over') startGame(); return; }
  if (Engine.act(state, owner, a)) return;
  broadcast();
}
function startGame() {
  const list = lobby.map((p, i) => ({ name: p.name, owner: p.owner, emoji: HEROES[p.hero][0], color: HEROES[p.hero][1] }));
  state = Engine.newGame(list, +$('#goal').value);
  broadcast();
}
function broadcast() {
  state.ver++;
  net.conns.forEach(c => sendTo(c, { k: 'state', s: state }));
  render();
  botSchedule();
}

/* ---------- computer players ---------- */
const BOT_NAMES = ['Робот', 'Гном', 'Дракончик'];
let botTimer = null;
function botSchedule() {
  clearTimeout(botTimer);
  if (!state || state.phase === 'over') return;
  const p = state.players[state.turn];
  if (p.owner !== 'bot') return;
  const ver = state.ver;
  botTimer = setTimeout(() => { if (state.ver === ver) botMove(p); }, state.phase === 'ack' ? 2200 : 1300);
}
function distTower(n) { return n >= 24 ? 27 - n : Math.min(n, 24 - n) + 4; }
function botMove(p) {
  const s = state; let a;
  switch (s.phase) {
    case 'roll': case 'battle': a = { t: 'roll' }; break;
    case 'review': {
      let bad;
      if (s.purpose === 'battle') bad = s.die + p.power < s.card.str && s.die + p.power >= s.card.str - 4 && s.die <= 3;
      else bad = s.die <= 2;
      a = p.luck && bad ? { t: 'luck' } : { t: 'accept' }; break;
    }
    case 'choose': {
      const keys = Object.keys(s.opts).map(Number);
      let pick;
      if (p.crystals >= s.goal) pick = keys.reduce((b, k) => distTower(k) < distTower(b) ? k : b);
      else {
        const shop = p.coins >= 3 && keys.find(k => Engine.cellType(k) === 'shop');
        const clinic = p.hearts <= 1 && keys.find(k => Engine.cellType(k) === 'clinic');
        pick = shop !== undefined && shop !== false ? shop : (clinic !== undefined && clinic !== false ? clinic : keys[Math.floor(Math.random() * keys.length)]);
      }
      a = { t: 'move', dest: pick }; break;
    }
    case 'shop': a = { t: 'buy' }; break;
    case 'ack': a = { t: 'ok' }; break;
    default: return;
  }
  if (!Engine.act(s, 'bot', a)) broadcast();
}

/* ---------- back / leave ---------- */
function leave() { try { net.peer && net.peer.destroy(); } catch (e) {} location.href = location.pathname; }
$('#backLobby').onclick = () => {
  const msg = net.role === 'host' ? 'Закрыть комнату и вернуться в начало? Остальные игроки будут отключены.' : 'Выйти из комнаты и вернуться в начало?';
  if (confirm(msg)) leave();
};
$('#backGame').onclick = () => {
  const msg = net.role === 'host'
    ? 'Вы уверены, что хотите прервать текущую игру и вернуться в начало? Игра закончится для всех игроков.'
    : 'Вы уверены, что хотите прервать текущую игру и выйти в начало?';
  if (confirm(msg)) leave();
};

/* ---------- lobby ---------- */
function showLobby() {
  show('lobby'); $('#lobbyCode').textContent = net.code;
  const url = location.origin + location.pathname + '?room=' + net.code;
  $('#lobbyLink').textContent = 'Ссылка для входа: ' + url;
  $('#hostCtl').hidden = net.role !== 'host'; $('#clientWait').hidden = net.role === 'host';
  renderLobby();
}
function renderLobby() {
  const ul = $('#lobbyList'); ul.innerHTML = '';
  lobby.forEach((p, i) => {
    const li = document.createElement('li');
    li.textContent = HEROES[p.hero][0] + ' ' + p.name + (p.owner === 'bot' ? ' 🤖 (компьютер)' : p.owner === net.me ? ' (этот компьютер)' : '');
    if (p.owner === 'bot' && net.role === 'host') {
      const x = document.createElement('button'); x.textContent = '✖'; x.className = 'alt'; x.style.cssText = 'float:right;padding:2px 10px;font-size:14px';
      x.onclick = () => { lobby.splice(i, 1); broadcastLobby(); }; li.appendChild(x);
    }
    if (p.owner === net.me || (net.role === 'host' && p.owner === 'bot')) {
      const row = document.createElement('div'); row.className = 'heroes';
      HEROES.forEach((h, hi) => {
        const b = document.createElement('button');
        b.innerHTML = Art.hero(hi, '96px') + '<span>' + Art.HEROES[hi].name + '</span>'; b.className = 'hero' + (hi === p.hero ? ' sel' : '');
        b.title = Art.HEROES[hi].title + ': ' + Art.HEROES[hi].motto;
        b.disabled = hi !== p.hero && lobby.some(q => q.hero === hi);
        b.onclick = () => {
          if (net.role === 'host') setHero(p.owner === 'bot' ? 'host' : 'host', i, hi);
          else if (net.hostConn) net.hostConn.send({ k: 'hero', idx: i, hero: hi });
        };
        row.appendChild(b);
      });
      li.appendChild(row);
    }
    ul.appendChild(li);
  });
  const ab = $('#addBot'); ab.disabled = lobby.length >= 4; ab.style.opacity = lobby.length >= 4 ? .5 : 1;
  const b = $('#start'); b.disabled = lobby.length < 2; b.style.opacity = lobby.length < 2 ? .5 : 1;
  b.textContent = lobby.length < 2 ? 'Нужно минимум 2 игрока' : '▶️ Начать игру';
}
$('#addBot').onclick = () => {
  if (lobby.length >= 4) return;
  const used = lobby.filter(p => p.owner === 'bot').length;
  addToLobby(BOT_NAMES[used % 3], 'bot'); broadcastLobby();
};
$('#start').onclick = () => { if (lobby.length >= 2) startGame(); };

/* ---------- client ---------- */
$('#join').onclick = () => {
  const names = getNames(); if (!names) return;
  const code = $('#code').value.trim().toUpperCase();
  if (code.length !== 4) return status('Впиши код из 4 букв');
  status('Подключаемся…');
  net.role = 'client';
  let id = sessionStorage.getItem('tlsm_cid') || ('tlsmc-' + rnd(10));
  sessionStorage.setItem('tlsm_cid', id);
  const connect = pid => {
    const peer = pid ? new Peer(pid) : new Peer();
    const timer = setTimeout(() => status('Не удалось подключиться. Проверь код и попробуй ещё раз.'), 15000);
    peer.on('open', myid => {
      net.peer = peer; net.me = myid; net.code = code;
      const c = peer.connect(PREFIX + code, { reliable: true });
      net.hostConn = c;
      c.on('open', () => { clearTimeout(timer); c.send({ k: 'join', names, heroes: getHeroes() }); });
      c.on('data', clientMsg);
      c.on('close', () => { status('Связь с комнатой потеряна. Обнови страницу и войди снова.'); if (state) $('#action').innerHTML = '<div class="msg">⚠️ Связь потеряна. Обнови страницу (F5) и войди тем же кодом.</div>'; });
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

/* ---------- actions ---------- */
function dispatch(a) {
  if (net.role === 'host') hostAct('host', a);
  else if (net.hostConn && net.hostConn.open) net.hostConn.send({ k: 'act', a });
}
document.addEventListener('click', e => {
  const hb = e.target.closest('[data-hero]'), ov = $('#heroov');
  if (hb) {
    const i = +hb.dataset.hero, inf = Art.HEROES[i];
    ov.innerHTML = gcard('hero', Art.hero(i), inf.name, 'ГЕРОЙ', '', '<b>' + inf.title + '</b><br><i>«' + inf.motto + '»</i>');
    ov.hidden = false;
  } else if (!ov.hidden) ov.hidden = true;
});
for (const sel of ['#action', '#cardov']) $(sel).addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (b) dispatch(JSON.parse(b.dataset.a));
});

/* ---------- board ---------- */
const SVGNS = 'http://www.w3.org/2000/svg';
function el(name, attrs, parent) {
  const e = document.createElementNS(SVGNS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e); return e;
}
function posOf(n) {
  if (n === 27) return [350, 350];
  if (n >= 24) { const r = [205, 145, 85][n - 24]; return [350, 350 - r]; }
  const a = (-90 + n * 15) * Math.PI / 180;
  return [350 + 275 * Math.cos(a), 350 + 275 * Math.sin(a)];
}
const ICON = { card: '❓', shop: '🛒', clinic: '🏥', start: '🚩' };
function buildBoard() {
  const svg = $('#board'); svg.innerHTML = '';
  el('image', { href: 'art/board.jpg', x: 0, y: 0, width: 700, height: 700, preserveAspectRatio: 'xMidYMid slice' }, svg);
  el('rect', { width: 700, height: 700, fill: '#000', opacity: .12 }, svg);
  el('circle', { cx: 350, cy: 350, r: 275, fill: 'none', stroke: '#3b2a10', 'stroke-width': 22, opacity: .55 }, svg);
  el('circle', { cx: 350, cy: 350, r: 275, fill: 'none', stroke: '#d9b872', 'stroke-width': 16 }, svg);
  el('line', { x1: 350, y1: 75, x2: 350, y2: 350, stroke: '#3b2a10', 'stroke-width': 22, opacity: .55 }, svg);
  el('line', { x1: 350, y1: 75, x2: 350, y2: 350, stroke: '#d9b872', 'stroke-width': 16 }, svg);
  for (let n = 0; n < 28; n++) {
    const [x, y] = posOf(n), t = Engine.cellType(n), g = el('g', {}, svg);
    const tower = n === 27;
    const rr = tower ? 58 : (n >= 24 ? 21 : 24), ico = tower ? 'i_tower' : (n === 0 ? 'i_gate' : { card: 'i_card', shop: 'i_shop', clinic: 'i_clinic', start: 'i_start' }[t]);
    const im = el('image', { href: 'art/ic/' + ico + '.png', x: x - rr * 1.12, y: y - rr * 1.12, width: rr * 2.24, height: rr * 2.24 }, g);
    im.style.pointerEvents = 'none';
    const c = el('circle', { cx: x, cy: y, r: rr, class: 'cell ' + t, 'data-n': n }, g);
    c.addEventListener('click', () => {
      if (c.classList.contains('hl')) dispatch({ t: 'move', dest: n });
    });
  }
  const dk = el('g', { id: 'deck', transform: 'translate(18,538)' }, svg);
  for (let i = 3; i >= 1; i--) el('rect', { x: i * 3, y: -i * 3, width: 84, height: 118, rx: 10, fill: '#2a1a4a', stroke: '#f5c542', 'stroke-width': 3 }, dk);
  const di = el('image', { href: 'art/cardback.jpg', x: 0, y: 0, width: 84, height: 118, preserveAspectRatio: 'xMidYMid slice' }, dk);
  di.style.clipPath = 'inset(0 round 10px)';
  el('rect', { x: 0, y: 0, width: 84, height: 118, rx: 10, fill: 'none', stroke: '#f5c542', 'stroke-width': 3 }, dk);
  const dl = el('text', { x: 42, y: 140, class: 'ctext' }, dk); dl.textContent = 'Колода'; dl.style.fontSize = '15px'; dl.style.fill = '#f4efe0';
  el('g', { id: 'toks' }, svg);
  boardBuilt = true;
}
function renderTokens() {
  const g = $('#toks'); const cur = state.players[state.turn];
  const byPos = {};
  state.players.forEach(p => (byPos[p.pos] = byPos[p.pos] || []).push(p));
  state.players.forEach(p => {
    let t = g.querySelector('[data-p="' + p.id + '"]');
    if (!t) {
      t = el('g', { class: 'tok', 'data-p': p.id }, g);
      const hi = HEROES.findIndex(h => h[0] === p.emoji);
      el('image', { href: 'art/ic/' + Art.FILES[hi] + '.png', x: -23, y: -23, width: 46, height: 46 }, t);
      el('circle', { r: 21, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, t);
    }
    const grp = byPos[p.pos], i = grp.indexOf(p), [x, y] = posOf(p.pos);
    const dx = (i - (grp.length - 1) / 2) * 24, dy = p.pos === 27 ? 70 : -12;
    t.style.transform = 'translate(' + (x + dx) + 'px,' + (y + dy) + 'px)';
    t.querySelector('circle').setAttribute('stroke', p === cur ? '#ffe14d' : 'transparent');
  });
  g.parentNode.appendChild(g);
}

/* ---------- render ---------- */
const FACES = '⚀⚁⚂⚃⚄⚅';
const ICONS = { '❤️': 's_heart', '⚔️': 's_sword', '💰': 's_coin', '💎': 's_crystal', '🍀': 's_luck', '🛡️': 's_shield', '🛒': 'i_shop', '🏥': 'i_clinic', '🚩': 'i_start', '🔑': 'i_gate' };
const ICRE = new RegExp('(❤|⚔|💰|💎|🍀|🛡|🛒|🏥|🚩|🔑)\uFE0F?', 'g');
function ico(h) { return String(h).replace(ICRE, (m, c) => { const k = ICONS[c] || ICONS[c + '️']; return k ? '<img class="ic" src="art/ic/' + k + '.png" alt="">' : m; }); }
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
function dieHtml(n) { let p = ''; for (let i = 1; i <= 9; i++) p += '<i' + (PIPS[n].includes(i) ? ' class="on"' : '') + '></i>'; return '<div class="die"><div class="dface">' + p + '</div></div>'; }
const A = o => "data-a='" + JSON.stringify(o) + "'";
function render() {
  if (!state) return;
  show('game');
  if (!boardBuilt) buildBoard();
  const s = state, p = s.players[s.turn], mine = p.owner === net.me && !s.offline.includes(p.owner);

  document.querySelectorAll('.cell').forEach(c => {
    const n = c.getAttribute('data-n');
    c.classList.toggle('hl', s.phase === 'choose' && mine && s.opts && (n in s.opts));
  });
  renderTokens();

  $('#players').innerHTML = ico(s.players.map(q =>
    '<div class="pl' + (q === p ? ' cur' : '') + '" style="--c:' + q.color + '"><div class="em" data-hero="' + HEROES.findIndex(h => h[0] === q.emoji) + '">' + Art.hero(HEROES.findIndex(h => h[0] === q.emoji), '88px') + '</div>' +
    '<div class="nm">' + esc(q.name) + (s.offline.includes(q.owner) ? ' 📴' : '') + '</div>' +
    '<div class="st">' + '<span class="chip">❤️ ' + q.hearts + '</span><span class="chip">⚔️ ' + q.power + '</span><span class="chip">💰 ' + q.coins +
    '</span><span class="chip">💎 ' + q.crystals + '/' + s.goal + '</span>' + (q.luck ? '<span class="chip">🍀</span>' : '') + (q.shield ? '<span class="chip">🛡️ ' + q.shield + '</span>' : '') + '</div></div>').join(''));

  let h = '', side = '', center = '';
  const hi = HEROES.findIndex(x => x[0] === p.emoji);
  if (s.phase === 'over') {
    const w = s.players[s.winner];
    h = '<div class="win">🏆 ' + w.emoji + ' ' + esc(w.name) + ' победил!</div>';
    h += net.role === 'host' ? '<div class="btns"><button ' + A({ t: 'restart' }) + '>🔄 Играть снова</button></div>' : '<div class="msg wait">Хозяин комнаты может начать новую игру</div>';
    side = h;
  } else {
    const head = '<div class="turn" style="color:' + p.color + '">' + p.emoji + ' Ход: ' + esc(p.name) + '</div>';
    const btn = (label, a, cls) => mine ? '<button class="' + (cls || '') + '" ' + A(a) + '>' + label + '</button>' : '';
    let btns = '', body = '';
    switch (s.phase) {
      case 'roll': btns = btn('🎲 Бросить кубик', { t: 'roll' }); body = mine ? '<div class="msg">Твой ход!</div>' : '<div class="msg wait">Ждём бросок…</div>'; break;
      case 'battle': body = '<div class="msg">Бой! Кубик + Сила <span class="num">' + p.power + '</span> должны быть не меньше <span class="num">' + s.card.str + '</span></div>'; btns = btn('⚔️ Бросить кубик в бою', { t: 'roll' }); break;
      case 'review':
        body = dieHtml(s.die) + '<div class="msg" style="text-align:center">' + (s.purpose === 'battle'
          ? '<span class="num">' + s.die + '</span> + <span class="num">' + p.power + '</span> = <span class="num big">' + (s.die + p.power) + '</span> против <span class="num">' + s.card.str + '</span>'
          : 'Выпало <span class="num big">' + s.die + '</span>') + '</div>';
        btns = btn('✅ Принять', { t: 'accept' }) + (p.luck ? btn('🍀 Перебросить (жетон удачи)', { t: 'luck' }, 'alt') : '');
        break;
      case 'shop': body = '<div class="msg">' + esc(s.msg) + '</div>'; btns = btn('🛒 Купить', { t: 'buy' }) + btn('Не надо', { t: 'skip' }, 'alt'); break;
      case 'ack': body = '<div class="msg">' + esc(s.msg) + '</div>'; btns = btn('👌 Дальше', { t: 'ok' }); break;
    }
    if (s.phase === 'choose') {
      side = head + '<div class="msg">' + (mine ? '👆 Выбери мигающую клетку на поле (идти ' + s.die + ')' : 'Выбирает, куда идти (' + s.die + ')…') + '</div>';
    } else {
      side = head + (mine ? '<div class="msg wait">👆 Действие — в центре экрана</div>' : '<div class="msg wait">Ходит ' + esc(p.name) + '…</div>');
      center = body + (btns ? '<div class="btns">' + btns + '</div>' : '') + (!mine && s.phase !== 'roll' ? '<div class="msg wait">Ходит ' + esc(p.name) + '…</div>' : '');
    }
  }
  $('#action').innerHTML = ico(side);
  renderCenter(s, p, center, hi);
  playFx(s, p);
  $('#log').innerHTML = ico(s.log.slice(-12).reverse().map(l => '<div>' + esc(l) + '</div>').join(''));
}
let lastCardKey = null, lastFxKey = null, fxTimer = null, mute = localStorage.getItem('tlsm_mute') === '1';
function gcard(kind, artHtml, name, typeTxt, badge, textHtml) {
  return '<div class="gcard k-' + kind + '"><div class="garch">' + artHtml +
    '<div class="gname">' + name + '<small>— ' + typeTxt + ' —</small></div></div>' + (badge ? '<div class="gbadge">' + badge + '</div>' : '') +
    '<div class="gtext">' + textHtml + '</div></div>';
}
function renderCenter(s, p, body, hi) {
  const ov = $('#cardov');
  if (!body) { ov.hidden = true; ov.innerHTML = ''; lastCardKey = null; return; }
  if (!s.card) {
    lastCardKey = null; ov.classList.add('light');
    ov.innerHTML = ico('<div class="cwrap"><div class="cpanel"><div class="chead" style="--c:' + p.color + '">' + Art.hero(hi, '84px') + '<div><small>Ход</small><br>' + esc(p.name) + '</div></div>' + body + '</div></div>');
    ov.hidden = false; return;
  }
  ov.classList.remove('light');
  const c = s.card, key = s.turn + '|' + s.discard.length + '|' + c.name;
  const fresh = key !== lastCardKey; lastCardKey = key;
  const kind = { monster: 'МОНСТР', treasure: 'СОКРОВИЩЕ', event: 'СОБЫТИЕ' }[c.k];
  let badge = '', txt = esc(Art.TEXT[c.name] || '');
  if (c.k === 'monster') {
    badge = '<span class="bl">СИЛА</span><span class="bn">' + c.str + '</span>';
    txt += '<br>Победа: кубик + Сила ≥ <span class="num">' + c.str + '</span><br>Награда: ' + (c.reward === 'crystal' ? '💎 кристалл' : '💰 монетка');
  } else {
    const e = Art.EFFECT[c.name]; if (e) badge = '<span class="bn">' + e[0] + '</span><span class="bl">' + e[1] + '</span>';
  }
  if (!fresh && ov.querySelector('.gcard')) { ov.querySelector('.cbody').innerHTML = ico(body); ov.hidden = false; return; }
  ov.innerHTML = ico('<div class="cwrap"><div class="fly">' + gcard(c.k, Art.card(c), c.name, kind, badge, txt) + '</div><div class="cbody">' + body + '</div></div>');
  ov.hidden = false;
}
/* ---------- effects ---------- */
function paintSnd() { $('#sndBtn').textContent = mute ? '🔇 Звук выкл' : '🔊 Звук'; }
$('#sndBtn').onclick = () => { mute = !mute; localStorage.setItem('tlsm_mute', mute ? '1' : '0'); paintSnd(); };
paintSnd();
const STAMP = { win: 'ПОБЕДА!', lose: 'ПОРАЖЕНИЕ', good: 'ПОЛУЧИЛОСЬ!', bad: 'НЕ ПОВЕЗЛО' };
function fxFor(s, p) {
  if (s.phase === 'review' && s.purpose === 'battle' && s.card) return s.die + p.power >= s.card.str ? { tone: 'win', text: 'ПОПАЛ!' } : { tone: 'lose', text: 'МИМО!' };
  if (s.phase === 'ack' && s.fx && STAMP[s.fx]) return { tone: s.fx, text: STAMP[s.fx] };
  return null;
}
function sfx(k) {
  if (mute) return;
  try {
    sfx.ctx = sfx.ctx || new (window.AudioContext || window.webkitAudioContext)();
    const a = sfx.ctx; if (a.state === 'suspended') a.resume();
    const t = a.currentTime;
    const n = (f, d, off, ty, v) => { const o = a.createOscillator(), g = a.createGain(); o.type = ty || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(v || .1, t + off); g.gain.exponentialRampToValueAtTime(.001, t + off + d);
      o.connect(g); g.connect(a.destination); o.start(t + off); o.stop(t + off + d + .02); };
    if (k === 'roll') for (let i = 0; i < 7; i++) n(250 + Math.random() * 350, .05, i * .07, 'square', .04);
    else if (k === 'win' || k === 'good') [523, 659, 784, 1047].forEach((f, i) => n(f, .24, i * .09, 'triangle', .13));
    else if (k === 'lose' || k === 'bad') [330, 262, 196].forEach((f, i) => n(f, .3, i * .15, 'sawtooth', .07));
  } catch (e) { }
}
function playFx(s, p) {
  const key = s.ver + '|' + s.phase; if (key === lastFxKey) return; lastFxKey = key;
  const L = $('#fxlayer'); L.innerHTML = '';
  if (s.phase === 'review') sfx('roll');
  const f = fxFor(s, p); if (!f) return;
  const pos = f.tone === 'win' || f.tone === 'good', cls = pos ? 'pos' : 'neg';
  let h = '<div class="flash ' + cls + '"></div><div class="stamp ' + cls + '">' + f.text + '</div>';
  const cols = pos ? ['#ffe14d', '#7cfc8a', '#ffffff', '#ffb300'] : ['#ff4d4d', '#8b1a1a', '#666', '#222'];
  for (let i = 0; i < (pos ? 36 : 24); i++) {
    const a = Math.random() * 6.283, d = (pos ? 150 : 80) + Math.random() * 230;
    h += '<i class="pt ' + (pos ? 'up' : 'dn') + '" style="--dx:' + Math.round(Math.cos(a) * d) + 'px;--dy:' + Math.round(Math.sin(a) * d + (pos ? 0 : 140)) +
      'px;--c:' + cols[i % cols.length] + ';--s:' + (6 + (Math.random() * 9 | 0)) + 'px;animation-delay:' + (Math.random() * .15).toFixed(2) + 's"></i>';
  }
  L.innerHTML = h;
  if (!pos) { const w = document.querySelector('#cardov .cwrap'); if (w) { w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake'); } }
  sfx(f.tone);
  clearTimeout(fxTimer); fxTimer = setTimeout(() => { L.innerHTML = ''; }, 2100);
}
function esc(t) { return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
})();
