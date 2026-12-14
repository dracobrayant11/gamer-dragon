(function (root) {
  // Bounded, scrubbed activity log. Only fixed event codes and enum values are
  // stored: titles, URLs, tokens, account ids and raw error text never enter.
  var MAX_EVENTS = 40;
  var CODES = [
    'sync_started', 'sync_completed', 'sync_failed',
    'store_ok', 'store_error', 'store_degraded',
    'login_started', 'login_completed', 'settings_changed'
  ];
  var SOURCES = ['epic', 'steam', 'gog', 'xbox', 'gamepass', 'prime', 'settings', 'sync'];
  var OUTCOMES = ['start', 'success', 'failure', 'fallback'];
  var CATEGORIES = ['auth', 'network', 'rate_limit', 'store_changed', 'fallback', 'permission', 'unknown'];

  function oneOf(value, allowed) {
    for (var i = 0; i < allowed.length; i++) if (allowed[i] === value) return value;
    return null;
  }

  function safeStatus(value) {
    var number = Number(value);
    return Number.isInteger(number) && number >= 100 && number <= 599 ? number : null;
  }

  function append(events, event, now) {
    var code = oneOf(event && event.code, CODES);
    if (!code) return Array.isArray(events) ? events.slice(-(MAX_EVENTS - 1)) : [];
    var entry = {
      at: new Date(typeof now === 'number' ? now : Date.now()).toISOString(),
      code: code,
      source: oneOf(event.source, SOURCES),
      outcome: oneOf(event.outcome, OUTCOMES),
      category: oneOf(event.category, CATEGORIES),
      httpStatus: safeStatus(event.httpStatus)
    };
    var current = Array.isArray(events) ? events.slice(-(MAX_EVENTS - 1)) : [];
    current.push(entry);
    return current;
  }

  function report(events, meta, limit) {
    var stored = Array.isArray(events) ? events : [];
    var count = Math.max(1, Math.min(MAX_EVENTS, Number(limit) || 20));
    var version = String((meta && meta.version) || '').replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32);
    var generated = Number(meta && meta.generatedAt);
    return {
      app: 'gamer-dragon',
      version: version || 'unknown',
      generatedAt: new Date(Number.isFinite(generated) ? generated : Date.now()).toISOString(),
      eventCount: stored.length,
      recentEvents: stored.slice(-count)
    };
  }

  function issueUrl(reportData, repository) {
    var target = String(repository || 'dracobrayant11/gamer-dragon').replace(/[^a-zA-Z0-9._/-]/g, '');
    var body = JSON.stringify(reportData, null, 2);
    return 'https://github.com/' + target + '/issues/new?labels=bug&template=bug_report.md' +
      '&title=' + encodeURIComponent('[Gamer Dragon] Diagnóstico') +
      '&body=' + encodeURIComponent(body);
  }

  root.GameLedgerActivity = { MAX_EVENTS: MAX_EVENTS, append: append, report: report, issueUrl: issueUrl };
})(globalThis);
