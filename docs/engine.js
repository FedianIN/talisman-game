(function (root) {
'use strict';
const TOWER = 27, CLINIC = 13, START = 3, SHOPS = [7, 19], MAXH = 5;

function cellType(n) {
  if (n === TOWER) return 'tower';
  if (n === START) return 'start';
  if (n === CLINIC) return 'clinic';
  if (SHOPS.includes(n)) return 'shop';
  return 'card';
}
function nb(n, ok) {
  if (n < 24) { const r = [(n + 1) % 24, (n + 23) % 24]; if (n === 0 && ok) r.push(24); return r; }
  if (n === 24) return [0, 25];
  if (n === 25) return [24, 26];
  if (n === 26) return [25, 27];
  return [];
}
function destinations(from, steps, ok) {
  const res = {};
  (function go(n, prev, left, path) {
    if (n === TOWER || left === 0) { if (!(n in res)) res[n] = path; return; }
    for (const m of nb(n, ok)) { if (m === prev) continue; go(m, n, left - 1, path.concat(m)); }
  })(from, -1, steps, [from]);
  return res;
}
const d6 = () => 1 + Math.floor(Math.random() * 6);
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function makeDeck() {
  const D = [];
  const add = (n, c) => { for (let i = 0; i < n; i++) D.push(Object.assign({}, c)); };
  add(3, { k: 'monster', emoji: '🐀', name: 'Крыса', str: 4, reward: 'coin' });
  add(3, { k: 'monster', emoji: '👺', name: 'Гоблин', str: 5, reward: 'coin' });
  add(2, { k: 'monster', emoji: '🐺', name: 'Волк', str: 6, reward: 'coin' });
  add(2, { k: 'monster', emoji: '💀', name: 'Скелет', str: 6, reward: 'coin' });
  add(2, { k: 'monster', emoji: '🐲', name: 'Дракончик', str: 7, reward: 'crystal' });
  add(1, { k: 'monster', emoji: '👹', name: 'Огр', str: 8, reward: 'crystal' });
  add(2, { k: 'treasure', emoji: '⚔️', name: 'Меч', fx: 'sword' });
  add(3, { k: 'treasure', emoji: '🛡️', name: 'Щит', fx: 'shield' });
  add(3, { k: 'treasure', emoji: '💰', name: 'Монеты', fx: 'coins', n: 1 });
  add(2, { k: 'treasure', emoji: '👑', name: 'Много монет', fx: 'coins', n: 2 });
  add(3, { k: 'treasure', emoji: '💎', name: 'Кристалл', fx: 'crystal' });
  add(2, { k: 'event', emoji: '🏞️', name: 'Ручей', fx: 'heal' });
  add(2, { k: 'event', emoji: '🌫️', name: 'Заблудился', fx: 'skip' });
  add(2, { k: 'event', emoji: '🍄', name: 'Находка в траве', fx: 'coins', n: 1 });
  add(1, { k: 'event', emoji: '🧙', name: 'Ведьма-воровка', fx: 'lose', n: 1 });
  add(1, { k: 'event', emoji: '🧓', name: 'Добрый гном', fx: 'coins', n: 2 });
  return shuffle(D);
}
function log(s, m) { s.log.push(m); if (s.log.length > 40) s.log.shift(); }
function newGame(list, goal) {
  return {
    players: list.map((p, i) => ({ id: i, name: p.name, emoji: p.emoji, color: p.color, owner: p.owner,
      pos: START, power: 2, hearts: 3, coins: 0, crystals: 0, luck: 1, shield: 0, skip: 0, clinic: false, trail: [START] })),
    turn: 0, phase: 'roll', goal: goal || 3, deck: makeDeck(), discard: [], card: null,
    die: 0, fx: null, purpose: null, opts: null, msg: '', log: ['Игра началась!'], winner: null, offline: [], ver: 0
  };
}
function draw(s) {
  if (!s.deck.length) { s.deck = shuffle(s.discard); s.discard = []; }
  const c = s.deck.pop(); s.discard.push(c); return c;
}
function ack(s, msg, fx) { s.phase = 'ack'; s.msg = msg; s.fx = fx || 'info'; log(s, msg); }
function applyCard(s, p, c) {
  switch (c.fx) {
    case 'sword': p.power++; return '+1 к Силе (теперь ' + p.power + ')';
    case 'shield': p.shield++; return 'щит защитит от одной потери сердечка';
    case 'coins': p.coins += c.n; return '+' + c.n + ' 💰';
    case 'crystal': p.crystals++; return '+1 кристалл 💎 (' + p.crystals + '/' + s.goal + ')';
    case 'heal': p.hearts = Math.min(MAXH, p.hearts + 1); return '+1 сердечко ❤️';
    case 'skip': p.skip++; return 'пропустишь следующий ход';
    case 'lose': { const l = Math.min(p.coins, c.n); p.coins -= l; return 'теряешь ' + l + ' 💰'; }
  }
  return '';
}
function land(s, p) {
  const t = cellType(p.pos);
  if (t === 'tower') { s.winner = p.id; s.phase = 'over'; log(s, '🏆 ' + p.name + ' дошёл до Башни и победил!'); return; }
  if (t === 'shop') {
    if (p.coins >= 3) { s.phase = 'shop'; s.msg = '🛒 Лавка: отдать 3 💰 и получить +1 к Силе?'; }
    else ack(s, '🛒 Лавка: нужно 3 💰, а у ' + p.name + ' только ' + p.coins, 'bad');
    return;
  }
  if (t === 'start') return ack(s, '🚩 Старт. ' + p.name + ' отдыхает.', 'info');
  if (t === 'clinic') { p.hearts = Math.min(MAXH, p.hearts + 1); return ack(s, '🏥 Лечебница: ' + p.name + ' отдохнул, +1 ❤️ (карта не берётся)', 'good'); }
  const c = draw(s); s.card = c;
  if (c.k === 'monster') { s.phase = 'battle'; s.msg = ''; log(s, p.name + ' встретил: ' + c.emoji + ' ' + c.name + ' (сила ' + c.str + ')'); return; }
  ack(s, c.emoji + ' ' + c.name + ': ' + p.name + ' — ' + applyCard(s, p, c), (c.fx === 'skip' || c.fx === 'lose') ? 'bad' : 'good');
}
function doMove(s, p, dest) {
  p.trail = s.opts[dest]; p.pos = Number(dest); s.opts = null;
  land(s, p);
}
function resolveBattle(s, p) {
  const c = s.card, total = s.die + p.power;
  if (total >= c.str) {
    let r;
    if (c.reward === 'crystal') { p.crystals++; r = '+1 кристалл 💎 (' + p.crystals + '/' + s.goal + ')'; }
    else { p.coins++; r = '+1 💰'; }
    return ack(s, '⚔️ ' + p.name + ': ' + s.die + '+' + p.power + '=' + total + ' против ' + c.str + ' — победа! ' + r, 'win');
  }
  let t = '⚔️ ' + p.name + ': ' + s.die + '+' + p.power + '=' + total + ' против ' + c.str + ' — поражение. ';
  if (p.shield > 0) { p.shield--; t += 'Щит спас сердечко. '; } else { p.hearts--; t += '−1 ❤️. '; }
  if (p.hearts <= 0) {
    p.pos = CLINIC; p.trail = [CLINIC]; p.hearts = 0; p.skip = 1; p.clinic = true;
    t += 'Сердечек нет — в лечебницу (пропуск хода).';
  } else {
    p.pos = p.trail[Math.max(0, p.trail.length - 3)]; p.trail = [p.pos]; t += 'Отступает на 2 клетки.';
  }
  ack(s, t, 'lose');
}
function endTurn(s) {
  s.card = null; s.msg = ''; s.fx = null;
  const n = s.players.length;
  for (let i = 0; i < n; i++) {
    s.turn = (s.turn + 1) % n;
    const p = s.players[s.turn];
    if (s.offline.includes(p.owner)) { log(s, p.name + ' не в сети — ход пропущен'); continue; }
    if (p.skip > 0) {
      p.skip--;
      let m = '⏭️ ' + p.name + ' пропускает ход.';
      if (p.clinic) { p.clinic = false; p.hearts = 3; m += ' Выздоровел: 3 ❤️'; }
      ack(s, m, 'bad'); return;
    }
    s.phase = 'roll'; return;
  }
  s.phase = 'roll';
}
function startChoose(s, p) {
  s.opts = destinations(p.pos, s.die, p.crystals >= s.goal);
  const keys = Object.keys(s.opts);
  if (keys.length === 1) doMove(s, p, keys[0]);
  else { s.phase = 'choose'; log(s, p.name + ' выбросил ' + s.die + ' — выбирает путь'); }
}
function act(s, owner, a) {
  if (s.phase === 'over') return 'over';
  const p = s.players[s.turn];
  if (p.owner !== owner) return 'not your turn';
  switch (s.phase) {
    case 'roll': if (a.t !== 'roll') return 'bad'; s.die = d6(); s.purpose = 'move'; s.phase = 'review'; return null;
    case 'battle': if (a.t !== 'roll') return 'bad'; s.die = d6(); s.purpose = 'battle'; s.phase = 'review'; return null;
    case 'review':
      if (a.t === 'luck') {
        if (p.luck < 1) return 'no luck';
        p.luck = 0; s.die = d6(); log(s, '🍀 ' + p.name + ' использовал жетон удачи: теперь ' + s.die); return null;
      }
      if (a.t === 'accept') { if (s.purpose === 'move') startChoose(s, p); else resolveBattle(s, p); return null; }
      return 'bad';
    case 'choose':
      if (a.t !== 'move' || !s.opts || !(String(a.dest) in s.opts)) return 'bad';
      doMove(s, p, String(a.dest)); return null;
    case 'shop':
      if (a.t === 'buy' && p.coins >= 3) { p.coins -= 3; p.power++; ack(s, '🛒 ' + p.name + ' купил +1 к Силе (теперь ' + p.power + ')', 'good'); return null; }
      if (a.t === 'skip') { endTurn(s); return null; }
      return 'bad';
    case 'ack': if (a.t !== 'ok') return 'bad'; endTurn(s); return null;
  }
  return 'bad';
}
function setOffline(s, owner, off) {
  const i = s.offline.indexOf(owner);
  if (off && i < 0) s.offline.push(owner);
  if (!off && i >= 0) s.offline.splice(i, 1);
  if (off && s.phase !== 'over' && s.players[s.turn].owner === owner) endTurn(s);
}
root.Engine = { newGame, act, setOffline, cellType, TOWER, CLINIC, START, SHOPS };
if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
