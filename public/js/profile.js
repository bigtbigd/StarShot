/* STARSHOT — My Starshot: your pilot profile on this device.
   XP and levels (with rank titles), lifetime stats, the Daily streak, a log of recent flights
   (each with every prompt's full answer book), 26 trophies, and the rocket skins they unlock. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  SS.sheets = SS.sheets || {};
  SS.menuTiles = SS.menuTiles || [];
  SS.homeSlots = SS.homeSlots || [];
  const KEY = 'starshot.profile';
  // a pixel open book (the answer book buttons)
  const BOOK = '<svg viewBox="0 0 24 24" class="px-ico book-ico" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="5" width="9" height="14" fill="#dfe5f7"/><rect x="13" y="5" width="9" height="14" fill="#dfe5f7"/><rect x="11" y="5" width="2" height="15" fill="#ff8a4c"/><rect x="1" y="19" width="22" height="2" fill="#4fd8ff"/><g fill="#5b6392"><rect x="4" y="8" width="5" height="1.4"/><rect x="4" y="11" width="5" height="1.4"/><rect x="4" y="14" width="4" height="1.4"/><rect x="15" y="11" width="5" height="1.4"/><rect x="15" y="14" width="3" height="1.4"/></g><rect x="17" y="3" width="3" height="6" fill="#ffd36e"/></svg>';
  SS.ICONS = Object.assign(SS.ICONS || {}, { book: BOOK });
  const TI = () => SS.TIERS;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ------------------------------------------------------------ storage */
  const blank = () => ({
    v: 1, xp: 0, games: 0, prompts: 0, points: 0, tiers: [0, 0, 0, 0, 0, 0, 0], best: {}, lone: 0, liveRounds: 0, boosts: 0,
    daily: { last: 0, cur: 0, best: 0, scores: {} }, packs: [], trophies: {}, runs: [], seen: [], liveStreak: 0, maxUnlimited: 0,
  });
  function load() {
    try {
      const p = JSON.parse(localStorage.getItem(KEY));
      if (p && p.v === 1) return { ...blank(), ...p, daily: { ...blank().daily, ...(p.daily || {}) } };
    } catch (_) { /* fresh */ }
    // first time here: carry over the old title-screen counters
    const p = blank();
    try {
      const s = JSON.parse(localStorage.getItem('starshot.stats')) || {};
      p.games = s.played | 0;
      if (s.best) p.best.ascent = s.best | 0;
      p.xp = (s.played | 0) * 60;
    } catch (_) { /* none */ }
    return p;
  }
  let P = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (_) {
      // storage full: keep fewer answer books
      P.runs.forEach((r, i) => { if (i >= 2) delete r.book; });
      try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (__) { /* give up quietly */ }
    }
  }

  /* ------------------------------------------------------------- levels */
  const LEVELS = [0, 150, 400, 750, 1200, 1800, 2600, 3600, 4800, 6300];
  const RANKS = ['Cadet', 'Ensign', 'Pilot', 'Navigator', 'Commander', 'Captain', 'Commodore', 'Admiral', 'Star Admiral', 'Legend'];
  const STEP = 1800; // past the last listed level, every 1800 XP is another
  function levelOf(xp) {
    const top = LEVELS[LEVELS.length - 1];
    if (xp >= top) return LEVELS.length + Math.floor((xp - top) / STEP);
    let l = 1;
    LEVELS.forEach((t, i) => { if (xp >= t) l = i + 1; });
    return l;
  }
  function levelSpan(l) {
    const top = LEVELS[LEVELS.length - 1];
    const lo = l <= LEVELS.length ? LEVELS[l - 1] : top + (l - LEVELS.length) * STEP;
    const hi = l < LEVELS.length ? LEVELS[l] : lo + STEP;
    return [lo, hi];
  }
  const rankOf = (l) => RANKS[Math.min(l, RANKS.length) - 1];

  /* ----------------------------------------------------------- trophies */
  // [id, icon, name, how to get it, test(profile, what just happened)]
  const TROPHIES = [
    ['first', '🚀', 'First Flight', 'Finish your first game', (p) => p.games >= 1],
    ['nova', '✨', 'Supernova!', 'Land a Supernova answer', (p) => p.tiers[6] >= 1],
    ['nova5', '🌟', 'Star Collector', 'Land 5 Supernovas', (p) => p.tiers[6] >= 5],
    ['deep10', '🪐', 'Deep Diver', 'Reach Deep Space or higher 10 times', (p) => p.tiers[5] + p.tiers[6] >= 10],
    ['streak3', '🔥', 'Hot Streak', 'Three Moonshot-or-better answers in a row', (p, c) => c.maxRun >= 3],
    ['rare', '🛰️', 'Rarefied Air', 'A whole game at Low Orbit or higher', (p, c) => !!c.allOrbit],
    ['s300', '🥉', 'Orbital', 'Score 300 in one game', (p, c) => c.score >= 300],
    ['s450', '🥈', 'Interstellar', 'Score 450 in one game', (p, c) => c.score >= 450],
    ['s600', '🥇', 'Escape Velocity', 'Score 600 in one game', (p, c) => c.score >= 600],
    ['games10', '🎫', 'Frequent Flyer', 'Play 10 games', (p) => p.games >= 10],
    ['games50', '🎖️', 'Veteran', 'Play 50 games', (p) => p.games >= 50],
    ['daily1', '📅', 'Daily Pilot', 'Finish a Daily Challenge', (p) => p.daily.best >= 1],
    ['daily3', '📆', 'Three-Peat', 'A 3-day Daily streak', (p) => p.daily.best >= 3],
    ['daily7', '🗓️', 'Week in Orbit', 'A 7-day Daily streak', (p) => p.daily.best >= 7],
    ['captain', '👑', 'Crew Captain', 'Win a party game against 2+ others', (p, c) => !!c.won && c.crew >= 3],
    ['party', '🎉', 'Party Animal', 'Play a round of Star Party', (p) => p.liveRounds >= 1],
    ['party25', '🪩', 'Regular', 'Play 25 Star Party rounds', (p) => p.liveRounds >= 25],
    ['partytop', '🏆', 'Life of the Party', 'Top the Star Party standings', (p, c) => !!c.liveTop],
    ['lone5', '🐺', 'Lone Wolf', 'Be the only one with your answer 5 times', (p) => p.lone >= 5],
    ['long10', '⛽', 'Long Haul', 'Reach round 10 in Unlimited', (p) => p.maxUnlimited >= 10],
    ['long25', '🌌', 'Endless Night', 'Reach round 25 in Unlimited', (p) => p.maxUnlimited >= 25],
    ['boost', '⚡', 'Boosted', 'Land Deep Space or higher with a booster', (p) => p.boosts >= 1],
    ['owl', '🦉', 'Night Owl', 'Finish a game between midnight and 4 am', (p, c) => !!c.game && new Date().getHours() < 4],
    ['spectrum', '🌈', 'Full Spectrum', 'Reach every altitude at least once', (p) => [1, 2, 3, 4, 5, 6].every((i) => p.tiers[i] > 0)],
    ['packs3', '🧭', 'Specialist', 'Finish games in 3 different packs', (p) => p.packs.length >= 3],
    ['lv5', '⭐', 'Commander', 'Reach level 5', (p) => levelOf(p.xp) >= 5],
  ];
  const trophyName = (id) => { const t = TROPHIES.find((x) => x[0] === id); return t ? t[2] : id; };

  // which skins need what (Settings → Your rocket)
  const SKIN_UNLOCK = { classic: null, ice: ['lv', 2], mint: ['lv', 3], candy: ['lv', 4], lava: ['lv', 5], stealth: ['lv', 7], galaxy: ['lv', 9], gold: ['tr', 'nova'], neon: ['tr', 'streak3'], nova: ['tr', 'nova5'] };
  function skinLock(id) {
    const u = SKIN_UNLOCK[id];
    if (!u) return null;
    if (u[0] === 'lv') return levelOf(P.xp) >= u[1] ? null : `Reach level ${u[1]}`;
    return P.trophies[u[1]] ? null : `Trophy: ${trophyName(u[1])}`;
  }

  /* ------------------------------------------------------------ records */
  // a finished game (any mode with a final screen)
  function recordGame(v) {
    if (!v || !v.me || !v.history) return;
    const key = `${v.code}:${v.round}:${v.me.pid}`;
    if (P.seen.includes(key)) return;
    P.seen = [...P.seen.slice(-40), key];
    const before = levelOf(P.xp);
    const hist = v.history;
    const s = v.settings || {};
    const kind = s.kind || 'ascent';
    const lb = v.leaderboard || [];
    const meRow = lb.find((x) => x.pid === v.me.pid);
    const crew = lb.length;
    let run = 0, maxRun = 0, allOrbit = hist.length >= 5;
    for (const h of hist) {
      const t = h.status === 'none' ? 0 : h.tier | 0;
      P.prompts++;
      P.tiers[t]++;
      if (t >= 4) { run++; maxRun = Math.max(maxRun, run); } else run = 0;
      if (t < 3) allOrbit = false;
      if (h.lone) P.lone++;
      if (h.boost && t >= 5) P.boosts++;
    }
    P.games++;
    P.points += v.me.score;
    P.best[kind] = Math.max(P.best[kind] || 0, v.me.score);
    if (kind === 'unlimited') P.maxUnlimited = Math.max(P.maxUnlimited, hist.length);
    if (kind === 'pack' && s.pack) { if (!P.packs.includes(s.pack)) P.packs.push(s.pack); P.best['pack:' + s.pack] = Math.max(P.best['pack:' + s.pack] || 0, v.me.score); }
    if (kind === 'daily' && v.day) {
      const d = P.daily;
      if (d.last !== v.day) {
        d.cur = d.last === v.day - 1 ? d.cur + 1 : 1;
        d.last = v.day;
        d.best = Math.max(d.best, d.cur);
      }
      d.scores[v.day] = Math.max(d.scores[v.day] || 0, v.me.score);
      const days = Object.keys(d.scores).map(Number).sort((a, b) => a - b);
      while (days.length > 60) delete d.scores[days.shift()];
    }
    const won = !!meRow && meRow.rank === 1 && crew > 1;
    const xp = v.me.score + 25 + (won ? 40 : 0);
    P.xp += xp;
    P.runs.unshift({
      at: Date.now(), kind, pack: s.pack || null, day: v.day || null, score: v.me.score, rank: meRow ? meRow.rank : 1, crew,
      h: hist.map((x) => ({ p: x.prompt, a: x.answer, t: x.status === 'none' ? 0 : x.tier | 0, pts: x.points, s: x.status })),
      book: v.book || null,
    });
    P.runs = P.runs.slice(0, 15);
    P.runs.forEach((r, i) => { if (i >= 6) delete r.book; }); // only the newest few keep their answer books
    finish(before, xp, { game: true, score: v.me.score, maxRun, allOrbit, won, crew }, 3200);
  }

  // one round of Star Party (seen on the standings screen)
  function recordLiveRound(v) {
    if (!v || !v.live || !v.me || !v.myResult) return;
    const key = `STAR:${v.liveNo}:${v.me.pid}`;
    if (P.seen.includes(key)) return;
    P.seen = [...P.seen.slice(-40), key];
    const before = levelOf(P.xp);
    const r = v.myResult;
    const t = r.status === 'none' ? 0 : r.tier | 0;
    P.liveRounds++;
    P.prompts++;
    P.tiers[t]++;
    if (r.lone) P.lone++;
    if (r.boost && t >= 5) P.boosts++;
    P.liveStreak = t >= 4 ? (P.liveStreak || 0) + 1 : 0;
    const lb = v.leaderboard || [];
    const liveTop = lb.length >= 3 && lb[0].pid === v.me.pid && v.me.score > 0;
    const xp = (r.points | 0) + 5;
    P.xp += xp;
    P.points += r.points | 0;
    finish(before, xp, { maxRun: P.liveStreak, liveTop }, 900);
  }

  function finish(before, xp, ctx, delay) {
    const fresh = [];
    for (const [id, ico, name, desc, test] of TROPHIES) {
      if (P.trophies[id]) continue;
      let ok = false;
      try { ok = !!test(P, ctx); } catch (_) { ok = false; }
      if (ok) { P.trophies[id] = Date.now(); fresh.push({ id, ico, name, desc }); }
    }
    save();
    const after = levelOf(P.xp);
    const pops = [];
    if (after > before) {
      const skins = Object.entries(SKIN_UNLOCK).filter(([, u]) => u && u[0] === 'lv' && u[1] > before && u[1] <= after).map(([id]) => SS.prefs.SKINS[id].name);
      pops.push({ ico: '⬆️', kicker: 'LEVEL UP', name: `Level ${after} · ${rankOf(after)}`, desc: skins.length ? `New rocket skin: ${skins.join(', ')}` : `+${xp} XP this flight` });
    }
    for (const f of fresh) {
      const skin = Object.entries(SKIN_UNLOCK).find(([, u]) => u && u[0] === 'tr' && u[1] === f.id);
      pops.push({ ico: f.ico, kicker: 'TROPHY UNLOCKED', name: f.name, desc: f.desc + (skin ? ` · new skin: ${SS.prefs.SKINS[skin[0]].name}` : '') });
    }
    if (pops.length) setTimeout(() => queuePops(pops), delay || 0);
    paintChip();
  }

  /* ------------------------------------------------------ trophy popups */
  const popQ = [];
  let popping = false;
  function queuePops(list) { popQ.push(...list); if (!popping) nextPop(); }
  function nextPop() {
    const p = popQ.shift();
    if (!p) { popping = false; return; }
    popping = true;
    const el = document.createElement('div');
    el.className = 'trophy-pop';
    el.setAttribute('role', 'status');
    el.innerHTML = `<span class="tp-ico">${p.ico}</span><span class="tp-text"><span class="tp-k">${esc(p.kicker)}</span><b>${esc(p.name)}</b><span class="tp-d">${esc(p.desc)}</span></span>`;
    document.body.appendChild(el);
    if (SS.sfx && SS.sfx.lock) SS.sfx.lock();
    if (SS.prefs) SS.prefs.buzz([30, 40, 30]);
    setTimeout(() => el.classList.add('out'), 3300);
    setTimeout(() => { el.remove(); nextPop(); }, 3700);
  }

  /* ------------------------------------------------------------- sheets */
  const KIND = { ascent: 'Ascent', daily: 'Daily', unlimited: 'Unlimited', pack: 'Pack', party: 'Party' };
  const grid = (h) => h.map((x) => (x.s === 'none' ? '⬛' : TI()[x.t].emoji)).join('');
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  }
  const stat = (k, v) => `<div class="pf-stat"><span class="v">${v}</span><span class="k">${k}</span></div>`;
  const runLabel = (r) => (r.crew > 1 ? `Party · #${r.rank} of ${r.crew}` : r.kind === 'daily' && r.day ? `Daily #${r.day}` : r.kind === 'pack' && r.pack ? `Pack · ${packName(r.pack)}` : KIND[r.kind] || 'Ascent');
  const packName = (id) => (SS.PACKS && SS.PACKS[id] ? SS.PACKS[id].name : id);

  SS.sheets.profile = () => {
    const ui = SS.ui;
    const lv = levelOf(P.xp), [lo, hi] = levelSpan(lv);
    const pct = Math.max(2, Math.round(((P.xp - lo) / (hi - lo)) * 100));
    const name = localStorage.getItem('starshot.name') || 'Pilot';
    const maxT = Math.max(1, ...P.tiers);
    const best = Math.max(0, ...Object.values(P.best));
    return {
      title: 'My Starshot',
      wide: true,
      body: `
        <div class="pf-head">
          <div class="pf-rocket">${SS.rocketSVG(ui.homeColor(), true, 'pf-rocket-svg', SS.skin)}</div>
          <div class="pf-id">
            <div class="pf-name">${esc(name)}</div>
            <div class="pf-rank">LV ${lv} · ${rankOf(lv).toUpperCase()}</div>
            <div class="xp-bar"><i style="width:${pct}%"></i></div>
            <div class="xp-label">${P.xp - lo} / ${hi - lo} XP to level ${lv + 1}</div>
          </div>
        </div>
        <div class="pf-stats">
          ${stat('Games', P.games)}${stat('Best score', best)}${stat('Supernovas', P.tiers[6])}
          ${stat('Daily streak', `${P.daily.cur}${P.daily.cur ? ' 🔥' : ''}`)}${stat('Trophies', `${Object.keys(P.trophies).length}/${TROPHIES.length}`)}${stat('Party rounds', P.liveRounds)}
        </div>
        ${ui.section('Altitudes reached')}
        <div class="pf-tiers">${[6, 5, 4, 3, 2, 1, 0].map((i) => `<div class="pf-tier t${i}"><span class="nm">${TI()[i].name}</span><span class="bar"><i style="width:${Math.round((P.tiers[i] / maxT) * 100)}%"></i></span><span class="n">${P.tiers[i]}</span></div>`).join('')}</div>
        ${ui.section('Recent flights')}
        <div class="pf-runs">${P.runs.length ? P.runs.map((r, i) => `<button type="button" class="pf-run" data-i="${i}">
            <span class="pr-k">${esc(runLabel(r))}</span><span class="pr-g">${grid(r.h)}</span><span class="pr-s">${r.score}</span><span class="pr-d">${ago(r.at)}</span></button>`).join('')
          : '<div class="pf-empty">No flights yet. Begin an ascent!</div>'}</div>
        <div class="btn-row pf-btns"><button class="btn btn-indigo" id="pfTrophies" type="button">🏆 Trophies</button><button class="btn btn-ghost" id="pfSettings" type="button">Settings</button></div>`,
      wire(root) {
        root.querySelector('#pfTrophies').onclick = () => { SS.sfx.click(); ui.openSheet('trophies'); };
        root.querySelector('#pfSettings').onclick = () => { SS.sfx.click(); ui.openSheet('settings'); };
        root.querySelectorAll('.pf-run').forEach((b) => { b.onclick = () => { SS.sfx.click(); ui.openSheet('run', Number(b.dataset.i)); }; });
      },
    };
  };

  SS.sheets.trophies = () => {
    const got = Object.keys(P.trophies).length;
    return {
      title: 'Trophies',
      wide: true,
      back: 'profile',
      body: `<div class="tr-count"><b>${got}</b> of ${TROPHIES.length} unlocked</div>
        <div class="tr-grid">${TROPHIES.map(([id, ico, name, desc]) => {
          const at = P.trophies[id];
          const skin = Object.entries(SKIN_UNLOCK).find(([, u]) => u && u[0] === 'tr' && u[1] === id);
          return `<div class="tr-card ${at ? 'got' : ''}">
            <span class="tr-ico">${at ? ico : '🔒'}</span>
            <span class="tr-name">${esc(name)}</span>
            <span class="tr-desc">${esc(desc)}</span>
            ${skin ? `<span class="tr-skin">unlocks ${esc(SS.prefs.SKINS[skin[0]].name)} skin</span>` : ''}
            ${at ? `<span class="tr-date">${new Date(at).toLocaleDateString()}</span>` : ''}
          </div>`;
        }).join('')}</div>`,
    };
  };

  // one flight from the log: each prompt, your answer, and its answer book
  SS.sheets.run = ({ arg }) => {
    const r = P.runs[arg | 0];
    if (!r) return { title: 'Flight', back: 'profile', body: '<div class="pf-empty">That flight is gone.</div>' };
    return {
      title: runLabel(r),
      wide: true,
      back: 'profile',
      body: `<div class="run-top"><span class="run-score">${r.score}<small> pts</small></span><span class="run-grid">${grid(r.h)}</span><span class="run-when">${new Date(r.at).toLocaleString()}</span></div>
        <div class="run-list">${r.h.map((x, i) => `<div class="run-row t${x.t}">
          <span class="n">${i + 1}</span>
          <span class="q">${esc(x.p)}<span class="a">${x.s === 'none' ? '—' : esc(x.a)}</span></span>
          <span class="t">${x.s === 'none' ? 'NO LAUNCH' : TI()[x.t].name}<small>+${x.pts}</small></span>
          ${r.book && r.book[i] ? `<button type="button" class="book-btn" data-i="${i}" aria-label="All answers">${BOOK}</button>` : ''}
        </div>`).join('')}</div>
        ${r.book ? `<div class="sheet-note">${BOOK} shows every answer on the star chart for that prompt.</div>` : ''}`,
      wire(root) {
        root.querySelectorAll('.book-btn').forEach((b) => {
          b.onclick = () => { SS.sfx.click(); SS.ui.openSheet('book', { book: r.book[b.dataset.i], mine: r.h[b.dataset.i].a, back: ['run', arg] }); };
        });
      },
    };
  };

  /* -------------------------------------------------------- answer book */
  // Deep Space can hold hundreds of answers: show the first few per altitude and a "+N more" button.
  // The rest are in the page but hidden, so the search box still finds them.
  const BOOK_CAP = 60;
  const DROP_CAP = 40;
  function capChips(list, mine, cap) {
    const chips = list.map((x, i) => {
      const me = x.toLowerCase() === mine;
      return `<span class="bk-chip${me ? ' me' : ''}${i >= cap && !me ? ' xtra' : ''}">${esc(x)}</span>`;
    }).join('');
    const more = list.length > cap ? `<button type="button" class="bk-more">+${list.length - cap} more</button>` : '';
    return `<div class="bk-chips">${chips}${more}</div>`;
  }
  function wireMore(root) {
    root.querySelectorAll('.bk-more').forEach((m) => {
      m.onclick = () => { SS.sfx.click(); m.closest('.bk-tier').classList.add('all'); };
    });
  }

  // every answer for one prompt, by altitude, with a search box. arg: { book, mine, back }
  SS.sheets.book = ({ arg }) => {
    const a = arg || {};
    const b = a.book;
    if (!b) return { title: 'Answer book', body: '<div class="pf-empty">No answer book for this one.</div>' };
    const mine = String(a.mine || '').toLowerCase();
    const total = b.tiers.reduce((n, t) => n + t.length, 0);
    return {
      title: 'Answer book',
      wide: true,
      back: a.back ? (Array.isArray(a.back) ? a.back[0] : a.back) : null,
      body: `<div class="bk-q">${esc(b.text)}</div>
        <input class="field bk-search" id="bkSearch" placeholder="Search ${total} answers…" aria-label="Search answers" autocomplete="off">
        <div class="bk-tiers">${[6, 5, 4, 3, 2, 1].map((t) => {
          const list = b.tiers[t - 1] || [];
          return `<div class="bk-tier t${t}"><div class="bk-head"><span class="bk-ico">${SS.tierIcon(t)}</span>${TI()[t].name}<span class="bk-pts">${TI()[t].points} pts · ${list.length}</span></div>
            ${capChips(list, mine, BOOK_CAP)}</div>`;
        }).join('')}</div>`,
      wire(root) {
        if (a.back && Array.isArray(a.back)) {
          const back = root.querySelector('#tBack');
          if (back) back.onclick = () => { SS.sfx.click(); SS.ui.openSheet(a.back[0], a.back[1]); };
        }
        wireMore(root);
        const inp = root.querySelector('#bkSearch');
        const tiers = root.querySelector('.bk-tiers');
        inp.oninput = () => {
          const q = inp.value.trim().toLowerCase();
          tiers.classList.toggle('searching', !!q); // a search looks through every answer, not just the first ones shown
          root.querySelectorAll('.bk-chip').forEach((c) => c.classList.toggle('hide', !!q && !c.textContent.toLowerCase().includes(q)));
          root.querySelectorAll('.bk-tier').forEach((t) => t.classList.toggle('hide', !!q && !t.querySelector('.bk-chip:not(.hide)')));
        };
      },
    };
  };

  /* --------------------------------------- end-of-run answer dropdowns */
  // tap a prompt on the mission report: it opens in place with every answer, Supernova first
  SS.bookDrop = {
    html(b, mine) {
      const me = String(mine || '').toLowerCase();
      return `<div class="bk-tiers drop-tiers">${[6, 5, 4, 3, 2, 1].map((t) => {
        const list = b.tiers[t - 1] || [];
        if (!list.length) return '';
        return `<div class="bk-tier t${t}"><div class="bk-head"><span class="bk-ico">${SS.tierIcon(t)}</span>${TI()[t].name}<span class="bk-pts">${TI()[t].points} pts${t < 6 ? ' · ' + list.length : ''}</span></div>
          ${capChips(list, me, DROP_CAP)}</div>`;
      }).join('')}<button type="button" class="drop-search">Search all answers ↗</button></div>`;
    },
    toggle(row, drop, b, mine) {
      if (!drop || !b) return;
      const open = drop.hidden;
      if (open && !drop.firstChild) {
        drop.innerHTML = SS.bookDrop.html(b, mine);
        drop.querySelector('.drop-search').onclick = () => { SS.sfx.click(); SS.ui.openSheet('book', { book: b, mine }); };
        wireMore(drop);
      }
      drop.hidden = !open;
      row.setAttribute('aria-expanded', String(open));
      row.parentElement.classList.toggle('open', open);
      if (open) setTimeout(() => { const r = drop.getBoundingClientRect(); if (r.bottom > innerHeight) drop.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, 60);
    },
  };

  /* ---------------------------------------------------- title screen chip */
  function chipHTML() {
    const lv = levelOf(P.xp), [lo, hi] = levelSpan(lv);
    const pct = Math.max(4, Math.round(((P.xp - lo) / (hi - lo)) * 100));
    return `<span class="pc-rocket">${SS.rocketSVG(SS.ui ? SS.ui.homeColor() : '#ff5e7a', false, 'pc-rocket-svg', SS.skin)}</span>
      <span class="pc-text"><b>LV ${lv}</b><span class="pc-bar"><i style="width:${pct}%"></i></span></span>`;
  }
  function paintChip() { const c = document.getElementById('pilotChip'); if (c) c.innerHTML = chipHTML(); }
  SS.homeSlots.push({
    where: 'corner',
    html: () => `<button type="button" class="pilot-chip" id="pilotChip" aria-label="My Starshot profile">${chipHTML()}</button>`,
    wire: () => { const c = document.getElementById('pilotChip'); if (c) c.onclick = () => { SS.sfx.click(); SS.ui.openSheet('profile'); }; },
  });
  const TROPHY_ICO = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><g fill="#ffd36e"><rect x="6" y="2" width="12" height="9"/><rect x="8" y="11" width="8" height="2"/><rect x="10.5" y="13" width="3" height="4"/><rect x="7" y="17" width="10" height="3"/></g><g fill="#ff8a4c"><rect x="2" y="3" width="4" height="2"/><rect x="2" y="5" width="2" height="3"/><rect x="18" y="3" width="4" height="2"/><rect x="20" y="5" width="2" height="3"/></g><rect x="9" y="4" width="2" height="4" fill="#fff"/><rect x="6" y="20" width="12" height="2" fill="#5b6392"/></svg>';
  const PILOT_ICO = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><rect x="7" y="3" width="10" height="10" fill="#dfe5f7"/><rect x="8.5" y="5.5" width="7" height="5" fill="#1b2547"/><rect x="9.5" y="6.5" width="2" height="2" fill="#9be3ff"/><rect x="5" y="14" width="14" height="8" fill="#4fd8ff"/><rect x="10" y="15" width="4" height="3" fill="#ffd36e"/></svg>';
  SS.menuTiles.push(
    { where: 'more', id: 'tProfile', ico: PILOT_ICO, label: () => `My Starshot · LV ${levelOf(P.xp)}`, run: () => SS.ui.openSheet('profile') },
    { where: 'more', id: 'tTrophies', ico: TROPHY_ICO, label: () => `Trophies ${Object.keys(P.trophies).length}/${TROPHIES.length}`, run: () => SS.ui.openSheet('trophies') },
  );

  SS.profile = {
    get: () => P, levelOf, rankOf, skinLock, recordGame, recordLiveRound, TROPHIES,
    // the Daily: did I already fly today's? (day number from the server)
    dailyScore: (day) => (P.daily.scores ? P.daily.scores[day] : undefined),
    dailyStreak: () => P.daily,
  };
})();
