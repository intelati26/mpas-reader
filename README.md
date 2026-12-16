# MPAS Reader

React Native/Expo mobile app for browsing NOAA HRRR MPAS weather model PNG images.

## Features

- Browse MPAS forecast images by model, for the latest available run
- Pick any plot the site publishes (reflectivity, CAPE, temperature, wind, etc.)
- View full-size images with metadata
- Pull-to-refresh for latest forecast cycle
- Dark theme optimized for weather data visualization

## Data Source

Images from: https://rapidrefresh.noaa.gov/hrrr/MPAS/

## Getting Started

```bash
npm install
npm start
```

## Android build

Pushes and pull requests build a self-contained release APK alongside the web
export. Download `android-apk-release` from the successful GitHub Actions run's
artifacts. This APK embeds the JavaScript bundle, so Metro does not need to be
running on your computer.

To build locally:

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

## Project Structure

```
app/
├── _layout.tsx     # Root layout with stack navigation
├── index.tsx       # Gallery screen with grid view
└── detail.tsx      # Full-screen image detail view
```

## Image URL Pattern

```
https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/{model}/{YYYYMMDDHH}/full/{plot}_f{FFF}.png
```

e.g. `.../for_web/mpas_rrfsv2b_ursa/2026121604/full/cref_full_sfc_f003.png`

Models, the latest run and the available plots/forecast hours are scraped from
`Welcome.cgi?dsKey={model}&domain={domain}` (see `lib/mpas.ts`). Domains: Full,
NW, NC, NE, SW, SC, SE, East CO, plus Central/South CA (FireWx model only).

The catalog page lists plots/hours whose PNGs don't exist, so the app checks
each image with a HEAD request and shows only the ones that are really there.

## Being kind to NOAA's server

Everything that touches NOAA goes through a polite queue (in the app and in the
web proxy): one request at a time, >= 750 ms apart, results cached (catalogs
10 min, found images 10 min, misses 3 min), identical requests de-duplicated,
`Retry-After` / 429 / 5xx honoured with back-off, chip taps debounced, and
pending work cancelled when you navigate away. Pull-to-refresh can re-fetch at
most once a minute.

## Self-serve: one IP per user

There is no shared backend. Every user runs the app themselves, so NOAA sees
one polite client per person instead of one server standing in for everyone.

- **iOS / Android:** the app talks to NOAA directly from the device.
- **Web:** NOAA sends no CORS headers, so run the bundled server on your own
  machine; it serves the app and relays your requests, and it is your IP that
  NOAA sees:

  ```bash
  npm run start:web        # builds, then http://localhost:8787
  ```

  The `web-build` Actions artifact is an Expo static export, not a standalone
  HTML file. Opening `dist/index.html` directly with `file://` leaves its app
  bundle and NOAA proxy unavailable; serve it with `npm run start:web` instead.

  It binds to 127.0.0.1 and rejects other `Host` headers and cross-site origins,
  so nothing else on your network (or a web page you visit) can use it.

  Please don't host one copy for many people: that funnels everyone through a
  single IP, which defeats the point (and the server prints a warning if you
  bind it to a non-loopback `HOST`).

For `npm run web` (Expo dev server), keep `npm run start:web` running and start
with `EXPO_PUBLIC_MPAS_BASE=http://localhost:8787/noaa/ npm run web`.
