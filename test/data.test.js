// Run: node --test
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const B = require('../docs/data.js');
const src = fs.readFileSync(path.join(__dirname, '../docs/app.js'), 'utf8');
const list = (name) => eval(src.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n  \\]);`))[1]);
const SIX = list('SIX'), PICKS = list('PICKS'), TEAM = list('TEAM'), EACH = list('EACH'), boss = ['wizard', '1-60', 'H'];

test('216 builds, each part has a picture', () => {
  assert.equal(B.ALL.length, 216);
  for (const t of [B.BLADES, B.RATCHETS, B.BITS]) for (const k of Object.keys(t)) assert.ok(fs.existsSync(path.join(__dirname, `../docs/img/${k}.webp`)), k);
});
test('every listed fight is fair and can be built at the same time', () => {
  for (const [x, y] of [...SIX, ...PICKS]) {
    const a = B.parse(x), b = B.parse(y);
    assert.ok(a && b && !B.share(a, b), `${x} ${y} share a part`);
    assert.equal(B.verdict(B.chance(a, b)), 'fair', `${x} v ${y} ${B.chance(a, b)}`);
  }
});
test('the six-top set uses all 18 parts once; the team repeats none', () => {
  assert.equal(new Set(SIX.flatMap(([x, y]) => [...B.parse(x), ...B.parse(y)])).size, 18);
  assert.equal(new Set(TEAM.flatMap(([x]) => B.parse(x))).size, 9);
});
test('the boss is the strongest build and has no fair rival', () => {
  assert.ok(B.ALL.every((b) => B.id(b) === B.id(boss) || B.power(b) < B.power(boss)));
  const best = Math.min(...B.ALL.filter((b) => !B.share(b, boss)).map((b) => B.chance(boss, b)));
  assert.ok(best > .6, String(best));
});
test('chances mirror each other, and power stays 0 to 100', () => {
  for (const a of B.ALL) { assert.ok(B.power(a) > 0 && B.power(a) <= 100); for (const b of B.ALL) assert.ok(Math.abs(B.chance(a, b) + B.chance(b, a) - 1) < 1e-9); }
});
test('each blade’s listed best build has a real record or is near its top score', () => {
  for (const [x] of EACH) { const b = B.parse(x), top = Math.max(...B.ALL.filter((c) => c[0] === b[0]).map(B.power)); assert.ok(top - B.power(b) <= 2, `${x} ${B.power(b)} of ${top}`); }
});
test('a head start really does even up the match', () => {
  for (const p of [.65, .7, .75, .8]) assert.ok(B.headStart(p) >= 1);
  assert.equal(B.headStart(.5), 0);
});
test('stock weights match the published totals', () => {
  assert.equal(B.stats(B.stock('wizard')).weight, 43.4);
  assert.equal(B.stats(B.stock('shark')).weight, 45.5);
});
