# MPAS Reader

Simple reader for NOAA's experimental MPAS forecast PNGs
(<https://rapidrefresh.noaa.gov/hrrr/MPAS/>). Pick **model → run → domain → product**, then step through the
**timeline** (slider, or the *Time* list of every valid time grouped by day). The product picker is bucketed,
searchable, and keeps favorites (★) on top, like simplemodelviewer's.

Same layout as sportsball-go: one React/Vite codebase, three targets.

| Target | Tech | Output |
|---|---|---|
| Web / dev | Vite + React | `npm run dev` |
| Windows & Linux desktop | Tauri v2 | NSIS `.exe`, portable `.zip`, AppImage |
| Android | Capacitor (WebView wrapper) | `.apk` |

## Develop
```bash
npm install
npm run dev              # browser (a dev-server proxy stands in for CORS)
npm run tauri -- dev     # desktop window (needs Rust + platform deps)
npm test
```

## Android
```bash
npm run android:sync     # vite build + copy into android/
cd android && ./gradlew assembleDebug
```

## CI
`.github/workflows/build.yml` builds Windows + Linux + Android on every push and publishes a `latest` pre-release.

## Self-serve, and gentle with NOAA
No shared backend: each installed app talks to NOAA from its own user's IP (NOAA sends no CORS headers, so the
desktop app fetches through Tauri's HTTP plugin and Android through CapacitorHttp). Requests go through a polite
queue: one at a time, 750 ms apart, cached, `Retry-After`/5xx back-off, debounced pickers, cancelled when you move on.

NOAA's catalog lists PNGs that were never written, so the app checks each frame (HEAD) and shows only real ones.
Images appear on the timeline as they are confirmed.

`npm run build` output served as plain static web will not work (CORS); use the desktop or Android app.
