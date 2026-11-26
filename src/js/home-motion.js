/**
 * Home page motion: hero word reveal, pointer parallax, 3D tilt on category
 * cards, magnetic buttons, cursor-tracked light (spotlight / glowing borders),
 * count-up numbers and the back-to-top button with a scroll-progress ring.
 * Generic helpers come from utils/motion.js; visuals live in the stylesheets.
 */
(function () {
  var motion = window.BestShop.motion;

  function setupHeroParallax() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    motion.onPointerFrame(hero, function (event, rect) {
      var p = motion.relativePoint(event, rect);
      hero.style.setProperty('--px', p.x.toFixed(3));
      hero.style.setProperty('--py', p.y.toFixed(3));
    });
    hero.addEventListener('pointerleave', function () {
      hero.style.setProperty('--px', '0');
      hero.style.setProperty('--py', '0');
    });
  }

  // Functional (not decorative), so it also runs with reduced motion.
  function setupBackToTop() {
    var button = document.getElementById('backToTop');
    if (!button) return;
    var ring = button.querySelector('.back-to-top__ring');
    var SHOW_AFTER_PX = 600;
    var frame = 0;

    function update() {
      frame = 0;
      var scrollable = document.documentElement.scrollHeight - window.innerHeight;
      var progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;
      if (ring) ring.style.strokeDashoffset = String(100 - progress * 100);
      button.classList.toggle('is-visible', window.scrollY > SHOW_AFTER_PX);
    }

    window.addEventListener('scroll', function () {
      if (!frame) frame = window.requestAnimationFrame(update);
    }, { passive: true });

    button.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: motion.prefersReducedMotion() ? 'auto' : 'smooth' });
      var skipTarget = document.querySelector('.logo-link');
      if (skipTarget) skipTarget.focus({ preventScroll: true });
    });

    update();
  }

  document.addEventListener('DOMContentLoaded', function () {
    setupBackToTop();
    if (motion.prefersReducedMotion()) return;
    motion.splitWords(document.getElementById('heroTitle'));
    motion.observeCounters();
    document.addEventListener('bestshop:counters-ready', function () { motion.observeCounters(); });
    if (!motion.hasFinePointer()) return;
    setupHeroParallax();
    motion.setupTilt('.category-card');
    motion.setupMagnetic();
    motion.trackPointer('[data-spotlight]', '--spot-x', '--spot-y');
    motion.trackPointer('[data-glow]', '--glow-x', '--glow-y');
  });
})();
