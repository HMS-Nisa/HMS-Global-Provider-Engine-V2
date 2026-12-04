/* Panel Locator page motion host. This file is loaded by panel-locator.html only.
   No animation loop runs in JS: it only sets CSS custom properties and classes,
   and lines the figures' CSS clocks up when they come on screen.

   1. Step figures (Silkframe line-iso SVGs, figure-versions/…/build.mjs)
      - Pause while off screen: an IntersectionObserver sets --illos-play
        (running | paused) on each .iso-fig; the inline SVGs read it.
      - One clock: every figure runs the same 6s cycle. When a figure comes on
        screen its animations are set to the page clock, each figure half a
        second behind the one above it, so figures on screen together move as
        one wave instead of bobbing out of phase.
      - On touch, a tap toggles .is-active (the hover state); tapping elsewhere clears it. */
(function () {
  var figs = Array.prototype.slice.call(document.querySelectorAll('.iso-fig'));
  if (!figs.length) return;
  var CYCLE = 6000, STAGGER = 500, T0 = performance.now();
  function clear(except) {
    figs.forEach(function (f) { if (f !== except) f.classList.remove('is-active'); });
  }
  function sync(el, i) {
    var svg = el.querySelector('svg');
    if (!svg || !svg.getAnimations) return;
    var t = (performance.now() - T0 - i * STAGGER) % CYCLE;
    if (t < 0) t += CYCLE;
    svg.getAnimations({ subtree: true }).forEach(function (a) {
      if (a.animationName) a.currentTime = t; // CSS animations only, not hover transitions
    });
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
      if (e.isIntersecting) sync(e.target, figs.indexOf(e.target));
      else e.target.classList.remove('is-active');
    });
  }, { threshold: 0.15 });
  figs.forEach(function (el) {
    el.style.setProperty('--illos-play', 'paused');
    io.observe(el);
  });
})();

/* 2. Hero phone. Its 12s story (pins drop, tap, route, clinic) is CSS; --ph-play
      gates all of it. Hold it until half the map is on screen (on narrow screens
      the phone starts below the fold), then pause it whenever the phone is off
      screen. Without JS or IntersectionObserver the CSS default runs everything. */
(function () {
  var ph = document.querySelector('.ph');
  if (!ph || !('IntersectionObserver' in window)) return;
  var map = ph.querySelector('.scr-map') || ph, started = false, visible = false;
  function apply() { ph.style.setProperty('--ph-play', started && visible ? 'running' : 'paused'); }
  apply();
  new IntersectionObserver(function (entries) {
    visible = entries[entries.length - 1].isIntersecting;
    apply();
  }, { threshold: 0 }).observe(ph);
  var mio = new IntersectionObserver(function (entries) {
    if (entries[entries.length - 1].intersectionRatio < 0.5) return;
    started = true;
    mio.disconnect();
    apply();
  }, { threshold: 0.5 });
  mio.observe(map);
})();

/* 3. Scroll reveal for this page's own cards (.pl-step, .pl-know .k). The shared
      motion.js does not know them. Cards are tagged .plrv only here, where the
      observer that untags them exists, so nothing can stay hidden without JS. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var cards = document.querySelectorAll('.pl-step, .pl-know .k');
  if (!cards.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { threshold: 0.12 });
  Array.prototype.forEach.call(cards, function (el) {
    el.classList.add('plrv');
    if (el.matches('.pl-know .k')) {
      var i = Array.prototype.indexOf.call(el.parentElement.children, el);
      el.style.setProperty('--rvd', Math.min(i * 80, 400) + 'ms');
    }
    io.observe(el);
  });
})();
