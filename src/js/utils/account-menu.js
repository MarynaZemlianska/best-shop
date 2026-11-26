/**
 * Guest "session" (demo) and the header account menu.
 *
 * There is no server-side login: the customer counts as signed in while this
 * browser holds saved customer details (from the passwordless sign-in form on
 * the account page or "remember my details" at checkout) or local orders. When signed in, the header
 * account icon turns into the customer's initials and opens a menu with
 * "My account", "My orders" and "Sign out"; otherwise it stays a plain link.
 *
 * Signing out forgets the saved details and the local order history (the cart
 * is not tied to the customer and is kept). Pages that show customer data
 * listen for the `bestshop:signedout` event on document.
 */
(function () {
  var SIGN_OUT_ICON = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>';

  function getProfile() {
    var customerApi = window.BestShop.customer;
    var ordersApi = window.BestShop.orders;
    var saved = customerApi.getCustomer();
    var orders = ordersApi.getOrders();
    var source = saved && (saved.firstName || saved.email) ? saved : orders[0] && orders[0].customer;
    if (!source && !orders.length) return null;

    source = source || {};
    var name = [source.firstName, source.lastName].filter(Boolean).join(' ');
    var initials = [source.firstName, source.lastName]
      .filter(Boolean)
      .map(function (part) { return part.charAt(0).toUpperCase(); })
      .join('') || (source.email ? source.email.charAt(0).toUpperCase() : '');
    return {
      name: name,
      email: source.email || '',
      initials: initials.slice(0, 2),
      orderCount: orders.length,
    };
  }

  function signIn(details) {
    var customerApi = window.BestShop.customer;
    var merged = Object.assign({}, customerApi.getCustomer() || {}, {
      firstName: details.firstName,
      lastName: details.lastName,
      email: details.email,
    });
    var saved = customerApi.saveCustomer(merged);
    if (saved) document.dispatchEvent(new CustomEvent('bestshop:signedin'));
    return saved;
  }

  function signOut() {
    var cleared = window.BestShop.customer.clearCustomer() && window.BestShop.orders.clearOrders();
    if (window.BestShop.toast) {
      window.BestShop.toast.show(cleared
        ? { title: 'You have signed out', message: 'Your details and order history were removed from this browser.' }
        : { title: 'Could not sign out', message: 'Browser storage is unavailable. Please try again.' });
    }
    if (cleared) document.dispatchEvent(new CustomEvent('bestshop:signedout'));
    return cleared;
  }

  function confirmSignOut() {
    window.BestShop.modal.confirmDialog(
      'Sign out? Your saved details and order history will be removed from this browser.',
      signOut,
      { confirmLabel: 'Sign out' }
    );
  }

  /* Header menu */

  var state = { root: null, toggle: null, panel: null, link: null };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function isOpen() {
    return state.panel && !state.panel.hidden;
  }

  function onDocumentClick(e) {
    if (!state.root.contains(e.target)) closeMenu(false);
  }

  function onKeydown(e) {
    if (e.key === 'Escape') closeMenu(true);
  }

  function openMenu() {
    state.panel.hidden = false;
    state.toggle.setAttribute('aria-expanded', 'true');
    document.addEventListener('click', onDocumentClick, true);
    document.addEventListener('keydown', onKeydown);
  }

  function closeMenu(returnFocus) {
    if (!isOpen()) return;
    state.panel.hidden = true;
    state.toggle.setAttribute('aria-expanded', 'false');
    document.removeEventListener('click', onDocumentClick, true);
    document.removeEventListener('keydown', onKeydown);
    if (returnFocus) state.toggle.focus();
  }

  function buildMenu(profile) {
    var accountHref = state.link.getAttribute('href');
    var root = el('div', 'account-menu');

    var toggle = el('button', 'account-icon account-icon--user');
    toggle.type = 'button';
    toggle.id = 'accountMenuToggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'accountMenu');
    toggle.setAttribute('aria-label', 'Account menu' + (profile.name ? ' — ' + profile.name : ''));
    var avatar = el('span', 'avatar avatar--sm', profile.initials);
    avatar.setAttribute('aria-hidden', 'true');
    if (!profile.initials) avatar.appendChild(state.link.querySelector('img').cloneNode());
    toggle.appendChild(avatar);

    var panel = el('div', 'account-menu__panel');
    panel.id = 'accountMenu';
    panel.hidden = true;

    var head = el('div', 'account-menu__head');
    head.append(
      el('p', 'account-menu__name', profile.name || 'Guest customer'),
      el('p', 'account-menu__email', profile.email || (profile.orderCount + (profile.orderCount === 1 ? ' order' : ' orders')))
    );

    var nav = el('nav', 'account-menu__links');
    nav.setAttribute('aria-label', 'Account');
    var accountLink = el('a', '', 'My account');
    accountLink.href = accountHref;
    var ordersLink = el('a', '', 'My orders');
    ordersLink.href = accountHref + '#ordersTitle';
    nav.append(accountLink, ordersLink);

    var signOutBtn = el('button', 'account-menu__signout');
    signOutBtn.type = 'button';
    signOutBtn.innerHTML = SIGN_OUT_ICON;
    signOutBtn.appendChild(document.createTextNode('Sign out'));
    signOutBtn.addEventListener('click', function () {
      closeMenu(false);
      confirmSignOut();
    });

    panel.append(head, nav, signOutBtn);
    root.append(toggle, panel);

    toggle.addEventListener('click', function () {
      if (isOpen()) closeMenu(false);
      else openMenu();
    });
    // Links on the current page (#ordersTitle) do not navigate away.
    nav.addEventListener('click', function () { closeMenu(false); });

    state.root = root;
    state.toggle = toggle;
    state.panel = panel;
  }

  function renderHeader() {
    if (!state.link) return;
    if (state.root) {
      closeMenu(false);
      state.root.remove();
      state.root = null;
    }
    var profile = getProfile();
    state.link.hidden = Boolean(profile);
    if (!profile) return;
    buildMenu(profile);
    state.link.after(state.root);
  }

  document.addEventListener('DOMContentLoaded', function () {
    state.link = document.querySelector('.user-cart .account-icon');
    renderHeader();
  });

  document.addEventListener('bestshop:signedin', renderHeader);

  document.addEventListener('bestshop:signedout', function () {
    renderHeader();
    // The menu toggle that had focus is gone: keep focus on the account link.
    if (state.link) state.link.focus();
  });

  window.BestShop = window.BestShop || {};
  window.BestShop.session = {
    getProfile: getProfile,
    signIn: signIn,
    signOut: signOut,
    confirmSignOut: confirmSignOut,
  };
})();
