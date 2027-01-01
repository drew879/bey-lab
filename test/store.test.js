// The saving code, run against a pretend database.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const code = fs.readFileSync(path.join(__dirname, '../docs/store.js'), 'utf8');
const tick = () => new Promise((r) => setTimeout(r, 5));

function cloud(docs = {}) {
  const subs = [], c = { docs, fail: false };
  const snap = (col, fromCache = false) => ({ metadata: { fromCache }, docs: Object.keys(docs).filter((p) => p.startsWith(col + '/')).map((p) => ({ id: p.split('/')[1], data: () => docs[p] })) });
  const tell = () => subs.forEach(([col, f]) => f(snap(col)));
  c.db = {
    doc: (p) => ({
      set: async (v) => { await tick(); if (c.fail) throw { code: 'unavailable' }; docs[p] = v; tell(); },
      delete: async () => { await tick(); if (c.fail) throw { code: 'unavailable' }; delete docs[p]; tell(); },
    }),
    collection: (col) => {
      const q = { where: () => q, orderBy: () => q, limit: () => q, onSnapshot: (f) => { subs.push([col, f]); setTimeout(() => f(snap(col)), 10); } };
      return q;
    },
  };
  return c;
}
function device(c, disk = {}) {
  const w = {}, g = { window: w, localStorage: { getItem: (k) => disk[k] ?? null, setItem: (k, v) => { disk[k] = v; } }, setTimeout, clearTimeout, Date };
  g.self = { claude: c ? { use: async () => c.db } : undefined };
  vm.runInNewContext(code, g);
  return w.STORE;
}
const wait = () => new Promise((r) => setTimeout(r, 60));

test('with no database, wins and builds survive a reload', async () => {
  const disk = {}, a = device(null, disk);
  await a.connect(() => {});
  a.addWin('x', 'y'); a.addWin('y', 'x'); a.addWin('x', 'y'); a.setBuild('b1', true);
  const again = device(null, disk);
  assert.deepEqual([...again.score('x', 'y')], [2, 1]);
  assert.deepEqual([...again.score('y', 'x')], [1, 2]);
  assert.deepEqual([...again.builds()], ['b1']);
});
test('changes made before the database answers are added to it, not over it', async () => {
  const c = cloud({ 'scores/x~y': { aw: 5, bw: 2 }, 'builds/old': { at: 1 } }), disk = {}, a = device(c, disk);
  a.addWin('x', 'y'); a.setBuild('new', true);
  a.connect(() => {}); await wait();
  assert.equal(c.docs['scores/x~y'].aw, 6); assert.equal(c.docs['scores/x~y'].bw, 2);
  assert.deepEqual([...a.score('x', 'y')], [6, 2]);
  assert.deepEqual([...a.builds()].sort(), ['new', 'old']);
  assert.deepEqual(JSON.parse(disk['bey-lab-waiting-v1']), { builds: {}, scores: {} });
});
test('fast taps, undo, and a second device', async () => {
  const c = cloud(), a = device(c), b = device(c);
  a.connect(() => {}); b.connect(() => {}); await wait();
  for (let i = 0; i < 5; i++) a.addWin('x', 'y');
  a.addWin('x', 'y', -1);
  assert.deepEqual([...a.score('x', 'y')], [4, 0]);
  await wait(); await wait();
  assert.deepEqual([...a.score('x', 'y')], [4, 0]); assert.deepEqual([...b.score('x', 'y')], [4, 0]);
  a.setBuild('k', true); await wait(); assert.ok(b.has('k'));
  b.setBuild('k', false); await wait(); assert.ok(!a.has('k'));
  a.setBuild('q', true); a.setBuild('q', false); await wait(); await wait(); assert.ok(!('builds/q' in c.docs)); assert.ok(!a.has('q'));
});
test('a failed save is kept and sent later', async () => {
  const c = cloud(), a = device(c);
  a.connect(() => {}); await wait();
  c.fail = true; a.addWin('x', 'y'); a.setBuild('k', true); await wait();
  assert.deepEqual([...a.score('x', 'y')], [1, 0]); assert.ok(a.has('k'));
  c.fail = false; a.addWin('x', 'y'); await wait(); await wait();
  assert.equal(c.docs['scores/x~y'].aw, 2); assert.ok('builds/k' in c.docs);
});
test('launch speeds: add, move, remove, put back, and two devices agree', async () => {
  const c = cloud(), disk = {}, a = device(c, disk), b = device(c), list = (s) => [...s.launches()].map((x) => [x.who, x.rpm].join(' '));
  const first = a.addLaunch('one', 6090);                       // before the database answers
  assert.deepEqual(list(a), ['one 6090']);
  a.connect(() => {}); b.connect(() => {}); await wait();
  assert.deepEqual(list(b), ['one 6090']);
  a.moveLaunch(first, 'two'); await wait(); assert.deepEqual(list(b), ['two 6090']);
  const was = b.launches()[0]; b.dropLaunch(first); await wait(); assert.deepEqual(list(a), []); assert.deepEqual(list(b), []);
  b.putBack(was); await wait(); assert.deepEqual(list(a), ['two 6090']);
  c.fail = true; a.addLaunch('one', 5000); await wait(); assert.equal(list(a).length, 2);
  c.fail = false; a.addLaunch('one', 5100); await wait(); await wait(); assert.equal(Object.keys(c.docs).length, 3);
  assert.deepEqual(JSON.parse(disk['bey-lab-launches-v1']), {});
});
test('launch speeds stay on the device when there is no database', async () => {
  const disk = {}, a = device(null, disk); await a.connect(() => {});
  a.addLaunch('two', 4500); assert.equal(device(null, disk).launches()[0].rpm, 4500);
});
