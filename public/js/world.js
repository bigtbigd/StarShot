/* STARSHOT — the world.
   One tall, continuous pixel-art sky that every screen shares. From the bottom up:
   the launch site, the cloud deck, an aurora, low orbit (satellites, a space station),
   the Moon, a comet, Mars, the asteroid belt, Jupiter, Saturn, the ice giants, the
   Kuiper belt, a nebula, and finally a black hole.
   Your rocket lives in it: it waits under the prompt, launches in place when you
   answer, and stays wherever it got to, so the next prompt starts from there. */
(() => {
  'use strict';
  const SS = window.SS;
  const A = SS._art;
  const { clamp, lerp, mix, TAU, STOP } = A;
  const MAXT = SS.MAXT;
  const PIX = 3; // one art pixel = 3 css px

  const skyCv = document.getElementById('sky');
  const stageCv = document.getElementById('stage');
  skyCv.style.imageRendering = 'pixelated';
  const sctx = skyCv.getContext('2d');

  /* --------------------------------------------------------------- noise */
  const hash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const sm = (u) => u * u * (3 - 2 * u);
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    const u = sm(xf), v = sm(yf);
    return lerp(lerp(a, b, u), lerp(c, d, u), v);
  }
  function fbm(x, y, oct = 5) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { s += a * noise(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
  const smooth = (e0, e1, x) => { const u = clamp((x - e0) / (e1 - e0), 0, 1); return u * u * (3 - 2 * u); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);
  const STEP = 7; // colour quantisation step: visible dithered banding, like the art style
  const q = (v, d) => clamp(Math.round((v + d * STEP) / STEP) * STEP, 0, 255);

  /* ------------------------------------------------- sky colour by level */
  const SKY = [
    [-400, [24, 16, 46]], [0, [58, 36, 104]], [260, [40, 32, 98]], [800, [24, 28, 78]], [1800, [15, 21, 58]],
    [3500, [9, 14, 42]], [6000, [7, 11, 33]], [9200, [16, 9, 30]], [12000, [8, 9, 25]], [15500, [20, 12, 26]],
    [19000, [11, 10, 30]], [23000, [6, 16, 34]], [26000, [5, 10, 33]], [29500, [26, 9, 46]], [32500, [6, 22, 40]],
    [35500, [16, 5, 18]], [40000, [6, 6, 20]],
  ];
  function skyAt(a) {
    if (a <= SKY[0][0]) return SKY[0][1];
    for (let i = 1; i < SKY.length; i++) if (a <= SKY[i][0]) { const [a0, c0] = SKY[i - 1], [a1, c1] = SKY[i]; return mix(c0, c1, sm((a - a0) / (a1 - a0))); }
    return SKY[SKY.length - 1][1];
  }

  // names shown in the HUD under the altitude
  const ZONES = [[-1e9, 'LAUNCH SITE'], [240, 'CLOUD DECK'], [1350, 'AURORA BELT'], [2350, 'LOW ORBIT'], [3900, 'LUNAR SPACE'],
    [7600, 'MARS'], [10600, 'ASTEROID BELT'], [13800, 'JUPITER'], [17400, 'SATURN'], [21400, 'ICE GIANTS'],
    [27000, 'KUIPER BELT'], [28700, 'NEBULA'], [34200, 'EVENT HORIZON'], [37800, 'DEEP FIELD']];
  const zoneAt = (a) => { let z = ZONES[0][1]; for (const [at, n] of ZONES) if (a >= at) z = n; return z; };

  /* ------------------------------------------------------ sprite makers */
  function cv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  // paint(w, h, fn): fn(x, y) returns [r, g, b, a?] or null for transparent; colours get ordered dithering
  function paint(w, h, fn) {
    const c = cv(w, h), g = c.getContext('2d'), img = g.createImageData(c.width, c.height), d = img.data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const p = fn(x, y);
      if (!p) continue;
      const i = (y * c.width + x) * 4, dd = BAYER[(y & 3) * 4 + (x & 3)];
      d[i] = q(p[0], dd); d[i + 1] = q(p[1], dd); d[i + 2] = q(p[2], dd); d[i + 3] = p[3] == null ? 255 : p[3];
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // Shaded planet, lit from the upper left, with optional bands, craters, a storm spot,
  // an atmosphere rim, a glow and rings (back half hidden behind the planet).
  function planet(R, o) {
    R = Math.max(3, Math.round(R));
    const ring = o.ring;
    const ext = ring ? Math.ceil(R * ring.out) + 2 : Math.ceil(R * (o.glow ? 1.3 : 1)) + 2;
    const C = ext, S = ext * 2 + 1;
    const L = [-0.58, -0.5, 0.64];
    const ct = Math.cos(ring ? ring.tilt : 0), st = Math.sin(ring ? ring.tilt : 0);
    const r = A.mulberry(o.seed || 7);
    const craters = Array.from({ length: o.craters || 0 }, () => ({ x: (r() * 2 - 1) * 0.75, y: (r() * 2 - 1) * 0.75, r: 0.07 + r() * 0.17 }));
    const ringPix = (x, y, front) => {
      if (!ring) return null;
      const xr = x * ct + y * st, yr = -x * st + y * ct;
      const e = Math.hypot(xr, yr / ring.flat) / R;
      if (e < ring.in || e > ring.out || (yr > 0) !== front) return null;
      const band = 0.5 + 0.5 * Math.sin(e * ring.lines);
      const c = mix(ring.c1, ring.c2, band);
      return [c[0], c[1], c[2], Math.round(255 * (0.5 + 0.45 * band))];
    };
    return paint(S, S, (px, py) => {
      const x = px - C, y = py - C;
      const fr = ringPix(x, y, true);
      if (fr) return fr;
      const d2 = x * x + y * y;
      if (d2 <= R * R) {
        const nx = x / R, ny = y / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const lam = clamp(nx * L[0] + ny * L[1] + nz * L[2], 0, 1);
        const n = fbm(nx * (o.nf || 2.6) + (o.seed || 0), ny * (o.nf || 2.6) * (o.bands ? 3.5 : 1) + 3.3, 4);
        let c;
        if (o.bands) c = mix(o.mid, o.light, 0.5 + 0.5 * Math.sin(ny * o.bands * Math.PI + (n - 0.5) * (o.warp || 4)));
        else c = mix(o.mid, o.light, smooth(0.32, 0.72, n));
        for (const k of craters) {
          const dd = Math.hypot(nx - k.x, ny - k.y);
          if (dd < k.r) { c = mix(c, o.dark, 0.3); if (dd > k.r * 0.7 && nx - k.x + ny - k.y > 0) c = mix(c, o.light, 0.45); }
        }
        if (o.spot) { const sx = (nx - o.spot[0]) / o.spot[2], sy = (ny - o.spot[1]) / (o.spot[2] * 0.55); if (sx * sx + sy * sy < 1) c = mix(c, o.spotC, 0.85 - 0.3 * (sx * sx + sy * sy)); }
        if (o.ice) c = mix(c, [235, 240, 255], smooth(0.78, 0.9, Math.abs(ny)));
        c = mix(o.dark, c, 0.1 + 0.9 * Math.pow(lam, 0.8));
        if (o.atmo) c = mix(c, o.atmo, smooth(0.7, 1, 1 - nz) * (0.2 + 0.7 * lam));
        return [c[0], c[1], c[2], 255];
      }
      const br = ringPix(x, y, false);
      if (br) return br;
      if (o.glow) {
        const dd = (Math.sqrt(d2) - R) / (R * 0.28);
        if (dd < 1) return [o.glow[0], o.glow[1], o.glow[2], Math.round(60 * (1 - dd) * (1 - dd))];
      }
      return null;
    });
  }

  // Puffy night cloud lit by moonlight from the top left.
  function cloud(w, h, seed) {
    const m = (x, y) => 1 - Math.hypot((x / w - 0.5) * 2.2, (y / h - 0.62) * 3.1) + (fbm(x * 0.085 + seed, y * 0.16 + seed * 1.7, 4) - 0.5) * 1.05;
    return paint(w, h, (x, y) => {
      const v = m(x, y);
      if (v < 0.1) return null;
      let c = mix([58, 52, 128], [24, 21, 60], y / h);
      if (m(x, y - 2) < 0.1) c = mix(c, [168, 156, 236], 0.75);
      else if (m(x - 2, y - 1) < 0.1) c = mix(c, [112, 102, 190], 0.5);
      return [c[0], c[1], c[2], 255];
    });
  }

  function nebula(w, h, seed, c1, c2) {
    const sc = 3.6 / w;
    return paint(w, h, (x, y) => {
      const u = x / w, v = y / h;
      const fall = smooth(0, 0.3, v) * smooth(0, 0.3, 1 - v) * (0.55 + 0.45 * smooth(0, 0.4, u) * smooth(0, 0.4, 1 - u));
      if (fall <= 0) return null;
      const n1 = fbm(x * sc + seed, y * sc + seed * 2.1);
      const a = smooth(0.36, 0.7, n1) * fall * 1.35;
      if (a < 0.04) return null;
      const n2 = fbm(x * sc * 2.1 + 5.3, y * sc * 2.1 + 9.1, 4);
      let c = mix(c1, c2, smooth(0.3, 0.72, n2));
      c = mix(c, [255, 214, 236], smooth(0.66, 0.84, n1) * 0.6);
      const dust = smooth(0.56, 0.72, fbm(x * sc * 3 + 40, y * sc * 3 + 9, 4));
      c = mix(c, [6, 4, 16], dust * 0.55);
      return [c[0], c[1], c[2], Math.round(255 * Math.min(0.92, a * 1.1))];
    });
  }

  function galaxy(w, seed, tint) {
    const h = Math.round(w * 0.5), c = cv(w, h), g = c.getContext('2d'), r = A.mulberry(seed);
    for (let k = 0; k < w * 14; k++) {
      const arm = k % 2, tt = r() * 3.2, rad = tt * w * 0.1 + r() * 1.6;
      const ang = tt * 1.9 + arm * Math.PI;
      const x = w / 2 + Math.cos(ang) * rad * 1.5, y = h / 2 + Math.sin(ang) * rad * 0.55;
      g.fillStyle = `rgba(${tint[0] + r() * 40 | 0},${tint[1] + r() * 40 | 0},${tint[2]},${0.18 + 0.55 * (1 - tt / 3.2)})`;
      g.fillRect(x | 0, y | 0, 1, 1);
    }
    g.fillStyle = 'rgba(255,244,225,0.95)'; g.fillRect(w / 2 - 1 | 0, h / 2 | 0, 3, 1); g.fillRect(w / 2 | 0, h / 2 - 1 | 0, 1, 3);
    return c;
  }

  function cluster(w, seed) {
    const c = cv(w, w), g = c.getContext('2d'), r = A.mulberry(seed);
    for (let k = 0; k < w * 9; k++) {
      const a = r() * TAU, d = Math.pow(r(), 1.8) * w * 0.48;
      g.fillStyle = r() < 0.3 ? 'rgba(255,220,180,0.9)' : r() < 0.6 ? 'rgba(190,210,255,0.85)' : 'rgba(255,255,255,0.75)';
      g.fillRect(w / 2 + Math.cos(a) * d | 0, w / 2 + Math.sin(a) * d | 0, 1, 1);
    }
    return c;
  }

  function blackHole(R) {
    const S = Math.round(R * 4.6), C = S / 2;
    return paint(S, S, (x, y) => {
      const dx = x - C, dy = y - C, d = Math.hypot(dx, dy);
      if (d < R * 0.92) return [0, 0, 0, 255];
      // photon ring
      if (d < R * 1.12) { const t = (d - R * 0.92) / (R * 0.2); const c = mix([255, 236, 200], [255, 140, 60], t); return [c[0], c[1], c[2], 255]; }
      // accretion disk: a flattened ring crossing in front
      const e = Math.hypot(dx, dy / 0.24) / R;
      if (e > 1.25 && e < 2.25) {
        const hot = 1 - (e - 1.25);
        const c = mix([180, 40, 30], [255, 230, 170], clamp(hot + (dx < 0 ? 0.25 : -0.1), 0, 1));
        return [c[0], c[1], c[2], Math.round(255 * clamp(0.5 + hot * 0.5, 0, 1))];
      }
      // lensing glow
      if (d < R * 2.1) { const a = 1 - (d - R * 1.12) / (R * 0.98); return [255, 120, 70, Math.round(110 * a * a)]; }
      return null;
    });
  }

  function sprite(w, h, rows, pal) {
    // tiny hand-made pixel sprites from string rows
    return paint(w, h, (x, y) => { const ch = (rows[y] || '')[x]; return ch && pal[ch] ? pal[ch] : null; });
  }

  function ground(w, gh, complex) {
    const c = cv(w, gh), g = c.getContext('2d');
    const padRow = gh - 12;
    const ridge = (base, amp, f, seed, col) => {
      g.fillStyle = col;
      for (let x = 0; x < w; x++) { const hh = base - (fbm(x * f + seed, seed, 4) - 0.3) * amp; g.fillRect(x, hh | 0, 1, gh - hh + 1); }
    };
    ridge(gh * 0.5, gh * 0.62, 0.02, 3, '#1f1648');
    ridge(gh * 0.66, gh * 0.4, 0.034, 9, '#140e34');
    ridge(padRow + 3, gh * 0.08, 0.06, 17, '#0b0822');
    const r = A.mulberry(99);
    // town lights scattered along the foot of the hills
    for (let k = 0; k < w / 6; k++) { g.fillStyle = r() < 0.55 ? 'rgba(255,196,120,0.9)' : 'rgba(130,200,255,0.8)'; g.fillRect(r() * w | 0, padRow + 4 + r() * 7 | 0, 1, 1); }
    let tower = null;
    if (complex) {
      const cx = w / 2 | 0;
      g.fillStyle = '#2b2552'; g.fillRect(cx - 10, padRow, 21, 2);          // launch pad deck
      g.fillStyle = '#17123a'; g.fillRect(cx - 8, padRow + 2, 3, 6); g.fillRect(cx + 6, padRow + 2, 3, 6);
      g.fillStyle = '#ff9a5c'; g.fillRect(cx - 10, padRow, 1, 1); g.fillRect(cx + 10, padRow, 1, 1);
      // service tower beside the rocket
      const tx = cx - 13, th = Math.min(padRow - 2, 34);
      g.fillStyle = '#100c2a';
      g.fillRect(tx - 2, padRow - th, 1, th); g.fillRect(tx + 2, padRow - th, 1, th);
      for (let yy = padRow - th; yy < padRow; yy += 3) { g.fillRect(tx - 2, yy, 5, 1); g.fillRect(tx - 1 + ((yy / 3) & 1) * 2, yy + 1, 1, 1); }
      g.fillRect(tx + 2, padRow - th + 6, 7, 1); g.fillRect(tx + 2, padRow - th + 16, 6, 1); // swing arms
      tower = { x: tx, y: padRow - th - 1 };
      // little hangar with lit windows
      g.fillStyle = '#0e0a26'; g.fillRect(cx + 18, padRow - 5, 14, 8);
      g.fillStyle = 'rgba(255,200,130,0.85)'; for (let i = 0; i < 4; i++) g.fillRect(cx + 20 + i * 3, padRow - 3, 1, 1);
    }
    return { c, padRow, tower };
  }

  /* ---------------------------------------------- the world's contents */
  // a: altitude (world units = css px), x: fraction of the screen width
  let objs = [], W = 0, H = 0, GW = 0, grounds = null, idleQ = [];
  function build() {
    GW = W;
    const k = clamp(W / 260, 0.85, 1.35);
    objs = [];
    const add = (o) => { objs.push(o); return o; };
    // painted in idle time, or right away if it scrolls into view first
    const lazy = (o, gen) => { o.sprite = null; o.gen = gen; idleQ.push(() => { if (!o.sprite) o.sprite = gen(); }); return add(o); };
    const gh = Math.round(clamp(W * 0.3, 56, 112));
    grounds = { full: ground(W, gh, true), plain: ground(W, gh, false) };

    // low sky: a faint distant galaxy and a pale planet seen from the ground
    add({ a: 560, x: 0.2, sprite: galaxy(Math.round(30 * k), 3, [200, 190, 255]) });
    lazy({ a: 760, x: 0.84 }, () => planet(10 * k, { seed: 4, dark: [26, 16, 56], mid: [120, 96, 190], light: [210, 190, 255], bands: 5, atmo: [190, 170, 255] }));
    // cloud deck
    const r = A.mulberry(31);
    for (let i = 0; i < 9; i++) {
      const w = Math.round((34 + r() * 46) * k), hh = Math.round(w * 0.32);
      lazy({ a: 300 + i * 115 + r() * 60, x: r(), drift: 0.6 + r() * 1.4, front: i % 3 === 1, wrap: true }, () => cloud(w, hh, 10 + i * 7));
    }
    // weather balloon in the stratosphere
    add({ a: 1180, x: 0.27, bob: 1, sprite: sprite(7, 13, [' .ooo. ', '.oOOOo.', 'oOOOOOo', 'oOOOOOo', '.oOOOo.', ' .ooo. ', '   |   ', '   |   ', '   |   ', '   |   ', '  ###  ', '  #*#  ', '  ###  '],
      { o: [210, 214, 236], O: [244, 246, 255], '.': [120, 124, 170], '|': [150, 150, 190], '#': [90, 70, 60], '*': [255, 90, 90] }) });
    // aurora (drawn live) + space station + satellites
    add({ a: 1950, aurora: true });
    const iss = sprite(19, 7, ['  ##   ===   ##  ', '  ##   =o=   ##  ', '#################', '  ##   =o=   ##  ', '  ##   ===   ##  ', '', ''],
      { '#': [80, 110, 190], '=': [220, 224, 240], o: [255, 210, 120] });
    add({ a: 2700, x: 0, sprite: iss, move: 9, phase: 0.2 });
    const sat = sprite(9, 3, ['##=o=##', '  ===  ', ''], { '#': [70, 120, 210], '=': [210, 214, 236], o: [255, 90, 110] });
    add({ a: 3150, x: 0, sprite: sat, move: -14, phase: 0.6 });
    add({ a: 2400, x: 0, sprite: sat, move: 17, phase: 0.1 });
    // the Moon
    lazy({ a: 4700, x: 0.2 }, () => planet(30 * k, { seed: 11, craters: 14, dark: [30, 28, 40], mid: [150, 146, 140], light: [232, 228, 214], nf: 3.4, glow: [200, 200, 230] }));
    // comet
    add({ a: 6900, x: 0.78, comet: true });
    // Mars + its little moons
    lazy({ a: 9300, x: 0.8 }, () => planet(24 * k, { seed: 21, craters: 5, dark: [40, 12, 12], mid: [176, 72, 44], light: [236, 150, 96], ice: true, atmo: [255, 170, 140] }));
    lazy({ a: 9750, x: 0.66 }, () => planet(3 * k, { seed: 22, dark: [30, 24, 20], mid: [120, 100, 86], light: [170, 150, 130] }));
    // asteroid belt
    const ra = A.mulberry(57);
    for (let i = 0; i < 26; i++) {
      const sz = Math.round((2.5 + ra() * 6) * k);
      lazy({ a: 10900 + ra() * 2000, x: ra(), drift: (ra() - 0.5) * 3, wrap: true }, () => planet(sz, { seed: 60 + i, craters: 2, dark: [26, 20, 22], mid: [104, 88, 80], light: [170, 150, 132], nf: 5 }));
    }
    // Jupiter (huge, half off the edge) with the great red spot
    lazy({ a: 15600, x: 0.92 }, () => planet(66 * k, { seed: 31, bands: 9, warp: 5, dark: [30, 18, 14], mid: [176, 128, 92], light: [238, 214, 180], spot: [0.18, 0.38, 0.22], spotC: [196, 86, 60], atmo: [255, 220, 180] }));
    lazy({ a: 14300, x: 0.6 }, () => planet(4 * k, { seed: 32, dark: [40, 30, 10], mid: [210, 180, 80], light: [255, 236, 150] })); // Io
    // Saturn
    lazy({ a: 19100, x: 0.2 }, () => planet(30 * k, { seed: 41, bands: 7, warp: 2, dark: [34, 26, 16], mid: [196, 168, 116], light: [246, 228, 180], atmo: [255, 236, 200],
      ring: { in: 1.35, out: 2.25, flat: 0.28, tilt: -0.35, lines: 34, c1: [150, 130, 100], c2: [236, 220, 184] } }));
    lazy({ a: 20600, x: 0.76 }, () => galaxy(Math.round(52 * k), 8, [170, 200, 255]));
    // ice giants
    lazy({ a: 23300, x: 0.8 }, () => planet(21 * k, { seed: 51, bands: 3, warp: 1.5, dark: [10, 40, 50], mid: [110, 200, 210], light: [190, 240, 240], atmo: [200, 255, 255],
      ring: { in: 1.5, out: 1.8, flat: 0.9, tilt: 1.35, lines: 20, c1: [120, 170, 190], c2: [200, 230, 240] } }));
    lazy({ a: 26100, x: 0.22 }, () => planet(20 * k, { seed: 52, bands: 4, warp: 3, dark: [8, 14, 50], mid: [50, 90, 210], light: [130, 170, 255], spot: [-0.2, 0.25, 0.2], spotC: [20, 30, 90], atmo: [150, 190, 255] }));
    // Kuiper belt: Pluto + icy bits
    lazy({ a: 27700, x: 0.7 }, () => planet(7 * k, { seed: 61, dark: [40, 30, 30], mid: [190, 160, 140], light: [250, 236, 220], nf: 4 }));
    for (let i = 0; i < 12; i++) {
      const sz = Math.round((1.5 + ra() * 3) * k);
      lazy({ a: 27200 + ra() * 1200, x: ra(), drift: (ra() - 0.5) * 2, wrap: true }, () => planet(sz, { seed: 70 + i, dark: [30, 40, 60], mid: [150, 180, 210], light: [220, 236, 255] }));
    }
    // nebula + star cluster
    lazy({ a: 29800, x: 0.5, wide: 1 }, () => nebula(W, Math.round(W * 1.25), 3.7, [150, 50, 190], [255, 90, 150]));
    lazy({ a: 31300, x: 0.3 }, () => cluster(Math.round(70 * k), 5));
    lazy({ a: 32700, x: 0.5, wide: 1 }, () => nebula(W, Math.round(W * 1.1), 9.1, [30, 120, 200], [80, 220, 200]));
    // the black hole at the top of the known world
    lazy({ a: 35800, x: 0.66, hole: true }, () => blackHole(14 * k));
    // past it: endless deep field of galaxies
    for (let i = 0; i < 12; i++) lazy({ a: 38200 + i * 2400, x: 0.15 + ((i * 0.37) % 0.7) }, () => galaxy(Math.round((26 + (i % 3) * 14) * k), 100 + i, i % 2 ? [255, 200, 220] : [190, 210, 255]));
    objs.sort((p, q2) => p.a - q2.a);
    pumpIdle();
  }
  // big sprites are painted a few at a time in idle moments so nothing ever stutters
  function pumpIdle() {
    const run = (deadline) => {
      const t0 = performance.now();
      while (idleQ.length && (deadline ? deadline.timeRemaining() > 4 : performance.now() - t0 < 12)) idleQ.shift()();
      if (idleQ.length) schedule();
    };
    const schedule = () => (window.requestIdleCallback ? requestIdleCallback(run, { timeout: 300 }) : setTimeout(() => run(null), 30));
    schedule();
  }

  /* ---------------------------------------------------------- the stage */
  const parts = new A.Particles();
  const R = { visible: false, alt: 0, color: '#ff6b6b', answer: null, pillColor: '#eef1ff', pillA: 0, tilt: 0, pop: 0, rev: 0, tension: 0 };
  let F = null;                 // the current flight
  let cam = 0, camT = 0, ay = 0, first = true;
  let view = { bottom: 140, frac: null, complex: true };
  let linesA = 0, linesT = 0, linesBase = 0;
  const lit = new Array(MAXT + 1).fill(false), flash = new Array(MAXT + 1).fill(0);
  let ring = 0, whiteout = 0, dk = 0, dkT = 0, beat = 0, beatAt = -9, tint = [14, 0, 34], tintColor = '#b388ff';
  let time = 0, last = 0, shooting = null, nextShoot = 4, zoneName = '', zoneFlash = 0, tagX = null;

  function anchorTarget(h) {
    if (F && F.landedAt === null) return h * 0.6;          // follow the climb
    if (F && F.landedAt !== null) return h * 0.8;          // landed: sit under the result card
    return view.frac != null ? h * (1 - view.frac) : h - view.bottom;
  }

  // Flight curve: speed eases up gently, cruises, then glides in slowly (smooth ramps,
  // no sudden jolt anywhere). Built once as a lookup table of position over time.
  function curve(acc, dec) {
    const N = 400, v = new Float32Array(N + 1), p = new Float32Array(N + 1);
    const ss = (x) => x * x * (3 - 2 * x);
    for (let i = 0; i <= N; i++) { const u = i / N; v[i] = u < acc ? ss(u / acc) : u > 1 - dec ? ss((1 - u) / dec) : 1; }
    for (let i = 1; i <= N; i++) p[i] = p[i - 1] + (v[i - 1] + v[i]) / 2;
    for (let i = 0; i <= N; i++) p[i] /= p[N];
    return (u) => { const x = clamp(u, 0, 1) * N, i = Math.min(N - 1, x | 0), f = x - i; return p[i] + (p[i + 1] - p[i]) * f; };
  }
  const CURVE = curve(0.24, 0.4), CURVE_DEEP = curve(0.22, 0.5);
  // seconds of flight per tier: higher tiers take longer, so the speed stays calm
  const FLIGHT_S = [0.9, 2.1, 2.7, 3.6, 4.8, 6.2, 7.4];

  const TAG_COLOR_FROM_START = true;

  // ---- flight extras. Set any of these to false to switch that piece off.
  //  sway:   the rocket swings side to side as it climbs, and the answer tag swings behind it
  //  trail:  a long glowing stardust trail that stays behind the whole flight path
  //  facts:  little space facts and zone titles at the edges of the screen during the flight
  //  ruler:  a distance ruler down the right edge, with a YOU marker and real distances
  //  dust:   drifting space dust everywhere, so the sky never looks empty
  //  rare:   Deep Space / Supernova landings get light rays, a screen kick and a big title
  const FX = { sway: true, trail: true, facts: true, ruler: true, dust: true, rare: true };

  // real distances at each altitude line (Liftoff 12 km ... Supernova 4.5 billion km)
  const KM = [[0, 0], [STOP[1], 12], [STOP[2], 40], [STOP[3], 400], [STOP[4], 384400], [STOP[5], 225e6], [STOP[6], 4.5e9]];
  function kmAt(rel) {
    if (rel <= 0) return 0;
    for (let i = 1; i < KM.length; i++) {
      const [a0, k0] = KM[i - 1], [a1, k1] = KM[i];
      if (rel <= a1) { const u = (rel - a0) / (a1 - a0); return i === 1 ? k1 * u : Math.exp(Math.log(k0) + (Math.log(k1) - Math.log(k0)) * u); }
    }
    const [a0, k0] = KM[KM.length - 1]; return k0 * Math.pow(3, (rel - a0) / 1300);
  }
  function fmtKm(km) {
    if (km < 10) return km.toFixed(1) + ' km';
    if (km < 1e6) return Math.round(km).toLocaleString('en-US') + ' km';
    if (km < 1e9) return (km / 1e6).toFixed(km < 1e7 ? 1 : 0) + ' million km';
    return (km / 1e9).toFixed(1) + ' billion km';
  }
  // [gap (between altitude line g and g+1), how far up the gap, text, 'l' / 'r' side or 'zone']
  const FACTS = [
    [0, 0.3, 'hot-air balloons float here', 'l'],
    [0, 0.72, 'airliners cruise · 11 km', 'r'],
    [1, 0.35, 'the ozone layer', 'l'],
    [1, 0.78, 'weather balloons pop · 35 km', 'r'],
    [2, 0.18, 'shooting stars burn up · 80 km', 'l'],
    [2, 0.42, 'THE EDGE OF SPACE', 'zone'],
    [2, 0.64, 'auroras glow up here', 'r'],
    [2, 0.88, 'the space station orbits · 408 km', 'l'],
    [3, 0.18, 'GPS satellites · 20,200 km', 'r'],
    [3, 0.36, 'weather satellites hover · 35,786 km', 'l'],
    [3, 0.56, 'CISLUNAR SPACE', 'zone'],
    [3, 0.8, 'radio takes 1 second to get here', 'r'],
    [4, 0.16, 'Webb telescope · 1.5 million km', 'l'],
    [4, 0.4, 'INTERPLANETARY SPACE', 'zone'],
    [4, 0.62, 'Venus at its closest · 38 million km', 'r'],
    [4, 0.84, 'sunlight takes 8 minutes to reach Earth', 'l'],
    [5, 0.14, 'the asteroid belt', 'r'],
    [5, 0.32, 'Jupiter · 778 million km', 'l'],
    [5, 0.5, 'THE OUTER PLANETS', 'zone'],
    [5, 0.66, 'Saturn · 1.4 billion km', 'r'],
    [5, 0.84, 'Uranus · 2.9 billion km', 'l'],
    [6, 0.3, 'Voyager 1 is still flying out here', 'r'],
  ];
  const gapA = (g, u) => { const lo = g === 0 ? 0 : STOP[g], hi = g >= MAXT ? STOP[MAXT] + 1300 : STOP[g + 1]; return lo + (hi - lo) * u; };

  function drawFacts(ctx, v, base, alpha) {
    const small = v.w < 520;
    for (const [g, u, text, side] of FACTS) {
      const y = v.y(base + gapA(g, u));
      if (y < -30 || y > v.h + 30) continue;
      ctx.save();
      ctx.textBaseline = 'middle';
      if (side === 'zone') {
        ctx.globalAlpha = alpha * 0.85;
        ctx.font = `400 ${Math.round((small ? 15 : 19) * SS.font.monoK)}px ${SS.font.mono}`;
        ctx.fillStyle = '#7fe3ff'; ctx.shadowColor = '#4fd8ff'; ctx.shadowBlur = 10;
        ctx.textAlign = 'left';
        if (ctx.letterSpacing !== undefined) ctx.letterSpacing = small ? '2px' : '4px';
        ctx.fillText('—— ' + text, v.w * 0.05, y);
      } else {
        ctx.globalAlpha = alpha * 0.5;
        ctx.font = `400 ${Math.round((small ? 11 : 14) * SS.font.monoK)}px ${SS.font.mono}`;
        ctx.fillStyle = '#c8d0f0';
        if (side === 'l') { ctx.textAlign = 'left'; ctx.fillText('— ' + text, v.w * 0.05, y); }
        else { ctx.textAlign = 'right'; ctx.fillText(text + ' —', v.w * 0.95 - (FX.ruler ? 10 : 0), y); }
      }
      ctx.restore();
    }
  }

  function drawRuler(ctx, v, base, alpha, youAlt, flying) {
    const x = v.w - 10, small = v.w < 520;
    ctx.save();
    ctx.globalAlpha = alpha * 0.55;
    ctx.strokeStyle = '#8f9bd0'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, v.h); ctx.stroke();
    // a tick every 100 units, a long one every 500 with its distance
    const aTop = youAlt + v.h, aBot = youAlt - v.h;
    ctx.font = `400 ${Math.round(11 * SS.font.monoK)}px ${SS.font.mono}`;
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#aeb8e6';
    for (let a = Math.ceil((aBot - base) / 100) * 100; a <= aTop - base; a += 100) {
      if (a < 0) continue;
      const y = v.y(base + a);
      if (y < -10 || y > v.h + 10) continue;
      const major = a % 500 === 0;
      ctx.beginPath(); ctx.moveTo(x - (major ? 8 : 4), y + 0.5); ctx.lineTo(x, y + 0.5); ctx.stroke();
      if (major && !small && a > 0) ctx.fillText(fmtKm(kmAt(a)), x - 12, y);
    }
    ctx.restore();
    // YOU marker
    const y = v.y(youAlt);
    if (y > 0 && y < v.h) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#ff5e7a'; ctx.shadowColor = '#ff5e7a'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(x - 1, y); ctx.lineTo(x + 7, y - 5); ctx.lineTo(x + 7, y + 5); ctx.closePath(); ctx.fill();
      ctx.fillRect(x - 14, y - 0.75, 13, 1.5);
      ctx.shadowBlur = 0;
      ctx.font = `400 ${Math.round((small ? 11 : 12) * SS.font.monoK)}px ${SS.font.mono}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.fillText(flying || !small ? 'YOU · ' + fmtKm(kmAt(youAlt - base)) : 'YOU', x - 18, y);
      ctx.restore();
    }
  }

  // world-anchored specks of dust: the camera flies past them, so you can feel the speed
  function drawDust(ctx, v, cam, vel) {
    const BAND = 22, a0 = cam - v.h * 1.2, a1 = cam + v.h * 1.2;
    const streak = clamp(Math.abs(vel) * 0.012, 0, 26);
    ctx.save();
    ctx.lineCap = 'round';
    for (let b = Math.floor(a0 / BAND); b <= a1 / BAND; b++) {
      for (let j = 0; j < 2; j++) {
        const r1 = hash(b, 11 + j * 7), r2 = hash(b, 29 + j * 5), r3 = hash(b, 41 + j * 3);
        if (r3 > 0.55) continue;
        const a = b * BAND + r2 * BAND, y = v.y(a), x = r1 * v.w;
        if (y < -30 || y > v.h + 30) continue;
        const tw = 0.6 + 0.4 * Math.sin(time * (1 + r2 * 2) + r1 * 20);
        const sz = 0.6 + r2 * 1.3;
        ctx.globalAlpha = (0.12 + r3 * 0.45) * tw;
        ctx.strokeStyle = ctx.fillStyle = r1 < 0.15 ? '#ffd9a8' : r1 > 0.85 ? '#a8e6ff' : '#dfe4ff';
        if (streak > 2) { ctx.lineWidth = sz * 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - streak * (0.5 + r2)); ctx.stroke(); }
        else { ctx.fillRect(x, y, sz * 1.4, sz * 1.4); }
      }
    }
    ctx.restore();
  }

  // god rays + a big title for a Deep Space / Supernova landing
  function drawRare(ctx, w, h, x, y, f, t, s) {
    const since = t - f.landedAt;
    if (since < 0) return;
    const T = SS.TIERS[f.tier], nova = f.tier === MAXT;
    const fade = since < 0.25 ? since / 0.25 : clamp(1 - (since - f.SUSPENSE + 0.2) / 0.6, 0, 1);
    if (fade <= 0) return;
    // rays
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(x, y);
    ctx.rotate(time * (nova ? 0.25 : 0.15));
    const n = nova ? 14 : 9, len = Math.max(w, h) * 0.8;
    for (let i = 0; i < n; i++) {
      ctx.rotate(TAU / n);
      const g = ctx.createLinearGradient(0, 0, len, 0);
      g.addColorStop(0, A.rgba(A.hex(T.color), 0.22 * fade));
      g.addColorStop(1, A.rgba(A.hex(T.color), 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, -len * 0.06); ctx.lineTo(len, len * 0.06); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // title: pops in big, settles, glows
    const pop = since < 0.5 ? 1 + (1 - A.ease(since / 0.5)) * 0.8 : 1;
    const fs = Math.round(clamp(w * 0.085, 30, 64) * pop);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${fs}px 'Pixelify Sans', ${SS.font.display || 'sans-serif'}`;
    if (ctx.letterSpacing !== undefined) ctx.letterSpacing = Math.round(fs * 0.12) + 'px';
    ctx.shadowColor = T.color; ctx.shadowBlur = 26 + Math.sin(time * 6) * 8;
    ctx.fillStyle = nova ? '#ffe9b0' : '#efe4ff';
    const ty = clamp(y - 190 * s, h * 0.16, h * 0.4);
    ctx.fillText(nova ? 'SUPERNOVA!' : 'DEEP SPACE!', w / 2, ty);
    ctx.shadowBlur = 0;
    ctx.restore();
  }
  function relColor(rel, cap) { let c = '#eef1ff'; for (let i = 1; i <= cap; i++) if (rel >= STOP[i] - 2) c = SS.TIERS[i].color; return c; }

  function updateFlight(dt, w, h, s) {
    const f = F;
    const t = (performance.now() - f.t0) / 1000;
    const prev = R.alt;
    let thrust = 0, shake = 0;
    const T = SS.TIERS[f.tier];
    if (t < f.IGNITE) {
      thrust = 0.35 + (t / f.IGNITE) * 0.4;
      shake = (Math.random() - 0.5) * 2.6;
      if (!f.fired.ignite) { f.fired.ignite = 1; f.sfx && f.sfx('ignite'); }
    } else if (f.tier > 0) {
      const u = clamp((t - f.IGNITE) / f.FLIGHT, 0, 1);
      const rel = STOP[f.tier] * (f.deep ? CURVE_DEEP(u) : CURVE(u));
      R.alt = f.base + rel;
      thrust = u < 1 ? 1 - 0.7 * u : 0.18;
      if (!f.fired.launch) { f.fired.launch = 1; f.sfx && f.sfx('launch', f.FLIGHT + 0.4); }
      for (let i = 1; i < f.tier; i++) if (!f.passed.has(i) && rel >= STOP[i]) { f.passed.add(i); flash[i] = 1; R.pop = 1; f.sfx && f.sfx('pass', i); }
      if (FX.sway) {
        // a lazy pendulum swing that grows, then calms right down before it lands
        const env = Math.sin(Math.PI * Math.min(1, u)) * (f.tier === 1 ? 0.55 : 1);
        const amp = Math.min(w * 0.06, 26 * s) * (SS.calm ? 0.35 : 1); // gentle: a soft drift, not a big swing
        const ph = (t - f.IGNITE) * f.swayW + f.swayP;
        const nx = amp * env * Math.sin(ph);
        const vx = dt > 0 ? (nx - f.sx) / dt : 0;
        f.sx = nx;
        R.tilt += (clamp(vx * 0.0016, -0.1, 0.1) - R.tilt) * Math.min(1, dt * 5);
      } else if (u < 1) R.tilt = Math.sin(t * 3.1) * 0.035 * (1 - u);
      // the target line throbs as you close in on a rare one
      if (f.deep && u > 0.72 && u < 1) flash[f.tier] = Math.max(flash[f.tier], ((u - 0.72) / 0.28) * (0.55 + 0.45 * Math.sin(t * 13)));
      if (u >= 1 && f.landedAt === null) {
        f.landedAt = t; R.pop = 1; lit[f.tier] = true; flash[f.tier] = 1; ring = 1;
        if (f.tier === MAXT) whiteout = 0.85;
        if (FX.rare && f.deep) f.kick = f.tier === MAXT ? 1 : 0.6;
        const mid = R.alt + 38 * s;
        A.burst(parts, w / 2, mid, T.color, f.tier === MAXT ? 140 : 40 + f.tier * 10, f.tier === MAXT ? 420 : 260, { ppa: 1 }, s);
        if (f.tier === MAXT) { A.burst(parts, w / 2, mid, '#ffe08a', 80, 300, { ppa: 1 }, s); A.burst(parts, w / 2, mid, '#ff5e9a', 60, 360, { ppa: 1 }, s); }
        f.sfx && f.sfx('land', f.tier);
        if (f.deep) f.sfx && f.sfx('deepHit');
        const mine = f;
        setTimeout(() => F === mine && mine.sfx && mine.sfx('suspense', mine.SUSPENSE - 0.4), 400);
        setTimeout(() => { if (F === mine && mine.onLand) { const cb = mine.onLand; mine.onLand = null; cb(); } }, f.SUSPENSE * 1000);
      }
    } else {
      // misfire: a sputtering hop, then it drops back to where it started
      const tt = t - f.IGNITE;
      if (tt < f.FLIGHT) {
        R.alt = f.base + STOP[0] * A.ease(tt / f.FLIGHT);
        thrust = Math.random() < 0.4 ? 0.04 : 0.75 * (1 - tt / f.FLIGHT);
        if (!f.fired.launch) { f.fired.launch = 1; f.sfx && f.sfx('misfire'); }
      } else {
        const ft = tt - f.FLIGHT;
        R.alt = Math.max(f.base, f.base + STOP[0] - 0.5 * 560 * ft * ft);
        R.tilt = Math.min(0.5, ft * 1.2);
        if (R.alt === f.base && f.landedAt === null) {
          f.landedAt = t;
          for (let i = 0; i < 40; i++) parts.add({ kind: 'smoke', x: w / 2 + (Math.random() - 0.5) * 30, a: f.base + 10, vx: (Math.random() - 0.5) * 300, va: 20 + Math.random() * 90, life: 1.2 + Math.random(), size: 10 + Math.random() * 14, grow: 20, drag: 0.96, alpha: 0.5, color: '#9aa3bd' });
          A.burst(parts, w / 2, f.base + 20, '#ff5d73', 30, 200, { ppa: 1 }, s);
          const mine = f;
          setTimeout(() => { if (F === mine && mine.onLand) { const cb = mine.onLand; mine.onLand = null; cb(); } }, 520);
        }
      }
    }
    if (f.landedAt !== null && f.sx) f.sx *= Math.pow(0.02, dt);
    if (f.kick) f.kick = Math.max(0, f.kick - dt * 2.2);
    let drawAlt = R.alt;
    if (f.landedAt !== null && f.tier > 0) {
      drawAlt = R.alt + A.settle(t - f.landedAt, 34);
      R.tilt = Math.sin((t - f.landedAt) * 7.5) * Math.exp(-3 * (t - f.landedAt)) * 0.12;
    } else if (f.landedAt !== null) {
      R.tilt *= Math.pow(0.02, dt);
    }
    if (f.deep) {
      const g = clamp((R.alt - f.base - STOP[3]) / (STOP[f.tier] - STOP[3]), 0, 1);
      dkT = f.landedAt !== null ? (t - f.landedAt > f.SUSPENSE + 0.6 ? 0.78 : 1) : g * g * (3 - 2 * g);
      const hold = f.landedAt === null || t - f.landedAt < f.SUSPENSE;
      if (hold && dk > 0.2 && t - beatAt > (f.landedAt !== null ? 0.95 : 0.8)) { beatAt = t; beat = 1; f.sfx && f.sfx('heartbeat'); }
      if (t - beatAt > 0.2 && t - beatAt < 0.24) beat = Math.max(beat, 0.7);
    }
    // pill appears once the answer chip has flown in
    if (f.answer && t >= f.pillAt && !f.pillShown) { f.pillShown = true; R.answer = f.answer; R.pop = 1; }
    // the tag wears its final rarity colour from the moment you lock in (set TAG_COLOR_FROM_START false to have it change colour as it climbs)
    R.pillColor = TAG_COLOR_FROM_START ? T.color : (f.tier === 0 ? (f.landedAt !== null ? T.color : '#eef1ff') : relColor(drawAlt - f.base, f.tier));
    R.pillLit = f.landedAt !== null;
    // contrail
    if (f.tier > 0 && t > f.IGNITE && f.landedAt === null) {
      f.trail += dt * (FX.trail ? 95 : 70);
      const sx = f.sx || 0, long = FX.trail ? f.FLIGHT + 3 : 2.6;
      while (f.trail >= 1) {
        f.trail--;
        const c = TAG_COLOR_FROM_START ? T.color : relColor(R.alt - f.base, f.tier);
        parts.add({ kind: 'spark', x: w / 2 + sx + (Math.random() - 0.5) * 6, a: R.alt - 6 - Math.random() * 14, vx: (Math.random() - 0.5) * 8, va: 0, life: long + Math.random() * 1.6, size: 1.2 + Math.random() * 1.8, drag: 0.99, color: Math.random() < 0.5 ? c : '#ffffff' });
        if (FX.trail && Math.random() < 0.16) parts.add({ kind: 'ring', x: w / 2 + sx + (Math.random() - 0.5) * 18, a: R.alt - 10 - Math.random() * 24, vx: (Math.random() - 0.5) * 10, va: 6 + Math.random() * 10, life: long + Math.random() * 2, size: 1.5 + Math.random() * 3, drag: 0.995, alpha: 0.75, color: Math.random() < 0.6 ? '#dfe7ff' : c });
      }
    }
    return { drawAlt, thrust, shake, vel: dt > 0 ? (R.alt - prev) / dt : 0 };
  }

  function drawLines(ctx, v, base, alpha) {
    for (let i = 1; i <= MAXT; i++) {
      const y = v.y(base + STOP[i]);
      if (y < -20 || y > v.h + 20) continue;
      const T = SS.TIERS[i], c = A.hex(T.color), on = lit[i], f = flash[i];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.setLineDash([7, 9]);
      ctx.lineWidth = on ? 2 : 1.2;
      ctx.strokeStyle = A.rgba(c, on ? 0.95 : 0.38 + f * 0.6);
      if (on || f > 0.05) { ctx.shadowColor = T.color; ctx.shadowBlur = 12 + f * 16; }
      ctx.beginPath(); ctx.moveTo(v.w * 0.05, y); ctx.lineTo(v.w * 0.95, y); ctx.stroke();
      ctx.setLineDash([]); ctx.shadowBlur = 0;
      ctx.font = `400 ${Math.round((v.w < 520 ? 14 : 17) * SS.font.monoK)}px ${SS.font.mono}`;
      ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = A.rgba(c, on ? 1 : 0.6 + f * 0.4);
      ctx.fillText(`${T.name} · ${T.points}`, v.w * 0.95, y - 5);
      ctx.restore();
    }
  }

  /* -------------------------------------------------------- sky painting */
  let img = null, rowC = null, rowG = null, colV = null;
  const STAR_LAYERS = [{ p: 0.22, n: 30, seed: 11, b: 0.55 }, { p: 0.5, n: 16, seed: 23, b: 0.8 }, { p: 1, n: 7, seed: 37, b: 1 }];
  const TILE = 90;

  // The low-res canvas only moves in whole art pixels (3 css px), which stutters at slow
  // speeds. So it is painted on the whole-pixel grid with one spare row above, and the
  // canvas element itself is shifted by the leftover fraction: perfectly smooth scrolling.
  function paintSky(w, h) {
    const nw = Math.ceil(w / PIX), nh = Math.ceil(h / PIX) + 2;
    if (nw !== W || nh !== H) {
      const widthChanged = nw !== W;
      W = nw; H = nh; skyCv.width = W; skyCv.height = H;
      skyCv.style.height = H * PIX + 'px';
      img = sctx.createImageData(W, H); rowC = new Array(H); rowG = new Float32Array(H); colV = new Float32Array(W);
      for (let x = 0; x < W; x++) { const dx = (x / W - 0.5) * 2; colV[x] = 1 - 0.28 * dx * dx; }
      if (widthChanged || !grounds) { idleQ = []; build(); }
    }
    const S = cam + ay, Sq = Math.floor(S / PIX) * PIX, shift = S - Sq;
    skyCv.style.transform = `translateY(${(shift - PIX).toFixed(2)}px)`;
    const camReal = cam;
    cam = Sq + PIX - ay; // paint as if the camera sat on the whole-pixel grid
    try {
      const aOf = (yLow) => cam + (ay - (yLow + 0.5) * PIX);
      const yOf = (a) => (ay - (a - cam)) / PIX; // low-res row of an altitude
      // 1) dithered gradient (only recomputed when the grid position changes)
      const gk = `${Sq},${W},${H}`;
      if (gk !== gradKey) { gradKey = gk; paintGradient(aOf); }
      sctx.putImageData(img, 0, 0);
      paintRest(w, h, aOf, yOf);
    } finally { cam = camReal; }
  }
  let gradKey = '';
  function paintGradient(aOf) {
    for (let y = 0; y < H; y++) {
      const a = aOf(y);
      rowC[y] = skyAt(a);
      const gl = a > -200 ? clamp(1 - a / 1000, 0, 1) : 0;
      rowG[y] = gl * gl;
    }
    const d = img.data;
    for (let y = 0; y < H; y++) {
      const c = rowC[y], g = rowG[y], by = (y & 3) * 4;
      for (let x = 0; x < W; x++) {
        const v = colV[x], dd = BAYER[by + (x & 3)], gx = g * (1 - Math.abs(x / W - 0.5) * 0.9);
        const i = (y * W + x) * 4;
        d[i] = q(c[0] * v + 200 * gx * 0.55, dd); d[i + 1] = q(c[1] * v + 90 * gx * 0.55, dd); d[i + 2] = q(c[2] * v + 90 * gx * 0.45, dd); d[i + 3] = 255;
      }
    }
  }

  function paintRest(w, h, aOf, yOf) {

    // 2) parallax star layers (thinner near the ground)
    const ayLow = ay / PIX;
    for (const L of STAR_LAYERS) {
      const off = (cam * L.p) / PIX;
      const t0 = Math.floor((off + ayLow - H) / TILE), t1 = Math.floor((off + ayLow) / TILE);
      for (let ti = t0; ti <= t1; ti++) {
        const r = A.mulberry((hash(ti, L.seed) * 4294967296) >>> 0);
        for (let k = 0; k < L.n; k++) {
          const x = (r() * W) | 0, Y = (ti + r()) * TILE, br = r(), ph = r() * TAU, sp = 0.5 + r() * 2.5, keep = r();
          const ys = ayLow - (Y - off);
          if (ys < -2 || ys > H + 2) continue;
          const wa = aOf(ys);
          if (keep > 0.35 + 0.65 * smooth(-200, 2200, wa)) continue;
          const tw = 0.55 + 0.45 * Math.sin(time * sp + ph);
          sctx.globalAlpha = clamp(L.b * tw * (0.45 + br * 0.55), 0, 1);
          sctx.fillStyle = br > 0.85 ? '#ffe2c4' : br > 0.6 ? '#c4d6ff' : '#ffffff';
          sctx.fillRect(x, ys | 0, 1, 1);
          if (br > 0.93 && tw > 0.8 && L.p > 0.4) {
            sctx.globalAlpha = (tw - 0.8) * 4;
            sctx.fillRect(x - 1, ys | 0, 1, 1); sctx.fillRect(x + 1, ys | 0, 1, 1); sctx.fillRect(x, (ys | 0) - 1, 1, 1); sctx.fillRect(x, (ys | 0) + 1, 1, 1);
          }
        }
      }
    }
    sctx.globalAlpha = 1;

    // 3) the levels: planets, clouds, satellites...
    const top = aOf(-60), bottom = aOf(H + 60);
    for (const o of objs) {
      if (o.a < bottom - 400 || o.a > top + 400) continue;
      if (o.aurora) { drawAurora(yOf(o.a)); continue; }
      if (o.comet) { drawComet(o.x * W, yOf(o.a)); continue; }
      if (!o.sprite) { if (o.gen) o.sprite = o.gen(); else continue; }
      if (o.front) continue; // drawn in front of the rocket on the stage
      const sw = o.sprite.width, sh = o.sprite.height;
      let x = o.x * W;
      if (o.move) x = (((time * o.move) / 1 + o.phase * (W + 40)) % (W + 40) + (W + 40)) % (W + 40) - 20;
      if (o.drift) x = (((x + time * o.drift) % (W + sw)) + W + sw) % (W + sw) - sw / 2;
      let y = yOf(o.a);
      if (o.bob) y += Math.sin(time * 0.9) * 1.5;
      sctx.drawImage(o.sprite, Math.round(x - sw / 2), Math.round(y - sh / 2));
      if (o.hole) holeSparkles(x, y, sw);
    }

    // 4) shooting stars, only once you're off the ground
    nextShoot -= 1 / 60;
    if (!shooting && nextShoot <= 0) { shooting = { x: W * (0.3 + Math.random() * 0.7), y: H * Math.random() * 0.45, vx: -(90 + Math.random() * 60), vy: 35 + Math.random() * 25, life: 1 }; nextShoot = 5 + Math.random() * 8; }
    if (shooting) {
      shooting.x += shooting.vx / 60; shooting.y += shooting.vy / 60; shooting.life -= 1.3 / 60;
      for (let k = 0; k < 10; k++) {
        sctx.globalAlpha = Math.max(0, shooting.life) * (1 - k / 10);
        sctx.fillStyle = k < 2 ? '#ffffff' : '#bcd2ff';
        sctx.fillRect((shooting.x - shooting.vx * 0.012 * k) | 0, (shooting.y - shooting.vy * 0.012 * k) | 0, 1, 1);
      }
      sctx.globalAlpha = 1;
      if (shooting.life <= 0) shooting = null;
    }

    // 5) the launch site
    const gs = view.complex ? grounds.full : grounds.plain;
    const gy = Math.round(yOf(0) - gs.padRow);
    if (gy < H) {
      sctx.drawImage(gs.c, 0, gy);
      const below = gy + gs.c.height;
      if (below < H) { sctx.fillStyle = '#0b0822'; sctx.fillRect(0, below, W, H - below); }
      if (gs.tower) { sctx.fillStyle = Math.floor(time * 1.6) % 2 ? '#ff4f6d' : '#3a0d1c'; sctx.fillRect(gs.tower.x, gy + gs.tower.y, 1, 1); }
    }
  }

  function drawAurora(yc) {
    if (yc < -60 || yc > H + 60) return;
    for (let x = 0; x < W; x++) {
      const wv = Math.sin(x * 0.05 + time * 0.6) * 6 + Math.sin(x * 0.013 + time * 0.25) * 12;
      const str = 0.5 + 0.5 * Math.sin(x * 0.11 + time * 1.3 + Math.sin(x * 0.03) * 2);
      const top = yc + wv - 22;
      for (let s = 0; s < 5; s++) {
        sctx.globalAlpha = str * (0.34 - s * 0.06);
        sctx.fillStyle = s < 2 ? '#7dffc4' : s < 4 ? '#3fd6a0' : '#7a5cff';
        sctx.fillRect(x, (top + s * 7) | 0, 1, 7);
      }
    }
    sctx.globalAlpha = 1;
  }
  function drawComet(x, y) {
    if (y < -60 || y > H + 60) return;
    for (let k = 0; k < 40; k++) {
      sctx.globalAlpha = (1 - k / 40) * 0.7;
      sctx.fillStyle = k < 4 ? '#ffffff' : k % 3 ? '#9fe8ff' : '#c8b6ff';
      const wob = Math.sin(time * 3 + k * 0.4) * (k / 40) * 2;
      sctx.fillRect((x + k * 1.6) | 0, (y - k * 0.9 + wob) | 0, k < 6 ? 2 : 1, 1);
    }
    sctx.globalAlpha = 1;
    sctx.fillStyle = '#ffffff'; sctx.fillRect(x - 1 | 0, y - 1 | 0, 3, 3);
  }
  function holeSparkles(x, y, sw) {
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * TAU, e = (1.3 + Math.random() * 0.9) * sw / 4.6;
      sctx.globalAlpha = 0.4 + Math.random() * 0.6;
      sctx.fillStyle = Math.random() < 0.5 ? '#fff2c8' : '#ff9a5c';
      sctx.fillRect((x + Math.cos(a) * e) | 0, (y + Math.sin(a) * e * 0.24) | 0, 1, 1);
    }
    sctx.globalAlpha = 1;
  }

  /* -------------------------------------------------------------- frame */
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (document.hidden) return;
    time += dt;
    const { ctx, w, h } = A.fit(stageCv);
    const k = clamp(Math.min(w, h) / 760, 0.72, 1.25), s = k * 1.05;

    // flight / hover
    let drawAlt = R.alt, thrust = 0, shake = 0, vel = 0;
    if (F) ({ drawAlt, thrust, shake, vel } = updateFlight(dt, w, h, s));
    else if (R.visible) {
      // waiting for an answer: the rocket idles, revs on every keystroke, and rumbles as time runs out
      const hover = R.alt > 0 ? Math.sin(time * 1.8) * 3 : 0;
      drawAlt = R.alt + hover + R.rev * 4;
      thrust = (R.alt > 0 ? 0.1 : 0.05) + Math.random() * 0.06 + R.rev * 0.55 + R.tension * 0.25;
      shake = (Math.random() - 0.5) * (R.rev * 2.4 + R.tension * R.tension * 3.2) * s;
      R.tilt *= Math.pow(0.05, dt);
    }
    R.rev = Math.max(0, R.rev - dt * 2.2);
    R.pop = Math.max(0, R.pop - dt * 3.2);

    // camera
    const ayT = anchorTarget(h);
    if (first) { ay = ayT; first = false; }
    ay += (ayT - ay) * Math.min(1, dt * 3.2);
    if (F && F.landedAt === null) {
      // locked to the rocket (any gap left from before the launch melts away), so the
      // world scrolls exactly as smoothly as the flight curve itself
      if (F.camOff == null) F.camOff = cam - R.alt;
      F.camOff *= Math.pow(0.03, dt);
      cam = R.alt + F.camOff;
    } else {
      if (F) camT = R.alt;
      else if (view.tour) { camT += dt * 55; if (camT > 64000) { camT = 0; cam = 0; } }
      cam += (camT - cam) * Math.min(1, dt * (view.tour ? 8 : 4));
    }

    paintSky(w, h);

    // stage
    ctx.clearRect(0, 0, w, h);
    const v = { w, h, k, ppa: 1, y: (a) => ay - (a - cam) };
    const kick = F && F.kick && !SS.calm ? F.kick * F.kick * 9 * s : 0;
    const rx = w / 2 + (F ? F.sx || 0 : 0) + (SS.calm ? shake * 0.15 : shake) + (Math.random() - 0.5) * kick;
    const ry = v.y(drawAlt) + (Math.random() - 0.5) * kick;
    // the answer tag hangs back a moment as the rocket swings, then catches up
    if (tagX == null || !R.visible || Math.abs(tagX - rx) > w) tagX = rx;
    tagX += (rx - tagX) * Math.min(1, dt * 8);
    if (R.visible && thrust > 0.02) A.emitExhaust(parts, rx, drawAlt, vel, thrust, dt, v, s);
    parts.update(dt);
    for (let i = 0; i <= MAXT; i++) flash[i] = Math.max(0, flash[i] - dt * 1.6);
    ring = Math.max(0, ring - dt * 0.9);
    whiteout = Math.max(0, whiteout - dt * 1.2);
    linesA += (linesT - linesA) * Math.min(1, dt * 4);
    dk += (dkT - dk) * Math.min(1, dt * 2.6);
    beat = Math.max(0, beat - dt * 4);
    R.pillA += ((R.answer ? 1 : 0) - R.pillA) * Math.min(1, dt * 6);

    if (FX.dust && (R.visible || view.tour)) drawDust(ctx, v, cam, F && F.landedAt === null ? vel : (view.tour ? 55 : 0));
    if (linesA > 0.01) {
      drawLines(ctx, v, linesBase, linesA);
      if (FX.facts) drawFacts(ctx, v, linesBase, linesA);
      if (FX.ruler && R.visible) drawRuler(ctx, v, linesBase, linesA, drawAlt, !!(F && F.landedAt === null));
    }
    parts.draw(ctx, v);

    // speed lines while climbing fast
    if (vel > 650) {
      ctx.strokeStyle = `rgba(220,230,255,${clamp((vel - 650) / 3000, 0, 0.1)})`;
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 0.618) % 1) * w, sy0 = ((i * 0.383) % 1);
        if (Math.abs(sx - rx) < 40 * s) continue;
        const len = (0.4 + ((i * 0.27) % 0.6)) * vel * 0.07;
        const y = ((sy0 * h * 1.4 + time * vel * 0.9) % (h * 1.4)) - h * 0.2;
        ctx.beginPath(); ctx.moveTo(sx, y); ctx.lineTo(sx, y + len); ctx.stroke();
      }
    }
    if (ring > 0 && F) {
      const c = SS.TIERS[F.tier].color;
      ctx.save(); ctx.strokeStyle = c; ctx.globalAlpha = ring; ctx.lineWidth = 3 * ring + 1; ctx.shadowColor = c; ctx.shadowBlur = 20;
      ctx.beginPath(); ctx.arc(rx, ry - 36 * s, (1 - ring) * 160 * s + 20, 0, TAU); ctx.stroke(); ctx.restore();
    }
    if (R.visible) {
      A.drawRocket(ctx, rx, ry, s, { thrust, accent: R.color, tilt: R.tilt, skin: SS.skin });
      // altimeter callout: which level of the sky the rocket is in right now
      const z = zoneAt(drawAlt);
      if (z !== zoneName) { if (zoneName) zoneFlash = 1; zoneName = z; }
      zoneFlash = Math.max(0, zoneFlash - dt * 1.2);
      const fs = Math.round((w < 520 ? 15 : 18) * (1 + zoneFlash * 0.15));
      // (left of the rocket: tier labels live on the right)
      const tx = rx - 30 * s, ty = ry - 52 * s;
      ctx.save();
      ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
      ctx.font = `400 ${Math.round(fs * SS.font.monoK)}px ${SS.font.mono}`;
      ctx.globalAlpha = 0.62 + zoneFlash * 0.38;
      ctx.fillStyle = zoneFlash > 0.05 ? '#ffe08a' : '#cfd6ff';
      if (zoneFlash > 0.05) { ctx.shadowColor = '#ffe08a'; ctx.shadowBlur = 10 * zoneFlash; }
      ctx.fillText(`◆ ${z}`, tx, ty);
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#cfd6ff';
      ctx.font = `400 ${Math.round(fs * 0.85 * SS.font.monoK)}px ${SS.font.mono}`;
      ctx.fillText(F && F.tier > 0 && FX.ruler ? fmtKm(kmAt(drawAlt - F.base)) : `ALT ${Math.max(0, Math.round(drawAlt)).toLocaleString('en-US')}`, tx, ty + fs * 0.95);
      ctx.restore();
    }

    // clouds that pass in front of the rocket
    ctx.imageSmoothingEnabled = false;
    for (const o of objs) {
      if (!o.front || !o.sprite) continue;
      const y = ay - (o.a - cam); // css px, unrounded: scrolls smoothly
      if (y < -120 || y > h + 120) continue;
      const sw = o.sprite.width, sh = o.sprite.height;
      const x = (((o.x * W + time * o.drift) % (W + sw)) + W + sw) % (W + sw) - sw / 2;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(o.sprite, Math.round(x - sw / 2) * PIX, y - (sh * PIX) / 2, sw * PIX, sh * PIX);
    }
    ctx.globalAlpha = 1;

    if (R.visible && R.answer && R.pillA > 0.02) {
      ctx.globalAlpha = R.pillA;
      const lag = FX.sway ? clamp((tagX - rx) * 0.004, -0.08, 0.08) : 0;
      A.drawPill(ctx, FX.sway ? tagX : rx, ry - 80 * s - 10, R.answer.toUpperCase(), R.pillColor, {
        size: Math.round(17 * k), lit: R.pillLit, tint: R.pillColor !== '#eef1ff',
        glow: R.pillLit ? 22 : R.pop * 18, maxW: w - 24, scale: 1 + R.pop * 0.22, tilt: R.tilt * 0.8 - lag,
      });
      ctx.globalAlpha = 1;
    }
    if (dk > 0.01) A.deepCut(ctx, w, h, rx, ry - 60 * s, dk, beat, tint, tintColor);
    // (above the vignette, so the rare-landing rays and title shine through it)
    if (FX.rare && F && F.deep && F.landedAt !== null) drawRare(ctx, w, h, rx, ry - 40 * s, F, (performance.now() - F.t0) / 1000, s);
    if (whiteout > 0) { ctx.fillStyle = `rgba(255,240,220,${whiteout * 0.6})`; ctx.fillRect(0, 0, w, h); }
  }
  requestAnimationFrame(frame);

  /* ---------------------------------------------------------------- API */
  function endFlight() {
    if (!F) return;
    if (F.tier > 0) R.alt = F.base + STOP[F.tier]; else R.alt = F.base;
    F = null;
  }

  SS.world = {
    // a keystroke: a burst of thrust and a little hop
    rev(n = 0.35) { R.rev = Math.min(1, R.rev + n); },
    // 0..1, how close the clock is to running out
    tension(x) { R.tension = clamp(x || 0, 0, 1); },
    get alt() { return Math.max(0, Math.round(R.alt)); },
    get zone() { return zoneAt(cam); },
    get flying() { return !!(F && F.landedAt === null); },

    // Settle the world for a screen. o.alt: where my rocket rests; o.rocket: its colour (or null
    // to hide it); o.bottom: css px from the bottom of the screen to the rocket's base
    // (o.frac: same as a fraction of the height); o.complex: draw the launch tower.
    show(o = {}) {
      const alt = Math.max(0, o.alt || 0);
      const wasTour = view.tour;
      view = { bottom: o.bottom == null ? 140 : o.bottom, frac: o.frac == null ? null : o.frac, complex: o.complex !== false, tour: !!o.tour };
      // home: the camera drifts up through the levels (leaving it, the camera sweeps back down)
      if (o.tour) { R.visible = false; if (F) endFlight(); if (!wasTour) camT = cam; linesT = 0; dkT = 0; R.answer = null; return; }
      R.visible = !!o.rocket;
      if (o.rocket) R.color = o.rocket;
      if (F && !(F.landedAt === null && Math.abs(F.base + STOP[F.tier] - alt) < 2)) endFlight();
      // (the camera always glides to the new spot, even a long way: never a cut)
      if (!F) R.alt = alt;
      if (!o.keepPill) R.answer = null;
      linesT = 0; dkT = 0; lit.fill(false);
      R.tension = 0;
      camT = alt;
      if (o.instant) { cam = alt; first = true; }
    },

    // Launch my rocket from where it rests. Returns { stop } which just detaches callbacks:
    // the flight itself always finishes, so the sky never jumps.
    launch(o) {
      endFlight();
      const tier = clamp(o.tier | 0, 0, MAXT);
      const deep = tier >= 5;
      R.visible = true;
      if (o.color) R.color = o.color;
      R.answer = null; R.tilt = 0; R.tension = 0; R.rev = 0;
      lit.fill(false); flash.fill(0);
      linesBase = R.alt; linesT = 1;
      tint = tier === MAXT ? [40, 8, 0] : [14, 0, 34];
      tintColor = SS.TIERS[tier].color;
      dkT = 0;
      F = {
        tier, deep, base: R.alt, t0: performance.now(), IGNITE: 0.2,
        FLIGHT: FLIGHT_S[tier],
        SUSPENSE: deep ? 1.9 : 1.4,
        answer: o.answer || '', pillAt: (o.pillDelay || 0) / 1000, pillShown: false,
        sfx: o.sfx, onLand: o.onLand, landedAt: null, passed: new Set(), fired: {}, trail: 0,
        sx: 0, kick: 0, swayW: 1.7 + Math.random() * 0.3, swayP: Math.random() < 0.5 ? 0 : Math.PI,
      };
      const mine = F;
      return { stop() { if (mine) { mine.onLand = null; } } };
    },

    // where the answer tag will sit (css px), for the fly-in animation
    pillPos() {
      const h = stageCv.clientHeight || window.innerHeight, w = stageCv.clientWidth || window.innerWidth;
      const k = clamp(Math.min(w, h) / 760, 0.72, 1.25), s = k * 1.05;
      return { x: w / 2, y: ay - (R.alt - cam) - 80 * s - 10 - 16 * k };
    },
  };
})();
