(function (root) {
'use strict';
const T = {
  meadow: { sky: ['#7ec8ff', '#d8f3ff'], hill: '#7bc86c', ground: '#4fa24a', deco: 'flowers', orb: 'sun' },
  forest: { sky: ['#8fd3a0', '#d9f2c8'], hill: '#3f9a55', ground: '#2d7a3f', deco: 'trees', orb: 'sun' },
  cave: { sky: ['#2b2440', '#5a4a7a'], hill: '#3a3050', ground: '#262036', deco: 'stalac' },
  night: { sky: ['#0f1b3d', '#3a3f78'], hill: '#25305a', ground: '#171f3f', deco: 'stars', orb: 'moon' },
  woods: { sky: ['#14283d', '#35607a'], hill: '#1f4a4a', ground: '#10302f', deco: 'trees', orb: 'moon' },
  water: { sky: ['#9be0ff', '#e6faff'], hill: '#6bbf9a', ground: '#3aa0d8', deco: 'waves', orb: 'sun' },
  castle: { sky: ['#ffb88a', '#ffe7c2'], hill: '#8a8fa6', ground: '#5f647c', deco: 'towers', orb: 'sun' },
  rays: { sky: ['#ffd35c', '#fff3c0'], hill: '#e8a93a', ground: '#c98a22', deco: 'rays' },
  crystal: { sky: ['#1b1038', '#4b2a8a'], hill: '#33206a', ground: '#1f1244', deco: 'gems' },
  swamp: { sky: ['#a8c97a', '#dfe9b0'], hill: '#6f8f3a', ground: '#4a6a2a', deco: 'reeds', orb: 'sun' },
  fog: { sky: ['#b9c2cc', '#e8ecef'], hill: '#8e9aa5', ground: '#6f7c87', deco: 'trees' },
  magic: { sky: ['#4b2a8a', '#c08cff'], hill: '#6a3fb0', ground: '#3c2275', deco: 'stars', orb: 'moon' },
  sunset: { sky: ['#ff7e5f', '#feb47b'], hill: '#7a4f6a', ground: '#4a2f4f', deco: 'none', orb: 'sun' }
};
// карточки: [тема, дополнительные эмодзи [символ, x, y, размер]]
const CARDS = {
  'Крыса': ['cave', [['🧀', 40, 118, 22]]],
  'Гоблин': ['forest', [['🍄', 36, 118, 22], ['🌲', 168, 100, 34]]],
  'Волк': ['woods', [['🌲', 30, 100, 34], ['🌕', 160, 34, 26]]],
  'Скелет': ['cave', [['🦴', 40, 120, 22], ['🕯️', 160, 110, 24]]],
  'Дракончик': ['cave', [['⛰️', 40, 116, 28], ['⛰️', 164, 118, 24]]],
  'Огр': ['swamp', [['🌿', 34, 118, 24], ['🌾', 166, 120, 24]]],
  'Меч': ['rays', [['✨', 40, 40, 22], ['✨', 164, 100, 20]]],
  'Щит': ['rays', [['✨', 164, 38, 22], ['✨', 36, 104, 20]]],
  'Монеты': ['rays', [['💰', 40, 118, 24], ['💰', 164, 112, 20]]],
  'Много монет': ['rays', [['💰', 36, 112, 26], ['💰', 166, 116, 26], ['💰', 150, 130, 20]]],
  'Кристалл': ['crystal', [['✨', 40, 44, 22], ['✨', 164, 96, 22]]],
  'Ручей': ['water', [['🌲', 34, 96, 34], ['🐟', 166, 120, 22]]],
  'Заблудился': ['fog', [['🌲', 30, 96, 34], ['🌲', 170, 100, 30], ['❓', 160, 34, 26]]],
  'Находка в траве': ['meadow', [['🌼', 36, 120, 22], ['🌷', 164, 118, 22]]],
  'Ведьма-воровка': ['night', [['🌙', 160, 34, 26], ['🦇', 40, 40, 22]]],
  'Добрый гном': ['forest', [['🍄', 40, 118, 24], ['🌳', 166, 98, 34]]]
};
// герои: индекс как в HEROES (app.js)
const HEROES = [
  { name: 'Волшебник', title: 'Мастер заклинаний', motto: 'Магия решает всё!', theme: 'magic', extra: [['✨', 40, 40, 22], ['⭐', 164, 96, 20]] },
  { name: 'Эльф', title: 'Лучник леса', motto: 'Стрела летит точно в цель.', theme: 'forest', extra: [['🌳', 34, 98, 34], ['🍃', 166, 40, 22]] },
  { name: 'Рыцарь', title: 'Защитник королевства', motto: 'Вперёд, за Башню!', theme: 'castle', extra: [['🏰', 164, 90, 36], ['🚩', 36, 100, 24]] },
  { name: 'Фея', title: 'Хозяйка волшебной пыльцы', motto: 'Добрая магия творит чудеса.', theme: 'night', extra: [['⭐', 40, 40, 18], ['🌙', 164, 34, 26]] },
  { name: 'Супергерой', title: 'Спаситель города', motto: 'Сила — чтобы помогать!', theme: 'sunset', extra: [['🌆', 164, 100, 34], ['⚡', 38, 46, 22]] },
  { name: 'Вампир', title: 'Граф ночи', motto: 'Ночь — моё время.', theme: 'woods', extra: [['🦇', 40, 40, 24], ['🦇', 164, 60, 18], ['🌕', 160, 30, 24]] },
  { name: 'Кошка', title: 'Ловкая воровка', motto: 'Мягкие лапы — точные прыжки.', theme: 'meadow', extra: [['🐟', 40, 118, 22], ['🌼', 164, 118, 22]] },
  { name: 'Лиса', title: 'Хитрый следопыт', motto: 'Ум лучше силы.', theme: 'forest', extra: [['🍂', 38, 118, 22], ['🌲', 166, 98, 34]] }
];

let uid = 0;
function scene(theme, emoji, extra, size) {
  const t = T[theme] || T.meadow, id = 'g' + (++uid);
  let d = '';
  if (t.orb === 'sun') d += '<circle cx="160" cy="32" r="14" fill="#fff3a0"/><circle cx="160" cy="32" r="22" fill="#fff3a0" opacity=".35"/>';
  if (t.orb === 'moon') d += '<circle cx="160" cy="32" r="13" fill="#f4f1d0"/><circle cx="166" cy="29" r="11" fill="' + t.sky[0] + '" opacity=".8"/>';
  if (t.deco === 'stars') for (const [x, y, r] of [[20, 20, 1.6], [50, 40, 1.2], [80, 14, 1.8], [120, 30, 1.3], [24, 66, 1.2], [140, 60, 1.6], [96, 52, 1]])
    d += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff"/>';
  if (t.deco === 'rays') for (let i = 0; i < 12; i++)
    d += '<polygon points="100,95 ' + (100 - 9) + ',-20 ' + (100 + 9) + ',-20" fill="#fff" opacity=".28" transform="rotate(' + (i * 30 - 165) + ' 100 95)"/>';
  if (t.deco === 'towers') d += '<g fill="#a5a8bd"><rect x="22" y="70" width="26" height="50"/><polygon points="18,70 52,70 35,48"/><rect x="152" y="62" width="30" height="58"/><polygon points="148,62 186,62 167,38"/><rect x="88" y="84" width="24" height="36"/></g>';
  d += '<path d="M0 108 Q50 78 100 100 T200 92 V150 H0Z" fill="' + t.hill + '"/>';
  d += '<path d="M0 124 Q60 108 110 122 T200 118 V150 H0Z" fill="' + t.ground + '"/>';
  if (t.deco === 'trees') for (const [x, y] of [[18, 98], [176, 96], [42, 104], [152, 104]])
    d += '<rect x="' + (x - 2) + '" y="' + y + '" width="4" height="12" fill="#5a3a1c"/><polygon points="' + (x - 14) + ',' + (y + 2) + ' ' + (x + 14) + ',' + (y + 2) + ' ' + x + ',' + (y - 28) + '" fill="#1f6b3a"/><polygon points="' + (x - 11) + ',' + (y - 14) + ' ' + (x + 11) + ',' + (y - 14) + ' ' + x + ',' + (y - 38) + '" fill="#2a8a4a"/>';
  if (t.deco === 'flowers') for (const [x, y, c] of [[14, 130, '#ff6b9a'], [34, 138, '#ffd23f'], [168, 132, '#ff6b9a'], [186, 140, '#fff'], [60, 142, '#ffd23f'], [140, 142, '#ff6b9a']])
    d += '<circle cx="' + x + '" cy="' + y + '" r="3.5" fill="' + c + '"/><circle cx="' + x + '" cy="' + y + '" r="1.3" fill="#c0392b"/>';
  if (t.deco === 'stalac') {
    for (const x of [14, 46, 84, 120, 158, 188]) d += '<polygon points="' + (x - 10) + ',0 ' + (x + 10) + ',0 ' + x + ',' + (22 + (x % 3) * 8) + '" fill="#201a30"/>';
    for (const x of [30, 100, 176]) d += '<polygon points="' + (x - 9) + ',150 ' + (x + 9) + ',150 ' + x + ',128" fill="#1a1428"/>';
  }
  if (t.deco === 'waves') for (const y of [126, 136, 146])
    d += '<path d="M0 ' + y + ' q12 -8 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0" fill="none" stroke="#e6faff" stroke-width="2" opacity=".7"/>';
  if (t.deco === 'gems') for (const [x, y, c] of [[24, 124, '#7be3ff'], [60, 134, '#ff7bd3'], [150, 128, '#7bffb0'], [180, 136, '#7be3ff'], [100, 140, '#c79bff']])
    d += '<polygon points="' + x + ',' + (y - 14) + ' ' + (x + 8) + ',' + (y - 4) + ' ' + x + ',' + (y + 6) + ' ' + (x - 8) + ',' + (y - 4) + '" fill="' + c + '" stroke="#fff" stroke-width="1" opacity=".9"/>';
  if (t.deco === 'reeds') for (const x of [16, 24, 172, 184, 60, 140])
    d += '<line x1="' + x + '" y1="140" x2="' + (x + 2) + '" y2="108" stroke="#3a5a1e" stroke-width="2.5"/><ellipse cx="' + (x + 2) + '" cy="106" rx="3" ry="8" fill="#6b4a2a"/>';
  d += '<ellipse cx="100" cy="128" rx="38" ry="7" fill="#000" opacity=".28"/>';
  for (const [e, x, y, s] of (extra || []))
    d += '<text x="' + x + '" y="' + y + '" font-size="' + s + '" text-anchor="middle" dominant-baseline="central">' + e + '</text>';
  d += '<text x="100" y="82" font-size="82" text-anchor="middle" dominant-baseline="central" style="filter:drop-shadow(0 4px 3px rgba(0,0,0,.45))">' + emoji + '</text>';
  return '<svg viewBox="0 0 200 150" class="art" style="width:' + (size || '100%') + '" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t.sky[0] + '"/><stop offset="1" stop-color="' + t.sky[1] + '"/></linearGradient></defs><rect width="200" height="150" fill="url(#' + id + ')"/>' + d + '</svg>';
}
const CARD_FILES = { 'Крыса': 'c_krysa', 'Гоблин': 'c_goblin', 'Волк': 'c_volk', 'Скелет': 'c_skelet', 'Дракончик': 'c_drakonchik', 'Огр': 'c_ogr',
  'Меч': 'c_mech', 'Щит': 'c_shchit', 'Монеты': 'c_monety', 'Много монет': 'c_mnogo', 'Кристалл': 'c_kristall', 'Ручей': 'c_ruchey',
  'Заблудился': 'c_zabludilsya', 'Находка в траве': 'c_nahodka', 'Ведьма-воровка': 'c_vedma', 'Добрый гном': 'c_gnom' };
const HERO_FILES = ['h_volshebnik', 'h_elf', 'h_rycar', 'h_feya', 'h_geroy', 'h_vampir', 'h_koshka', 'h_lisa'];
// описание и значок-число для крупной карты
const TEXT = {
  'Крыса': 'Огромная крыса грызёт всё подряд.', 'Гоблин': 'Хитрый гоблин прячется в лесу.', 'Волк': 'Серый волк охраняет эти места.',
  'Скелет': 'Старый воин не хочет упокоиться.', 'Дракончик': 'Огнедышащий хранитель сокровищ.', 'Огр': 'Огромный и очень сильный. Берегись дубины!',
  'Меч': 'Острый волшебный клинок.', 'Щит': 'Крепкий щит спасает от одной потери ❤️.', 'Монеты': 'Горстка блестящих монет.',
  'Много монет': 'Полный сундук сокровищ!', 'Кристалл': 'Светящийся кристалл. Нужен для победы!', 'Ручей': 'Чистая вода лечит усталость.',
  'Заблудился': 'Туман сгустился — ты потерял тропу.', 'Находка в траве': 'Под грибом блестит монетка.',
  'Ведьма-воровка': 'Ведьма стащила твою монетку.', 'Добрый гном': 'Гном делится золотом с путником.'
};
const EFFECT = {
  'Меч': ['+1', 'Сила'], 'Щит': ['🛡️', 'защита'], 'Монеты': ['+1', '💰'], 'Много монет': ['+2', '💰'], 'Кристалл': ['+1', '💎'],
  'Ручей': ['+1', '❤️'], 'Заблудился': ['⏭️', 'пропуск'], 'Находка в траве': ['+1', '💰'], 'Ведьма-воровка': ['−1', '💰'], 'Добрый гном': ['+2', '💰']
};
function wrap(file, svg, size) {
  return '<div class="aw" style="width:' + (size || '100%') + '">' + svg + '<img src="art/' + file + '.jpg" alt="" onerror="this.remove()"></div>';
}
function card(c, size) { const a = CARDS[c.name] || ['meadow', []]; return wrap(CARD_FILES[c.name] || 'x', scene(a[0], c.emoji, a[1], '100%'), size); }
function hero(i, size) { const h = HEROES[i]; return wrap(HERO_FILES[i], scene(h.theme, root.HERO_EMOJI[i], h.extra, '100%'), size); }
root.Art = { card, hero, HEROES, TEXT, EFFECT, FILES: HERO_FILES };
})(window);
