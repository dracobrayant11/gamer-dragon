function send(message) {
  return new Promise(function (resolve) { chrome.runtime.sendMessage(message, resolve); });
}

var I18n = globalThis.GamerDragonI18n || {
  t: function (key, fallback) { return fallback || key; },
  init: function () { return Promise.resolve(); },
  locale: function () { return 'es'; },
  selectedLocale: function () { return ''; },
  setLocale: function () { return ''; }
};
var t = I18n.t;
var Permissions = globalThis.GameLedgerPermissions || {
  request: async function () { return true; },
  contains: async function () { return true; }
};

async function ensureSyncPermissions(state) {
  if (state.epic && state.epic.connected) await Permissions.request('epic');
  if (state.gog && state.gog.connected) await Permissions.request('gog');
  if (state.xbox && state.xbox.connected) await Permissions.request('xbox');
  if (state.prime && state.prime.enabled) await Permissions.request('prime');
}

function applyStaticI18n() {
  if (document.documentElement) {
    document.documentElement.lang = String(I18n.locale ? I18n.locale() : 'es').replace('_', '-');
  }
  if (!document.querySelectorAll) return;
  document.querySelectorAll('[data-i18n]').forEach(function (el) {
    el.textContent = t(el.getAttribute('data-i18n'), el.textContent);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
    el.placeholder = t(el.getAttribute('data-i18n-placeholder'), el.placeholder);
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria'), el.getAttribute('aria-label')));
  });
}

var statusEl = document.getElementById('status');
var gpEl = document.getElementById('gp');
var gpPlatformEl = document.getElementById('gp-platform');
var marketEl = document.getElementById('market');
var resultEl = document.getElementById('result');
var titleEl = document.getElementById('title');
var suggestionsEl = document.getElementById('suggestions');
var localePicker = document.getElementById('locale-picker');
var localeToggle = document.getElementById('locale-toggle');
var localeMenu = document.getElementById('locale-menu');
var localeOptions = document.querySelectorAll
  ? Array.prototype.slice.call(document.querySelectorAll('#locale-menu .locale-option'))
  : [];

function openLocaleMenu(open) {
  if (localeMenu) localeMenu.hidden = !open;
  if (localeToggle && localeToggle.setAttribute) {
    localeToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
}

function setLocaleDisplay(value) {
  var current = document.getElementById('locale-current');
  if (!current || !current.replaceChildren) return;
  var option = null;
  for (var i = 0; i < localeOptions.length; i++) {
    if ((localeOptions[i].getAttribute('data-locale') || '') === value) {
      option = localeOptions[i];
      break;
    }
  }
  current.replaceChildren();
  if (!option) return;
  var icon = option.querySelector ? option.querySelector('.flag, .globe') : null;
  if (icon && icon.cloneNode) current.appendChild(icon.cloneNode(true));
  var labelNode = option.querySelector ? option.querySelector('span:last-child') : null;
  var label = labelNode && labelNode.textContent
    ? labelNode.textContent.trim()
    : (option.textContent || '').trim();
  current.appendChild(document.createTextNode(label));
}

function updateLocaleButtons() {
  var selected = I18n.selectedLocale ? (I18n.selectedLocale() || '') : '';
  localeOptions.forEach(function (option) {
    if (option.classList) {
      option.classList.toggle('active', (option.getAttribute('data-locale') || '') === selected);
    }
  });
  setLocaleDisplay(selected);
}

var suggestTimer = null;
var suggestQuery = '';
var HEALTH_LABEL = {
  fresh: ['healthFresh', 'actualizado'], stale: ['healthStale', 'desactualizado'],
  degraded: ['healthDegraded', 'datos alternativos'], offline: ['healthOffline', 'sin conexión'],
  auth_required: ['healthAuth', 'reconectá'], error: ['healthError', 'con error'],
  permission_required: ['healthPermission', 'permiso requerido'],
  unknown: ['healthUnknown', 'sin verificar']
};

function addSummary(missing) {
  var stores = ['Epic', 'Steam', 'GOG', 'Xbox', 'Amazon Luna'];
  var line = document.createElement('div');
  line.className = 'summary ' + (missing.length ? 'warn' : 'ok');
  var text = t('connectSummary', '$1 de $2 tiendas conectadas',
    [stores.length - missing.length, stores.length]);
  if (missing.length) {
    text += ' · ' + t('connectMissing', 'faltan: $1', [missing.join(', ')]);
  }
  line.textContent = text;
  statusEl.appendChild(line);
}

function addStatusLine(name, state, label, health, connectTarget) {
  // Algunos renglones traen `connected` (tiendas con sesión) y otros `enabled`
  // (Amazon Luna, que es un interruptor): los dos significan "con datos".
  var connected = state.connected !== undefined ? !!state.connected : !!state.enabled;
  var needsAction = !connected || health === 'permission_required' || health === 'auth_required';
  var row = document.createElement('div');
  row.className = 'status-row';
  var dot = document.createElement('span');
  dot.className = 'dot ' + (connected && !needsAction ? 'ok' : 'warn');
  dot.textContent = '●';
  row.appendChild(dot);
  row.appendChild(document.createTextNode(name + ': '));
  var strong = document.createElement('strong');
  strong.className = connected ? 'ok' : 'warn';
  strong.textContent = connected
    ? t('games', state.count + ' juegos', [state.count])
    : t(label[0], label[1]);
  row.appendChild(strong);
  if (health && HEALTH_LABEL[health]) {
    var detail = document.createElement('span');
    detail.className = 'muted';
    detail.textContent = ' · ' + t(HEALTH_LABEL[health][0], HEALTH_LABEL[health][1]);
    row.appendChild(detail);
  }
  if (needsAction && connectTarget) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'mini';
    button.textContent = t('connect', 'Conectar');
    button.addEventListener('click', function () { goToConnect(connectTarget); });
    row.appendChild(button);
  }
  statusEl.appendChild(row);
}

