/* Pause the step figures while off screen: an IntersectionObserver sets
   --illos-play (running | paused) on each .iso-fig; the inline SVGs read it via
   animation-play-state: var(--illos-play,running). No animation loop runs in JS.
   On touch, a tap toggles .is-active (the hover state); tapping elsewhere clears it. */
(function () {
  var figs = document.querySelectorAll('.iso-fig');
  if (!figs.length) return;
  function clear(except) {
    figs.forEach(function (f) { if (f !== except) f.classList.remove('is-active'); });
  }
  figs.forEach(function (el) {
    el.addEventListener('pointerup', function (e) {
      if (e.pointerType === 'mouse') return;
      clear(el);
      el.classList.toggle('is-active');
    });
  });
  document.addEventListener('pointerdown', function (e) {
    if (!e.target.closest || !e.target.closest('.iso-fig')) clear(null);
  });
  if (!('IntersectionObserver' in window)) return; // leave animations running
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.style.setProperty('--illos-play', e.isIntersecting ? 'running' : 'paused');
      if (!e.isIntersecting) e.target.classList.remove('is-active');
    });
  }, { threshold: 0.15 });
  figs.forEach(function (el) {
    el.style.setProperty('--illos-play', 'paused');
    io.observe(el);
  });
})();

/* Hero phone: hold the pin drop until half the map is on screen (on narrow
   screens it starts below the fold), and pause the Find panel tap loop while
   the phone is off screen. The CSS reads --pin-play and --ph-play. */
(function () {
  var ph = document.querySelector('.ph');
  if (!ph || !('IntersectionObserver' in window)) return; // CSS defaults run everything
  new IntersectionObserver(function (entries) {
    var e = entries[entries.length - 1];
    ph.style.setProperty('--ph-play', e.isIntersecting ? 'running' : 'paused');
  }, { threshold: 0 }).observe(ph);
  var map = ph.querySelector('.scr-map');
  if (!map) return;
  ph.style.setProperty('--pin-play', 'paused');
  var mio = new IntersectionObserver(function (entries) {
    if (entries[entries.length - 1].intersectionRatio < 0.5) return;
    ph.style.setProperty('--pin-play', 'running');
    mio.disconnect();
  }, { threshold: 0.5 });
  mio.observe(map);
})();
