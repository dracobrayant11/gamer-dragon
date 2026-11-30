# Borrador de apelación para Mozilla Add-ons

**Referencia:** 01a218bb-ca2b-75d0-864e-484f4521c10b  
**Extensión:** Gamer Dragon — ¿Ya lo tenés? (ID 3142826)  
**Política de privacidad pública (verificada):** https://rainbow-sopapillas-6eeded.netlify.app

---

Estimado equipo de revisión de Mozilla:

Gracias por la revisión. Lamento que el contenido haya sido interpretado como engañoso o confuso. No esa fue la intención, y quiero aclarar y corregir lo que corresponda.

Gamer Dragon es una extensión local y gratuita que muestra avisos informativos en páginas de tiendas de juegos. No es un producto oficial de Valve, Epic Games, GOG, Microsoft ni Xbox, y en ningún momento se presenta como tal. Ya he agregado esta aclaración explícita al nombre público, a la descripción del listado y a la política de privacidad.

Sobre el funcionamiento:

- Los avisos se basan **únicamente en los datos que la propia persona sincroniza desde sus cuentas** mediante el popup. Si no hay datos sincronizados, no se muestra ningún aviso.
- El cartel de Game Pass se etiqueta como **acceso por suscripción**, nunca como propiedad, y requiere que la persona marque explícitamente que posee esa suscripción.
- La descripción ahora indica que los avisos son informativos, dependen de la sincronización y no constituyen una garantía de exactitud.
- La extensión no recopila ni vende datos, no usa analítica ni publicidad, y guarda los tokens solo en `chrome.storage.local` del navegador del usuario.
- Los identificadores de cliente públicos que aparecen en el código (Epic/GOG/Xbox) son los mismos que publican esas empresas para sus propios clientes de escritorio. Se usan solo para consultar sus servicios y no para suplantar a ninguna aplicación oficial. No hay secretos privados incluidos en el paquete.

He corregido el listado para evitar cualquier afirmación absoluta y he hecho explícita la falta de afiliación. Solicito respetuosamente que se reconsidere la decisión y se permita publicar la versión corregida. Quedo a disposición para realizar cualquier cambio adicional que consideren necesario.

Gracias por su tiempo.

---

## Si el link dice "This decision can't be appealed"

El enlace de apelación puede quedar inaccesible por restricciones de la cuenta. En ese caso, abrir un tema en https://discourse.mozilla.org/ en la categoría **Add-on Support** y pedir a un miembro del equipo (por ejemplo @mozchris) que revise/active la apelación. No publicar datos sensibles. Incluir ID 3142826 y la referencia de decisión.

Texto sugerido para el foro:

```text
Hello AMO team,

My add-on "Gamer Dragon — ¿Ya lo tenés?" (AMO ID 3142826) was disabled under Acceptable Use - Blocked: Deceptive or misleading (decision ref: 01a218bb-ca2b-75d0-864e-484f4521c10b).

The enforcement email says I have the right to appeal within 6 months, but the appeal link now shows "This decision can't be appealed", and the Developer Hub controls are locked because the add-on is disabled.

Could you please help me file the appeal or restore access to the appeal form? I believe this may be a false positive: the listing has been revised to make clear that the notices are informational, based only on data the user synchronizes, that Game Pass is labeled as access and not ownership, and that the project is not affiliated with Valve, Epic Games, GOG, Microsoft or Xbox. The add-on has no server of its own, no analytics, no ads and no data sales.

I am happy to provide any information or make any changes your team considers necessary. Thank you.
```

Notas para quien envía la apelación:
1. Revisá que la URL de privacidad esté públicamente accesible antes de enviar.
2. Pegá este texto en el formulario de apelación del link que te mandaron.
3. Si Mozilla responde pidiendo algo puntual, ajustá y volvé a subir una versión nueva (por ejemplo 0.2.1).
