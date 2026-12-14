## Resumen

Describe el cambio en una o dos frases. Ejemplo: `fix: keep last verified library when GOG times out`.

## Motivación

¿Qué problema resuelve? Si hay un issue relacionado, enlazalo.

## Cambio

- ¿Qué comportamiento cambia para el usuario?
- ¿Qué no cambia? (propiedad, Game Pass, tiendas, versión)

## Verificación

Marcá lo que ejecutaste:

- [ ] `npm test`
- [ ] `npm run typecheck`
- [ ] Cargué `extension/` sin empaquetar en Chrome/Brave o Firefox
- [ ] `package-extension.ps1` produce ambos ZIP con `LICENSE`

## Traducciones

Si tocás textos, confirmá:

- [ ] Las cuatro catalogs (`es`, `en`, `ja`, `zh_CN`) tienen las mismas claves
- [ ] Los placeholders coinciden
- [ ] `ES TUYO` y `LO TIENES EN GAME PASS` siguen siendo significados distintos

## Privacidad

- [ ] No incluyo tokens, sesiones, correos ni datos personales
- [ ] El diagnóstico sigue siendo acotado y no se envía automáticamente

## Alcance

- [ ] No agrego reclamos automáticos, canje de claves ni checkout
- [ ] No agrego una tienda nueva sin aprobación explícita
