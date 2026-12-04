/* Pause the step figures while off screen: an IntersectionObserver sets
   --illos-play (running | paused) on each .iso-fig; the inline SVGs read it via
   animation-play-state: var(--illos-play,running). No animation loop runs in JS. */
(function () {
  var figs = document.querySelectorAll('.iso-fig');
  if (!figs.length) return;
  if (!('IntersectionObserver' in window)) return; // leave animations running
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      e.target.style.setProperty('--illos-play', e.isIntersecting ? 'running' : 'paused');
    });
  }, { threshold: 0.15 });
  figs.forEach(function (el) {
    el.style.setProperty('--illos-play', 'paused');
    io.observe(el);
  });
})();
