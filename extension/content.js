(function () {
  var ID = 'gamer-dragon-badges';
  var busy = false;
  var lastBadges = null;
  var lastMissing = null;
  var lunaMissing = null;
  var Luna = globalThis.GameLedgerLunaBadges;
  var onLuna = /luna\.amazon\.com/.test(location.hostname);
  var positionedBox = null;
  var positionedButton = null;

  function findDeep(selector, root) {
    root = root || document;
    var found = root.querySelector ? root.querySelector(selector) : null;
    if (found) return found;
    var all = root.querySelectorAll ? root.querySelectorAll('*') : [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].shadowRoot) {
        found = findDeep(selector, all[i].shadowRoot);
        if (found) return found;
      }
    }
    return null;
  }

  function pageTitle() {
    var pick = function (selector) {
      var node = document.querySelector(selector);
      return node && node.textContent ? node.textContent.trim() : '';
    };
    var meta = document.querySelector('meta[property="og:title"]');
    var msTitle = null;
    if (/apps\.microsoft\.com|xbox\.com/i.test(location.hostname)) {
      var deep = findDeep('h1.title');
      if (deep && deep.textContent) msTitle = deep.textContent.trim();
    }
    var title = msTitle || pick('#appHubAppName') || pick('.apphub_AppName') || pick('h1') ||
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

  function microsoftAnchor() {
    if (!/apps\.microsoft\.com|xbox\.com/i.test(location.hostname)) return null;
    var section = findDeep('.title-and-info-section') || findDeep('.logo-and-title');
    if (section) return { parent: section, before: null, shadow: true };
    var heading = findDeep('h1');
    if (heading && heading.parentElement) {
      return { parent: heading.parentElement, before: heading.nextSibling, shadow: true };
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
    var isPass = badge.kind === 'gamepass';
    el.style.cssText = 'display:inline-flex;align-items:center;padding:7px 12px;border-radius:7px;' +
      'font-size:12px;font-weight:800;letter-spacing:.2px;box-shadow:0 3px 14px rgba(0,0,0,.35);' +
      'color:' + (isPass ? '#eaf6ff' : '#eafff3') + ';background:' + (isPass ? '#1d5f96' : '#1f7a4d') +
      ';border:1px solid ' + (isPass ? '#4ea3e8' : '#37b877');
    var label = badge.kind === 'owned'
      ? (globalThis.GamerDragonI18n && globalThis.GamerDragonI18n.t
        ? globalThis.GamerDragonI18n.t('badgeOwned', 'ES TUYO EN $1', [String(badge.source || '').toUpperCase()])
        : 'ES TUYO EN ' + String(badge.source || '').toUpperCase())
      : (globalThis.GamerDragonI18n && globalThis.GamerDragonI18n.t
        ? globalThis.GamerDragonI18n.t('badgeGamePass', 'LO TIENES EN GAME PASS')
        : 'LO TIENES EN GAME PASS');
    var date = badge.kind === 'owned' && badge.detail
      ? ' · ' + String(badge.detail).slice(0, 10)
      : '';
    el.textContent = '● ' + label + date;
    return el;
  }

  function missingText(missing) {
    return (globalThis.GamerDragonI18n && globalThis.GamerDragonI18n.t)
      ? globalThis.GamerDragonI18n.t('unverifiedStores', 'Sin verificar: $1', [missing.join(', ')])
      : 'Sin verificar: ' + missing.join(', ');
  }

  function render(badges, missing) {
    lastBadges = badges || null;
    lastMissing = missing || null;
    var old = document.getElementById(ID);
    if (old) old.remove();
    positionedBox = null;
    positionedButton = null;
    var list = badges || [];
    var note = missing && missing.length ? missingText(missing) : '';
    // Sin carteles y sin tiendas pendientes no hay nada que mostrar; pero si
    // falta una tienda, el silencio se explica en vez de confundirse con
    // "no es tuyo".
    if (!list.length && !note) return;

    var box = document.createElement('div');
    box.id = ID;
    for (var i = 0; i < list.length; i++) box.appendChild(badgeElement(list[i]));
    if (note) {
      var line = document.createElement('div');
      line.className = 'gl-missing';
      line.textContent = note;
      box.appendChild(line);
    }

    var ms = microsoftAnchor();
    if (ms) {
      box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;padding:10px;' +
        'background:#191d26;border:1px solid #2b3140;border-radius:8px;font-family:system-ui';
      var msHeading = document.createElement('div');
      msHeading.textContent = 'GAMER DRAGON';
      msHeading.style.cssText = 'width:100%;font-size:11px;letter-spacing:.6px;color:#9aa3b2;font-weight:800';
      box.insertBefore(msHeading, box.firstChild);
      ms.parent.insertBefore(box, ms.before);
      return;
    }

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
    // Sync automática: al abrir una ficha, si los datos están viejos, se
    // actualizan solos. Si hubo cambios, se repite la consulta con datos frescos.
    chrome.runtime.sendMessage({ type: 'SYNC_IF_STALE' }, function (response) {
      if (response && response.synced) lastRunKey = '';
    });
    chrome.runtime.sendMessage({ type: 'LOOKUP', title: title, appId: appId, alternateTitle: slugTitle() }, function (response) {
      busy = false;
      if (response) render(response.badges, response.missing);
    });
  }

  async function runLuna() {
    if (!Luna || busy) return;
    busy = true;
    try {
      var keys = ['epicLibrary', 'steamLibrary', 'gogLibrary', 'xboxLibrary',
        'primeLibrary', 'gamepassTitles', 'settings'];
      var stored = await new Promise(function (resolve) {
        chrome.storage.local.get(keys, resolve);
      });
      var map = Luna.collect({
        epicLibrary: stored.epicLibrary,
        steamLibrary: stored.steamLibrary,
        gogLibrary: stored.gogLibrary,
        xboxLibrary: stored.xboxLibrary,
        primeLibrary: stored.primeLibrary,
        gamepassTitles: stored.gamepassTitles,
        settings: stored.settings
      });
      var nodes = document.querySelectorAll('h1,h2,h3,h4,a,[class*="title" i]');
      for (var i = 0; i < nodes.length; i++) {
        var node = nodes[i];
        if (node.getAttribute('data-gd-luna')) continue;
        var entry = Luna.findMatch(map, node.textContent);
        if (!entry) continue;
        node.setAttribute('data-gd-luna', '1');
        var box = document.createElement('span');
        box.setAttribute('data-gd-luna-box', '1');
        box.style.cssText = 'display:inline-flex;gap:5px;margin-left:8px;vertical-align:middle';
        Luna.badgesFor(entry).forEach(function (badge) { box.appendChild(badgeElement(badge)); });
        if (node.parentNode) node.parentNode.insertBefore(box, node.nextSibling);
      }
    } catch (error) { /* sin datos verificados: no se inyecta nada */ }
    busy = false;
  }

  if (globalThis.GamerDragonI18n && globalThis.GamerDragonI18n.init) {
    globalThis.GamerDragonI18n.init().then(function () {
      if (onLuna) {
        runLuna();
        // El chip "Sin verificar" se creó antes de cargar el idioma elegido:
        // ahora se vuelve a escribir con el diccionario correcto.
        var lunaNote = document.getElementById('gamer-dragon-missing');
        if (lunaNote && lunaMissing) lunaNote.textContent = missingText(lunaMissing);
      } else if (lastBadges || lastMissing) {
        render(lastBadges, lastMissing);
      }
    });
  }

  if (onLuna) {
    runLuna();
    setInterval(runLuna, 2000);
    // En la página de reclamos no hay caja de carteles: la deuda de datos se
    // avisa en un chip fijo para que "sin cartel" nunca parezca "no es tuyo".
    chrome.runtime.sendMessage({ type: 'MISSING' }, function (response) {
      if (!response || !response.missing || !response.missing.length) return;
      lunaMissing = response.missing;
      if (document.getElementById('gamer-dragon-missing')) return;
      var chip = document.createElement('div');
      chip.id = 'gamer-dragon-missing';
      chip.textContent = missingText(lunaMissing);
      (document.body || document.documentElement).appendChild(chip);
    });
  } else {
    run();
    var initTimer = setInterval(function () {
      run();
      if (lastRunKey) { clearInterval(initTimer); }
    }, 1000);
  }
  new MutationObserver(run).observe(document.documentElement, {
    childList: true, subtree: true, characterData: true
  });
})();
