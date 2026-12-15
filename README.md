# gamer-dragon

Primer corte de un ledger local de juegos poseídos. Pincha Epic, no todavía Steam.

## Estado

- [x] OAuth del launcher (authorization code) con guardado local del refresh token
- [x] Biblioteca paginada vía `library-service` (bearer token, sin cookies de navegador)
- [x] Snapshot JSON atómico en `%APPDATA%\gamer-dragon`
- [x] Búsqueda local sobre el snapshot
- [ ] Steam (`GetOwnedGames`)
- [ ] Cruce "¿dónde lo tengo?" y normalización de títulos
- [ ] Servidor local y overlay/opción de navegador

## Uso

Requiere Node >= 22.18 (ejecuta `.ts` directamente; no hay paso de build).

```powershell
npm run login    # abre la URL de Epic, pegás el authorizationCode
npm run sync     # refresca el token y baja la biblioteca
npm run inspect  # lista el snapshot
npm run inspect "Hades"
```

`npm run typecheck` necesita `npm install` (solo para `tsc --noEmit`; no es obligatorio para ejecutar).

## Pruebas y empaquetado

```powershell
npm test
powershell -NoProfile -ExecutionPolicy Bypass -File ./package-extension.ps1
```

Las pruebas usan `node:test`, sin dependencias adicionales, y verifican normalización, manifests y empaquetado en copias temporales. Los ZIP de Chrome y Firefox incluyen `LICENSE` en la raíz y conservan el control que rechaza archivos de sesión o credenciales. El empaquetado real escribe en `releases/`; las pruebas no modifican esos archivos.

## Diseño

- `src/epic/auth.ts`: intercambio de código/refresh en `account-public-service-prod03.ol.epicgames.com`. El client ID/secret son los públicos del launcher (tomados de legendary). Si Epic pide aceptar nuevos términos, el error incluye el `continuationUrl`.
- `src/epic/library.ts`: `library-service.live.use1a.on.epicgames.com/library/api/public/items`, paginado por cursor, con detección de cursor repetido.
- `src/storage.ts`: escritura atómica (`.tmp` + `rename`). Si falla un sync, el snapshot anterior queda intacto.

## Verdades incómodas

Epic no publica API de biblioteca. Estos son servicios internos: pueden cambiar sin aviso (ya pasó con el host de cuentas y con el GraphQL). Por eso:

- Nunca se muestra "0 juegos" como si fuera éxito: un error aborta y deja el snapshot anterior.
- Los títulos se clasifican en `base` / `dlc` / `unknown` con reglas simples, no con un milagro.
- Los tokens se guardan en disco con permisos restrictivos y **nunca se imprimen**.

## Extensión de navegador (Chrome / Brave / Firefox)

Carpeta `extension/`. Código legible, **sin build ni minificado** (esto agiliza la revisión en AMO).

- Chrome/Brave: `chrome://extensions` → modo desarrollador → *Cargar sin empaquetar* → elegir `extension/`.
- Firefox: `about:debugging#/runtime/this-firefox` → *Cargar complemento temporal* → `extension/manifest.firefox.json`.

Flujo: popup → *Conectar Epic* o *Conectar GOG* → se abre el login → un content script captura el código del redirect → el background lo canjea con la tienda y sincroniza. La pestaña se reemplaza por `done.html` ("Datos cargados, ya podés cerrar esta ventana") para no mostrar el JSON crudo de Epic. No hay backend local ni servidor.

Fuentes conectables:
- **Epic**: OAuth del launcher + `library-service`.
- **Steam**: modo simple con la sesión web (`store.steampowered.com/dynamicstore/userdata/` → `rgOwnedApps`, se casa por AppID). Sin API key. El modo avanzado con Web API key queda como opción para resolver nombres en otras tiendas.
- **GOG**: modo simple con la sesión web (`embed.gog.com/account/getFilteredProducts`), sin OAuth. El botón *Conectar GOG* queda como alternativa con OAuth público del Galaxy client.
- **Game Pass**: catálogo público (`catalog.gamepass.com` + `displaycatalog.mp.microsoft.com`), requiere activar *Game Pass*. El alcance actual es **sólo PC**: el selector ofrece *PC* y *EA Play*. El catálogo de consola se quitó porque el cartel no distingue plataforma y generaba confusión; EA Play sigue siendo explícito porque no todos los planes lo cubren.
- **Eneba**: no expone biblioteca; solo avisa si ya lo tenés en otra tienda.
- **Amazon Luna (Prime Gaming)**: fuente de lectura. Usa tu sesión de Amazon para ver entitlements directos; reclama cero juegos y no canjea claves. `ES TUYO EN AMAZON LUNA` aparece solo si Amazon reporta `isClaimed: true` **y** `isDirectEntitlement: true`. Un juego reclamado para otra tienda queda como diagnóstico (`reclamos externos`), nunca como propiedad. El host de Luna es opcional y se pide al conectar **Amazon Luna**; ese mismo nombre se usa en el estado del popup, en Configuración y en los carteles. En `luna.amazon.com/claims/*` se inyectan carteles sobre los títulos que coinciden con las bibliotecas verificadas, buscando coincidencia canónica en el texto sin depender del HTML interno de Amazon.

