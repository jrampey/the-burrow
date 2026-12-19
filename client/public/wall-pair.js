// Load candidates only when a portrait is on screen. Cache dimensions, not image data.
(function () {
  var orientations = Object.create(null);
  window.wallPortraitPartner = function (img, urls, found) {
    var stopped = false, next = 0, probe;
    function cancel() {
      stopped = true;
      if (probe) probe.onload = probe.onerror = null;
    }
    if (!img.naturalWidth || img.naturalWidth >= img.naturalHeight) return cancel;
    function search() {
      while (!stopped && next < urls.length) {
        var url = urls[next++];
        if (!url || url === img.getAttribute('src') || orientations[url] === false) continue;
        if (orientations[url]) { found(url); return; }
        probe = new Image();
        probe.onload = function () {
          if (stopped) return;
          orientations[url] = probe.naturalHeight > probe.naturalWidth;
          if (orientations[url]) found(url);
          else search();
        };
        probe.onerror = search;
        probe.src = url;
        return;
      }
    }
    search();
    return cancel;
  };
})();
