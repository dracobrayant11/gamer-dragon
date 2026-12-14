# Contributing to Gamer Dragon

Thanks for helping. Gamer Dragon informs game ownership; it does not claim games or automate checkout. Keep that boundary.

## Ground rules

- The extension stays readable, unminified JavaScript with no build step.
- Do not add automatic claiming, key redemption, store checkout or synthetic clicks.
- Do not add a new store without an explicit maintainer decision.
- Keep ownership strictly verified. Never infer ownership from a similar title.
- Keep `LO TIENES EN GAME PASS` distinct from `ES TUYO`.
- MPL-2.0 applies. Do not copy GPL code or assets from other projects; implement ideas independently.
- Never commit tokens, sessions, auth codes or personal data. The packager rejects credential-like filenames.

## Local setup

Requires Node 22.18 or newer.

```powershell
npm test
npm run typecheck
```

Load the extension without a build:

- Chrome/Brave: `chrome://extensions`, Developer mode, *Load unpacked*, choose `extension/`.
- Firefox: `about:debugging#/runtime/this-firefox`, *Load Temporary Add-on*, choose `extension/manifest.firefox.json`.

To build store ZIPs:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ./package-extension.ps1
```

Both ZIPs must include `LICENSE` at the root.

## Translations

Locales live in `extension/_locales/<locale>/messages.json`. We ship `es`, `en`, `ja`, `zh_CN` and `pt_BR`; `es` is the default.

1. Copy the key set from `es/messages.json`; do not add or remove keys in a single locale.
2. Keep `$1`, `$2` placeholders identical across all catalogs.
3. Preserve the ownership/subscription distinction:
   - `badgeOwned`: authenticated ownership on a named store.
   - `badgeGamePass`: access through a subscription, not ownership.
   - `finePrint`: keep both meanings explicit.
4. Run `npm test`; the i18n suite checks key parity, placeholder parity and message-key wiring.
5. Keep existing fallbacks in JavaScript aligned when adding a dynamic string.

A good translation is natural, short enough for a 320 px popup, and never claims ownership when the original does not.

## Tests and changes

- Add a regression test with every behavior change. Use `node:test`; no new dependency is needed for extension tests.
- A test must cover the public behavior, not internal storage shape.
- Failed syncs must keep the last verified library and must not advance `lastSync`.
- Rotated refresh tokens must be persisted before library requests.
- Diagnostics must remain bounded and scrubbed: no titles, tokens, codes, URLs, account ids or raw error text.
- Update README, privacy copies and store listing text when behavior or permissions change.

## Pull requests

- One behavior per pull request, with its tests and docs.
- Keep commits reviewable; do not bump the published version in a feature commit.
- Describe what you verified: `npm test`, `npm run typecheck`, and the browser you loaded the extension in.
- If a native review is required, resolve it before requesting publishing.

See `.github/ISSUE_TEMPLATE/bug_report.md` for problem reports and `CODE_OF_CONDUCT.md` for community expectations.
