(function () {
  var ID = 'gamer-dragon-badges';
  var busy = false;
  var positionedBox = null;
  var positionedButton = null;

  function pageTitle() {
    var pick = function (selector) {
      var node = document.querySelector(selector);
      return node && node.textContent ? node.textContent.trim() : '';
    };
    var meta = document.querySelector('meta[property="og:title"]');
    var title = pick('#appHubAppName') || pick('.apphub_AppName') || pick('h1') ||
      (meta && meta.content) || document.title || '';
    return title
      .replace(/\s*-\s*Steam Store\s*$/i, '')
      .replace(/\s*on Epic Games\s*$/i, '')
      .replace(/\s*\|\s*[^-]+\s*$/i, '')
      .trim();
  }

  function anchor() {
    return document.querySelector('#game_highlights') ||
      document.querySelector('.glance_ctn') ||
      document.querySelector('h1') ||
      document.body;
  }

  function wishlistButton() {
    var direct = document.querySelector('a[href*="AddToWishlist"], a[id*="add_to_wishlist"], .btn_add_to_wishlist');
    if (direct && direct.getBoundingClientRect().width) return direct;
    var nodes = document.querySelectorAll('a, button, div[role="button"]');
    for (var i = 0; i < nodes.length; i++) {
      var text = (nodes[i].textContent || '').trim();
      if (text.length > 90) continue;
      if (/wishlist|lista de deseados|lista de deseos/i.test(text)) return nodes[i];
    }
    return null;
  }

  function sidebarAnchor() {
    var column = document.querySelector('.rightcol');
    if (column && column.getBoundingClientRect().width > 200) {
      return { parent: column, before: column.firstChild };
    }
    return null;
  }

  function slugTitle() {
    var match = location.pathname.match(/\/(?:p|game)\/([^/]+)/);
    if (!match) return '';
    var slug = decodeURIComponent(match[1]).replace(/[-_]+/g, ' ').trim();
    return slug.length > 3 ? slug : '';
  }

  function positionBadge() {
    if (!positionedBox || !positionedButton) return;
    var rect = positionedButton.getBoundingClientRect();
    if (!rect.width) return;
    positionedBox.style.left = (rect.right + window.scrollX + 8) + 'px';
    positionedBox.style.top = (rect.top + window.scrollY) + 'px';
  }

  window.addEventListener('scroll', positionBadge, { passive: true });
  window.addEventListener('resize', positionBadge);

  function badgeElement(badge) {
    var el = document.createElement('div');
    el.className = 'gl-badge gl-' + badge.kind;
    var label = badge.kind === 'owned'
      ? 'ES TUYO EN ' + String(badge.source || '').toUpperCase()
      : 'LO TIENES EN GAME PASS';
    var date = badge.kind === 'owned' && badge.detail
      ? ' · ' + String(badge.detail).slice(0, 10)
      : '';
    el.textContent = '● ' + label + date;
    return el;
  }

  function render(badges) {
    var old = document.getElementById(ID);
    if (old) old.remove();
    positionedBox = null;
    positionedButton = null;
    if (!badges || !badges.length) return;

    var box = document.createElement('div');
    box.id = ID;
    for (var i = 0; i < badges.length; i++) box.appendChild(badgeElement(badges[i]));

    var side = sidebarAnchor();
    if (side) {
      box.classList.add('gl-sidebar');
      var heading = document.createElement('div');
      heading.className = 'gl-title';
      heading.textContent = 'GAMER DRAGON';
      box.insertBefore(heading, box.firstChild);
      side.parent.insertBefore(box, side.before);
      return;
    }

    var wishlist = wishlistButton();
    if (wishlist && wishlist.getBoundingClientRect().width) {
      box.style.position = 'absolute';
      box.style.margin = '0';
      (document.body || document.documentElement).appendChild(box);
      positionedBox = box;
      positionedButton = wishlist;
      positionBadge();
      return;
    }

    var target = anchor();
    if (target && target.parentElement) target.parentElement.insertBefore(box, target.nextSibling);
    else (document.body || document.documentElement).appendChild(box);
  }

  var lastRunAt = 0;
  var lastRunKey = '';

  function run() {
    if (busy) return;
    var title = pageTitle();
    if (!title) return;
    var appMatch = location.pathname.match(/\/app\/(\d+)/);
    var appId = appMatch ? appMatch[1] : '';
    var key = title + '\u0000' + appId + '\u0000' + location.href;
    var samePage = key === lastRunKey;
    // Si todavía no anclamos al botón de Steam, seguimos intentando (Steam lo renderiza tarde).
    if (samePage && positionedBox) return;
    // Un MutationObserver dispara decenas de veces por segundo. Sin esto, cada
    // consulta repetida puede terminar en una llamada de red a Steam.
    if (samePage && Date.now() - lastRunAt < 30000) return;
    lastRunAt = Date.now();
    lastRunKey = key;
    busy = true;
    chrome.runtime.sendMessage({ type: 'LOOKUP', title: title, appId: appId, alternateTitle: slugTitle() }, function (response) {
      busy = false;
      if (response && response.badges) render(response.badges);
    });
  }

  run();
  new MutationObserver(run).observe(document.documentElement, {
    childList: true, subtree: true, characterData: true
  });
})();
