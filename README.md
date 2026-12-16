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

## Web

NOAA sends no CORS headers, so the web build talks to a tiny proxy that also
serves the app:

```bash
npm run build:web
npm run serve:web        # http://localhost:8787
```

For `npm run web` (Expo dev server), run `npm run serve:web` too and start with
`EXPO_PUBLIC_MPAS_BASE=http://localhost:8787/noaa/ npm run web`.
