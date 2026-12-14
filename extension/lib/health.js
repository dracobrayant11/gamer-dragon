(function (root) {
  // Pure health model. It classifies errors and keeps the last successful
  // timestamp so the extension can keep showing a previously verified library
  // while a store is temporarily failing.
  var FRESH_MS = 24 * 60 * 60 * 1000;
  var NETWORK_RETRY_BUDGET = 2;
  var OTHER_RETRY_BUDGET = 3;

  function categorize(error) {
    var value = String(error && error.message ? error.message : error || '');
    var lower = value.toLowerCase();
    if (/\b401\b|\b403\b|sesi[oó]n|inici[aá] sesi[oó]n|credencial|conect[aá] tu cuenta|no hay autorizaci[oó]n|expir[oó]|oauth|acceso denegado/.test(lower)) return 'auth';
    if (/\b429\b|rate limit|too many requests|demasiadas solicitudes/.test(lower)) return 'rate_limit';
    if (/fetch failed|network|enotfound|econn|etimedout|socket|timeout|sin conexi[oó]n|\b50[0-9]\b/.test(lower)) return 'network';
    if (/formato inesperado|sin records|sin t[ií]tulos|cursor repetido|no disponible|respuesta sin tokens|inv[aá]lida|invalida|captcha/.test(lower)) return 'store_changed';
    return 'unknown';
  }

  function level(record, now) {
    if (!record || (!record.lastAttemptAt && !record.lastSuccessAt)) return 'unknown';
    var current = typeof now === 'number' ? now : Date.now();
    if (record.lastCategory === 'permission' && record.consecutiveFailures > 0) return 'permission_required';
    if (record.lastCategory === 'auth' && record.consecutiveFailures > 0) return 'auth_required';
    if (record.lastCategory === 'fallback' && record.lastSuccessAt) return 'degraded';
    if (record.consecutiveFailures >= NETWORK_RETRY_BUDGET && record.lastCategory === 'network') return 'offline';
    if (record.consecutiveFailures >= OTHER_RETRY_BUDGET) return 'error';
    if (!record.lastSuccessAt) return 'unknown';
    return current - record.lastSuccessAt > FRESH_MS ? 'stale' : 'fresh';
  }

  function update(previous, result, now) {
    var current = typeof now === 'number' ? now : Date.now();
    var ok = !!(result && result.ok);
    var category = result && result.category ? result.category : (ok ? null : categorize(result && result.error));
    var next = {
      lastAttemptAt: current,
      lastSuccessAt: ok ? current : (previous && previous.lastSuccessAt) || null,
      lastErrorAt: ok ? (previous && previous.lastErrorAt) || null : current,
      lastCategory: category,
      consecutiveFailures: ok ? 0 : ((previous && previous.consecutiveFailures) || 0) + 1
    };
    next.state = level(next, current);
    return next;
  }

  root.GameLedgerHealth = { categorize: categorize, level: level, update: update, FRESH_MS: FRESH_MS };
})(globalThis);
