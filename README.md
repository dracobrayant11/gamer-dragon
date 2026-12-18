<p align="center">
  <img src="logo-dragon-6.svg" width="104" alt="Logo de GAMER DRAGON">
</p>

<h1 align="center">GAMER DRAGON</h1>

<p align="center"><b>¿YA LO TIENES?</b></p>

<p align="center">
  La pregunta que deberías hacerte <b>antes</b> de pagar.<br>
  GAMER DRAGON te la contesta en un segundo, dentro de la propia tienda.
</p>

<p align="center">
  <b>Español</b> · <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/gamer-dragon-%E2%80%94-%C2%BFya-lo-tie/ipnlmgjkoebfjgmghcpljcmndjlnooho">Chrome / Brave</a> ·
  <a href="https://addons.mozilla.org/firefox/addon/gamerdragon-ya-lo-tienes/">Firefox</a> ·
  Versión <b>0.2.9</b> · Gratis, sin publicidad ni compras
</p>

---

## El problema

Comprás en cinco tiendas distintas y tu biblioteca queda repartida entre Steam, Epic, GOG, Xbox y
Amazon. Llega una oferta, el precio te tienta… y no tenés ni la más mínima idea de si ese juego ya
está en alguna de tus cuentas.

- ❌ Abrís la tienda de Steam para ver si ya lo tenés… y después abrís Epic, y después GOG.
- ❌ Las listas de deseados no te dicen qué ya compraste en otro lado.
- ❌ Game Pass tiene miles de juegos y no sabés cuáles ya estaban en tu biblioteca.

## La solución

Entrás a la ficha de cualquier juego y GAMER DRAGON responde **ahí mismo**, al lado del título:

| Cartel | Significado |
| --- | --- |
| **ES TUYO EN STEAM** / **EN EPIC** / **EN GOG** / **EN XBOX** / **EN AMAZON LUNA** | Propiedad verificada: la tienda confirmó que ese juego está en **tu** cuenta |
| **LO TIENES EN GAME PASS** | Acceso por suscripción, **no** propiedad |
| *(sin cartel)* | No hay datos de esa tienda, o el título no coincide exactamente |

- Un juego puede llevar **varios carteles a la vez** (por ejemplo: `ES TUYO EN STEAM` + `LO TIENES EN GAME PASS`).
- **No existe** el cartel de "disponible" ni consejos de compra: o es tuyo, o está en Game Pass.
- Sincronizás una vez y listo: la extensión actualiza sola tus bibliotecas cada vez que abrís una ficha
  o arrancás el navegador.
- El popup tiene dos pestañas: **Inicio** (estado de cada biblioteca, sincronización y buscador) y
  **Configuración** (sesiones, idioma, preferencias y reporte de problemas).

## Capturas

### En la tienda

| Steam | Epic Games Store |
| --- | --- |
| ![Carteles de GAMER DRAGON en la ficha de Steam](docs/screenshots/store-steam.jpg) | ![Cartel ES TUYO EN EPIC en Epic Games Store](docs/screenshots/store-epic.jpg) |

### El popup

| Inicio | Configuración | Idiomas |
| --- | --- | --- |
| ![Popup GAMER DRAGON, pestaña Inicio](docs/screenshots/popup-inicio.png) | ![Popup GAMER DRAGON, pestaña Configuración](docs/screenshots/popup-config.png) | ![Selector de idioma con banderas](docs/screenshots/popup-idiomas.png) |

## Por qué podés creerle

Un cartel de "ES TUYO" que no es cierto es peor que no tener cartel. Por eso GAMER DRAGON es
**conservador a propósito**:

- **Solo datos autenticados**: la propiedad sale de la sesión real de cada tienda. Si no hay sesión,
  no hay cartel.
- **Comparación estricta**: se ignoran acentos, artículos iniciales (*The*, *El*), descriptores de
  edición en español, portugués, francés, italiano y alemán (*Remasterizado*, *Edición Definitiva*…),
  apóstrofos de poseído y números romanos finales (`II` = `2`).
- **Cero adivinanzas**: nunca se infiere propiedad por un título parecido, una secuela o un remaster
  de otro juego. No hay matching difuso.
- **Game Pass es acceso, no propiedad**: por eso el cartel es azul y dice "LO TIENES", nunca "ES TUYO".
- **Amazon Luna / Prime Gaming es solo lectura**: la extensión **no reclama** juegos ni canjea claves;
  solo avisa cuando Amazon reporta `isClaimed: true` e `isDirectEntitlement: true` en tu cuenta.
- En las fichas se prueba tanto el título localizado como el slug en inglés
  (`marvels-spider-man-remastered`).

## Tiendas soportadas

| Tienda | Cómo se conecta | Cartel que muestra |
| --- | --- | --- |
| **Steam** | Sesión web (sin API key) | `ES TUYO EN STEAM` |
| **Epic Games Store** | OAuth, una sola vez | `ES TUYO EN EPIC` |
| **GOG** | Sesión web (alternativa: OAuth de Galaxy) | `ES TUYO EN GOG` |
| **Xbox / Microsoft Store** | Código de dispositivo de Microsoft | `ES TUYO EN XBOX` |
| **Game Pass** (PC y EA Play) | Catálogo público, opcional | `LO TIENES EN GAME PASS` |
| **Amazon Luna / Prime Gaming** | Sesión de Amazon, **solo lectura** | `ES TUYO EN AMAZON LUNA` |
| **Eneba** | No expone biblioteca | Avisa si ya lo tenés en otra tienda |

