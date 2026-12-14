function send(message) {
  return new Promise(function (resolve) { chrome.runtime.sendMessage(message, resolve); });
}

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
  fresh: 'actualizado', stale: 'desactualizado', degraded: 'datos alternativos',
  offline: 'sin conexión', auth_required: 'reconectá', error: 'con error', unknown: 'sin verificar'
};

function addStatusLine(name, state, label, health) {
  var row = document.createElement('div');
  var strong = document.createElement('strong');
  strong.className = state.connected ? 'ok' : 'warn';
  strong.textContent = state.connected ? state.count + ' juegos' : label;
  row.appendChild(document.createTextNode(name + ': '));
  row.appendChild(strong);
  if (health && HEALTH_LABEL[health]) {
    var detail = document.createElement('span');
    detail.className = 'muted';
    detail.textContent = ' · ' + HEALTH_LABEL[health];
    row.appendChild(detail);
  }
  statusEl.appendChild(row);
}

async function refresh() {
  var state = await send({ type: 'STATE' });
  var settings = state.settings || {};
  statusEl.replaceChildren();
  var health = state.health || {};
  addStatusLine('Epic', state.epic, 'no conectado', health.epic);
  addStatusLine('Steam', state.steam, 'iniciá sesión en la web', health.steam);
  addStatusLine('GOG', state.gog, 'iniciá sesión en la web', health.gog);
  addStatusLine('Xbox', state.xbox, 'no conectado', health.xbox);

  var gpRow = document.createElement('div');
  var gpValue = document.createElement('strong');
  gpValue.textContent = state.gamepass.enabled ? state.gamepass.count + ' juegos' : 'desactivado';
  if (health.gamepass && HEALTH_LABEL[health.gamepass]) {
    gpValue.textContent += ' · ' + HEALTH_LABEL[health.gamepass];
  }
  gpRow.appendChild(document.createTextNode('Game Pass: '));
  gpRow.appendChild(gpValue);
  statusEl.appendChild(gpRow);

  var syncRow = document.createElement('div');
  syncRow.className = 'muted';
  syncRow.textContent = 'Última sync: ' +
    (state.lastSync ? String(state.lastSync).slice(0, 16).replace('T', ' ') : 'nunca');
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
  var response = await send({ type: 'LOGIN_URL' });
  chrome.tabs.create({ url: response.url });
});
document.getElementById('epic-account').addEventListener('click', function () {
  chrome.tabs.create({ url: 'https://accounts.epicgames.com/account/transactions/purchases' });
});
document.getElementById('gog-connect').addEventListener('click', async function () {
  var response = await send({ type: 'GOG_LOGIN_URL' });
  chrome.tabs.create({ url: response.url });
});
var xboxTimer = null;

document.getElementById('xbox-connect').addEventListener('click', async function () {
  var response = await send({ type: 'XBOX_START' });
  var codeEl = document.getElementById('xbox-code');
  if (!response || !response.ok || !response.data) {
    codeEl.textContent = 'Error: ' + (response && response.error ? response.error : 'desconocido');
    return;
  }
  var data = response.data;
  chrome.tabs.create({ url: data.verificationUrl });
  codeEl.textContent = 'Código Xbox: ' + data.userCode +
    ' · aceptalo en la pestaña de Microsoft. Este popup verifica solo.';
  if (xboxTimer) clearInterval(xboxTimer);
  xboxTimer = setInterval(async function () {
    var poll = await send({ type: 'XBOX_POLL' });
    if (poll && poll.ok && poll.data && poll.data.ok) {
      clearInterval(xboxTimer);
      xboxTimer = null;
      codeEl.textContent = 'Xbox conectado ✓';
      await refresh();
    }
  }, data.retryAfter || 5000);
});

document.getElementById('xbox-disconnect').addEventListener('click', async function () {
  if (xboxTimer) { clearInterval(xboxTimer); xboxTimer = null; }
  await send({ type: 'XBOX_DISCONNECT' });
  document.getElementById('xbox-code').textContent = 'Xbox desconectado.';
  await refresh();
});

document.getElementById('open-steam').addEventListener('click', async function () {
  var response = await send({ type: 'OPEN_STEAM' });
  chrome.tabs.create({ url: response.url });
});

document.getElementById('sync').addEventListener('click', async function () {
  statusEl.textContent = 'Sincronizando…';
  var response = await send({ type: 'SYNC' });
  if (!response || !response.ok) {
    statusEl.replaceChildren();
    var error = document.createElement('span');
    error.className = 'warn';
    error.textContent = 'Error: ' + (response && response.error ? response.error : 'desconocido');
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
    reportPreview.textContent = 'No se pudo generar el diagnóstico.';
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
    meta.textContent = (item.type ? item.type + ' · ' : '') + item.sources;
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
    empty.textContent = 'Sin coincidencias';
    resultEl.appendChild(empty);
  } else {
    badges.forEach(function (badge, index) {
      if (index) resultEl.appendChild(document.createElement('br'));
      var chip = document.createElement('span');
      chip.className = badge.kind === 'owned' ? 'ok' : 'warn';
      chip.textContent = badge.kind === 'owned'
        ? 'ES TUYO EN ' + String(badge.source).toUpperCase()
        : 'LO TIENES EN GAME PASS';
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
