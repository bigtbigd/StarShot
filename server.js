'use strict';
// STARSHOT — party game server. No dependencies: plain Node.js.
// Run:  node server.js     then open http://localhost:3000

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { PROMPTS } = require('./game/prompts');
const { buildIndex, matchAnswer, normalize, expandTiers } = require('./game/match');
const Bots = require('./game/bots');
const { PACKS } = require('./game/packs');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// 0 misfire · 1 liftoff · 2 stratosphere · 3 low orbit · 4 moonshot · 5 deep space · 6 supernova
const TIER_POINTS = [0, 10, 15, 30, 60, 85, 100];
const STREAK_TIER = 4;              // moonshot or better keeps a streak going
const ACCEPTED_TIER = 5;            // host-approved answers that weren't on the list
const READY_MS = 3600;              // transition + "the clock starts in 3" before typing opens
const REVEAL_MS = 11500;            // big-screen mode: every rocket launches + flight report
const REVEAL_ALL_MS = 9500;         // everyone-plays mode: phones launch the moment you answer
const REVEAL_SOLO_MS = 30000;       // solo: wait for the ASCEND button (auto after 30 s)
const BOARD_MS = 7000;              // leaderboard between prompts
const REVIEW_EXTRA_MS = 8000;       // extra reveal time when the host has off-chart answers to review
const REVIEW_HOLD_MS = 6000;        // after an approve/undo click, keep the reveal up at least this long
const ALL_IN_GRACE_MS = 250;        // pause after the last person answers
const MAX_PLAYERS = 60;
const EPOCH = Date.UTC(2026, 11, 1); // "Day 1" of the daily prompts

// Star Party: the public room anyone can drop into. It never ends; rounds run on this clock.
const LIVE = { code: 'STAR', seconds: 20, lobbyMs: 6000, revealMs: 8500, boardMs: 7000, goneMs: 45000, maxPlayers: 100 };

// Unlimited: endless prompts on 3 fuel cells. Below Low Orbit (or no answer) burns a cell,
// Deep Space or better refuels one. Out of fuel ends the run.
const UNLIMITED = { seconds: 20, fuel: 3, burnBelow: 3, refuelAt: 5, deal: 12 };

// The 2× booster: arm it before launching and that prompt scores double (a misfire still scores 0).
// One per game; in the Star Party and Unlimited it recharges every 5 rounds.
const BOOST_EVERY = 5;
// Emoji reactions anyone in a room can send (they float up on every screen in the room)
const REACTS = ['🚀', '🔥', '😂', '🤯', '👏', '😱', '💀', '🌟'];

for (const p of PROMPTS) {
  p.index = buildIndex(p.tiers, p.supernova);
  // canonical answers per tier (1..6), for CPU pilots and the answer book
  p.byTier = expandTiers(p.tiers, p.supernova).map((line) => line.split(',').map((e) => e.split('|')[0].trim()).filter(Boolean));
}

const rooms = new Map();

/* ---------------------------------------------------------------- helpers */

const rid = (n = 12) => crypto.randomBytes(n).toString('hex');
const clampInt = (v, lo, hi, def) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
};

function rng(seedStr) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function todayInfo() {
  const d = new Date();
  const utc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return { key: `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, num: Math.floor((utc - EPOCH) / 864e5) + 1 };
}

function pickPrompts(seed, count) {
  const r = rng(seed);
  const ids = PROMPTS.map((_, i) => i);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, Math.min(count, ids.length));
}

// A fresh random set every game. Prompts nobody here has played come first: `avoid` holds
// prompt ids played recently (this room's earlier rounds, and the host device's history,
// most recent last). When everything has been played, the longest-ago ones come back first.
function pickFresh(count, avoid, pool) {
  let order = pickPrompts('fresh:' + rid(8), PROMPTS.length);
  if (pool) { const inPool = new Set(pool); order = order.filter((id) => inPool.has(id)); }
  const last = new Map(); // id -> how recently it was played (bigger = more recent)
  avoid.forEach((id, i) => last.set(id, i + 1));
  const fresh = order.filter((id) => !last.has(id));
  const stale = order.filter((id) => last.has(id)).sort((a, b) => last.get(a) - last.get(b));
  return [...fresh, ...stale].slice(0, Math.min(count, order.length));
}
const PROMPT_ID = new Map(PROMPTS.map((p, i) => [p.id, i]));

function cleanName(name) {
  const s = String(name || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  return s || 'Astronaut';
}

function lanUrls() {
  const found = [];
  for (const [ifname, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      const virtual = /vEthernet|VirtualBox|VMware|WSL|Hyper-V|docker|vbox|Loopback|Tailscale|ZeroTier/i.test(ifname);
      const pref = a.address.startsWith('192.168.') ? 0 : a.address.startsWith('10.') ? 1 : 2;
      found.push({ url: `http://${a.address}:${PORT}`, score: (virtual ? 10 : 0) + pref });
    }
  }
  found.sort((x, y) => x.score - y.score);
  return found.map((f) => f.url);
}
let JOIN_URLS = lanUrls();
setInterval(() => { JOIN_URLS = lanUrls(); }, 60000).unref();

