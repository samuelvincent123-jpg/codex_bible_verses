# Recovery Verse Refresh

An Expo React Native app that:

- Fetches curated "best verse" references from the Recovery Version text site at runtime
- Refreshes the current verse every 15 minutes while the app is open
- Registers an iPhone background task with a 15 minute minimum interval
- Shows a manual refresh button
- Supports Old Testament, New Testament, or both
- Includes favorites, history, copy, share, dark mode, notifications, and an iOS widget target

It can now also be published as a web app so you can open it directly from Safari on your iPhone.

## Best iPhone testing setup

Use a real iPhone with a development build, not Expo Go.

Why:

- Expo Go is fine for UI checks
- Background refresh is limited in Expo Go
- iOS widgets need a native development build
- Notification behavior is much closer to the real app in a dev build

## Local commands

Install dependencies:

```bash
npm install
```

Generate/update native iOS files:

```bash
npx expo prebuild --platform ios
```

Run on a connected iPhone:

```bash
npm run ios -- --device
```

Start the web version locally:

```bash
npm run web
```

Export a static web build:

```bash
npm run export:web
```

Type-check:

```bash
npx tsc --noEmit
```

## Publish to the internet with EAS Hosting

1. Create or log into your Expo account.
2. Install EAS CLI if needed:

```bash
npm install -g eas-cli
eas login
```

3. From this project folder, run your first deploy:

```bash
npm run export:web
npm run deploy:web
```

4. For a production deployment URL:

```bash
npm run export:web
npm run deploy:web:prod
```

EAS Hosting will print a public URL you can open from Safari on your iPhone.

## Automated deploy flow

This project includes:

- [.eas/workflows/deploy-web.yml](/Users/prodian/Documents/Codex/2026-04-24/create-a-mobile-app-that-can/.eas/workflows/deploy-web.yml) to deploy on pushes to `main`
- [eas.json](/Users/prodian/Documents/Codex/2026-04-24/create-a-mobile-app-that-can/eas.json) with a minimal EAS CLI setup

If you connect this repo to Expo/EAS and push to `main`, the web app can be redeployed automatically.

## Notes

- iOS treats 15 minutes as a minimum for background refresh, not an exact guarantee.
- Verse text is fetched live from `https://text.recoveryversion.bible/` and is not bundled locally.
- The bundle identifier is currently `com.prodian.recoveryverserefresh`.
- The deployed web app uses Expo web `single` output for compatibility with this non-router project and EAS Hosting.
- The web deployment does not support iPhone widgets or native background refresh. Those remain native iOS-only features.

## Netlify note

If you deploy by dragging only the `dist` folder into Netlify Drop, Netlify Functions are not included.
This app now uses a Netlify Function at `/.netlify/functions/recovery-chapter` to proxy Recovery Version chapter requests on the web because the upstream site does not expose browser CORS headers.

To make the live web app load verses correctly on Netlify, deploy the whole project with:

- build command: `npm run export:web`
- publish directory: `dist`
- functions directory: `netlify/functions`

The included [netlify.toml](/Users/prodian/Documents/Codex/2026-04-24/create-a-mobile-app-that-can/netlify.toml) already sets these values.
