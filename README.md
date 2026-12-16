# MPAS Reader

A responsive HRRR MPAS forecast viewer built once with React. The same web UI runs as a standalone desktop HTML page and inside the Android app.

The variable picker follows the grouped, searchable product picker in simplemodelviewer, including starred favorites saved in the browser.

## Run locally

```bash
npm install
npm run dev
```

For a distributable, self-contained HTML file:

```bash
npm run build
```

Open `dist/index.html` directly in a browser. It contains the app's JavaScript and styles; forecast PNGs are requested directly from NOAA, so an internet connection is needed to display them. No application server or API proxy is required.

## Android

The Android APK uses the same built web app in a Capacitor WebView:

```bash
npm run android:sync
cd android
./gradlew assembleDebug
```

The GitHub Actions **Build** workflow publishes both `web-build` (the standalone `index.html`) and `android-apk-debug` artifacts.

## Forecast data

Images are loaded directly from [NOAA HRRR MPAS](https://rapidrefresh.noaa.gov/hrrr/MPAS/) using:

```text
https://rapidrefresh.noaa.gov/hrrr/MPAS/{region}/{variable}/{date}/{variable}_{region}_{date}_{hour}.png
```

- Regions: CONUS, Alaska, Hawaii, Puerto Rico
- Variables: 21 products, grouped by weather type
- Forecast hours: 00–48 in three-hour increments
- Dates: UTC forecast cycle (`YYYYMMDD`)
