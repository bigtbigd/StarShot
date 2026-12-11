'use strict';

// Extra answers for the prompts, kept apart from the prompt files so the lists can grow huge.
// Each file in game/answers/ exports { promptId: { moon: '...', deep: '...' } }:
//   low: added to Low Orbit (30), for well-known answers   moon: Moonshot (60)   deep: Deep Space (85)
// Same format as the prompt lists: comma separated, "Name|alias" for extra spellings.
// Anything a prompt already accepts is skipped, so these lists never move an existing answer.
const { normalize, singular, expandTiers } = require('./match');

const FILES = ['food', 'food2', 'nature', 'people', 'places', 'things', 'culture'];

function keysOf(entry) {
  return entry.split('|').map((s) => normalize(s.trim())).filter(Boolean)
    // "Mount Etna" / "Etna", "Hudson River" / "Hudson" count as the same answer
    .flatMap((n) => [n, n.replace(/^(mount|mt|lake|the) /, '').replace(/ (river|island|islands|mountain|desert)$/, '')])
    .flatMap((n) => [n, singular(n), n.replace(/ /g, '')]);
}

function addAnswers(PROMPTS) {
  const byId = new Map(PROMPTS.map((p) => [p.id, p]));
  let added = 0;
  for (const f of FILES) {
    let data;
    try { data = require('./answers/' + f); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && String(e.message).includes('answers/' + f)) continue; throw e; }
    for (const [id, more] of Object.entries(data)) {
      const p = byId.get(id);
      if (!p) continue;
      // pin the Supernova first, so new answers can never take its place
      if (!p.supernova) { const last = p.tiers[p.tiers.length - 1].split(',').map((s) => s.trim()).filter(Boolean); p.supernova = last[last.length - 1].split('|')[0]; }
      const seen = new Set();
      for (const line of p.tiers) for (const e of line.split(',')) if (e.trim()) keysOf(e).forEach((k) => seen.add(k));
      const fresh = (list) => String(list || '').split(',').map((s) => s.trim()).filter((e) => {
        if (!e) return false;
        const ks = keysOf(e);
        if (!ks.length || ks.some((k) => seen.has(k))) return false;
        ks.forEach((k) => seen.add(k));
        return true;
      });
      // 5-list prompts split their 2nd list in half (Stratosphere / Low Orbit), so adding to it
      // would shift that split: spell them out as the 6 tiers first (same scores as before).
      if (p.tiers.length < 6) p.tiers = expandTiers(p.tiers, p.supernova);
      // 6 tiers: Liftoff, Stratosphere, Low Orbit, Moonshot, Deep Space, Supernova
      // low: well-known answers, added to Low Orbit (30) so they never score as rare
      const l = fresh(more.low), m = fresh(more.moon), d = fresh(more.deep);
      if (l.length) p.tiers[2] = p.tiers[2] + ', ' + l.join(', ');
      if (m.length) p.tiers[3] = p.tiers[3] + ', ' + m.join(', ');
      if (d.length) p.tiers[4] = p.tiers[4] + ', ' + d.join(', ');
      added += l.length + m.length + d.length;
    }
  }
  return added;
}

module.exports = { addAnswers };
