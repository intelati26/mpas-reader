# MPAS Reader

React Native/Expo mobile app for browsing NOAA HRRR MPAS weather model PNG images.

## Features

- Browse HRRR MPAS forecast images by region (CONUS, Alaska, Hawaii, Puerto Rico)
- Filter by weather variable (CAPE, CIN, CREf, temperature, wind, humidity, etc.)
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
https://rapidrefresh.noaa.gov/hrrr/MPAS/{region}/{type}/{date}/{type}_{region}_{date}_{hour}.png
```

- Regions: conus, alaska, hawaii, prico
- Types: 21 weather variables (cape_sfc, cref, tmp_2m, wspd_10m, etc.)
- Hours: 00-48 in 3-hour increments
- Date: Current forecast cycle (YYYYMMDD)
```