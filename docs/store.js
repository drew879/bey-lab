// Saved builds and battle scores. They live in the page's shared database when there is one,
// so the phone and the iPad agree. Changes made before it answers (or with no database at all)
// wait in this browser, and what you see is always "database + waiting changes".
(() => {
  const KEY = 'bey-lab-waiting-v1';
  const base = { builds: {}, scores: {} };
  let wait = { builds: {}, scores: {} }, db = null, onChange = () => {};
  const live = { builds: false, scores: false };
  try { const w = JSON.parse(localStorage.getItem(KEY)); if (w && w.builds && w.scores) wait = w; } catch {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(wait)); } catch {} };
  const num = (n) => Math.max(0, Math.floor(Number(n)) || 0);

  // A matchup is stored once, whichever colour each build had.
  const pair = (x, y) => (x < y ? [x, y] : [y, x]);
  function score(x, y) {
    const [a, b] = pair(x, y), k = a + '~' + b, s = base.scores[k] || {}, w = wait.scores[k] || {};
    const A = Math.max(0, num(s.aw) + (w.aw || 0)), B = Math.max(0, num(s.bw) + (w.bw || 0));
    return a === x ? [A, B] : [B, A];
  }
  function addWin(winner, loser, n = 1) {
    const [a, b] = pair(winner, loser), k = a + '~' + b, w = wait.scores[k] ||= { aw: 0, bw: 0 };
    w[a === winner ? 'aw' : 'bw'] += n;
    flush(); onChange();
  }
  const has = (id) => wait.builds[id] ?? !!base.builds[id];
  function setBuild(id, on) { wait.builds[id] = on; flush(); onChange(); }
  function builds() {
    const at = (id) => num(base.builds[id]?.at) || Infinity;
    return [...new Set([...Object.keys(base.builds), ...Object.keys(wait.builds)])].filter(has).sort((x, y) => at(y) - at(x) || (x < y ? -1 : 1));
  }

  const busy = new Set();
  async function send(path, write, undo) {
    if (busy.has(path)) return false;
    busy.add(path);
    try { await write(); } catch { undo(); } finally { busy.delete(path); keep(); onChange(); }
    return true;
  }
  function flush() {
    keep();
    if (db && live.scores) for (const k of Object.keys(wait.scores)) {
      if (busy.has(k)) continue;
      const w = wait.scores[k], s = base.scores[k] || {}; delete wait.scores[k];
      if (!w.aw && !w.bw) continue;
      const next = { aw: Math.max(0, num(s.aw) + w.aw), bw: Math.max(0, num(s.bw) + w.bw), at: Date.now() };
      base.scores[k] = next;
      send(k, () => db.doc('scores/' + k).set(next), () => {
        const now = wait.scores[k] || { aw: 0, bw: 0 };
        base.scores[k] = s; wait.scores[k] = { aw: now.aw + w.aw, bw: now.bw + w.bw };
      }).then(() => { if (wait.scores[k] && base.scores[k] === next) flush(); });
    }
    if (db && live.builds) for (const id of Object.keys(wait.builds)) {
      if (busy.has(id)) continue;
      const on = wait.builds[id], old = base.builds[id]; delete wait.builds[id];
      if (on === !!old) continue;
      const doc = db.doc('builds/' + id), next = { at: Date.now() };
      if (on) base.builds[id] = next; else delete base.builds[id];
      send(id, () => (on ? doc.set(next) : doc.delete()), () => {
        if (old) base.builds[id] = old; else delete base.builds[id];
        wait.builds[id] ??= on;
      }).then(() => { if (id in wait.builds && !!base.builds[id] === on) flush(); });
    }
    keep();
  }

  async function connect(status) {
    const timer = setTimeout(() => status(false), 10000);
    try { db = await self.claude?.use?.('db') ?? null; } catch { db = null; }
    if (!db) { clearTimeout(timer); return status(false); }
    for (const c of ['builds', 'scores']) db.collection(c).onSnapshot((snap) => {
      base[c] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data() || {}]));
      if (!snap.metadata.fromCache && !live[c]) { live[c] = true; flush(); }
      if (live.builds && live.scores) { clearTimeout(timer); status(true); }
      onChange();
    }, () => { live[c] = false; clearTimeout(timer); status(false); onChange(); });
  }
  window.STORE = { score, addWin, has, setBuild, builds, connect, watch: (f) => { onChange = f; } };
})();