// El flujo de conexión vive sólo en Configuración: el botón lleva ahí y
// destaca el control, en vez de duplicar los manejadores en dos pestañas.
function selectTab(name) {
  document.querySelectorAll('.tab').forEach(function (button) {
    button.classList.toggle('active', button.getAttribute('data-tab') === name);
  });
  var main = document.getElementById('panel-main');
  var settings = document.getElementById('panel-settings');
  if (main) main.hidden = name !== 'main';
  if (settings) settings.hidden = name !== 'settings';
}

function goToConnect(targetId) {
  selectTab('settings');
  var target = document.getElementById(targetId);
  if (!target) return;
  target.focus();
  if (target.scrollIntoView) target.scrollIntoView({ block: 'center' });
  target.classList.add('flash');
  setTimeout(function () { target.classList.remove('flash'); }, 2400);
}

async function refresh() {
  var state = await send({ type: 'STATE' });
  var settings = state.settings || {};
  statusEl.replaceChildren();
  var health = state.health || {};
  addSummary(Array.isArray(state.missing) ? state.missing : []);
  addStatusLine('Epic', state.epic, ['disconnected', 'no conectado'], health.epic, 'connect');
  addStatusLine('Steam', state.steam, ['notConnectedWeb', 'iniciá sesión en la web'], health.steam, 'open-steam');
  addStatusLine('GOG', state.gog, ['notConnectedWeb', 'iniciá sesión en la web'], health.gog, 'gog-connect');
  addStatusLine('Xbox', state.xbox, ['disconnected', 'no conectado'], health.xbox, 'xbox-connect');
  if (state.prime) addStatusLine('Amazon Luna', state.prime, ['disconnected', 'no conectado'], health.prime, 'prime-connect');

  var gpRow = document.createElement('div');
  gpRow.className = 'status-row';
  var gpDot = document.createElement('span');
  gpDot.className = 'dot ' + (state.gamepass.enabled ? 'ok' : 'muted');
  gpDot.textContent = '●';
  gpRow.appendChild(gpDot);
  var gpValue = document.createElement('strong');
  gpValue.textContent = state.gamepass.enabled
    ? t('games', state.gamepass.count + ' juegos', [state.gamepass.count])
    : t('disabled', 'desactivado');
  if (state.gamepass.enabled && health.gamepass && HEALTH_LABEL[health.gamepass]) {
    gpValue.textContent += ' · ' + t(HEALTH_LABEL[health.gamepass][0], HEALTH_LABEL[health.gamepass][1]);
  }
  gpRow.appendChild(document.createTextNode('Game Pass: '));
  gpRow.appendChild(gpValue);
  statusEl.appendChild(gpRow);

  var syncRow = document.createElement('div');
  syncRow.className = 'muted';
  syncRow.textContent = t('lastSync', 'Última sync: ') +
    (state.lastSync ? String(state.lastSync).slice(0, 16).replace('T', ' ') : t('never', 'nunca'));
  statusEl.appendChild(syncRow);

  gpEl.checked = !!settings.hasGamePass;
  gpPlatformEl.value = settings.gamepassPlatform || 'pc';
  marketEl.value = settings.market || 'US';
}

async function syncIfGamePass() {
  if (gpEl.checked) await send({ type: 'SYNC' });
  await refresh();
}

