/**
 * Cart page: renders items through the shared cart module (storage.js),
 * recalculates totals/discount live and handles the clear-cart confirmation.
 * Checkout is a separate page (checkout.html). Prices, names and images
 * always come from the current catalog (data.json), never from localStorage.
 *
 * UI extras: progress towards the 10% discount threshold, animated removal
 * and quantity changes, a sticky mobile checkout bar and recommendations.
 */
(function () {
  var cartApi = window.BestShop.cart;
  var modalApi = window.BestShop.modal;
  var pathsApi = window.BestShop.paths;
  var productsApi = window.BestShop.products;
  var renderApi = window.BestShop.renderCard;
  var motion = window.BestShop.motion;

  var DISCOUNT_THRESHOLD = cartApi.DISCOUNT_THRESHOLD;
  var REMOVE_ANIMATION_MS = 320;
  var RECS_COUNT = 4;
  var SWATCHES = {
    blue: '#3b6fb6',
    grey: '#9a9a9a',
    green: '#4f8a5b',
    black: '#24211f',
    red: '#c0362c',
    yellow: '#e2b93b',
    pink: '#e59bb5',
  };

  var catalog = null;
  var hasRenderedItems = false;
  var lastChangedKey = null;
  var shownTotals = { subtotal: 0, total: 0 };

  var itemsContainer = document.getElementById('cartItemsContainer');
  var statusEl = document.getElementById('cartStatus');
  var emptyState = document.getElementById('cartEmpty');
  var summary = document.getElementById('cartBottom');
  var actions = document.getElementById('cartActions');
  var subtotalEl = document.getElementById('cartSubtotal');
  var totalEl = document.getElementById('cartTotal');
  var discountRow = document.getElementById('cartDiscountRow');
  var discountEl = document.getElementById('cartDiscount');
  var clearCartBtn = document.getElementById('clearCartBtn');
  var headCount = document.getElementById('cartHeadCount');
  var sticky = document.getElementById('cartSticky');
  var stickyTotal = document.getElementById('cartStickyTotal');

  function formatMoney(amount) {
    return '$' + amount.toFixed(2).replace(/\.00$/, '');
  }

  function lineKey(item) {
    return [item.id, item.color, item.size].join('|');
  }

  function animationsOn() {
    return !motion.prefersReducedMotion();
  }

  var activeTweens = new WeakMap();

  function tweenMoney(el, from, to) {
    var previous = activeTweens.get(el);
    if (previous) {
      window.cancelAnimationFrame(previous.frame);
      window.clearTimeout(previous.timer);
      activeTweens.delete(el);
    }
    if (!animationsOn() || from === to) {
      el.textContent = formatMoney(to);
      return;
    }
    var DURATION_MS = 450;
    var start = null;
    var tween = {};
    function finish() {
      window.cancelAnimationFrame(tween.frame);
      window.clearTimeout(tween.timer);
      activeTweens.delete(el);
      el.textContent = formatMoney(to);
    }
    function step(time) {
      if (start === null) start = time;
      var progress = Math.min((time - start) / DURATION_MS, 1);
      if (progress >= 1) {
        finish();
        return;
      }
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = formatMoney(Math.round(from + (to - from) * eased));
      tween.frame = window.requestAnimationFrame(step);
    }
    tween.frame = window.requestAnimationFrame(step);
    tween.timer = window.setTimeout(finish, DURATION_MS + 100);
    activeTweens.set(el, tween);
  }

  function showStatus(message) {
    itemsContainer.innerHTML = '';
    statusEl.textContent = message;
    statusEl.hidden = false;
    [emptyState, summary, actions, sticky, document.getElementById('cartPerk')].forEach(function (el) { el.hidden = true; });
  }

  function iconButton(className, label, svgPath) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    button.innerHTML = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + svgPath + '</svg>';
    return button;
  }

  function removeWithAnimation(row, apply) {
    if (!animationsOn()) {
      apply();
      return;
    }
    row.style.height = row.offsetHeight + 'px';
    row.classList.add('is-removing');
    window.setTimeout(apply, REMOVE_ANIMATION_MS);
  }

  function buildRow(item) {
    var key = lineKey(item);
    var productUrl = pathsApi.assetUrl('src/html/product-card.html?id=' + encodeURIComponent(item.id));

    var row = document.createElement('li');
    row.className = 'cart-item';

    var media = document.createElement('a');
    media.className = 'cart-item__media';
    media.href = productUrl;
    media.tabIndex = -1;
    media.setAttribute('aria-hidden', 'true');
    var img = document.createElement('img');
    img.className = 'cart-img';
    img.src = pathsApi.assetUrl(item.imageUrl);
    img.alt = '';
    img.width = 120;
    img.height = 120;
    img.addEventListener('error', function onError() {
      img.removeEventListener('error', onError);
      img.src = pathsApi.assetUrl('src/assets/images/placeholder.svg');
    });
    media.appendChild(img);

    var info = document.createElement('div');
    info.className = 'cart-item__info';
    var title = document.createElement('h3');
    var titleLink = document.createElement('a');
    titleLink.href = productUrl;
    titleLink.textContent = item.name;
    title.appendChild(titleLink);
    info.appendChild(title);

    var variant = document.createElement('p');
    variant.className = 'cart-item__variant';
    if (item.color) {
      var color = document.createElement('span');
      color.className = 'cart-item__color';
      var swatch = document.createElement('span');
      swatch.className = 'cart-item__swatch';
      swatch.setAttribute('aria-hidden', 'true');
      swatch.style.backgroundColor = SWATCHES[item.color] || item.color;
      color.append(swatch, document.createTextNode(item.color));
      variant.appendChild(color);
    }
    if (item.size) {
      var size = document.createElement('span');
      size.className = 'cart-item__size';
      size.textContent = 'Size ' + item.size;
      variant.appendChild(size);
    }
    var unit = document.createElement('span');
    unit.className = 'cart-item__unit';
    unit.textContent = formatMoney(item.price) + ' each';
    variant.appendChild(unit);
    info.appendChild(variant);

    var quantity = document.createElement('div');
    quantity.className = 'quantity';
    quantity.setAttribute('role', 'group');
    quantity.setAttribute('aria-label', 'Quantity of ' + item.name);
    var minus = iconButton('minus', 'Decrease quantity of ' + item.name, '<path d="M5 12h14"/>');
    minus.disabled = item.quantity <= 1;
    var qtyValue = document.createElement('span');
    qtyValue.className = 'quantity__value';
    qtyValue.textContent = item.quantity;
    var plus = iconButton('plus', 'Increase quantity of ' + item.name, '<path d="M12 5v14M5 12h14"/>');
    plus.disabled = item.quantity >= cartApi.MAX_QUANTITY;
    quantity.append(minus, qtyValue, plus);

    var total = document.createElement('p');
    total.className = 'cart-item__total';
    total.textContent = formatMoney(item.price * item.quantity);

    var deleteBtn = iconButton('delete-btn', 'Remove ' + item.name + ' from cart',
      '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/>');

    if (key === lastChangedKey) {
      qtyValue.classList.add('is-bumped');
      total.classList.add('is-bumped');
    }

    minus.addEventListener('click', function () {
      lastChangedKey = key;
      cartApi.updateQuantity(item.id, item.color, item.size, item.quantity - 1);
      renderCart(lineKey(item), 'minus');
    });
    plus.addEventListener('click', function () {
      lastChangedKey = key;
      cartApi.updateQuantity(item.id, item.color, item.size, item.quantity + 1);
      renderCart(lineKey(item), 'plus');
    });
    deleteBtn.addEventListener('click', function () {
      deleteBtn.disabled = true;
      removeWithAnimation(row, function () {
        cartApi.removeFromCart(item.id, item.color, item.size);
        lastChangedKey = null;
        renderCart();
        window.BestShop.toast.show({ title: 'Removed from cart', message: item.name });
      });
    });

    row.setAttribute('data-key', key);
    row.append(media, info, quantity, total, deleteBtn);
    return row;
  }

  function renderPerk(subtotal) {
    var perk = document.getElementById('cartPerk');
    var message = document.getElementById('cartPerkMessage');
    var bar = document.getElementById('cartPerkBar');
    var percent = Math.min(100, Math.round((subtotal / DISCOUNT_THRESHOLD) * 100));
    var unlocked = subtotal > DISCOUNT_THRESHOLD;

    perk.hidden = false;
    perk.classList.toggle('is-unlocked', unlocked);
    var needed = DISCOUNT_THRESHOLD - subtotal;
    if (unlocked) message.textContent = 'You unlocked 10% off your order!';
    else if (needed > 0) message.textContent = 'Add ' + formatMoney(needed) + ' more to unlock 10% off orders over ' + formatMoney(DISCOUNT_THRESHOLD) + '.';
    else message.textContent = 'Add one more item to unlock 10% off orders over ' + formatMoney(DISCOUNT_THRESHOLD) + '.';
    bar.setAttribute('aria-valuenow', String(percent));
    bar.style.setProperty('--progress', percent + '%');
  }

  function renderRecommendations(cart) {
    var section = document.getElementById('cartRecs');
    var grid = document.getElementById('cartRecsGrid');
    if (!section || !grid || !renderApi) return;
    var inCart = {};
    cart.forEach(function (item) { inCart[item.id] = true; });
    var picks = catalog
      .filter(function (p) { return !inCart[p.id]; })
      .sort(function (a, b) { return (b.popularity - a.popularity) || (b.rating - a.rating); })
      .slice(0, RECS_COUNT);

    section.hidden = !picks.length;
    grid.innerHTML = '';
    picks.forEach(function (product) {
      grid.appendChild(renderApi.createProductCard(product, {
        onAdd: function () {
          lastChangedKey = null;
          renderCart();
        },
      }));
    });
  }

  function renderCart(focusKey, focusControl) {
    if (!catalog) return;
    var cart = cartApi.getCartLines(catalog);
    var count = cartApi.getCartCount();
    statusEl.hidden = true;
    itemsContainer.innerHTML = '';
    headCount.textContent = count ? '· ' + count + (count === 1 ? ' item' : ' items') : '';

    renderRecommendations(cart);

    if (!cart.length) {
      emptyState.hidden = false;
      [summary, actions, sticky, document.getElementById('cartPerk')].forEach(function (el) { el.hidden = true; });
      shownTotals = { subtotal: 0, total: 0 };
      return;
    }

    emptyState.hidden = true;
    summary.hidden = false;
    actions.hidden = false;

    itemsContainer.classList.toggle('is-intro', !hasRenderedItems && animationsOn());
    hasRenderedItems = true;
    cart.forEach(function (item) {
      itemsContainer.appendChild(buildRow(item));
    });

    var subtotal = cartApi.getSubtotal(cart);
    var discount = cartApi.getDiscount(subtotal);
    var total = cartApi.getTotal(subtotal);

    tweenMoney(subtotalEl, shownTotals.subtotal, subtotal);
    tweenMoney(totalEl, shownTotals.total, total);
    stickyTotal.textContent = formatMoney(total);
    shownTotals = { subtotal: subtotal, total: total };

    if (discount > 0) {
      discountRow.hidden = false;
      discountEl.textContent = '-' + formatMoney(discount);
    } else {
      discountRow.hidden = true;
    }
    renderPerk(subtotal);
    updateSticky();

    if (focusKey) {
      var row = itemsContainer.querySelector('[data-key="' + CSS.escape(focusKey) + '"]');
      var control = row && row.querySelector('.' + focusControl);
      if (control && !control.disabled) control.focus();
      else if (row) row.querySelector('.quantity button:not(:disabled)').focus();
    }
  }

  var summaryVisible = false;

  function updateSticky() {
    sticky.hidden = summary.hidden || summaryVisible;
  }

  function setupSticky() {
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (entries) {
      summaryVisible = entries[0].isIntersecting;
      updateSticky();
    }).observe(summary);
  }

  function setupClearCart() {
    if (!clearCartBtn) return;
    clearCartBtn.addEventListener('click', function () {
      modalApi.confirmDialog('Remove all items from your cart?', function () {
        cartApi.clearCart();
        renderCart();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    setupClearCart();
    setupSticky();
    showStatus('Loading your cart…');

    productsApi.loadProducts()
      .then(function (products) {
        catalog = products;
        cartApi.syncWithCatalog(products);
        renderCart();
      })
      .catch(function () {
        // Without current prices the cart can't be totalled safely, so
        // checkout stays hidden.
        showStatus('Could not load current prices. Please refresh the page.');
      });

    // The cart was changed in another tab.
    document.addEventListener('bestshop:cartchange', function () {
      if (!catalog) return;
      cartApi.syncWithCatalog(catalog);
      lastChangedKey = null;
      renderCart();
    });

    if (animationsOn() && motion.hasFinePointer()) motion.trackPointer('[data-glow]', '--glow-x', '--glow-y');
  });
})();
