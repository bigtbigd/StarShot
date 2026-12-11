'use strict';
// CPU pilots for the Star Party: they fill empty seats so one person still has a crew to beat.
// They answer like people do: mostly the obvious stuff, now and then something rare.

const NAMES = ['Nova-9', 'Orbit Ollie', 'Luna Lee', 'Cosmo Kid', 'Astro Abe', 'Pixel Pip', 'Rocket Rae',
  'Zara Zoom', 'Sputnik Sam', 'Vega Vic', 'Halley', 'Quasar Quinn', 'Comet Cleo', 'Major Tom-Tom'];
//                liftoff strato orbit  moon   deep   nova
const WEIGHTS = [0.30, 0.24, 0.20, 0.14, 0.09, 0.03];

// how many CPU pilots to keep, given how many people are here
const wanted = (humans) => Math.max(0, Math.min(4, 5 - humans));

function pickTier(skill) {
  const w = WEIGHTS.map((x, i) => (i >= 3 ? x * skill : x));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i + 1; }
  return 1;
}

// add or remove bots so the room has the right number (call between rounds)
function sync(room, addPlayer) {
  const all = [...room.players.values()];
  const humans = all.filter((p) => !p.bot && p.connected).length;
  const bots = all.filter((p) => p.bot);
  const want = humans ? wanted(humans) : bots.length; // nobody here: leave them be
  while (bots.length > want) room.players.delete(bots.pop().pid);
  const taken = new Set(all.map((p) => p.name.toLowerCase()));
  for (let i = bots.length; i < want; i++) {
    const free = NAMES.filter((n) => !taken.has(n.toLowerCase()));
    if (!free.length) break;
    const name = free[Math.floor(Math.random() * free.length)];
    taken.add(name.toLowerCase());
    const p = addPlayer(room, name);
    p.bot = true;
    p.connected = true;
    p.skill = 0.55 + Math.random() * 0.9;
  }
}

// each bot answers at a random moment while the clock runs; returns the timers
function schedule(room, prompt, answer) {
  const timers = [];
  const span = Math.max(4000, room.deadline - room.readyAt);
  for (const p of room.players.values()) {
    if (!p.bot) continue;
    const at = room.readyAt + 1800 + Math.random() * span * 0.72;
    timers.push(setTimeout(() => {
      const tier = pickTier(p.skill || 1);
      const list = prompt.byTier[tier - 1] || prompt.byTier[0];
      if (!list || !list.length) return;
      answer(p, list[Math.floor(Math.random() * list.length)], tier);
    }, Math.max(0, at - Date.now())));
  }
  return timers;
}

module.exports = { sync, schedule, wanted, NAMES };
