# Política de privacidad — Gamer Dragon

Última actualización: 26 de noviembre de 2026

Gamer Dragon es una extensión de navegador gratuita que muestra avisos informativos, basados en los datos que sincronizás desde tus cuentas, sobre juegos que ya poseés o que están incluidos en Game Pass. No está afiliada a Valve, Epic Games, GOG, Microsoft ni Xbox, y no se presenta como producto oficial de ninguna de ellas.

## Qué datos se guardan

Los tokens de acceso y la información de tus bibliotecas se guardan **solo en tu navegador**, mediante `chrome.storage.local` (o el equivalente de Firefox). No se envían a ningún servidor propio ni a terceros operados por el desarrollador.

Podés borrar todo en cualquier momento:
- Desconectando cada tienda desde el popup, y/o
- Quitando la extensión desde `chrome://extensions` o `about:addons`.

Además se guarda un registro acotado de actividad (máximo 40 eventos) con códigos fijos, fecha, tienda, resultado y categoría de error. Nunca incluye títulos de juegos, tokens, códigos OAuth, URLs de retorno, identificadores de cuenta ni mensajes de error originales. El botón **Reportar problema** muestra una vista previa de ese diagnóstico y solo abre GitHub si decidió enviarlo: no se publica ni se envía nada automáticamente.

## Con qué servicios se comunica la extensión

Cuando conectás una cuenta o sincronizás, la extensión habla directamente con:

- **Epic Games**: OAuth del launcher e historial de pedidos (`accounts.epicgames.com`), para obtener los nombres de tus juegos.
- **Steam**: sesión de `store.steampowered.com` y búsqueda pública de juegos, para resolver títulos y AppIDs.
- **GOG**: sesión de `gog.com` / `embed.gog.com`.
- **Microsoft / Xbox**: device code de `login.live.com`, Xbox Live y `collections.mp.microsoft.com`, para leer tus títulos poseídos.
- **Catálogo público de Game Pass** (`catalog.gamepass.com`).
- **Amazon Luna / Prime Gaming** (`luna.amazon.com`): solo si conectás Prime. Lee el estado de reclamos con tu sesión de Amazon; no reclama juegos ni canjea códigos.

Cuando visitás una ficha de una tienda, la extensión envía **el título de esa página** al servicio de búsqueda de esa misma tienda para poder reconocer el juego. No se construye un historial de navegación ni se guarda esa consulta.

Para Firefox declaramos explícitamente estas categorías en el manifest: `authenticationInfo`, `websiteActivity` y `searchTerms` (el título de la ficha enviado como término de búsqueda). Todas son necesarias para el funcionamiento; no se declaran categorías opcionales porque no hay analítica ni recolección extra.

## Donaciones

El botón de apoyo abre un enlace de PayPal. La donación se procesa íntegramente en PayPal; la extensión no ve ni almacena datos de pago. Es opcional y no desbloquea funciones.

## Analítica y publicidad

No hay analítica, pixels de seguimiento, publicidad ni SDKs de monetización. No se venden ni comparten datos.

## Permisos solicitados

- `storage`: guardar tokens, bibliotecas y el registro acotado de actividad en tu navegador.
- `alarms`: reintentar la verificación de Xbox y sincronizar periódicamente.
- `permissions`: pedir acceso a cada API de tienda cuando el usuario lo habilita.
- Host permissions específicas para inyectar los carteles en las páginas de tienda. Las APIs de Epic, Steam, GOG, Microsoft y Game Pass son **opcionales**: se piden al conectar esa tienda o antes de sincronizar, y podés revocarlas cuando quieras. Si no están concedidas, esa tienda se marca como `permiso requerido` y no se intenta la llamada.

## Contacto

Para consultas sobre privacidad, usar el canal de soporte del listing de la extensión.

---

Este documento está pensado para publicarse en una URL pública (por ejemplo GitHub Pages) y enlazarse desde el formulario de las tiendas.
