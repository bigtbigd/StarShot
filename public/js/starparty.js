/* STARSHOT — Star Party: the public drop-in game. A card on the title screen (with how many
   people are in it right now), a tile in the ☰ menu, and the drop-in itself. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  SS.homeSlots = SS.homeSlots || [];
  SS.menuTiles = SS.menuTiles || [];
  SS.sheets = SS.sheets || {};

  const ICON = '<svg viewBox="0 0 24 24" class="px-ico" shape-rendering="crispEdges"><g fill="#ffd36e"><rect x="11" y="1" width="2" height="5"/><rect x="11" y="18" width="2" height="5"/><rect x="1" y="11" width="5" height="2"/><rect x="18" y="11" width="5" height="2"/></g><g fill="#ff8a4c"><rect x="9" y="7" width="6" height="10"/><rect x="7" y="9" width="10" height="6"/></g><rect x="10" y="10" width="4" height="4" fill="#fff"/><g fill="#4fd8ff"><rect x="3" y="3" width="2" height="2"/><rect x="19" y="4" width="2" height="2"/><rect x="4" y="19" width="2" height="2"/><rect x="19" y="19" width="2" height="2"/></g></svg>';
  SS.ICONS = { ...(SS.ICONS || {}), star: ICON };

  let pollT = null;
  async function poll() {
    clearTimeout(pollT);
    const el = document.getElementById('starOnline');
    if (!el) return; // left the title screen
    try {
      const j = await fetch('/api/starparty').then((r) => r.json());
      el.innerHTML = j.online > 0
        ? `<b>${j.online}</b> ${j.online === 1 ? 'pilot' : 'pilots'} online now`
        : 'drop in · CPU pilots are waiting';
    } catch (_) { /* offline */ }
    pollT = setTimeout(poll, 8000);
  }

  async function dropIn(name) {
    const ui = SS.ui;
    try {
      const color = SS.prefs ? SS.prefs.get().color : null;
      const r = await ui.api('starparty', { name, color });
      SS.sfx.join();
      ui.enterRoom(r);
    } catch (e) { SS.sfx.error(); ui.toast(e.message); }
  }
  function go() {
    SS.sfx.click();
    const name = localStorage.getItem('starshot.name');
    if (name) return dropIn(name);
    return SS.ui.openSheet('starname');
  }
  SS.starParty = { go };

  SS.homeSlots.push({
    where: 'cards',
    html: () => `<button class="party-card star-card" id="goStar" type="button">
        <span class="party-tag live"><i class="live-dot"></i>Live now</span>
        <span class="party-ico" aria-hidden="true">${ICON}</span>
        <span class="party-name">Star party</span>
        <span class="party-sub" id="starOnline">drop in · play everyone</span>
      </button>`,
    wire: () => { const b = document.getElementById('goStar'); if (b) b.onclick = go; poll(); },
  });
  SS.menuTiles.push({ where: 'play', id: 'tStar', ico: ICON, label: 'Star party', cls: 'live-tile', run: go });

  // first time: pick a name before dropping in
  SS.sheets.starname = () => ({
    title: 'Star party',
    body: `<form class="join-sheet" id="starForm" autocomplete="off">
        <div class="js-art">${ICON}</div>
        <p>Everyone online plays the same prompt, live. What should we call you?</p>
        <input class="field" id="starName" maxlength="16" placeholder="Your name" aria-label="Your name">
        <button class="btn btn-launch btn-big btn-block" type="submit">Drop in ▶</button>
      </form>`,
    wire(root) {
      const inp = root.querySelector('#starName');
      setTimeout(() => inp.focus(), 30);
      root.querySelector('#starForm').onsubmit = (e) => {
        e.preventDefault();
        const n = inp.value.trim();
        if (!n) { SS.ui.shake(inp); inp.focus(); return; }
        localStorage.setItem('starshot.name', n.slice(0, 16));
        dropIn(n);
      };
    },
  });
})();