/* ------------------------------------------------------------------ rooms */

const KINDS = ['ascent', 'daily', 'unlimited', 'pack'];

function createRoom(opts) {
  let code;
  if (opts.live) code = LIVE.code;
  else do { code = String(1000 + Math.floor(Math.random() * 9000)); } while (rooms.has(code));
  const room = {
    code,
    live: !!opts.live,
    liveNo: 0,
    // what kind of run this is (solo modes): ascent · daily · unlimited · pack
    kind: KINDS.includes(opts.kind) ? opts.kind : 'ascent',
    pack: typeof opts.pack === 'string' ? opts.pack.slice(0, 24) : null,
    mode: opts.mode === 'screen' ? 'screen' : 'all',
    showPrompt: opts.showPrompt !== false,
    seconds: clampInt(opts.seconds, 10, 60, 25),
    count: clampInt(opts.count, 3, 10, 7),
    set: opts.set === 'daily' ? 'daily' : 'random',
    // prompts the host's device played recently (sent as prompt ids, oldest first)
    avoid: (Array.isArray(opts.avoid) ? opts.avoid : []).slice(-400).map((s) => PROMPT_ID.get(String(s))).filter((x) => x != null),
    used: [], // prompts this room has already played, oldest first
    round: 1,
    day: null,
    promptIds: [],
    hostId: rid(8),
    hostToken: rid(16),
    players: new Map(),
    phase: 'lobby',
    idx: -1,
    readyAt: 0, deadline: 0, phaseEndsAt: 0,
    answers: [], results: [], prevRanks: [],
    tm: null,
    clients: new Set(),
    lastActive: Date.now(),
    colorSeq: Math.floor(Math.random() * 8),
  };
  if (room.kind === 'pack' && !PACKS[room.pack]) room.kind = 'ascent';
  if (room.kind !== 'pack') room.pack = null;
  if (room.kind === 'daily') room.set = 'daily';
  if (room.kind === 'pack') room.count = Math.min(room.count, PACKS[room.pack].ids.length);
  if (room.kind === 'unlimited') { room.mode = 'all'; room.seconds = UNLIMITED.seconds; room.fuel = UNLIMITED.fuel; room.fuelDelta = 0; }
  assignPrompts(room);
  if (room.mode === 'all' && !room.live) addPlayer(room, opts.name, room.hostId, room.hostToken, opts.color);
  rooms.set(code, room);
  return room;
}

// the one Star Party room (made the first time someone drops in)
function starParty() {
  let room = rooms.get(LIVE.code);
  if (!room || !room.live) room = createRoom({ live: true, mode: 'all', seconds: LIVE.seconds, count: 10 });
  return room;
}
const humansOnline = (room) => [...room.players.values()].filter((p) => !p.bot && p.connected).length;

// between Star Party rounds: forget old rounds, deal more prompts, drop people who left,
// and top the crew up with CPU pilots
function liveBeforeQuestion(room) {
  if (room.idx > 30) {
    const k = room.idx - 5;
    for (const p of room.players.values()) {
      for (let i = 0; i < k; i++) { const r = room.results[i] && room.results[i].get(p.pid); if (r) p.bank = (p.bank || 0) + r.points; }
    }
    room.results.splice(0, k); room.answers.splice(0, k); room.prevRanks.splice(0, k); room.promptIds.splice(0, k);
    room.idx -= k;
  }
  if (room.idx + 2 >= room.promptIds.length) room.promptIds.push(...pickFresh(12, room.promptIds.slice(-60)));
  const now = Date.now();
  for (const p of [...room.players.values()]) {
    if (!p.bot && !p.connected && now - (p.leftAt || p.joinedAt) > LIVE.goneMs) room.players.delete(p.pid);
  }
  Bots.sync(room, addPlayer);
  room.liveNo++;
}

// nobody (human) is here: stop the clock until someone drops in
function livePause(room) {
  clearTimeout(room.tm);
  clearReacts(room);
  (room.botTimers || []).forEach(clearTimeout);
  room.botTimers = [];
  room.phase = 'lobby';
  room.phaseEndsAt = 0;
  room.startPending = false;
  broadcast(room);
}

// someone is here and the party is idle: start a round in a few seconds
function liveWake(room) {
  if (!room.live || room.phase !== 'lobby' || room.startPending) return;
  Bots.sync(room, addPlayer); // the CPU pilots show up in the waiting room too
  room.startPending = true;
  room.phaseEndsAt = Date.now() + LIVE.lobbyMs;
  schedule(room, room.phaseEndsAt, () => {
    room.startPending = false;
    if (humansOnline(room)) startQuestion(room); else livePause(room);
  });
  broadcast(room);
}

