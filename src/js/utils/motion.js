(function () {
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

  function prefersReducedMotion() {
    return reduceQuery.matches;
  }

  function hasFinePointer() {
    return pointerQuery.matches;
  }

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

  function relativePoint(event, rect) {
    return {
      x: (event.clientX - rect.left) / rect.width - 0.5,
      y: (event.clientY - rect.top) / rect.height - 0.5,
    };
  }

  function splitWords(root) {
    if (!root || root.classList.contains('is-split')) return;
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
          word.className = 'split-word';
          word.style.setProperty('--i', String(index));
          index += 1;
          word.textContent = part;
          fragment.appendChild(word);
        });
        node.replaceChild(fragment, child);
      });
    }

    splitNode(root);
    root.classList.add('is-split');
  }

  function setupTilt(selector, maxDeg) {
    var max = maxDeg || 6;
    document.querySelectorAll(selector).forEach(function (card) {
      onPointerFrame(card, function (event, rect) {
        var p = relativePoint(event, rect);
        card.style.setProperty('--tilt-x', (-p.y * max).toFixed(2) + 'deg');
        card.style.setProperty('--tilt-y', (p.x * max).toFixed(2) + 'deg');
        card.style.setProperty('--glare-x', ((p.x + 0.5) * 100).toFixed(1) + '%');
        card.style.setProperty('--glare-y', ((p.y + 0.5) * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', function () {
        card.style.removeProperty('--tilt-x');
        card.style.removeProperty('--tilt-y');
      });
    });
  }

  function setupMagnetic(root) {
    var STRENGTH_PX = 10;
    (root || document).querySelectorAll('[data-magnetic]').forEach(function (el) {
      onPointerFrame(el, function (event, rect) {
        var p = relativePoint(event, rect);
        el.style.translate = (p.x * STRENGTH_PX * 2).toFixed(1) + 'px ' + (p.y * STRENGTH_PX * 2).toFixed(1) + 'px';
      });
      el.addEventListener('pointerleave', function () {
        el.style.translate = '';
      });
    });
  }

  function trackPointer(selector, xVar, yVar) {
    document.querySelectorAll(selector).forEach(function (el) {
      onPointerFrame(el, function (event, rect) {
        el.style.setProperty(xVar, (event.clientX - rect.left).toFixed(0) + 'px');
        el.style.setProperty(yVar, (event.clientY - rect.top).toFixed(0) + 'px');
      });
    });
  }

  var countObserver = null;

  function animateCount(el) {
    var DURATION_MS = 1400;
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

  function observeCounters(root) {
    if (!('IntersectionObserver' in window)) return;
    if (!countObserver) {
      countObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          countObserver.unobserve(entry.target);
          animateCount(entry.target);
        });
      }, { threshold: 0.6 });
    }
    (root || document).querySelectorAll('[data-count-to]:not([data-count-bound])').forEach(function (el) {
      el.setAttribute('data-count-bound', '');
      countObserver.observe(el);
    });
  }

  window.BestShop = window.BestShop || {};
  window.BestShop.motion = {
    prefersReducedMotion: prefersReducedMotion,
    hasFinePointer: hasFinePointer,
    onPointerFrame: onPointerFrame,
    relativePoint: relativePoint,
    splitWords: splitWords,
    setupTilt: setupTilt,
    setupMagnetic: setupMagnetic,
    trackPointer: trackPointer,
    observeCounters: observeCounters,
  };
})();
