(function (root) {
'use strict';
/* Компьютерный игрок: по состоянию игры выбирает одно допустимое действие. */
const E = root.Engine || require('./engine.js');
const W = E.W;

// расстояние в клетках от набора клеток-источников по проходимым клеткам (без учёта фишек)
function distFrom(s, sources) {
  const d = new Array(E.N).fill(Infinity), boarded = new Set(s.boards), q = [];
  sources.forEach(c => { d[c] = 0; q.push(c); });
  while (q.length) {
    const c = q.shift();
    for (const n of E.nbrs(c)) {
      if (d[n] !== Infinity || E.kindAt(n) === '#' || boarded.has(n)) continue;
      d[n] = d[c] + 1; q.push(n);
    }
  }
  return d;
}
const pick = a => a[Math.floor(Math.random() * a.length)];
const armed = p => E.hasMelee(p) || E.hasRanged(p) || p.w.includes('fireball');

function decide(s) {
  if (s.phase === 'over') return null;
  const p = s.battle ? s.players[s.battle.pid] : s.players[s.turn];
  const carrying = p.key || p.crystal;
  switch (s.phase) {
    case 'roll': {
      if (E.canDrive(s, p)) return { t: 'drive' };
      if (p.potions && p.hearts <= 1) return { t: 'heal' };
      // на Вратах с предметом: ждём напарника с вторым предметом
      if (E.CARS.includes(p.cell) && carrying) return { t: 'stay' };
      return { t: 'spin' };
    }
    case 'move': {
      const opts = Object.keys(s.opts).map(Number), fleeing = !!s.battle;
      const dCar = distFrom(s, E.CARS), dDown = distFrom(s, Object.keys(s.down).map(Number));
      const dFoe = fleeing ? distFrom(s, [s.mons.find(m => m.id === s.battle.foe).cell]) : null;
      let best = opts[0], bs = -Infinity;
      for (const c of opts) {
        let sc = Math.random();
        if (fleeing) { sc += dFoe[c] * 2 - (s.down[c] ? 0.5 : 0); }
        else {
          if (Number.isFinite(dDown[p.cell]) && Number.isFinite(dDown[c])) sc += (dDown[p.cell] - dDown[c]) * 1.2;
          if (s.down[c]) sc += 3;
          if (s.piles[c]) sc += 4;
          if (s.mons.some(m => m.cell === c)) sc += armed(p) ? 0 : -6;
          if (carrying) sc += (dCar[p.cell] - dCar[c]) * 3;
        }
        if (sc > bs) { bs = sc; best = c; }
      }
      return { t: 'move', dest: best };
    }
    case 'ack': return { t: 'ok' };
    case 'flee': return { t: 'spin' };
    case 'battle': {
      const m = s.mons.find(x => x.id === s.battle.foe), boss = !!E.MON[m.k].boss;
      if (p.potions && p.hearts <= 1) return { t: 'heal' };
      if (boss && p.w.includes('msword')) return { t: 'msword' };
      if (!boss && p.w.includes('fireball') && (p.hearts <= 2 || !(E.hasMelee(p) || E.hasRanged(p)))) return { t: 'fireball' };
      return { t: 'fight' };
    }
    case 'end': {
      if (E.canDrive(s, p)) return { t: 'drive' };
      if (p.potions && p.hearts <= 2) return { t: 'heal' };
      if (p.planks > 0 && s.mons.length) {
        const c = s.passed.find(x => E.nbrs(p.cell).includes(x) && 'DW'.includes(E.kindAt(x)) && !s.boards.includes(x) &&
          !s.mons.some(m => m.cell === x) && !s.players.some(q => q.alive && q.cell === x));
        if (c != null) return { t: 'board', cell: c };
      }
      // отдать вещь соседу-живому игроку: бот делится ключом и кристаллом, чтобы их собрали у Врат
      const near = s.players.find(q => q !== p && q.alive && E.nbrs(p.cell).includes(q.cell));
      if (near && p.key && near.crystal) return { t: 'give', to: near.id, what: 'key' };
      return { t: 'done' };
    }
    case 'groll': {
      const ok = s.mons.filter(m => s.mons.length < 2 || m.id !== s.lastMon);
      if (!ok.length) return { t: 'gstay' };
      for (const m of ok) {
        const c = E.nbrs(m.cell).find(x => s.boards.includes(x));
        if (c != null && Math.random() < 0.6) return { t: 'gbreak', m: m.id, cell: c };
      }
      const heroes = s.players.filter(q => q.alive).map(q => q.cell);
      if (!heroes.length) return { t: 'gstay' };
      const dH = distFrom(s, heroes);
      ok.sort((a, b) => dH[a.cell] - dH[b.cell]);
      return { t: 'gspin', m: (Math.random() < 0.75 ? ok[0] : pick(ok)).id };
    }
    case 'gmove': {
      const opts = Object.keys(s.opts).map(Number), heroes = s.players.filter(q => q.alive).map(q => q.cell);
      const dH = distFrom(s, heroes);
      let best = opts[0], bs = Infinity;
      for (const c of opts) { const sc = dH[c] + Math.random() * 0.5; if (sc < bs) { bs = sc; best = c; } }
      return { t: 'gmove', dest: best };
    }
  }
  return null;
}

root.Bot = { decide, distFrom };
if (typeof module !== 'undefined') module.exports = root.Bot;
})(typeof window !== 'undefined' ? window : globalThis);