function assignPrompts(room) {
  if (room.set === 'daily' && room.round === 1) {
    // everyone in the world gets the same set today (only if a client asks for it)
    const t = todayInfo();
    room.day = t.num;
    room.promptIds = pickPrompts('daily:' + t.key, room.count);
  } else if (room.kind === 'pack') {
    room.day = null;
    const pool = PACKS[room.pack].ids.map((id) => PROMPT_ID.get(id)).filter((x) => x != null);
    room.promptIds = pickFresh(room.count, [...room.avoid, ...room.used], pool);
  } else {
    room.day = null;
    room.promptIds = pickFresh(room.kind === 'unlimited' ? UNLIMITED.deal : room.count, [...room.avoid, ...room.used]);
  }
  for (const id of room.promptIds) { room.used = room.used.filter((x) => x !== id); room.used.push(id); }
}

function addPlayer(room, name, pid, token, wantColor) {
  let base = cleanName(name), n = base, i = 2;
  const taken = new Set([...room.players.values()].map((p) => p.name.toLowerCase()));
  while (taken.has(n.toLowerCase())) n = `${base.slice(0, 13)} ${i++}`;
  // the colour picked in Settings, if nobody here has it yet
  const want = Number.isInteger(wantColor) && wantColor >= 0 && wantColor < 8 ? wantColor : null;
  const used = new Set([...room.players.values()].map((p) => p.color));
  const color = want != null && !used.has(want) ? want : room.colorSeq++ % 8;
  const p = {
    pid: pid || rid(8), token: token || rid(16), name: n,
    connected: false, score: 0, streak: 0, joinedAt: Date.now(),
    color,
  };
  room.players.set(p.pid, p);
  return p;
}

function auth(room, pid, token) {
  if (!room || !pid || !token) return null;
  if (pid === room.hostId && token === room.hostToken) return { isHost: true, player: room.players.get(pid) || null };
  const p = room.players.get(pid);
  if (p && p.token === token) return { isHost: false, player: p };
  return null;
}

function schedule(room, at, fn) {
  clearTimeout(room.tm);
  room.tm = setTimeout(() => {
    try { fn(); } catch (e) { console.error(e); }
  }, Math.max(0, at - Date.now()));
}

function connectedPlayers(room) {
  return [...room.players.values()].filter((p) => p.connected);
}

/* ---------------------------------------------------------------- booster */
const recharges = (room) => room.live || room.kind === 'unlimited';
const roundNo = (room) => (room.live ? room.liveNo : room.idx + 1);
// 0: ready · n > 0: rounds until it recharges · -1: used up for this game
function boostIn(room, p) {
  if (!p || p.bot) return -1;
  if (recharges(room)) {
    if (p.boostUsedAt == null) return 0;
    const wait = BOOST_EVERY - (roundNo(room) - p.boostUsedAt);
    return wait > 0 ? wait : 0;
  }
  return p.boostUsed ? -1 : 0;
}
function useBoost(room, p) { p.boostUsed = true; p.boostUsedAt = roundNo(room); }

/* -------------------------------------------------------------- reactions */
function emit(room, event, data) {
  const msg = `event: ${event}
data: ${JSON.stringify(data)}

`;
  for (const c of room.clients) { try { c.res.write(msg); } catch (_) { /* closed */ } }
}
// CPU pilots in the Star Party cheer (or wince) at their own results now and then
function botReactions(room) {
  const res = room.results[room.idx];
  if (!res) return;
  room.reactTimers = [];
  for (const p of room.players.values()) {
    const r = p.bot && res.get(p.pid);
    if (!r || Math.random() > 0.4) continue;
    const pool = r.tier >= 5 ? ['🤯', '🌟', '🔥', '🚀'] : r.tier <= 1 ? ['😂', '💀', '😱'] : ['👏', '🚀', '🔥'];
    const e = pool[Math.floor(Math.random() * pool.length)];
    room.reactTimers.push(setTimeout(() => { if (room.players.has(p.pid)) emit(room, 'react', { e, n: p.name, c: p.color, pid: p.pid, bot: true }); }, 1800 + Math.random() * 4500));
  }
}
const clearReacts = (room) => { (room.reactTimers || []).forEach(clearTimeout); room.reactTimers = []; };

/* ------------------------------------------------------------ game phases */

