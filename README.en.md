<p align="center">
  <img src="logo-dragon-6.svg" width="104" alt="GAMER DRAGON logo">
</p>

<h1 align="center">GAMER DRAGON</h1>

<p align="center"><b>DO YOU ALREADY OWN IT?</b></p>

<p align="center">
  The question you should ask <b>before</b> you pay.<br>
  GAMER DRAGON answers it in one second, right inside the store.
</p>

<p align="center">
  <a href="README.md">Español</a> · <b>English</b>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/gamer-dragon-%E2%80%94-%C2%BFya-lo-tie/ipnlmgjkoebfjgmghcpljcmndjlnooho">Chrome / Brave</a> ·
  <a href="https://addons.mozilla.org/firefox/addon/gamerdragon-ya-lo-tienes/">Firefox</a> ·
  Version <b>0.2.9</b> · Free, no ads, no in-app purchases
</p>

---

## The problem

You buy across five different stores and your library ends up scattered between Steam, Epic, GOG, Xbox
and Amazon. A sale comes along, the price is tempting… and you have no idea whether you already own
that game in one of your accounts.

- ❌ You open Steam to check… then Epic, then GOG, then your email receipts.
- ❌ Wishlists never tell you what you already bought somewhere else.
- ❌ Game Pass has thousands of games and you can't tell which ones were already in your library.

## The solution

Open any game's page and GAMER DRAGON answers **right there**, next to the title:

| Badge | Meaning |
| --- | --- |
| **YOU OWN IT ON STEAM** / **EPIC** / **GOG** / **XBOX** / **AMAZON LUNA** | Verified ownership: the store confirmed the game is in **your** account |
| **IT'S IN GAME PASS** | Subscription access, **not** ownership |
| *(no badge)* | No data for that store, or the title doesn't match exactly |

- One game can carry **several badges at once** (for example: `YOU OWN IT ON STEAM` + `IT'S IN GAME PASS`).
- There is **no** "available" badge and no buying advice: you either own it or it's in Game Pass.
- Sync once and you're done: the extension refreshes your libraries every time you open a store page
  or start the browser.
- The popup has two tabs: **Home** (per-library status, sync and search) and
  **Settings** (sessions, language, preferences and issue report).

## Screenshots

### On the store

| Steam | Epic Games Store |
| --- | --- |
| ![GAMER DRAGON badges on a Steam page](docs/screenshots/store-steam.jpg) | ![YOU OWN IT ON EPIC badge on Epic Games Store](docs/screenshots/store-epic.jpg) |

### The popup

| Home | Settings | Languages |
| --- | --- | --- |
| ![GAMER DRAGON popup, Home tab](docs/screenshots/popup-inicio.png) | ![GAMER DRAGON popup, Settings tab](docs/screenshots/popup-config.png) | ![Language picker with flags](docs/screenshots/popup-idiomas.png) |

## Why you can trust it

A wrong "YOU OWN IT" badge is worse than no badge at all. That's why GAMER DRAGON is **deliberately
conservative**:

- **Authenticated data only**: ownership comes from each store's real session. No session, no badge.
- **Strict matching**: accents, leading articles (*The*, *El*), edition descriptors in Spanish,
  Portuguese, French, Italian and German (*Remastered*, *Definitive Edition*…), possessive apostrophes
  and trailing Roman numerals (`II` = `2`) are stripped — nothing else.
- **Zero guessing**: ownership is never inferred from a similar title, a sequel or a remaster of a
  different game. There is no fuzzy matching.
- **Game Pass is access, not ownership**: that's why the badge is blue and says "IT'S IN", never "YOU OWN".
- **Amazon Luna / Prime Gaming is read-only**: the extension **does not claim** games or redeem keys; it
  only warns when Amazon reports `isClaimed: true` and `isDirectEntitlement: true` on your account.
- On a store page both the localized title and the English slug are tried
  (`marvels-spider-man-remastered`).

## Supported stores

| Store | How it connects | Badge shown |
| --- | --- | --- |
| **Steam** | Web session (no API key) | `YOU OWN IT ON STEAM` |
| **Epic Games Store** | OAuth, one time | `YOU OWN IT ON EPIC` |
| **GOG** | Web session (alternative: Galaxy OAuth) | `YOU OWN IT ON GOG` |
| **Xbox / Microsoft Store** | Microsoft device code | `YOU OWN IT ON XBOX` |
| **Game Pass** (PC and EA Play) | Public catalog, optional | `IT'S IN GAME PASS` |
| **Amazon Luna / Prime Gaming** | Amazon session, **read-only** | `YOU OWN IT ON AMAZON LUNA` |
| **Eneba** | Exposes no library | Warns if you already own it elsewhere |

