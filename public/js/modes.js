/* STARSHOT — more ways to fly solo.
   Daily Challenge: the same 7 prompts for everyone today, with a day streak.
   Unlimited: endless prompts on 3 fuel cells. Below Low Orbit burns a cell, Deep Space refuels.
   Packs: a run of prompts from one theme (food, geography, science, ...).
   The title screen gets a row of mode buttons; the in-game labels come from SS.modes. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  SS.sheets = SS.sheets || {};
  SS.menuTiles = SS.menuTiles || [];
  SS.homeSlots = SS.homeSlots || [];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ICO = {
    daily: '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><rect x="2" y="4" width="20" height="18" fill="#1b2547" stroke="#6ee7b7" stroke-width="1.6"/><rect x="2.8" y="4.8" width="18.4" height="4.4" fill="#ff5e7a"/><g fill="#eef1ff"><rect x="6" y="2" width="2" height="5"/><rect x="16" y="2" width="2" height="5"/></g><g fill="#5b6392"><rect x="5" y="11.5" width="3" height="3"/><rect x="10.5" y="11.5" width="3" height="3"/><rect x="5" y="16.5" width="3" height="3"/><rect x="10.5" y="16.5" width="3" height="3"/><rect x="16" y="16.5" width="3" height="3"/></g><rect x="16" y="11.5" width="3" height="3" fill="#ffd36e"/></svg>',
    fuel: '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><rect x="4" y="6" width="15" height="16" fill="#ff8a4c"/><rect x="4" y="6" width="15" height="2" fill="#ffd36e"/><rect x="8" y="2" width="7" height="2.4" fill="#dfe5f7"/><rect x="8" y="2" width="2" height="5" fill="#dfe5f7"/><rect x="13" y="2" width="2" height="5" fill="#dfe5f7"/><rect x="19" y="9" width="3" height="2" fill="#dfe5f7"/><rect x="20.5" y="9" width="1.5" height="5" fill="#dfe5f7"/><path d="M12.5 10 8.5 15.5h3l-1 4.5 4.5-6h-3l1-4z" fill="#1b2547"/></svg>',
    packs: '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><rect x="7" y="2" width="14" height="16" fill="#3a2a78" stroke="#b388ff" stroke-width="1.4"/><rect x="4.5" y="4.5" width="14" height="16" fill="#26306a" stroke="#4fd8ff" stroke-width="1.4"/><rect x="2" y="7" width="14" height="15" fill="#1b2547" stroke="#ffd36e" stroke-width="1.6"/><g fill="#ff8a4c"><rect x="7.5" y="10.5" width="3" height="3"/><rect x="6" y="13.5" width="6" height="2"/><rect x="8" y="15.5" width="2" height="3"/></g></svg>',
  };
  SS.ICONS = Object.assign(SS.ICONS || {}, ICO);

  /* --------------------------------------------- today's number + packs */
  let META = null;
  const metaReady = fetch('/api/meta').then((r) => r.json()).then((m) => {
    META = m;
    SS.PACKS = m.packs;
    const row = document.getElementById('modeRow');
    if (row) { row.outerHTML = rowHTML(); wireRow(); }
    return m;
  }).catch(() => null);
  const prof = () => (SS.profile ? SS.profile.get() : null);

  /* ---------------------------------------------------- title screen row */
  function rowHTML() {
    const p = prof();
    const day = META ? META.day : null;
    const done = p && day != null && p.daily && p.daily.scores ? p.daily.scores[day] : undefined;
    const streak = p && p.daily ? p.daily.cur : 0;
    const dailySub = done != null ? `✓ ${done} pts` : streak ? `🔥 ${streak}-day streak` : "today's 7";
    const unlSub = p && p.maxUnlimited ? `best: round ${p.maxUnlimited}` : '3 fuel cells';
    const nPacks = META ? Object.keys(META.packs).length : 7;
    return `<div class="mode-row" id="modeRow">
      <button type="button" class="mode-btn daily ${done != null ? 'done' : ''}" id="modeDaily"><span class="mb-ico">${ICO.daily}</span><span class="mb-t"><span class="mb-name">Daily${day != null ? ` #${day}` : ''}</span><span class="mb-sub">${esc(dailySub)}</span></span></button>
      <button type="button" class="mode-btn unl" id="modeUnl"><span class="mb-ico">${ICO.fuel}</span><span class="mb-t"><span class="mb-name">Unlimited</span><span class="mb-sub">${esc(unlSub)}</span></span></button>
      <button type="button" class="mode-btn packs" id="modePacks"><span class="mb-ico">${ICO.packs}</span><span class="mb-t"><span class="mb-name">Packs</span><span class="mb-sub">${nPacks} themes</span></span></button>
    </div>`;
  }
  function wireRow() {
    const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = () => { SS.sfx.click(); fn(); }; };
    on('modeDaily', daily);
    on('modeUnl', () => SS.ui.openSheet('unlimited'));
    on('modePacks', () => SS.ui.openSheet('packs'));
  }
  SS.homeSlots.push({ where: 'modes', html: rowHTML, wire: wireRow });

  /* --------------------------------------------------------- the modes */
  async function daily() {
    const m = META || (await metaReady);
    const p = prof();
    const done = m && p && p.daily && p.daily.scores ? p.daily.scores[m.day] : undefined;
    if (done != null) return SS.ui.openSheet('dailydone', { day: m.day, score: done });
    return SS.ui.startAscent({ kind: 'daily', set: 'daily' });
  }
  const unlimited = () => SS.ui.startAscent({ kind: 'unlimited', count: 7 });
  const pack = (id) => SS.ui.startAscent({ kind: 'pack', pack: id });

  SS.menuTiles.push(
    { where: 'play', id: 'tDaily', ico: ICO.daily, label: () => (META ? `Daily Challenge #${META.day}` : 'Daily Challenge'), run: daily },
    { where: 'play', id: 'tUnl', ico: ICO.fuel, label: 'Unlimited', run: () => SS.ui.openSheet('unlimited') },
    { where: 'play', id: 'tPacks', ico: ICO.packs, label: 'Themed packs', run: () => SS.ui.openSheet('packs') },
    // in an Unlimited run: stop here and see the report (instead of quitting with nothing)
    {
      where: 'pause', id: 'tEndRun', ico: ICO.fuel, label: 'End run · see report',
      when: () => { const v = SS.ui && SS.ui.state(); return !!(v && v.fuel != null && v.isHost && v.phase !== 'final' && v.phase !== 'lobby'); },
      run: async () => { SS.ui.closeSheet(); await SS.ui.control('end'); },
    },
  );

  /* ------------------------------------------------------------- sheets */
  SS.sheets.dailydone = ({ arg }) => {
    const p = prof();
    const d = p ? p.daily : { cur: 0, best: 0 };
    return {
      title: `Daily #${arg.day}`,
      body: `<div class="dd-card">
          <div class="dd-ico">${ICO.daily}</div>
          <div class="dd-score">${arg.score}<small> pts</small></div>
          <div class="dd-line">You already flew today's Daily Challenge.</div>
          <div class="dd-streak">🔥 ${d.cur}-day streak · best ${d.best}</div>
          <div class="dd-line dim">A new set of 7 lands at midnight (UTC).</div>
        </div>
        <div class="btn-row dd-btns">
          <button class="btn btn-launch" id="ddAscent" type="button">Begin an ascent ▲</button>
          <button class="btn btn-ghost" id="ddPractice" type="button">Fly the Daily again</button>
        </div>`,
      wire(root) {
        root.querySelector('#ddAscent').onclick = () => SS.ui.startAscent();
        root.querySelector('#ddPractice').onclick = () => SS.ui.startAscent({ kind: 'daily', set: 'daily' });
      },
    };
  };

  SS.sheets.unlimited = () => {
    const p = prof();
    const best = p && p.maxUnlimited ? p.maxUnlimited : 0;
    const sec = META ? META.unlimited.seconds : 20;
    return {
      title: 'Unlimited',
      body: `<div class="unl-card">
          <div class="unl-cells">${cellsHTML(3, 3, 0, true)}</div>
          <ul class="unl-rules">
            <li><b>Endless prompts</b>, ${sec} seconds each. Fly as far as your fuel lasts.</li>
            <li><b class="burn">Below Low Orbit</b> (or no answer) burns a fuel cell.</li>
            <li><b class="refuel">Deep Space or Supernova</b> refuels one.</li>
            <li>Out of fuel ends the run.</li>
          </ul>
          ${best ? `<div class="unl-best">Your best: <b>round ${best}</b></div>` : ''}
        </div>
        <button class="btn btn-launch btn-big btn-block" id="unlGo" type="button">Fuel up & launch ▲</button>`,
      wire(root) { root.querySelector('#unlGo').onclick = unlimited; },
    };
  };

  SS.sheets.packs = () => {
    const packs = META ? META.packs : {};
    const p = prof();
    return {
      title: 'Themed packs',
      wide: true,
      body: `<p class="sheet-lead">Seven prompts from one topic. Know your stuff? Prove it.</p>
        <div class="pack-grid">${Object.entries(packs).map(([id, k]) => {
          const best = p && p.best ? p.best['pack:' + id] : 0;
          const played = p && p.packs && p.packs.includes(id);
          return `<button type="button" class="pack-card" data-pack="${esc(id)}">
            <span class="pk-emoji">${k.emoji}</span>
            <span class="pk-name">${esc(k.name)}</span>
            <span class="pk-sub">${k.count} prompts${best ? ` · best ${best}` : ''}</span>
            ${played ? '<span class="pk-done">✓</span>' : ''}
          </button>`;
        }).join('') || '<div class="pf-empty">Packs are loading…</div>'}</div>`,
      wire(root) { root.querySelectorAll('[data-pack]').forEach((b) => { b.onclick = () => pack(b.dataset.pack); }); },
    };
  };

  /* -------------------------------------------- in-game labels (app.js) */
  function cellsHTML(fuel, max, delta, big) {
    let h = '';
    for (let i = 0; i < max; i++) {
      const full = i < fuel;
      const anim = delta < 0 && i === fuel ? 'burnt' : delta > 0 && i === fuel - 1 ? 'filled' : '';
      h += `<i class="cell ${full ? 'full' : ''} ${anim}"></i>`;
    }
    return `<span class="cells ${big ? 'big' : ''}" aria-label="${fuel} of ${max} fuel cells">${h}</span>`;
  }
  const kind = (v) => (v.settings && v.settings.kind) || 'ascent';

  SS.modes = {
    ICO,
    // the eyebrow over the prompt ("Prompt 3 of 7" otherwise)
    label(v) {
      if (v.live) return null;
      if (v.fuel != null) return `Unlimited · round ${v.idx + 1}`;
      if (kind(v) === 'pack' && v.pack) return `${v.pack.emoji} ${v.pack.name} · ${v.idx + 1} of ${v.total}`;
      if (kind(v) === 'daily' && v.day) return `Daily #${v.day} · prompt ${v.idx + 1} of ${v.total}`;
      return null;
    },
    // the HUD's middle: fuel cells instead of prompt pips in Unlimited
    pips(v) {
      if (v.fuel == null || v.live) return null;
      const delta = v.phase === 'reveal' || v.phase === 'final' ? v.fuelDelta || 0 : 0;
      return `<div class="pips-wrap fuel-wrap" data-k="${v.fuel}:${delta}:${v.idx}">${cellsHTML(v.fuel, v.fuelMax || 3, delta)}<div class="pips-label">ROUND ${Math.max(1, v.idx + 1)}</div></div>`;
    },
    // the reveal arrives while my rocket is still flying: burn or fill the cell in the HUD now
    refreshHud(v) {
      const el = document.querySelector('.fuel-wrap');
      const html = SS.modes.pips(v);
      if (!el || !html) return;
      const k = /data-k="([^"]*)"/.exec(html)[1];
      if (el.dataset.k !== k) el.outerHTML = html;
    },
    isLast(v) { return v.fuel != null ? v.fuel <= 0 : null; },
    // extra chips on the result card
    chips(v, r) {
      if (v.fuel == null || v.phase === 'question') return [];
      if (v.fuel <= 0) return ['<span class="x-chip warn">⛽ OUT OF FUEL · run over</span>'];
      if (v.fuelDelta < 0) return [`<span class="x-chip warn">⛽ −1 fuel cell · ${v.fuel} left</span>`];
      if (v.fuelDelta > 0) return ['<span class="x-chip cool">⛽ Refuelled! +1 cell</span>'];
      if (r && r.tier >= 5) return ['<span class="x-chip cool">⛽ Tank already full</span>'];
      return [];
    },
    // the final screen's heading
    finalHead(v) {
      const n = v.history ? v.history.length : 0;
      if (v.fuel != null) return { eyebrow: `Unlimited · out of fuel after ${n} round${n === 1 ? '' : 's'}`, title: `${n} round${n === 1 ? '' : 's'} flown` };
      if (kind(v) === 'pack' && v.pack) return { eyebrow: `${v.pack.emoji} ${v.pack.name} pack · complete`, title: 'Mission report' };
      if (kind(v) === 'daily' && v.day) return { eyebrow: `Daily #${v.day} · come back tomorrow for a new set`, title: 'Daily report' };
      return null;
    },
    // what "Fly again" does after this kind of run
    againLabel(v) {
      if (kind(v) === 'daily') return 'Begin an ascent ▲';
      if (v.fuel != null) return 'Refuel & fly again ▲';
      if (kind(v) === 'pack' && v.pack) return `Another ${v.pack.name} run ▲`;
      return null;
    },
  };
})();
