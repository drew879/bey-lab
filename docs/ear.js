// The ear: listens to a launch and works out how fast the top was spinning when it let go.
// A top on a Hexa bit hums once per turn (plus 2x, 3x, 4x that note), and the note slides down
// as it slows. We look for that sliding stack of notes, then follow it back to the launch noise.
// No page code in here, so the tests can feed it recordings: new Ear(sampleRate).tick(samples, seconds).
(() => {
  const LOW = 2000, HIGH = 14500;                    // RPM we will believe
  const WEIGHT = [1, 1, 1, 1, .6, .6];               // trust in 1x..6x of the spin note
  const LOOK = 1.5, LONG = 2.4, N = 8192, TOP = 1000;  // seconds of hum needed (more if it is faint), FFT size, highest Hz used
  const ONE = 6800;                                  // one lone note could be 2x or 3x the real spin, so only believe it below this
  const LOUD = 6, FLOOR = .0015;                     // a launch is this many times louder than the room

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const a = -2 * Math.PI / len, h = len >> 1, c = Math.cos(a), s = Math.sin(a);
      for (let i = 0; i < n; i += len) {
        let wr = 1, wi = 0;
        for (let k = i; k < i + h; k++) {
          const xr = re[k + h] * wr - im[k + h] * wi, xi = re[k + h] * wi + im[k + h] * wr;
          re[k + h] = re[k] - xr; im[k + h] = im[k] - xi; re[k] += xr; im[k] += xi;
          [wr, wi] = [wr * c - wi * s, wr * s + wi * c];
        }
      }
    }
  }
  const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1] || 0; };

  class Ear {
    constructor(rate) {
      this.rate = rate; this.down = Math.max(1, Math.round(rate / 4000)); this.r = rate / this.down; this.df = this.r / N;
      const d = this.down, taps = d * 8 + 1, mid = (taps - 1) / 2, fc = .42 / d;      // low-pass, so nothing folds back
      let sum = 0;
      this.lp = Float32Array.from({ length: taps }, (_, i) => {
        const x = i - mid, v = (x ? Math.sin(2 * Math.PI * fc * x) / (Math.PI * x) : 2 * fc) * (.54 + .46 * Math.cos(Math.PI * x / mid));
        sum += v; return v;
      }).map((v) => v / sum);
      this.bins = Math.floor(TOP / this.df);
      this.room = new Float32Array(this.bins);      // steady sounds (fridge, lights) that we ignore
      this.rows = []; this.levels = []; this.bursts = []; this.hum = null; this.quiet = 0;
    }

    // One moment of sound: how far each note stands out from its neighbours, in dB.
    notes(x) {
      const d = this.down, L = this.lp, m = Math.min(N, Math.floor((x.length - L.length) / d)), re = new Float64Array(N), im = new Float64Array(N);
      for (let i = 0; i < m; i++) {
        let v = 0; for (let k = 0, o = i * d; k < L.length; k++) v += x[o + k] * L[k];
        re[i] = v * (.5 - .5 * Math.cos(2 * Math.PI * i / (m - 1)));
      }
      fft(re, im);
      const db = new Float32Array(this.bins);
      for (let i = 0; i < this.bins; i++) db[i] = 10 * Math.log10(re[i] * re[i] + im[i] * im[i] + 1e-14);
      const step = 16, half = Math.round(36 / this.df), base = [];
      for (let i = 0; i < this.bins + step; i += step) base.push(median(db.subarray(Math.max(0, i - half), Math.min(this.bins, i + half))));
      const out = new Float32Array(this.bins);
      for (let i = 0; i < this.bins; i++) {
        const j = Math.floor(i / step), f = i / step - j;
        out[i] = db[i] - (base[j] * (1 - f) + base[j + 1] * f);
      }
      return out;
    }
    // How well a spin of hz fits one moment. Each note counts up to 24 dB so one loud click can't win.
    fit(row, hz, cap = 24) {
      let s = 0, w = 0;
      for (let h = 0; h < WEIGHT.length; h++) {
        const k = Math.round(hz * (h + 1) / this.df); if (k + 1 >= this.bins) break;
        s += WEIGHT[h] * Math.max(0, Math.min(cap, Math.max(row[k - 1], row[k], row[k + 1]))); w += WEIGHT[h];
      }
      return w ? s / w : 0;
    }
    // Best straight slide through the last LOOK seconds.
    track(rows) {
      const t0 = rows[rows.length - 1].t, lo = LOW / 60, hi = HIGH / 60, all = [];
      let best = { s: -1 };
      const at = (f, v, rs, cap) => { let s = 0; for (const r of rs) s += this.fit(r.n, f + v * (r.t - t0), cap); return s / rs.length; };
      const few = rows.filter((_, i) => i % (rows.length > 22 ? 3 : 2) === 0);
      for (let f = lo; f < hi; f += .5) {
        let top = -1;
        for (let v = 2; v >= -14; v -= 2) { const s = at(f, v, few); if (s > top) top = s; if (s > best.s) best = { s, f, v }; }
        all.push([f, top]);
      }
      const polish = (c) => { let b = { s: -1 }; for (let f = c.f - 1; f <= c.f + 1; f += .1) for (let v = c.v - 2; v <= c.v + 2; v += .5) { const s = at(f, v, rows, 60); if (s > b.s) b = { s, f, v }; } b.s = at(b.f, b.v, rows); return b; };
      const line = (q) => { let s = 0; for (const r of rows) { const k = Math.round((best.f + best.v * (r.t - t0)) * q / this.df); s += Math.max(0, Math.min(24, Math.max(r.n[k - 1] ?? 0, r.n[k] ?? 0, r.n[k + 1] ?? 0))); } return s / rows.length; };
      const mean = (qs) => qs.reduce((s, q) => s + line(q), 0) / qs.length, GAPS = [.37, .43, .62, .71, 1.38, 1.62, 2.38];
      best = polish(best);
      // A faint hum can look like 2x or 3x the real spin. If there are notes sitting halfway or a third of the way between, step down to the real one.
      let gaps = mean(GAPS);
      for (const [d, qs] of [[3, [1 / 3, 2 / 3, 4 / 3, 5 / 3]], [2, [.5, 1.5, 2.5]]]) {
        if (best.f / d < lo || mean(qs) - gaps < .35 * (mean([1, 2]) - gaps)) continue;
        best = polish({ f: best.f / d, v: best.v / d }); gaps = mean(GAPS);
      }
      // Runner-up: any other spin that fits nearly as well. Simple fractions of the winner always half-fit, so they have their own check above.
      let rival = 0;
      for (const [f, s] of all) if (s > rival && ![1 / 3, 1 / 2, 2 / 3, 1, 4 / 3, 3 / 2, 2, 3].some((q) => Math.abs(f - best.f * q) < Math.max(.05 * best.f * q, 7))) rival = s;
      const whole = mean([1, 2, 3]), between = mean([.5, 1.5, 2.5]), heard = [1, 2, 3, 4].filter((q) => line(q) > gaps + 3.5).length;
      const each = rows.map((r) => this.fit(r.n, best.f + best.v * (r.t - t0)));
      return { ...best, t: t0, rival, whole, between, heard, steady: each.filter((e) => e > best.s * .5).length / each.length };
    }

    // x: the newest ~0.35 s of sound. t: the time it ends, in seconds. Returns what just happened.
    tick(x, t) {
      // loudness of the newest 0.1 s, highs only, so the hum itself doesn't count
      const n = Math.round(this.rate * .1); let e = 0;
      for (let i = x.length - n; i < x.length; i++) { const d = x[i] - x[i - 1]; e += d * d; }
      const loud = Math.sqrt(e / n) * this.rate / 48000;
      this.levels.push([t, loud]); while (this.levels[0][0] < t - 6) this.levels.shift();
      const calm = Math.max(FLOOR / 10, median(this.levels.map((l) => l[1]).sort((a, b) => a - b).slice(0, Math.ceil(this.levels.length * .6))));
      const noisy = loud > calm * LOUD && loud > FLOOR;
      const last = this.bursts[this.bursts.length - 1], dt = Math.min(.25, t - (this.was ?? t)); this.was = t;
      if (noisy) {
        if (last && t - last.end < .35) { last.end = t; last.long += dt; if (loud > last.peak) { last.peak = loud; last.at = t - .05; } }
        else this.bursts.push({ start: t - .1, at: t - .05, end: t, long: dt, peak: loud });
      }
      while (this.bursts.length && this.bursts[0].end < t - 8) this.bursts.shift();

      const raw = this.notes(x), row = { t: t - x.length / this.rate / 2, n: raw.map((v, i) => v - Math.max(0, this.room[i])) };
      this.rows.push(row); while (this.rows[0].t < t - 9) this.rows.shift();
      const out = { t, loud, noisy, hum: null, launch: null };

      // keep following a top we already measured
      if (this.hum) {
        const H = this.hum, gap = row.t - H.seen; let b = { s: -1 };
        for (let f = H.hz * (1 - .02 - .06 * gap); f < H.hz * 1.012; f += .1) { const s = this.fit(row.n, f); if (s > b.s) b = { s, f }; }
        if (b.s > H.strong * .45) { H.hz += (b.f - H.hz) * .5; H.seen = row.t; out.hum = H.hz * 60; }
        else if (gap < 1.2) out.hum = H.hz * 60;
        else { this.past = H; this.hum = null; }
      } else if (!noisy) for (let i = 0; i < this.bins; i++) this.room[i] += (raw[i] - this.room[i]) * .02;

      // look for a new one
      // A launch is a good quarter second of racket (a knock on the rail is shorter). Its loudest instant is the release.
      const burst = [...this.bursts].reverse().find((b) => b.long > .25);
      out.burst = burst && t - burst.at < 6 ? burst : null;
      if (!out.burst || this.done === burst) return out;
      const all = this.rows.filter((r) => r.t > burst.at + .3), heard = all.length ? row.t - all[0].t : 0;
      if (all.length < 8 || heard < LOOK * .8) return out;
      // Talking is about as loud all the way through. A launch is a bang, then a much quieter hum.
      const since = median(this.levels.filter((l) => l[0] > all[0].t).map((l) => l[1]));
      if (burst.peak < since * 6) return out;
      let k = this.track(all.filter((r) => r.t >= t - LOOK));
      const clear = (k, s, lead, steady) => k.s > s && k.s > k.rival * lead && k.between < k.whole * .6 && k.steady > steady && k.v < -.4 && (k.heard > 1 || (k.heard === 1 && k.f * 60 < ONE));
      if (!clear(k, 7, 1.35, .7)) {
        // A smooth spin hums softly. Over a longer listen the real note still adds up, and random noise doesn't.
        if (heard < LONG) return out;
        k = this.track(all);
        if (!clear(k, 6, 1.18, .6)) return out;
      }
      out.try = k;
      if (this.sameTop(k, burst, t)) { this.done = burst; this.hum = { hz: k.f, seen: k.t, strong: k.s }; out.hum = k.f * 60; out.old = true; return out; }
      // follow the slide back to the moment of release; a top loses 1.5% to 6% of its spin each second
      const back = k.t - burst.at, v = Math.min(-.015 * k.f, Math.max(-.06 * k.f, k.v));
      this.done = burst; this.past = null; this.hum = { hz: k.f, seen: k.t, strong: k.s };
      this.last = { rpm: k.f * 60, t: k.t, peak: burst.peak };
      out.launch = { rpm: Math.round((k.f - v * back) * 6) * 10, heard: back, now: k.f * 60, score: k.s, rival: k.rival };
      out.hum = k.f * 60;
      return out;
    }

    // Is this only the last top, still going round and rattling as it slows?
    sameTop(k, burst, t) {
      const old = this.hum || (this.past && t - this.past.seen < 4 ? this.past : null);
      if (old && k.f < old.hz * 1.03 && k.f > old.hz * .9) return true;
      // A new launch starts from silence. If this same note was already there before the noise, nobody launched.
      const before = this.rows.filter((r) => r.t > burst.start - 2.2 && r.t < burst.start - .25);
      if (before.length > 6) {
        let best = 0;
        for (let q = .99; q <= 1.03; q += .0025) { const s = before.reduce((s, r) => s + this.fit(r.n, (k.f + k.v * (r.t - k.t)) * q), 0) / before.length; if (s > best) best = s; }
        if (best > 7 && best > k.s * .6) return true;
      }
      // Or: it is as fast as the last one should be by now, and the noise was nothing like that launch.
      if (!this.last || burst.peak > this.last.peak * .5) return false;
      const dt = t - this.last.t, slow = (a, b) => { let w = this.last.rpm; for (let s = 0; s < dt; s += .25) w -= (a * w * w + b) * .25; return w; };
      return dt < 90 && k.f * 60 > slow(7e-6, 60) * .93 && k.f * 60 < slow(3e-6, 8) * 1.05;
    }
  }
  if (typeof module !== 'undefined') module.exports = Ear; else window.Ear = Ear;
})();
