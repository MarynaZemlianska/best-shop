/**
 * Guest account page (demo): overview from the saved customer details or the
 * latest order, plus the list of orders stored in this browser.
 */
(function () {
  var ordersApi = window.BestShop.orders;
  var viewApi = window.BestShop.orderView;
  var formatApi = window.BestShop.format;
  var el = viewApi.el;

  function renderOverview(orders) {
    var profile = window.BestShop.session.getProfile();
    var avatar = document.getElementById('accountAvatar');

    document.getElementById('accountName').textContent = (profile && profile.name) || 'Guest';
    document.getElementById('accountEmail').textContent = profile
      ? profile.email
      : 'Your details appear here after your first order.';
    avatar.textContent = (profile && profile.initials) || '?';
    avatar.classList.toggle('avatar--empty', !profile);
    document.getElementById('signOutBtn').hidden = !profile;

    document.getElementById('accountOrderCount').textContent = String(orders.length);
    document.getElementById('accountLastOrder').textContent = orders.length
      ? 'Last order on ' + formatApi.date(orders[0].createdAt)
      : '';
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

  function render() {
    var orders = ordersApi.getOrders();
    renderOverview(orders);

    var list = document.getElementById('ordersList');
    list.innerHTML = '';
    orders.forEach(function (order) { list.appendChild(orderRow(order)); });
    document.getElementById('ordersEmpty').hidden = orders.length > 0;
  }

  document.addEventListener('DOMContentLoaded', function () {
    render();
    document.getElementById('signOutBtn').addEventListener('click', window.BestShop.session.confirmSignOut);
  });

  document.addEventListener('bestshop:signedout', function () {
    render();
    document.querySelector('.page-head h1').focus();
  });
})();
