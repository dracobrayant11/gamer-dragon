Objective: Add Amazon Luna/Prime Gaming as a read-only, strictly verified ownership source in Gamer Dragon.
Branch: feature/prime-gaming-ownership; delivery strategy: ask-on-risk; forecast: 900-1,400 authored changed lines. Test runner: `npm test` (`node --test`) and `npm run typecheck`.
Baseline: main at 4934c20126c85a2f1759897375e2299c90b59566; the prior reliability/i18n feature is on its own branch and untouched here.

## Specs

S1. User decision verbatim: "Agregar como fuente de propiedad". Prime Gaming is a source of authenticated ownership, not a claim engine.
S2. User decision verbatim: "no cambia la funcion, lo  mismo que en las otras pag" — the badge keeps the same meaning as other stores: `ES TUYO EN AMAZON` only with verified Amazon entitlement, never from a claim alone.
S3. User clarification verbatim: "en si, el proyecto que te pedi revisar fue mas que todo por como se manejo ese proyecto, no pretendo copiar su funcion ni mucho menos" — the reference repo is for engineering lessons only; no claiming, key redemption, checkout or GPL code copying.
S4. User decision verbatim: "Validar con sesión real" — validation was completed in the shared browser with the user's own Amazon session. Observed: `HTTP 200`, `currentUser.isSignedIn: true`, `currentUser.isAmazonPrime: true`, 10 offers, `isClaimed=true` on 10, 2 direct Amazon entitlements. No credential, token, title or personal data was stored or displayed.
S5. Preserve MPL-2.0, readable no-build JavaScript, version 0.2.6, strict title normalization, ownership vs Game Pass distinction, optional host permissions, bounded scrubbed activity, and all four locales (`es`, `en`, `ja`, `zh_CN`).

## Tasks

P1 | S1-S3,S5 | parent inline | pending | Add `extension/lib/prime.js` with CSRF extraction, Luna GraphQL parsing and strict direct-entitlement filtering; add focused RED/GREEN tests. Risk: item 2 (session-based access). Commit: pending.
P2 | S1-S4 | parent inline | pending | Integrate Prime into background state, sync, health, activity, permissions, optional Luna host and scoped Origin rewrite; preserve last-known-good data. Risk: item 2 (session/permissions). Commit: pending.
P3 | S1,S2,S5 | parent inline | pending | Add popup control, four-locale strings, README/privacy/listing docs and integration tests. Risk: none. Commit: pending.
P4 | S1-S5 | parent inline | pending | Run final suite, independent verification and native assessment; close with evidence and limitations. Risk: none. Commit: pending.

## Log

L1. User request verbatim: "habiamos dicho que amazon no cuenta como tienda, solo se reclaman los juegos, pero aun asi, se puede implementar??"
L2. User selected "Agregar como fuente de propiedad", then clarified the badge must behave exactly like the other stores and asked how the reference repo handles Prime Gaming. The reference was used only to understand read-vs-claim separation, regional Luna handling, CSRF, `isClaimed` tri-state and the Origin rewrite; no code was copied.
L3. User selected "Validar con sesión real". Validation used the shared browser profile at `https://luna.amazon.com/claims/home`; the user signed in personally. A synchronous read-only GraphQL probe returned `status:200`, `hasData:true`, `errors:0`, 10 items, 2 direct entitlements, signed-in Prime true and `isClaimed=true` on all 10 offers. The probe returned no titles, tokens or personal data. Regional Luna hosts and historical `orders` schema remain unvalidated and are out of scope for P1.
