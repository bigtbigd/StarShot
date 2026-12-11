/* STARSHOT — emoji reactions.
   In any room with other people in it, a little button in the corner opens 8 emojis.
   Tap one and it floats up on every screen in the room (phones and the big screen),
   with your name on it. CPU pilots in the Star Party react to their own results too. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  SS.stateHooks = SS.stateHooks || [];
  SS.sseHooks = SS.sseHooks || {};
  const LIST = ['🚀', '🔥', '😂', '🤯', '👏', '😱', '💀', '🌟'];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let dock = null, open = false, V = null, lastSound = 0;
  const floats = [];

  function build() {
    dock = document.createElement('div');
    dock.className = 'react-dock';
    dock.hidden = true;
    dock.innerHTML = `
      <div class="react-pal" id="reactPal" hidden>${LIST.map((e) => `<button type="button" class="react-e" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>
      <button type="button" class="react-toggle" id="reactToggle" aria-label="Send a reaction" aria-expanded="false">😀</button>`;
    document.body.appendChild(dock);
    const pal = dock.querySelector('#reactPal'), tog = dock.querySelector('#reactToggle');
    const setOpen = (o) => { open = o; pal.hidden = !o; tog.setAttribute('aria-expanded', String(o)); tog.classList.toggle('on', o); };
    tog.onclick = () => { SS.sfx.click(); setOpen(!open); };
    pal.querySelectorAll('[data-e]').forEach((b) => {
      b.onclick = async () => {
        setOpen(false);
        b.blur();
        if (!SS.ui) return;
        try { await SS.ui.api('react', { ...SS.ui.creds(), e: b.dataset.e }); }
        catch (err) { SS.ui.toast(err.message, 1400); }
      };
    });
    document.addEventListener('pointerdown', (e) => { if (open && !dock.contains(e.target)) setOpen(false); });
    dock.close = () => setOpen(false);
  }

  // who can react: anyone in a room with someone else in it, once their answer is in
  function wanted(v) {
    if (!v || !v.me) return false;
    const others = (v.players || []).some((p) => p.pid !== v.me.pid);
    if (!others) return false;
    if (v.phase === 'question') return !!v.myAnswer;
    return true;
  }

  SS.stateHooks.push((v) => {
    V = v;
    if (!dock) build();
    const show = wanted(v);
    if (!show && open) dock.close();
    dock.hidden = !show;
    if (!v) floats.splice(0).forEach((f) => f.remove());
  });

  // one reaction arrives: it floats up from the bottom with the sender's name
  SS.sseHooks.react = (d) => {
    if (!d || !LIST.includes(d.e)) return;
    const mine = V && V.me && d.pid === V.me.pid;
    const el = document.createElement('div');
    el.className = 'react-float' + (mine ? ' mine' : '');
    const col = SS.PLAYER_COLORS[(d.c | 0) % 8];
    el.innerHTML = `<span class="rf-e">${d.e}</span><span class="rf-n" style="--c:${col}">${esc(d.n)}</span>`;
    const w = window.innerWidth;
    const x = mine ? w - 70 - Math.random() * 40 : 30 + Math.random() * Math.max(60, w - 140);
    el.style.left = `${x}px`;
    document.body.appendChild(el);
    floats.push(el);
    while (floats.length > 14) floats.shift().remove();
    const rise = SS.calm ? 60 : 160 + Math.random() * 120;
    const drift = SS.calm ? 0 : (Math.random() - 0.5) * 60;
    const ms = SS.calm ? 1600 : 2600 + Math.random() * 600;
    if (el.animate) {
      el.animate([
        { transform: 'translate(-50%, 0) scale(0.4)', opacity: 0 },
        { transform: `translate(-50%, ${-rise * 0.25}px) scale(1.15)`, opacity: 1, offset: 0.15 },
        { transform: `translate(calc(-50% + ${drift}px), ${-rise * 0.8}px) scale(1)`, opacity: 1, offset: 0.75 },
        { transform: `translate(calc(-50% + ${drift * 1.3}px), ${-rise}px) scale(0.95)`, opacity: 0 },
      ], { duration: ms, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
    }
    setTimeout(() => { el.remove(); const i = floats.indexOf(el); if (i >= 0) floats.splice(i, 1); }, ms + 50);
    const t = performance.now();
    if (!mine && t - lastSound > 350) { lastSound = t; SS.sfx.blip(); }
  };
})();
