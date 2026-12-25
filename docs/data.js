// Everything Bey Lab knows about the parts, and the maths behind "is it fair?".
// Plain script: the page reads window.BEY, the tests read module.exports.
(() => {
  // a, d, s = attack, defense, stamina as printed on the boxes. w = grams.
  const BLADES = {
    wizard: { name: 'Wand Wizard', jp: 'Wizard Rod', type: 'Stamina', a: 15, d: 25, s: 60, w: 35.3, base: 42, say: 'Round and smooth. It spins the longest.' },
    shark: { name: 'Scale Shark', jp: 'Shark Scale', type: 'Attack', a: 70, d: 15, s: 15, w: 37.6, base: 38, say: 'It scoops under other tops.' },
    wyvern: { name: 'Hover Wyvern', jp: 'Wyvern Hover', type: 'Defense', a: 13, d: 60, s: 27, w: 35.1, base: 34, say: 'Curved like a potato chip. Hits bounce off it.' },
    drake: { name: 'Impact Drake', jp: 'Impact Drake', type: 'Attack', a: 75, d: 25, s: 10, w: 39, base: 27, say: 'The heaviest blade. It hits hard, then gets tired.' },
    hammer: { name: 'Hammer Incendio', jp: 'Hells Hammer', type: 'Balance', a: 50, d: 25, s: 25, w: 33, base: 20, say: 'Three hammers smash down. It is a bit light.' },
    croc: { name: 'Bite Croc', jp: 'Croc Crunch', type: 'Attack', a: 65, d: 27, s: 23, w: 34, base: 20, say: 'Two big jaws. Go for a fast knockout.' },
  };
  const RATCHETS = {
    '1-60': { from: 'wizard', a: 17, d: 9, s: 4, h: 60, w: 6, base: 20, say: 'Low, with one big bump. Tournament players love it.' },
    '4-50': { from: 'shark', a: 12, d: 13, s: 5, h: 50, w: 5.9, base: 15, say: 'The lowest one. It helps you hit under other tops.' },
    '3-85': { from: 'wyvern', a: 5, d: 15, s: 10, h: 85, w: 4.7, base: 5, say: 'The tallest and lightest. It is easy to hit.' },
    '9-60': { from: 'drake', a: 13, d: 10, s: 7, h: 60, w: 6.2, base: 19, say: 'Low, with nine small bumps. It is hard to burst.' },
    '3-70': { from: 'hammer', a: 15, d: 8, s: 7, h: 70, w: 6.4, base: 15, say: 'A little taller, with three wide bumps.' },
    '2-60': { from: 'croc', a: 10, d: 13, s: 7, h: 60, w: 6.2, base: 8, say: 'Two big bumps that catch. It can burst.' },
  };
  const BITS = {
    R: { name: 'Rush', from: 'wizard', type: 'Attack', a: 40, d: 10, s: 20, dash: 30, burst: 80, w: 2.1, base: 20, say: 'It zooms around and dashes on the rail.' },
    UF: { name: 'Under Flat', from: 'shark', type: 'Attack', a: 55, d: 5, s: 5, dash: 35, burst: 80, w: 2, base: 11, say: 'Fast and very low. It runs out of spin early.' },
    N: { name: 'Needle', from: 'wyvern', type: 'Defense', a: 10, d: 50, s: 30, dash: 10, burst: 30, w: 2, base: 10, say: 'It stands still on a sharp point. It can burst.' },
    LR: { name: 'Low Rush', from: 'drake', type: 'Attack', a: 45, d: 5, s: 15, dash: 35, burst: 80, w: 1.9, base: 20, say: 'Like Rush, but lower. It sneaks under other tops.' },
    H: { name: 'Hexa', from: 'hammer', type: 'Balance', a: 30, d: 35, s: 20, dash: 15, burst: 80, w: 2.6, base: 19, say: 'It stays in the middle. If it tips, it rocks back up.' },
    Q: { name: 'Quake', from: 'croc', type: 'Attack', a: 55, d: 15, s: 5, dash: 25, burst: 80, w: 2.2, base: 5, say: 'It hops! Even you will not know where it goes.' },
  };
  const STOCK = { wizard: ['1-60', 'R'], shark: ['4-50', 'UF'], wyvern: ['3-85', 'N'], drake: ['9-60', 'LR'], hammer: ['3-70', 'H'], croc: ['2-60', 'Q'] };

  // Parts that work better (or worse) together than they do alone.
  const PAIR = {
    wizard: { H: 12, R: -6, LR: -6, N: -2, UF: -8, Q: -3, '1-60': 3 },
    shark: { LR: 6, R: 5, H: -3, N: -2, UF: 2, '4-50': 4, '3-70': 3 },
    wyvern: { R: 4, LR: 3, H: -3, '9-60': 4 },
    drake: { LR: 4, R: 1, N: -4, UF: 1, '9-60': 3, '1-60': -1 },
    hammer: { LR: 1, '3-70': 1 },
    croc: { LR: 4, R: 2, H: -4, N: -5, UF: 2, Q: 1 },
  };
  // Blades that do better than usual against one other blade.
  const BEATS = { drake: { shark: 4, wyvern: 4 }, wizard: { drake: 5, shark: 2 }, croc: { wizard: 5 }, wyvern: { wizard: 3 }, shark: { croc: 2 } };

  // Tournament record: [times in the top cut, % of those that came 1st]. Beywatch, all time, read 25 Dec 2026.
  const RECORD = {
    'wizard_1-60_H': [3264, 35.9], 'shark_1-60_LR': [257, 35.4], 'shark_1-60_R': [243, 36.2], 'shark_4-50_LR': [203, 36],
    'wizard_9-60_H': [176, 31.8], 'wyvern_9-60_R': [171, 37.4], 'shark_9-60_LR': [107, 36.4], 'wyvern_9-60_LR': [103, 38.8],
    'wyvern_1-60_LR': [96, 38.5], 'wyvern_1-60_R': [86, 32.6], 'shark_4-50_R': [27, 44.4], 'shark_4-50_UF': [23, 26.1],
    'drake_9-60_LR': [22, 40.9], 'shark_3-70_LR': [20, 55], 'drake_9-60_R': [12, 25], 'drake_1-60_R': [11, 18.2],
    'drake_1-60_LR': [10, 40], 'drake_1-60_H': [9, 22.2], 'shark_3-70_R': [9, 33.3], 'hammer_3-70_H': [8, 12.5], 'shark_4-50_H': [8, 12.5],
  };

  const id = (b) => b.join('_');
  const parse = (s) => { const p = String(s).split('_'); return BLADES[p[0]] && RATCHETS[p[1]] && BITS[p[2]] && p.length === 3 ? p : null; };
  const title = (b) => `${BLADES[b[0]].name} ${b[1]} ${BITS[b[2]].name}`;
  const stock = (k) => [k, ...STOCK[k]];
  const isStock = (b) => STOCK[b[0]][0] === b[1] && STOCK[b[0]][1] === b[2];
  const share = (x, y) => x.some((p, i) => p === y[i]);

  function power([b, r, t]) {
    const p = PAIR[b];
    return BLADES[b].base + RATCHETS[r].base + BITS[t].base + (p[r] || 0) + (p[t] || 0) - (r === '3-85' && t === 'N' ? 2 : 0);
  }
  // Chance that x beats y in one battle, before any home results.
  function chance(x, y) {
    const edge = (BEATS[x[0]]?.[y[0]] || 0) - (BEATS[y[0]]?.[x[0]] || 0);
    const p = 1 / (1 + 10 ** (-(power(x) - power(y) + edge) / 40));
    return Math.min(.95, Math.max(.05, p));
  }
  // Mix in real battles at home: the estimate counts as much as 8 battles.
  const blend = (p, wins, losses) => (p * 8 + wins) / (8 + wins + losses);
  function verdict(p) {
    const off = Math.abs(p - .5);
    return off <= .06 ? 'fair' : off <= .12 ? 'close' : off <= .22 ? 'tilted' : 'mismatch';
  }
  // Points the weaker side should start with, first to 4, so the match is as even as it can be.
  // A win is worth 1, 2 or 3 points; we guess half are spin finishes (1), 40% are 2s and 10% are 3s.
  function headStart(p) {
    const strong = Math.max(p, 1 - p), odds = [[1, .5], [2, .4], [3, .1]];
    const race = (me, you) => me >= 4 ? 1 : you >= 4 ? 0 : odds.reduce((t, [pt, o]) => t + o * (strong * race(me + pt, you) + (1 - strong) * race(me, you + pt)), 0);
    let best = 0, gap = 1;
    for (let s = 0; s < 4; s++) { const g = Math.abs(race(0, s) - .5); if (g < gap) { gap = g; best = s; } }
    return best;
  }
  function style([b, , t]) {
    if (t === 'H') return BLADES[b].type === 'Stamina' ? 'Stamina' : 'Balance';
    return BITS[t].type;
  }
  function stats([b, r, t]) {
    const B = BLADES[b], R = RATCHETS[r], T = BITS[t];
    return { Attack: B.a + R.a + T.a, Defense: B.d + R.d + T.d, Stamina: B.s + R.s + T.s, Dash: T.dash, Burst: T.burst, weight: +(B.w + R.w + T.w).toFixed(1), height: R.h };
  }
  const ALL = Object.keys(BLADES).flatMap((b) => Object.keys(RATCHETS).flatMap((r) => Object.keys(BITS).map((t) => [b, r, t])));

  const api = { BLADES, RATCHETS, BITS, STOCK, RECORD, ALL, id, parse, title, stock, isStock, share, power, chance, blend, verdict, headStart, style, stats };
  if (typeof module !== 'undefined') module.exports = api; else window.BEY = api;
})();
