/**
 * Account page (demo, no server):
 *  - signed out → passwordless sign-in form (name + email) with live
 *    validation and a boarding-pass preview that mirrors what is typed;
 *  - signed in → dashboard: greeting, profile, order stats and the list of
 *    orders stored in this browser.
 * All user input is rendered with textContent only.
 */
(function () {
  var ordersApi = window.BestShop.orders;
  var viewApi = window.BestShop.orderView;
  var formatApi = window.BestShop.format;
  var session = window.BestShop.session;
  var motion = window.BestShop.motion;
  var el = viewApi.el;

  var SUCCESS_ANIMATION_MS = 900;
  var NAME_PATTERN = /^[\p{L}][\p{L}\p{M}\s'’.-]*$/u;
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  var VALIDATORS = {
    firstName: function (value) {
      if (!value) return 'Please enter your first name.';
      if (!NAME_PATTERN.test(value)) return 'Use letters only (spaces, hyphens and apostrophes are fine).';
      return '';
    },
    lastName: function (value) {
      if (!value) return 'Please enter your last name.';
      if (!NAME_PATTERN.test(value)) return 'Use letters only (spaces, hyphens and apostrophes are fine).';
      return '';
    },
    email: function (value) {
      if (!value) return 'Please enter your email address.';
      if (!EMAIL_PATTERN.test(value)) return 'Enter a valid email, e.g. name@example.com.';
      return '';
    },
  };

  function greeting() {
    var hour = new Date().getHours();
    if (hour < 5) return 'Good night';
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function renderOverview(profile, orders) {
    var firstName = profile && profile.name ? profile.name.split(' ')[0] : '';
    var avatar = document.getElementById('accountAvatar');
    var itemCount = orders.reduce(function (sum, order) {
      return sum + order.items.reduce(function (n, item) { return n + item.quantity; }, 0);
    }, 0);
    var spent = orders.reduce(function (sum, order) { return sum + (Number(order.total) || 0); }, 0);

    document.getElementById('accountGreeting').textContent = greeting() + (firstName ? ', ' + firstName : '');
    document.getElementById('accountName').textContent = (profile && profile.name) || 'Guest customer';
    document.getElementById('accountEmail').textContent = (profile && profile.email) || '';
    avatar.textContent = (profile && profile.initials) || '?';

    var orderCount = document.getElementById('accountOrderCount');
    var items = document.getElementById('accountItemCount');
    orderCount.textContent = String(orders.length);
    items.textContent = String(itemCount);
    [[orderCount, orders.length], [items, itemCount]].forEach(function (pair) {
      pair[0].setAttribute('data-count-to', String(pair[1]));
      pair[0].removeAttribute('data-count-bound');
    });
    document.getElementById('accountSpent').textContent = formatApi.money(spent);
    document.getElementById('accountLastOrder').textContent = orders.length
      ? 'Last order on ' + formatApi.date(orders[0].createdAt)
      : 'No orders yet';
  }

  function orderRow(order) {
    var li = el('li', 'order-row');
    var url = 'order.html?id=' + encodeURIComponent(order.id);

    var head = el('div', 'order-row__head');
    var number = el('a', 'order-row__number', order.orderNumber);
    number.href = url;
    var date = el('time', 'order-row__date', formatApi.date(order.createdAt));
    date.dateTime = order.createdAt;
    head.append(number, date);

    var itemCount = order.items.reduce(function (sum, item) { return sum + item.quantity; }, 0);
    var facts = el('dl', 'order-row__facts');
    [
      ['Items', String(itemCount)],
      ['Total', formatApi.money(order.total)],
    ].forEach(function (pair) {
      var row = el('div');
      row.append(el('dt', '', pair[0]), el('dd', '', pair[1]));
      facts.appendChild(row);
    });

    var badges = el('div', 'order-row__badges');
    badges.append(viewApi.orderStatusBadge(order.orderStatus), viewApi.paymentStatusBadge(order.paymentStatus));

    var link = el('a', 'btn btn--secondary btn--sm order-row__link', 'View details');
    link.href = url;
    link.setAttribute('aria-label', 'View details of order ' + order.orderNumber);

    li.append(head, facts, badges, link);
    return li;
  }

  function renderDashboard(profile) {
    var orders = ordersApi.getOrders();
    renderOverview(profile, orders);

    var list = document.getElementById('ordersList');
    list.innerHTML = '';
    orders.forEach(function (order) { list.appendChild(orderRow(order)); });
    document.getElementById('ordersEmpty').hidden = orders.length > 0;

    if (!motion.prefersReducedMotion()) motion.observeCounters(document.getElementById('accountView'));
  }

  var form = null;
  var passName = null;
  var passEmail = null;

  function fieldValue(name) {
    return form.elements[name].value.trim();
  }

  function validateField(name, showError) {
    var input = form.elements[name];
    var message = VALIDATORS[name](fieldValue(name));
    var wrapper = input.closest('.float-field');
    wrapper.classList.toggle('is-valid', !message);
    if (showError || input.getAttribute('aria-invalid') === 'true') {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      document.getElementById(input.id + 'Error').textContent = message;
    }
    return !message;
  }

  function updatePass() {
    var name = [fieldValue('firstName'), fieldValue('lastName')].filter(Boolean).join(' ');
    passName.textContent = name || 'Guest traveler';
    passEmail.textContent = fieldValue('email') || 'your@email.com';
  }

  function resetForm() {
    form.reset();
    form.querySelectorAll('.float-field').forEach(function (field) { field.classList.remove('is-valid'); });
    form.querySelectorAll('input').forEach(function (input) { input.removeAttribute('aria-invalid'); });
    form.querySelectorAll('.error').forEach(function (error) { error.textContent = ''; });
    var submit = document.getElementById('signInSubmit');
    submit.disabled = false;
    submit.classList.remove('is-success');
    document.getElementById('boardingPass').classList.remove('is-boarded');
    updatePass();
  }

  function onSubmit(event) {
    event.preventDefault();
    var submit = document.getElementById('signInSubmit');
    if (submit.disabled) return;

    var invalid = Object.keys(VALIDATORS).filter(function (name) { return !validateField(name, true); });
    if (invalid.length) {
      form.elements[invalid[0]].focus();
      return;
    }

    submit.disabled = true;
    var saved = session.signIn({
      firstName: fieldValue('firstName'),
      lastName: fieldValue('lastName'),
      email: fieldValue('email'),
    });

    if (!saved) {
      submit.disabled = false;
      window.BestShop.toast.show({ title: 'Could not sign in', message: 'Browser storage is unavailable. Please try again.' });
      return;
    }

    submit.classList.add('is-success');
    document.getElementById('boardingPass').classList.add('is-boarded');
    var delay = motion.prefersReducedMotion() ? 0 : SUCCESS_ANIMATION_MS;
    window.setTimeout(function () {
      window.BestShop.toast.show({ title: 'Welcome, ' + fieldValue('firstName') + '!', message: 'You are signed in. Your details will pre-fill checkout.' });
      render(true);
    }, delay);
  }

  function setupForm() {
    form = document.getElementById('signInForm');
    passName = document.querySelector('[data-pass-name]');
    passEmail = document.querySelector('[data-pass-email]');

    Object.keys(VALIDATORS).forEach(function (name) {
      var input = form.elements[name];
      input.addEventListener('input', function () {
        validateField(name, false);
        updatePass();
      });
      input.addEventListener('blur', function () {
        if (input.value) validateField(name, true);
      });
    });
    form.addEventListener('submit', onSubmit);
  }

  function render(moveFocus) {
    var profile = session.getProfile();
    var auth = document.getElementById('authView');
    var dashboard = document.getElementById('accountView');

    auth.hidden = Boolean(profile);
    dashboard.hidden = !profile;

    if (profile) {
      renderDashboard(profile);
      if (moveFocus) document.getElementById('accountTitle').focus();
    } else {
      resetForm();
      if (moveFocus) document.getElementById('authTitle').focus();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    setupForm();
    render(false);
    document.getElementById('signOutBtn').addEventListener('click', session.confirmSignOut);

    if (!motion.prefersReducedMotion() && motion.hasFinePointer()) {
      motion.setupTilt('.boarding-pass', 8);
      motion.setupMagnetic();
    }
  });

  document.addEventListener('bestshop:signedout', function () {
    render(true);
  });
})();