document.getElementById('connect').addEventListener('click', async function () {
  await Permissions.request('epic');
  var response = await send({ type: 'LOGIN_URL' });
  chrome.tabs.create({ url: response.url });
});
document.getElementById('epic-account').addEventListener('click', function () {
  chrome.tabs.create({ url: 'https://accounts.epicgames.com/account/transactions/purchases' });
});
document.getElementById('gog-connect').addEventListener('click', async function () {
  await Permissions.request('gog');
  var response = await send({ type: 'GOG_LOGIN_URL' });
  chrome.tabs.create({ url: response.url });
});
var xboxTimer = null;

document.getElementById('xbox-connect').addEventListener('click', async function () {
  await Permissions.request('xbox');
  var response = await send({ type: 'XBOX_START' });
  var codeEl = document.getElementById('xbox-code');
  if (!response || !response.ok || !response.data) {
    codeEl.textContent = t('errorPrefix', 'Error: ') +
      (response && response.error ? response.error : t('messageUnknown', 'desconocido'));
    return;
  }
  var data = response.data;
  chrome.tabs.create({ url: data.verificationUrl });
  codeEl.textContent = t('xboxCodePrefix', 'Código Xbox: ') + data.userCode +
    t('xboxCodeHint', ' · aceptalo en la pestaña de Microsoft. Este popup verifica solo.');
  if (xboxTimer) clearInterval(xboxTimer);
  xboxTimer = setInterval(async function () {
    var poll = await send({ type: 'XBOX_POLL' });
    if (poll && poll.ok && poll.data && poll.data.ok) {
      clearInterval(xboxTimer);
      xboxTimer = null;
      codeEl.textContent = t('xboxConnected', 'Xbox conectado ✓');
      await refresh();
    }
  }, data.retryAfter || 5000);
});

document.getElementById('xbox-disconnect').addEventListener('click', async function () {
  if (xboxTimer) { clearInterval(xboxTimer); xboxTimer = null; }
  await send({ type: 'XBOX_DISCONNECT' });
  document.getElementById('xbox-code').textContent = t('xboxDisconnected', 'Xbox desconectado.');
  await refresh();
});

document.getElementById('open-steam').addEventListener('click', async function () {
  await Permissions.request('steam');
  var response = await send({ type: 'OPEN_STEAM' });
  chrome.tabs.create({ url: response.url });
});

document.getElementById('prime-connect').addEventListener('click', async function () {
  await Permissions.request('prime');
  await send({ type: 'SETTINGS', values: { primeEnabled: true } });
  chrome.tabs.create({ url: 'https://luna.amazon.com/claims/home' });
  await refresh();
});

document.getElementById('sync').addEventListener('click', async function () {
  await ensureSyncPermissions(await send({ type: 'STATE' }));
  statusEl.textContent = t('syncing', 'Sincronizando…');
  var response = await send({ type: 'SYNC' });
  if (!response || !response.ok) {
    statusEl.replaceChildren();
    var error = document.createElement('span');
    error.className = 'warn';
    error.textContent = t('errorPrefix', 'Error: ') +
      (response && response.error ? response.error : t('messageUnknown', 'desconocido'));
    statusEl.appendChild(error);
    return;
  }
  await refresh();
  if (response.warnings && response.warnings.length) {
    var warnings = document.createElement('div');
    warnings.className = 'warn';
    warnings.style.marginTop = '6px';
    warnings.textContent = response.warnings.join(' · ');
    statusEl.appendChild(warnings);
  }
});

gpEl.addEventListener('change', async function () {
  if (gpEl.checked) await Permissions.request('gamepass');
  await send({ type: 'SETTINGS', values: { hasGamePass: gpEl.checked } });
  await syncIfGamePass();
});
gpPlatformEl.addEventListener('change', async function () {
  await send({ type: 'SETTINGS', values: { gamepassPlatform: gpPlatformEl.value } });
  await syncIfGamePass();
});
marketEl.addEventListener('change', async function () {
  await send({ type: 'SETTINGS', values: { market: marketEl.value } });
  await syncIfGamePass();
});

function openDonate() {
  chrome.tabs.create({ url: 'https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL' });
}
document.getElementById('donate').addEventListener('click', openDonate);
var donateSettings = document.getElementById('donate-settings');
if (donateSettings) donateSettings.addEventListener('click', openDonate);

var reportUrl = null;
var reportPreview = document.getElementById('report-preview');
var reportOpen = document.getElementById('report-open');
document.getElementById('report').addEventListener('click', async function () {
  var response = await send({ type: 'REPORT' });
  if (!response || !response.ok) {
    reportPreview.hidden = false;
    reportPreview.textContent = t('diagnosticsError', 'No se pudo generar el diagnóstico.');
    reportOpen.hidden = true;
    return;
  }
  reportUrl = response.url;
  reportPreview.textContent = response.preview;
  reportPreview.hidden = false;
  reportOpen.hidden = false;
});
reportOpen.addEventListener('click', function () {
  if (reportUrl) chrome.tabs.create({ url: reportUrl });
});

