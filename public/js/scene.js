/* STARSHOT — canvas scenes: menu sky, rocket launches, celebration effects. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});

  SS.TIERS = [
    { key: 'misfire', name: 'MISFIRE', points: 0, color: '#ff5d73', blurb: 'Not on our star charts.', dist: '0 km', emoji: '💥' },
    { key: 'liftoff', name: 'LIFTOFF', points: 10, color: '#9fb3d9', blurb: 'The answer everyone blurts out.', dist: '12 km', emoji: '☁️' },
    { key: 'strato', name: 'STRATOSPHERE', points: 15, color: '#6ee7b7', blurb: 'Common, but you got off the ground.', dist: '40 km', emoji: '🎈' },
    { key: 'orbit', name: 'LOW ORBIT', points: 30, color: '#4fd8ff', blurb: 'Cruising with the crowd.', dist: '400 km', emoji: '🛰️' },
    { key: 'moon', name: 'MOONSHOT', points: 60, color: '#f5e6a8', blurb: 'Past the atmosphere. Nice.', dist: '384,400 km', emoji: '🌕' },
    { key: 'deep', name: 'DEEP SPACE', points: 85, color: '#b388ff', blurb: 'Few fly this far.', dist: '225 million km', emoji: '🪐' },
    { key: 'nova', name: 'SUPERNOVA', points: 100, color: '#ff8a4c', blurb: 'Practically nobody said that.', dist: '4.5 billion km', emoji: '✨' },
  ];
  const MAXT = SS.TIERS.length - 1; // 6 = supernova
  SS.MAXT = MAXT;
  SS.PLAYER_COLORS = ['#ff6b6b', '#ffb84d', '#ffe066', '#4ade80', '#38bdf8', '#818cf8', '#c084fc', '#f472b6'];
  // fonts the canvases draw with (Settings → Fonts swaps them; K scales a font to the default's size)
  SS.font = SS.font || { mono: '"VT323", ui-monospace, monospace', display: '"Pixelify Sans", system-ui, sans-serif', monoK: 1, displayK: 1 };

  // World altitudes (in "units") where each tier's rocket stops.
  const STOP = [150, 700, 1100, 1500, 2500, 3600, 4900];
  const TOP = 5800;

  /* -------------------------------------------------------------- utils */
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
  const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const hex = (h) => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  const TAU = Math.PI * 2;
  // hue/sat/light → [r, g, b]
  const hsl = (h, s, l) => {
    s /= 100; l /= 100;
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
    return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))];
  };

  function mulberry(a) {
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Steady-climb curve: quick push off the pad, long constant-speed cruise
  // (so you can watch every line go by), then a soft brake into the stop.
  // Velocity is continuous across all three phases.
  const ACC = 0.1, DEC = 0.18, VC = 1 / (1 - ACC / 2 - DEC / 2);
  function ease(u) {
    u = clamp(u, 0, 1);
    if (u < ACC) return (VC * u * u) / (2 * ACC);
    if (u < 1 - DEC) return VC * (ACC / 2 + (u - ACC));
    const r = u - (1 - DEC);
    return VC * (ACC / 2 + (1 - ACC - DEC) + r - (r * r) / (2 * DEC));
  }
  // Settle after the stop: small overshoot, spring back, then it keeps hovering.
  function settle(t, amp) {
    return amp * Math.exp(-3.2 * t) * Math.sin(7.5 * t) + Math.sin(t * 1.7) * amp * 0.16 * Math.min(1, t);
  }

  // Colour of the answer label once it has climbed past `alt`: it takes on the
  // colour of the highest tier line it has crossed.
  function tierColorAt(alt, cap) {
    let c = '#eef1ff';
    for (let i = 1; i <= cap; i++) if (alt >= STOP[i] - 2) c = SS.TIERS[i].color;
    return c;
  }

  function fit(canvas) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTierLines(ctx, v, lit, flash) {
    for (let i = 1; i <= MAXT; i++) {
      const y = v.y(STOP[i]);
      if (y < -20 || y > v.h + 20) continue;
      const T = SS.TIERS[i];
      const c = hex(T.color);
      const on = lit[i];
      const f = flash[i] || 0;
      ctx.save();
      ctx.setLineDash([7, 9]);
      ctx.lineWidth = on ? 2 : 1.2;
      ctx.strokeStyle = rgba(c, on ? 0.95 : 0.38 + f * 0.6);
      if (on || f > 0.05) { ctx.shadowColor = T.color; ctx.shadowBlur = 12 + f * 16; }
      ctx.beginPath(); ctx.moveTo(v.lineX0, y); ctx.lineTo(v.lineX1, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      const fs = v.labelSize || 12;
      ctx.font = `400 ${Math.round(fs * 1.3 * SS.font.monoK)}px ${SS.font.mono}`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = rgba(c, on ? 1 : 0.6 + f * 0.4);
      ctx.fillText(`${T.name} · ${T.points}`, v.lineX1, y - 5);
      ctx.restore();
    }
  }

  function drawRocket(ctx, x, y, s, o) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(o.tilt || 0);
    ctx.scale(s, s);
    const thrust = o.thrust || 0;
    const skin = o.skin || null;
    if (thrust > 0.02) {
      const fl = 0.85 + Math.random() * 0.3;
      const len = (18 + 46 * thrust) * fl;
      // flame colours: the skin's (rainbow skins cycle through the hues)
      let fc = null;
      if (skin) {
        fc = skin.flame.map(hex);
        if (skin.rainbow) { const hh = (performance.now() / 6) % 360; fc[2] = hsl(hh, 95, 62); fc[1] = hsl((hh + 50) % 360, 100, 78); }
      }
      const c1 = fc ? fc[1] : [255, 214, 110], c2 = fc ? fc[2] : [255, 120, 60];
      const glow = ctx.createRadialGradient(0, 8, 0, 0, 8, 34 + 30 * thrust);
      glow.addColorStop(0, rgba(c2.map((v, i) => Math.round((v + c1[i]) / 2)), 0.35 * thrust + 0.1));
      glow.addColorStop(1, rgba(c2, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(-70, -40, 140, 130);
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, 'rgba(255,255,235,1)');
      g.addColorStop(0.25, rgba(c1, 0.95));
      g.addColorStop(0.6, rgba(c2, 0.8));
      g.addColorStop(1, fc ? rgba(c2, 0) : 'rgba(255,60,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-7.5, 0);
      ctx.quadraticCurveTo(-10, len * 0.45, 0, len);
      ctx.quadraticCurveTo(10, len * 0.45, 7.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.ellipse(0, 3, 4, 7 * thrust + 2, 0, 0, TAU); ctx.fill();
    }
    const accent = o.accent || '#ff5e7a';
    // fins
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(-22, 2); ctx.lineTo(-10, -3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -22); ctx.lineTo(22, 2); ctx.lineTo(10, -3); ctx.closePath(); ctx.fill();
    // nozzle
    ctx.fillStyle = '#3a4160';
    ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(6, -3); ctx.lineTo(8, 2); ctx.lineTo(-8, 2); ctx.closePath(); ctx.fill();
    // body
    const body = new Path2D();
    body.moveTo(-10.5, -3);
    body.lineTo(-10.5, -40);
    body.quadraticCurveTo(-10.5, -60, 0, -74);
    body.quadraticCurveTo(10.5, -60, 10.5, -40);
    body.lineTo(10.5, -3);
    body.closePath();
    const bg = ctx.createLinearGradient(-11, 0, 11, 0);
    const bc = skin ? skin.body : ['#b8c2e0', '#ffffff', '#e4e9f8', '#8e9ac0'];
    bg.addColorStop(0, bc[0]); bg.addColorStop(0.35, bc[1]); bg.addColorStop(0.7, bc[2]); bg.addColorStop(1, bc[3]);
    ctx.fillStyle = bg;
    ctx.fill(body);
    ctx.save();
    ctx.clip(body);
    ctx.fillStyle = accent;
    ctx.fillRect(-12, -76, 24, 17);
    ctx.fillRect(-12, -12, 24, 4);
    ctx.fillStyle = 'rgba(0,0,30,0.12)';
    ctx.fillRect(4, -76, 8, 80);
    ctx.restore();
    // center fin
    ctx.fillStyle = accent;
    ctx.fillRect(-1.5, -16, 3, 16);
    // window
    ctx.fillStyle = '#18214a';
    ctx.beginPath(); ctx.arc(0, -38, 5.8, 0, TAU); ctx.fill();
    ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.fillStyle = 'rgba(150,225,255,0.75)';
    ctx.beginPath(); ctx.arc(-1.8, -39.8, 2, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawPill(ctx, x, y, text, color, o = {}) {
    const fs = o.size || 16;
    ctx.save();
    if (o.scale && o.scale !== 1) { ctx.translate(x, y); ctx.scale(o.scale, o.scale); ctx.translate(-x, -y); }
    if (o.tilt) { ctx.translate(x, y); ctx.rotate(o.tilt); ctx.translate(-x, -y); }
    ctx.font = `700 ${Math.round(fs * SS.font.displayK)}px ${SS.font.display}`;
    let t = text;
    const maxW = o.maxW || 9999;
    while (ctx.measureText(t).width > maxW - fs * 1.6 && t.length > 3) t = t.slice(0, -2);
    if (t !== text) t = t.slice(0, -1) + '…';
    const tw = ctx.measureText(t).width;
    const pw = tw + fs * 1.6, ph = fs * 1.9;
    const px = x - pw / 2, py = y - ph;
    if (o.glow) { ctx.shadowColor = color; ctx.shadowBlur = o.glow; }
    roundRect(ctx, px, py, pw, ph, ph / 2);
    ctx.fillStyle = 'rgba(9,12,34,0.88)';
    ctx.fill();
    ctx.shadowBlur = 0;
    const tinted = o.lit || o.tint;
    ctx.lineWidth = o.lit ? 2.5 : tinted ? 1.8 : 1.2;
    ctx.strokeStyle = tinted ? color : 'rgba(200,210,255,0.35)';
    ctx.stroke();
    ctx.fillStyle = tinted ? color : '#eef1ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, x, py + ph / 2 + 1);
    ctx.restore();
    return { w: pw, h: ph };
  }

  /* --------------------------------------------------------- particles */

  function fireColor(u) {
    const stops = [[255, 255, 230], [255, 210, 110], [255, 130, 60], [230, 60, 80], [80, 30, 60]];
    const f = clamp(u, 0, 0.999) * (stops.length - 1);
    const i = Math.floor(f);
    return rgba(mix(stops[i], stops[i + 1], f - i));
  }

  class Particles {
    constructor() { this.list = []; }
    add(p) { p.max = p.life; this.list.push(p); if (this.list.length > 2600) this.list.shift(); }
    update(dt) {
      for (const p of this.list) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.a += p.va * dt;
        if (p.drag) { const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.va *= d; }
        if (p.grow) p.size += p.grow * dt;
        if (p.g) p.va -= p.g * dt;
      }
      this.list = this.list.filter((p) => p.life > 0);
    }
    draw(ctx, v) {
      for (const p of this.list) {
        const y = v.y(p.a);
        if (y < -60 || y > v.h + 60) continue;
        const t = p.life / p.max;
        if (p.kind === 'fire') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(t * 0.9, 0, 1);
          ctx.fillStyle = fireColor(1 - t);
          ctx.beginPath(); ctx.arc(p.x, y, p.size * (0.35 + t * 0.75), 0, TAU); ctx.fill();
        } else if (p.kind === 'ring') {
          // a hollow little ring of stardust (the rocket's trail)
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(t * (p.alpha || 0.7), 0, 1);
          ctx.strokeStyle = p.color; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(p.x, y, p.size, 0, TAU); ctx.stroke();
        } else if (p.kind === 'spark') {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = clamp(t, 0, 1);
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(p.x, y, p.size * (0.4 + t * 0.6), 0, TAU); ctx.fill();
        } else {
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = clamp(t * (p.alpha || 0.4), 0, 1);
          ctx.fillStyle = p.color || '#cfd6e6';
          ctx.beginPath(); ctx.arc(p.x, y, p.size, 0, TAU); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  function emitExhaust(parts, x, alt, vel, thrust, dt, v, s) {
    const n = Math.round(thrust * 300 * dt * (0.6 + s * 0.6)) + (Math.random() < thrust ? 1 : 0);
    for (let i = 0; i < n; i++) {
      parts.add({
        kind: 'fire', x: x + (Math.random() - 0.5) * 7 * s, a: alt - (Math.random() * 10 * s) / v.ppa,
        vx: (Math.random() - 0.5) * 50 * s, va: vel * 0.3 - ((180 + Math.random() * 200) * s) / v.ppa,
        life: 0.25 + Math.random() * 0.35, size: (4 + Math.random() * 5) * s, drag: 0.97,
      });
    }
    if (alt < 1000 || thrust < 0.4) {
      const m = Math.round(thrust * (alt < 300 ? 70 : 25) * dt * 2) + (Math.random() < 0.3 * thrust ? 1 : 0);
      for (let i = 0; i < m; i++) {
        parts.add({
          kind: 'smoke', x: x + (Math.random() - 0.5) * 12 * s, a: alt - (20 * s) / v.ppa,
          vx: (Math.random() - 0.5) * (alt < 40 ? 260 : 60) * s, va: vel * 0.1 - ((30 + Math.random() * 60) * s) / v.ppa,
          life: 1.2 + Math.random() * 1.5, size: (6 + Math.random() * 10) * s, grow: 16 * s, drag: 0.975,
          alpha: alt < 1200 ? 0.35 : 0.15, color: alt < 900 ? '#d4dbea' : '#8f98bd',
        });
      }
    }
  }

  function burst(parts, x, alt, color, n, speed, v, s) {
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * TAU;
      const sp = (0.3 + Math.random() * 0.7) * speed * s;
      parts.add({ kind: 'spark', x, a: alt, vx: Math.cos(ang) * sp, va: (Math.sin(ang) * sp) / v.ppa, life: 0.7 + Math.random() * 0.8, size: (1.5 + Math.random() * 2.5) * s, drag: 0.95, color });
    }
  }

  function vignette(ctx, v) {
    const g = ctx.createRadialGradient(v.w / 2, v.h / 2, Math.min(v.w, v.h) * 0.35, v.w / 2, v.h / 2, Math.max(v.w, v.h) * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,10,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, v.w, v.h);
  }

  /* ------------------------------------------------ ascend transition */
  // Between prompts: an ordered-dither pixel dissolve sweeps down over the screen
  // (the new prompt is swapped in underneath while it's covered), then sweeps away,
  // while a little golden comet streaks across. play() returns ms until fully covered.
  SS.warp = (() => {
    const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
      3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
    const IN = 440, HOLD = 140, OUT = 620, CO0 = 180, CO = 2300, CELL = 6;
    let cv = null, t0 = 0, raf = 0, small = null, sctx = null, img = null, trail = [];
    function coverLeft() { return cv ? Math.max(0, IN - (performance.now() - t0)) : 0; }
    function stop() { cancelAnimationFrame(raf); if (cv) cv.remove(); cv = null; trail = []; }
    function frame(nowT) {
      if (!cv) return;
      const e = nowT - t0;
      if (e > Math.max(IN + HOLD + OUT, CO0 + CO) + 60) { stop(); return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const W = window.innerWidth, H = window.innerHeight;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const pin = clamp(e / IN, 0, 1), pout = clamp((e - IN - HOLD) / OUT, 0, 1);
      if (pout < 1) {
        const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
        if (!small || small.width !== cols || small.height !== rows) {
          small = document.createElement('canvas'); small.width = cols; small.height = rows;
          sctx = small.getContext('2d'); img = sctx.createImageData(cols, rows);
        }
        const d = img.data;
        const a = pin * 1.12, b = pout * 1.12;
        for (let y = 0; y < rows; y++) {
          const yy = (y / rows) * 0.5;
          for (let x = 0; x < cols; x++) {
            const th = (BAYER[((y & 7) << 3) | (x & 7)] / 64) * 0.55 + yy;
            const si = a - th, so = b - th;
            const o = (y * cols + x) * 4;
            if (si > 0 && so <= 0) {
              if (si < 0.05) { d[o] = 79; d[o + 1] = 216; d[o + 2] = 255; d[o + 3] = 255; }        // leading edge: cyan
              else if (so > -0.05) { d[o] = 255; d[o + 1] = 94; d[o + 2] = 154; d[o + 3] = 230; } // trailing edge: pink
              else { d[o] = 6; d[o + 1] = 9; d[o + 2] = 24; d[o + 3] = 255; }
            } else d[o + 3] = 0;
          }
        }
        sctx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, cols * CELL, rows * CELL);
      }
      // golden comet
      const c = (e - CO0) / CO;
      if (c > 0 && c < 1) {
        const x = -40 + (W + 80) * c, y = H * (0.3 + 0.06 * c) - Math.sin(c * Math.PI) * H * 0.05;
        trail.unshift({ x, y }); if (trail.length > 26) trail.pop();
        trail.forEach((p, i) => {
          const f = 1 - i / trail.length, sz = Math.max(2, Math.round(7 * f));
          ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.7 * f})` : `rgba(255,201,74,${0.75 * f})`;
          ctx.fillRect(Math.round(p.x - sz / 2 - i * 1.5), Math.round(p.y - sz / 2 + Math.sin(i * 1.3 + e / 90) * 2), sz, sz);
        });
        const g = ctx.createRadialGradient(x, y, 2, x, y, 34);
        g.addColorStop(0, 'rgba(255,236,150,0.75)'); g.addColorStop(1, 'rgba(255,190,60,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 34, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffc94a'; ctx.fillRect(Math.round(x - 6), Math.round(y - 6), 12, 12);
        ctx.fillStyle = '#fff7d6'; ctx.fillRect(Math.round(x - 3), Math.round(y - 3), 6, 6);
      }
      raf = requestAnimationFrame(frame);
    }
    return {
      get active() { return !!cv; },
      play() {
        if (cv) return coverLeft();
        cv = document.createElement('canvas');
        cv.className = 'warp-canvas';
        cv.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cv);
        t0 = performance.now();
        raf = requestAnimationFrame(frame);
        return IN;
      },
      stop,
    };
  })();

  // Heavy vignette for rare answers: the world closes in around the rocket,
  // cinema bars slide in, film grain, and the edges throb with each heartbeat.
  function deepCut(ctx, w, h, cx, cy, dk, beat, tint, color) {
    const R = Math.hypot(w, h);
    const r0 = (R * 0.42 * (1 - dk) + Math.min(w, h) * 0.17 * dk) * (1 + beat * 0.07);
    const g = ctx.createRadialGradient(cx, cy, r0 * 0.3, cx, cy, r0 * 2.1);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.35, `rgba(${tint[0]},${tint[1]},${tint[2]},${0.3 * dk})`);
    g.addColorStop(0.75, `rgba(1,0,6,${0.86 * dk})`);
    g.addColorStop(1, `rgba(0,0,0,${0.97 * dk})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // the tier's color glows faintly around the edges on each beat
    if (beat > 0.02) {
      const e = ctx.createRadialGradient(cx, cy, r0 * 1.6, cx, cy, R * 0.75);
      e.addColorStop(0, 'rgba(0,0,0,0)');
      e.addColorStop(1, color);
      ctx.save(); ctx.globalAlpha = beat * 0.16 * dk; ctx.fillStyle = e; ctx.fillRect(0, 0, w, h); ctx.restore();
    }
    // cinema bars
    const bar = Math.round(h * 0.075 * dk);
    if (bar > 0) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, bar); ctx.fillRect(0, h - bar, w, bar); }
    // film grain (chunky, pixel-sized)
    ctx.save();
    ctx.globalAlpha = 0.09 * dk;
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#000000';
      ctx.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 3, 3);
    }
    ctx.restore();
  }

  /* ----------------------------------------------------- multi launch */
  // Whole crew on one big screen: every answer launches side by side.
  function multi(canvas, list, o) {
    const parts = new Particles();
    const n = Math.max(1, list.length);
    const stagger = Math.min(0.18, 2.4 / n);
    const rockets = list.map((r, i) => ({
      ...r, i,
      start: 0.6 + i * stagger,
      flight: r.tier > 0 ? 1.2 + 0.55 * r.tier : 0.8,
      pop: 0, passed: 0,
      alt: 0, prev: 0, landed: r.status === 'none', landedAt: null, tilt: 0, fired: false,
    }));
    const lit = new Array(MAXT + 1).fill(false);
    const flash = new Array(MAXT + 1).fill(0);
    let start = null, last = 0, raf = 0, alive = true, done = false, launched = false, landSounds = 0;

    function frame(now) {
      if (!alive) return;
      if (start === null) { start = now; last = now; }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000;
      const { ctx, w, h } = fit(canvas);
      const ground = h * 0.9;
      // keep the top tier ~30% down the screen so labels clear the top bar
      const ppa = (h * 0.6) / STOP[MAXT];
      const usable = o.reserveRight ? w * 0.5 : w * 0.82;
      const x0 = w * 0.06;
      const laneW = usable / n;
      const s = clamp(Math.min(laneW / 52, h / 1000), 0.28, 0.72);
      const v = {
        w, h, ppa, k: clamp(h / 1500, 0.4, 0.75), starScale: 0.9,
        y: (a) => ground - a * ppa,
        x: (f) => f * w,
        lineX0: w * 0.03, lineX1: o.reserveRight ? w * 0.59 : w * 0.97,
        labelSize: h < 700 ? 11 : 13,
      };

      if (!launched && t > 0.5) { launched = true; o.sfx && o.sfx('launch', 2.6 + stagger * n); }

      for (const r of rockets) {
        if (r.status === 'none') continue;
        r.prev = r.alt;
        const tr = t - r.start;
        r.thrust = 0;
        if (tr < 0) { r.thrust = 0.08; continue; }
        if (r.tier > 0) {
          const u = clamp(tr / r.flight, 0, 1);
          r.alt = STOP[r.tier] * ease(u);
          r.thrust = u < 1 ? 1 - 0.7 * u : 0.15;
          while (r.passed + 1 < r.tier && r.alt >= STOP[r.passed + 1]) { r.passed++; r.pop = 1; flash[r.passed] = Math.max(flash[r.passed], 0.6); }
          if (u < 1 && Math.random() < dt * 40) {
            parts.add({ kind: 'spark', x: x0 + laneW * (r.i + 0.5) + (Math.random() - 0.5) * 4, a: r.alt - 4 / ppa, vx: 0, va: 0, life: 2.2 + Math.random(), size: (1 + Math.random() * 1.4) * Math.max(0.6, s * 1.4), drag: 0.99, color: tierColorAt(r.alt, r.tier) });
          }
          if (u >= 1 && !r.landed) {
            r.landed = true; r.landedAt = t; lit[r.tier] = true; flash[r.tier] = 1; r.pop = 1;
            burst(parts, x0 + laneW * (r.i + 0.5), r.alt + (36 * s) / ppa, SS.TIERS[r.tier].color, 24 + r.tier * 6, 160, v, s * 1.6);
            if (landSounds < 6 && o.sfx) { landSounds++; o.sfx('land', r.tier); }
          }
        } else {
          const peak = 320;
          if (tr < r.flight) { r.alt = peak * ease(tr / r.flight); r.thrust = Math.random() < 0.4 ? 0.05 : 0.7; }
          else {
            const ft = tr - r.flight;
            r.alt = Math.max(0, peak - 0.5 * 1800 * ft * ft);
            r.tilt = Math.min(1.1, ft * 1.8);
            if (r.alt === 0 && !r.landed) { r.landed = true; r.landedAt = t; burst(parts, x0 + laneW * (r.i + 0.5), 10, '#ff5d73', 16, 120, v, s * 1.6); }
          }
        }
      }

      for (const r of rockets) {
        if (r.status === 'none' || !r.thrust) continue;
        const x = x0 + laneW * (r.i + 0.5);
        const vel = dt > 0 ? (r.alt - r.prev) / dt : 0;
        if (r.thrust > 0.1) emitExhaust(parts, x, r.alt, vel, r.thrust * 0.8, dt, v, s * 1.2);
      }
      parts.update(dt);
      for (let i = 0; i <= MAXT; i++) flash[i] = Math.max(0, flash[i] - dt * 1.5);

      // transparent: the shared world (launch site, sky) shows through from behind
      ctx.clearRect(0, 0, w, h);
      drawTierLines(ctx, v, lit, flash);
      for (const r of rockets) {
        // little launch pads along the ground line
        const x = x0 + laneW * (r.i + 0.5);
        ctx.fillStyle = '#2b2552'; ctx.fillRect(x - 16 * s, ground, 32 * s, 3);
        ctx.fillStyle = '#ff9a5c'; ctx.fillRect(x - 16 * s, ground, 2, 2); ctx.fillRect(x + 16 * s - 2, ground, 2, 2);
      }
      parts.draw(ctx, v);

      for (const r of rockets) {
        const x = x0 + laneW * (r.i + 0.5);
        const T = SS.TIERS[r.tier];
        const bob = r.landed && r.tier > 0 && r.landedAt !== null ? settle(t - r.landedAt, 10) : 0;
        const y = v.y(r.alt) - bob;
        r.pop = Math.max(0, (r.pop || 0) - dt * 3);
        if (r.status === 'none') {
          ctx.globalAlpha = 0.35;
          drawRocket(ctx, x, y, s, { thrust: 0, accent: '#5b6392' });
          ctx.globalAlpha = 1;
        } else {
          drawRocket(ctx, x, y, s, { thrust: r.thrust, accent: SS.PLAYER_COLORS[r.color % 8], tilt: r.tilt });
          const off = n > 6 && r.i % 2 ? 22 : 0;
          if (r.answer) {
            const col = SS.TIERS[r.tier] ? SS.TIERS[r.tier].color : (r.tier === 0 ? (r.landed ? T.color : '#eef1ff') : tierColorAt(r.alt, r.tier)); // rarity colour from the start
            drawPill(ctx, x, y - 80 * s - 6 - off, r.answer, col, { size: clamp(Math.round(laneW / 7), 10, 15), lit: r.landed, tint: col !== '#eef1ff', glow: r.landed && r.tier >= 5 ? 14 : r.pop * 12, maxW: Math.max(70, laneW * 1.8), scale: 1 + r.pop * 0.2 });
          }
        }
        ctx.save();
        ctx.font = `600 ${Math.round(clamp(Math.round(laneW / 8), 9, 13) * SS.font.displayK)}px ${SS.font.display}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = r.status === 'none' ? 'rgba(140,150,190,0.6)' : 'rgba(225,230,255,0.85)';
        let nm = r.name;
        while (ctx.measureText(nm).width > laneW - 4 && nm.length > 2) nm = nm.slice(0, -1);
        ctx.fillText(nm, x, ground + 22);
        ctx.restore();
      }
      if (!done && rockets.every((r) => r.landed)) {
        done = true;
        setTimeout(() => alive && o.onDone && o.onDone(), 1300);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop() { alive = false; cancelAnimationFrame(raf); } };
  }

  SS.Launch = { multi, STOP };

  // shared pixel-art helpers for world.js (the persistent sky)
  SS._art = { clamp, lerp, mix, rgba, hex, TAU, STOP, mulberry, ease, settle, fit, Particles, burst, emitExhaust, drawRocket, drawPill, deepCut, tierColorAt };

  /* ------------------------------------------------------- celebration FX */
  SS.fx = (() => {
    const canvas = document.getElementById('fx');
    let list = [];
    let running = false, last = 0;
    function star(ctx, x, y, r, rot) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rr = i % 2 ? r * 0.38 : r;
        const a = (i / 8) * TAU;
        ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    function frame(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
      last = now;
      const { ctx, w, h } = fit(canvas);
      ctx.clearRect(0, 0, w, h);
      for (const p of list) {
        p.life -= dt; p.vy += p.g * dt; p.vx *= Math.pow(0.99, dt * 60); p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        const a = clamp(p.life / p.max * 1.5, 0, 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        if (p.shape === 'star') star(ctx, p.x, p.y, p.size, p.rot);
        else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore(); }
      }
      ctx.globalAlpha = 1;
      list = list.filter((p) => p.life > 0 && p.y < h + 40);
      if (list.length) requestAnimationFrame(frame);
      else { running = false; last = 0; ctx.clearRect(0, 0, w, h); }
    }
    function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }
    return {
      clear() { list = []; if (!running) { const { ctx, w, h } = fit(canvas); ctx.clearRect(0, 0, w, h); } },
      burst(x, y, o = {}) {
        if (document.hidden) return;
        const colors = o.colors || ['#ffd36e', '#ff8a4c', '#ff5e9a', '#b388ff', '#4fd8ff', '#3ee6a8'];
        const n = o.count || 80;
        for (let i = 0; i < n; i++) {
          const ang = (o.dir != null ? o.dir : -Math.PI / 2) + (Math.random() - 0.5) * (o.spread || TAU);
          const sp = (0.35 + Math.random() * 0.65) * (o.speed || 700);
          list.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: o.gravity == null ? 900 : o.gravity, life: 1.6 + Math.random() * 1.4, max: 3, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, size: (o.size || 9) * (0.6 + Math.random() * 0.8), color: colors[i % colors.length], shape: o.shape || (Math.random() < 0.5 ? 'star' : 'rect') });
        }
        kick();
      },
      rain(o = {}) {
        if (document.hidden) return;
        const w = window.innerWidth;
        const colors = o.colors || ['#ffd36e', '#ff8a4c', '#ff5e9a', '#b388ff', '#4fd8ff', '#3ee6a8'];
        for (let i = 0; i < (o.count || 160); i++) {
          list.push({ x: Math.random() * w, y: -20 - Math.random() * 400, vx: (Math.random() - 0.5) * 120, vy: 80 + Math.random() * 160, g: 160, life: 5, max: 5, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, size: 8 + Math.random() * 8, color: colors[i % colors.length], shape: Math.random() < 0.35 ? 'star' : 'rect' });
        }
        kick();
      },
    };
  })();

  /* --------------------------------------------------------- DOM artwork */
  // skin (optional): { body: [edge, light, mid, shade], flame: [core, mid, outer] } from Settings → Rocket
  SS.rocketSVG = (color = '#ff5e7a', flame = false, cls = '', skin = null) => `
<svg class="${cls}" viewBox="0 0 40 66" aria-hidden="true">
  ${flame ? `<g class="flame"><path d="M14.5 46 Q20 70 25.5 46Z" fill="${skin ? skin.flame[2] : '#ff7a45'}"/><path d="M16.8 46 Q20 60 23.2 46Z" fill="${skin ? skin.flame[1] : '#ffe08a'}"/></g>` : ''}
  <path d="M14 33 L5 47 L14 43Z M26 33 L35 47 L26 43Z" fill="${color}"/>
  <path d="M14 46 V22 Q14 10 20 2 Q26 10 26 22 V46Z" fill="${skin ? skin.body[2] : '#dfe5f7'}"/>
  <path d="M14 46 V22 Q14 10 20 2 V46Z" fill="${skin ? skin.body[1] : '#ffffff'}"/>
  <path d="M15.6 11.5 Q17.5 6 20 2 Q22.5 6 24.4 11.5Z" fill="${color}"/>
  <rect x="14" y="40" width="12" height="2.6" fill="${color}"/>
  <rect x="18.8" y="36" width="2.4" height="12" rx="1" fill="${color}"/>
  <circle cx="20" cy="22" r="3.8" fill="#1b2547" stroke="${color}" stroke-width="1.6"/>
  <circle cx="18.8" cy="20.8" r="1.2" fill="#9be3ff"/>
</svg>`;

  SS.tierIcon = (i) => {
    const c = SS.TIERS[i].color;
    switch (i) {
      case 0: return `<svg viewBox="0 0 80 80"><g fill="${c}"><path d="M40 8 L47 28 L68 18 L55 37 L74 46 L52 50 L58 72 L40 57 L22 72 L28 50 L6 46 L25 37 L12 18 L33 28Z" opacity=".9"/></g><circle cx="40" cy="42" r="10" fill="#ffd36e"/></svg>`;
      case 1: return `<svg viewBox="0 0 80 80"><g fill="${c}"><ellipse cx="40" cy="50" rx="28" ry="12"/><circle cx="30" cy="42" r="12"/><circle cx="46" cy="36" r="15"/></g><path d="M40 6 l3 9 h-6z" fill="#fff" opacity=".6"/></svg>`;
      case 2: return `<svg viewBox="0 0 80 80"><path d="M40 10 c14 0 22 10 22 21 c0 13 -14 22 -18 30 h-8 c-4 -8 -18 -17 -18 -30 c0 -11 8 -21 22 -21z" fill="${c}"/><path d="M32 18 c-5 3 -7 8 -7 13" stroke="#fff" stroke-width="3" fill="none" opacity=".6"/><path d="M36 61 l-2 9 h12 l-2 -9" fill="none" stroke="#cfd6e6" stroke-width="2"/><rect x="33" y="69" width="14" height="7" rx="1" fill="#a07850"/></svg>`;
      case 3: return `<svg viewBox="0 0 80 80"><ellipse cx="40" cy="40" rx="34" ry="12" fill="none" stroke="${c}" stroke-width="2" stroke-dasharray="4 5" transform="rotate(-20 40 40)"/><circle cx="40" cy="40" r="14" fill="#2f63c9"/><path d="M30 34 q6 -6 14 -2 q-2 8 -10 10z" fill="#4ade80"/><g transform="translate(64 24) rotate(-20)"><rect x="-10" y="-3" width="7" height="6" fill="${c}"/><rect x="3" y="-3" width="7" height="6" fill="${c}"/><rect x="-3" y="-4" width="6" height="8" fill="#fff"/></g></svg>`;
      case 4: return `<svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="26" fill="${c}"/><circle cx="31" cy="33" r="5" fill="#cbbd8a"/><circle cx="48" cy="46" r="7" fill="#cbbd8a"/><circle cx="36" cy="52" r="3.5" fill="#cbbd8a"/><circle cx="52" cy="30" r="3" fill="#cbbd8a"/></svg>`;
      case 5: return `<svg viewBox="0 0 80 80"><g transform="rotate(-20 40 40)"><path d="M6 40 a34 9 0 0 1 68 0" fill="none" stroke="#e5d9ff" stroke-width="3"/><circle cx="40" cy="40" r="20" fill="${c}"/><path d="M20 36 h40 M21 44 h38" stroke="#7a5cd6" stroke-width="3"/><path d="M74 40 a34 9 0 0 1 -68 0" fill="none" stroke="#e5d9ff" stroke-width="3"/></g></svg>`;
      default: return `<svg viewBox="0 0 80 80"><defs><radialGradient id="nv"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#ffe08a"/><stop offset=".7" stop-color="#ff8a4c"/><stop offset="1" stop-color="#ff4f9a" stop-opacity="0"/></radialGradient></defs><circle cx="40" cy="40" r="38" fill="url(#nv)"/><path d="M40 2 L44 34 L78 40 L44 46 L40 78 L36 46 L2 40 L36 34Z" fill="#fff"/></svg>`;
    }
  };
})();
