/* RT Android: check for RT-only releases while the app is visible. */
(function(){
  'use strict';
  var endpoint='https://zxmnhbkqhupoaaocwzhw.supabase.co/rest/v1/app_versions?select=version,download_url&platform=eq.android&order=created_at.desc&limit=1';
  var key='sb_publishable_wZDLcF79U5_urQcXmUneOw_eykEZ5Sb';
  var current='6.1',inFlight=false,bar=null;
  function compare(a,b){var x=String(a||'').replace(/^v/i,'').split('.').map(Number),y=String(b||'').replace(/^v/i,'').split('.').map(Number);for(var i=0;i<Math.max(x.length,y.length);i++){var d=(x[i]||0)-(y[i]||0);if(d)return d>0?1:-1;}return 0;}
  function safeUrl(raw){try{var u=new URL(raw);return u.protocol==='https:'&&(u.hostname==='zxmnhbkqhupoaaocwzhw.supabase.co'||u.hostname==='github.com')?u.href:null;}catch(_){return null;}}
  function show(rel){var url=safeUrl(rel.download_url);if(!url)return;if(!bar){bar=document.createElement('a');bar.setAttribute('role','status');bar.style.cssText='position:fixed;z-index:2147483640;left:50%;bottom:calc(74px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);background:linear-gradient(110deg,#876bd9,#5aaad8,#53bea7);color:white;font:600 13px/1.35 system-ui,sans-serif;padding:10px 16px;border-radius:24px;box-shadow:0 5px 22px #4d458644;text-decoration:none;white-space:nowrap;';document.body.appendChild(bar);}bar.textContent='Aktualizacja RT '+String(rel.version)+' — pobierz';bar.href=url;bar.onclick=function(e){e.preventDefault();try{window.open(url,'_system');}catch(_){location.href=url;}};}
  async function check(){if(inFlight||document.hidden||navigator.onLine===false)return;inFlight=true;var ctl=new AbortController(),tm=setTimeout(function(){ctl.abort()},15000);try{var r=await fetch(endpoint,{cache:'no-store',headers:{apikey:key,Authorization:'Bearer '+key},signal:ctl.signal});if(!r.ok)return;var rows=await r.json(),latest=rows&&rows[0];if(latest&&compare(latest.version,current)>0)show(latest);}catch(_){}finally{clearTimeout(tm);inFlight=false;}}
  document.addEventListener('visibilitychange',function(){if(!document.hidden)check();});document.addEventListener('resume',check);window.addEventListener('online',check);setInterval(check,60000);check();
})();