function startQuestion(room) {
  if (room.live) liveBeforeQuestion(room);
  if (room.kind === 'unlimited' && room.idx + 2 >= room.promptIds.length) {
    const more = pickFresh(UNLIMITED.deal, [...room.avoid, ...room.used]);
    room.promptIds.push(...more);
    for (const id of more) { room.used = room.used.filter((x) => x !== id); room.used.push(id); }
  }
  room.idx++;
  room.phase = 'question';
  const now = Date.now();
  room.readyAt = now + READY_MS;
  room.deadline = room.readyAt + room.seconds * 1000;
  room.phaseEndsAt = room.deadline;
  room.answers[room.idx] = new Map();
  schedule(room, room.deadline + 250, () => endQuestion(room));
  if (room.live) {
    const idx = room.idx;
    room.botTimers = Bots.schedule(room, PROMPTS[room.promptIds[idx]], (p, canonical, tier) => {
      if (room.phase !== 'question' || room.idx !== idx || !room.players.has(p.pid)) return;
      const ans = room.answers[idx];
      if (ans.has(p.pid)) return;
      ans.set(p.pid, { status: 'ok', canonical, tier, display: canonical, at: Date.now() });
      broadcast(room);
      checkAllIn(room);
    });
  }
  broadcast(room);
}

function checkAllIn(room) {
  if (room.phase !== 'question') return;
  const live = connectedPlayers(room);
  if (!live.length) return;
  const ans = room.answers[room.idx];
  if (live.every((p) => ans.has(p.pid))) {
    const at = Math.max(Date.now() + ALL_IN_GRACE_MS, room.readyAt);
    room.phaseEndsAt = at;
    schedule(room, at, () => endQuestion(room));
  }
}

function endQuestion(room) {
  if (room.phase !== 'question') return;
  (room.botTimers || []).forEach(clearTimeout);
  room.botTimers = [];
  computeResults(room, room.idx, true);
  if (room.kind === 'unlimited') burnFuel(room);
  if (room.live) { clearReacts(room); botReactions(room); }
  room.phase = 'reveal';
  const needsReview = [...(room.answers[room.idx] || new Map()).values()].some((a) => a.status === 'unknown');
  const base = room.live ? LIVE.revealMs : room.mode === 'screen' ? REVEAL_MS : room.players.size <= 1 ? REVEAL_SOLO_MS : REVEAL_ALL_MS;
  room.phaseEndsAt = Date.now() + base + (needsReview ? REVIEW_EXTRA_MS : 0);
  schedule(room, room.phaseEndsAt, () => afterReveal(room));
  broadcast(room);
}

// Unlimited: how this prompt went decides the fuel (solo: the host is the one pilot)
function burnFuel(room) {
  const r = room.results[room.idx] && room.results[room.idx].get(room.hostId);
  const t = r && r.status !== 'none' ? r.tier | 0 : 0;
  room.fuelDelta = t < UNLIMITED.burnBelow ? -1 : t >= UNLIMITED.refuelAt && room.fuel < UNLIMITED.fuel ? 1 : 0;
  room.fuel = Math.max(0, room.fuel + room.fuelDelta);
}

function afterReveal(room) {
  if (room.phase !== 'reveal') return;
  if (room.kind === 'unlimited') return room.fuel > 0 ? startQuestion(room) : toFinal(room);
  if (room.live) {
    // the party never ends: standings, then the next round (if anyone is still here)
    if (!humansOnline(room)) return livePause(room);
    room.phase = 'board';
    room.phaseEndsAt = Date.now() + LIVE.boardMs;
    schedule(room, room.phaseEndsAt, () => { if (humansOnline(room)) startQuestion(room); else livePause(room); });
    return broadcast(room);
  }
  if (room.idx >= room.promptIds.length - 1) return toFinal(room);
  // solo: no leaderboard to look at, ascend straight to the next prompt
  if (room.mode !== 'screen' && room.players.size <= 1) return startQuestion(room);
  room.phase = 'board';
  room.phaseEndsAt = Date.now() + BOARD_MS;
  schedule(room, room.phaseEndsAt, () => startQuestion(room));
  broadcast(room);
}

function toFinal(room) {
  clearTimeout(room.tm);
  if (room.phase === 'question') computeResults(room, room.idx, true);
  if (room.kind === 'unlimited') room.promptIds = room.promptIds.slice(0, room.idx + 1);
  room.phase = 'final';
  room.phaseEndsAt = 0;
  broadcast(room);
}

function nextPhase(room) {
  switch (room.phase) {
    case 'lobby': if (room.players.size) startQuestion(room); break;
    case 'question': endQuestion(room); break;
    case 'reveal': afterReveal(room); break;
    case 'board': startQuestion(room); break;
    default: break;
  }
}

function playAgain(room) {
  clearTimeout(room.tm);
  room.round++;
  assignPrompts(room);
  room.phase = 'lobby';
  room.idx = -1;
  room.answers = []; room.results = []; room.prevRanks = [];
  for (const p of room.players.values()) { p.score = 0; p.streak = 0; p.boostUsed = false; p.boostUsedAt = null; }
  if (room.kind === 'unlimited') { room.fuel = UNLIMITED.fuel; room.fuelDelta = 0; }
  broadcast(room);
}

/* ---------------------------------------------------------------- scoring */

function answerKey(a) {
  return a.status === 'ok' ? 'c:' + a.canonical : 'u:' + normalize(a.display);
}

