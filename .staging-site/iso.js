/* Panel Locator page motion host. This file is loaded by panel-locator.html only.

   Nothing on this page plays on its own. The eight step figures (Silkframe
   line-iso SVGs, figure-versions/…/build.mjs) and the hero phone each carry a
   CSS story that is paused on a rest frame by default. This file decides when a
   story runs and brings it back to rest afterwards. It never animates anything
   itself: it sets a class (.is-playing, which the CSS turns into
   --illos-play / --ph-play: running) and, while settling, seeks the paused CSS
   animations.

   1. When a story plays
      - Pointer: while the mouse is over the step card (or over the hero phone).
      - Keyboard: while the figure has visible focus.
      - Touch screens (no hover): while the figure is in the middle of the
        view, one at a time. TOUCH below switches that to tap-to-play.
   2. When that ends, the story settles: it winds back to its rest frame, or
      runs on to the finished picture, whichever is nearer, in under a second.
      The keyframes and their easing stay in build.mjs and the page CSS; each
      story says where it rests with data-cycle / data-rest / data-hold. */
(function () {
  var doc = document, root = doc.documentElement;
  var TOUCH = 'view';            // on touch screens: 'view' (plays when centred) or 'tap'
  var BAND = '-35% 0px -35% 0px'; // 'view': the middle 30% of the screen
  var SETTLE_RATE = 2.5, SETTLE_MIN = 260, SETTLE_MAX = 900; // settle speed vs the story, and its bounds in ms
  root.classList.add('iso-js');
  if (!window.matchMedia || !Element.prototype.getAnimations) { root.classList.remove('iso-js'); return; }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // stills only
  var noHover = window.matchMedia('(hover: none)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  var players = [];
  function add(host, scope, hoverEl, focusEl) {
    if (!host || !scope) return;
    var cycle = parseFloat(scope.getAttribute('data-cycle')) * 1000;
    var rest = parseFloat(scope.getAttribute('data-rest')), hold = parseFloat(scope.getAttribute('data-hold'));
    if (!(cycle > 0) || isNaN(rest) || isNaN(hold)) return;
    players.push({
      host: host, scope: scope, hoverEl: hoverEl, focusEl: focusEl, cycle: cycle,
      // ms after the rest frame from which the picture is the rest picture again
      hold: ((hold - rest + 100) % 100) / 100 * cycle,
      visible: true, hover: false, focus: false, tap: false, view: false, on: false, raf: 0
    });
  }
  Array.prototype.forEach.call(doc.querySelectorAll('.iso-fig'), function (fig) {
    add(fig, fig.querySelector('svg'), fig.closest('.pl-step') || fig, fig);
  });
  var ph = doc.querySelector('.ph');
  if (ph) add(ph, ph, ph, ph.closest('.pl-hero'));
  if (!players.length) return;

  // the story's own CSS animations: not hover transitions, not scroll-driven drift
  function anims(p) {
    return p.scope.getAnimations({ subtree: true }).filter(function (a) {
      return a.animationName && a.timeline === doc.timeline;
    });
  }
  function seek(list, t) { list.forEach(function (a) { a.currentTime = t; }); }
  // The rest frame is currentTime 0 (the negative delay parks the story there).
  function settle(p) {
    var list = anims(p);
    if (!list.length) return;
    var from = Number(list[0].currentTime) % p.cycle;
    if (!(from >= 0)) from = 0;
    if (from >= p.hold) { seek(list, 0); return; } // already showing the rest picture
    var to = from <= p.hold - from ? 0 : p.hold;   // wind back, or run on to the finished picture
    var dur = Math.min(SETTLE_MAX, Math.max(SETTLE_MIN, Math.abs(to - from) / SETTLE_RATE)), t0 = 0;
    p.raf = raf(function step(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, (now - t0) / dur), e = 1 - (1 - k) * (1 - k); // decelerate into rest
      if (k < 1) { seek(list, from + (to - from) * e); p.raf = raf(step); }
      else { seek(list, 0); p.raf = 0; }
    });
  }
  function update(p) {
    var on = p.visible && (p.hover || p.focus || p.tap || p.view);
    if (on === p.on) return;
    p.on = on;
    if (p.raf) { window.cancelAnimationFrame(p.raf); p.raf = 0; }
    p.host.classList.toggle('is-playing', on);
    if (!on) settle(p);
  }

  players.forEach(function (p) {
    p.hoverEl.addEventListener('pointerenter', function (e) {
      if (e.pointerType === 'touch') return;
      p.hover = true; update(p);
    });
    p.hoverEl.addEventListener('pointerleave', function () { p.hover = false; update(p); });
    if (!noHover && p.hoverEl.matches(':hover')) p.hover = true;
    if (p.focusEl) {
      p.focusEl.addEventListener('focus', function () { p.focus = p.focusEl.matches(':focus-visible'); update(p); });
      p.focusEl.addEventListener('blur', function () { p.focus = false; update(p); });
    }
    // a finger on a hover-capable device (or TOUCH = 'tap'): tap to play, tap elsewhere to stop
    if (!noHover || TOUCH === 'tap') {
      p.host.addEventListener('pointerup', function (e) {
        if (e.pointerType === 'mouse') return;
        players.forEach(function (q) { if (q !== p && q.tap) { q.tap = false; q.host.classList.remove('is-active'); update(q); } });
        p.tap = !p.tap; p.host.classList.toggle('is-active', p.tap); update(p);
      });
    }
    update(p);
  });
  doc.addEventListener('pointerdown', function (e) {
    players.forEach(function (p) {
      if (p.tap && !(e.target.closest && p.host.contains(e.target))) { p.tap = false; p.host.classList.remove('is-active'); update(p); }
    });
  });

  if (!('IntersectionObserver' in window)) return;
  function find(el) { for (var i = 0; i < players.length; i++) if (players[i].host === el) return players[i]; }
  // never play off screen (keyboard focus and taps can outlive a scroll)
  var vis = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { var p = find(e.target); if (p) { p.visible = e.isIntersecting; update(p); } });
  }, { threshold: 0 });
  players.forEach(function (p) { vis.observe(p.host); });
  // touch screens: the figure nearest the middle of the screen plays, the rest sit still
  if (noHover && TOUCH === 'view') {
    var inBand = [];
    var band = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var p = find(e.target), i = inBand.indexOf(p);
        if (e.isIntersecting && i < 0) inBand.push(p);
        if (!e.isIntersecting && i >= 0) inBand.splice(i, 1);
      });
      var mid = window.innerHeight / 2, best = null, bd = Infinity;
      inBand.forEach(function (p) {
        var r = p.host.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d < bd) { bd = d; best = p; }
      });
      players.forEach(function (p) { p.view = p === best; update(p); });
    }, { rootMargin: BAND, threshold: 0 });
    players.forEach(function (p) { band.observe(p.host); });
  }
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