Every store's permission is **optional** and requested when you connect it from the popup. If a
permission is missing, that store is marked `permission required` and previously verified data is
kept.

## Languages

Ten languages, each with a flag in the popup picker: **Spanish, English, French, German, Portuguese
(Brazil), Portuguese (Portugal), Simplified Chinese, Traditional Chinese, Japanese and Korean**.
It follows the browser language by default and the choice is stored on your device.

## What's new in 0.2.9

- **Unconnected stores are visible now**: the popup shows a *N of 5 stores connected · missing: …*
  summary with a traffic-light dot per store and a **Connect** button that jumps straight to
  Settings. On store pages, a quiet *Unverified: Epic, …* line explains why a badge may be
  missing — silence is never mistaken for "you don't own it".
- **Epic syncs your real library**: it reads the games you actually own (claims, gifts and
  promotions included), not just the paid purchases in your order history. Free games you claimed
  on Epic now show up in your badges.
- Fixed: Amazon Luna always appeared as "not connected" even with Prime enabled.
- **Real automatic sync**: opening a store page or starting the browser refreshes data when it is
  older than 15 minutes (throttled so failed calls aren't repeated).
- **One-call search**, a **flag language picker** and a popup split into **Home** / **Settings**.
- **Badges on Amazon Luna claim pages** and **Game Pass scoped to PC and EA Play**.

Full history: [RELEASE_NOTES.md](RELEASE_NOTES.md).

## Install

**Official stores**

- Chrome / Brave: [Chrome Web Store](https://chromewebstore.google.com/detail/gamer-dragon-%E2%80%94-%C2%BFya-lo-tie/ipnlmgjkoebfjgmghcpljcmndjlnooho)
- Firefox: [Firefox Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/gamerdragon-ya-lo-tienes/)

**From source (development)** — no build, no minification: what you read is what runs.

- Chrome/Brave: `chrome://extensions` → Developer mode → *Load unpacked* → the `extension/` folder.
- Firefox: `about:debugging#/runtime/this-firefox` → *Load Temporary Add-on* → `extension/manifest.firefox.json`.

## Privacy

- **No backend of our own**: requests go straight from your browser to the stores you connected.
- Tokens and libraries stay in `chrome.storage.local`; they are never sent to any server of ours.
- No analytics, no browsing history, no data sales.
- Privacy policy: <https://rainbow-sopapillas-6eeded.netlify.app>
- Permissions: `storage`, `alarms`, `scripting` and one scoped `declarativeNetRequest` rule for the
  Amazon Luna lookup. Store hosts are `optional_host_permissions`, requested with one click.

## Did it save you a purchase? Support it

GAMER DRAGON is free and will stay free: no accounts, no paid features, no ads. The support button in
the popup is **optional** and does exactly one thing: pay for hosting, domains and more stores and
languages.

<https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL>

## Development

Readable JavaScript, **no build, no bundler, no minification** (this speeds up AMO review).

```powershell
npm test                                   # node:test, no dependencies
powershell -NoProfile -ExecutionPolicy Bypass -File ./package-extension.ps1   # ZIPs in releases/
```

Tests cover strict normalization, manifests, packaging, permissions and the sync flow. Chrome and
Firefox ZIPs include `LICENSE` at the root and reject session files or credentials.

Visual previews: `mockup.html` (badges), `popup-shot.html` (popup), `logos.html` (logos).

### Local ledger (CLI, `src/`)

The original Node ≥ 22.18 project that pulls your Epic library into a JSON snapshot:

```powershell
npm run login     # opens Epic login, you paste the authorizationCode
npm run sync      # refreshes the token and downloads the library
npm run inspect "Hades"
```

## Disclaimer

Independent project. **Not** affiliated with or endorsed by Valve, Epic Games, GOG, Microsoft, Xbox or
Amazon. The public client identifiers in the code are the ones those companies publish for their own
desktop clients and are only used to query their services.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request: it covers build-less loading,
tests, translation rules and the rule against adding automatic claims or stores without approval.
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) describes the expected conduct.
