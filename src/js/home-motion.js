/**
 * Home page motion: hero word reveal, pointer parallax, 3D tilt on category
 * cards, magnetic buttons, cursor-tracked light (spotlight / glowing borders),
 * count-up numbers and the back-to-top button with a scroll-progress ring.
 *
 * Decorative effects are skipped when the user prefers reduced motion, and
 * pointer effects only run on devices with a precise hover pointer. Effects
 * write CSS custom properties; the visuals live in _home.scss.
 */
(function () {
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  // Coalesces pointermove bursts into one style write per frame.
  function onPointerFrame(el, handler) {
    var frame = 0;
    var lastEvent = null;
    el.addEventListener('pointermove', function (event) {
      lastEvent = event;
      if (frame) return;
      frame = window.requestAnimationFrame(function () {
        frame = 0;
        handler(lastEvent, el.getBoundingClientRect());
      });
    });
  }

  // Pointer position inside the rect, normalised to -0.5…0.5.
  function relativePoint(event, rect) {
    return {
      x: (event.clientX - rect.left) / rect.width - 0.5,
      y: (event.clientY - rect.top) / rect.height - 0.5,
    };
  }

  // Wraps every word of the hero heading in a span so CSS can stagger them.
  // Spaces stay as real text nodes, so the heading reads normally to AT.
  function splitHeroHeading() {
    var heading = document.getElementById('heroTitle');
    if (!heading) return;
    var index = 0;

    function splitNode(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 1) {
          splitNode(child);
          return;
        }
        if (child.nodeType !== 3 || !child.textContent.trim()) return;
        var fragment = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            fragment.appendChild(document.createTextNode(part));
            return;
          }
          var word = document.createElement('span');
          word.className = 'hero-word';
          word.style.setProperty('--i', String(index));
          index += 1;
          word.textContent = part;
          fragment.appendChild(word);
        });
        node.replaceChild(fragment, child);
      });
    }

    splitNode(heading);
    heading.classList.add('is-split');
  }

  function setupHeroParallax() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    onPointerFrame(hero, function (event, rect) {
      var p = relativePoint(event, rect);
      hero.style.setProperty('--px', p.x.toFixed(3));
      hero.style.setProperty('--py', p.y.toFixed(3));
    });
    hero.addEventListener('pointerleave', function () {
      hero.style.setProperty('--px', '0');
      hero.style.setProperty('--py', '0');
    });
  }

  function setupCardTilt() {
    var MAX_TILT_DEG = 6;
    document.querySelectorAll('.category-card').forEach(function (card) {
      onPointerFrame(card, function (event, rect) {
        var p = relativePoint(event, rect);
        card.style.setProperty('--tilt-x', (-p.y * MAX_TILT_DEG).toFixed(2) + 'deg');
        card.style.setProperty('--tilt-y', (p.x * MAX_TILT_DEG).toFixed(2) + 'deg');
        card.style.setProperty('--glare-x', ((p.x + 0.5) * 100).toFixed(1) + '%');
        card.style.setProperty('--glare-y', ((p.y + 0.5) * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', function () {
        card.style.removeProperty('--tilt-x');
        card.style.removeProperty('--tilt-y');
      });
    });
  }

  // Buttons lean towards the cursor while it is over them.
  function setupMagnetic() {
    var STRENGTH_PX = 10;
    document.querySelectorAll('[data-magnetic]').forEach(function (el) {
      onPointerFrame(el, function (event, rect) {
        var p = relativePoint(event, rect);
        el.style.translate = (p.x * STRENGTH_PX * 2).toFixed(1) + 'px ' + (p.y * STRENGTH_PX * 2).toFixed(1) + 'px';
      });
      el.addEventListener('pointerleave', function () {
        el.style.translate = '';
      });
    });
  }

  // Feeds the cursor position (px inside the element) to CSS light effects.
  function trackPointer(selector, xVar, yVar) {
    document.querySelectorAll(selector).forEach(function (el) {
      onPointerFrame(el, function (event, rect) {
        el.style.setProperty(xVar, (event.clientX - rect.left).toFixed(0) + 'px');
        el.style.setProperty(yVar, (event.clientY - rect.top).toFixed(0) + 'px');
      });
    });
  }

  // The final number is already in the markup (no-JS / reduced-motion state);
  // it animates up from 0 once the element scrolls into view.
  function setupCountUp() {
    var DURATION_MS = 1400;
    if (!('IntersectionObserver' in window)) return;

    function run(el) {
      var target = parseFloat(el.getAttribute('data-count-to'));
      var decimals = parseInt(el.getAttribute('data-count-decimals'), 10) || 0;
      if (!target) return;
      var start = null;
      function step(time) {
        if (start === null) start = time;
        var progress = Math.min((time - start) / DURATION_MS, 1);
        var eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = (target * eased).toFixed(decimals);
        if (progress < 1) window.requestAnimationFrame(step);
      }
      el.textContent = (0).toFixed(decimals);
      window.requestAnimationFrame(step);
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        run(entry.target);
      });
    }, { threshold: 0.6 });

    function observeNew() {
      document.querySelectorAll('[data-count-to]:not([data-count-bound])').forEach(function (el) {
        el.setAttribute('data-count-bound', '');
        observer.observe(el);
      });
    }

    observeNew();
    // Stats are filled asynchronously from data.json by home.js.
    document.addEventListener('bestshop:counters-ready', observeNew);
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
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      var skipTarget = document.querySelector('.logo-link');
      if (skipTarget) skipTarget.focus({ preventScroll: true });
    });

    update();
  }

  document.addEventListener('DOMContentLoaded', function () {
    setupBackToTop();
    if (reduceMotion.matches) return;
    splitHeroHeading();
    setupCountUp();
    if (!finePointer.matches) return;
    setupHeroParallax();
    setupCardTilt();
    setupMagnetic();
    trackPointer('[data-spotlight]', '--spot-x', '--spot-y');
    trackPointer('[data-glow]', '--glow-x', '--glow-y');
  });
})();
