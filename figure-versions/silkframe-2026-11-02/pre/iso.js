/* Pause the isometric figures while off screen: an IntersectionObserver sets
   --play (running | paused) on each .iso-fig; the inline SVGs read it via
   animation-play-state: var(--play). No animation loop runs in JS. */
(function () {
  var figs = document.querySelectorAll('.iso-fig');
  if (!figs.length) return;
  if (!('IntersectionObserver' in window)) return; // leave animations running
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.style.setProperty('--play', e.isIntersecting ? 'running' : 'paused');
    });
  }, { threshold: 0.15 });
  figs.forEach(function (el) {
    el.style.setProperty('--play', 'paused');
    io.observe(el);
  });
})();
