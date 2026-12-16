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
https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/{model}/{YYYYMMDDHH}/{region}/{variable}_{region}_{level}_f{HHH}.png
```

- Models: `mpas_physics_dev2_jet`, `mpas_physics_dev1_jet`
- Regions: Full, NW, NC, NE, SW, SC, SE, and East CO (image path code `EastCO`)
- Model cycle: selected UTC date and cycle hour (`YYYYMMDDHH`)
- Forecast leads: F00–F48 in one-hour increments, zero-padded to three digits in the filename
- NC and East CO offer 1 km reflectivity (`1ref`, level `1000m`)
- The timeline provides a valid-time picker, hour slider, previous/next steps, and playback.

For example, the F18 composite-reflectivity image for the 06Z cycle is:

```text
https://rapidrefresh.noaa.gov/hrrr/MPAS/for_web/mpas_physics_dev2_jet/2026121606/NC/cref_NC_sfc_f018.png
```
