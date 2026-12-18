# Notas de versión

## 0.2.9

- **Visibilidad de tiendas conectadas**: el popup muestra un resumen *N de 5 tiendas conectadas · faltan: …* con un punto de semáforo por tienda (Epic, Steam, GOG, Xbox y Amazon Luna) y un botón **Conectar** que salta a Configuración y resalta el control correspondiente. Se contabilizan sólo tiendas con datos reales y sin permiso/autorización vencida; Game Pass queda fuera porque es un interruptor, no una sesión.
- **Línea «Sin verificar» en las fichas**: debajo de los carteles aparece *Sin verificar: Epic, …* siempre que falte alguna tienda, incluso sin carteles — el silencio ya no se confunde con «no es tuyo». En `luna.amazon.com/claims` se muestra como chip fijo en la esquina.
- **Epic usa la biblioteca real como fuente de verdad**: el sync descarga la biblioteca completa (claims, regalos y promociones incluidos) y usa el historial de pedidos sólo como complemento de nombres legibles y como respaldo si la biblioteca no responde. Antes sólo se leían las compras pagadas, así que quien nunca compró en Epic tenía la biblioteca vacía aunque el sync terminara con ✓.
- Corregido: Amazon Luna aparecía siempre como «no conectado» aunque Prime estuviera activo (el popup miraba un campo inexistente).
- La lista de tiendas sin verificar se recalcula en cada consulta: al conectar una tienda desaparece al instante, sin esperar a que expire el caché de 60 s.

## 0.2.8

- Selector de idioma dentro del popup, con bandera por idioma. La preferencia se guarda y afecta al popup, a los carteles de las tiendas y a las páginas de canje; si se elige «Según el navegador», vuelve al comportamiento anterior.
- Idiomas nuevos: **chino tradicional** y **coreano**. Total: 10 idiomas.
- El popup ahora tiene dos pestañas: **Inicio** (estado, sincronización y buscador) y **Configuración** (sesiones, idioma, preferencias e informe de problemas). La versión sigue visible abajo en ambas.
- Nombre unificado: **Amazon Luna** en el estado, en Configuración y en los carteles (`ES TUYO EN AMAZON LUNA`).
- Carteles también en `luna.amazon.com/claims/*`: marcan los títulos que ya están en las bibliotecas verificadas, con coincidencia canónica sobre el texto de la página.
- Game Pass se limita a **PC** y **EA Play**; se quitó el catálogo de consola porque el cartel no distingue plataforma.
- Buscador del popup: si el título no está en el caché local, una sola búsqueda de Steam lo resuelve contra los IDs sincronizados y lo muestra como sugerencia, sin esperar a hidratar toda la biblioteca.
- **Sincronización automática real**: al abrir una ficha o al iniciar el navegador se sincronizan los datos si tienen más de 15 minutos, con throttling para no repetir llamadas fallidas. **Sincronizar todo** ahora hidrata los títulos de Steam recién comprados (antes sólo guardaba IDs y el listado no se actualizaba); los pendientes se completan en sincronizaciones sucesivas sin descartar lo ya verificado.
- Verificación de Steam en tiendas de terceros: se reutilizan los AppIDs ya sincronizados de la sesión actual en vez de depender de `appuserdetails`; el título resuelto se guarda para que aparezca también en el buscador del popup.
- Normalización multilingüe de títulos: se ignoran descriptores de edición en español, portugués, francés, italiano y alemán (*Remasterizado*, *Edición Definitiva*, *Edição de Luxo*, etc.), artículos iniciales (*The* / *El* / *La*) y números romanos finales (`II` = `2`). La igualdad sigue siendo estricta: nunca se infiere propiedad de un título parecido.

## 0.2.7

- Origen adicional de propiedad: **Prime Gaming / Amazon Luna**, de lectura. `ES TUYO EN AMAZON` aparece sólo cuando Amazon reporta `isClaimed: true` e `isDirectEntitlement: true`; los reclamos para otras tiendas se cuentan como diagnóstico, nunca como propiedad. El host de Luna es opcional y se pide al conectar Prime.
- Idiomas nuevos: **francés, alemán y portugués de Portugal**. Ya estaban español, inglés, portugués brasileño, chino simplificado y japonés.
- Reporte de problemas con diagnóstico generado por el usuario, sin envío automático.
- Permisos de host de tiendas convertidos en opcionales y pedidos desde el popup al conectar cada fuente.
- Versión visible en una línea mínima al pie del popup.

## 0.2.6

- Corregido el soporte para las fichas de `xbox.com`: ahora se inyecta tanto con `www` como sin `www`.
- Si la página no tiene el ancla de Microsoft Store, el cartel se coloca debajo del título principal.
- Sin cambios funcionales ni de permisos.

