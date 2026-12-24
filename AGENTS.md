# Agent instructions

Brutalist Orrery is a wallpaper for [Lively Wallpaper](https://github.com/rocksdanister/lively): Vite, TypeScript, Canvas and SVG, with no runtime dependencies.

## Shipping changes

- Always push all completed changes directly to the `main` branch. Do not leave finished work on a feature branch or in an open pull request.
- Before pushing, make sure `npm test` and `npm run build` both pass.
- Every push to `main` builds and deploys to GitHub Pages through `.github/workflows/deploy.yml`. After pushing, confirm the run succeeded (`gh run watch`) and that https://krugou.github.io/brutalist-orrery/ serves the change. A failed deployment means the work is not finished: fix it.

## Rules worth knowing

- Keep it calm: hairlines on `#08080A`, one accent color, no textures, glows or decorative motion.
- Keep it accurate: `src/astro.ts` is checked against JPL Horizons and published event times. Do not loosen test tolerances to make a change pass.
- All recurring work goes through `schedule()` in `src/main.ts`. Do not add other timers or CSS animations; they would keep running while the wallpaper is paused.
- Settings live in three places that must agree: `src/config.ts`, `public/LivelyProperties.json` and the README table. A test checks the first two.
- Lively sends dropdown values as an item index, so the order of `ACCENTS` and `SPEEDS` must match the `items` in `LivelyProperties.json`.
- Lively's pause callback is `livelyWallpaperPlaybackChanged`, enabled by `--pause-event true` in `public/LivelyInfo.json`.
- The build must stay a classic script with relative paths (see `vite.config.ts`), because the packaged wallpaper runs from local files.
