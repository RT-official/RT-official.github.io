/* RT: floating selection for the existing navigation. Does not replace handlers. */
(function () {
  'use strict';
  let bar = null, lens = null, pending = false, observer = null;
  function update() {
    pending = false;
    if (!bar || !bar.isConnected) { bind(); return; }
    const selected = bar.querySelector('.tab-item.active:not(.tab-plus)');
    if (!selected || !selected.getClientRects().length) { lens.hidden = true; return; }
    const a = selected.getBoundingClientRect(), b = bar.getBoundingClientRect();
    lens.hidden = false;
    lens.style.width = a.width + 'px';
    lens.style.height = a.height + 'px';
    lens.style.transform = 'translate3d(' + (a.left - b.left - bar.clientLeft) + 'px,' + (a.top - b.top - bar.clientTop) + 'px,0)';
  }
  function schedule() { if (!pending) { pending = true; requestAnimationFrame(update); } }
  function bind() {
    const next = document.querySelector('.phone-container .tab-bar');
    if (next === bar && next && lens && lens.isConnected) { schedule(); return; }
    if (observer) observer.disconnect();
    if (lens) lens.remove();
    bar = next; lens = null;
    if (!bar) return;
    lens = document.createElement('span'); lens.className = 'rt-motion-lens';
    lens.setAttribute('aria-hidden', 'true'); lens.hidden = true;
    bar.prepend(lens);
    observer = new MutationObserver(function(records) { if (records.some(function(r) { return r.target !== lens && !lens.contains(r.target); })) schedule(); });
    observer.observe(bar, {attributes: true, attributeFilter: ['class','style'], childList: true, subtree: true});
    schedule();
  }
  new MutationObserver(bind).observe(document.documentElement, {childList:true, subtree:true});
  window.addEventListener('resize', schedule, {passive:true});
  window.addEventListener('orientationchange', schedule, {passive:true});
  document.addEventListener('click', function(e) { if (bar && bar.contains(e.target)) schedule(); }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind, {once:true}); else bind();
})();
