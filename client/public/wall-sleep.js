// Shared by the React dashboard and the older Silk fallback.
(function () {
  'use strict';
  var last = Date.now(), schedule, clock, shade, held = false, suppressUntil = 0;
  function dismiss() {
    if (!shade) return;
    if (shade.open && shade.close) shade.close();
    shade.remove();
    shade = null;
    document.documentElement.removeAttribute('data-sleeping');
    last = Date.now();
    document.dispatchEvent(new Event('displaywake'));
  }
  function darken() {
    if (shade) return;
    shade = document.createElement('dialog');
    shade.setAttribute('aria-label','Sleeping. Touch to wake.');
    shade.setAttribute('id','display-sleep');
    shade.style.cssText='position:fixed;inset:0;top:0;left:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:black;opacity:1;z-index:2147483647;touch-action:none;cursor:none;outline:none;';
    document.body.appendChild(shade);
    if (shade.showModal) shade.showModal();
    else shade.style.display='block';
    document.documentElement.setAttribute('data-sleeping','');
  }
  function check() {
    if (!clock || !schedule || !schedule.enabled) return dismiss();
    var time = clock.format(new Date(Date.now())).replace(/^24:/,'00:');
    var a = schedule.start, b = schedule.end;
    var night = a < b ? time >= a && time < b : time >= a || time < b;
    if (!night) dismiss();
    else if (!document.hidden && Date.now()-last >= 300000) darken();
  }
  function configure(value) {
    clock = new Intl.DateTimeFormat('en-GB',{timeZone:value.zone,hour:'2-digit',minute:'2-digit',hour12:false});
    schedule = value;
    check();
  }
  function refresh() {
    var request = new XMLHttpRequest();
    request.open('GET','/api/panel/display');
    request.timeout = 12000;
    request.onload = function () {
      if (request.status !== 200) return;
      try { configure(JSON.parse(request.responseText)); } catch (_) { /* retain the last schedule */ }
    };
    request.send();
  }
  function input(e) {
    var now = Date.now();
    var down = /^(pointerdown|mousedown|touchstart|keydown|wheel)$/.test(e.type);
    var up = /^(pointerup|mouseup|touchend|pointercancel|touchcancel|keyup)$/.test(e.type);
    if (shade || (now < suppressUntil && !down)) {
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      if (shade && (down || e.type==='click')) {
        suppressUntil = now + 650;
        held = true;
        dismiss();
      }
      if (up) held = false;
      return;
    }
    if (down && held && now < suppressUntil) {
      if (e.cancelable) e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (down) { suppressUntil = 0; held = false; }
    if (e.type !== 'click' || e.isTrusted) last = now;
  }
  ['pointerdown','pointerup','pointercancel','pointermove','touchstart','touchmove','touchend','touchcancel','mousedown','mouseup','keydown','keyup','wheel','click','input'].forEach(function (name) {
    window.addEventListener(name,input,{capture:true,passive:false});
  });
  document.addEventListener('visibilitychange',check);
  document.addEventListener('displaysettings',refresh);
  refresh();
  setInterval(refresh,60000);
  setInterval(check,1000);
}());
