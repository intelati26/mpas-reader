import { useEffect, useMemo, useState } from 'react';
import {
  ALL_VARIABLES,
  CYCLE_HOURS,
  HOURS,
  MODELS,
  REGIONS,
  getImageUrl,
  getTodayUtc,
  isVariableAvailableForRegion,
} from './mpas.js';
import ProductPicker from './ProductPicker.jsx';

function getValidTimeLabel(date, cycle, hour) {
  const validTime = new Date(Date.UTC(
    Number(date.slice(0, 4)),
    Number(date.slice(4, 6)) - 1,
    Number(date.slice(6, 8)),
    Number(cycle) + Number(hour)
  ));
  const timestamp = validTime.toISOString();
  return `${timestamp.slice(0, 10).replace(/-/g, '')} ${timestamp.slice(11, 16)}Z`;
}

function buildForecasts({ model, date, cycle, region, variable, hour }) {
  const hours = hour === 'all' ? HOURS : [hour];
  return hours.map(forecastHour => ({
    id: `${model}_${region}_${variable}_${date}${cycle}_${forecastHour}`,
    model,
    region,
    variable,
    date,
    cycle,
    hour: forecastHour,
    url: getImageUrl({ model, region, variable, date, cycle, hour: forecastHour }),
  }));
}

export default function App() {
  const [date, setDate] = useState(getTodayUtc);
  const [model, setModel] = useState(MODELS[0].id);
  const [cycle, setCycle] = useState('06');
  const [region, setRegion] = useState(REGIONS[0].id);
  const [variable, setVariable] = useState('cref');
  const [hour, setHour] = useState('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [failedImages, setFailedImages] = useState(() => new Set());
  const [favorites, setFavorites] = useState([]);
  const [favoriteStorageError, setFavoriteStorageError] = useState(false);

  const today = getTodayUtc();
  const forecasts = useMemo(
    () => buildForecasts({ model, date, cycle, region, variable, hour }),
    [model, date, cycle, region, variable, hour]
  );
  const modelLabel = MODELS.find(item => item.id === model)?.label ?? model;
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

  const updateRegion = value => {
    setRegion(value);
    if (!isVariableAvailableForRegion(variable, value)) setVariable('cref');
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
            <p className="forecast-date">Cycle {date} {cycle}Z</p>
          </div>

          <div className="filters">
            <label className="control">
              <span>Model</span>
              <select value={model} onChange={event => setModel(event.target.value)}>
                {MODELS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>

            <label className="control">
              <span>Region</span>
              <select value={region} onChange={event => updateRegion(event.target.value)}>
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
              <span>Cycle date (UTC)</span>
              <input
                type="date"
                max={`${today.slice(0, 4)}-${today.slice(4, 6)}-${today.slice(6, 8)}`}
                value={`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`}
                onChange={event => updateDate(event.target.value)}
              />
            </label>

            <label className="control">
              <span>Cycle hour (UTC)</span>
              <select value={cycle} onChange={event => setCycle(event.target.value)}>
                {CYCLE_HOURS.map(item => <option key={item} value={item}>{item}:00Z</option>)}
              </select>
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
          <span>{modelLabel} · cycle {date}{cycle}Z · valid {hour === 'all' ? 'F00–F48' : `F${hour}`}</span>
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
                  <span>{regionLabel} · {getValidTimeLabel(date, cycle, item.hour)}</span>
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
                <p>{modelLabel} · cycle {selectedImage.date}{selectedImage.cycle}Z · valid {getValidTimeLabel(selectedImage.date, selectedImage.cycle, selectedImage.hour)}</p>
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
        region={region}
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