## 0.2.5

- Carteles automáticos en la **tienda web de Microsoft** (`apps.microsoft.com/detail/*`) y en las fichas de `www.xbox.com/*/games/store/*`.
- El título se lee desde el shadow DOM de la tienda (*Hollow Knight PC* → *Hollow Knight*).
- Los sufijos de plataforma al final del nombre (`Xbox PC`, `Game Pass`, `Windows`, etc.) ya no impiden el match, para los casos como Hollow Knight.
- Versión de la extensión visible en una línea mínima al pie del popup.
- Sin permisos nuevos de datos: se reusa la misma verificación local y de las tiendas.

## 0.2.4

- Autocompletado local en el buscador del popup: al escribir desde 2 caracteres se muestran hasta 8 coincidencias de todas las bibliotecas sincronizadas (Epic, Steam, GOG, Xbox y Game Pass).
- Cada sugerencia muestra la tienda y, cuando el dato existe, si es **Juego** o **DLC**. Si no hay metadata, no se inventa el tipo.
- Al elegir una sugerencia se usa el título completo y se coteja automáticamente en todas las plataformas, mostrando todos los carteles apilados.
- Nuevo ícono del dragón con control, recortado de la imagen proporcionada por el autor, en todos los tamaños (16/32/48/128/256).
- Sin permisos nuevos, sin cambios de red ni de política de privacidad.

## 0.2.3

- Actualizado el código QR de donación al proporcionado por el autor. El enlace de PayPal no cambió: `https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL`.
- Sin cambios funcionales ni de permisos.

## 0.2.2 (pendiente de publicación)

### Correcciones de exactitud (evitan carteles falsos)

- **Xbox**: `validityType` pasa de `All` a `Valid` y se filtran items sin estado `Active`. Microsoft documenta que `All` incluye licencias vencidas o revocadas; antes podían aparecer como `ES TUYO EN XBOX`.
- **Comparación estricta**: ahora solo se muestra un cartel cuando los títulos coinciden exactamente después de normalizar acentos, ediciones y año. Ya no se confunden `Modern Warfare 2` con `3`, `Odyssey` con `Origins`, `GTA V` con `IV` ni `Hades` con `Hades II`. Se mantiene `Hollow Knight` = `Hollow Knight: Voidheart Edition`.
- **Steam**: en cada ficha se verifica el AppID contra la sesión web actual, sin fiarse de IDs guardados de otra cuenta. `storesearch` se valida con el mismo comparador antes de afirmar propiedad.
- **Cambio de cuenta**: al conectar Epic, GOG o Xbox se descarta la biblioteca anterior. Desconectar Xbox también borra su biblioteca.
- **Game Pass**: por defecto solo PC (antes `all` mezclaba PC, consola y EA Play). `all` significa PC+consola; EA Play se elige explícitamente porque no todos los planes lo incluyen. Se consulta también el idioma local (es-ar/es-es/pt-br) para no perder títulos por idioma.
- **Región EU eliminada**: `catalog.gamepass.com` devuelve 404 para `market=EU`; ahora ese caso avisa en lugar de dejar 0 juegos sin explicación.

### Correcciones de robustez

- `content.js` consultaba la ficha cada 400 ms por el `MutationObserver`; ahora espacia 30 s y el background cachea cada resultado 60 s. No hay llamadas de red repetidas por página.
- `syncAll()` tiene guard de concurrencia: dos sincronizaciones simultáneas ya no pueden rotar el mismo refresh token.
- Epic y GOG persisten el token rotado **antes** de pedir la biblioteca; un error de red ya no desconecta la cuenta para siempre.
- Si el historial de pedidos de Epic viene vacío se usa la biblioteca real. La paginación repetida no entra en bucle.
- `lastSync` solo se actualiza cuando alguna fuente respondió.
- Conectar Xbox desde el popup dispara la primera sincronización. El alarm de device code se limpia si expira o hay error de red.
- Cuentas Steam/GOG legítimamente vacías ya no se reportan como "sin sesión".
- `auth-capture.js` y `gog-capture.js` muestran el error real si el canje falla, en vez de anunciar éxito.
- Se quitó la rama muerta del modo avanzado con Steam Web API key (no tenía UI y dejaba la clave guardada sin poder borrarla).
- Encabezado de la barra lateral corregido a `GAMER DRAGON`.

Sin cambios en permisos, red propia ni política de privacidad. Los tokens siguen solo en `chrome.storage.local`.

## 0.2.1

- Popup compactado y botón de donación visible sin desplazamiento.
- Nombre cambiado a `Gamer Dragon — ¿Ya lo tienes?`.