function rankMap(room) {
  const sorted = [...room.players.values()].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  return new Map(sorted.map((p, i) => [p.pid, i + 1]));
}

function computeResults(room, idx, first) {
  const ans = room.answers[idx] || new Map();
  const counts = new Map();
  for (const a of ans.values()) counts.set(answerKey(a), (counts.get(answerKey(a)) || 0) + 1);
  if (first || !room.prevRanks[idx]) room.prevRanks[idx] = rankMap(room);
  const prev = idx > 0 ? room.results[idx - 1] : null;
  const crew = room.players.size;
  const out = new Map();

  for (const p of room.players.values()) {
    const a = ans.get(p.pid);
    const before = prev && prev.get(p.pid) ? prev.get(p.pid).streak : 0;
    // dropped into the Star Party after this round closed: just watching, not a miss
    if (!a && room.live && p.joinedAt > room.deadline) continue;
    if (!a) {
      out.set(p.pid, { pid: p.pid, name: p.name, color: p.color, status: 'none', answer: '', tier: 0, base: 0, dupes: 0, lone: 0, streak: 0, streakBonus: 0, points: 0 });
      continue;
    }
    const tier = a.status === 'ok' ? a.tier : (a.accepted ? ACCEPTED_TIER : 0);
    const dupes = (counts.get(answerKey(a)) || 1) - 1;
    const base = TIER_POINTS[tier];
    const shared = Math.round(base / (1 + 0.5 * dupes));
    const lone = tier > 0 && dupes === 0 && crew >= 3 ? 5 : 0;
    const streak = tier >= STREAK_TIER ? before + 1 : 0;
    const streakBonus = streak >= 2 ? Math.min(20, (streak - 1) * 5) : 0;
    const points = tier > 0 ? (shared + lone + streakBonus) * (a.boost ? 2 : 1) : 0;
    out.set(p.pid, {
      pid: p.pid, name: p.name, color: p.color, status: a.status, accepted: !!a.accepted,
      answer: a.display, tier, base, dupes, lone, streak, streakBonus, points, at: a.at, boost: !!a.boost,
    });
  }
  room.results[idx] = out;

  for (const p of room.players.values()) {
    let total = p.bank || 0; // bank: points from Star Party rounds that were tidied away
    for (const r of room.results) if (r && r.get(p.pid)) total += r.get(p.pid).points;
    p.score = total;
    const last = room.results[room.results.length - 1];
    p.streak = last && last.get(p.pid) ? last.get(p.pid).streak : 0;
  }
}

function leaderboard(room) {
  const sorted = [...room.players.values()].sort((a, b) => b.score - a.score || a.joinedAt - b.joinedAt);
  const prev = room.prevRanks[room.idx] || new Map();
  const res = room.results[room.idx];
  return sorted.map((p, i) => ({
    pid: p.pid, name: p.name, color: p.color, score: p.score, rank: i + 1,
    prevRank: prev.get(p.pid) || null,
    gained: res && res.get(p.pid) ? res.get(p.pid).points : 0,
    streak: p.streak, connected: p.connected, bot: !!p.bot,
  }));
}

function groupsFor(room, idx) {
  const res = room.results[idx];
  if (!res) return [];
  const groups = new Map();
  for (const r of res.values()) {
    if (r.status === 'none') continue;
    const key = r.status === 'ok' ? 'c:' + r.answer : 'u:' + normalize(r.answer);
    if (!groups.has(key)) groups.set(key, { answer: r.answer, tier: r.tier, status: r.status, accepted: r.accepted, points: r.points, players: [] });
    groups.get(key).players.push({ pid: r.pid, name: r.name, color: r.color });
  }
  return [...groups.values()].sort((a, b) => b.tier - a.tier || a.players.length - b.players.length);
}

/* ------------------------------------------------------------------- view */

