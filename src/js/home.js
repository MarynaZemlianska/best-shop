/**
 * Home page: "Popular now" (top products by the `popularity` field),
 * "New arrivals" (products flagged with the "New Products Arrival" block)
 * live product counts on the category cards, the trip size finder and the
 * catalog stats above the testimonials — all from data.json.
 */
(function () {
  var POPULAR_COUNT = 8;
  var CATEGORY_BY_SLUG = {
    'carry-ons': 'carry-ons',
    'suitcases': 'suitcases',
    'luggage-sets': 'luggage sets',
    'kids-luggage': "kids' luggage",
  };

  var renderApi = window.BestShop.renderCard;

  function showSkeletons(gridEl, count) {
    if (!gridEl) return;
    gridEl.innerHTML = '';
    for (var i = 0; i < count; i += 1) gridEl.appendChild(renderApi.createSkeletonCard());
  }

  function renderGrid(gridEl, statusEl, products, emptyMessage) {
    if (!gridEl) return;
    gridEl.innerHTML = '';
    if (!products.length) {
      if (statusEl) statusEl.textContent = emptyMessage;
      return;
    }
    if (statusEl) statusEl.textContent = '';
    products.forEach(function (product) {
      gridEl.appendChild(renderApi.createProductCard(product));
    });
  }

  function popularProducts(products) {
    return products.slice().sort(function (a, b) {
      return (b.popularity - a.popularity) || (b.rating - a.rating);
    }).slice(0, POPULAR_COUNT);
  }

  function renderCategoryCounts(products) {
    document.querySelectorAll('[data-category-count]').forEach(function (el) {
      var category = CATEGORY_BY_SLUG[el.getAttribute('data-category-count')];
      var count = products.filter(function (p) { return p.category === category; }).length;
      el.textContent = count + (count === 1 ? ' product' : ' products');
    });
  }

  function renderStats(products) {
    var stats = document.getElementById('homeStats');
    if (!stats || !products.length) return;

    var categories = {};
    var ratingSum = 0;
    var onSale = 0;
    products.forEach(function (p) {
      categories[p.category] = true;
      ratingSum += Number(p.rating) || 0;
      if (p.salesStatus) onSale += 1;
    });

    var values = {
      models: { value: products.length, decimals: 0 },
      categories: { value: Object.keys(categories).length, decimals: 0 },
      rating: { value: Math.round((ratingSum / products.length) * 10) / 10, decimals: 1 },
      sale: { value: onSale, decimals: 0 },
    };

    Object.keys(values).forEach(function (key) {
      var el = stats.querySelector('[data-stat="' + key + '"]');
      if (!el) return;
      var stat = values[key];
      el.textContent = stat.value.toFixed(stat.decimals);
      el.setAttribute('data-count-to', String(stat.value));
      el.setAttribute('data-count-decimals', String(stat.decimals));
    });

    stats.hidden = false;
    // home-motion.js animates the freshly filled numbers.
    document.dispatchEvent(new CustomEvent('bestshop:counters-ready'));
  }

  // ARIA tabs (roving tabindex, arrow keys) driving one shared panel.
  function setupSizeFinder() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.size-finder__tab'));
    var panel = document.getElementById('sizeFinderPanel');
    var stage = document.querySelector('.size-finder__stage');
    if (!tabs.length || !panel) return { setProducts: function () {} };

    var products = null;
    var activeTab = tabs[0];

    function countFor(size) {
      if (!products) return '';
      var n = products.filter(function (p) {
        return window.BestShop.products.matchesSize(p, size);
      }).length;
      return n + (n === 1 ? ' model' : ' models') + ' available in size ' + size;
    }

    function select(tab, moveFocus) {
      var size = tab.getAttribute('data-size');
      activeTab = tab;
      tabs.forEach(function (t) {
        var isActive = t === tab;
        t.setAttribute('aria-selected', String(isActive));
        t.tabIndex = isActive ? 0 : -1;
      });
      if (moveFocus) tab.focus();

      panel.setAttribute('aria-labelledby', tab.id);
      panel.querySelectorAll('[data-size-label]').forEach(function (el) { el.textContent = size; });
      panel.querySelector('[data-size-hint]').textContent = tab.getAttribute('data-hint');
      panel.querySelector('[data-size-count]').textContent = countFor(size);
      panel.querySelector('[data-size-link]').href = 'src/html/catalog.html?size=' + encodeURIComponent(size);

      if (stage) stage.setAttribute('data-active-size', size);
      document.querySelectorAll('[data-ruler]').forEach(function (li) {
        li.classList.toggle('is-active', li.getAttribute('data-ruler') === size);
      });
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = tabs[(index + 1) % tabs.length];
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = tabs[(index - 1 + tabs.length) % tabs.length];
        else if (event.key === 'Home') next = tabs[0];
        else if (event.key === 'End') next = tabs[tabs.length - 1];
        if (!next) return;
        event.preventDefault();
        select(next, true);
      });
    });

    return {
      setProducts: function (list) {
        products = list;
        select(activeTab, false);
      },
    };
  }

  document.addEventListener('DOMContentLoaded', function () {
    var popularGrid = document.getElementById('popularProductsGrid');
    var popularStatus = document.getElementById('popularProductsStatus');
    var arrivalsGrid = document.getElementById('newArrivalsGrid');
    var arrivalsStatus = document.getElementById('newArrivalsStatus');

    var sizeFinder = setupSizeFinder();

    showSkeletons(popularGrid, 4);
    showSkeletons(arrivalsGrid, 3);

    window.BestShop.products.loadProducts()
      .then(function (products) {
        renderCategoryCounts(products);
        renderStats(products);
        sizeFinder.setProducts(products);
        renderGrid(popularGrid, popularStatus, popularProducts(products), 'No products yet.');
        renderGrid(
          arrivalsGrid,
          arrivalsStatus,
          products.filter(function (p) { return (p.blocks || []).indexOf('New Products Arrival') > -1; }),
          'No new arrivals yet.'
        );
      })
      .catch(function () {
        [popularGrid, arrivalsGrid].forEach(function (grid) { if (grid) grid.innerHTML = ''; });
        if (popularStatus) popularStatus.textContent = 'Could not load products. Please try again later.';
        if (arrivalsStatus) arrivalsStatus.textContent = 'Could not load products. Please try again later.';
      });
  });
})();
