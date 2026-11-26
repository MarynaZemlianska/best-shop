(function () {
  var motion = window.BestShop.motion;

  function renderRating(products) {
    var stat = document.getElementById('aboutRatingStat');
    if (!stat || !products.length) return;
    var sum = products.reduce(function (total, p) { return total + (Number(p.rating) || 0); }, 0);
    var average = Math.round((sum / products.length) * 10) / 10;
    var value = stat.querySelector('[data-about-rating]');
    value.textContent = average.toFixed(1);
    value.setAttribute('data-count-to', String(average));
    value.setAttribute('data-count-decimals', '1');
    stat.hidden = false;
    if (!motion.prefersReducedMotion()) motion.observeCounters(stat);
  }

  document.addEventListener('DOMContentLoaded', function () {
    window.BestShop.products.loadProducts().then(renderRating).catch(function () {});

    if (motion.prefersReducedMotion()) return;
    motion.splitWords(document.querySelector('[data-split]'));
    motion.observeCounters();
    if (!motion.hasFinePointer()) return;
    motion.setupTilt('.about-member', 5);
    motion.setupMagnetic();
    motion.trackPointer('[data-glow]', '--glow-x', '--glow-y');
    motion.trackPointer('[data-spotlight]', '--spot-x', '--spot-y');
  });
})();
