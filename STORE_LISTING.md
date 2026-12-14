# Gamer Dragon — borrador de listing

**Nombre:** Gamer Dragon — ¿Ya lo tienes?

**Resumen (≤132 chars para Chrome):**
Avisos informativos, basados en tus cuentas, sobre juegos que ya poseés o están en Game Pass.

**Descripción corta:**
Muestra avisos informativos en tiendas de juegos según los datos que sincronizás desde tus propias cuentas. No es un producto oficial de Valve, Epic Games, GOG, Microsoft ni Xbox. Gratis, sin publicidad y sin funciones de pago.

**Propósito único (Chrome):**
Mostrar, en las páginas de tiendas de juegos, un aviso con las plataformas donde el usuario ya posee ese título o donde tiene acceso por suscripción.

**Descripción larga:**
Gamer Dragon consulta tus bibliotecas (con tu autorización) y muestra avisos informativos como `ES TUYO EN EPIC` o `LO TIENES EN GAME PASS` en un apartado de la barra lateral de la tienda que estés viendo. Los avisos se basan únicamente en los datos que sincronizás desde tus cuentas: si no sincronizaste una tienda, no se muestra ningún aviso para esa tienda. No garantizan exactitud y no sustituyen la información oficial de cada plataforma. Si un juego está en varias bibliotecas sincronizadas, aparecen varios avisos. Game Pass se muestra como acceso por suscripción, nunca como propiedad, y solo si activás esa opción.

**Aclaración de afiliación:** este proyecto no está afiliado a Valve, Epic Games, GOG, Microsoft ni Xbox. No se presenta como aplicación oficial de ninguna de esas empresas. Los identificadores de cliente públicos en el código corresponden a los que esas empresas publican para sus propios clientes de escritorio y se usan solo para consultar sus servicios.

Fuentes: Steam (sesión web), Epic (OAuth + historial de pedidos), GOG (sesión web) y Xbox PC (device code de Microsoft). Game Pass es acceso por suscripción, no propiedad: nunca se muestra como "tuyo".

**Permisos y privacidad:**
Solo se piden `storage`, `alarms` y host permissions específicas de Epic, Steam, GOG, Microsoft y Xbox. Los tokens se guardan en tu navegador y no se envían a ningún servidor propio. No se recopila historial de navegación ni se venden datos.

**Monetización / donaciones:**
La extensión es gratuita y no tiene compras internas ni publicidad. Incluye un botón opcional de apoyo por PayPal que invita a seguir actualizándola y sumando tiendas; no desbloquea funciones ni afecta el uso.

Link: https://www.paypal.com/donate/?hosted_button_id=D5LYDAUNBK7DL

**Política de privacidad (URL pública, verificada):**
```
https://rainbow-sopapillas-6eeded.netlify.app
```
Pegarla en el campo *Privacy policy URL* del dashboard de Chrome Web Store, AMO y Edge.

**Capturas:** usar `mockup.html` y `icon-preview.html` como referencia visual.

**Reportar problema:** el popup ofrece un diagnóstico acotado y revisable antes de abrir GitHub. Es opcional, no incluye datos personales ni bibliotecas, y nada se envía automáticamente. Mencionarlo en el listing como una forma de colaborar sin exponer información.

**Prime Gaming:** fuente opcional y solo de lectura. El listing puede aclarar que la extensión no reclama juegos ni canjea claves: muestra propiedad verificada de Amazon cuando Amazon la reporta como entitlement directo.

**Ícono:** `extension/icons/icon-128.png` (y variantes 16/32/48/256).
