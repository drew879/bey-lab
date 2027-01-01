// The Speed tab: tap Start once, then launch, look, launch, look. ear.js does the listening;
// this file runs the microphone, shows the number and keeps each person's launches apart.
{
  const $ = (s) => document.querySelector(s);
  // Two players. index.html can name them in BEY_PLAYERS; otherwise they start as Player 1 and 2
  // and whoever uses the page types their own names, which stay in that browser.
  const FIXED = window.BEY_PLAYERS, IDS = (FIXED || [['one'], ['two']]).map((p) => p[0]), NKEY = 'bey-lab-names-v1';
  const WHO = Object.fromEntries(FIXED || [['one', 'Player 1'], ['two', 'Player 2']]), PLAIN = { ...WHO };
  const other = (w) => (w === IDS[0] ? IDS[1] : IDS[0]);
  const esc = (s) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const LINK = window.BEY_LINK || location.href.split('#')[0] + '#speed';
  let named = {};
  if (!FIXED) try { const n = JSON.parse(localStorage.getItem(NKEY)); if (n && typeof n === 'object') named = n; } catch {}
  for (const id of IDS) if (typeof named[id] === 'string' && named[id].trim()) WHO[id] = named[id].trim().slice(0, 12);
  const fmt = (n) => n.toLocaleString('en-US');
  const S = { who: IDS[0], turns: false, last: null, gone: null, record: false };
  let mic = null, state = 'off', swapT, heardAt = 0;

  // ---------- drawing
  const SAY = {
    off: 'Tap Start, then launch.',
    ask: 'Say yes to the microphone.',
    ready: 'Ready. Let it rip!',
    reading: 'Shhh! Reading the spin.',
    got: 'Grab the top, then go again.',
    miss: 'I didn’t catch the spin. Try again!',
    paused: 'Paused. Tap Start to go again.',
  };
  function setState(s) {
    state = s;
    $('#say').textContent = SAY[s];
    $('#gun').classList.toggle('on', !!mic);
    $('#gun').classList.toggle('busy', s === 'reading');
    $('#listen').textContent = mic ? 'Stop' : 'Start';
  }
  function draw() {
    const gun = $('#gun'); gun.classList.toggle('red', S.who === IDS[0]); gun.classList.toggle('blue', S.who === IDS[1]);
    document.querySelectorAll('#who button').forEach((b, i) => { b.dataset.who = IDS[i]; b.textContent = WHO[IDS[i]]; b.setAttribute('aria-pressed', IDS[i] === S.who); });
    $('#turns').checked = S.turns;
    const all = STORE.launches(), l = S.last && all.find((x) => x.id === S.last), best = (w) => Math.max(0, ...all.filter((x) => x.who === w).map((x) => x.rpm));
    $('#rpm').textContent = l ? fmt(l.rpm) : '0';
    $('#whose').textContent = l ? `${WHO[l.who]}’s launch` : 'Launch speed';
    const b = best(l ? l.who : S.who), name = WHO[l ? l.who : S.who];
    $('#beat').textContent = l && S.record && l.rpm === b ? 'New record!' : b ? `${name}’s best is ${fmt(b)}` : `No launches for ${name} yet`;
    $('#oops').hidden = !l && !S.gone; $('#oops').textContent = l ? 'Remove it' : 'Put it back';
    $('#swap').hidden = !l; if (l) $('#swap').textContent = `That was ${WHO[other(l.who)]}`;
    drawBoard(all);
  }
  const when = (at) => { const d = new Date(at), now = new Date(); return d.toDateString() === now.toDateString() ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  function drawBoard(all) {
    const max = Math.max(1, ...all.map((x) => x.rpm));
    $('#board').innerHTML = IDS.map((w, i) => {
      const mine = all.filter((x) => x.who === w), top = Math.max(0, ...mine.map((x) => x.rpm)), five = mine.slice(0, 5);
      const avg = five.length ? Math.round(five.reduce((s, x) => s + x.rpm, 0) / five.length / 10) * 10 : 0;
      return `<div class="lane ${['p1', 'p2'][i]}"><h3>${esc(WHO[w])}</h3>${mine.length ? `<p class="best"><strong>${fmt(top)}</strong><span>best RPM</span></p>
        <p>${five.length > 1 ? `The last ${five.length} average ${fmt(avg)}.` : 'One launch so far.'}</p>
        <ol>${mine.slice(0, 10).map((x) => `<li><b>${fmt(x.rpm)}</b><div class="bar"><i style="width:${x.rpm / max * 100}%"></i></div><small>${when(x.at)}</small><button data-gone="${x.id}" aria-label="Remove ${fmt(x.rpm)}">Remove</button></li>`).join('')}</ol>` : '<p>No launches yet.</p>'}</div>`;
    }).join('');
  }

  // ---------- a launch came in
  function landed(rpm) {
    const before = Math.max(0, ...STORE.launches().filter((x) => x.who === S.who).map((x) => x.rpm));
    S.record = before > 0 && rpm > before; S.gone = null;
    S.last = STORE.addLaunch(S.who, rpm);
    const n = $('#rpm'); n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop');
    setState('got'); draw();
    clearTimeout(swapT);
    if (S.turns) swapT = setTimeout(() => { S.who = other(S.who); draw(); $('#say').textContent = `Your turn, ${WHO[S.who]}!`; }, 3500);
  }

  // ---------- microphone
  function blocked(name) {
    $('#nomic').hidden = false;
    $('#nomicwhy').textContent = name === 'NotFoundError' ? 'This device has no microphone that the page can use.' : 'This page can’t use the microphone yet.';
    $('#nomic').scrollIntoView({ block: 'nearest' });
  }
  async function start() {
    if (mic) return;
    $('#nomic').hidden = true; setState('ask');
    const Ctx = window.AudioContext || window.webkitAudioContext, ctx = new Ctx(); ctx.resume?.();   // made inside the tap, or iPhones keep it silent
    let stream;
    try {
      // Phones clean up voices by default, which would scrub out a low hum. Ask for the plain sound.
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (e) { ctx.close(); setState('off'); return blocked(e?.name); }
    if (ctx.state !== 'running') await ctx.resume().catch(() => {});
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser(), mute = ctx.createGain();
    an.fftSize = 16384; mute.gain.value = 0; src.connect(an); an.connect(mute); mute.connect(ctx.destination);
    const ear = new Ear(ctx.sampleRate), buf = new Float32Array(an.fftSize), born = ctx.currentTime;
    mic = { ctx, stream, lock: null, burst: null };
    mic.timer = setInterval(() => {
      if (ctx.currentTime - born < .6) return;
      an.getFloatTimeDomainData(buf); hear(ear.tick(buf, ctx.currentTime));
    }, 90);
    stream.getAudioTracks()[0].onended = () => stop('paused');
    navigator.wakeLock?.request('screen').then((l) => { if (mic) mic.lock = l; else l.release(); }).catch(() => {});
    setState('ready');
  }
  function stop(s = 'off') {
    if (!mic) return;
    clearInterval(mic.timer); clearTimeout(swapT); mic.stream.getTracks().forEach((t) => t.stop()); mic.ctx.close(); mic.lock?.release().catch(() => {});
    mic = null; $('#lvl').style.width = '0'; $('#now').textContent = ''; $('#gun').classList.remove('hum'); setState(s);
  }
  function hear(o) {
    $('#lvl').style.width = Math.max(0, Math.min(100, 100 + 28 * Math.log10(o.loud + 1e-6))) + '%';
    if (o.launch) { mic.burst = o.burst; return landed(o.launch.rpm); }
    if (o.old) { mic.burst = o.burst; setState('got'); }          // only the last top, rattling as it slows
    $('#gun').classList.toggle('hum', !!o.hum);
    if (o.t - heardAt > .4) { heardAt = o.t; $('#now').textContent = o.hum ? `Now spinning at ${fmt(Math.round(o.hum / 10) * 10)}` : ''; }
    if (o.burst && o.burst !== mic.burst && !o.hum) { if (state !== 'reading') setState('reading'); }
    else if (state === 'reading') setState('miss');
    else if (state === 'got' && !o.hum && !S.turns) setState('ready');
  }

  // ---------- buttons
  $('#v-speed').addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.id === 'listen') mic ? stop() : start();
    else if (t.dataset.who) { clearTimeout(swapT); S.who = t.dataset.who; if (STORE.launches().find((x) => x.id === S.last)?.who !== S.who) S.last = null; S.gone = null; draw(); }
    else if (t.id === 'swap') { const l = STORE.launches().find((x) => x.id === S.last); clearTimeout(swapT); S.record = false; STORE.moveLaunch(l.id, other(l.who)); if (!S.turns) S.who = other(l.who); draw(); }
    else if (t.id === 'oops') {
      if (S.gone) { S.last = S.gone.id; STORE.putBack(S.gone); S.gone = null; }
      else { S.gone = STORE.launches().find((x) => x.id === S.last); S.last = null; STORE.dropLaunch(S.gone.id); }
      draw();
    }
    else if (t.dataset.gone) { S.gone = STORE.launches().find((x) => x.id === t.dataset.gone) || null; if (S.last === t.dataset.gone) S.last = null; STORE.dropLaunch(t.dataset.gone); draw(); }
    else if (t.id === 'copy') navigator.clipboard?.writeText(LINK).then(() => { t.textContent = 'Copied'; }, () => { t.textContent = 'Press and hold the link'; });
  });
  $('#turns').addEventListener('change', (e) => { S.turns = e.target.checked; clearTimeout(swapT); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop('paused'); });
  addEventListener('pagehide', () => stop('paused'));
  $('#link').textContent = LINK;
  $('#names').hidden = !!FIXED; $('#names').open = !FIXED && !Object.keys(named).length;
  for (const id of FIXED ? [] : IDS) {
    const box = $('#name-' + id); box.value = named[id] || '';
    box.addEventListener('input', () => {
      named[id] = box.value.slice(0, 12); WHO[id] = named[id].trim() || PLAIN[id];
      try { localStorage.setItem(NKEY, JSON.stringify(named)); } catch {} draw();
    });
  }

  window.SPEED = {
    draw, leave: () => stop(),
    plain: () => ({ who: S.who, turns: S.turns }),
    restore: (d) => { if (WHO[d.who]) S.who = d.who; if (typeof d.turns === 'boolean') S.turns = d.turns; },
  };
  STORE.watchLaunches(draw);
}
