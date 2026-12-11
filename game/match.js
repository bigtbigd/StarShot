'use strict';

// Turns any typed answer into a comparable key:
// "McDonald's" -> "mcdonalds", "C++" -> "c plus plus", "The Moon" -> "moon"
function normalize(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/#/g, ' sharp ')
    .replace(/&/g, ' and ')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(the|a|an) (?=\S)/, '');
}

// Very small plural -> singular on the last word ("tomatoes" -> "tomato").
function singular(n) {
  return n.replace(/([a-z]+)$/, (w) => {
    if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
    if (w.length > 4 && /(ches|shes|xes|sses|oes)$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
    return w;
  });
}

// Optimal-string-alignment distance (Levenshtein + adjacent swaps).
function distance(a, b) {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) d[i][0] = i;
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

// The game has 6 answer levels:
//   1 Liftoff 10 · 2 Stratosphere 15 · 3 Low orbit 30 · 4 Moonshot 60 · 5 Deep space 85 · 6 Supernova 100
// A prompt may list all 6. Older prompts list 5: then the 2nd list is split,
// its first (more common) half becoming Stratosphere and the rest Low orbit.
// Supernova is a single answer, the "one in a million": `supernova` names it (else the
// last answer listed). Everything else in the rarest list counts as Deep Space.
function expandTiers(tiers, supernova) {
  const split = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  let t;
  if (tiers.length >= 6) t = tiers.slice(0, 6);
  else {
    const second = split(tiers[1]);
    const cut = Math.ceil(second.length / 2);
    t = [tiers[0], second.slice(0, cut).join(', '), second.slice(cut).join(', '), tiers[2], tiers[3], tiers[4]];
  }
  const rare = split(t[5]);
  if (rare.length > 1) {
    const want = supernova ? normalize(supernova) : null;
    let i = want ? rare.findIndex((e) => e.split('|').some((p) => normalize(p) === want)) : -1;
    if (i < 0) i = rare.length - 1;
    const star = rare.splice(i, 1)[0];
    t[4] = [...split(t[4]), ...rare].join(', ');
    t[5] = star;
  }
  return t;
}

// tiers: array of strings, most common first, rarest last (see expandTiers).
// Each string is a comma list; "Name|alias|alias" gives extra spellings.
function buildIndex(rawTiers, supernova) {
  const tiers = expandTiers(rawTiers, supernova);
  const map = new Map();
  const keys = new Set();
  tiers.forEach((line, i) => {
    const tier = i + 1;
    line.split(',').forEach((entry) => {
      const parts = entry.split('|').map((s) => s.trim()).filter(Boolean);
      if (!parts.length) return;
      const canonical = parts[0];
      for (const p of parts) {
        const n = normalize(p);
        if (!n) continue;
        keys.add(n);
        for (const k of [n, singular(n), n.replace(/ /g, '')]) {
          if (k && !map.has(k)) map.set(k, { canonical, tier });
        }
      }
    });
  });
  return { map, keys: [...keys] };
}

function matchAnswer(index, text) {
  const n = normalize(text);
  if (!n) return { kind: 'empty' };
  const hit = index.map.get(n) || index.map.get(singular(n)) ||
    (n.length > 3 && n.endsWith('s') ? index.map.get(n.slice(0, -1)) : null) ||
    index.map.get(n.replace(/ /g, ''));
  if (hit) return { kind: 'exact', canonical: hit.canonical, tier: hit.tier };

  const max = n.length <= 3 ? 0 : n.length <= 5 ? 1 : n.length <= 9 ? 2 : 3;
  if (max === 0) return { kind: 'unknown' };
  let best = null, bestD = Infinity;
  for (const k of index.keys) {
    if (Math.abs(k.length - n.length) > max) continue;
    const d = distance(n, k);
    if (d < bestD) { bestD = d; best = k; }
  }
  if (best !== null && bestD <= max) {
    const h = index.map.get(best);
    return { kind: 'fuzzy', canonical: h.canonical, tier: h.tier };
  }
  // long words get one more slip when the start matches ("tessine" -> Tennessine).
  // Only ever a suggestion: the player still has to confirm it.
  if (n.length >= 6) {
    const loose = max + 1;
    let b2 = null, d2 = Infinity;
    for (const k of index.keys) {
      if (k.slice(0, 2) !== n.slice(0, 2) || Math.abs(k.length - n.length) > loose) continue;
      const d = distance(n, k);
      if (d < d2) { d2 = d; b2 = k; }
    }
    if (b2 !== null && d2 <= loose) {
      const h = index.map.get(b2);
      return { kind: 'fuzzy', canonical: h.canonical, tier: h.tier };
    }
  }
  return { kind: 'unknown' };
}

module.exports = { normalize, singular, buildIndex, expandTiers, matchAnswer };
