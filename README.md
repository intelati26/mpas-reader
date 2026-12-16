# MPAS Reader

Cross-platform Expo app for browsing NOAA HRRR MPAS weather model PNG images on Android and desktop web.

## Features

- Browse HRRR MPAS forecast images by region (CONUS, Alaska, Hawaii, Puerto Rico)
- Filter by weather variable (CAPE, CIN, CREf, temperature, wind, humidity, etc.)
- View full-size images with metadata
- Filter forecasts by region and forecast hour
- Choose a date and variable with the product selector
- Responsive multi-column gallery for desktop browsers
- Pull-to-refresh
- Dark theme optimized for weather data visualization

## Data Source

Images from: https://rapidrefresh.noaa.gov/hrrr/MPAS/

## Getting Started

```bash
npm install
npm start
```

Open the web version with `npm run web`, or start the Android app with `npm run android`.

## Build artifacts

The GitHub Actions **Build** workflow creates two downloadable artifacts:

- `web-build`: static desktop/mobile web app files
- `android-apk`: installable Android test APK (not signed for Play Store release)

Download them from the workflow run's **Artifacts** section. The web build can be hosted on any static web host.

## Project Structure

```
app/
├── _layout.tsx     # Root layout with stack navigation
├── index.tsx       # Gallery screen with grid view
└── detail.tsx      # Full-screen image detail view
```

## Image URL Pattern

```
https://rapidrefresh.noaa.gov/hrrr/MPAS/{region}/{type}/{date}/{type}_{region}_{date}_{hour}.png
```

- Regions: conus, alaska, hawaii, prico
- Types: 21 weather variables (cape_sfc, cref, tmp_2m, wspd_10m, etc.)
- Hours: 00-48 in 3-hour increments
- Date: Current forecast cycle (YYYYMMDD)
```