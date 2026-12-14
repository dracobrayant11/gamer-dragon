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

P1 | S1-S3,S5 | parent inline | done | Add `extension/lib/prime.js` with CSRF extraction, Luna GraphQL parsing, strict direct-entitlement filtering, scoped DNR Origin rewrite and tests. Risk: item 2 (session-based access). Commit: daf42ec + 2de66e9 (parser PASS; verifier found an errors-with-partial-data gap, fixed and rechecked PASS; verifier found a wrong `urlFilters` DNR condition, fixed and rechecked PASS).
P2 | S1-S4 | parent inline | done | Integrate Prime into background state, sync, health, activity, permissions, optional Luna host and scoped Origin rewrite; preserve last-known-good data. Risk: item 2 (session/permissions). Commit: a314b48 (54/54 tests, typecheck; verifier PASS after DNR correction).
P3 | S1,S2,S5 | parent inline | done | Add popup control, four-locale strings, README/privacy/listing docs and integration tests. Risk: none. Commit: 6ad60ab (56/56 tests, typecheck).
P4 | S1-S5 | parent inline | done | Run final suite, independent verification and native assessment; close with evidence and limitations. Risk: none. Commit: 6ad60ab (56/56 tests, typecheck, git diff --check; assess medium/not due; no publishing).

## Log

L1. User request verbatim: "habiamos dicho que amazon no cuenta como tienda, solo se reclaman los juegos, pero aun asi, se puede implementar??"
L2. User selected "Agregar como fuente de propiedad", then clarified the badge must behave exactly like the other stores and asked how the reference repo handles Prime Gaming. The reference was used only to understand read-vs-claim separation, regional Luna handling, CSRF, `isClaimed` tri-state and the Origin rewrite; no code was copied.
L3. User selected "Validar con sesión real". Validation used the shared browser profile at `https://luna.amazon.com/claims/home`; the user signed in personally. A synchronous read-only GraphQL probe returned `status:200`, `hasData:true`, `errors:0`, 10 items, 2 direct entitlements, signed-in Prime true and `isClaimed=true` on all 10 offers. The probe returned no titles, tokens or personal data. Regional Luna hosts and historical `orders` schema remain unvalidated and are out of scope for P1.
L4. Branch correction: P1 was first committed from main; the branch was deleted and recreated from a4c5188 on feature/reliability-i18n-collaboration, then the two P1 commits were cherry-picked as daf42ec and 2de66e9. The real branch point is a4c5188, not 4934c20; the header line remains as originally written and is clarified here. Independent P2 verification found one pre-existing DNR defect (`urlFilters` instead of `urlFilter`); the parent fixed it, added a regression assertion, and the bounded recheck passed. Real-browser DNR behavior remains unvalidated.
L5. P3 added the Prime control, status row, four-locale strings and privacy/listing docs. The popup requests Luna permission from the button click and sets `primeEnabled` without auto-syncing; the user must sign in on the opened Luna tab and then sync. Prime test suite: 56/56 pass, typecheck clean. No real unpacked-extension load or store review was performed.
L6. Final verification: 56/56 tests pass, `tsc --noEmit` clean, `git diff --check` clean. Native assessment over a4c5188: medium, reviewDue false, under_budget. P1 and P2 independent verifications PASS after bounded corrections (errors-with-partial-data fail closed; DNR `urlFilter` string). No push, PR, merge, version bump or store upload. Limitations: no unpacked-extension load, no real DNR/browser permission-dialog exercise, no regional Luna host validation; the authenticated observation in L3 was made by the user's own session and returned no personal data. The Luna browser tab used for validation was closed.
