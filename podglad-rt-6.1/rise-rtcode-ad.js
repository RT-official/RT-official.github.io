/* rise-rtcode-ad.js — dismissible in-app promo for RTcode (sibling app). Defensive, non-intrusive. */
(function () {
  try {
    if (localStorage.getItem('rt_rtcode_ad_v1') === 'dismissed') return;
    var SITE = 'https://zxmnhbkqhupoaaocwzhw.supabase.co/storage/v1/object/public/website/index.html#rtcode';
    function show() {
      if (document.getElementById('rtcode-ad')) return;
      if (!document.body) return;
      var bar = document.createElement('div');
      bar.id = 'rtcode-ad';
      bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));z-index:99998;background:#141415;color:#fafafa;border:1px solid rgba(245,197,24,.45);border-radius:14px;padding:11px 12px;display:flex;align-items:center;gap:11px;box-shadow:0 10px 32px rgba(0,0,0,.5);font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto';
      bar.innerHTML =
        '<div style="width:38px;height:38px;border-radius:10px;background:#fff;display:grid;place-items:center;font-weight:800;font-family:Georgia,serif;color:#111;flex:0 0 auto">RT</div>' +
        '<div style="flex:1;min-width:0"><div style="font-weight:700;font-size:14px">RTcode — koduj z telefonu</div><div style="font-size:12px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Nowa apka od RT: steruj komputerem z telefonu.</div></div>' +
        '<button id="rtcode-ad-go" style="flex:0 0 auto;background:#F5C518;color:#09090b;border:none;border-radius:999px;padding:9px 15px;font-weight:700;font-size:13px;cursor:pointer">Zobacz</button>' +
        '<button id="rtcode-ad-x" aria-label="Zamknij" style="flex:0 0 auto;background:none;border:none;color:#a1a1aa;font-size:22px;line-height:1;cursor:pointer;padding:0 4px">×</button>';
      document.body.appendChild(bar);
      var close = function () { try { localStorage.setItem('rt_rtcode_ad_v1', 'dismissed'); } catch (e) {} if (bar.parentNode) bar.parentNode.removeChild(bar); };
      document.getElementById('rtcode-ad-x').onclick = close;
      document.getElementById('rtcode-ad-go').onclick = function () {
        try { localStorage.setItem('rt_rtcode_ad_v1', 'dismissed'); } catch (e) {}
        try { window.open(SITE, '_blank'); } catch (e) { try { location.href = SITE; } catch (e2) {} }
        if (bar.parentNode) bar.parentNode.removeChild(bar);
      };
    }
    var arm = function () { setTimeout(show, 4500); };
    if (document.readyState === 'complete' || document.readyState === 'interactive') arm();
    else document.addEventListener('DOMContentLoaded', arm);
  } catch (e) { /* never break RT */ }
})();
