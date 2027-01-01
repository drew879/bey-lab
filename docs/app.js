{
  const { BLADES, RATCHETS, BITS, RECORD, ALL, id, parse, title, stock, isStock, share, power, chance, blend, verdict, headStart, style, stats } = BEY;
  const $ = (s, el = document) => el.querySelector(s);
  const kinds = ['blade', 'ratchet', 'bit'], tables = [BLADES, RATCHETS, BITS];
  const img = (part, alt = '') => `<img src="img/${part}.webp" alt="${alt}">`;
  const short = (b) => `${BLADES[b[0]].name}<br>${b[1]} ${BITS[b[2]].name}`;
  const nick = (k) => BLADES[k].name.split(' ')[k === 'hammer' ? 0 : 1];
  const partName = (i, p) => (i === 0 ? nick(p) : i === 1 ? p : BITS[p].name);
  const owner = (i, p) => (i === 0 ? p : tables[i][p].from);
  const B = (s) => parse(s);
  const VIEWS = ['tops', 'build', 'fights', 'best', 'speed'];
  const BOX_TYPE = { wizard: 'Attack', shark: 'Attack', wyvern: 'Defense', drake: 'Attack', hammer: 'Balance', croc: 'Attack' };

  const SIX = [
    ['wizard_2-60_H', 'shark_4-50_LR', 'Wizard gets Croc’s bumpy ratchet, so Shark has a real chance.'],
    ['wyvern_3-85_R', 'drake_9-60_UF', 'Wyvern is fast but tall. Drake is heavy but tires out.'],
    ['hammer_3-70_N', 'croc_1-60_Q', 'Hammer stands still. Croc hops all over the place!'],
  ];
  const PICKS = [
    ['shark_4-50_LR', 'wyvern_9-60_R', 'The big one! Tournament players use both of these builds.'],
    ['wyvern_1-60_R', 'drake_9-60_LR', 'Drake stays just like it came in the box. Wyvern borrows Wizard’s fast parts.'],
    ['wizard_2-60_H', 'wyvern_9-60_R', 'Wizard keeps its best bit, but it has to use a bumpy ratchet.'],
    ['wizard_4-50_R', 'croc_1-60_LR', 'Croc’s big chance. It gets the best parts, and Wizard has to run around.'],
    ['hammer_3-70_H', 'croc_4-50_R', 'Hammer stays just like it came in the box. Croc borrows two better parts.'],
    ['drake_1-60_H', 'croc_9-60_LR', 'Heavy Drake sits in the middle. Croc has to come and get it.'],
    ['shark_4-50_Q', 'hammer_1-60_LR', 'Shark is strong, but its hopping bit might throw it out.'],
    ['hammer_1-60_LR', 'croc_9-60_R', 'The underdog cup. Both blades get great parts.'],
  ];
  const BOSS = 'wizard_1-60_H';
  const TEAM = [
    ['wizard_1-60_H', 'It stays in the middle and spins the longest.'],
    ['shark_4-50_LR', 'It zooms in low and scoops under other tops.'],
    ['wyvern_9-60_R', 'It bounces hits back. This build was on a deck that won the World Championship.'],
  ];
  const EACH = [
    ['wizard_1-60_H', 'The most-used tournament build of all.'],
    ['shark_1-60_LR', 'If Wizard has the <span class="nb">1-60,</span> use the <span class="nb">4-50.</span>'],
    ['wyvern_9-60_LR', 'Rush is almost as good as Low Rush here.'],
    ['drake_9-60_LR', 'Drake is already at its best, right out of the box.'],
    ['hammer_9-60_LR', 'Our pick. Tournament players keep Hammer low and fast.'],
    ['croc_9-60_LR', 'Our pick. Launch it hard and go for a quick knockout.'],
  ];

  const S = { tab: 'tops', build: B(BOSS), red: B(PICKS[0][0]), blue: B(PICKS[0][1]), tray: null, last: null };
  const LS = 'bey-lab-v1';
  const plain = () => ({ tab: S.tab, build: id(S.build), red: id(S.red), blue: id(S.blue), ...SPEED.plain() });
  function restore(d) {
    if (!d || typeof d !== 'object') return;
    if (VIEWS.includes(d.tab)) S.tab = d.tab;
    SPEED.restore(d);
    for (const k of ['build', 'red', 'blue']) S[k] = parse(d[k]) || S[k];
    if (share(S.red, S.blue)) { S.red = B(PICKS[0][0]); S.blue = B(PICKS[0][1]); }
  }
  const remember = () => { try { localStorage.setItem(LS, JSON.stringify(plain())); } catch {} };

  // ---------- our tops
  function drawTops() {
    $('#toplist').innerHTML = Object.keys(BLADES).map((k) => {
      const b = stock(k), rows = b.map((p, i) => {
        const t = tables[i][p], more = i === 1 ? `height ${t.h}` : i === 2 ? `dash ${t.dash}, burst ${t.burst}` : '';
        return `<tr><td>${partName(i, p)}</td><td>${t.a}</td><td>${t.d}</td><td>${t.s}</td><td>${more}</td></tr>`;
      }).join('');
      return `<article class="top"><header><h3>${BLADES[k].name} ${b[1]}${b[2]}</h3><span class="chip ${BOX_TYPE[k]}">${BOX_TYPE[k]}</span></header>
        <div class="parts">${b.map((p, i) => `<figure>${img(p)}<figcaption>${i === 2 ? `${BITS[p].name} (${p})` : i === 1 ? p : nick(p)}<small>${kinds[i]}</small></figcaption></figure>`).join('<span class="plus">+</span>')}</div>
        <div class="buttons"><button data-build="${id(b)}">Change its parts</button>
        <details><summary>Box numbers</summary><table><tr><th>Part</th><th>Attack</th><th>Defense</th><th>Stamina</th><th></th></tr>${rows}</table></details></div></article>`;
    }).join('');
  }

  // ---------- build
  const RANKS = [[90, 'Boss level!'], [78, 'Tournament strong'], [65, 'Strong'], [50, 'Solid'], [38, 'Wild card'], [0, 'Just for fun']];
  const TIPS = {
    Attack: 'Launch it hard, with a little tilt. Try to win fast.',
    Stamina: 'Launch it flat and smooth. Let it sit in the middle and outlast everyone.',
    Balance: 'Launch it flat. It can take hits and hit back.',
    Defense: 'Launch it flat, right in the middle. Let the other top come to you.',
  };
  function record(b) {
    const r = RECORD[id(b)];
    if (!r) return 'We found no tournament results for this one. It’s your own invention!';
    return r[0] < 30 ? `Made ${r[0]} tournament top cuts.` : `Made ${r[0].toLocaleString('en-US')} tournament top cuts, and came 1st in ${Math.round(r[1])}% of them.`;
  }
  function trayHTML(cur, i, other) {
    return `<div class="pick" role="group" aria-label="${kinds[i]}">${Object.keys(tables[i]).map((p) => {
      const taken = other && other[i] === p;
      return `<button data-part="${p}" data-i="${i}" aria-pressed="${cur[i] === p}" ${taken ? 'disabled' : ''} aria-label="${i === 0 ? BLADES[p].name : partName(i, p)}${taken ? ', taken' : ''}">${img(p)}<span>${taken ? 'taken' : partName(i, p)}</span></button>`;
    }).join('')}</div>`;
  }
  function drawBuild() {
    const b = S.build, st = stats(b), pw = power(b), ty = style(b);
    const names = [BLADES[b[0]].name, b[1], BITS[b[2]].name];
    $('#stack').className = '';
    $('#stack').innerHTML = b.map((p, i) => `<div class="layer l-${kinds[i]}">${img(p)}<span><b>${names[i]}</b><small>${i ? `${kinds[i]} from ${BLADES[owner(i, p)].name}` : 'blade'}</small></span></div>`).join('');
    const ps = $('#pickers');
    if (!ps.children.length) ps.innerHTML = kinds.map((k, i) => `<h3>${['Pick a blade', 'Pick a ratchet', 'Pick a bit'][i]}</h3>${trayHTML(b, i)}`).join('');
    else for (const el of ps.querySelectorAll('button')) el.setAttribute('aria-pressed', b[el.dataset.i] === el.dataset.part);
    const saved = STORE.has(id(b));
    $('#save').textContent = saved ? 'Saved' : 'Save it';
    $('#save').className = saved ? 'dark' : '';
    $('#save').setAttribute('aria-pressed', saved);
    const bars = [['Attack', 147], ['Defense', 125], ['Stamina', 100], ['Dash', 40], ['Burst', 100]];
    $('#result').innerHTML = `<div class="res"><div>
        <h2>${title(b)}</h2>
        <p class="power"><strong>${pw}</strong><span>power<br>${RANKS.find((r) => pw >= r[0])[1]}</span><span class="chip ${ty}">${ty}</span></p>
        <div class="bar" style="margin-top:10px"><i style="width:${pw}%"></i></div>
        <p class="record">${record(b)}</p>
        <div class="buttons"><button class="dark" data-rival>Find a fair fight for it</button>${isStock(b) ? '' : `<button data-build="${id(stock(b[0]))}">Back to stock</button>`}</div>
      </div><div>
        <ul class="say">${b.map((p, i) => `<li>${img(p)}<span>${tables[i][p].say}</span></li>`).join('')}</ul>
        <p style="margin-top:14px"><b>How to launch:</b> ${TIPS[ty]}</p>
        <h3 style="margin-top:20px">Box numbers added up</h3>
        ${bars.map(([k, m]) => `<div class="stat"><span>${k === 'Burst' ? 'Won’t burst' : k}</span><div class="bar"><i style="width:${Math.min(100, st[k] / m * 100)}%"></i></div><b>${st[k]}</b></div>`).join('')}
        <p class="fine" style="margin-top:10px">It weighs about ${st.weight} grams.</p>
      </div></div>`;
    drawSaved();
  }
  function drawSaved() {
    const list = STORE.builds().map(parse).filter(Boolean);
    $('#saved').innerHTML = list.length ? list.map((b) => `<div class="keep"><button class="go" data-build="${id(b)}">${img(b[0])}<span>${title(b)}</span></button><button class="x" data-drop="${id(b)}" aria-label="Remove ${title(b)}">Remove</button></div>`).join('') : '<p>Tap “Save it” when you make one you like. It will show up here.</p>';
  }

  // ---------- the ring
  function odds(x, y) {
    const [w, l] = STORE.score(id(x), id(y));
    return { p: blend(chance(x, y), w, l), w, l };
  }
  function drawRing() {
    const { red, blue } = S, { p, w, l } = odds(red, blue), v = verdict(p), n = Math.round(p * 10);
    const up = p >= .5 ? 'Red' : 'Blue', down = up === 'Red' ? 'Blue' : 'Red', uneven = v === 'tilted' || v === 'mismatch', hs = headStart(p);
    const side = (c, b) => `<div class="side ${c}"><img src="img/${b[0]}.webp" alt=""><h3><span>${short(b)}</span></h3>
      <div class="slots">${b.map((q, i) => `<button id="slot-${c}-${i}" data-slot="${c} ${i}" aria-expanded="${S.tray === c + ' ' + i}" aria-label="Change ${c}’s ${kinds[i]}, now ${partName(i, q)}">${img(q)}<span>${partName(i, q)}</span></button>`).join('')}</div></div>`;
    let tray = '';
    if (S.tray) {
      const [c, i] = S.tray.split(' '), other = c === 'red' ? 'blue' : 'red';
      tray = `<div class="tray" data-side="${c}"><h3>Pick ${c === 'red' ? 'Red' : 'Blue'}’s ${kinds[i]}</h3>${trayHTML(S[c], +i, S[other])}</div>`;
    }
    $('#ring').innerHTML = `<div class="sides">${side('red', red)}${side('blue', blue)}</div>${tray}
      <div class="call"><h2>${{ fair: 'Fair fight!', close: 'Pretty close', tilted: `${up} has the edge`, mismatch: 'Not a fair fight' }[v]}</h2>
        <div class="tug" role="img" aria-label="Red ${Math.round(p * 100)}%, Blue ${100 - Math.round(p * 100)}%"><i style="width:${p * 100}%"></i></div>
        <p>${n === 5 ? 'We think each side would win about 5 battles out of 10.' : `We think ${up} would win about ${Math.max(n, 10 - n)} battles out of 10.`}${w + l ? ' Your own battles count in this.' : ''}</p>
        ${uneven && hs ? `<p><b>To even it up:</b> ${down} starts with ${hs} point${hs > 1 ? 's' : ''}. First to 4 wins.</p>` : ''}
        <div class="buttons"><button class="dark" id="newfight">New fair fight</button>${uneven ? '<button id="fix">Make it fair</button>' : ''}</div>
        <p style="margin-top:18px">Battle for real, then tap who won.</p>
        <div class="buttons" style="margin-top:8px"><button class="r" id="wred" data-won="red">Red won</button><button class="b" id="wblue" data-won="blue">Blue won</button>${S.last ? '<button id="undo">Undo</button>' : ''}</div>
        ${w + l ? `<p class="score">Red ${w}, Blue ${l}</p>` : ''}
      </div>`;
  }
  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  // The closest rivals for b from the parts that are left. Strong builds first when it's a tie.
  function rivals(b) {
    return ALL.filter((r) => !share(b, r)).map((r) => ({ r, off: Math.abs(odds(b, r).p - .5) })).sort((x, y) => x.off - y.off || power(y.r) - power(x.r));
  }
  function rivalFor(b) {
    const all = rivals(b), good = all.filter((x) => x.off <= .045);
    return good.length ? rand(good.sort((x, y) => power(y.r) - power(x.r)).slice(0, 8)).r : all[0].r;
  }
  function newFight() {
    for (let i = 0; i < 40; i++) {
      const red = rand(ALL), blue = rivalFor(red);
      if (power(red) > 48 && verdict(odds(red, blue).p) === 'fair' && red[0] !== S.red[0]) return setFight(red, blue);
    }
    const f = rand(PICKS); setFight(B(f[0]), B(f[1]));
  }
  function makeFair() {
    const up = odds(S.red, S.blue).p >= .5 ? 'red' : 'blue', down = up === 'red' ? 'blue' : 'red';
    let next = rivalFor(S[up]);
    if (verdict(odds(S[up], next).p) === 'fair') return setFight(...(up === 'red' ? [S.red, next] : [next, S.blue]));
    next = rivalFor(S[down]);
    setFight(...(down === 'red' ? [S.red, next] : [next, S.blue]));
  }
  function setFight(red, blue) { S.red = red; S.blue = blue; S.tray = null; S.last = null; drawRing(); remember(); }

  const vs = ([x, y, why]) => { const a = B(x), b = B(y); return `<button class="fight" data-fight="${x} ${y}"><span>${img(a[0])}<b>${short(a)}</b></span><em>vs</em><span>${img(b[0])}<b>${short(b)}</b></span><p>${why}</p></button>`; };
  const solo = ([x, why]) => { const b = B(x); return `<button class="fight solo" data-build="${x}">${img(b[0])}<span><b>${title(b)}</b><p>${why}</p></span></button>`; };
  function drawFights() {
    drawRing();
    $('#six').innerHTML = SIX.map(vs).join('');
    $('#picks').innerHTML = PICKS.map(vs).join('');
    $('#boss').innerHTML = ['wyvern_9-60_R', 'shark_4-50_LR', 'drake_9-60_LR'].map((y) => {
      const n = headStart(chance(B(BOSS), B(y)));
      return vs([BOSS, y, `${BLADES[B(y)[0]].name} starts with ${n} points.`]);
    }).join('');
  }

  // ---------- best
  function drawBest() {
    const top = Object.entries(RECORD).filter(([, r]) => r[0] >= 80).sort((x, y) => y[1][0] - x[1][0]), max = top[0][1][0];
    $('#records').innerHTML = top.map(([k, r]) => `<button class="rec" data-build="${k}">${img(B(k)[0])}<b>${title(B(k))}</b><span><strong>${r[0].toLocaleString('en-US')}</strong> top cuts</span><div class="bar"><i style="width:${r[0] / max * 100}%"></i></div></button>`).join('');
    $('#team').innerHTML = TEAM.map(solo).join('');
    $('#each').innerHTML = EACH.map(([k, why]) => `<button class="rec" data-build="${k}" style="grid-template-columns:64px 1fr">${img(B(k)[0])}<b>${title(B(k))}</b><span style="text-align:left">${why}</span></button>`).join('');
    const li = ([p, t]) => `<li>${img(p)}<span>${t}</span></li>`;
    $('#good').innerHTML = [
      ['1-60', '<b>1-60 ratchet</b> from Wizard. More top builds use it than any other ratchet you have.'],
      ['9-60', '<b>9-60 ratchet</b> from Drake. Low and hard to burst.'],
      ['H', '<b>Hexa bit</b> from Hammer. Perfect for Wizard.'],
      ['LR', '<b>Low Rush bit</b> from Drake. Great on Shark, Wyvern and Drake.'],
      ['R', '<b>Rush bit</b> from Wizard. Almost the same as Low Rush, so two players can each have a fast one.'],
    ].map(li).join('');
    $('#silly').innerHTML = [
      ['Q', '<b>Quake bit</b> from Croc. It hops, and it can jump right out of the stadium.'],
      ['3-85', '<b>3-85 ratchet</b> from Wyvern. Tall and light, so it gets hit a lot.'],
      ['2-60', '<b>2-60 ratchet</b> from Croc. Its bumps catch, and then the top can burst.'],
      ['N', '<b>Needle bit</b> from Wyvern. It stands still well, but it bursts more easily.'],
      ['UF', '<b>Under Flat bit</b> from Shark. So low that it can scrape some stadiums.'],
    ].map(li).join('');
  }

  // ---------- moving around
  function show(tab, top = true) {
    S.tab = tab; remember(); if (tab !== 'speed') SPEED.leave();
    for (const v of VIEWS) $('#v-' + v).hidden = v !== tab;
    for (const a of document.querySelectorAll('nav a')) a.hash === '#' + tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    if (top) scrollTo(0, 0);
  }
  function go(tab) { if (location.hash === '#' + tab) show(tab); else location.hash = tab; }
  function setBuild(b) { S.build = b; drawBuild(); remember(); }
  let ripT;
  function rip() {
    scrollTo({ top: 0 }); const s = $('#stack'); clearTimeout(ripT); s.className = ''; void s.offsetWidth; s.className = 'rip';
    ripT = setTimeout(() => { s.className = ''; }, 2900);
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    const d = t.dataset;
    if (d.build) { setBuild(B(d.build)); go('build'); }
    else if (d.part) {
      const side = t.closest('.tray')?.dataset.side, i = +d.i, b = [...(side ? S[side] : S.build)];
      b[i] = d.part;
      if (!side) return setBuild(b);
      S[side] = b; S.tray = null; S.last = null; drawRing(); remember(); $(`#slot-${side}-${i}`).focus({ preventScroll: true });
    }
    else if (d.slot) { S.tray = S.tray === d.slot ? null : d.slot; drawRing(); $('#slot-' + d.slot.replace(' ', '-')).focus({ preventScroll: true }); }
    else if (d.fight) { const [x, y] = d.fight.split(' '); setFight(B(x), B(y)); scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
    else if (d.won) { const o = d.won === 'red' ? 'blue' : 'red'; S.last = [id(S[d.won]), id(S[o])]; STORE.addWin(...S.last); $('#w' + d.won).focus({ preventScroll: true }); }
    else if (d.drop) STORE.setBuild(d.drop, false);
    else if ('rival' in d) { const r = rivalFor(S.build); setFight(S.build, r); go('fights'); }
    else if (t.id === 'undo') { const l = S.last; S.last = null; STORE.addWin(...l, -1); }
    else if (t.id === 'newfight') newFight();
    else if (t.id === 'fix') makeFair();
    else if (t.id === 'rip') rip();
    else if (t.id === 'surprise') { let b; do b = rand(ALL); while (id(b) === id(S.build)); setBuild(b); }
    else if (t.id === 'save') STORE.setBuild(id(S.build), !STORE.has(id(S.build)));
  });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS.includes(h)) show(h); });

  function start(data) {
    try { restore(JSON.parse(localStorage.getItem(LS))); } catch {}
    restore(data);
    drawTops(); drawBuild(); drawFights(); drawBest(); SPEED.draw();
    const h = location.hash.slice(1);
    show(VIEWS.includes(h) ? h : S.tab, false);
    STORE.watch(() => { drawRing(); drawSaved(); const on = STORE.has(id(S.build)); $('#save').textContent = on ? 'Saved' : 'Save it'; $('#save').className = on ? 'dark' : ''; $('#save').setAttribute('aria-pressed', on); });
    STORE.connect((ok) => { $('#sync').textContent = ok ? 'Saved builds, scores and speeds show up on every device that opens this page.' : 'Saved builds, scores and speeds stay on this device.'; });
  }
  const hot = window.claude?.hot;
  hot?.snapshot?.(plain);
  hot?.ready ? hot.ready(start) : start(hot?.data);
  window.LAB = { SIX, PICKS, TEAM, EACH, BOSS };
}
