/* STARSHOT — the 2× booster.
   A pill over the answer box: arm it, and the prompt you launch on scores double.
   One per game (in the Star Party and Unlimited it recharges every 5 rounds).
   The server decides whether you really have one; this is just the switch. */
(() => {
  'use strict';
  const SS = (window.SS = window.SS || {});
  let armed = false;
  const BOLT = '<svg viewBox="0 0 24 24" class="px-ico bolt-ico" shape-rendering="crispEdges" aria-hidden="true"><path d="M14 1 4 14h6.5l-2.5 9 11-14h-6.5L15 1z" fill="#ffd36e" stroke="#ff8a4c" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  SS.boost = {
    BOLT,
    // the pill (inside the answer form). v.me.boost: 0 ready · n rounds to recharge · -1 used
    html(v) {
      armed = false;
      const b = v && v.me ? v.me.boost : -1;
      if (b === 0) return `<button type="button" class="boost-pill" id="boostBtn" aria-pressed="false" title="This prompt scores double">${BOLT}<span class="bp-t">2× booster</span></button>`;
      if (b > 0) return `<span class="boost-pill off" title="Your booster is recharging">${BOLT}<span class="bp-t">recharging · ${b}</span></span>`;
      return '';
    },
    wire(root) {
      const b = root && root.querySelector('#boostBtn');
      if (!b) return;
      b.onclick = () => {
        armed = !armed;
        b.classList.toggle('armed', armed);
        b.setAttribute('aria-pressed', String(armed));
        b.querySelector('.bp-t').textContent = armed ? '2× armed!' : '2× booster';
        if (armed) { SS.sfx.lock(); if (SS.prefs) SS.prefs.buzz(25); } else SS.sfx.click();
        const inp = document.getElementById('answerIn');
        if (inp && !inp.disabled) inp.focus();
      };
    },
    armed: () => armed,
    // the result card's chip
    chip: (r) => (r && r.boost && r.status !== 'none' ? `<span class="x-chip hot">${BOLT} 2× booster${r.tier > 0 ? '' : ' (wasted!)'}</span>` : ''),
  };
})();
