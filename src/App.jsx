import { useEffect, useMemo, useState } from 'react';
import { ALL_VARIABLES, HOURS, REGIONS, getImageUrl, getTodayUtc } from './mpas.js';
import ProductPicker from './ProductPicker.jsx';

function getDateLabel(date) {
  const [year, month, day] = [date.slice(0, 4), date.slice(4, 6), date.slice(6, 8)];
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function buildForecasts({ date, region, variable, hour }) {
  const hours = hour === 'all' ? HOURS : [hour];
  return hours.map(forecastHour => ({
    id: `${region}_${variable}_${date}_${forecastHour}`,
    region,
    variable,
    date,
    hour: forecastHour,
    url: getImageUrl({ region, variable, date, hour: forecastHour }),
  }));
}

export default function App() {
  const [date, setDate] = useState(getTodayUtc);
  const [region, setRegion] = useState('conus');
  const [variable, setVariable] = useState('cref');
  const [hour, setHour] = useState('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [failedImages, setFailedImages] = useState(() => new Set());
  const [favorites, setFavorites] = useState([]);
  const [favoriteStorageError, setFavoriteStorageError] = useState(false);

  const today = getTodayUtc();
  const forecasts = useMemo(
    () => buildForecasts({ date, region, variable, hour }),
    [date, region, variable, hour]
  );
  const regionLabel = REGIONS.find(item => item.id === region)?.label ?? region;
  const variableLabel = ALL_VARIABLES.find(item => item.id === variable)?.label ?? variable;
  const selectedIndex = selectedImage ? forecasts.findIndex(item => item.id === selectedImage.id) : -1;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('mpas-reader:favorites');
      if (saved) {
        const valid = new Set(ALL_VARIABLES.map(item => item.id));
        setFavorites(JSON.parse(saved).filter(id => valid.has(id)));
      }
    } catch {
      setFavoriteStorageError(true);
    }
  }, []);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') setSelectedImage(null);
      if (event.key === 'ArrowLeft' && selectedIndex > 0) setSelectedImage(forecasts[selectedIndex - 1]);
      if (event.key === 'ArrowRight' && selectedIndex >= 0 && selectedIndex < forecasts.length - 1) {
        setSelectedImage(forecasts[selectedIndex + 1]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [forecasts, selectedIndex]);

  const updateDate = value => {
    if (value) setDate(value.replace(/-/g, ''));
  };

  const onImageError = id => {
    setFailedImages(previous => new Set(previous).add(id));
  };

  const toggleFavorite = id => {
    const next = favorites.includes(id)
      ? favorites.filter(item => item !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      window.localStorage.setItem('mpas-reader:favorites', JSON.stringify(next));
      setFavoriteStorageError(false);
    } catch {
      setFavoriteStorageError(true);
    }
  };

  return (
    <main className="app-shell">
      <header className="hero">
        <div className="hero-inner">
          <div className="brand">
            <p className="eyebrow">NOAA RAPID REFRESH</p>
            <h1>HRRR MPAS Viewer</h1>
            <p className="subtitle">Explore forecast maps by region, variable, and hour.</p>
          </div>
          <div className="data-badge">
            <span className="status-dot" />
            <span>NOAA images load directly in your browser</span>
          </div>
        </div>
      </header>

      <section className="workspace" aria-label="Forecast browser">
        <div className="toolbar">
          <div className="toolbar-heading">
            <div>
              <p className="eyebrow">FORECAST SELECTION</p>
              <h2>{regionLabel} <span>/</span> {variableLabel}</h2>
            </div>
            <p className="forecast-date">{getDateLabel(date)}</p>
          </div>

          <div className="filters">
            <label className="control">
              <span>Region</span>
              <select value={region} onChange={event => setRegion(event.target.value)}>
                {REGIONS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>

            <div className="control">
              <span>Variable</span>
              <button className="product-trigger" type="button" onClick={() => setPickerOpen(true)}>
                <span>{variableLabel}</span>
                <code>{variable}</code>
                <span className="trigger-chevron" aria-hidden="true">▾</span>
              </button>
            </div>

            <label className="control">
              <span>Forecast date (UTC)</span>
              <input
                type="date"
                max={`${today.slice(0, 4)}-${today.slice(4, 6)}-${today.slice(6, 8)}`}
                value={`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`}
                onChange={event => updateDate(event.target.value)}
              />
            </label>

            <label className="control">
              <span>Forecast hour</span>
              <select value={hour} onChange={event => setHour(event.target.value)}>
                <option value="all">All forecast hours</option>
                {HOURS.map(item => <option key={item} value={item}>F{item}</option>)}
              </select>
            </label>
          </div>
        </div>

        <div className="results-heading" aria-live="polite">
          <span>{forecasts.length} {forecasts.length === 1 ? 'image' : 'images'}</span>
          <span>Forecast cycle {date} · valid {hour === 'all' ? 'F00–F48' : `F${hour}`}</span>
        </div>

        <section className="forecast-grid" aria-label="Forecast images">
          {forecasts.map((item, index) => (
              <button
                className="forecast-card"
                key={item.id}
                type="button"
                onClick={() => setSelectedImage(item)}
                aria-label={`Open ${variableLabel} forecast F${item.hour}`}
              >
                <div className="forecast-image">
                  {failedImages.has(item.id) ? (
                    <div className="image-error">
                      <span className="error-mark">!</span>
                      <span>Image unavailable</span>
                    </div>
                  ) : (
                    <img
                      src={item.url}
                      alt={`${variableLabel}, ${regionLabel}, forecast hour ${item.hour}`}
                      loading={index < 4 ? 'eager' : 'lazy'}
                      onError={() => onImageError(item.id)}
                    />
                  )}
                  <span className="hour-pill">F{item.hour}</span>
                </div>
                <span className="card-caption">
                  <span>{variableLabel}</span>
                  <span>{regionLabel} · {date} {item.hour}:00Z</span>
                </span>
              </button>
          ))}
        </section>
      </section>

      <footer className="page-footer">
        Forecast images provided by <a href="https://rapidrefresh.noaa.gov/hrrr/MPAS/" target="_blank" rel="noreferrer">NOAA HRRR MPAS</a>.
        This viewer needs an internet connection to load current maps.
      </footer>

      {selectedImage && (
        <div className="image-viewer" role="dialog" aria-modal="true" aria-label="Forecast image detail" onClick={event => {
          if (event.target === event.currentTarget) setSelectedImage(null);
        }}>
          <div className="viewer-panel">
            <div className="viewer-header">
              <div>
                <p className="eyebrow">FORECAST DETAIL</p>
                <h2>{variableLabel} · F{selectedImage.hour}</h2>
                <p>{regionLabel} · {selectedImage.date} {selectedImage.hour}:00Z</p>
              </div>
              <button className="icon-button" type="button" onClick={() => setSelectedImage(null)} aria-label="Close image detail">×</button>
            </div>
            <div className="viewer-image">
              {failedImages.has(selectedImage.id) ? (
                <div className="image-error">
                  <span className="error-mark">!</span>
                  <span>Image unavailable</span>
                </div>
              ) : (
                <img
                  src={selectedImage.url}
                  alt={`${variableLabel} forecast for ${regionLabel} at F${selectedImage.hour}`}
                  onError={() => onImageError(selectedImage.id)}
                />
              )}
            </div>
            <div className="viewer-footer">
              <a href={selectedImage.url} target="_blank" rel="noreferrer">Open original image</a>
              <div className="viewer-navigation">
                <button type="button" disabled={selectedIndex <= 0} onClick={() => setSelectedImage(forecasts[selectedIndex - 1])}>← Previous</button>
                <span>{selectedIndex + 1} / {forecasts.length}</span>
                <button type="button" disabled={selectedIndex < 0 || selectedIndex >= forecasts.length - 1} onClick={() => setSelectedImage(forecasts[selectedIndex + 1])}>Next →</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <ProductPicker
        open={pickerOpen}
        currentId={variable}
        favorites={favorites}
        storageError={favoriteStorageError}
        onToggleFavorite={toggleFavorite}
        onPick={id => {
          setVariable(id);
          setPickerOpen(false);
        }}
        onClose={() => setPickerOpen(false)}
      />
    </main>
  );
}