Carteles: `ES TUYO EN <TIENDA>` solo con entitlement autenticado y vigente (Xbox usa `validityType: Valid`). `LO TIENES EN GAME PASS` es acceso, no propiedad. Un juego puede mostrar varios carteles simultáneos. Los títulos se comparan por igualdad exacta después de quitar acentos, descriptores de edición en varios idiomas, artículos iniciales, números romanos finales, apóstrofos de poseído y año; en las fichas se prueban tanto el `<h1>` localizado como el slug en inglés (`marvels-spider-man-remastered`). Nunca se infiere propiedad de una secuela o de un título parecido: no se usa matching difuso. No existe el cartel de "disponible".

### Salud por tienda

El popup muestra, junto a cada fuente, `actualizado`, `desactualizado`, `datos alternativos`, `sin conexión`, `reconectá`, `con error` o `sin verificar`. La biblioteca verificada anteriormente se conserva: un fallo aislado de red no borra los datos ni muestra una alarma. La salud pasa a `sin conexión` recién después de dos fallos de red consecutivos; un error de autenticación se marca enseguida para pedir reconexión. Epic con historial de pedidos y biblioteca de respaldo se muestra como `datos alternativos`. Los carteles de propiedad siguen dependiendo solo de entitlements verificados, nunca de este estado.

### Idiomas

La extensión usa mensajes nativos del navegador con `default_locale: "es"` e incluye catálogos para **español, inglés, francés, alemán, portugués brasileño, portugués de Portugal, chino simplificado, chino tradicional, japonés y coreano** (`_locales/{es,en,fr,de,pt_BR,pt_PT,zh_CN,zh_TW,ja,ko}/messages.json`). El popup tiene dos pestañas, **Inicio** y **Configuración**; en la segunda se conectan las sesiones y se elige el idioma con banderas. La preferencia se guarda en `chrome.storage.local` (`uiLocale`) y `lib/messages.js`, generado por `scripts/generate-messages.js`, la aplica también a los content scripts. Los catálogos tienen las mismas 67 claves y los mismos placeholders `$1`, y los carteles siguen distinguiendo propiedad de acceso por suscripción.

### Reportar problema

El popup incluye un botón **Reportar problema**. Genera una vista previa con metadatos fijos (versión, fecha, cantidad de eventos y hasta 20 eventos recientes) y abre un issue de GitHub recién cuando el usuario lo confirma. El registro interno se limita a 40 eventos con códigos fijos, fecha, tienda, resultado y categoría de error; nunca incluye títulos, tokens, códigos OAuth, URLs de retorno, identificadores de cuenta ni mensajes de error originales. No hay envío automático ni analítica.

Publicación: Chrome Web Store tiene fee único de US$5 y cuentas nuevas con 2 slots; AMO es gratis pero revisa el código; Brave usa el store de Chrome. Pedimos `host_permissions` específicas para inyectar los carteles, nunca `<all_urls>`. Las APIs de Epic, Steam, GOG, Microsoft y Game Pass están en `optional_host_permissions`: se solicitan con un clic del usuario al conectar cada tienda o antes de sincronizar, y se pueden revocar desde el navegador. Si falta un permiso, esa tienda se marca `permiso requerido` y se conservan los datos verificados anteriores.

## Donaciones (opcional)

La extensión es y seguirá siendo gratis. Hay un botón discreto en el popup que dice: *"¿Te ahorró una compra? Ayudame a seguir actualizándolo y sumando tiendas"*, con link de PayPal y su QR (`extension/donate-qr.png`). No desbloquea funciones ni muestra propaganda.

```text
https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL
```

Declarado también en `STORE_LISTING.md` para el listing de Chrome Web Store y AMO.

No afiliado a Epic Games ni a Microsoft.

## Colaboración

Las contribuciones son bienvenidas. Leé `CONTRIBUTING.md` antes de abrir un pull request: incluye carga sin build, pruebas, reglas de traducción y el límite de no agregar reclamos automáticos ni tiendas sin aprobación. `CODE_OF_CONDUCT.md` describe la convivencia, y las plantillas en `.github/` cubren reportes y pull requests.
