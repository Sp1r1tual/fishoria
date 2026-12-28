# A new lake

Types and `tests/lakes.test.ts` tell what is missing. Everything not listed here
is optional: a lake without it works, it is only quieter.

1. **Pictures.** Put `NN_name_day.webp` and `NN_name_night.webp` into
   `src/assets/locations` and small ones into `src/assets/thumbnails`. Then
   `npm run align:night -- NN_name` checks that both shores lie in one place
   (`--write` cuts the night picture to fit).
2. **Measures.** `npm run measure:lake -- NN_name --water 0.55` prints the skyline,
   the stars and the lit windows. Look at the check pictures it draws, then copy the
   rows into `skies.config.ts` and, if there are houses, into `shores.config.ts`.
3. **Life on the shore** (`shores.config.ts`): lights, chimneys, mist on slopes, all
   in shares of the picture. How a kind looks and at what hours it lives is in one
   table: `LIGHTS` in `ShoreLights.ts`, `VAPOURS` in `VapourEffect.ts`. A new kind is
   a new row there and a name in `lake.types.ts`.
4. **The lake itself** (`lakes.config.ts`): depths, fish, the outline of the water,
   sounds. Set `isSea` for salt water: it brings foam and the glow of the sea, and
   takes the dragonflies away. Fresh water is the default.
5. **Texts** in `public/locales/{en,uk}`: `lakes.<id>` and an answer in the help; its
   picture goes into `Help.config.ts`, in the same order.
