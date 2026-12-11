/* STARSHOT — client app: screens, realtime sync, controls. */
(() => {
  'use strict';
  const SS = window.SS;
  const T = SS.TIERS;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $('#app');
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pc = (i) => SS.PLAYER_COLORS[(i | 0) % 8];
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /* ------------------------------------------------------------- state */
  const store = {
    get() { try { return JSON.parse(sessionStorage.getItem('starshot.session')); } catch (_) { return null; } },
    set(s) { sessionStorage.setItem('starshot.session', JSON.stringify(s)); },
    clear() { sessionStorage.removeItem('starshot.session'); },
  };
  // prompts this device has played (oldest first): new games skip them until all are used up
  const seen = {
    list() { try { const a = JSON.parse(localStorage.getItem('starshot.seen')); return Array.isArray(a) ? a : []; } catch (_) { return []; } },
    add(id) {
      if (!id) return;
      const a = this.list().filter((x) => x !== id);
      a.push(id);
      try { localStorage.setItem('starshot.seen', JSON.stringify(a.slice(-400))); } catch (_) { /* storage full or blocked */ }
    },
  };
  let session = store.get();
  let V = null;
  let es = null;
  let offset = 0;
  let sig = '';
  let scene = null;
  let timers = [];
  let warn = null;
  let knownPids = new Set();
  let live = null;          // my rocket, launched the moment my answer locked in (before the reveal)
  let pendingRender = 0;    // a render held back while the ASCEND dissolve covers the screen
  const myTiers = {};
  const now = () => Date.now() + offset;
  const creds = () => ({ code: session.code, pid: session.pid, token: session.token });

  function later(fn, ms) { const id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearScreen() {
    timers.forEach(clearTimeout); timers = [];
    if (scene) { scene.stop(); scene = null; }
    live = null;
    app.classList.remove('app-out');
    $$('.fly-chip').forEach((el) => el.remove());
  }

  /* ------------------------------------------------------------- world */
  // The sky is one continuous world. My rocket climbs through it prompt after prompt:
  // every answer adds its tier's height, so the planets you pass are your progress.
  const gain = (t) => (t > 0 ? SS.Launch.STOP[t] : 0);
  function myAlt(v, upto) {
    const a = v.myTiers || [];
    let s = 0;
    for (let i = 0; i < Math.min(upto, a.length); i++) s += gain(a[i] | 0);
    return s;
  }
  const myColor = (v) => (v.me ? pc(v.me.color) : null);
  // my rocket's colour outside a room: the one picked in Settings, else classic red
  const homeColor = () => { const c = SS.prefs ? SS.prefs.get().color : null; return c == null ? '#ff5e7a' : pc(c); };
  const prefColor = () => (SS.prefs ? SS.prefs.get().color : null);
  // where the world should sit for this state (the camera glides there; it never cuts)
  function placeWorld(v) {
    if (v.isScreen) return SS.world.show({ alt: 0, rocket: null, bottom: 26, frac: v.phase === 'reveal' ? 0.1 : null });
    const rocket = myColor(v);
    // Star Party: every round launches from the pad; the standings show where this one landed
    if (v.live) {
      const r = v.myResult;
      const landed = v.phase === 'board' && r && r.status !== 'none' ? gain(r.tier | 0) : 0;
      return SS.world.show({ alt: landed, rocket, bottom: v.phase === 'board' ? 70 : v.phase === 'lobby' ? 44 : 150 });
    }
    switch (v.phase) {
      case 'lobby': return SS.world.show({ alt: 0, rocket, bottom: 44 });
      case 'question':
      case 'reveal': return SS.world.show({ alt: myAlt(v, v.idx), rocket, bottom: 150 });
      case 'board': return SS.world.show({ alt: myAlt(v, v.idx + 1), rocket, bottom: 70 });
      case 'final': return SS.world.show({ alt: myAlt(v, v.total), rocket, bottom: 60 });
      default: return SS.world.show({ alt: 0, rocket: null, bottom: 40 });
    }
  }

  let toastT;
  function toast(msg, ms = 2800) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => el.classList.remove('show'), ms);
  }

  function countUp(el, from, to, ms) {
    if (!el) return;
    if (from === to) { el.textContent = to; return; }
    const t0 = performance.now();
    const step = (t) => {
      const u = Math.min(1, (t - t0) / ms);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - u, 3)));
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function shake(el) { el.classList.remove('shake-x'); void el.offsetWidth; el.classList.add('shake-x'); }
  const sceneSfx = (name, arg) => SS.sfx[name] && SS.sfx[name](arg);

  /* ------------------------------------------------------------- sound */
  const ICON = {
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    muted: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="m16 9 5 6M21 9l-5 6"/></svg>',
  };
  const muteBtn = $('#muteBtn');
  function paintMute() {
    muteBtn.innerHTML = SS.sfx.muted ? ICON.muted : ICON.sound;
    muteBtn.setAttribute('aria-label', SS.sfx.muted ? 'Unmute sound' : 'Mute sound');
  }
  muteBtn.onclick = () => {
    SS.sfx.toggle();
    paintMute();
    if (SS.sfx.muted) SS.sfx.music.stop();
    else if (V && V.phase === 'lobby' && V.isScreen) SS.sfx.music.start();
  };
  document.addEventListener('pointerdown', () => SS.sfx.unlock(), { once: true });

  /* -------------------------------------------------------------- menu */
  // ☰ in the top-left corner, everywhere. It opens a sheet of big tiles:
  // on the title screen it is the main menu, in a game it pauses with Resume / Sound / Leave.
  // pixel icons for the menu tiles and party panels
  ICON.keypad = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><rect x="3" y="1" width="18" height="22" rx="2" fill="#1b2547" stroke="#4fd8ff" stroke-width="1.6"/><rect x="6" y="4" width="12" height="4" fill="#4fd8ff"/><g fill="#eef1ff"><rect x="6" y="10" width="3" height="3"/><rect x="10.5" y="10" width="3" height="3"/><rect x="15" y="10" width="3" height="3"/><rect x="6" y="14.5" width="3" height="3"/><rect x="10.5" y="14.5" width="3" height="3"/><rect x="15" y="14.5" width="3" height="3"/></g><rect x="10.5" y="19" width="3" height="2.4" fill="#ffd36e"/></svg>';
  ICON.screen = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><rect x="1.5" y="3" width="21" height="14" rx="1.5" fill="#1b2547" stroke="#b388ff" stroke-width="1.6"/><path d="M11 13 V8 l3 -2.5 L17 8 V13Z" fill="#ff8a4c"/><rect x="5" y="12" width="4" height="2" fill="#6ee7b7"/><rect x="8" y="19" width="8" height="2" fill="#b388ff"/><rect x="11" y="17" width="2" height="2" fill="#b388ff"/></svg>';
  ICON.party = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><g fill="#ff8a4c"><rect x="2" y="9" width="5" height="5"/><rect x="3.5" y="14" width="2" height="6"/></g><g fill="#4fd8ff"><rect x="9.5" y="6" width="5" height="5"/><rect x="11" y="11" width="2" height="9"/></g><g fill="#b388ff"><rect x="17" y="9" width="5" height="5"/><rect x="18.5" y="14" width="2" height="6"/></g><rect x="1" y="20" width="22" height="2" fill="#5b6392"/><g fill="#ffd36e"><rect x="7" y="2" width="1.6" height="1.6"/><rect x="16" y="3" width="1.6" height="1.6"/><rect x="12" y="1" width="1.4" height="1.4"/></g></svg>';
  ICON.menu = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const menuBtn = $('#menuBtn'), sheet = $('#gameMenu');
  menuBtn.innerHTML = ICON.menu;
  menuBtn.hidden = false;

  // this device's run count and best score, for the title screen
  const stats = {
    get() { try { return { played: 0, best: 0, ...JSON.parse(localStorage.getItem('starshot.stats')) }; } catch (_) { return { played: 0, best: 0 }; } },
    record(key, score) {
      const s = this.get();
      if (s.last === key) return;
      s.last = key; s.played++; s.best = Math.max(s.best, score | 0);
      try { localStorage.setItem('starshot.stats', JSON.stringify(s)); } catch (_) { /* blocked */ }
    },
  };

  function paintChrome() {
    const inGame = !!(session && V);
    document.body.classList.toggle('in-game', inGame);
    muteBtn.hidden = inGame; // in a game, sound lives in the menu
    if (!sheet.hidden) closeSheet();
  }
  function closeSheet() {
    sheet.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
  }
  const tile = (id, ico, label, cls = '') => `<button type="button" class="tile ${cls}" id="${id}"><span class="tile-ico" aria-hidden="true">${ico}</span><span class="tile-label">${label}</span></button>`;
  // tiles that feature files add to the menu: { where: 'play' | 'more' | 'pause', id, ico, label, cls, run }
  SS.menuTiles = SS.menuTiles || [];
  const val = (x) => (typeof x === 'function' ? x() : x);
  const extraTiles = (where) => SS.menuTiles.filter((t) => t.where === where && (!t.when || t.when())).map((t) => tile(t.id, val(t.ico), val(t.label), val(t.cls) || '')).join('');
  const section = (name) => `<div class="sheet-sec"><span>${name}</span></div>`;

  function openSheet(kind, arg) {
    const inGame = !!(session && V);
    if (!kind) kind = inGame ? 'pause' : 'main';
    openSheet.arg = arg;
    openSheet.kind = kind;
    let body = '', title = 'Menu', extra = null;
    if (kind === 'main') {
      const st = stats.get();
      body = section('Blast off') + `<div class="tiles">
          ${tile('tAscent', SS.rocketSVG(homeColor(), true, 'tile-rocket', SS.skin), 'Begin ascent', 'hot')}
          ${extraTiles('play')}
          ${tile('tParty', ICON.party, 'Party mode')}
          ${tile('tJoin', ICON.keypad, 'Join with PIN')}
          ${tile('tHost', ICON.screen, 'Host a room')}
        </div>` + section('Mission control') + `<div class="tiles">
          ${extraTiles('more')}
          ${tile('tHow', '?', 'How to play')}
          ${tile('tSound', SS.sfx.muted ? '🔇' : '🔊', SS.sfx.muted ? 'Sound off' : 'Sound on')}
        </div>
        <div class="sheet-stats"><span>Ascents flown <b>${st.played}</b></span><span>Best score <b>${st.best}</b></span></div>`;
    } else if (kind === 'pause') {
      const solo = V.mode !== 'screen' && V.players.length <= 1;
      const exit = V.live ? ['Leave the party', 'Drop back in any time from the title screen.']
        : !V.isHost ? ['Leave game', 'You can rejoin with the PIN.']
          : solo ? ['Quit to main menu', ''] : ['End game for everyone', 'Closes the room for the whole crew.'];
      title = 'Menu';
      body = section(V.live ? 'Star Party' : `Room ${esc(V.code)}`) + `<div class="tiles">
          ${tile('tResume', '▶', 'Resume', 'hot')}
          ${tile('tSound', SS.sfx.muted ? '🔇' : '🔊', SS.sfx.muted ? 'Sound off' : 'Sound on')}
          ${tile('tHow', '?', 'How to play')}
          ${extraTiles('pause')}
          ${tile('tExit', '⏏', exit[0], 'danger')}
        </div>${exit[1] ? `<div class="sheet-note">${exit[1]}</div>` : ''}`;
    } else if (kind === 'join') {
      // quick join right in the menu: no extra screen
      title = 'Join a room';
      body = `<form class="join-sheet" id="sheetJoin" autocomplete="off">
          <div class="js-art">${ICON.keypad}</div>
          <p>Type the 4-digit PIN from the host's screen.</p>
          <input class="field pin" id="sPin" inputmode="numeric" maxlength="4" placeholder="····" aria-label="Game PIN">
          <input class="field" id="sName" maxlength="16" placeholder="Your name" value="${esc(localStorage.getItem('starshot.name') || '')}" aria-label="Your name">
          <button class="btn btn-launch btn-big btn-block" type="submit">Join ▶</button>
        </form>`;
    } else if (SS.sheets && SS.sheets[kind]) {
      // sheets added by feature files (settings, fonts, profile, trophies, …)
      const def = SS.sheets[kind]({ inGame, V, arg: openSheet.arg }) || {};
      title = def.title || title;
      body = def.body || '';
      extra = def;
    } else if (kind === 'how') {
      title = 'How to play';
      body = `<ol class="how-list">
          <li>Everyone gets the same <b>7 prompts</b>, like <i>“Name a country in Africa”</i>.</li>
          <li>Type an answer in <b>25 seconds</b>. The rarer it is, the higher your rocket flies.</li>
          <li>Every prompt has <b>one Supernova</b>: the answer almost nobody thinks of.</li>
          <li>In a party, matching someone else's answer costs a little. Answering alone earns +5.</li>
          <li>Arm the <b>⚡ 2× booster</b> before you launch and that prompt scores double. One per game.</li>
        </ol>
        ${section('More ways to fly')}
        <ul class="how-modes">
          <li><b>Daily</b> · the same 7 prompts for everyone today. Keep your streak going.</li>
          <li><b>Unlimited</b> · endless prompts on 3 fuel cells. Deep Space refuels.</li>
          <li><b>Packs</b> · seven prompts from one topic, from Outer Space to Snack Attack.</li>
          <li><b>Star Party</b> · a live room anyone can drop into. CPU pilots fill the empty seats.</li>
        </ul>
        ${section('Altitudes')}
        <div class="how-tiers">${[1, 2, 3, 4, 5, 6].map((i) => `<div class="tier-chip t${i}"><span class="tier-dot"></span>${T[i].name}<span class="pts">${T[i].points}</span></div>`).join('')}
          <div class="tier-chip t0"><span class="tier-dot"></span>Misfire<span class="pts">0</span></div></div>
        <button class="btn btn-launch btn-block" id="tGotIt" type="button">Got it</button>`;
    }
    sheet.innerHTML = `
      <div class="sheet-card ${extra && extra.wide ? 'wide' : ''} sheet-${esc(kind)}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="sheet-top">
          ${extra && extra.back ? `<button type="button" class="sheet-back" id="tBack" aria-label="Back">←</button>` : ''}
          <div><div class="sheet-kicker">STARSHOT</div><h2 class="sheet-title">${esc(title)}</h2></div>
          <button type="button" class="sheet-x" id="tClose" aria-label="Close">✕</button>
        </div>
        ${body}
        <div class="sheet-foot">rare answers fly higher ✦</div>
      </div>`;
    sheet.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    if (extra && extra.back) $('#tBack').onclick = () => { SS.sfx.click(); openSheet(extra.back); };
    if (extra && extra.wire) extra.wire($('.sheet-card', sheet));
    const on = (id, fn) => { const el = $('#' + id); if (el) el.onclick = fn; };
    on('tClose', () => { SS.sfx.click(); closeSheet(); });
    on('tGotIt', () => { SS.sfx.click(); closeSheet(); });
    on('tResume', () => { SS.sfx.click(); closeSheet(); });
    on('tHow', () => { SS.sfx.click(); openSheet('how'); });
    on('tSound', () => { muteBtn.onclick(); paintMute(); openSheet(kind); });
    on('tAscent', () => startAscent());
    on('tParty', () => { SS.sfx.click(); closeSheet(); showParty(); });
    on('tJoin', () => { SS.sfx.click(); openSheet('join'); });
    const sj = $('#sheetJoin');
    if (sj) {
      const sp = $('#sPin'), sn = $('#sName');
      wirePin(sp, sn);
      sj.onsubmit = (e) => { e.preventDefault(); joinRoom(sp, sn); };
    }
    on('tHost', () => { SS.sfx.click(); closeSheet(); showCreate(); });
    for (const t of SS.menuTiles) on(t.id, () => { SS.sfx.click(); t.run(); });
    on('tExit', async () => {
      const ex = $('#tExit');
      const solo = V.mode !== 'screen' && V.players.length <= 1;
      // ending the room for everyone needs a second tap
      if (V.isHost && !solo && !ex.classList.contains('confirm')) {
        ex.classList.add('confirm');
        $('.tile-label', ex).textContent = 'Tap again to end';
        return;
      }
      closeSheet();
      SS.sfx.click();
      if (V && V.isHost) { await control('close'); leaveLocal(solo ? '' : 'Game ended.'); }
      else { try { await api('leave', creds()); } catch (_) { /* gone anyway */ } leaveLocal('You left the game.'); }
    });
    setTimeout(() => { const f = $('#sPin') || $('.tile.hot', sheet) || $('#tGotIt') || $('#tClose'); if (f) f.focus(); }, 0);
  }
  menuBtn.onclick = () => { SS.sfx.click(); if (sheet.hidden) openSheet(); else closeSheet(); };
  sheet.addEventListener('pointerdown', (e) => { if (e.target === sheet) closeSheet(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) { closeSheet(); menuBtn.focus(); } });

  /* --------------------------------------------------------------- api */
  async function api(path, body) {
    const r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    let j = {};
    try { j = await r.json(); } catch (_) { /* empty */ }
    if (!r.ok) throw new Error(j.error || 'Something went wrong.');
    return j;
  }
  async function control(action, extra) {
    try { return await api('control', { ...creds(), action, ...(extra || {}) }); }
    catch (e) { toast(e.message); return null; }
  }

  function connect() {
    if (es) es.close();
    es = new EventSource('/api/events?' + new URLSearchParams(creds()));
    let fails = 0;
    es.onmessage = (e) => {
      fails = 0;
      let v;
      try { v = JSON.parse(e.data); } catch (_) { return; }
      offset = v.serverNow - Date.now();
      onState(v);
    };
    es.addEventListener('bye', (e) => leaveLocal(e.data || 'You left the game.'));
    // extra events for the feature files (reactions, …)
    for (const [ev, fn] of Object.entries(SS.sseHooks || {})) {
      es.addEventListener(ev, (e) => { let d; try { d = JSON.parse(e.data); } catch (_) { return; } try { fn(d); } catch (err) { console.error(err); } });
    }
    es.onerror = async () => {
      fails++;
      if (!session || (es && es.readyState !== 2 && fails < 2)) return;
      try {
        const r = await fetch('/api/room?' + new URLSearchParams(creds()));
        const j = await r.json();
        if (!j.ok) leaveLocal('That room has closed.');
        else if (es && es.readyState === 2) setTimeout(connect, 1200);
      } catch (_) {
        if (es && es.readyState === 2) setTimeout(connect, 2000);
      }
    };
  }

  function leaveLocal(msg) {
    if (es) { es.close(); es = null; }
    store.clear();
    session = null; V = null; sig = '';
    runStateHooks(null);
    paintChrome();
    SS.sfx.music.stop();
    if (msg) toast(msg);
    showHome();
  }

  /* -------------------------------------------------------- dispatcher */
  function signature(v) {
    const parts = [v.code, v.phase, v.idx, v.round, v.isHost ? 1 : 0];
    if (v.phase === 'question') parts.push(v.myAnswer ? 'L' : '-');
    if (v.phase === 'reveal' && !v.isScreen) {
      const r = v.myResult;
      parts.push(r ? `${r.tier}:${r.status}:${r.accepted ? 1 : 0}` : '-');
    }
    return parts.join('|');
  }

  const runStateHooks = (v) => { for (const fn of SS.stateHooks || []) { try { fn(v); } catch (err) { console.error(err); } } };
  function onState(v) {
    const prev = V;
    V = v;
    runStateHooks(v);
    if (v.promptId && (!prev || prev.promptId !== v.promptId)) seen.add(v.promptId);
    if (!prev) paintChrome();
    const s = signature(v);
    if (s !== sig) { sig = s; render(v, prev); }
    else update(v, prev);
  }

  const isLive = (v) => !v.isScreen && live && live.key === tierKey(v, v.idx) && (v.phase === 'question' || v.phase === 'reveal');

  function render(v, prev) {
    clearTimeout(pendingRender);
    // my rocket is already in the air: keep flying, just feed it the new state
    if (isLive(v)) return liveUpdate(v);
    // a new prompt: the old screen fades off the world, the world glides to the new spot,
    // and the next prompt fades in over it. No cut, no different sky.
    if (v.phase === 'question' && prev && prev.phase !== 'question' && !document.hidden && app.firstElementChild) {
      placeWorld(v);
      app.classList.add('app-out');
      pendingRender = setTimeout(() => { if (V && V.phase === 'question' && V.idx === v.idx) draw(V, prev); }, 270);
      return;
    }
    draw(v, prev);
  }

  function draw(v, prev) {
    clearScreen();
    placeWorld(v);
    if (v.phase === 'lobby' || v.phase === 'question') SS.fx.clear();
    if (!(v.phase === 'lobby' && v.isScreen)) SS.sfx.music.stop();
    window.scrollTo(0, 0);
    switch (v.phase) {
      case 'lobby': return v.live ? renderLiveLobby(v) : v.isHost ? renderHostLobby(v) : renderPlayerLobby(v);
      case 'question': return v.isScreen ? renderScreenQuestion(v) : renderPlayerQuestion(v);
      case 'reveal': return v.isScreen ? renderScreenReveal(v) : renderPlayerReveal(v);
      case 'board': return renderBoard(v, prev);
      case 'final': return renderFinal(v);
      default: return undefined;
    }
  }

  function update(v) {
    const ho = $('#hudOnline');
    if (ho && v.live) ho.textContent = v.online;
    if (isLive(v)) return liveUpdate(v);
    switch (v.phase) {
      case 'lobby': return v.live ? updateLiveLobby(v) : updateLobby(v, false);
      case 'question': return updateQuestion(v);
      case 'reveal': return updateReveal(v);
      default: return undefined;
    }
  }

  /* --------------------------------------------------------- shared UI */
  // a key for one prompt of one game (Star Party rounds are numbered by liveNo)
  const tierKey = (v, i) => (v.live ? `${v.code}:L${v.liveNo}` : `${v.code}:${v.round}:${i}`);
  const promptLabel = (v) => (v.live ? `Round ${v.liveNo}` : (SS.modes && SS.modes.label(v)) || `Prompt ${v.idx + 1} of ${v.total}`);
  // is this the run's last prompt? (Unlimited ends when the fuel runs out)
  const isLastPrompt = (v) => { const m = SS.modes && SS.modes.isLast(v); return m != null ? m : v.idx >= v.total - 1; };
  function recordTier(v, tier) { myTiers[tierKey(v, v.idx)] = tier; }

  function pips(v) {
    const mp = SS.modes && SS.modes.pips(v);
    if (mp) return mp;
    if (v.live) return `<div class="pips-wrap live"><div class="live-badge"><i class="live-dot"></i>STAR PARTY</div><div class="pips-label">ROUND ${v.liveNo}</div></div>`;
    let h = '';
    for (let i = 0; i < v.total; i++) {
      let cls = '';
      if (i < v.idx || (i === v.idx && v.phase !== 'question')) cls = 'done';
      else if (i === v.idx) cls = 'now';
      const tier = myTiers[tierKey(v, i)];
      h += `<span class="pip ${cls} ${cls === 'done' && tier != null ? 't' + tier : ''}"></span>`;
    }
    const n = Math.min(v.idx + 1, v.total);
    return `<div class="pips-wrap"><div class="pips">${h}</div><div class="pips-label">PROMPT ${n} / ${v.total}</div></div>`;
  }

  function hud(v, scoreOverride) {
    const score = scoreOverride != null ? scoreOverride : v.me ? v.me.score : 0;
    return `<header class="hud">
      ${v.live
        ? `<div class="hud-box"><span class="hud-label">ONLINE</span><span class="hud-val blue" id="hudOnline">${v.online}</span></div>`
        : `<div class="hud-box"><span class="hud-label">PIN</span><span class="hud-val blue">${esc(v.code)}</span></div>`}
      ${pips(v)}
      <div class="hud-box right"><span class="hud-label">SCORE</span><span class="hud-val" id="hudScore">${score}</span></div>
    </header>`;
  }

  function topBar(v, btn) {
    return `<div class="top-bar"><span class="pin-chip">PIN<b>${esc(v.code)}</b></span>${pips(v)}${btn || '<span></span>'}</div>`;
  }

  function ring(v, big) {
    return `<div class="ring ${big ? 'big' : ''}" data-ring data-until="${v.deadline}" data-total="${v.deadline - v.readyAt}" data-max="${v.settings.seconds}">
      <svg viewBox="0 0 44 44"><circle class="ring-bg" cx="22" cy="22" r="19"/><circle class="ring-fg" cx="22" cy="22" r="19"/></svg>
      <span class="ring-num">${v.settings.seconds}</span></div>`;
  }

  // fuel-gauge style timer bar that drains left-to-right while the prompt is open
  function timeBar(v, cls = '') {
    return `<div class="time-bar ${cls}"><i data-bar data-timer data-until="${v.deadline}" data-total="${Math.max(1, v.deadline - v.readyAt)}"></i></div>`;
  }

  function phaseBar(v) {
    if (!v.phaseEndsAt) return '';
    return `<div class="phase-bar"><i data-bar data-until="${v.phaseEndsAt}" data-total="${Math.max(1, v.phaseEndsAt - now())}"></i></div>`;
  }

  /* ============================================================== HOME */
  // the title screen: logo, one big button to start an ascent, Party for playing with friends
  function showHome() {
    clearScreen();
    SS.fx.clear();
    sig = '';
    SS.sfx.music.stop();
    paintChrome();
    // home: a slow tour up through every level of the sky
    SS.world.show({ alt: 0, rocket: null, bottom: 30, tour: true });
    const pre = (new URLSearchParams(location.search).get('join') || '').replace(/\D/g, '').slice(0, 4);
    if (pre) return showParty();
    const st = stats.get();
    app.innerHTML = `
    <div class="screen home">
      ${homeSlot('corner')}
      <div class="title-block">
        <h1 class="logo">STAR<span class="shot">SHOT</span><span class="star">✦</span></h1>
        <div class="subtitle">THE DAILY ASCENT</div>
        <div class="title-rules">7 prompts · 25 seconds each · rarer answers fly higher</div>
      </div>
      ${altitudeChart()}
      <div class="home-actions">
        <button class="how-link" id="howLink" type="button">▸ How to play</button>
        <div class="home-cards2 ${homeSlot('cards') ? 'two' : ''}">
          ${homeSlot('cards')}
          <button class="party-card" id="goParty" type="button">
            <span class="party-tag">With friends</span>
            <span class="party-ico" aria-hidden="true">${ICON.party}</span>
            <span class="party-name">Party mode</span>
            <span class="party-sub">host or join a room</span>
          </button>
        </div>
        <button class="ascent-btn" id="goAscent" type="button"><span aria-hidden="true">▲</span> Begin ascent <span aria-hidden="true">▲</span></button>
        ${homeSlot('modes')}
        <div class="home-foot">
          <span class="ascent-no">ASCENT #${st.played + 1}${st.best ? ` · BEST ${st.best}` : ''}</span>
          <span class="foot-links">
            <button type="button" id="footHow" class="foot-how">How to play</button>
            <button type="button" id="footJoin">Join ${ICON.keypad}</button>
            <button type="button" id="footHost">Host ${ICON.screen}</button>
          </span>
        </div>
      </div>
    </div>`;
    $('#goAscent').onclick = () => startAscent();
    $('#goParty').onclick = () => { SS.sfx.click(); showParty(); };
    $('#footJoin').onclick = () => { SS.sfx.click(); openSheet('join'); };
    $('#footHost').onclick = () => { SS.sfx.click(); showCreate(); };
    $('#howLink').onclick = () => { SS.sfx.click(); openSheet('how'); };
    $('#footHow').onclick = () => { SS.sfx.click(); openSheet('how'); };
    for (const s of SS.homeSlots) if (s.wire) s.wire();
  }

  // bits of the title screen that feature files add: { where: 'cards' | 'modes' | 'corner', html(), wire() }
  SS.homeSlots = SS.homeSlots || [];
  function homeSlot(where) { return SS.homeSlots.filter((s) => s.where === where).map((s) => s.html()).join(''); }

  // the middle of the title screen: a little rocket next to the ladder of altitudes it can reach
  function altitudeChart() {
    const rows = [6, 5, 4, 3, 2, 1].map((i) => `
      <div class="alt-row t${i}">
        <span class="alt-ico">${SS.tierIcon(i)}</span>
        <span class="alt-name">${T[i].name}</span>
        <span class="alt-dots"></span>
        <span class="alt-pts">${T[i].points}</span>
      </div>`).join('');
    return `<div class="alt-chart" aria-label="Altitudes and points">
      <div class="alt-rocket">${SS.rocketSVG(homeColor(), true, 'alt-rocket-svg', SS.skin)}<span class="alt-pad"></span></div>
      <div class="alt-rows"><div class="alt-head">Altitude · points</div>${rows}
        <div class="alt-row t0 misfire"><span class="alt-ico"></span><span class="alt-name">Misfire</span><span class="alt-dots"></span><span class="alt-pts">0</span></div>
      </div>
    </div>`;
  }

  // join a room by PIN (from the Party screen or the menu's Join tile)
  async function joinRoom(pinEl, nmEl) {
    const code = pinEl.value.trim(), nameVal = nmEl.value.trim();
    if (code.length !== 4) { shake(pinEl); SS.sfx.error(); pinEl.focus(); return toast('Enter the 4-digit PIN'); }
    if (!nameVal) { shake(nmEl); nmEl.focus(); return toast('Pick a name'); }
    localStorage.setItem('starshot.name', nameVal);
    try {
      const r = await api('join', { code, name: nameVal, color: prefColor() });
      closeSheet();
      session = { code: r.code, pid: r.pid, token: r.token };
      store.set(session);
      SS.sfx.join();
      history.replaceState(null, '', '/');
      connect();
    } catch (err) { SS.sfx.error(); toast(err.message); }
    return undefined;
  }
  function wirePin(pinEl, nmEl) {
    pinEl.addEventListener('input', () => {
      pinEl.value = pinEl.value.replace(/\D/g, '').slice(0, 4);
      if (pinEl.value.length === 4 && !nmEl.value) nmEl.focus();
    });
  }

  // one tap: a solo run of 7 prompts this device hasn't played
  // (opts can pick another kind of run: { kind: 'daily' | 'unlimited' | 'pack', pack })
  function startAscent(opts) {
    SS.sfx.go();
    closeSheet();
    const name = localStorage.getItem('starshot.name') || 'You';
    const o = opts && typeof opts === 'object' && !(opts instanceof Event) ? opts : {};
    createRoom({ mode: 'all', name, seconds: 25, count: 7, set: 'random', ...o }, true);
  }
  // the end of a solo run: start another one just like it (same kind, same pack)
  function flyAgain(v) {
    if (es) { es.close(); es = null; }
    store.clear();
    session = null; V = null; sig = '';
    const s = (v && v.settings) || {};
    startAscent(s.kind && s.kind !== 'daily' && s.kind !== 'ascent' ? { kind: s.kind, pack: s.pack } : {});
  }

  /* ============================================================= PARTY */
  // host a room, or join one with a PIN: its own screen, away from the solo button
  function showParty(focus) {
    clearScreen();
    paintChrome();
    SS.world.show({ alt: 0, rocket: null, bottom: 30, tour: true });
    const pre = (new URLSearchParams(location.search).get('join') || '').replace(/\D/g, '').slice(0, 4);
    const name = localStorage.getItem('starshot.name') || '';
    app.innerHTML = `
    <div class="screen home party">
      <button class="back-link party-back" id="back" type="button">← Back</button>
      <div class="title-block">
        <h1 class="logo logo-md">STAR<span class="shot">SHOT</span><span class="star">✦</span></h1>
        <div class="subtitle">PARTY MODE</div>
        <div class="title-rules">same prompts for everyone · match nobody and fly highest</div>
      </div>
      <div class="home-cards">
        <form class="party-panel join" id="joinForm" autocomplete="off">
          <div class="pp-head"><span class="pp-ico">${ICON.keypad}</span><span>Join a room</span></div>
          <p>Got a PIN from the host's screen? Punch it in.</p>
          <input class="field pin" id="pinIn" inputmode="numeric" maxlength="4" placeholder="PIN" value="${esc(pre)}" aria-label="Game PIN">
          <input class="field" id="nameIn" maxlength="16" placeholder="Your name" value="${esc(name)}" aria-label="Your name">
          <button class="btn btn-launch btn-big btn-block" type="submit">Join ▶</button>
        </form>
        <div class="party-panel host">
          <div class="pp-head"><span class="pp-ico">${ICON.screen}</span><span>Host a room</span></div>
          <p>Put it on a TV or laptop like a game show, or let everyone play on their own phone.</p>
          <ul class="pp-list">
            <li><b>Host screen</b> · the big screen shows prompts, players answer on phones</li>
            <li><b>Everyone plays</b> · no big screen, you play too</li>
          </ul>
          <div class="spacer"></div>
          <button class="btn btn-indigo btn-big btn-block" id="goCreate" type="button">Create a room ▶</button>
        </div>
      </div>
      <div class="party-steps">
        <div class="ps"><span class="ps-n">1</span><span>Host opens a room</span></div>
        <div class="ps"><span class="ps-n">2</span><span>Friends join with the PIN</span></div>
        <div class="ps"><span class="ps-n">3</span><span>Rarest answer flies highest</span></div>
      </div>
    </div>`;
    $('#back').onclick = () => { SS.sfx.click(); history.replaceState(null, '', '/'); showHome(); };
    const pin = $('#pinIn'), nm = $('#nameIn');
    wirePin(pin, nm);
    $('#joinForm').onsubmit = (e) => { e.preventDefault(); joinRoom(pin, nm); };
    $('#goCreate').onclick = () => { SS.sfx.click(); showCreate(); };
    if (pre) nm.focus();
    else if (focus === 'join') pin.focus();
  }

  async function createRoom(opts, autostart) {
    try {
      const r = await api('create', { ...opts, avoid: seen.list(), color: prefColor() });
      session = { code: r.code, pid: r.pid, token: r.token };
      store.set(session);
      connect();
      if (autostart) setTimeout(() => control('start'), 500);
    } catch (e) { toast(e.message); }
  }

  /* ============================================================ CREATE */
  function showCreate() {
    clearScreen();
    paintChrome();
    SS.world.show({ alt: 0, rocket: null, bottom: 30, tour: true });
    const st = { mode: 'screen', showPrompt: true, seconds: 25, count: 7, set: 'random', name: localStorage.getItem('starshot.name') || '' };
    app.innerHTML = `
    <div class="screen create">
      <div class="panel create-card">
        <button class="back-link" id="back" type="button">← Back</button>
        <div><div class="eyebrow">Mission setup</div><h1>Create a room</h1></div>
        <div>
          <div class="opt-label">How do you want to play?</div>
          <div class="mode-cards">
            <button class="mode-card" data-mode="screen" type="button"><span class="mc-icon">📺</span><b>Host screen</b><span>This device is the big screen, like a game show. Everyone answers on their phones.</span></button>
            <button class="mode-card" data-mode="all" type="button"><span class="mc-icon">📱</span><b>Everyone plays</b><span>No big screen. Each player sees the prompt on their own device, and you play too.</span></button>
          </div>
        </div>
        <div id="modeOpts"></div>
        <div class="opt-grid">
          <div><div class="opt-label">Seconds per prompt</div><div class="seg" data-key="seconds">${[15, 25, 40].map((n) => `<button type="button" data-v="${n}">${n}s</button>`).join('')}</div></div>
          <div><div class="opt-label">Prompts</div><div class="seg" data-key="count">${[5, 7, 10].map((n) => `<button type="button" data-v="${n}">${n}</button>`).join('')}</div></div>
        </div>
        <div class="opt-note">Every game deals new prompts you haven't played yet.</div>
        <button class="btn btn-launch btn-big btn-block" id="createGo" type="button">Create room ▶</button>
      </div>
    </div>`;
    function paint() {
      $$('.mode-card').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
      $$('.seg').forEach((seg) => $$('button', seg).forEach((b) => b.classList.toggle('on', String(st[seg.dataset.key]) === b.dataset.v)));
      $('#modeOpts').innerHTML = st.mode === 'screen'
        ? `<label class="toggle"><input type="checkbox" id="showP" ${st.showPrompt ? 'checked' : ''}><span class="knob"></span><span>Also show the prompt on players' phones</span></label>`
        : `<div class="opt-label">Your name</div><input class="field" id="hostName" maxlength="16" placeholder="Your name" value="${esc(st.name)}">`;
      const sp = $('#showP'); if (sp) sp.onchange = () => { st.showPrompt = sp.checked; };
      const hn = $('#hostName'); if (hn) hn.oninput = () => { st.name = hn.value; };
    }
    $$('.mode-card').forEach((b) => { b.onclick = () => { SS.sfx.click(); st.mode = b.dataset.mode; paint(); }; });
    $$('.seg button').forEach((b) => {
      b.onclick = () => {
        SS.sfx.click();
        const key = b.closest('.seg').dataset.key;
        st[key] = key === 'set' ? b.dataset.v : Number(b.dataset.v);
        paint();
      };
    });
    $('#back').onclick = () => { SS.sfx.click(); showParty(); };
    $('#createGo').onclick = async () => {
      if (st.mode === 'all') {
        if (!st.name.trim()) { toast('Add your name'); const hn = $('#hostName'); if (hn) { shake(hn); hn.focus(); } return; }
        localStorage.setItem('starshot.name', st.name.trim());
      }
      SS.sfx.click();
      $('#createGo').disabled = true;
      await createRoom(st);
      const b = $('#createGo'); if (b) b.disabled = false;
    };
    paint();
  }

  /* ============================================================= LOBBY */
  function renderHostLobby(v) {
    // online (e.g. on Render) players use this same web address; at home, this computer's Wi-Fi address
    const local = /^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
    const url = (local ? v.joinUrl : location.origin).replace(/^https?:\/\//, '');
    app.innerHTML = `
    <div class="screen lobby-host center-col">
      <div class="lobby-top">
        <div class="panel join-panel">
          <div class="join-how">
            <div class="eyebrow">Join on your phone</div>
            <div class="big">Go to <b>${esc(url)}</b></div>
            <div class="muted">${local ? 'Be on the same Wi‑Fi as this computer, then enter the PIN.' : 'Open it on any phone or computer, then enter the PIN.'}</div>
          </div>
          <div class="pin-block">
            <div class="eyebrow">Game PIN</div>
            <div class="pin-tiles">${v.code.split('').map((d) => `<span class="pin-tile">${d}</span>`).join('')}</div>
          </div>
        </div>
        <div class="panel start-panel">
          <div class="count-line"><span class="n" id="crewCount">0</span><span class="l">crew aboard</span></div>
          <button class="btn btn-launch btn-big" id="startBtn" type="button">Launch ▶</button>
          <div class="setting-line">${v.settings.count} prompts · ${v.settings.seconds}s each · ${v.day ? `Daily #${v.day}` : 'Random set'}${v.mode === 'all' ? ' · you play too' : ''}</div>
        </div>
      </div>
      <div class="panel crew-area host-can-kick">
        <div class="crew-grid" id="crewGrid"></div>
        <div class="crew-empty" id="crewEmpty"><div><span class="pulse-dot"></span>Waiting for players to join…</div></div>
      </div>
      <div class="lobby-foot">
        <div class="logo sm">STAR<span class="shot">SHOT</span><span class="star">✦</span></div>
        <button class="btn btn-ghost btn-sm" id="closeRoom" type="button">Close room</button>
      </div>
    </div>`;
    knownPids = new Set();
    updateLobby(v, true);
    $('#startBtn').onclick = () => { SS.sfx.go(); control('start'); };
    $('#closeRoom').onclick = async () => {
      if (!window.confirm('Close this room for everyone?')) return;
      await control('close');
      leaveLocal('Room closed.');
    };
    if (v.isScreen) SS.sfx.music.start();
  }

  function updateLobby(v, first) {
    const grid = $('#crewGrid');
    if (grid) {
      const players = v.players;
      $('#crewCount').textContent = players.length;
      $('#crewEmpty').style.display = players.length ? 'none' : '';
      $('#startBtn').disabled = players.length === 0;
      const ids = new Set(players.map((p) => p.pid));
      $$('.crew-pill', grid).forEach((el) => { if (!ids.has(el.dataset.pid)) el.remove(); });
      for (const p of players) {
        let el = grid.querySelector(`[data-pid="${p.pid}"]`);
        if (!el) {
          el = document.createElement('div');
          el.className = `crew-pill c${p.color % 8}`;
          el.dataset.pid = p.pid;
          el.innerHTML = `${SS.rocketSVG(pc(p.color), false, 'pill-rocket')}<span>${esc(p.name)}</span>${p.pid !== session.pid ? '<button class="kick" type="button" title="Remove player">✕</button>' : ''}`;
          grid.appendChild(el);
          const k = el.querySelector('.kick');
          if (k) k.onclick = () => control('kick', { target: p.pid });
          if (!first && !knownPids.has(p.pid)) SS.sfx.join();
        }
        el.classList.toggle('off', !p.connected);
        knownPids.add(p.pid);
      }
      return;
    }
    const cnt = $('#lobbyCount');
    if (cnt) cnt.textContent = `${v.players.length} crew aboard`;
  }

  function renderPlayerLobby(v) {
    const me = v.me || { name: '?', color: 0 };
    app.innerHTML = `
    <div class="screen lobby-player">
      <div class="eyebrow">You're in!</div>
      <h1>${v.mode === 'screen' ? 'Find your name on the big screen' : 'Waiting for liftoff'}</h1>
      <div class="crew-pill you-pill c${me.color % 8}">${SS.rocketSVG(pc(me.color), false, 'pill-rocket')}<span>${esc(me.name)}</span></div>
      <div class="waiting-text">Waiting for the host to launch<span class="dots"></span></div>
      <div class="lobby-meta">
        <span class="meta-chip">PIN ${esc(v.code)}</span>
        <span class="meta-chip" id="lobbyCount">${v.players.length} crew aboard</span>
        <span class="meta-chip">${v.settings.count} prompts · ${v.settings.seconds}s</span>
      </div>
      <button class="btn btn-ghost btn-sm" id="leaveBtn" type="button">Leave</button>
    </div>`;
    $('#leaveBtn').onclick = async () => {
      try { await api('leave', creds()); } catch (_) { /* gone anyway */ }
      leaveLocal('You left the game.');
    };
  }

  // Star Party between bursts of play: who's here, and when the next round launches
  function renderLiveLobby(v) {
    const me = v.me || { name: '?', color: 0 };
    app.innerHTML = `
    <div class="screen lobby-player live-lobby">
      <div class="live-badge big"><i class="live-dot"></i>STAR PARTY</div>
      <h1>Drop-in launch party</h1>
      <p class="live-sub">Everyone online gets the same prompt. Match nobody and fly highest. New round every ~40 seconds.</p>
      <div class="crew-pill you-pill c${me.color % 8}">${SS.rocketSVG(pc(me.color), false, 'pill-rocket', SS.skin)}<span>${esc(me.name)}</span></div>
      <div class="waiting-text" id="liveWait"></div>
      <div class="crew-grid live-crew" id="liveCrew"></div>
      <button class="btn btn-ghost btn-sm" id="leaveBtn" type="button">Leave the party</button>
    </div>`;
    updateLiveLobby(v);
    $('#leaveBtn').onclick = async () => {
      try { await api('leave', creds()); } catch (_) { /* gone anyway */ }
      leaveLocal('See you at the next party!');
    };
  }
  function updateLiveLobby(v) {
    const w = $('#liveWait');
    if (w) {
      w.innerHTML = v.phaseEndsAt
        ? `First prompt in <b data-count data-until="${v.phaseEndsAt}">${Math.max(0, Math.ceil((v.phaseEndsAt - now()) / 1000))}</b>s`
        : 'Warming up the engines<span class="dots"></span>';
    }
    const g = $('#liveCrew');
    if (g) {
      g.innerHTML = v.players.filter((p) => (p.connected || p.bot) && !(v.me && p.pid === v.me.pid)).map((p) => `<div class="crew-pill c${p.color % 8} ${p.bot ? 'bot' : ''}">${SS.rocketSVG(pc(p.color), false, 'pill-rocket')}<span>${esc(p.name)}</span>${p.bot ? '<span class="bot-tag">CPU</span>' : ''}</div>`).join('');
    }
  }

  // what everyone said this round, rarest first (Star Party and other crews, on the standings screen)
  function crowdReport(v) {
    const groups = (v.groups || []).slice(0, 8);
    if (!groups.length || v.players.length < 2) return '';
    const mine = v.myResult && v.myResult.answer;
    return `<div class="panel crowd fade-up">
      <h3>CROWD REPORT${v.bookNow ? `<button type="button" class="crowd-book" id="crowdBook">${SS.ICONS.book}every answer</button>` : ''}</h3>
      <div class="crowd-q">${esc(v.promptForAll || '')}</div>
      ${groups.map((g) => `<div class="crowd-row t${g.tier} ${g.answer === mine ? 'me' : ''}">
        <span class="cr-dot"></span><span class="cr-ans">${esc(g.answer)}</span>
        <span class="cr-who">${g.players.length > 1 ? `×${g.players.length}` : esc(g.players[0].name)}</span>
        <span class="cr-tier">${T[g.tier].name}</span></div>`).join('')}
    </div>`;
  }

  /* ========================================================== QUESTION */
  // "ascending · the clock starts in 3": typing opens when it hits zero
  function countPill(v) {
    const past = now() >= v.readyAt;
    return `<div class="count-pill ${past ? 'go' : ''}" id="ready" data-ready-at="${v.readyAt}">ascending · the clock starts in <b id="readyCount">${Math.min(3, Math.max(1, Math.ceil((v.readyAt - now()) / 1000)))}</b></div>`;
  }

  // The prompt pops in at the middle of the screen, sits there to be read,
  // then glides up into place just before the clock starts.
  function introCard(card, v) {
    const left = v.readyAt - now();
    if (!card || !card.animate || left < 1300) return;
    const r = card.getBoundingClientRect();
    const dy = Math.round(window.innerHeight * 0.45 - (r.top + r.height / 2));
    const glide = 620, popAt = 380, popLen = 420;
    const total = Math.max(left - 280, popAt + popLen + glide + 200);
    const at = (ms) => Math.min(1, ms / total);
    const pos = (sc) => `translateY(${dy}px) scale(${sc})`;
    card.animate([
      { offset: 0, opacity: 0, transform: pos(0.82) },
      { offset: at(popAt), opacity: 0, transform: pos(0.82), easing: 'cubic-bezier(.2,1.5,.4,1)' },
      { offset: at(popAt + popLen), opacity: 1, transform: pos(1) },
      { offset: at(total - glide), opacity: 1, transform: pos(1), easing: 'cubic-bezier(.3,.9,.2,1)' },
      { offset: 1, opacity: 1, transform: 'translateY(0) scale(1)' },
    ], { duration: total });
  }

  function typeIn(text, start) {
    let i = 0;
    return esc(text).split(/(\s+)/).map((w) => (/^\s+$/.test(w) ? ' '
      : `<span class="tw">${w.replace(/&[a-z#0-9]+;|./gi, (c) => `<span class="ch" style="animation-delay:${(start + i++ * 0.028).toFixed(3)}s">${c}</span>`)}</span>`)).join('');
  }

  function renderPlayerQuestion(v) {
    if (v.myAnswer) return startLive(v, v.myAnswer);
    const intro = now() < v.readyAt;
    const promptText = v.prompt ? typeIn(v.prompt, intro ? 0.55 : 0.12) : 'Look at the big screen 👀';
    app.innerHTML = `
    <div class="screen q-screen ${intro ? 'pre' : ''}">
      ${hud(v)}
      ${countPill(v)}
      <main class="q-main">
        <div class="panel prompt-card ${intro ? '' : 'pop-in'}" id="promptCard">
          <div class="eyebrow">${promptLabel(v)}</div>
          <h1 class="prompt-text">${promptText}</h1>
          <div class="prompt-sub"><span class="bob">▲</span> rarer answers fly higher <span class="bob">▲</span></div>
        </div>
        <div class="q-status" id="qStatus"></div>
      </main>
      <div class="answer-bar" id="answerBar"></div>
      ${v.isHost ? '<div class="host-dock top"><button class="btn btn-ghost btn-sm" id="skipBtn" type="button">Skip ▶</button></div>' : ''}
    </div>`;
    paintAnswerBar(v);
    if (intro) introCard($('#promptCard'), v);
    const sk = $('#skipBtn');
    if (sk) sk.onclick = () => control('next');
  }

  function paintAnswerBar(v) {
    const bar = $('#answerBar');
    if (!bar) return;
    if (v.myAnswer) {
      bar.innerHTML = `<div class="locked">
        ${SS.rocketSVG(pc(v.me ? v.me.color : 0), true, 'l-rocket')}
        <div class="l-text"><div class="l-label">${v.myAnswer.boost ? 'LOCKED IN · 2× BOOSTED' : 'LOCKED IN · FUELING UP'}</div><div class="l-answer">${esc(v.myAnswer.display)}</div></div>
        <div class="l-count" id="lCount">${v.answered.length}/${v.liveCount} in</div>
      </div>`;
      return;
    }
    warn = null;
    const ready = now() >= v.readyAt;
    bar.innerHTML = `<form class="answer-row" id="answerForm" autocomplete="off" style="position:relative">
      <div class="suggest" id="suggest" hidden></div>
      ${SS.boost ? SS.boost.html(v) : ''}
      ${ring(v)}
      <input class="field" id="answerIn" maxlength="40" placeholder="type one answer…" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="send" ${ready ? '' : 'disabled'} aria-label="Your answer">
      <button class="btn btn-launch" id="launchBtn" type="submit" ${ready ? '' : 'disabled'}>Launch</button>
      ${timeBar(v)}
    </form>`;
    const form = $('#answerForm'), input = $('#answerIn'), btn = $('#launchBtn');
    if (SS.boost) SS.boost.wire(form);
    if (ready) setTimeout(() => input.focus(), 50);
    const tick = () => {
      if (!document.body.contains(form)) return SS.world.tension(0);
      const span = Math.max(1, v.deadline - v.readyAt), left = v.deadline - now();
      SS.world.tension(left > 0 && now() >= v.readyAt ? Math.max(0, 1 - left / Math.min(8000, span)) : 0);
      later(tick, 200);
      return undefined;
    };
    tick();
    input.addEventListener('input', () => {
      SS.sfx.key();
      SS.world.rev(0.3);
      btn.classList.toggle('armed', !!input.value.trim());
      input.classList.remove('kick'); void input.offsetWidth; input.classList.add('kick');
      if (!warn) return;
      const n = norm(input.value);
      if (n !== norm(warn.orig) && n !== norm(warn.sugg || '')) { warn = null; hideSuggest(); }
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) { shake(input); return; }
      if (btn.disabled) return;
      const confirm = !!warn && norm(text) === norm(warn.orig);
      btn.disabled = true;
      try {
        const r = await api('answer', { ...creds(), text, confirm, boost: SS.boost ? SS.boost.armed() : false });
        if (r.suggest) {
          warn = { orig: text, sugg: r.suggest };
          input.value = r.suggest;
          showSuggest(`<span class="from">“${esc(text)}”</span> → <span class="to">“${esc(r.suggest)}”</span>`, 'launch again to confirm · or edit');
          SS.sfx.blip();
          input.focus();
        } else if (r.unknown) {
          warn = null;
          showSuggest(`<span class="nope">“${esc(text)}” isn't in the answer book</span>`, 'try a different answer');
          SS.sfx.nope();
          shake(input);
          input.select();
          input.focus();
        } else if (r.ok) {
          // lift off right now: no waiting for the rest of the crew
          if (!live && V && V.phase === 'question') startLive(V, { display: r.display, tier: r.tier, boost: !!r.boost });
        }
      } catch (err) { SS.sfx.error(); toast(err.message); }
      finally { if (document.body.contains(btn)) btn.disabled = now() < (V ? V.readyAt : 0); }
    };
  }

  function showSuggest(main, sub) {
    const el = $('#suggest');
    if (!el) return;
    el.innerHTML = `<div class="s-main">${main}</div><div class="s-sub">${sub}</div>`;
    el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
  }
  function hideSuggest() { const el = $('#suggest'); if (el) el.hidden = true; }

  function onReady() {
    SS.sfx.go();
    const scr = $('.q-screen.pre, .sq-screen.pre');
    if (scr) { scr.classList.remove('pre'); SS.sfx.slideIn(); }
    const input = $('#answerIn'), btn = $('#launchBtn');
    if (input) { input.disabled = false; btn.disabled = false; setTimeout(() => input.focus(), 60); }
  }

  function renderScreenQuestion(v) {
    app.innerHTML = `
    <div class="screen sq-screen ${now() < v.readyAt ? 'pre' : ''}">
      ${topBar(v, '<button class="btn btn-ghost btn-sm" id="skipBtn" type="button">Skip ▶</button>')}
      ${countPill(v)}
      <main class="sq-main">
        <div class="eyebrow">${promptLabel(v)}</div>
        <h1 class="sq-prompt">${esc(v.prompt)}</h1>
        <div class="sq-sub">Type one answer on your phone. Obvious answers barely leave the pad. Rare ones reach deep space.</div>
        <div class="sq-mid">
          ${ring(v, true)}
          <div class="answered-box"><div class="answered-num" id="answeredNum">${v.answered.length}</div><div class="answered-label">launched</div></div>
        </div>
        ${timeBar(v, 'big')}
      </main>
      <footer class="pad" id="pad"></footer>
    </div>`;
    paintPad(v);
    $('#skipBtn').onclick = () => control('next');
  }

  function paintPad(v) {
    const pad = $('#pad');
    if (!pad) return;
    const done = new Set(v.answered);
    for (const p of v.players) {
      let el = pad.querySelector(`[data-pid="${p.pid}"]`);
      if (!el) {
        el = document.createElement('div');
        el.className = 'pad-item';
        el.dataset.pid = p.pid;
        el.innerHTML = `${SS.rocketSVG(pc(p.color), true)}<span class="pad-name">${esc(p.name)}</span>`;
        pad.appendChild(el);
      }
      el.classList.toggle('ready', done.has(p.pid));
    }
    $$('.pad-item', pad).forEach((el) => { if (!v.players.some((p) => p.pid === el.dataset.pid)) el.remove(); });
  }

  function updateQuestion(v) {
    const lc = $('#lCount');
    if (lc) lc.textContent = `${v.answered.length}/${v.liveCount} in`;
    const an = $('#answeredNum');
    if (an) {
      const before = Number(an.textContent);
      an.textContent = v.answered.length;
      if (v.answered.length > before) { SS.sfx.lock(); an.classList.remove('pop-in'); void an.offsetWidth; an.classList.add('pop-in'); }
    }
    paintPad(v);
  }

  /* ============================================================ REVEAL */
  const isSolo = (v) => !v.isScreen && v.players.length <= 1;

  // My answer locked in: the rocket lifts off immediately, while others may still be typing.
  // The result card shows my tier as soon as it lands; the final score (shared answers,
  // streaks) drops into the same card when the reveal arrives.
  function startLive(v, info) {
    // where the typed answer is right now: it flies from there onto the rocket
    const input = $('#answerIn');
    const from = input && input.offsetParent ? input.getBoundingClientRect() : null;
    const qs = $('.q-screen');
    clearScreen();
    placeWorld(v); // same spot the question had: the rocket is already sitting there
    const scoreBefore = v.me ? v.me.score : 0;
    live = { key: tierKey(v, v.idx), info, landed: false, final: null, scoreBefore };
    const mine = live;
    const promptText = v.prompt || v.promptForAll || '';
    const overlay = () => {
      if (live !== mine) return;
      app.innerHTML = `
      <div class="screen reveal-screen">
        ${hud(v, scoreBefore)}
        ${promptText ? `<div class="reveal-prompt-chip"><span class="eyebrow">${promptLabel(v)}</span>${esc(promptText)}</div>` : ''}
      </div>
      <div id="cardSlot"></div>
      <div class="bottom-cta" id="cta"></div>
      <div id="pbSlot"></div>
      ${v.isHost && !isSolo(v) ? '<div class="host-dock top" id="skipDock"><button class="btn btn-ghost btn-sm" id="skipBtn" type="button">End round ▶</button></div>' : ''}`;
      const sk = $('#skipBtn');
      if (sk) sk.onclick = () => control('next');
      liveUpdate(V && V.phase !== 'lobby' ? V : v);
    };
    const go = () => {
      if (live !== mine) return;
      scene = SS.world.launch({
        tier: info.tier | 0,
        answer: info.display,
        color: myColor(v),
        sfx: sceneSfx,
        onLand: () => {
          if (live !== mine) return;
          live.landed = true;
          if (live.final) showTierCard(V, live.final, live.scoreBefore);
          else showTierCard(V, { status: 'ok', tier: info.tier | 0, answer: info.display, points: T[info.tier | 0].points * (info.boost ? 2 : 1), boost: !!info.boost }, live.scoreBefore, { prelim: true });
        },
      });
    };
    if (from && qs && !document.hidden) {
      // the question slides away while the answer chip flies to the rocket's tag
      qs.classList.add('leaving');
      const ms = flyChip(info.display, from, T[info.tier | 0] && T[info.tier | 0].color);
      later(overlay, 300);
      later(go, ms);
    } else {
      overlay();
      go();
    }
  }

  // a DOM copy of the answer that travels from the input box to the rocket's tag
  function flyChip(text, from, color) {
    const el = document.createElement('div');
    el.className = 'fly-chip';
    el.textContent = text;
    if (color) { el.style.borderColor = color; el.style.color = color; el.style.boxShadow = '0 0 22px ' + color + '88'; }
    document.body.appendChild(el);
    const w = el.offsetWidth, h = el.offsetHeight;
    const to = SS.world.pillPos();
    const x0 = from.left + 18, y0 = from.top + from.height / 2 - h / 2;
    const x1 = to.x - w / 2, y1 = to.y - h / 2;
    const ms = 520;
    if (!el.animate) { el.remove(); return 0; }
    // a little arc: up and over, landing with a pop
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 60;
    el.animate([
      { transform: `translate(${x0}px,${y0}px) scale(0.9)`, opacity: 0.6 },
      { transform: `translate(${mx}px,${my}px) scale(1.12)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1 },
    ], { duration: ms, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
    SS.sfx.whoosh();
    setTimeout(() => el.remove(), ms + 30);
    return ms;
  }

  function liveUpdate(v) {
    if (SS.modes) SS.modes.refreshHud(v);
    if (v.phase === 'reveal') {
      if (!live.final) {
        live.final = v.myResult || { status: 'ok', tier: live.info.tier | 0, answer: live.info.display, points: 0 };
        if (live.landed) showTierCard(v, live.final, live.scoreBefore, { upgrade: true });
        const sd = $('#skipDock');
        if (sd) sd.remove();
        const pb = $('#pbSlot');
        if (pb) pb.innerHTML = phaseBar(v);
      }
      const bar = $('[data-bar]');
      if (bar && v.phaseEndsAt && Number(bar.dataset.until) !== v.phaseEndsAt) bar.dataset.until = v.phaseEndsAt;
    }
    paintCta(v, live.landed);
  }

  // bottom-centre call to action: ASCEND for whoever runs the game, a quiet status pill for everyone else
  function paintCta(v, show) {
    const el = $('#cta');
    if (!el) return;
    let html = '', key = '';
    const last = !v.live && isLastPrompt(v);
    if (v.phase === 'question') {
      key = `q${v.answered.length}/${v.liveCount}`;
      if (v.liveCount > 1) html = `<div class="cta-pill">waiting for the crew · <b>${v.answered.length}/${v.liveCount}</b> launched</div>`;
    } else if (v.isHost && (v.phase === 'reveal' || v.phase === 'board')) {
      const toQ = !last && (v.phase === 'board' || isSolo(v));
      const label = last && v.phase === 'reveal' ? 'Mission report <span class="arr">★</span>'
        : toQ ? 'Ascend <span class="arr">▲</span>' : 'Standings <span class="arr">▶</span>';
      key = `h${v.phase}${toQ ? 1 : 0}${last ? 1 : 0}`;
      html = `<button class="ascend-btn" id="ascendBtn" type="button" data-warp="${toQ ? 1 : 0}">${label}</button>`;
    } else if (v.phase === 'reveal' || v.phase === 'board') {
      key = `p${v.phase}`;
      html = `<div class="cta-pill">${last && v.phase === 'reveal' ? 'final standings' : v.phase === 'board' ? 'next prompt' : 'standings'} in <b data-count data-until="${v.phaseEndsAt}">${Math.max(0, Math.ceil((v.phaseEndsAt - now()) / 1000))}</b>s</div>`;
    }
    if (el.dataset.key !== key) {
      el.dataset.key = key;
      el.innerHTML = html;
      const b = $('#ascendBtn', el);
      if (b) b.onclick = () => ascend(b);
    }
    if (show) el.classList.add('show');
  }

  function ascend(b) {
    if (!b || b.classList.contains('pressed')) return;
    b.classList.add('pressed');
    if (b.dataset.warp === '1') SS.sfx.ascend(); else SS.sfx.whoosh();
    control('next').then((r) => { if (!r && document.body.contains(b)) b.classList.remove('pressed'); });
  }

  // Enter / Space presses ASCEND (when you're not typing somewhere)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.isContentEditable)) return;
    const b = $('#ascendBtn');
    if (b && b.closest('.bottom-cta.show')) { e.preventDefault(); ascend(b); }
  });

  function renderPlayerReveal(v) {
    const r = v.myResult;
    const scoreBefore = v.me ? v.me.score - (r ? r.points : 0) : 0;
    app.innerHTML = `
      <div class="screen reveal-screen">
        ${hud(v, scoreBefore)}
        <div class="reveal-prompt-chip"><span class="eyebrow">${promptLabel(v)}</span>${esc(v.promptForAll)}</div>
      </div>
      <div id="cardSlot"></div>
      <div id="reviewSlot"></div>
      <div class="bottom-cta" id="cta"></div>
      ${phaseBar(v)}`;
    paintCta(v, false);
    const none = !r || r.status === 'none';
    // no answer: the rocket just sits where it was; otherwise it flies from there
    if (none) later(() => showTierCard(v, r, scoreBefore), 700);
    else {
      scene = SS.world.launch({
        tier: r.status === 'ok' || r.accepted ? r.tier : 0,
        answer: r.answer,
        color: myColor(v),
        sfx: sceneSfx,
        onLand: () => showTierCard(v, r, scoreBefore),
      });
    }
    if (v.isHost) paintReview(v);
  }

  // o.prelim: my rocket landed before everyone answered (score not final yet)
  // o.upgrade: the final score arrives for a card that's already showing
  function showTierCard(v, r, scoreBefore, o = {}) {
    const slot = $('#cardSlot');
    if (!slot) return;
    // dropped into the Star Party after this round's clock ran out: just watching
    if (!r && v.live) {
      slot.innerHTML = `<div class="tier-card t3 spectate"><div class="tc-icon">${SS.tierIcon(3)}</div><div class="tc-name">JUST ARRIVED</div><div class="tc-blurb">You dropped in mid-round. You're in from the next prompt!</div></div>`;
      paintCta(v, true);
      return;
    }
    const none = !r || r.status === 'none';
    const tier = none ? 0 : r.tier;
    const t = T[tier];
    const offChart = !none && r.status === 'unknown' && !r.accepted;
    const name = none ? 'NO LAUNCH' : t.name;
    const blurb = none ? 'The countdown ran out before you launched.'
      : offChart ? "Not on our star charts. The host can still approve it."
        : r.accepted ? 'Approved by mission control!' : t.blurb;
    const chips = [];
    if (!none && r.tier > 0 && r.dupes > 0) chips.push(`<span class="x-chip warn">${r.dupes} other${r.dupes > 1 ? 's' : ''} said it too · ${r.base} → ${Math.round(r.base / (1 + 0.5 * r.dupes))}</span>`);
    if (!none && r.lone) chips.push(`<span class="x-chip cool">Only one in the room +${r.lone}</span>`);
    if (SS.boost && !none && r.boost) chips.push(SS.boost.chip(r));
    if (!none && r.streakBonus) chips.push(`<span class="x-chip hot">🔥 ${r.streak} rare in a row +${r.streakBonus}</span>`);
    if (o.prelim && v.liveCount > 1) chips.push('<span class="x-chip">final score when the crew lands</span>');
    if (SS.modes && !o.prelim) chips.push(...SS.modes.chips(v, r));
    const pts = o.prelim ? `+${r.points}<span class="base"> base</span>` : `+${none ? 0 : r.points}`;
    slot.innerHTML = `<div class="tier-card t${tier} ${o.upgrade ? 'upgraded' : ''}">
      ${tier >= 5 ? `<div class="tc-tag">${tier === SS.MAXT ? 'ONE IN A MILLION' : 'RARE SIGNAL'}</div>` : `<div class="tc-icon">${SS.tierIcon(tier)}</div>`}
      <div class="tc-name">${name}</div>
      ${none ? '' : `<div class="tc-answer">“${esc(r.answer)}”</div>`}
      <div class="tc-pts"><span class="plus">${pts} PTS</span> · <span class="dist">${none ? '0 km' : t.dist}</span></div>
      <div class="tc-blurb">${blurb}</div>
      ${chips.length ? `<div class="tc-extras">${chips.join('')}</div>` : ''}
    </div>`;
    if (!o.prelim && v.me && v.phase !== 'question') countUp($('#hudScore'), scoreBefore, v.me.score, 900);
    paintCta(v, true);
    recordTier(v, tier);
    if (o.upgrade) { SS.sfx.lock(); return; }
    SS.sfx.reveal(tier);
    const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    if (tier === 6) { SS.fx.burst(cx, cy, { count: 130, speed: 950 }); later(() => SS.fx.burst(cx, cy, { count: 60, speed: 700 }), 350); }
    else if (tier === 5) SS.fx.burst(cx, cy, { count: 55, speed: 650, colors: ['#b388ff', '#e5d9ff', '#4fd8ff'], shape: 'star' });
    else if (tier === 4) SS.fx.burst(cx, cy, { count: 24, speed: 480, colors: ['#f5e6a8', '#ffffff'], shape: 'star' });
  }

  function acceptButtons(root) {
    $$('[data-acc]', root).forEach((b) => {
      b.onclick = async () => {
        b.disabled = true;
        try { await api('accept', { ...creds(), answer: b.dataset.acc, accept: b.dataset.on === '1' }); SS.sfx.lock(); }
        catch (e) { toast(e.message); b.disabled = false; }
      };
    });
  }

  function paintReview(v) {
    const slot = $('#reviewSlot');
    if (!slot) return;
    const unk = (v.groups || []).filter((g) => g.status === 'unknown');
    if (!unk.length) { slot.innerHTML = ''; return; }
    slot.innerHTML = `<div class="panel review">
      <h3>OFF-CHART ANSWERS · YOUR CALL</h3>
      ${unk.map((g) => `<div class="review-row">
        <div style="min-width:0"><div class="ans">“${esc(g.answer)}”</div><div class="who">${esc(g.players.map((p) => p.name).join(', '))}</div></div>
        ${g.accepted
          ? `<button class="btn btn-ghost btn-sm" type="button" data-acc="${esc(g.answer)}" data-on="0">Undo</button>`
          : `<button class="btn btn-mint btn-sm" type="button" data-acc="${esc(g.answer)}" data-on="1">Approve ✓</button>`}
      </div>`).join('')}
    </div>`;
    acceptButtons(slot);
  }

  function renderScreenReveal(v) {
    app.innerHTML = `
      <canvas class="launch-canvas" id="launch"></canvas>
      <div class="screen reveal-screen">
        ${topBar(v, '<button class="btn btn-indigo btn-sm" id="nextBtn" type="button">Next ▶</button>')}
        <div class="reveal-prompt-chip"><span class="eyebrow">${promptLabel(v)}</span>${esc(v.promptForAll)}</div>
      </div>
      <div id="bdSlot"></div>
      ${phaseBar(v)}`;
    $('#nextBtn').onclick = () => control('next');
    scene = SS.Launch.multi($('#launch'), v.results, {
      reserveRight: window.innerWidth > 860,
      sfx: sceneSfx,
      onDone: () => paintBreakdown(V && V.phase === 'reveal' ? V : v, true),
    });
  }

  function paintBreakdown(v, first) {
    const slot = $('#bdSlot');
    if (!slot) return;
    const groups = v.groups || [];
    const rows = groups.map((g, i) => {
      const off = g.status === 'unknown' && !g.accepted;
      const pts = off ? 0 : Math.round(T[g.tier].points / (1 + 0.5 * (g.players.length - 1)));
      const btn = g.status === 'unknown'
        ? (g.accepted
          ? `<button class="btn btn-ghost btn-sm" type="button" data-acc="${esc(g.answer)}" data-on="0">Undo</button>`
          : `<button class="btn btn-mint btn-sm" type="button" data-acc="${esc(g.answer)}" data-on="1">Approve</button>`)
        : '';
      return `<div class="bd-row t${g.tier}" style="${first ? `animation-delay:${i * 0.07}s` : 'animation:none'}">
        <span class="bar"></span>
        <div style="min-width:0"><div class="bd-ans">${esc(g.answer)}</div><div class="bd-who">${esc(g.players.map((p) => p.name).join(', '))}</div></div>
        <div><div class="bd-tier">${off ? 'OFF-CHART' : T[g.tier].name}</div><div class="bd-pts">+${pts}</div>${btn}</div>
      </div>`;
    }).join('');
    const missing = (v.results || []).filter((r) => r.status === 'none').map((r) => r.name);
    slot.innerHTML = `<aside class="panel breakdown" style="${first ? '' : 'animation:none'}">
      <h3>FLIGHT REPORT</h3>
      ${rows || '<div class="bd-none">Nobody launched this round.</div>'}
      ${missing.length ? `<div class="bd-none">No answer: ${esc(missing.join(', '))}</div>` : ''}
    </aside>`;
    acceptButtons(slot);
  }

  function updateReveal(v) {
    if ($('#reviewSlot')) paintReview(v);
    if ($('.breakdown')) paintBreakdown(v, false);
    const bar = $('[data-bar]');
    if (bar && v.phaseEndsAt && Number(bar.dataset.until) !== v.phaseEndsAt) bar.dataset.until = v.phaseEndsAt;
  }

  /* ======================================================= LEADERBOARD */
  function renderBoard(v) {
    const lb = v.leaderboard || [];
    const big = v.isScreen;
    if (v.myResult) recordTier(v, v.myResult.status === 'none' ? 0 : v.myResult.tier);
    const meRow = v.me ? lb.find((x) => x.pid === v.me.pid) : null;
    const shown = lb.slice(0, big ? 8 : 5);
    if (meRow && !shown.includes(meRow)) shown.push(meRow);

    let myRank = '';
    if (meRow) {
      const ahead = lb[meRow.rank - 2];
      const msg = meRow.rank === 1
        ? (lb[1] ? (lb[0].score === lb[1].score ? `Tied with ${lb[1].name}` : `${lb[0].score - lb[1].score} pts ahead of ${lb[1].name}`) : 'Flying solo. Beat your own record!')
        : `${ahead.score - meRow.score} pts behind ${ahead.name}`;
      const moved = meRow.prevRank && meRow.prevRank !== meRow.rank
        ? `<span class="lb-move ${meRow.prevRank > meRow.rank ? 'up' : 'down'}">${meRow.prevRank > meRow.rank ? `▲ up ${meRow.prevRank - meRow.rank}` : `▼ down ${meRow.rank - meRow.prevRank}`}</span>` : '';
      myRank = `<div class="panel my-rank fade-up">
        <div class="rank-num">#${meRow.rank}</div>
        <div class="rank-text"><b>${meRow.gained ? `+${meRow.gained} this round` : 'No points this round'} ${moved}</b><span>${esc(msg)}</span></div>
      </div>`;
    }

    app.innerHTML = `
    <div class="screen board-screen ${big ? 'big' : ''}">
      ${big ? topBar(v, '<span></span>') : hud(v)}
      <main class="board">
        <div class="eyebrow">${v.live ? `After round ${v.liveNo}` : `After prompt ${v.idx + 1} of ${v.total}`}</div>
        <h2>Leaderboard</h2>
        ${myRank}
        <ol class="lb" id="lb"></ol>
        ${v.isHost ? '<div class="bottom-cta inline" id="cta"></div>' : `<div class="next-note">Next prompt in <span data-count data-until="${v.phaseEndsAt}">${Math.max(0, Math.ceil((v.phaseEndsAt - now()) / 1000))}</span>s</div>`}
        ${big ? '' : crowdReport(v)}
      </main>
      ${phaseBar(v)}
    </div>`;
    if (v.isHost) { paintCta(v, false); later(() => paintCta(v, true), 900); }
    buildLeaderboard($('#lb'), shown, v);
    SS.sfx.whoosh();
    if (v.live && SS.profile) SS.profile.recordLiveRound(v);
    const bk = $('#crowdBook');
    if (bk) bk.onclick = () => { SS.sfx.click(); openSheet('book', { book: v.bookNow, mine: v.myResult && v.myResult.answer }); };
  }

  function buildLeaderboard(ol, rows, v) {
    const rowH = parseFloat(getComputedStyle(ol).getPropertyValue('--row')) || 62;
    ol.style.height = `${rows.length * rowH}px`;
    const oldOrder = rows.slice().sort((a, b) => (a.prevRank || 999) - (b.prevRank || 999));
    const els = {};
    for (const r of rows) {
      const li = document.createElement('li');
      li.className = `lb-row c${r.color % 8} ${v.me && r.pid === v.me.pid ? 'me' : ''}`;
      li.innerHTML = `<span class="lb-rank">${r.prevRank || r.rank}</span>
        <span class="lb-name"><span class="dot"></span><span class="nm">${esc(r.name)}</span>${r.bot ? '<span class="bot-tag">CPU</span>' : ''}</span>
        <span class="lb-gain ${r.gained ? '' : 'zero'}">+${r.gained}${r.streak >= 2 ? `<span class="streak">🔥${r.streak}</span>` : ''}</span>
        <span class="lb-score">${r.score - r.gained}</span>`;
      ol.appendChild(li);
      els[r.pid] = li;
    }
    oldOrder.forEach((r, i) => { els[r.pid].style.transform = `translateY(${i * rowH}px)`; });
    later(() => {
      rows.forEach((r, i) => {
        const el = els[r.pid];
        el.style.transform = `translateY(${i * rowH}px)`;
        el.classList.add(`r${r.rank}`);
        el.querySelector('.lb-rank').textContent = r.rank;
        countUp(el.querySelector('.lb-score'), r.score - r.gained, r.score, 1000);
      });
      ol.classList.add('settled');
    }, 800);
  }

  /* ============================================================= FINAL */
  function flightChart(hist) {
    const W = 560, H = 236, left = 104, right = 18, base = 204, step = 29;
    const n = hist.length;
    const dx = n > 1 ? (W - left - right) / (n - 1) : 0;
    let s = `<svg class="flight-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Your flight log">`;
    for (let i = 1; i <= SS.MAXT; i++) {
      const y = base - i * step;
      s += `<line x1="${left - 8}" y1="${y}" x2="${W - right + 8}" y2="${y}" stroke="${T[i].color}" stroke-opacity=".28" stroke-dasharray="4 6"/>`;
      s += `<text x="${left - 14}" y="${y + 4}" text-anchor="end" font-size="14" fill="${T[i].color}">${T[i].name}</text>`;
    }
    s += `<line x1="${left - 8}" y1="${base}" x2="${W - right + 8}" y2="${base}" stroke="#3a4170" stroke-width="2"/>`;
    hist.forEach((h, i) => {
      const x = n > 1 ? left + i * dx : (left + W - right) / 2;
      const tier = h.status === 'none' ? 0 : h.tier;
      const y = base - tier * step;
      const c = T[tier].color;
      const dur = (0.5 + tier * 0.18).toFixed(2), begin = (0.3 + i * 0.18).toFixed(2);
      s += `<line x1="${x}" y1="${base}" x2="${x}" y2="${base}" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-opacity=".75"><animate attributeName="y2" from="${base}" to="${y}" dur="${dur}s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1" keyTimes="0;1"/></line>`;
      s += `<circle cx="${x}" cy="${base}" r="7" fill="${c}" style="filter:drop-shadow(0 0 6px ${c})"><animate attributeName="cy" from="${base}" to="${y}" dur="${dur}s" begin="${begin}s" fill="freeze" calcMode="spline" keySplines=".2 .8 .3 1" keyTimes="0;1"/></circle>`;
      s += `<text x="${x}" y="${base + 20}" text-anchor="middle" font-size="15" fill="#8790bd">${i + 1}</text>`;
    });
    return s + '</svg>';
  }

  function shareText(v, meRow, total) {
    const h = v.history || [];
    const s = v.settings || {};
    const label = v.day ? `Daily #${v.day}`
      : s.kind === 'unlimited' ? `Unlimited · ${h.length} rounds`
        : s.kind === 'pack' && s.pack ? `${SS.PACKS && SS.PACKS[s.pack] ? SS.PACKS[s.pack].name : 'Themed'} pack`
          : total > 1 ? 'Party' : 'Ascent';
    const top = h.reduce((m, x) => Math.max(m, x.status === 'none' ? 0 : x.tier | 0), 0);
    return [
      `STARSHOT ✦ ${label}`,
      `${v.me.score} pts${meRow && total > 1 ? ` · #${meRow.rank} of ${total}` : ''}${top ? ` · peak: ${T[top].name.toLowerCase()} ${T[top].emoji}` : ''}`,
      h.map((x) => (x.status === 'none' ? '⬛' : T[x.tier].emoji)).join(''),
      'rare answers fly higher',
    ].join('\n');
  }

  // phones: the share sheet. Everywhere else (or if it's dismissed with an error): copy it.
  async function shareResult(v, meRow, total) {
    const text = shareText(v, meRow, total);
    if (navigator.share && window.matchMedia && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: 'STARSHOT', text, url: location.origin }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    const ok = await copyText(`${text}\n${location.origin}`);
    toast(ok ? 'Result copied! Paste it anywhere.' : "Couldn't copy. Try a screenshot instead.");
  }

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (__) { ok = false; }
      ta.remove();
      return ok;
    }
  }

  function renderFinal(v) {
    if (v.me) stats.record(`${v.code}:${v.round}`, v.me.score);
    if (v.me && SS.profile) SS.profile.recordGame(v);
    const lb = v.leaderboard || [];
    const big = v.isScreen;
    const meRow = v.me ? lb.find((x) => x.pid === v.me.pid) : null;
    const slots = [['p2', lb[1], 2], ['p1', lb[0], 1], ['p3', lb[2], 3]];
    const podium = `<div class="podium">${slots.map(([cls, p, n]) => `
      <div class="pod ${cls} ${p ? '' : 'empty'}" data-n="${n}">
        <div class="pod-top">${p ? `${SS.rocketSVG(pc(p.color), false, 'pod-medal')}<div class="pod-name">${esc(p.name)}</div><div class="pod-score">${p.score} pts</div>` : ''}</div>
        <div class="pod-block">${n}</div>
      </div>`).join('')}</div>`;

    const legend = `<div class="legend">${[6, 5, 4, 3, 2, 1, 0].map((i) => `<div class="legend-row t${i}"><span class="tier-dot"></span><span class="nm">${T[i].name}</span><span>${esc(T[i].blurb)}</span><span class="pt">${T[i].points}</span></div>`).join('')}</div>`;

    const rankList = `<div class="rank-list">${lb.map((r) => `<div class="rank-row ${meRow && r.pid === meRow.pid ? 'me' : ''}"><span class="r">#${r.rank}</span><span>${esc(r.name)}</span><span class="s">${r.score}</span></div>`).join('')}</div>`;

    let mine = '';
    if (v.me && v.history) {
      const beat = meRow && lb.length > 1 ? Math.round(((lb.length - meRow.rank) / (lb.length - 1)) * 100) : null;
      mine = `<div class="panel final-card">
        <h3>YOUR MISSION</h3>
        <div class="big-score"><span class="n" id="finalScore">0</span><span class="s">pts${meRow && lb.length > 1 ? ` · #${meRow.rank} of ${lb.length} · better than ${beat}% of the crew` : ''}</span></div>
        ${flightChart(v.history)}
        <div class="log">${v.history.map((h, i) => {
          const tier = h.status === 'none' ? 0 : h.tier;
          const drop = v.book && v.book[i] && SS.bookDrop;
          return `<div class="log-item${drop ? ' has-drop' : ''}"><div class="log-row t${tier}"${drop ? ` role="button" tabindex="0" aria-expanded="false" data-drop="${i}" title="See every answer"` : ''}><span class="n">${i + 1}</span><div style="min-width:0"><div class="q">${esc(h.prompt)}</div><div class="a">${h.status === 'none' ? '—' : esc(h.answer)}${h.boost ? ' <span class="boost-tag">2×</span>' : ''}</div></div><div><div class="t">${h.status === 'none' ? 'NO LAUNCH' : (h.status === 'unknown' && tier === 0 ? 'OFF-CHART' : T[tier].name)}</div><div class="p">+${h.points}</div></div>${drop ? '<span class="drop-chev" aria-hidden="true"></span>' : ''}</div>${drop ? `<div class="log-drop" id="drop${i}" hidden></div>` : ''}</div>`;
        }).join('')}</div>
        <div class="btn-row"><button class="btn btn-launch" id="copyBtn" type="button">Share result ↗</button></div>
      </div>`;
    }

    // flying solo: no podium of one, no crew list. Just your mission and a way to fly again.
    const solo = isSolo(v);
    const head = SS.modes ? SS.modes.finalHead(v) : null;
    const againLabel = (SS.modes && SS.modes.againLabel(v)) || 'Fly again ▲';
    const hostActions = solo
      ? `<button class="btn btn-launch btn-big" id="flyAgainBtn" type="button">${esc(againLabel)}</button>`
      + '<button class="btn btn-ghost" id="menuHomeBtn" type="button">Main menu</button>'
      : v.isHost
        ? '<button class="btn btn-indigo btn-big" id="againBtn" type="button">Play again ▶</button><button class="btn btn-ghost" id="closeBtn" type="button">Close room</button>'
        : '<button class="btn btn-ghost" id="leaveBtn" type="button">Leave</button>';

    app.innerHTML = `
    <div class="screen final-screen ${solo ? 'solo' : ''}">
      ${big ? topBar(v, '<span></span>') : ''}
      <div class="final-head">
        <div class="eyebrow">${head ? esc(head.eyebrow) : `${v.day ? `Daily #${v.day} · ` : ''}${solo ? 'Ascent complete' : 'Mission complete'}`}</div>
        <h1>${head && solo ? esc(head.title) : solo ? 'Mission report' : 'Final standings'}</h1>
      </div>
      ${solo ? '' : podium}
      <div class="final-grid ${mine ? '' : 'single'}">
        ${mine}
        <div class="panel final-card">
          ${solo ? '' : `<h3>CREW RANKINGS</h3>${rankList}`}
          <h3 style="margin-top:6px">ALTITUDE GUIDE</h3>
          ${legend}
        </div>
      </div>
      <div class="final-actions">${hostActions}</div>
    </div>`;

    if (solo) {
      later(() => {
        SS.sfx.fanfare();
        const el = $('#finalScore');
        const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0 };
        SS.fx.burst(r.left + r.width / 2, r.top + 30, { count: 90, speed: 800 });
      }, 900);
    } else {
      const pods = { 3: $('.pod.p3'), 2: $('.pod.p2'), 1: $('.pod.p1') };
      later(() => { pods[3].classList.add('show'); if (lb[2]) SS.sfx.whoosh(); }, 500);
      later(() => { pods[2].classList.add('show'); if (lb[1]) SS.sfx.whoosh(); SS.sfx.drum(); }, 1500);
      later(() => {
        pods[1].classList.add('show');
        SS.sfx.fanfare();
        const r = pods[1].getBoundingClientRect();
        SS.fx.burst(r.left + r.width / 2, r.top + 40, { count: 120, speed: 900 });
        SS.fx.rain({ count: 140 });
      }, 2700);
    }
    if (v.me) countUp($('#finalScore'), 0, v.me.score, 1600);
    const fa = $('#flyAgainBtn');
    if (fa) fa.onclick = async () => { fa.disabled = true; await control('close'); flyAgain(v); };
    const mh = $('#menuHomeBtn');
    if (mh) mh.onclick = async () => { SS.sfx.click(); await control('close'); leaveLocal(''); };

    $$('[data-drop]').forEach((row) => {
      const i = Number(row.dataset.drop);
      const toggle = () => { SS.sfx.click(); SS.bookDrop.toggle(row, $('#drop' + i), v.book[i], v.history[i] && v.history[i].status !== 'none' ? v.history[i].answer : ''); };
      row.onclick = toggle;
      row.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
    });
    const cb = $('#copyBtn');
    if (cb) cb.onclick = () => shareResult(v, meRow, lb.length);
    const ag = $('#againBtn');
    if (ag) ag.onclick = () => { SS.sfx.click(); control('again'); };
    const cl = $('#closeBtn');
    if (cl) cl.onclick = async () => { await control('close'); leaveLocal('Room closed.'); };
    const lv = $('#leaveBtn');
    if (lv) lv.onclick = async () => { try { await api('leave', creds()); } catch (_) { /* gone */ } leaveLocal('Thanks for flying!'); };
  }

  /* ============================================================== TICK */
  function tick() {
    const t = now();
    const ready = $('#ready');
    if (ready && !ready.classList.contains('go')) {
      const left = Number(ready.dataset.readyAt) - t;
      if (left <= 0) { ready.classList.add('go'); onReady(); }
      else {
        const s = String(Math.min(3, Math.ceil(left / 1000)));
        const c = $('#readyCount');
        if (c && c.textContent !== s) { c.textContent = s; SS.sfx.pip(Number(s)); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
      }
    }
    for (const el of $$('[data-ring]')) {
      const until = Number(el.dataset.until), total = Number(el.dataset.total), max = Number(el.dataset.max) || 99;
      const left = Math.max(0, until - t);
      el.style.setProperty('--p', total ? Math.min(1, left / total) : 0);
      const secs = Math.min(max, Math.ceil(left / 1000));
      const num = el.querySelector('.ring-num');
      if (num && num.textContent !== String(secs)) {
        num.textContent = secs;
        if (secs <= 5 && secs > 0 && (!ready || ready.classList.contains('go'))) SS.sfx.tick(secs);
      }
      el.classList.toggle('urgent', secs <= 5);
    }
    for (const el of $$('[data-bar]')) {
      const until = Number(el.dataset.until), total = Number(el.dataset.total);
      el.style.setProperty('--p', total ? Math.max(0, Math.min(1, (until - t) / total)) : 0);
      if (el.dataset.timer != null) el.parentElement.classList.toggle('urgent', until - t < 5000);
    }
    for (const el of $$('[data-count]')) {
      const s = String(Math.max(0, Math.ceil((Number(el.dataset.until) - t) / 1000)));
      if (el.textContent !== s) el.textContent = s;
    }
    requestAnimationFrame(tick);
  }

  /* ======================================================= FEATURE API */
  // what the feature files (settings, profile, star party, …) can use
  SS.ui = {
    $, $$, esc, toast, openSheet, closeSheet, tile, section, ICON, api, control, later, now, countUp, shake,
    creds: () => creds(), state: () => V, session: () => session,
    startAscent, flyAgain, showHome, showParty, showCreate, leaveLocal, joinRoom,
    toggleMute() { muteBtn.onclick(); paintMute(); },
    // join a room the server just put me in ({ code, pid, token })
    enterRoom(r) {
      closeSheet();
      session = { code: r.code, pid: r.pid, token: r.token };
      store.set(session);
      history.replaceState(null, '', '/');
      connect();
    },
    // a new skin/colour: redraw the rocket icons that are on screen right now
    repaintRocket() {
      $$('.alt-rocket-svg').forEach((el) => { el.outerHTML = SS.rocketSVG(homeColor(), true, 'alt-rocket-svg', SS.skin); });
    },
    homeColor: () => homeColor(),
  };

  /* ============================================================== BOOT */
  paintMute();
  requestAnimationFrame(tick);
  if (session && session.code) {
    app.innerHTML = '<div class="screen lobby-player"><div class="waiting-text">Reconnecting to your game<span class="dots"></span></div></div>';
    connect();
  } else {
    showHome();
  }
})();
