This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run `npx expo-doctor` and `npm run build:web` before declaring any task done.

## Struktur proyek ini (baca dulu)

- Proyek ini **tidak** memakai Expo Router. Game-nya HTML/CSS/JS biasa di `game/`. `App.js` + `src/GameView.js` (WebView, Android/iOS) dan `src/GameView.web.js` (iframe, web) memuatnya.
- `src/game-html.js` dibuat oleh `scripts/build-game.mjs` (`npm run game`, juga lewat `postinstall`). Jangan edit langsung: ubah file di `game/`, lalu jalankan `npm run game`.
- Jembatan game ke aplikasi: `window.TJ_back()` (tombol Back Android) dan `window.ReactNativeWebView.postMessage({type:'chrome', top, bottom, bar})` di `game/js/ui.js`.
- Produksi (VPS): pm2 menjalankan `scripts/serve.mjs` lewat `ecosystem.config.js`; saat start/restart ia build ulang otomatis bila kode berubah (hash di `.tj-build.json`). nginx di `deploy/nginx/`. Panduan: `deploy/README.md`.
- Pengecekan sebelum selesai: `npx expo-doctor` dan `npm run build:web` (proyek ini JavaScript, tanpa TypeScript atau linter).

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
