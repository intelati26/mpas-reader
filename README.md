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
`Welcome.cgi?dsKey={model}` (see `lib/mpas.ts`), so nothing is hardcoded. Only
the `full` domain is supported.

Note: NOAA sends no CORS headers, so the catalog fetch works on iOS/Android but
will be blocked in a browser (`npm run web`) without a proxy.