Los permisos de cada tienda son **opcionales** y se piden al conectarla desde el popup. Si falta un
permiso, esa tienda se marca `permiso requerido` y los datos verificados anteriores se conservan.

## Idiomas

Diez idiomas, con bandera en el selector del popup: **español, inglés, francés, alemán, portugués
(Brasil), portugués (Portugal), chino simplificado, chino tradicional, japonés y coreano**.
Por defecto sigue al idioma del navegador y la preferencia se guarda en tu equipo.

## Qué hay de nuevo en 0.2.9

- **Tiendas sin verificar a la vista**: el popup muestra un resumen *N de 5 tiendas conectadas ·
  faltan: …* con puntos de semáforo por tienda y botón **Conectar** que lleva directo a
  Configuración. En las fichas, una línea discreta *Sin verificar: Epic, …* explica por qué un
  cartel puede faltar — el silencio ya no se confunde con «no es tuyo».
- **Epic sincroniza tu biblioteca real**: se leen los juegos que poseés (claims, regalos y
  promociones incluidos), no sólo las compras pagadas del historial. Los juegos gratis reclamados
  en Epic ahora aparecen en tus carteles.
- Corregido: Amazon Luna siempre aparecía como «no conectado» aunque tuvieras Prime activo.
- **Sincronización automática real**: al abrir una ficha o al iniciar el navegador, si los datos
  tienen más de 15 minutos se actualizan solos (con throttling para no repetir llamadas fallidas).
- **Buscador con una sola llamada**, **selector de idioma con banderas** y popup dividido en
  **Inicio** / **Configuración**.
- **Carteles en las páginas de canje de Amazon Luna** y **Game Pass limitado a PC y EA Play**.

Historial completo: [RELEASE_NOTES.md](RELEASE_NOTES.md).

## Instalación

**Tiendas oficiales**

- Chrome / Brave: [Chrome Web Store](https://chromewebstore.google.com/detail/gamer-dragon-%E2%80%94-%C2%BFya-lo-tie/ipnlmgjkoebfjgmghcpljcmndjlnooho)
- Firefox: [Firefox Add-ons (AMO)](https://addons.mozilla.org/firefox/addon/gamerdragon-ya-lo-tienes/)

**Desde el código (desarrollo)** — no hay build ni minificado: el código que ves es el código que corre.

- Chrome/Brave: `chrome://extensions` → modo desarrollador → *Cargar sin elegir archivo* → carpeta `extension/`.
- Firefox: `about:debugging#/runtime/this-firefox` → *Cargar complemento temporal* → `extension/manifest.firefox.json`.

## Privacidad

- **No hay backend propio**: las peticiones salen de tu navegador directo hacia las tiendas que vos conectaste.
- Los tokens y bibliotecas quedan en `chrome.storage.local`; no se envían a ningún servidor nuestro.
- No hay analítica, ni historial de navegación, ni venta de datos.
- Política de privacidad: <https://rainbow-sopapillas-6eeded.netlify.app>
- Permisos: `storage`, `alarms`, `scripting` y un `declarativeNetRequest` acotado para la consulta de
  Amazon Luna. Los hosts de tiendas son `optional_host_permissions` y se piden con un clic.

## ¿Te ahorró una compra? Apoyalo

GAMER DRAGON es gratis y lo va a seguir siendo: sin cuentas, sin funciones de pago, sin publicidad.
El botón de apoyo del popup es **opcional** y sirve para una cosa sola: pagar hosting, dominios y
seguir sumando tiendas e idiomas.

<https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL>

## Desarrollo

Código JavaScript legible, **sin build, sin bundler, sin minificado** (esto agiliza la revisión en AMO).

```powershell
npm test                                   # node:test, sin dependencias
powershell -NoProfile -ExecutionPolicy Bypass -File ./package-extension.ps1   # ZIP en releases/
```

Las pruebas cubren normalización estricta, manifests, empaquetado, permisos y el flujo de sincronización.
Los ZIP de Chrome y Firefox incluyen `LICENSE` en la raíz y rechazan archivos de sesión o credenciales.

Vistas previas visuales: `mockup.html` (carteles), `popup-shot.html` (popup), `logos.html` (logos).

### Ledger local (CLI, `src/`)

Proyecto original en Node ≥ 22.18 que baja tu biblioteca de Epic a un snapshot JSON:

```powershell
npm run login     # abre el login de Epic y pedís el authorizationCode
npm run sync      # refresca el token y baja la biblioteca
npm run inspect "Hades"
```

## Deslinde

Proyecto independiente. **No** está afiliado ni respaldado por Valve, Epic Games, GOG, Microsoft, Xbox
ni Amazon. Los identificadores de cliente públicos en el código corresponden a los que esas empresas
publican para sus propios clientes de escritorio y se usan solo para consultar sus servicios.

## Contribuir

Leé [CONTRIBUTING.md](CONTRIBUTING.md) antes de abrir un pull request: incluye carga sin build, pruebas,
reglas de traducción y el límite de no agregar reclamos automáticos ni tiendas sin aprobación.
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) describe la convivencia.