function clearSuggestions() { suggestionsEl.replaceChildren(); }

function renderSuggestions(items) {
  suggestionsEl.replaceChildren();
  (items || []).forEach(function (item) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'suggestion';
    var name = document.createElement('span');
    name.textContent = item.title;
    var meta = document.createElement('em');
    meta.textContent = (item.type ? t(item.type === 'DLC' ? 'typeDlc' : 'typeGame', item.type) + ' · ' : '') + item.sources;
    button.appendChild(name);
    button.appendChild(meta);
    button.addEventListener('click', function () {
      titleEl.value = item.title;
      clearSuggestions();
      runLookup();
    });
    suggestionsEl.appendChild(button);
  });
}

async function updateSuggestions() {
  var query = titleEl.value.trim();
  suggestQuery = query;
  if (query.length < 2) { clearSuggestions(); return; }
  var response = await send({ type: 'SUGGEST', query: query });
  if (suggestQuery !== query) return;
  var items = Array.isArray(response) ? response.slice() : [];

  // Si el título no está en el caché local, una sola búsqueda web de Steam
  // lo resuelve contra los IDs sincronizados. Así no hace falta esperar a
  // hidratar los miles de juegos para encontrar uno recién comprado.
  if (query.length >= 3) {
    var web = await send({ type: 'WEB_SUGGEST', query: query });
    if (suggestQuery !== query) return;
    if (Array.isArray(web)) {
      web.forEach(function (item) {
        var duplicate = items.some(function (existing) {
          return String(existing.title).toLowerCase() === String(item.title).toLowerCase();
        });
        if (!duplicate) items.push(item);
      });
    }
  }
  renderSuggestions(items);
}

async function runLookup() {
  var response = await send({ type: 'LOOKUP', title: titleEl.value });
  var badges = response.badges || [];
  resultEl.replaceChildren();
  if (!badges.length) {
    var empty = document.createElement('span');
    empty.className = 'muted';
    empty.textContent = t('noMatches', 'Sin coincidencias');
    resultEl.appendChild(empty);
  } else {
    badges.forEach(function (badge, index) {
      if (index) resultEl.appendChild(document.createElement('br'));
      var chip = document.createElement('span');
      chip.className = badge.kind === 'owned' ? 'ok' : 'warn';
      chip.textContent = badge.kind === 'owned'
        ? t('badgeOwned', 'ES TUYO EN $1', [String(badge.source).toUpperCase()])
        : t('badgeGamePass', 'LO TIENES EN GAME PASS');
      resultEl.appendChild(chip);
    });
  }
  if (response.debug && response.debug.length) {
    var debug = document.createElement('div');
    debug.className = 'hint';
    debug.style.marginTop = '6px';
    debug.textContent = response.debug.join(' · ');
    resultEl.appendChild(debug);
  }
}

document.getElementById('lookup').addEventListener('click', runLookup);
titleEl.addEventListener('input', function () {
  clearTimeout(suggestTimer);
  suggestTimer = setTimeout(updateSuggestions, 150);
});

var versionEl = document.getElementById('version');
if (versionEl && chrome.runtime.getManifest) {
  versionEl.textContent = 'v' + chrome.runtime.getManifest().version;
}

if (document.querySelectorAll) {
  document.querySelectorAll('.tab').forEach(function (button) {
    button.addEventListener('click', function () {
      selectTab(button.getAttribute('data-tab'));
    });
  });
}

if (localeToggle && localeToggle.addEventListener) {
  localeToggle.addEventListener('click', function () {
    openLocaleMenu(localeMenu ? !!localeMenu.hidden : false);
  });
}

localeOptions.forEach(function (option) {
  option.addEventListener('click', async function () {
    I18n.setLocale(option.getAttribute('data-locale') || '');
    openLocaleMenu(false);
    applyStaticI18n();
    updateLocaleButtons();
    resultEl.replaceChildren();
    suggestionsEl.replaceChildren();
    await refresh();
  });
});

if (document.addEventListener && localePicker && localePicker.contains) {
  document.addEventListener('click', function (event) {
    if (!localePicker.contains(event.target)) openLocaleMenu(false);
  });
}

async function bootstrap() {
  await I18n.init();
  applyStaticI18n();
  updateLocaleButtons();
  await refresh();
}
bootstrap();
