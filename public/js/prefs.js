/* STARSHOT — settings saved on this device: fonts, motion, music, vibration, rocket look.
   Fonts come in three slots, each a CSS variable the whole game uses:
     --display  titles, logo, buttons
     --mono     labels, numbers, HUD
     --prompt   the question text
   A theme fills all three; any slot can be overridden. Fonts load from Google Fonts on demand,
   and each one is scaled (font-size-adjust) to the size the layout was designed around. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  const KEY = 'starshot.prefs';

  // id: [family, Google Fonts spec ('' = already on the page), group]
  const FONTS = {
    pixelify: ['Pixelify Sans', '', 'Pixel'],
    vt323: ['VT323', '', 'Pixel'],
    silkscreen: ['Silkscreen', 'Silkscreen:wght@400;700', 'Pixel'],
    press2p: ['Press Start 2P', 'Press+Start+2P', 'Pixel'],
    jersey10: ['Jersey 10', 'Jersey+10', 'Pixel'],
    jersey15: ['Jersey 15', 'Jersey+15', 'Pixel'],
    tiny5: ['Tiny5', 'Tiny5', 'Pixel'],
    micro5: ['Micro 5', 'Micro+5', 'Pixel'],
    handjet: ['Handjet', 'Handjet:wght@400;600;700', 'Pixel'],
    sixtyfour: ['Sixtyfour', 'Sixtyfour', 'Pixel'],
    workbench: ['Workbench', 'Workbench', 'Pixel'],
    doto: ['Doto', 'Doto:wght@400;700;900', 'Pixel'],
    dotgothic: ['DotGothic16', 'DotGothic16', 'Pixel'],
    spacemono: ['Space Mono', '', 'Mono'],
    kodemono: ['Kode Mono', 'Kode+Mono:wght@400;700', 'Mono'],
    sharetech: ['Share Tech Mono', 'Share+Tech+Mono', 'Mono'],
    jetbrains: ['JetBrains Mono', 'JetBrains+Mono:wght@400;700', 'Mono'],
    plexmono: ['IBM Plex Mono', 'IBM+Plex+Mono:wght@400;700', 'Mono'],
    dmmono: ['DM Mono', 'DM+Mono:wght@400;500', 'Mono'],
    martian: ['Martian Mono', 'Martian+Mono:wght@400;700', 'Mono'],
    geistmono: ['Geist Mono', 'Geist+Mono:wght@400;700', 'Mono'],
    synemono: ['Syne Mono', 'Syne+Mono', 'Mono'],
    majormono: ['Major Mono Display', 'Major+Mono+Display', 'Mono'],
    orbitron: ['Orbitron', 'Orbitron:wght@400;600;700;800', 'Sci-fi'],
    audiowide: ['Audiowide', 'Audiowide', 'Sci-fi'],
    exo2: ['Exo 2', 'Exo+2:wght@400;600;700;800', 'Sci-fi'],
    chakra: ['Chakra Petch', 'Chakra+Petch:wght@400;600;700', 'Sci-fi'],
    oxanium: ['Oxanium', 'Oxanium:wght@400;600;700', 'Sci-fi'],
    michroma: ['Michroma', 'Michroma', 'Sci-fi'],
    russo: ['Russo One', 'Russo+One', 'Sci-fi'],
    rajdhani: ['Rajdhani', 'Rajdhani:wght@500;600;700', 'Sci-fi'],
    saira: ['Saira', 'Saira:wght@400;600;700', 'Sci-fi'],
    teko: ['Teko', 'Teko:wght@400;500;600', 'Sci-fi'],
    bebas: ['Bebas Neue', 'Bebas+Neue', 'Sci-fi'],
    spacegrotesk: ['Space Grotesk', 'Space+Grotesk:wght@400;500;600;700', 'Modern'],
    unbounded: ['Unbounded', 'Unbounded:wght@400;600;700;800', 'Modern'],
    syne: ['Syne', 'Syne:wght@500;600;700;800', 'Modern'],
    lexend: ['Lexend', 'Lexend:wght@400;600;700', 'Modern'],
    outfit: ['Outfit', 'Outfit:wght@400;600;700;800', 'Modern'],
    sora: ['Sora', 'Sora:wght@400;600;700;800', 'Modern'],
    bricolage: ['Bricolage Grotesque', 'Bricolage+Grotesque:wght@400;600;700;800', 'Modern'],
    fredoka: ['Fredoka', 'Fredoka:wght@400;500;600;700', 'Playful'],
    nunito: ['Nunito', 'Nunito:wght@400;700;800;900', 'Playful'],
    baloo: ['Baloo 2', 'Baloo+2:wght@400;600;700;800', 'Playful'],
    lilita: ['Lilita One', 'Lilita+One', 'Playful'],
    luckiest: ['Luckiest Guy', 'Luckiest+Guy', 'Playful'],
    titan: ['Titan One', 'Titan+One', 'Playful'],
    bungee: ['Bungee', 'Bungee', 'Playful'],
    rubikmono: ['Rubik Mono One', 'Rubik+Mono+One', 'Playful'],
    righteous: ['Righteous', 'Righteous', 'Playful'],
  };

  // curated pairings: [name, display, mono, prompt, one-line vibe]
  const THEMES = {
    mission: ['Mission Control', 'spacegrotesk', 'spacemono', 'spacemono', 'clean NASA-console look'],
    retro: ['Retro Pixel', 'pixelify', 'vt323', 'spacemono', 'the original arcade sky'],
    arcade: ['Arcade', 'press2p', 'silkscreen', 'spacemono', 'chunky 8-bit cabinet'],
    scifi: ['Sci-Fi', 'orbitron', 'sharetech', 'exo2', 'classic space-opera'],
    jersey: ['Neon Jersey', 'jersey10', 'jersey15', 'kodemono', 'sporty pixel scoreboard'],
    starlight: ['Starlight', 'unbounded', 'dmmono', 'unbounded', 'wide, bold and modern'],
    candy: ['Cosmic Candy', 'lilita', 'fredoka', 'fredoka', 'bubbly and friendly'],
    blueprint: ['Blueprint', 'chakra', 'jetbrains', 'chakra', 'engineer’s schematic'],
    handheld: ['Handheld', 'handjet', 'handjet', 'kodemono', 'pocket console pixels'],
    galaxy: ['Galaxy', 'syne', 'synemono', 'syne', 'artsy magazine cover'],
    dotmatrix: ['Dot Matrix', 'doto', 'dotgothic', 'kodemono', 'LED departure board'],
    rover: ['Mars Rover', 'audiowide', 'oxanium', 'oxanium', 'rugged rover HUD'],
    comic: ['Comic Cosmos', 'luckiest', 'baloo', 'baloo', 'Saturday-morning cartoon'],
    clean: ['Clean', 'outfit', 'outfit', 'outfit', 'easiest to read'],
    workbench: ['Workbench', 'workbench', 'tiny5', 'kodemono', 'CRT scanlines'],
    bungee: ['Bungee Blast', 'bungee', 'spacemono', 'spacemono', 'loud signage'],
    terminal: ['Terminal', 'vt323', 'vt323', 'sharetech', 'green-screen computer'],
    sora: ['Orbit', 'sora', 'geistmono', 'sora', 'sleek startup'],
  };
  const DEFAULT_THEME = 'mission';
  // the fonts the layout was designed around (sizes are tuned for these)
  const BASE = { display: 'pixelify', mono: 'vt323', prompt: 'spacemono' };

  // skins change the body and flame of *your* rocket (the trim keeps your player colour)
  const SKINS = {
    classic: { name: 'Classic', body: ['#b8c2e0', '#ffffff', '#e4e9f8', '#8e9ac0'], flame: ['#ffffff', '#ffd66e', '#ff783c'] },
    ice: { name: 'Ice Runner', body: ['#8fc3e8', '#eef9ff', '#c4e6fb', '#5b8fbe'], flame: ['#ffffff', '#9be3ff', '#4f8dff'] },
    mint: { name: 'Mint Chip', body: ['#86d9b6', '#effff8', '#c3f3df', '#4fae86'], flame: ['#ffffff', '#c8ffde', '#3ee6a8'] },
    candy: { name: 'Candy Floss', body: ['#f39cc4', '#fff0f7', '#ffcfe4', '#d3709e'], flame: ['#ffffff', '#ffc6ec', '#ff5fa2'] },
    lava: { name: 'Lava Lamp', body: ['#7a2412', '#ff9a5c', '#e0592a', '#4a1208'], flame: ['#ffffff', '#ffe08a', '#ff3b1f'] },
    stealth: { name: 'Stealth', body: ['#232842', '#4a5275', '#353b5c', '#151827'], flame: ['#ffffff', '#d1b3ff', '#7a4dff'] },
    galaxy: { name: 'Galaxy', body: ['#3a2a7a', '#a99bff', '#6d55d9', '#211654'], flame: ['#ffffff', '#ffb3ff', '#9b5cff'] },
    gold: { name: 'Golden Ticket', body: ['#b8862b', '#fff1b8', '#f2c94c', '#8a5a12'], flame: ['#ffffff', '#fff3a0', '#ffb020'] },
    neon: { name: 'Neon Rider', body: ['#0f2a3a', '#4fd8ff', '#1f6f99', '#08161f'], flame: ['#ffffff', '#b6ff9e', '#2bff88'] },
    nova: { name: 'Supernova', body: ['#ffd9a8', '#ffffff', '#ffe8c4', '#e0a060'], flame: ['#ffffff', '#ff9ff3', '#7a5cff'], rainbow: true },
  };

  const DEFAULTS = { theme: DEFAULT_THEME, fonts: { display: null, mono: null, prompt: null }, motion: 'full', music: true, vibrate: true, skin: 'classic', color: null };

  function load() {
    try {
      const p = JSON.parse(localStorage.getItem(KEY)) || {};
      return { ...DEFAULTS, ...p, fonts: { ...DEFAULTS.fonts, ...(p.fonts || {}) } };
    } catch (_) { return { ...DEFAULTS, fonts: { ...DEFAULTS.fonts } }; }
  }
  let P = load();

  /* ------------------------------------------------------------- fonts */
  // one <link> per family (a bad spec can't break the others); resolves when its CSS is in
  const linkP = {};
  function ensureFont(id) {
    const f = FONTS[id];
    if (!f || !f[1]) return Promise.resolve();
    if (linkP[id]) return linkP[id];
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = `https://fonts.googleapis.com/css2?family=${f[1]}&display=swap`;
    linkP[id] = new Promise((res) => { l.onload = res; l.onerror = res; setTimeout(res, 5000); });
    document.head.appendChild(l);
    return linkP[id];
  }
  const stack = (id, slot) => {
    const fam = `'${FONTS[id][0]}'`;
    return slot === 'display' ? `${fam}, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` : `${fam}, ui-monospace, 'Cascadia Mono', Consolas, monospace`;
  };
  // the chosen font for a slot: override, else the theme's
  function fontFor(slot, p = P) {
    const o = p.fonts && p.fonts[slot];
    if (o && FONTS[o]) return o;
    const th = THEMES[p.theme] || THEMES[DEFAULT_THEME];
    return th[{ display: 1, mono: 2, prompt: 3 }[slot]];
  }

  // cap height as a share of the font size, measured on a canvas (fonts must be loaded)
  const mcv = document.createElement('canvas').getContext('2d');
  const capCache = {};
  function capRatio(id) {
    mcv.font = `400 100px '${FONTS[id][0]}', monospace`;
    const m = mcv.measureText('H');
    const r = m.actualBoundingBoxAscent ? m.actualBoundingBoxAscent / 100 : 0.7;
    return r;
  }
  async function measured(id) {
    if (capCache[id]) return capCache[id];
    await ensureFont(id);
    const fam = FONTS[id][0];
    try { await document.fonts.load(`400 40px '${fam}'`); } catch (_) { /* offline */ }
    // only trust the measurement if a face of this family really loaded
    const ok = [...document.fonts].some((ff) => ff.family.replace(/["']/g, '') === fam && ff.status === 'loaded');
    if (!ok) return null;
    capCache[id] = capRatio(id);
    return capCache[id];
  }

  let applySeq = 0;
  async function applyFonts() {
    const seq = ++applySeq;
    const root = document.documentElement.style;
    const ids = { display: fontFor('display'), mono: fontFor('mono'), prompt: fontFor('prompt') };
    Object.values(ids).forEach(ensureFont);
    Object.values(BASE).forEach(ensureFont);
    for (const slot of ['display', 'mono', 'prompt']) root.setProperty('--' + slot, stack(ids[slot], slot));
    document.body.dataset.fontDisplay = ids.display;
    document.body.dataset.fontMono = ids.mono;
    document.body.dataset.theme = P.theme;
    // scale each chosen font to the cap height of the font the layout was tuned for
    const k = {};
    for (const slot of ['display', 'mono', 'prompt']) {
      const id = ids[slot];
      if (id === BASE[slot]) { root.setProperty('--fsa-' + slot, 'none'); k[slot] = 1; continue; }
      const [want, have] = await Promise.all([measured(BASE[slot]), measured(id)]);
      if (seq !== applySeq) return;
      if (!want || !have) { root.setProperty('--fsa-' + slot, 'none'); k[slot] = 1; continue; }
      root.setProperty('--fsa-' + slot, `cap-height ${want.toFixed(3)}`);
      k[slot] = want / have;
    }
    SS.font = { mono: stack(ids.mono, 'mono'), display: stack(ids.display, 'display'), monoK: k.mono, displayK: k.display };
    window.dispatchEvent(new Event('ss-fonts'));
  }

  function apply() {
    document.body.classList.toggle('calm', P.motion === 'calm');
    SS.calm = P.motion === 'calm';
    SS.skin = SKINS[P.skin] || SKINS.classic;
    SS.skinId = SKINS[P.skin] ? P.skin : 'classic';
    applyFonts();
  }

  SS.prefs = {
    FONTS, THEMES, SKINS, DEFAULT_THEME, BASE,
    get: () => P,
    fontFor,
    ensureFont,
    stack,
    set(patch) {
      P = { ...P, ...patch, fonts: { ...P.fonts, ...(patch.fonts || {}) } };
      try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (_) { /* blocked */ }
      apply();
      return P;
    },
    reset() { P = { ...DEFAULTS, fonts: { ...DEFAULTS.fonts } }; try { localStorage.removeItem(KEY); } catch (_) { /* */ } apply(); },
    // phones: a short buzz on big moments (Settings → Vibration)
    buzz(pattern) { if (P.vibrate && navigator.vibrate) { try { navigator.vibrate(pattern); } catch (_) { /* */ } } },
  };
  if (document.body) apply();
  else document.addEventListener('DOMContentLoaded', apply);
})();
