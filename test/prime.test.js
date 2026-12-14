import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync('extension/lib/prime.js', 'utf8');
const context = {};
vm.runInNewContext(source, context);
const prime = context.GameLedgerPrime;

test('CSRF extraction accepts both attribute orders and never returns other inputs', () => {
  assert.equal(prime.extractCsrf('<input name="csrf-key" value="abc123">'), 'abc123');
  assert.equal(prime.extractCsrf('<input value="abc123" name="csrf-key" />'), 'abc123');
  assert.equal(prime.extractCsrf('<input name="other" value="abc123">'), null);
  assert.equal(prime.extractCsrf(''), null);
});

test('parseLookup keeps tri-state claim values and strict session flags', () => {
  const payload = {
    data: {
      currentUser: { isSignedIn: true, isAmazonPrime: true },
      games: { items: [
        { assets: { title: 'Owned Game' }, isDirectEntitlement: true,
          offers: [{ offerSelfConnection: { eligibility: { isClaimed: true } } }] },
        { assets: { title: 'External Claim' }, isDirectEntitlement: false,
          offers: [{ offerSelfConnection: { eligibility: { isClaimed: true } } }] },
        { assets: { title: 'Unknown Game' }, isDirectEntitlement: true,
          offers: [{ offerSelfConnection: { eligibility: { isClaimed: null } } }] }
      ] }
    }
  };
  const parsed = prime.parseLookup(payload);
  assert.equal(parsed.signedIn, true);
  assert.equal(parsed.prime, true);
  assert.deepEqual([...parsed.entries].map((entry) => entry.claimed), [true, true, null]);
  assert.equal(prime.externalClaimCount(parsed), 1);
  assert.equal(prime.unknownCount(parsed), 1);
});

test('ownedTitles requires both a claim and a direct Amazon entitlement', () => {
  const parsed = prime.parseLookup({
    data: { games: { items: [
      { assets: { title: 'Owned Game' }, isDirectEntitlement: true,
        offers: [{ offerSelfConnection: { eligibility: { isClaimed: true } } }] },
      { assets: { title: 'External Claim' }, isDirectEntitlement: false,
        offers: [{ offerSelfConnection: { eligibility: { isClaimed: true } } }] },
      { assets: { title: 'Unclaimed' }, isDirectEntitlement: true,
        offers: [{ offerSelfConnection: { eligibility: { isClaimed: false } } }] }
    ] } }
  });
  assert.deepEqual([...prime.ownedTitles(parsed)], ['Owned Game']);
});

test('malformed payloads produce an empty unknown lookup', () => {
  for (const payload of [null, {}, { data: {} }, { data: { games: {} } }]) {
    const parsed = prime.parseLookup(payload);
    assert.equal(parsed.signedIn, false);
    assert.equal(parsed.prime, false);
    assert.deepEqual([...parsed.entries], []);
    assert.deepEqual([...prime.ownedTitles(parsed)], []);
  }
});

test('fetchLookup uses the user session and a scoped Origin rule', async () => {
  const calls = [];
  const ctx = {
    chrome: {
      declarativeNetRequest: {
        updateSessionRules: async (options) => { calls.push(['dnr', options]); }
      }
    }
  };
  vm.runInNewContext(source, ctx);
  const api = ctx.GameLedgerPrime;
  const payload = { data: { currentUser: { isSignedIn: true, isAmazonPrime: true }, games: { items: [] } } };
  const fetchImpl = async (url, options) => {
    calls.push(['fetch', url, options]);
    if (url === api.CLAIMS_URL) return { text: async () => '<input name="csrf-key" value="abc123">' };
    return { ok: true, status: 200, json: async () => payload };
  };

  const lookup = await api.fetchLookup(fetchImpl);
  assert.equal(lookup.signedIn, true);
  const dnr = calls.find((entry) => entry[0] === 'dnr')[1];
  const rule = dnr.addRules[0];
  assert.equal(rule.action.type, 'modifyHeaders');
  assert.deepEqual([...rule.action.requestHeaders].map((header) => ({ ...header })), [{ header: 'Origin', operation: 'set', value: api.ORIGIN }]);
  assert.equal(rule.condition.urlFilter, 'https://luna.amazon.com/graphql*');
  assert.equal(rule.condition.urlFilters, undefined);
  const graphql = calls.find((entry) => entry[1] === api.GRAPHQL_URL);
  assert.equal(graphql[2].credentials, 'include');
  assert.equal(graphql[2].headers['csrf-token'], 'abc123');
  assert.equal(JSON.stringify(lookup).includes('abc123'), false);
});

test('fetchLookup fails closed without CSRF or a DNR API', async () => {
  const bareContext = {};
  vm.runInNewContext(source, bareContext);
  const api = bareContext.GameLedgerPrime;
  const noCsrf = async () => ({ text: async () => '<html></html>' });
  await assert.rejects(api.fetchLookup(noCsrf), /csrf/i);

  const withCsrf = async (url) => url === api.CLAIMS_URL
    ? { text: async () => '<input name="csrf-key" value="abc">' }
    : { ok: true, json: async () => ({}) };
  await assert.rejects(api.fetchLookup(withCsrf), /declarativeNetRequest|Origin/i);
});

test('GraphQL errors with partial data fail closed', () => {
  const parsed = prime.parseLookup({
    errors: [{ message: 'partial failure' }],
    data: { currentUser: { isSignedIn: true }, games: { items: [
      { assets: { title: 'Partial' }, isDirectEntitlement: true,
        offers: [{ offerSelfConnection: { eligibility: { isClaimed: true } } }] }
    ] } }
  });
  assert.equal(parsed.signedIn, false);
  assert.deepEqual([...prime.ownedTitles(parsed)], []);
});

test('GraphQL query asks for claim state and direct entitlement', () => {
  assert.match(prime.QUERY, /PrimeFreeGames/);
  assert.match(prime.QUERY, /isDirectEntitlement/);
  assert.match(prime.QUERY, /isClaimed/);
  assert.equal(prime.GRAPHQL_URL, 'https://luna.amazon.com/graphql');
});
