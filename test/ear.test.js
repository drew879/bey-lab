// The listening code, fed made-up sound: a bang, then a hum that slides down the way a real top's does.
const test = require('node:test'), assert = require('node:assert'), Ear = require('../docs/ear.js');
const RATE = 48000, AT = 2;
function noise(seed) { let s = seed; const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; return () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()); }
// spins: [when, rpm]. notes: how loud 1x, 2x, 3x, 4x are.
function sound(secs, spins, { loud = .002, notes = [.6, 1, 1, .7], seed = 7 } = {}) {
  const g = noise(seed), x = new Float32Array(RATE * secs); let low = 0;
  for (let i = 0; i < x.length; i++) { const w = g(); low = .98 * low + .03 * w; x[i] = .0004 * (low + .1 * w); }
  spins.forEach(([at, rpm, until = secs], n) => {
    for (let i = at * RATE | 0; i < (at + .6) * RATE; i++) x[i] += .08 * Math.exp(-(i / RATE - at) * 3) * g();
    let hz = rpm / 60, turn = 0;
    for (let i = at * RATE | 0; i < until * RATE; i++) {
      const t = i / RATE - at; hz -= (5e-6 * 60 * hz * hz + .4) / RATE; turn += 2 * Math.PI * hz / RATE;
      notes.forEach((a, h) => { x[i] += loud * Math.min(1, t / .6) * a * Math.sin(turn * (h + 1) + h + n); });
    }
  });
  return x;
}
function listen(x) {
  const ear = new Ear(RATE), W = 16384, got = [];
  for (let t = .4; t < x.length / RATE; t += .09) { const e = Math.floor(t * RATE), o = ear.tick(x.subarray(e - W, e), t); if (o.launch) got.push(o.launch.rpm); }
  return got;
}
const close = (got, want) => { assert.equal(got.length, want.length, `heard ${got}, wanted ${want}`); want.forEach((w, i) => assert.ok(Math.abs(got[i] / w - 1) < .035, `${got[i]} is not close to ${w}`)); };

test('slow, normal and fast launches', () => { for (const rpm of [3000, 4500, 6200, 8000, 11000]) close(listen(sound(6.5, [[AT, rpm]])), [rpm]); });
test('a smooth, quiet spin, without reading double or triple', () => {
  for (const rpm of [3600, 4100, 5200, 6300]) { close(listen(sound(8, [[AT, rpm]], { loud: .00006 })), [rpm]); close(listen(sound(8, [[AT, rpm]], { loud: .0002, notes: [.3, .5, 1, .3] })), [rpm]); }
});
test('launch after launch, with the top picked up in between', () => close(listen(sound(26, [[2, 5400, 7], [11, 4200, 15], [19, 6400, 23]])), [5400, 4200, 6400]));
test('the last top rattling as it slows is not a new launch', () => {
  const x = sound(28, [[AT, 5400]]), g = noise(3);
  for (let i = 20 * RATE; i < 20.6 * RATE; i++) x[i] += .03 * g();
  close(listen(x), [5400]);
});
test('a bang with no spin, or a spin with no launch, is not a launch', () => {
  assert.deepEqual(listen(sound(8, [[AT, 5000, 2.1]])), []);
  assert.deepEqual(listen(sound(9, [[AT, 5000]]).subarray(3 * RATE)), []);
});