function view(room, pid) {
  const isHost = pid === room.hostId;
  const me = room.players.get(pid) || null;
  const v = {
    code: room.code, mode: room.mode, phase: room.phase, round: room.round,
    serverNow: Date.now(),
    isHost, isScreen: isHost && room.mode === 'screen',
    me: me ? { pid: me.pid, name: me.name, score: me.score, streak: me.streak, color: me.color, boost: boostIn(room, me) } : null,
    settings: { seconds: room.seconds, count: room.count, set: room.set, showPrompt: room.showPrompt, kind: room.kind, pack: room.pack },
    day: room.day,
    idx: room.idx, total: room.promptIds.length,
    readyAt: room.readyAt, deadline: room.deadline, phaseEndsAt: room.phaseEndsAt,
    joinUrl: JOIN_URLS[0] || `http://localhost:${PORT}`,
    players: [...room.players.values()].map((p) => ({ pid: p.pid, name: p.name, color: p.color, connected: p.connected, score: p.score, bot: !!p.bot })),
  };
  if (room.kind === 'unlimited') {
    v.fuel = room.fuel;
    v.fuelMax = UNLIMITED.fuel;
    v.fuelDelta = room.phase === 'reveal' || room.phase === 'final' ? room.fuelDelta || 0 : 0;
  }
  if (room.kind === 'pack' && PACKS[room.pack]) v.pack = { id: room.pack, name: PACKS[room.pack].name, emoji: PACKS[room.pack].emoji };
  if (room.live) {
    v.live = true;
    v.liveNo = room.liveNo;
    v.online = humansOnline(room);
  }

  if (room.idx >= 0 && room.phase !== 'lobby') {
    const pr = PROMPTS[room.promptIds[room.idx]];
    const canSee = isHost || room.mode === 'all' || room.showPrompt;
    v.prompt = canSee ? pr.text : null;
    v.promptForAll = pr.text; // shown after the question closes
    v.promptId = pr.id;       // devices remember what they've played, so the next game is all new
    const ans = room.answers[room.idx] || new Map();
    v.answered = [...ans.keys()];
    v.liveCount = connectedPlayers(room).length;
    if (me) {
      const a = ans.get(pid);
      v.myAnswer = a ? { display: a.display, tier: a.status === 'ok' ? a.tier : 0, boost: !!a.boost } : null;
    }
  }

  if (['reveal', 'board', 'final'].includes(room.phase) && room.results[room.idx]) {
    if (me) v.myResult = room.results[room.idx].get(pid) || null;
    v.results = [...room.results[room.idx].values()];
    v.groups = groupsFor(room, room.idx);
    v.leaderboard = leaderboard(room);
  }
  // the answer book for this round, once its answers are closed (on the standings screen)
  if (room.phase === 'board' && room.idx >= 0) {
    const pr = PROMPTS[room.promptIds[room.idx]];
    v.bookNow = { id: pr.id, text: pr.text, tiers: pr.byTier };
  }

  // the tier I reached on every prompt that has been scored so far: phones use it to
  // know how high my rocket has climbed (the sky is one continuous journey).
  // In the Star Party every round starts back on the pad, so it isn't needed.
  if (me && room.live) v.myTiers = [];
  else if (me) {
    v.myTiers = [];
    for (let i = 0; i < room.results.length; i++) {
      const r = room.results[i] && room.results[i].get(pid);
      v.myTiers.push(r ? r.tier | 0 : 0);
    }
  }

  if (room.phase === 'final') {
    v.leaderboard = leaderboard(room);
    // every prompt of the game with all its answers, by altitude (the answer book)
    v.book = room.promptIds.map((pi) => ({ id: PROMPTS[pi].id, text: PROMPTS[pi].text, tiers: PROMPTS[pi].byTier }));
    if (me) {
      v.history = room.promptIds.map((pi, i) => {
        const r = room.results[i] && room.results[i].get(pid);
        return { prompt: PROMPTS[pi].text, answer: r ? r.answer : '', tier: r ? r.tier : 0, points: r ? r.points : 0, status: r ? r.status : 'none', lone: r ? r.lone : 0, boost: r ? !!r.boost : false };
      });
    }
  }
  return v;
}

/* -------------------------------------------------------------------- SSE */

function send(client, room) {
  try { client.res.write(`data: ${JSON.stringify(view(room, client.pid))}\n\n`); } catch (_) { /* closed */ }
}

function broadcast(room) {
  room.lastActive = Date.now();
  for (const c of room.clients) send(c, room);
}

function openEvents(req, res, room, pid) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 1500\n\n');
  const client = { res, pid };
  room.clients.add(client);
  const p = room.players.get(pid);
  if (p) p.connected = true;
  broadcast(room);
  if (room.live) liveWake(room);

  const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch (_) { /* closed */ } }, 15000);
  req.on('close', () => {
    clearInterval(ping);
    room.clients.delete(client);
    if (p && ![...room.clients].some((c) => c.pid === pid)) {
      p.connected = false;
      p.leftAt = Date.now();
      broadcast(room);
      checkAllIn(room);
    }
  });
}

function kick(room, pid, message) {
  for (const c of [...room.clients]) {
    if (c.pid !== pid) continue;
    try { c.res.write(`event: bye\ndata: ${message}\n\n`); c.res.end(); } catch (_) { /* closed */ }
    room.clients.delete(c);
  }
}

