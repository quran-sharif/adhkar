/* Honest audio state for the web build.
   On Android the recitations ship inside the app. On the web each file is
   fetched the first time it is played and then kept on the device. This says
   which of the two is happening, in one small chip, and never promises
   offline playback for a file that is not actually stored yet. */
(function () {
  var chip = null, timer = null;

  function make() {
    if (chip) return chip;
    chip = document.createElement('div');
    chip.id = 'netchip';
    chip.setAttribute('role', 'status');
    chip.setAttribute('aria-live', 'polite');
    chip.style.cssText = [
      'position:fixed', 'left:50%', 'transform:translateX(-50%)',
      'bottom:calc(14px + env(safe-area-inset-bottom))', 'z-index:9999',
      'max-width:86vw', 'padding:8px 14px', 'border-radius:999px',
      'font:600 12px/1.5 system-ui,-apple-system,"Noto Sans Arabic",sans-serif',
      'text-align:center', 'box-shadow:0 6px 18px rgba(70,101,151,.18)',
      'pointer-events:none', 'transition:opacity .25s', 'opacity:0'
    ].join(';');
    document.body.appendChild(chip);
    return chip;
  }

  function say(text, tone, ms) {
    var c = make();
    c.textContent = text;
    if (tone === 'ok') { c.style.background = '#E8F7EC'; c.style.color = '#1B6B3A'; c.style.border = '1px solid #BFE7CB'; }
    else if (tone === 'warn') { c.style.background = '#FFF1D9'; c.style.color = '#8A4B00'; c.style.border = '1px solid #FFD9A0'; }
    else { c.style.background = '#FFFFFF'; c.style.color = '#2B2118'; c.style.border = '1px solid #FFE3BC'; }
    c.style.opacity = '1';
    clearTimeout(timer);
    timer = setTimeout(function () { c.style.opacity = '0'; }, ms || 2600);
  }

  function store() {
    return ('caches' in window) ? caches.open('adhkar-audio-v1') : Promise.reject();
  }

  function isCached(url) {
    if (!('caches' in window)) return Promise.resolve(false);
    return caches.match(url, { ignoreSearch: true })
      .then(function (r) { return !!r; })
      .catch(function () { return false; });
  }

  /* Keep the file when it was played before the worker took control of the
     page (the very first visit). One extra fetch, only in that case. */
  function keep(url) {
    store().then(function (c) {
      return c.match(url).then(function (hit) {
        if (hit) return;
        return fetch(url).then(function (res) { if (res.ok) return c.put(url, res); });
      });
    }).catch(function () {});
  }

  document.addEventListener('play', function (ev) {
    var el = ev.target;
    if (!el || el.tagName !== 'AUDIO') return;
    var src = el.currentSrc || el.src || '';
    if (src.indexOf('/audio/') < 0) return;

    isCached(src).then(function (hit) {
      if (hit) { say('الصوت ده محفوظ على الجهاز — يشتغل بدون إنترنت', 'ok'); return; }

      if (navigator.onLine === false) {
        try { el.pause(); } catch (e) {}
        say('الصوت ده محتاج إنترنت أول مرة، وبعدها يشتغل بدون نت', 'warn', 4200);
        return;
      }

      say('بيتحمّل لأول مرة — بعد كده يشتغل بدون إنترنت', 'info', 4000);
      var controlled = navigator.serviceWorker && navigator.serviceWorker.controller;
      if (!controlled) keep(src);

      var tries = 0;
      var poll = setInterval(function () {
        tries++;
        isCached(src).then(function (ok) {
          if (ok) { clearInterval(poll); say('اتحفظ على الجهاز — يشتغل بدون إنترنت', 'ok', 3000); }
          else if (tries >= 12) { clearInterval(poll); }
        });
      }, 1000);
    });
  }, true);

  window.addEventListener('offline', function () {
    say('مفيش إنترنت — الأذكار بتشتغل، والأصوات اللي اتحفظت بس', 'warn', 3600);
  });
})();
