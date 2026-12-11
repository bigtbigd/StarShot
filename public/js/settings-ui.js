/* STARSHOT — Settings and the Font Lab: sheets in the ☰ menu (also in the in-game pause menu). */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  SS.sheets = SS.sheets || {};
  SS.menuTiles = SS.menuTiles || [];

  const GEAR = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><g fill="#9fb3d9"><rect x="10" y="1" width="4" height="4"/><rect x="10" y="19" width="4" height="4"/><rect x="1" y="10" width="4" height="4"/><rect x="19" y="10" width="4" height="4"/><rect x="3.5" y="3.5" width="4" height="4"/><rect x="16.5" y="3.5" width="4" height="4"/><rect x="3.5" y="16.5" width="4" height="4"/><rect x="16.5" y="16.5" width="4" height="4"/></g><rect x="5" y="5" width="14" height="14" fill="#9fb3d9"/><rect x="9" y="9" width="6" height="6" fill="#1b2547"/><rect x="10" y="10" width="2" height="2" fill="#4fd8ff"/></svg>';
  const FONT_ICO = '<span class="aa-ico">Aa</span>';
  SS.ICONS = { ...(SS.ICONS || {}), gear: GEAR };

  SS.menuTiles.push(
    { where: 'more', id: 'tSettings', ico: GEAR, label: 'Settings', run: () => SS.ui.openSheet('settings') },
    { where: 'more', id: 'tFonts', ico: FONT_ICO, label: 'Font lab', run: () => SS.ui.openSheet('fonts') },
    { where: 'pause', id: 'tSettingsP', ico: GEAR, label: 'Settings', run: () => SS.ui.openSheet('settings') },
  );

  const P = () => SS.prefs.get();
  const seg = (key, opts, cur) => `<div class="seg set-seg" data-key="${key}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const toggle = (id, label, on) => `<label class="toggle set-toggle"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span class="knob"></span><span>${label}</span></label>`;

  function skinCards() {
    const p = P(), esc = SS.ui.esc;
    const color = SS.PLAYER_COLORS[p.color == null ? 0 : p.color];
    return Object.entries(SS.prefs.SKINS).map(([id, sk]) => {
      const lock = SS.profile ? SS.profile.skinLock(id) : null;
      return `<button type="button" class="skin-card ${p.skin === id ? 'on' : ''} ${lock ? 'locked' : ''}" data-skin="${id}">
        <span class="skin-art">${SS.rocketSVG(color, true, 'skin-rocket', sk)}</span>
        <span class="skin-name">${esc(sk.name)}</span>
        <span class="skin-lock">${lock ? `🔒 ${esc(lock)}` : p.skin === id ? 'equipped' : 'tap to equip'}</span>
      </button>`;
    }).join('');
  }

  /* ------------------------------------------------------------ settings */
  SS.sheets.settings = () => {
    const p = P(), ui = SS.ui;
    const th = SS.prefs.THEMES[p.theme] || SS.prefs.THEMES[SS.prefs.DEFAULT_THEME];
    const custom = Object.values(p.fonts).some(Boolean);
    const colors = SS.PLAYER_COLORS.map((c, i) => `<button type="button" class="swatch ${p.color === i ? 'on' : ''}" data-color="${i}" style="--c:${c}" aria-label="Colour ${i + 1}"></button>`).join('');
    return {
      title: 'Settings',
      wide: true,
      body: `
        ${ui.section('Look')}
        <button type="button" class="set-row link" id="sFonts"><span class="set-k">${FONT_ICO} Fonts</span><span class="set-v">${custom ? 'Custom mix' : ui.esc(th[0])} ▸</span></button>
        <div class="set-row"><span class="set-k">Motion</span>${seg('motion', [['full', 'Full'], ['calm', 'Calm']], p.motion)}</div>
        ${ui.section('Sound')}
        <div class="set-row">${toggle('sSfx', 'Sound effects', !SS.sfx.muted)}</div>
        <div class="set-row">${toggle('sMusic', 'Music', p.music !== false)}</div>
        <div class="set-row">${toggle('sVibe', 'Vibration on phones', p.vibrate !== false)}</div>
        ${ui.section('Your rocket')}
        <div class="set-row col"><span class="set-k">Colour <small>you get it in a room when nobody else has it</small></span>
          <div class="swatches">${colors}<button type="button" class="swatch auto ${p.color == null ? 'on' : ''}" data-color="" aria-label="Any colour">?</button></div></div>
        <div class="skins" id="skinGrid">${skinCards()}</div>
        ${ui.section('Pilot')}
        <div class="set-row"><span class="set-k">Name</span><input class="field set-name" id="sNameSet" maxlength="16" placeholder="Your name" value="${ui.esc(localStorage.getItem('starshot.name') || '')}" aria-label="Your name"></div>
        <button type="button" class="btn btn-ghost btn-sm set-reset" id="sReset">Reset settings</button>`,
      wire(root) {
        const $ = (s) => root.querySelector(s);
        $('#sFonts').onclick = () => { SS.sfx.click(); ui.openSheet('fonts'); };
        root.querySelectorAll('.set-seg button').forEach((b) => {
          b.onclick = () => {
            SS.sfx.click();
            const key = b.closest('.set-seg').dataset.key;
            SS.prefs.set({ [key]: b.dataset.v });
            b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          };
        });
        $('#sSfx').onchange = (e) => { if (e.target.checked === SS.sfx.muted) { ui.toggleMute(); } SS.sfx.click(); };
        $('#sMusic').onchange = (e) => {
          SS.prefs.set({ music: e.target.checked });
          if (!e.target.checked) SS.sfx.music.stop();
          SS.sfx.click();
        };
        $('#sVibe').onchange = (e) => { SS.prefs.set({ vibrate: e.target.checked }); SS.prefs.buzz(40); SS.sfx.click(); };
        const paintSkins = () => { $('#skinGrid').innerHTML = skinCards(); wireSkins(); };
        root.querySelectorAll('.swatch').forEach((b) => {
          b.onclick = () => {
            SS.sfx.click();
            SS.prefs.set({ color: b.dataset.color === '' ? null : Number(b.dataset.color) });
            root.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('on', x === b));
            paintSkins();
          };
        });
        function wireSkins() {
          root.querySelectorAll('.skin-card').forEach((b) => {
            b.onclick = () => {
              const lock = SS.profile ? SS.profile.skinLock(b.dataset.skin) : null;
              if (lock) { SS.sfx.error(); ui.toast(`Locked: ${lock}`); return; }
              SS.sfx.blip();
              SS.prefs.set({ skin: b.dataset.skin });
              paintSkins();
              ui.repaintRocket();
            };
          });
        }
        wireSkins();
        $('#sNameSet').onchange = (e) => {
          const n = e.target.value.trim().slice(0, 16);
          if (n) localStorage.setItem('starshot.name', n); else localStorage.removeItem('starshot.name');
          ui.toast(n ? `You're ${n} now. New rooms use it.` : 'Name cleared');
        };
        $('#sReset').onclick = () => { SS.sfx.click(); SS.prefs.reset(); ui.openSheet('settings'); ui.toast('Settings reset'); };
      },
    };
  };

  /* ------------------------------------------------------------ font lab */
  SS.sheets.fonts = () => {
    const p = P(), ui = SS.ui, F = SS.prefs.FONTS, TH = SS.prefs.THEMES;
    const custom = Object.values(p.fonts).some(Boolean);
    // load every theme's fonts so each card previews for real
    for (const t of Object.values(TH)) [t[1], t[2], t[3]].forEach(SS.prefs.ensureFont);
    const fam = (id) => SS.prefs.stack(id, 'display').replace(/"/g, "'");
    const cards = Object.entries(TH).map(([id, t]) => `
      <button type="button" class="ft-card ${p.theme === id && !custom ? 'on' : ''}" data-theme="${id}">
        <span class="ft-logo" style="font-family:${fam(t[1])}">STAR<b>SHOT</b></span>
        <span class="ft-btn" style="font-family:${fam(t[2])}">▲ BEGIN ASCENT</span>
        <span class="ft-q" style="font-family:${fam(t[3])}">Name a fruit</span>
        <span class="ft-name">${ui.esc(t[0])}${id === SS.prefs.DEFAULT_THEME ? ' <i>default</i>' : ''}</span>
        <span class="ft-vibe">${ui.esc(t[4])}</span>
      </button>`).join('');
    const groups = [...new Set(Object.values(F).map((f) => f[2]))];
    const select = (slot, label) => {
      const themeFont = F[SS.prefs.fontFor(slot, { ...p, fonts: {} })][0];
      return `<label class="ft-pick"><span class="set-k">${label}</span><select class="field" data-slot="${slot}">
        <option value="">Style's choice · ${ui.esc(themeFont)}</option>
        ${groups.map((g) => `<optgroup label="${g}">${Object.entries(F).filter(([, f]) => f[2] === g).map(([fid, f]) => `<option value="${fid}" ${p.fonts[slot] === fid ? 'selected' : ''}>${ui.esc(f[0])}</option>`).join('')}</optgroup>`).join('')}
      </select></label>`;
    };
    return {
      title: 'Font lab',
      wide: true,
      back: 'settings',
      body: `
        <p class="ft-intro">Tap a style and the whole game switches. Every font is scaled to fit.</p>
        <div class="ft-grid">${cards}</div>
        ${ui.section('Mix your own')}
        <div class="ft-picks">${select('display', 'Titles & buttons')}${select('mono', 'Labels & numbers')}${select('prompt', 'Questions')}</div>
        <div class="ft-sample" aria-hidden="true">
          <div class="ft-s-logo">STAR<span class="shot">SHOT</span></div>
          <div class="ft-s-label">THE DAILY ASCENT · 7 PROMPTS</div>
          <div class="ft-s-q">Name a country in Africa</div>
        </div>`,
      wire(root) {
        root.querySelectorAll('.ft-card').forEach((b) => {
          b.onclick = () => {
            SS.sfx.blip();
            SS.prefs.set({ theme: b.dataset.theme, fonts: { display: null, mono: null, prompt: null } });
            root.querySelectorAll('.ft-card').forEach((x) => x.classList.toggle('on', x === b));
            root.querySelectorAll('.ft-pick select').forEach((s) => { s.value = ''; });
            refreshLabels(root);
          };
        });
        root.querySelectorAll('.ft-pick select').forEach((s) => {
          s.onchange = () => {
            SS.sfx.click();
            if (s.value) SS.prefs.ensureFont(s.value);
            SS.prefs.set({ fonts: { [s.dataset.slot]: s.value || null } });
            const any = Object.values(SS.prefs.get().fonts).some(Boolean);
            root.querySelectorAll('.ft-card').forEach((x) => x.classList.toggle('on', !any && x.dataset.theme === SS.prefs.get().theme));
          };
        });
      },
    };
  };
  // the "Style's choice · X" labels follow the theme
  function refreshLabels(root) {
    const p = SS.prefs.get(), F = SS.prefs.FONTS;
    root.querySelectorAll('.ft-pick select').forEach((s) => {
      s.options[0].textContent = `Style's choice · ${F[SS.prefs.fontFor(s.dataset.slot, { ...p, fonts: {} })][0]}`;
    });
  }
})();
