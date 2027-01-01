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

  // ---------- launch speeds: one small document each, { who, rpm, at }. Waiting ones are kept apart
  // from the builds so that older saved data still loads. null means "remove it".
  const LKEY = 'bey-lab-launches-v1', people = (window.BEY_PLAYERS || [['one'], ['two']]).map((p) => p[0]), got = {};
  let late = {}, onLaunch = () => {};
  try { const w = JSON.parse(localStorage.getItem(LKEY)); if (w && typeof w === 'object') late = w; } catch {}
  const keepLate = () => { try { localStorage.setItem(LKEY, JSON.stringify(late)); } catch {} };
  function launches() {
    const all = { ...Object.assign({}, ...Object.values(got)), ...late };
    return Object.entries(all).filter(([id, d]) => /^[\w-]+$/.test(id) && d && people.includes(d.who) && num(d.rpm) >= 1000 && num(d.rpm) < 30000)
      .map(([id, d]) => ({ id, who: d.who, rpm: num(d.rpm), at: num(d.at) })).sort((x, y) => y.at - x.at);
  }
  function change(id, d) { late[id] = d; keepLate(); onLaunch(); sendLate(); }
  const addLaunch = (who, rpm) => { const at = Date.now(), id = at.toString(36) + Math.random().toString(36).slice(2, 6); change(id, { who, rpm, at }); return id; };
  const dropLaunch = (id) => change(id, null);
  const putBack = ({ id, who, rpm, at }) => change(id, { who, rpm, at });
  const moveLaunch = (id, who) => { const l = launches().find((x) => x.id === id); if (l) putBack({ ...l, who }); };
  async function sendLate() {
    if (!db) return;
    for (const id of Object.keys(late)) {
      if (busy.has('launch ' + id)) continue;
      const d = late[id], doc = db.doc('launches/' + id); busy.add('launch ' + id);
      try {
        await (d ? doc.set(d) : doc.delete());
        if (late[id] === d) { for (const g of Object.values(got)) { if (!d) delete g[id]; else if (g[id]) g[id] = d; } if (d) (got.sent ||= {})[id] = d; delete late[id]; keepLate(); }
      } catch {} finally { busy.delete('launch ' + id); }
      if (id in late && late[id] !== d) sendLate();
    }
  }
  function listenLaunches() {
    const c = db.collection('launches'), take = (k) => [(snap) => {
      got[k] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data() || {}]));
      if (k === 'recent' && !snap.metadata.fromCache) { got.sent = {}; sendLate(); }
      onLaunch();
    }, () => {}];
    for (const p of people) c.where('who', '==', p).orderBy('rpm', 'desc').limit(1).onSnapshot(...take(p));
    c.orderBy('at', 'desc').limit(300).onSnapshot(...take('recent'));
  }

  async function connect(status) {
    const timer = setTimeout(() => status(false), 10000);
    try { db = await self.claude?.use?.('db') ?? null; } catch { db = null; }
    if (!db) { clearTimeout(timer); return status(false); }
    listenLaunches();
    for (const c of ['builds', 'scores']) db.collection(c).onSnapshot((snap) => {
      base[c] = Object.fromEntries(snap.docs.map((d) => [d.id, d.data() || {}]));
      if (!snap.metadata.fromCache && !live[c]) { live[c] = true; flush(); }
      if (live.builds && live.scores) { clearTimeout(timer); status(true); }
      onChange();
    }, () => { live[c] = false; clearTimeout(timer); status(false); onChange(); });
  }
  window.STORE = { score, addWin, has, setBuild, builds, connect, watch: (f) => { onChange = f; },
    launches, addLaunch, dropLaunch, putBack, moveLaunch, watchLaunches: (f) => { onLaunch = f; } };
})();