/* -------------------------------------------------------------------- API */

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 16384) { reject(new Error('Too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

async function handleApi(req, res, url) {
  const route = url.pathname.slice(5);

  if (req.method === 'GET' && route === 'events') {
    const room = rooms.get(url.searchParams.get('code'));
    const pid = url.searchParams.get('pid');
    if (!auth(room, pid, url.searchParams.get('token'))) return sendJson(res, 404, { error: 'Room not found' });
    return openEvents(req, res, room, pid);
  }

  if (req.method === 'GET' && route === 'room') {
    const room = rooms.get(url.searchParams.get('code'));
    if (!room) return sendJson(res, 200, { ok: false, exists: false });
    const pid = url.searchParams.get('pid');
    const ok = pid ? !!auth(room, pid, url.searchParams.get('token')) : true;
    return sendJson(res, 200, { ok, exists: true, phase: room.phase });
  }

  // the title screen's "● 3 online" for the Star Party
  if (req.method === 'GET' && route === 'starparty') {
    const room = rooms.get(LIVE.code);
    return sendJson(res, 200, { online: room ? humansOnline(room) : 0, round: room ? room.liveNo : 0, phase: room ? room.phase : 'lobby' });
  }

  // the title screen: today's Daily Challenge number and the themed packs
  if (req.method === 'GET' && route === 'meta') {
    const packs = {};
    for (const [id, p] of Object.entries(PACKS)) packs[id] = { name: p.name, emoji: p.emoji, count: p.ids.filter((x) => PROMPT_ID.has(x)).length };
    return sendJson(res, 200, { day: todayInfo().num, packs, unlimited: { fuel: UNLIMITED.fuel, seconds: UNLIMITED.seconds } });
  }

  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Method not allowed' });
  let body;
  try { body = await readBody(req); } catch (_) { return sendJson(res, 400, { error: 'Bad request' }); }

  if (route === 'starparty') {
    const room = starParty();
    const humans = [...room.players.values()].filter((p) => !p.bot).length;
    if (humans >= LIVE.maxPlayers) return sendJson(res, 409, { error: 'The Star Party is packed right now. Try again in a minute!' });
    const p = addPlayer(room, body.name, null, null, body.color);
    broadcast(room);
    return sendJson(res, 200, { code: room.code, pid: p.pid, token: p.token, name: p.name });
  }

  if (route === 'create') {
    const room = createRoom(body || {});
    console.log(`  room ${room.code} created (${room.mode === 'screen' ? 'host screen' : 'everyone plays'})`);
    return sendJson(res, 200, { code: room.code, pid: room.hostId, token: room.hostToken });
  }

  if (route === 'join') {
    const room = rooms.get(String(body.code || '').trim());
    if (!room) return sendJson(res, 404, { error: "No game with that PIN. Check the host's screen." });
    if (room.phase === 'final') return sendJson(res, 409, { error: 'That game just finished.' });
    if (room.live) return sendJson(res, 409, { error: 'Use the Star Party button to drop in.' });
    if (room.players.size >= MAX_PLAYERS) return sendJson(res, 409, { error: 'That room is full.' });
    const p = addPlayer(room, body.name, null, null, body.color);
    broadcast(room);
    return sendJson(res, 200, { code: room.code, pid: p.pid, token: p.token, name: p.name });
  }

  const room = rooms.get(String(body.code || ''));
  const who = auth(room, body.pid, body.token);
  if (!who) return sendJson(res, 404, { error: 'That room has closed.' });
  room.lastActive = Date.now();

  if (route === 'answer') {
    if (!who.player) return sendJson(res, 403, { error: 'The host screen does not answer.' });
    if (room.phase !== 'question') return sendJson(res, 409, { error: 'Answers are closed.' });
    const now = Date.now();
    if (now < room.readyAt - 300) return sendJson(res, 409, { error: 'Not yet!' });
    if (now > room.deadline + 1500) return sendJson(res, 409, { error: "Time's up!" });
    const ans = room.answers[room.idx];
    if (ans.has(who.player.pid)) return sendJson(res, 409, { error: 'You already launched.' });
    const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!text) return sendJson(res, 400, { error: 'Type an answer first.' });

    const prompt = PROMPTS[room.promptIds[room.idx]];
    const m = matchAnswer(prompt.index, text);
    let record;
    if (m.kind === 'exact') {
      record = { status: 'ok', canonical: m.canonical, tier: m.tier, display: m.canonical, at: now };
      if (body.boost === true && boostIn(room, who.player) === 0) { record.boost = true; useBoost(room, who.player); }
    } else if (m.kind === 'fuzzy') {
      // close to a real answer: offer the fix, never accept the misspelling itself
      return sendJson(res, 200, { suggest: m.canonical });
    } else {
      // not in the answer book: can't be launched, player has to try something else
      return sendJson(res, 200, { unknown: true });
    }
    ans.set(who.player.pid, record);
    broadcast(room);
    checkAllIn(room);
    return sendJson(res, 200, { ok: true, display: record.display, tier: record.tier, boost: !!record.boost });
  }

  if (route === 'control') {
    if (!who.isHost) return sendJson(res, 403, { error: 'Only the host can do that.' });
    const action = body.action;
    if (action === 'start') {
      if (room.phase !== 'lobby') return sendJson(res, 409, { error: 'Already started.' });
      if (!room.players.size) return sendJson(res, 409, { error: 'Wait for at least one player to join.' });
      startQuestion(room);
    } else if (action === 'next') nextPhase(room);
    else if (action === 'end') toFinal(room);
    else if (action === 'again') { if (room.phase === 'final') playAgain(room); }
    else if (action === 'kick') {
      const target = room.players.get(body.target);
      if (target && target.pid !== room.hostId) {
        room.players.delete(target.pid);
        kick(room, target.pid, 'The host removed you from the game.');
        broadcast(room);
        checkAllIn(room);
      }
    } else if (action === 'close') {
      for (const c of [...room.clients]) if (c.pid !== room.hostId) kick(room, c.pid, 'The host ended the game.');
      clearTimeout(room.tm);
      rooms.delete(room.code);
      return sendJson(res, 200, { ok: true, closed: true });
    } else return sendJson(res, 400, { error: 'Unknown action.' });
    return sendJson(res, 200, { ok: true });
  }

  if (route === 'accept') {
    if (!who.isHost) return sendJson(res, 403, { error: 'Only the host can approve answers.' });
    if (!['reveal', 'board'].includes(room.phase)) return sendJson(res, 409, { error: 'Too late to approve.' });
    const ans = room.answers[room.idx];
    const key = normalize(body.answer);
    let changed = 0;
    for (const a of ans.values()) {
      if (a.status === 'unknown' && normalize(a.display) === key) { a.accepted = body.accept !== false; changed++; }
    }
    if (changed) {
      computeResults(room, room.idx, false);
      if (room.phase === 'reveal' && room.phaseEndsAt - Date.now() < REVIEW_HOLD_MS) {
        room.phaseEndsAt = Date.now() + REVIEW_HOLD_MS;
        schedule(room, room.phaseEndsAt, () => afterReveal(room));
      }
      broadcast(room);
    }
    return sendJson(res, 200, { ok: true, changed });
  }

  if (route === 'react') {
    const p = who.player;
    if (!p) return sendJson(res, 403, { error: 'The host screen cannot react.' });
    const e = String(body.e || '');
    if (!REACTS.includes(e)) return sendJson(res, 400, { error: 'Unknown reaction.' });
    const now = Date.now();
    p.reacts = (p.reacts || []).filter((t) => now - t < 10000);
    if (p.reacts.length >= 8 || now - (p.reacts[p.reacts.length - 1] || 0) < 500) return sendJson(res, 429, { error: 'Easy there, pilot!' });
    p.reacts.push(now);
    emit(room, 'react', { e, n: p.name, c: p.color, pid: p.pid });
    return sendJson(res, 200, { ok: true });
  }

  if (route === 'leave') {
    if (who.player && !who.isHost) {
      room.players.delete(who.player.pid);
      kick(room, who.player.pid, 'You left the game.');
      // the last person left the Star Party: stop the clock now rather than play to the bots
      if (room.live && !humansOnline(room)) livePause(room);
      broadcast(room);
      checkAllIn(room);
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'Not found' });
}

/* ----------------------------------------------------------------- static */

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2',
};

function serveStatic(req, res, pathname) {
  let p = pathname;
  try { p = decodeURIComponent(p); } catch (_) { /* keep raw */ }
  if (p === '/' || !path.extname(p)) p = '/index.html';
  const fp = path.normalize(path.join(PUBLIC_DIR, p));
  // inside public/ only (a bare prefix check would also let "public-old/..." through)
  if (fp !== PUBLIC_DIR && !fp.startsWith(PUBLIC_DIR + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(fp, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

/* ----------------------------------------------------------------- server */

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) sendJson(res, 500, { error: 'Server error' });
  }
});

// Forget rooms nobody has touched for 3 hours.
setInterval(() => {
  const cutoff = Date.now() - 3 * 3600e3;
  for (const [code, room] of rooms) {
    if (room.lastActive < cutoff && room.clients.size === 0) { clearTimeout(room.tm); rooms.delete(code); }
  }
}, 10 * 60e3).unref();

if (require.main === module) {
  server.on('error', (e) => {
    if (e.code === 'EADDRINUSE') {
      console.log(`\n   Port ${PORT} is already in use. STARSHOT is probably already running:`);
      console.log(`   open http://localhost:${PORT} in your browser.`);
      console.log(`   (To use a different port: set PORT=3001 and run it again.)\n`);
    } else {
      console.error(e);
    }
    process.exit(1);
  });
  server.listen(PORT, '0.0.0.0', () => {
    const lines = [
      '',
      '   ★  STARSHOT is live',
      '',
      `   On this computer:   http://localhost:${PORT}`,
      ...(JOIN_URLS.length ? [`   Phones (same Wi-Fi): ${JOIN_URLS[0]}`] : []),
      ...JOIN_URLS.slice(1, 3).map((u) => `                        ${u}`),
      '',
      '   Press Ctrl+C to stop.',
      '',
    ];
    console.log(lines.join('\n'));
  });
}

module.exports = { server, rooms, PROMPTS };
