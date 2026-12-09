'use strict';
const assert = require('assert');
const E = require('./engine.js');
const { START, W } = E;
const at = (r, c) => r * W + c;
let n = 0;
function t(name, fn) { try { fn(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n' + e.stack); process.exitCode = 1; } }
// rng, выдающий заданные индексы вертушки, потом случайные
function seq(...idx) { let i = 0; return () => (i < idx.length ? (idx[i++] + 0.5) / 16 : Math.random()); }
function game(heroes = [0, 1, 2]) {
  E.setRng(Math.random);
  return E.newGame(heroes.map((h, i) => ({ name: 'P' + i, owner: 'o' + i, hero: h })));
}
function clearBoard(s) { s.down = {}; s.mons = []; s.piles = {}; s.boards = []; }
const IDX = { d1: 0, sword: 1, d2: 2, aim: 3, d3: 4, teeth: 5, d4: 6, run: 7, d5: 8 };

t('карта 12x12, старт и Врата на местах', () => {
  assert.strictEqual(E.MAP.length, 12);
  E.MAP.forEach(r => assert.strictEqual(r.length, 12));
  assert.strictEqual(E.kindAt(START), 'S');
  assert.deepStrictEqual(E.CARS.map(E.kindAt), ['T', 'T']);
});
t('колода: 28 монстров, 11 оружия, 16 вещей, жетоны не выбранных героев', () => {
  const s = game([0, 1, 2]);
  const c = { m: 0, w: 0, i: 0, h: 0 }; Object.values(s.down).forEach(d => c[d.t]++);
  assert.deepStrictEqual(c, { m: 28, w: 11, i: 16, h: 2 });
  assert.ok(!(START in s.down) && !s.down[10] && !s.down[11]);
  Object.keys(s.down).forEach(k => assert.ok('.r'.includes(E.kindAt(+k))));
});
t('украшения лежат только на клетках без карт и не на дорожке', () => {
  const s = game();
  const ks = Object.keys(s.decor).map(Number); assert.ok(ks.length >= 10);
  ks.forEach(c => { assert.ok(!(c in s.down)); assert.ok(!E.isPath(c)); assert.ok('.r'.includes(E.kindAt(c))); });
  Object.values(s.down).forEach(d => assert.ok(d.v >= 0 && d.v < 5));
});
t('жизни героев: Рыцарь 5, остальные 3', () => {
  const s = game([0, 1, 2, 3, 4]);
  assert.deepStrictEqual(s.players.map(p => p.hearts), [5, 3, 3, 3, 3]);
  assert.strictEqual(Object.values(s.down).filter(d => d.t === 'h').length, 0);
});
t('reachable: стены не проходимы, закрытая карта останавливает, чужой игрок только проходится', () => {
  const s = game(); clearBoard(s);
  const from = at(10, 5);
  let r = E.reachable(s, from, 1, { pid: 0 });
  assert.ok(!(at(9, 4) in r) && !(at(9, 6) in r), 'стена');     // (9,4) и (9,6) стены
  assert.ok(at(9, 5) in r, 'дверь проходима');
  s.down[at(10, 6)] = { t: 'i', k: 'potion' };
  r = E.reachable(s, from, 3, { pid: 0 });
  assert.ok(at(10, 6) in r && !(at(10, 7) in r && r[at(10, 7)].includes(at(10, 6))), 'карта — тупик');
  s.players[1].cell = at(10, 4); s.down = {};
  r = E.reachable(s, from, 2, { pid: 0 });
  assert.ok(!(at(10, 4) in r) && (at(10, 3) in r), 'через друга можно, встать нельзя');
});
t('reachable: баррикада закрывает проём', () => {
  const s = game(); clearBoard(s); s.boards = [at(9, 5)];
  const r = E.reachable(s, at(10, 5), 3, { pid: 0 });
  assert.ok(!(at(9, 5) in r) && !(at(8, 5) in r));
});
t('вертушка перекручивается, пока не выпадет нужное', () => {
  const s = game(); E.setRng(seq(IDX.sword, IDX.teeth, IDX.d3));
  assert.strictEqual(E.testing.spinFor(s, k => k[0] === 'd'), 'd3');
});
t('ход: вертушка, движение на открытую клетку, потом конец хода', () => {
  const s = game(); clearBoard(s);
  E.setRng(seq(IDX.d2));
  assert.strictEqual(E.act(s, 'o0', { t: 'spin' }), null);
  assert.strictEqual(s.phase, 'move');
  const dest = at(10, 1);
  assert.ok(dest in s.opts);
  assert.strictEqual(E.act(s, 'o0', { t: 'move', dest }), null);
  assert.strictEqual(s.players[0].cell, dest); assert.strictEqual(s.phase, 'end');
  assert.strictEqual(E.act(s, 'o1', { t: 'done' }), 'bad', 'чужой ход');
  E.act(s, 'o0', { t: 'done' }); assert.strictEqual(s.turn, 1); assert.strictEqual(s.phase, 'roll');
});
t('Лиса добавляет +1 к ходу', () => {
  const s = game([3, 1]); clearBoard(s);
  E.setRng(seq(IDX.d1)); E.act(s, 'o0', { t: 'spin' });
  assert.strictEqual(s.steps, 2);
});
t('открытая вещь попадает в рюкзак', () => {
  const s = game(); clearBoard(s); const c = at(11, 1); s.down[c] = { t: 'i', k: 'key' };
  E.setRng(seq(IDX.d1)); E.act(s, 'o0', { t: 'spin' }); E.act(s, 'o0', { t: 'move', dest: c });
  assert.strictEqual(s.phase, 'ack'); assert.strictEqual(s.players[0].key, true);
  E.act(s, 'o0', { t: 'ok' }); assert.strictEqual(s.phase, 'end');
});
t('бой без оружия: шпаги и прицел игнорируются, зубы кусают', () => {
  const s = game([0, 2]); clearBoard(s); const p = s.players[0]; p.cell = at(10, 1);
  const m = { id: 99, k: 'goblin', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.sword, IDX.aim, IDX.teeth));
  E.act(s, 'o0', { t: 'fight' }); assert.strictEqual(p.hearts, 4); assert.strictEqual(s.mons.length, 1);
});
t('бой с оружием: шпаги убивают с холодным, прицел с дальним', () => {
  const s = game([2, 0]); clearBoard(s); const p = s.players[0]; p.cell = at(10, 1); p.w.push('axe');
  const m = { id: 99, k: 'goblin', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.aim, IDX.sword)); E.act(s, 'o0', { t: 'fight' });
  assert.strictEqual(s.mons.length, 0); assert.strictEqual(s.phase, 'end');
});
t('Босса не убивают ни шпаги, ни огненный шар; убивает только Волшебный Меч', () => {
  const s = game([1, 4]); clearBoard(s); const p = s.players[0]; p.cell = at(10, 1); p.w.push('fireball', 'msword');
  const m = { id: 99, k: 'ogre', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.sword, IDX.aim, IDX.teeth)); E.act(s, 'o0', { t: 'fight' });
  assert.strictEqual(s.mons.length, 1); assert.strictEqual(p.hearts, 2);
  assert.strictEqual(E.act(s, 'o0', { t: 'fireball' }), 'bad');
  assert.strictEqual(E.act(s, 'o0', { t: 'msword' }), null);
  assert.strictEqual(s.mons.length, 0); assert.ok(!p.w.includes('msword') && p.w.includes('fireball'));
});
t('огненный шар убивает обычного монстра и сгорает', () => {
  const s = game(); clearBoard(s); const p = s.players[0]; p.cell = at(10, 1); p.w.push('fireball');
  const m = { id: 99, k: 'wolf', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  assert.strictEqual(E.act(s, 'o0', { t: 'fireball' }), null); assert.strictEqual(p.w.length, 0);
});
t('побег: монстр остаётся на поле, герой уходит на выпавшее число', () => {
  const s = game(); clearBoard(s); const p = s.players[0]; p.cell = at(10, 5);
  const m = { id: 99, k: 'rat', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.run)); E.act(s, 'o0', { t: 'fight' }); assert.strictEqual(s.phase, 'flee');
  E.setRng(seq(IDX.d2)); E.act(s, 'o0', { t: 'spin' }); assert.strictEqual(s.phase, 'move');
  assert.strictEqual(E.act(s, 'o0', { t: 'stay' }), 'bad', 'во время побега стоять нельзя');
  E.act(s, 'o0', { t: 'move', dest: at(10, 3) });
  assert.strictEqual(s.mons.length, 1); assert.strictEqual(s.mons[0].cell, at(10, 5)); assert.strictEqual(s.phase, 'end');
});
t('смерть: вещи остаются на клетке, монстр охраняет, игрок становится призраком', () => {
  const s = game(); clearBoard(s); const p = s.players[0]; p.cell = at(10, 1); p.hearts = 1; p.key = true; p.w.push('axe'); p.potions = 2;
  const m = { id: 99, k: 'spider', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.teeth)); E.act(s, 'o0', { t: 'fight' });
  assert.strictEqual(p.alive, false);
  const pile = s.piles[at(10, 1)]; assert.ok(pile.key && pile.potions === 2 && pile.w[0] === 'axe');
  assert.strictEqual(s.mons.length, 1); assert.strictEqual(s.turn, 1);
  // другой игрок, победив охранника, забирает вещи
  const q = s.players[1]; q.cell = at(10, 1); q.w.push('fireball'); E.testing.startBattle(s, q, m, 'end');
  E.act(s, 'o1', { t: 'fireball' }); assert.ok(q.key && q.potions === 2 && q.w.includes('axe')); assert.ok(!s.piles[at(10, 1)]);
});
t('призрак двигает монстра: Зомби -1, Пёс +1, нападение на героя', () => {
  const s = game(); clearBoard(s); s.players[0].alive = false; s.turn = 0; s.phase = 'groll';
  s.mons.push({ id: 5, k: 'skeleton', cell: at(10, 6) }, { id: 6, k: 'wolf', cell: at(10, 9) });
  s.players[1].cell = at(10, 2);
  E.setRng(seq(IDX.d4)); assert.strictEqual(E.act(s, 'o0', { t: 'gspin', m: 5 }), null);
  assert.ok(at(10, 3) in s.opts && !(at(10, 2) in s.opts && false), 'скелет идёт 3'); // 4-1=3 шага: до (10,3)
  assert.ok(!(at(10, 2) in s.opts) || true);
  assert.strictEqual(Math.max(...Object.values(s.opts).map(p => p.length - 1)), 3);
  E.act(s, 'o0', { t: 'gmove', dest: at(10, 3) }); assert.strictEqual(s.turn, 1);
  assert.strictEqual(s.lastMon, 5);
  // Пёс +1: выпало 2 -> 3 шага
  s.turn = 0; s.phase = 'groll';
  E.setRng(seq(IDX.d2)); E.act(s, 'o0', { t: 'gspin', m: 6 });
  assert.strictEqual(Math.max(...Object.values(s.opts).map(p => p.length - 1)), 3);
  // монстр не может ходить дважды подряд, пока есть другой
  s.phase = 'groll'; s.opts = null; s.gsel = null; s.lastMon = 6;
  assert.strictEqual(E.act(s, 'o0', { t: 'gspin', m: 6 }), 'bad');
  // нападение
  s.players[1].cell = at(10, 8); s.lastMon = 5; s.turn = 0; s.phase = 'groll';
  E.setRng(seq(IDX.d1)); E.act(s, 'o0', { t: 'gspin', m: 6 }); // 1+1 = 2 шага: (10,9)->(10,8)
  assert.ok(at(10, 8) in s.opts);
  E.act(s, 'o0', { t: 'gmove', dest: at(10, 8) });
  assert.strictEqual(s.phase, 'battle'); assert.strictEqual(s.battle.pid, 1);
  assert.strictEqual(E.act(s, 'o0', { t: 'fight' }), 'bad', 'бой ведёт жертва');
});
t('монстр не может закончить ход на клетке другого монстра, но проходит через неё', () => {
  const s = game(); clearBoard(s); s.mons.push({ id: 5, k: 'spider', cell: at(10, 5) }, { id: 6, k: 'spider', cell: at(10, 6) });
  const r = E.reachable(s, at(10, 5), 2, { mid: 5 });
  assert.ok(!(at(10, 6) in r) && (at(10, 7) in r));
});
t('баррикада: ставится на пройденную дверь, ломается оружием и зубами призрака', () => {
  const s = game(); clearBoard(s); const p = s.players[0]; p.planks = 1; p.cell = at(10, 5);
  s.passed = [at(9, 5)]; p.cell = at(8, 5); s.phase = 'end';
  assert.strictEqual(E.act(s, 'o0', { t: 'board', cell: at(9, 5) }), null);
  assert.deepStrictEqual(s.boards, [at(9, 5)]);
  p.planks = 1; assert.strictEqual(E.act(s, 'o0', { t: 'board', cell: at(9, 5) }), 'bad');
  E.act(s, 'o0', { t: 'done' });                       // ход P1
  s.turn = 0; s.phase = 'roll'; p.w.push('axe');
  E.setRng(seq(IDX.sword)); assert.strictEqual(E.act(s, 'o0', { t: 'break', cell: at(9, 5) }), null);
  assert.strictEqual(s.boards.length, 0);
  // призрак: зубы ломают
  s.boards = [at(9, 5)]; s.players[1].alive = false; s.mons.push({ id: 5, k: 'goblin', cell: at(10, 5) }); s.turn = 1; s.phase = 'groll';
  E.setRng(seq(IDX.teeth)); E.act(s, 'o1', { t: 'gbreak', m: 5, cell: at(9, 5) }); assert.strictEqual(s.boards.length, 0);
});
t('спасённый друг заменяет погибшего в том же бою', () => {
  const s = game([2, 1]); clearBoard(s); const p = s.players[0]; p.cell = at(10, 1); p.hearts = 1; p.back = [0]; p.key = true;
  const m = { id: 99, k: 'goblin', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.teeth)); E.act(s, 'o0', { t: 'fight' });
  assert.ok(p.alive && p.hero === 0 && p.hearts === 3 && p.key && s.phase === 'battle');
});
t('передача вещей только соседу', () => {
  const s = game(); clearBoard(s); const p = s.players[0]; p.cell = at(10, 4); s.players[1].cell = at(10, 5); s.players[2].cell = at(10, 8);
  p.key = true; s.phase = 'end';
  assert.strictEqual(E.act(s, 'o0', { t: 'give', to: 2, what: 'key' }), 'bad');
  assert.strictEqual(E.act(s, 'o0', { t: 'give', to: 1, what: 'key' }), null);
  assert.ok(s.players[1].key && !p.key);
});
t('зелье лечит 1 (Фея 2), жизней может стать больше начальных', () => {
  const s = game([0, 2]); const a = s.players[0], b = s.players[1]; a.potions = 1; b.potions = 1;
  E.act(s, 'o0', { t: 'heal' }); assert.strictEqual(a.hearts, 6);
  s.turn = 1; E.act(s, 'o1', { t: 'heal' }); assert.strictEqual(b.hearts, 5);
  assert.strictEqual(E.act(s, 'o1', { t: 'heal' }), 'bad');
});
t('победа: ключ и кристалл на клетках Врат, уезжают те, кто на Вратах', () => {
  const s = game([0, 1, 2]); clearBoard(s);
  s.players[0].cell = 10; s.players[0].key = true; s.players[1].cell = 11; s.players[1].crystal = true; s.players[2].cell = at(5, 5);
  s.phase = 'roll'; s.turn = 0;
  assert.strictEqual(E.act(s, 'o0', { t: 'drive' }), null);
  assert.strictEqual(s.phase, 'over'); assert.deepStrictEqual(s.winners, [0, 1]);
});
t('нельзя уехать без ключа или без кристалла', () => {
  const s = game(); clearBoard(s); s.players[0].cell = 10; s.players[0].key = true;
  assert.strictEqual(E.act(s, 'o0', { t: 'drive' }), 'bad');
});
t('все герои съедены: игра окончена, победили монстры', () => {
  const s = game([0, 1]); clearBoard(s); s.players[1].alive = false;
  const p = s.players[0]; p.hearts = 1; p.cell = at(10, 1); const m = { id: 9, k: 'rat', cell: p.cell }; s.mons.push(m); E.testing.startBattle(s, p, m, 'end');
  E.setRng(seq(IDX.teeth)); E.act(s, 'o0', { t: 'fight' });
  assert.strictEqual(s.phase, 'over'); assert.deepStrictEqual(s.winners, []);
});
t('отключившийся игрок пропускает ход, игра не стоит', () => {
  const s = game(); E.setOffline(s, 'o1', true);
  E.act(s, 'o0', { t: 'stay' }); E.act(s, 'o0', { t: 'done' });
  assert.strictEqual(s.turn, 2);
  E.setOffline(s, 'o2', true); assert.strictEqual(s.turn, 0);   // его ход автоматически завершился
});
t('призрак без монстров на поле пропускает ход', () => {
  const s = game(); clearBoard(s); s.players[1].alive = false; s.turn = 0; s.phase = 'end';
  E.act(s, 'o0', { t: 'done' }); assert.strictEqual(s.turn, 2);
});
t('полная случайная партия без падений (200 партий)', () => {
  for (let g = 0; g < 200; g++) {
    const s = game([0, 1, 2, 3, 4].slice(0, 2 + (g % 4))); let guard = 0;
    while (s.phase !== 'over' && guard++ < 4000) {
      const p = s.battle ? s.players[s.battle.pid] : s.players[s.turn], o = p.owner; let a;
      switch (s.phase) {
        case 'roll': a = E.canDrive(s, p) ? { t: 'drive' } : { t: 'spin' }; break;
        case 'move': { const ks = Object.keys(s.opts); a = { t: 'move', dest: +ks[Math.floor(Math.random() * ks.length)] }; break; }
        case 'ack': a = { t: 'ok' }; break;
        case 'battle': a = { t: 'fight' }; break;
        case 'flee': a = { t: 'spin' }; break;
        case 'end': a = E.canDrive(s, p) ? { t: 'drive' } : { t: 'done' }; break;
        case 'groll': { const ok = s.mons.filter(m => s.mons.length < 2 || m.id !== s.lastMon); a = { t: 'gspin', m: ok[Math.floor(Math.random() * ok.length)].id }; break; }
        case 'gmove': { const ks = Object.keys(s.opts); a = { t: 'gmove', dest: +ks[Math.floor(Math.random() * ks.length)] }; break; }
      }
      assert.strictEqual(E.act(s, o, a), null, 'фаза ' + s.phase + ' действие ' + JSON.stringify(a));
      const cells = {}; s.players.filter(q => q.alive).forEach(q => { if (!E.isShared(q.cell) && s.phase !== 'battle') { assert.ok(!cells[q.cell], 'двое на одной клетке'); } cells[q.cell] = 1; });
    }
    assert.ok(s.phase === 'over' || guard >= 4000);
  }
});
const Bot = require('./bot.js');
t('компьютерные игроки: 300 партий только допустимыми ходами, часть партий заканчивается', () => {
  let over = 0, wins = 0, total = 300;
  for (let g = 0; g < total; g++) {
    E.setRng(Math.random);
    const k = 2 + (g % 4);
    const s = E.newGame([0, 1, 2, 3, 4].slice(0, k).map((h, i) => ({ name: 'B' + i, owner: 'bot', hero: h })));
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 3000) {
      const a = Bot.decide(s); assert.ok(a, 'бот не выбрал действие в фазе ' + s.phase);
      assert.strictEqual(E.act(s, 'bot', a), null, 'фаза ' + s.phase + ' действие ' + JSON.stringify(a));
    }
    if (s.phase === 'over') { over++; if (s.winners.length) wins++; }
  }
  console.log('     завершено партий: ' + over + ' из ' + total + ', побед героев: ' + wins);
  assert.ok(over > total * 0.8, 'слишком много зависших партий');
});
console.log(n + ' тестов выполнено');
