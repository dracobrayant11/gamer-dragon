function send(message) {
  return new Promise(function (resolve) { chrome.runtime.sendMessage(message, resolve); });
}

var t = (globalThis.GamerDragonI18n && globalThis.GamerDragonI18n.t) || function (key, fallback) { return fallback || key; };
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
  if (chrome.i18n && chrome.i18n.getUILanguage) document.documentElement.lang = chrome.i18n.getUILanguage();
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
applyStaticI18n();

var statusEl = document.getElementById('status');
var gpEl = document.getElementById('gp');
var gpPlatformEl = document.getElementById('gp-platform');
var marketEl = document.getElementById('market');
var resultEl = document.getElementById('result');
var titleEl = document.getElementById('title');
var suggestionsEl = document.getElementById('suggestions');
var suggestTimer = null;
var suggestQuery = '';
var HEALTH_LABEL = {
  fresh: ['healthFresh', 'actualizado'], stale: ['healthStale', 'desactualizado'],
  degraded: ['healthDegraded', 'datos alternativos'], offline: ['healthOffline', 'sin conexión'],
  auth_required: ['healthAuth', 'reconectá'], error: ['healthError', 'con error'],
  permission_required: ['healthPermission', 'permiso requerido'],
  unknown: ['healthUnknown', 'sin verificar']
};

function addStatusLine(name, state, label, health) {
  var row = document.createElement('div');
  var strong = document.createElement('strong');
  strong.className = state.connected ? 'ok' : 'warn';
  strong.textContent = state.connected
    ? t('games', state.count + ' juegos', [state.count])
    : t(label[0], label[1]);
  row.appendChild(document.createTextNode(name + ': '));
  row.appendChild(strong);
  if (health && HEALTH_LABEL[health]) {
    var detail = document.createElement('span');
    detail.className = 'muted';
    detail.textContent = ' · ' + t(HEALTH_LABEL[health][0], HEALTH_LABEL[health][1]);
    row.appendChild(detail);
  }
  statusEl.appendChild(row);
}

async function refresh() {
  var state = await send({ type: 'STATE' });
  var settings = state.settings || {};
  statusEl.replaceChildren();
  var health = state.health || {};
  addStatusLine('Epic', state.epic, ['disconnected', 'no conectado'], health.epic);
  addStatusLine('Steam', state.steam, ['notConnectedWeb', 'iniciá sesión en la web'], health.steam);
  addStatusLine('GOG', state.gog, ['notConnectedWeb', 'iniciá sesión en la web'], health.gog);
  addStatusLine('Xbox', state.xbox, ['disconnected', 'no conectado'], health.xbox);
  if (state.prime) addStatusLine('Amazon', state.prime, ['disconnected', 'no conectado'], health.prime);

  var gpRow = document.createElement('div');
  var gpValue = document.createElement('strong');
  gpValue.textContent = state.gamepass.enabled
    ? t('games', state.gamepass.count + ' juegos', [state.gamepass.count])
    : t('disabled', 'desactivado');
  if (health.gamepass && HEALTH_LABEL[health.gamepass]) {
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

document.getElementById('donate').addEventListener('click', function () {
  chrome.tabs.create({ url: 'https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL' });
});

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
  renderSuggestions(response || []);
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

refresh();
