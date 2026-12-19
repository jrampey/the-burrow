// Classic script shared by the wall and older Silk compatibility view.
(function () {
  'use strict';
  if (!/^\/panel(?:\/|-legacy\.html)?$/.test(location.pathname) ||
      /(?:^|[?&])keepAwake=0(?:&|$)/.test(location.search)) return;

  // Ten seconds of mono PCM. Signed 16-bit zero samples are digital silence.
  // Leave the media element unmuted so Silk sees normal looping playback.
  var bytes = 8000 * 10 * 2;
  var wav = new DataView(new ArrayBuffer(44 + bytes));
  function tag(at, value) {
    for (var i = 0; i < value.length; i++) wav.setUint8(at + i, value.charCodeAt(i));
  }
  tag(0, 'RIFF');
  wav.setUint32(4, bytes + 36, true);
  tag(8, 'WAVEfmt ');
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 1, true);
  wav.setUint32(24, 8000, true);
  wav.setUint32(28, 16000, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  tag(36, 'data');
  wav.setUint32(40, bytes, true);

  var audio = document.createElement('audio');
  audio.hidden = true;
  audio.id = 'wall-keep-awake';
  audio.loop = true;
  audio.src = URL.createObjectURL(new Blob([wav.buffer], { type: 'audio/wav' }));
  document.body.appendChild(audio);
  var visible = true;
  function blocked() {
    audio.setAttribute('data-state', 'waiting');
  }
  function resume() {
    if (!visible || document.hidden || !audio.paused) return;
    try {
      var attempt = audio.play();
      if (attempt && attempt.catch) attempt.catch(blocked);
    } catch (err) { blocked(); }
  }
  audio.addEventListener('playing', function () { audio.setAttribute('data-state', 'playing'); });
  // Retry synchronously inside a real gesture if autoplay or audio focus was denied.
  ['touchend', 'click', 'keydown'].forEach(function (name) {
    document.addEventListener(name, resume, true);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) audio.pause();
    else resume();
  });
  window.addEventListener('pagehide', function () { visible = false; audio.pause(); });
  window.addEventListener('pageshow', function () { visible = true; resume(); });
  resume();
})();
