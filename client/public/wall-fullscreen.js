(function () {
  'use strict';
  if (!/^\/panel(?:\/|-legacy\.html)?$/.test(location.pathname)) return;
  var automatic=true, attempted=false;
  try { automatic=localStorage.getItem('wall.fullscreen')!=='off'; } catch (_) {}
  function active(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function sync(){
    var button=document.getElementById('wall-fullscreen');
    if (!button) return;
    var label=active()?'Show address bar':'Hide address bar';
    button.setAttribute('aria-pressed',String(active()));
    button.setAttribute('aria-label',label);
    button.title=label;
    if (!button.querySelector('svg')) button.textContent=label;
  }
  function prefer(value){
    automatic=value;
    try { localStorage.setItem('wall.fullscreen',value?'on':'off'); } catch (_) {}
  }
  function request(manual){
    var leaving=active();
    if (!manual && (leaving || !automatic || attempted)) return;
    attempted=true;
    var target=leaving?document:document.documentElement;
    var method=leaving?document.exitFullscreen||document.webkitExitFullscreen:target.requestFullscreen||target.webkitRequestFullscreen;
    function failed(){
      var note=document.getElementById('wall-fullscreen-note');
      if (!manual || !note) return;
      note.textContent=leaving?'Use Back to leave full screen.':'This browser blocked full screen.';
      setTimeout(function(){note.textContent='';},4500);
    }
    if (!method) return failed();
    if (manual) prefer(!leaving);
    try {
      var result=!leaving && method===target.requestFullscreen ? method.call(target,{navigationUI:'hide'}) : method.call(target);
      if(result && result.catch) result.catch(failed);
      else setTimeout(function(){if(active()===leaving)failed();},1500);
    } catch (_) {failed();}
  }
  document.addEventListener('fullscreenchange',sync);
  document.addEventListener('webkitfullscreenchange',sync);
  document.addEventListener('click',function(e){
    var button=document.getElementById('wall-fullscreen');
    if (button && button.contains(e.target)) request(true);
    else if(e.isTrusted) request(false);
  },true);
  document.addEventListener('touchend',function(e){
    var button=document.getElementById('wall-fullscreen');
    if(e.isTrusted && !(button && button.contains(e.target))) request(false);
  },true);
  window.addEventListener('pageshow',function(){
    sync();
    if(navigator.userActivation && navigator.userActivation.isActive) request(false);
  });
  sync();
})();
