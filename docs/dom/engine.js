(function (root) {
'use strict';
/* «Побег из замка»: правила настольной игры «Зомби в доме» во вселенной Талисмана.
   Чистая логика без DOM. Состояние — обычный JSON (его рассылает хозяин комнаты). */

const W = 12, N = W * W;
// . двор, r комната, # стена, D дверь, W окно, S старт (повозка), T Врата Башни (финиш)
const MAP = [
  '..........TT',
  '............',
  '..##W##D##..',
  '..#rr#rrr#..',
  '..#rrDrrr#..',
  '..WrrrrrrW..',
  '..#rrr#rr#..',
  '..#rrrDrrD..',
  '..#rrrrrr#..',
  '..###D##W#..',
  '............',
  'S...........'
];
const kindAt = i => MAP[Math.floor(i / W)][i % W];
const START = 11 * W, CARS = [10, 11];
const isShared = i => i === START || CARS.includes(i);
// дорожка вокруг замка (только для вида)
function isPath(i) {
  const r = Math.floor(i / W), c = i % W;
  return kindAt(i) === '.' && (((r === 1 || r === 10) && c >= 1 && c <= 10) || ((c === 1 || c === 10) && r >= 1 && r <= 10));
}
function nbrs(i) {
  const r = Math.floor(i / W), c = i % W, a = [];
  if (r > 0) a.push(i - W); if (r < W - 1) a.push(i + W);
  if (c > 0) a.push(i - 1); if (c < W - 1) a.push(i + 1);
  return a;
}

/* ---------- данные ---------- */
const MON = {
  skeleton: { name: 'Скелет', art: 'img/c_skeleton.jpg', mv: -1, n: 6, txt: 'Медленный: ходит на 1 меньше.' },
  goblin: { name: 'Гоблин', art: 'img/c_goblin.jpg', mv: -1, n: 6, txt: 'Медленный: ходит на 1 меньше.' },
  rat: { name: 'Крыса', art: 'img/c_rat.jpg', mv: -1, n: 5, txt: 'Медленная: ходит на 1 меньше.' },
  wolf: { name: 'Волк', art: 'img/c_wolf.jpg', mv: 1, n: 5, txt: 'Быстрый: ходит на 1 больше.' },
  spider: { name: 'Паук-мутант', art: 'img/c_spider.jpg', mv: 0, n: 5, txt: 'Ходит ровно на выпавшее число.' },
  ogre: { name: 'Огр-болотник', art: 'img/c_ogre.jpg', mv: 0, n: 1, boss: true, txt: 'БОСС. Убить его можно только Волшебным Мечом.' }
};
const WEAPON = {
  dagger: { name: 'Кинжал', cls: 'melee', art: 'img/c_dagger.jpg', n: 1, txt: 'Холодное оружие: убивает, если вертушка показала шпаги.' },
  axe: { name: 'Топор', cls: 'melee', art: 'img/c_axe.jpg', n: 1, txt: 'Холодное оружие: убивает, если вертушка показала шпаги.' },
  crossbow: { name: 'Арбалет', cls: 'melee', art: 'img/c_crossbow.jpg', n: 1, txt: 'Холодное оружие: убивает, если вертушка показала шпаги.' },
  bow: { name: 'Лук', cls: 'ranged', art: 'img/c_bow.jpg', n: 1, txt: 'Дальнее оружие: убивает, если вертушка показала прицел.' },
  staff: { name: 'Посох молний', cls: 'ranged', art: 'img/c_staff.jpg', n: 1, txt: 'Дальнее оружие: убивает, если вертушка показала прицел.' },
  wand: { name: 'Волшебная палочка', cls: 'ranged', art: 'img/c_wand.jpg', n: 1, txt: 'Дальнее оружие: убивает, если вертушка показала прицел.' },
  fireball: { name: 'Огненный шар', cls: 'grenade', art: 'img/c_fireball.jpg', n: 4, txt: 'Сразу уничтожает любого монстра, кроме Огра. Одноразовый.' },
  msword: { name: 'Волшебный Меч', cls: 'launcher', art: 'img/c_msword.jpg', n: 1, txt: 'Единственное, что убивает Огра. Одноразовый.' }
};
const ITEM = {
  potion: { name: 'Зелье', art: 'img/c_potion.jpg', n: 6, txt: 'Возвращает 1 жизнь (Фея лечит сразу 2). Жизней может стать больше, чем в начале.' },
  planks: { name: 'Баррикада', art: 'img/c_planks.jpg', n: 8, txt: 'Закрывает дверь или окно, через которые ты прошёл.' },
  key: { name: 'Ключ от Врат', art: 'img/c_key.jpg', n: 1, txt: 'Нужен, чтобы открыть Врата Башни.' },
  crystal: { name: 'Кристалл силы', art: 'img/c_crystal.jpg', n: 1, txt: 'Питает Врата Башни. Нужен вместе с ключом.' }
};
const HERO = [
  { id: 'rycar', name: 'Рыцарь', art: 'img/c_rycar.jpg', icon: 'img/i_rycar.jpg', hp: 5, rescueHp: 3, heal: 1, speed: 0, txt: 'Самый выносливый: 5 жизней.' },
  { id: 'koshka', name: 'Кошка', art: 'img/c_koshka.jpg', icon: 'img/i_koshka.jpg', hp: 3, rescueHp: 1, heal: 1, speed: 0, melee: true, txt: 'Всегда с кинжалом: бьёт холодным оружием.' },
  { id: 'feya', name: 'Фея', art: 'img/c_feya.jpg', icon: 'img/i_feya.jpg', hp: 3, rescueHp: 1, heal: 2, speed: 0, txt: 'Зелье лечит сразу 2 жизни.' },
  { id: 'lisa', name: 'Лиса', art: 'img/c_lisa.jpg', icon: 'img/i_lisa.jpg', hp: 3, rescueHp: 1, heal: 1, speed: 1, txt: 'Самая быстрая: к ходу можно добавить +1.' },
  { id: 'elf', name: 'Эльф', art: 'img/c_elf.jpg', icon: 'img/i_elf.jpg', hp: 3, rescueHp: 1, heal: 1, speed: 0, ranged: true, txt: 'Всегда с луком: стреляет по прицелу.' }
];
// 16 секторов вертушки: цифры 1-5, шпаги x3, прицел x3, зубы x3, бегущий x2
const WHEEL = ['d1', 'sword', 'd2', 'aim', 'd3', 'teeth', 'd4', 'run', 'd5', 'sword', 'aim', 'teeth', 'sword', 'aim', 'teeth', 'run'];

let rng = Math.random;
function setRng(f) { rng = f; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const isDigit = k => k[0] === 'd';
function spinFor(s, ok) {
  let i; do { i = Math.floor(rng() * WHEEL.length); } while (!ok(WHEEL[i]));
  s.spinId++; s.spin = { id: s.spinId, idx: i, k: WHEEL[i] };
  return WHEEL[i];
}
const digit = k => +k.slice(1);

/* ---------- новая игра ---------- */
function buildDeck(used) {
  const d = [];
  for (const k in MON) for (let i = 0; i < MON[k].n; i++) d.push({ t: 'm', k });
  for (const k in WEAPON) for (let i = 0; i < WEAPON[k].n; i++) d.push({ t: 'w', k });
  for (const k in ITEM) for (let i = 0; i < ITEM[k].n; i++) d.push({ t: 'i', k });
  HERO.forEach((h, i) => { if (!used.includes(i)) d.push({ t: 'h', k: i }); });
  return d;
}
function newGame(list) {
  const s = { ver: 0, phase: 'roll', turn: 0, nid: 1, players: [], down: {}, mons: [], piles: {}, boards: [], offline: [],
    log: [], decor: {}, spinId: 0, spin: null, opts: null, passed: [], battle: null, msg: '', shown: null, winners: null, lastMon: null, gsel: null, steps: 0 };
  list.forEach((p, i) => s.players.push({ id: i, name: p.name, owner: p.owner, hero: p.hero, hearts: HERO[p.hero].hp, cell: START,
    alive: true, w: [], potions: 0, planks: 0, key: false, crystal: false, back: [] }));
  const floor = []; for (let i = 0; i < N; i++) if (kindAt(i) === '.' || kindAt(i) === 'r') floor.push(i);
  shuffle(floor);
  const deck = shuffle(buildDeck(list.map(p => p.hero)));
  deck.forEach((c, i) => { c.v = Math.floor(rng() * 5); s.down[floor[i]] = c; });
  // украшения (только вид) на клетках без карт
  const free = floor.slice(deck.length);
  const yard = free.filter(c => kindAt(c) === '.' && !isPath(c)), room = free.filter(c => kindAt(c) === 'r');
  yard.slice(0, 16).forEach((c, i) => { s.decor[c] = ['tree', 'bush', 'rocks'][i % 3]; });
  room.slice(0, 4).forEach(c => { s.decor[c] = 'rug'; });
  log(s, 'Игра началась! Найдите Ключ и Кристалл силы и доберитесь до Врат Башни.');
  return s;
}
function log(s, t) { s.msg = t; s.log.push(t); if (s.log.length > 40) s.log.shift(); }

/* ---------- помощники ---------- */
const cur = s => s.players[s.turn];
const actor = s => s.battle ? s.players[s.battle.pid] : cur(s);
const hasMelee = p => !!HERO[p.hero].melee || p.w.some(k => WEAPON[k].cls === 'melee');
const hasRanged = p => !!HERO[p.hero].ranged || p.w.some(k => WEAPON[k].cls === 'ranged');
const heroAt = (s, c) => s.players.find(p => p.alive && p.cell === c);
const monAt = (s, c) => s.mons.find(m => m.cell === c);

function cellInfo(s, n, o) {
  if (o.pid != null) {
    if (monAt(s, n) || s.down[n]) return { stop: true, pass: false };
    const h = s.players.find(p => p.alive && p.id !== o.pid && p.cell === n);
    if (h && !isShared(n)) return { stop: false, pass: true };
    return { stop: true, pass: true };
  }
  if (heroAt(s, n)) return { stop: true, pass: false };
  if (monAt(s, n)) return { stop: false, pass: true };
  return { stop: true, pass: true };
}
// куда можно дойти не более чем за steps клеток: { клетка: путь[от старта до клетки] }
function reachable(s, from, steps, o) {
  const boarded = new Set(s.boards), dist = { [from]: 0 }, prev = {}, q = [from], stops = [];
  while (q.length) {
    const c = q.shift(), d = dist[c];
    if (d >= steps) continue;
    for (const n of nbrs(c)) {
      if (n in dist || kindAt(n) === '#' || boarded.has(n)) continue;
      const inf = cellInfo(s, n, o);
      if (!inf.stop && !inf.pass) continue;
      dist[n] = d + 1; prev[n] = c;
      if (inf.stop) stops.push(n);
      if (inf.pass) q.push(n);
    }
  }
  const res = {};
  for (const n of stops) { const path = [n]; let c = n; while (c !== from) { c = prev[c]; path.unshift(c); } res[n] = path; }
  return res;
}

/* ---------- ход героя ---------- */
function resolve(s, p) {
  const c = p.cell, m = monAt(s, c);
  if (m) return startBattle(s, p, m, s.battle ? s.battle.after : 'end');
  const card = s.down[c];
  if (card) { delete s.down[c]; return reveal(s, p, card); }
  pickup(s, p);
  finish(s);
}
function finish(s) {
  const after = s.battle ? s.battle.after : 'end';
  s.battle = null; s.opts = null; s.shown = null;
  if (after === 'endturn') endTurn(s); else s.phase = 'end';
}
function reveal(s, p, card) {
  const after = s.battle ? s.battle.after : 'end';
  if (card.t === 'm') {
    const m = { id: s.nid++, k: card.k, cell: p.cell }; s.mons.push(m);
    return startBattle(s, p, m, after);
  }
  let name;
  if (card.t === 'w') { p.w.push(card.k); name = WEAPON[card.k].name; }
  else if (card.t === 'i') { giveItem(p, card.k, 1); name = ITEM[card.k].name; }
  else { p.back.push(card.k); name = 'друг: ' + HERO[card.k].name; }
  s.shown = card; s.phase = 'ack';
  log(s, p.name + ' нашёл: ' + name + '.');
}
function giveItem(p, k, n) { if (k === 'potion') p.potions += n; else if (k === 'planks') p.planks += n; else p[k] = true; }
function pickup(s, p) {
  const pile = s.piles[p.cell]; if (!pile) return;
  pile.w.forEach(k => p.w.push(k)); p.potions += pile.potions; p.planks += pile.planks;
  if (pile.key) p.key = true; if (pile.crystal) p.crystal = true;
  delete s.piles[p.cell];
  log(s, p.name + ' подобрал вещи, оставшиеся на клетке.');
}
function startBattle(s, p, m, after) {
  s.battle = { pid: p.id, foe: m.id, after }; s.phase = 'battle'; s.opts = null;
  log(s, p.name + ' встретил: ' + MON[m.k].name + (MON[m.k].boss ? ' (БОСС)' : '') + '!');
}
function foeOf(s) { return s.mons.find(m => m.id === s.battle.foe); }
function killFoe(s, p, how) {
  const m = foeOf(s);
  s.mons = s.mons.filter(x => x !== m);
  if (how === 'fireball' || how === 'msword') p.w.splice(p.w.indexOf(how), 1);
  log(s, p.name + ' победил: ' + MON[m.k].name + '!');
  s.fx = 'win';
  resolve(s, p);
}
function die(s, p) {
  s.fx = 'lose';
  if (p.back.length) {
    const h = p.back.pop(); p.hero = h; p.hearts = HERO[h].rescueHp;
    log(s, p.name + ' съеден, но в бой вступает спасённый друг: ' + HERO[h].name + '!');
    return;
  }
  const pile = s.piles[p.cell] || (s.piles[p.cell] = { w: [], potions: 0, planks: 0, key: false, crystal: false });
  pile.w.push(...p.w); pile.potions += p.potions; pile.planks += p.planks; pile.key = pile.key || p.key; pile.crystal = pile.crystal || p.crystal;
  p.w = []; p.potions = 0; p.planks = 0; p.key = false; p.crystal = false;
  p.alive = false; p.hearts = 0;
  log(s, p.name + ' съеден! Теперь ' + p.name + ' играет за монстров.');
  if (!s.players.some(q => q.alive)) {
    s.battle = null; s.phase = 'over'; s.winners = []; s.opts = null;
    log(s, 'Все герои съедены. Монстры победили!'); return;
  }
  s.battle = null; endTurn(s);
}
function endTurn(s) {
  s.battle = null; s.opts = null; s.passed = []; s.shown = null; s.gsel = null;
  const n = s.players.length;
  for (let i = 1; i <= n; i++) {
    const j = (s.turn + i) % n, p = s.players[j];
    if (s.offline.includes(p.owner)) continue;
    if (!p.alive && !s.mons.length) continue;
    s.turn = j; s.phase = p.alive ? 'roll' : 'groll'; return;
  }
}
function canDrive(s, p) {
  if (!p.alive || !CARS.includes(p.cell)) return false;
  const on = s.players.filter(q => q.alive && CARS.includes(q.cell));
  return on.some(q => q.key) && on.some(q => q.crystal);
}
function adjacentBoards(s, cell) { return nbrs(cell).filter(c => s.boards.includes(c)); }

/* ---------- действия ---------- */
function act(s, owner, a) {
  if (s.phase === 'over') return 'bad';
  const p = actor(s);
  if (p.owner !== owner) return 'bad';
  if (a.t === 'heal') {
    if (!p.alive || p.potions < 1 || ['groll', 'gmove', 'over'].includes(s.phase)) return 'bad';
    p.potions--; p.hearts += HERO[p.hero].heal; log(s, p.name + ' выпил зелье: +' + HERO[p.hero].heal + ' жизни.'); s.fx = 'heal'; return null;
  }
  switch (s.phase) {
    case 'roll':
      if (a.t === 'spin') {
        const k = spinFor(s, isDigit), n = digit(k);
        s.steps = n + HERO[p.hero].speed;
        s.opts = reachable(s, p.cell, s.steps, { pid: p.id });
        if (!Object.keys(s.opts).length) { s.opts = null; log(s, p.name + ': выпало ' + n + ', но идти некуда.'); s.phase = 'end'; return null; }
        s.phase = 'move'; log(s, p.name + ': выпало ' + n + (HERO[p.hero].speed ? ' (+1 у ' + HERO[p.hero].name + ')' : '') + '. Выбери клетку.'); return null;
      }
      if (a.t === 'stay') { s.phase = 'end'; return null; }
      if (a.t === 'drive') return drive(s, p);
      if (a.t === 'break') return breakBoard(s, p, a);
      return 'bad';
    case 'move':
      if (a.t === 'stay' && !s.battle) { s.opts = null; s.phase = 'end'; return null; }
      if (a.t !== 'move' || !s.opts || !(String(a.dest) in s.opts)) return 'bad';
      { const path = s.opts[String(a.dest)]; s.passed = s.battle ? [] : path.slice(1); s.opts = null; p.cell = path[path.length - 1]; resolve(s, p); }
      return null;
    case 'ack':
      if (a.t !== 'ok') return 'bad';
      s.shown = null; resolve(s, p); return null;
    case 'battle': {
      const m = foeOf(s), boss = !!MON[m.k].boss;
      if (a.t === 'fight') {
        const k = spinFor(s, k => k === 'teeth' || k === 'run' || (!boss && ((k === 'sword' && hasMelee(p)) || (k === 'aim' && hasRanged(p)))));
        if (k === 'teeth') { p.hearts--; s.fx = 'lose'; log(s, MON[m.k].name + ' кусает ' + p.name + '! Осталось жизней: ' + p.hearts + '.'); if (p.hearts <= 0) die(s, p); return null; }
        if (k === 'run') { s.phase = 'flee'; log(s, p.name + ' убегает от монстра! Крути вертушку, чтобы уйти.'); return null; }
        return killFoe(s, p, k), null;
      }
      if (a.t === 'fireball' && !boss && p.w.includes('fireball')) return killFoe(s, p, 'fireball'), null;
      if (a.t === 'msword' && boss && p.w.includes('msword')) return killFoe(s, p, 'msword'), null;
      return 'bad';
    }
    case 'flee':
      if (a.t !== 'spin') return 'bad';
      { const k = spinFor(s, isDigit), n = digit(k);
        const opts = reachable(s, p.cell, n + HERO[p.hero].speed, { pid: p.id });
        if (!Object.keys(opts).length) { s.phase = 'battle'; log(s, p.name + ': убежать не вышло (' + n + '), бой продолжается.'); return null; }
        s.opts = opts; s.steps = n; s.phase = 'move'; log(s, p.name + ': выпало ' + n + '. Беги!'); return null; }
    case 'end':
      if (a.t === 'done') { endTurn(s); return null; }
      if (a.t === 'drive') return drive(s, p);
      if (a.t === 'board') {
        const c = a.cell;
        if (p.planks < 1 || !s.passed.includes(c) || !nbrs(p.cell).includes(c) || !'DW'.includes(kindAt(c)) || s.boards.includes(c) || monAt(s, c) || heroAt(s, c)) return 'bad';
        p.planks--; s.boards.push(c); log(s, p.name + ' забил баррикадой ' + (kindAt(c) === 'D' ? 'дверь' : 'окно') + '.'); return null;
      }
      if (a.t === 'give') {
        const q = s.players[a.to], w = String(a.what);
        if (!q || q === p || !q.alive || !(nbrs(p.cell).includes(q.cell) || (p.cell === q.cell && isShared(p.cell)))) return 'bad';
        if (w === 'potion' && p.potions) { p.potions--; q.potions++; }
        else if (w === 'planks' && p.planks) { p.planks--; q.planks++; }
        else if ((w === 'key' || w === 'crystal') && p[w]) { p[w] = false; q[w] = true; }
        else if (w.startsWith('w:') && p.w.includes(w.slice(2))) { p.w.splice(p.w.indexOf(w.slice(2)), 1); q.w.push(w.slice(2)); }
        else return 'bad';
        log(s, p.name + ' передал вещь игроку ' + q.name + '.'); return null;
      }
      return 'bad';
    case 'groll': {
      if (a.t === 'gspin') {
        const m = s.mons.find(x => x.id === a.m); if (!m || (s.mons.length > 1 && s.lastMon === m.id)) return 'bad';
        const k = spinFor(s, isDigit), n = digit(k), d = MON[m.k];
        const steps = Math.max(1, n + d.mv);
        const opts = reachable(s, m.cell, steps, { mid: m.id });
        if (!Object.keys(opts).length) { s.lastMon = m.id; log(s, p.name + ': монстру некуда идти.'); endTurn(s); return null; }
        s.gsel = m.id; s.opts = opts; s.phase = 'gmove'; log(s, p.name + ' двигает: ' + d.name + ' (шагов: ' + steps + ').'); return null;
      }
      if (a.t === 'gbreak') {
        const m = s.mons.find(x => x.id === a.m); if (!m || !nbrs(m.cell).includes(a.cell) || !s.boards.includes(a.cell)) return 'bad';
        const k = spinFor(s, () => true); s.lastMon = m.id;
        if (k === 'teeth') { s.boards.splice(s.boards.indexOf(a.cell), 1); log(s, MON[m.k].name + ' ломает баррикаду!'); }
        else log(s, MON[m.k].name + ' бьёт баррикаду, но она держится.');
        endTurn(s); return null;
      }
      if (a.t === 'gstay') { endTurn(s); return null; }
      return 'bad';
    }
    case 'gmove': {
      if (a.t === 'gstay') { endTurn(s); return null; }
      if (a.t !== 'gmove' || !s.opts || !(String(a.dest) in s.opts)) return 'bad';
      const m = s.mons.find(x => x.id === s.gsel); m.cell = a.dest; s.lastMon = m.id; s.opts = null; s.gsel = null;
      const h = heroAt(s, m.cell);
      if (h) { log(s, MON[m.k].name + ' напал на ' + h.name + '!'); startBattle(s, h, m, 'endturn'); return null; }
      endTurn(s); return null;
    }
  }
  return 'bad';
}
function drive(s, p) {
  if (!canDrive(s, p)) return 'bad';
  s.winners = s.players.filter(q => q.alive && CARS.includes(q.cell)).map(q => q.id);
  s.phase = 'over'; s.fx = 'win'; s.opts = null;
  log(s, 'Врата Башни открыты! Победили: ' + s.winners.map(i => s.players[i].name).join(', ') + '.');
  return null;
}
function breakBoard(s, p, a) {
  if (!s.boards.includes(a.cell) || !nbrs(p.cell).includes(a.cell)) return 'bad';
  let ok = false;
  if (a.how === 'fireball') { if (!p.w.includes('fireball')) return 'bad'; p.w.splice(p.w.indexOf('fireball'), 1); ok = true; }
  else { const k = spinFor(s, k => !isDigit(k)); ok = (k === 'sword' && hasMelee(p)) || (k === 'aim' && hasRanged(p)); }
  if (ok) { s.boards.splice(s.boards.indexOf(a.cell), 1); log(s, p.name + ' пробил баррикаду!'); }
  else log(s, p.name + ' бьёт по баррикаде, но она держится.');
  endTurn(s); return null;
}
function setOffline(s, owner, off) {
  const i = s.offline.indexOf(owner);
  if (off && i < 0) s.offline.push(owner);
  if (!off && i >= 0) s.offline.splice(i, 1);
  if (off && s.phase !== 'over' && actor(s).owner === owner) endTurn(s);
}

root.Engine = { newGame, act, setOffline, setRng, reachable, canDrive, adjacentBoards, kindAt, isPath, nbrs, isShared, hasMelee, hasRanged,
  MAP, W, N, START, CARS, MON, WEAPON, ITEM, HERO, WHEEL, testing: { resolve, startBattle, endTurn, spinFor } };
if (typeof module !== 'undefined') module.exports = root.Engine;
})(typeof window !== 'undefined' ? window : globalThis);
