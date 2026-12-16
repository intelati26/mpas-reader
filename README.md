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

Open the interactive web version locally with `npm run web`; Expo serves it in your browser. The NOAA forecast images still require an internet connection.

To run the exported web artifact locally, serve its files over HTTP rather than opening `index.html` directly:

```bash
npx expo export --platform web
python3 -m http.server 8000 --directory dist
```

Then open `http://localhost:8000`.

## Build artifacts

The GitHub Actions **Build** workflow creates two downloadable artifacts:

- `web-build`: static desktop/mobile web app files
- `android-apk`: installable Android test APK (not signed for Play Store release)

Download them from the workflow run's **Artifacts** section. The workflow does not publish a GitHub Pages site; use `npm run web` to run the interactive page locally.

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