/* ============================================================
   RT — szablony gier agenta 2 (rise-games-templates2.js), v3.46.12
   Dokłada gotowe szablony do Kreatora gier (agent 1) przez globalną tablicę:
     (window.RT_GAME_TEMPLATES = window.RT_GAME_TEMPLATES || []).push({
        id, name, icon, desc, html });
   Każdy html to JEDEN samodzielny plik: bez sieci, bez localStorage
   (piaskownica je blokuje), dotyk + mysz, dopasowany do ekranu telefonu,
   polskie teksty, wynik przez: if (window.RT) RT.score(punkty).
   Nowe id (bez kolizji z agentem 1): tpl-sekwencja, tpl-zbijak, tpl-strzelanka.
   ============================================================ */
(function () {
  'use strict';
  var T = (window.RT_GAME_TEMPLATES = window.RT_GAME_TEMPLATES || []);

  /* ---------- SZABLON 1: Sekwencja (typu Simon) ---------- */
  var HTML_SEKWENCJA =
'<!doctype html>\n' +
'<html lang="pl"><head><meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">\n' +
'<style>\n' +
'html,body{margin:0;height:100%;background:#0f172a;color:#fff;font-family:sans-serif;touch-action:manipulation;-webkit-user-select:none;user-select:none}\n' +
'#hud{position:fixed;top:0;left:0;right:0;display:flex;justify-content:space-between;padding:12px 16px;font-weight:800;font-size:18px}\n' +
'#grid{position:fixed;inset:60px 16px 16px;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:12px}\n' +
'.pad{border-radius:18px;opacity:.55;cursor:pointer;transition:opacity .12s}\n' +
'.pad.on{opacity:1}\n' +
'#g{background:#22c55e}#r{background:#ef4444}#y{background:#eab308}#b{background:#3b82f6}\n' +
'#ov{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;background:rgba(15,23,42,.92);padding:24px}\n' +
'button{font-size:20px;padding:12px 26px;border:0;border-radius:14px;background:#f5c518;color:#241a08;font-weight:800}\n' +
'</style></head><body>\n' +
'<div id="hud"><span id="lvl">Poziom: 0</span><span id="rec"></span></div>\n' +
'<div id="grid">\n' +
'  <div class="pad" id="g"></div><div class="pad" id="r"></div>\n' +
'  <div class="pad" id="y"></div><div class="pad" id="b"></div>\n' +
'</div>\n' +
'<div id="ov"><h2>Sekwencja</h2><p>Zapamiętaj kolejność świecących pól i powtórz ją dotykiem. Każdy poziom dokłada jedno pole.</p><button id="go">Start</button></div>\n' +
'<script>\n' +
'var ids=["g","r","y","b"],pads={};ids.forEach(function(k){pads[k]=document.getElementById(k);});\n' +
'var seq=[],step=0,lock=true,level=0;\n' +
'var ov=document.getElementById("ov"),lvlEl=document.getElementById("lvl");\n' +
'function flash(k,ms){return new Promise(function(res){var p=pads[k];p.classList.add("on");if(window.RT)RT.vibrate(12);setTimeout(function(){p.classList.remove("on");setTimeout(res,160);},ms||380);});}\n' +
'function playback(){lock=true;var i=0;(function nxt(){if(i>=seq.length){lock=false;step=0;return;}flash(seq[i++]).then(nxt);})();}\n' +
'function addStep(){seq.push(ids[Math.floor(Math.random()*4)]);level=seq.length-1;lvlEl.textContent="Poziom: "+level;}\n' +
'function start(){seq=[];level=0;lvlEl.textContent="Poziom: 0";ov.style.display="none";addStep();setTimeout(playback,500);}\n' +
'function gameOver(){lock=true;if(window.RT)RT.score(level);ov.innerHTML="<h2>Koniec!</h2><p>Zaliczony poziom: <b>"+level+"</b></p><button id=go>Jeszcze raz</button>";ov.style.display="flex";document.getElementById("go").onclick=start;}\n' +
'function tap(k){if(lock)return;if(window.RT)RT.vibrate(10);flash(k,220);if(k===seq[step]){step++;if(step>=seq.length){lock=true;level=seq.length;lvlEl.textContent="Poziom: "+level;setTimeout(function(){addStep();playback();},700);}}else{gameOver();}}\n' +
'ids.forEach(function(k){pads[k].addEventListener("pointerdown",function(){tap(k);});});\n' +
'document.getElementById("go").onclick=start;\n' +
'<\/script></body></html>\n';

  /* ---------- SZABLON 2: Zbijak (typu Breakout) ---------- */
  var HTML_ZBIJAK =
'<!doctype html>\n' +
'<html lang="pl"><head><meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">\n' +
'<style>\n' +
'html,body{margin:0;height:100%;overflow:hidden;background:#0b1020;touch-action:none;font-family:sans-serif;color:#fff}\n' +
'canvas{display:block;background:#0b1020}\n' +
'#ov{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;background:rgba(11,16,32,.9);padding:24px}\n' +
'button{font-size:20px;padding:12px 26px;border:0;border-radius:14px;background:#f5c518;color:#241a08;font-weight:800}\n' +
'</style></head><body>\n' +
'<canvas id="c"></canvas>\n' +
'<div id="ov"><h2>Zbijak</h2><p>Przesuwaj paletkę palcem. Odbijaj piłkę i rozbij wszystkie cegły. Masz 3 życia.</p><button id="go">Start</button></div>\n' +
'<script>\n' +
'var cv=document.getElementById("c"),ctx=cv.getContext("2d"),ov=document.getElementById("ov");\n' +
'var W,H,DPR=Math.min(window.devicePixelRatio||1,2);\n' +
'function resize(){W=cv.clientWidth=innerWidth;H=cv.clientHeight=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);}\n' +
'addEventListener("resize",resize);resize();\n' +
'var pad,ball,bricks,score,lives,raf=0,running=false;\n' +
'var COLORS=["#ef4444","#f59e0b","#eab308","#22c55e","#3b82f6"];\n' +
'function reset(){pad={w:Math.max(70,W*0.22),h:14,x:W/2};var sp=Math.max(3.5,W*0.012);ball={x:W/2,y:H-60,r:8,vx:sp*0.7,vy:-sp};bricks=[];var cols=Math.max(4,Math.floor(W/70)),rows=5,gap=6,bw=(W-gap)/cols-gap,bh=22;for(var r=0;r<rows;r++)for(var cc=0;cc<cols;cc++){bricks.push({x:gap+cc*(bw+gap),y:70+r*(bh+gap),w:bw,h:bh,c:COLORS[r%COLORS.length],alive:true});}score=0;lives=3;}\n' +
'function move(x){if(pad)pad.x=Math.max(pad.w/2,Math.min(W-pad.w/2,x));}\n' +
'cv.addEventListener("pointermove",function(e){move(e.clientX);});\n' +
'cv.addEventListener("pointerdown",function(e){move(e.clientX);});\n' +
'function loseLife(){lives--;if(window.RT)RT.vibrate(80);if(lives<=0){return end(false);}var sp=Math.max(3.5,W*0.012);ball={x:W/2,y:H-60,r:8,vx:sp*0.7,vy:-sp};}\n' +
'function step(){ctx.clearRect(0,0,W,H);\n' +
'  ball.x+=ball.vx;ball.y+=ball.vy;\n' +
'  if(ball.x<ball.r){ball.x=ball.r;ball.vx*=-1;}if(ball.x>W-ball.r){ball.x=W-ball.r;ball.vx*=-1;}\n' +
'  if(ball.y<ball.r){ball.y=ball.r;ball.vy*=-1;}\n' +
'  var py=H-40;if(ball.y>py-ball.r&&ball.y<py+pad.h&&ball.x>pad.x-pad.w/2&&ball.x<pad.x+pad.w/2&&ball.vy>0){ball.vy*=-1;ball.vx+=(ball.x-pad.x)/pad.w*4;ball.y=py-ball.r;}\n' +
'  if(ball.y>H+30){loseLife();}\n' +
'  var remaining=0;for(var i=0;i<bricks.length;i++){var b=bricks[i];if(!b.alive)continue;remaining++;if(ball.x>b.x&&ball.x<b.x+b.w&&ball.y>b.y&&ball.y<b.y+b.h){b.alive=false;ball.vy*=-1;score+=10;if(window.RT){RT.score(score);RT.vibrate(10);}}}\n' +
'  for(var j=0;j<bricks.length;j++){var k=bricks[j];if(!k.alive)continue;ctx.fillStyle=k.c;ctx.fillRect(k.x,k.y,k.w,k.h);}\n' +
'  ctx.fillStyle="#e2e8f0";ctx.fillRect(pad.x-pad.w/2,py,pad.w,pad.h);\n' +
'  ctx.beginPath();ctx.arc(ball.x,ball.y,ball.r,0,7);ctx.fillStyle="#f5c518";ctx.fill();\n' +
'  ctx.fillStyle="#fff";ctx.font="bold 16px sans-serif";ctx.fillText("Punkty: "+score,12,24);ctx.fillText("Życia: "+lives,W-92,24);\n' +
'  if(remaining===0){return end(true);}\n' +
'  if(running)raf=requestAnimationFrame(step);}\n' +
'function start(){reset();ov.style.display="none";running=true;cancelAnimationFrame(raf);raf=requestAnimationFrame(step);}\n' +
'function end(win){running=false;cancelAnimationFrame(raf);if(window.RT)RT.score(score);ov.innerHTML="<h2>"+(win?"Wygrana!":"Koniec")+"</h2><p>Punkty: "+score+"</p><button id=go>Zagraj ponownie</button>";ov.style.display="flex";document.getElementById("go").onclick=start;}\n' +
'document.getElementById("go").onclick=start;\n' +
'<\/script></body></html>\n';

  /* ---------- SZABLON 3: Strzelanka ---------- */
  var HTML_STRZELANKA =
'<!doctype html>\n' +
'<html lang="pl"><head><meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">\n' +
'<style>\n' +
'html,body{margin:0;height:100%;overflow:hidden;background:#05070f;touch-action:none;font-family:sans-serif;color:#fff}\n' +
'canvas{display:block}\n' +
'#ov{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;text-align:center;background:rgba(5,7,15,.9);padding:24px}\n' +
'button{font-size:20px;padding:12px 26px;border:0;border-radius:14px;background:#f5c518;color:#241a08;font-weight:800}\n' +
'</style></head><body>\n' +
'<canvas id="c"></canvas>\n' +
'<div id="ov"><h2>Strzelanka</h2><p>Przesuwaj statek palcem. Strzela sam. Zestrzeliwuj meteory, zanim dolecą na dół. Masz 3 życia.</p><button id="go">Start</button></div>\n' +
'<script>\n' +
'var cv=document.getElementById("c"),ctx=cv.getContext("2d"),ov=document.getElementById("ov");\n' +
'var W,H,DPR=Math.min(window.devicePixelRatio||1,2);\n' +
'function resize(){W=cv.clientWidth=innerWidth;H=cv.clientHeight=innerHeight;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);}\n' +
'addEventListener("resize",resize);resize();\n' +
'var ship,bullets,foes,score,lives,raf=0,running=false,fireT=0,spawnT=0;\n' +
'function reset(){ship={x:W/2,y:H-70,w:34};bullets=[];foes=[];score=0;lives=3;fireT=0;spawnT=0;}\n' +
'function move(x){if(ship)ship.x=Math.max(20,Math.min(W-20,x));}\n' +
'cv.addEventListener("pointermove",function(e){move(e.clientX);});\n' +
'cv.addEventListener("pointerdown",function(e){move(e.clientX);});\n' +
'function step(){ctx.clearRect(0,0,W,H);\n' +
'  fireT++;if(fireT>=14){fireT=0;bullets.push({x:ship.x,y:ship.y-20});}\n' +
'  spawnT++;var rate=Math.max(26,70-Math.floor(score/50));if(spawnT>=rate){spawnT=0;foes.push({x:24+Math.random()*(W-48),y:-20,r:16+Math.random()*10,s:1.4+Math.random()*1.6+score/800});}\n' +
'  for(var i=bullets.length-1;i>=0;i--){var b=bullets[i];b.y-=8;if(b.y<-10){bullets.splice(i,1);continue;}ctx.fillStyle="#f5c518";ctx.fillRect(b.x-2,b.y,4,12);}\n' +
'  for(var j=foes.length-1;j>=0;j--){var f=foes[j];f.y+=f.s;\n' +
'    ctx.beginPath();ctx.arc(f.x,f.y,f.r,0,7);ctx.fillStyle="#94a3b8";ctx.fill();\n' +
'    var hit=false;for(var k=bullets.length-1;k>=0;k--){var bb=bullets[k];var dx=bb.x-f.x,dy=bb.y-f.y;if(dx*dx+dy*dy<(f.r+6)*(f.r+6)){bullets.splice(k,1);hit=true;break;}}\n' +
'    if(hit){foes.splice(j,1);score+=10;if(window.RT){RT.score(score);RT.vibrate(8);}continue;}\n' +
'    var sdx=f.x-ship.x,sdy=f.y-ship.y;if(sdx*sdx+sdy*sdy<(f.r+16)*(f.r+16)){foes.splice(j,1);loseLife();continue;}\n' +
'    if(f.y>H+20){foes.splice(j,1);loseLife();}\n' +
'  }\n' +
'  ctx.fillStyle="#38bdf8";ctx.beginPath();ctx.moveTo(ship.x,ship.y-18);ctx.lineTo(ship.x-16,ship.y+16);ctx.lineTo(ship.x+16,ship.y+16);ctx.closePath();ctx.fill();\n' +
'  ctx.fillStyle="#fff";ctx.font="bold 16px sans-serif";ctx.fillText("Punkty: "+score,12,24);ctx.fillText("Życia: "+lives,W-92,24);\n' +
'  if(running)raf=requestAnimationFrame(step);}\n' +
'function loseLife(){lives--;if(window.RT)RT.vibrate(100);if(lives<=0)end();}\n' +
'function start(){reset();ov.style.display="none";running=true;cancelAnimationFrame(raf);raf=requestAnimationFrame(step);}\n' +
'function end(){running=false;cancelAnimationFrame(raf);if(window.RT)RT.score(score);ov.innerHTML="<h2>Koniec</h2><p>Punkty: "+score+"</p><button id=go>Zagraj ponownie</button>";ov.style.display="flex";document.getElementById("go").onclick=start;}\n' +
'document.getElementById("go").onclick=start;\n' +
'<\/script></body></html>\n';

  T.push({ id: 'tpl-sekwencja', name: 'Sekwencja', icon: '🎵',
    desc: 'Gra pamięciowa (typu Simon): powtórz rosnącą sekwencję kolorów.',
    html: HTML_SEKWENCJA });
  T.push({ id: 'tpl-zbijak', name: 'Zbijak', icon: '🧱',
    desc: 'Odbijaj piłkę paletką i rozbijaj cegły (typu Breakout).',
    html: HTML_ZBIJAK });
  T.push({ id: 'tpl-strzelanka', name: 'Strzelanka', icon: '🚀',
    desc: 'Statek strzela sam — zestrzeliwuj spadające meteory.',
    html: HTML_STRZELANKA });
})();
