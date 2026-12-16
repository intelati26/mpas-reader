import { useEffect, useState } from 'react';
import { HOURS } from './mpas.js';

export default function ForecastTimeline({ hour, onChange, getHourLabel }) {
  const [playing, setPlaying] = useState(false);
  const index = Number(hour);

  useEffect(() => {
    if (!playing) return undefined;
    if (index >= HOURS.length - 1) {
      setPlaying(false);
      return undefined;
    }

    const timer = window.setTimeout(() => {
      onChange(String(index + 1).padStart(2, '0'));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [index, onChange, playing]);

  const pickHour = value => {
    setPlaying(false);
    onChange(value);
  };

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (index >= HOURS.length - 1) onChange(HOURS[0]);
    setPlaying(true);
  };

  return (
    <section className="forecast-timeline" aria-label="Forecast timeline">
      <div className="timeline-heading">
        <div>
          <p className="eyebrow">VALID TIME</p>
          <strong>{getHourLabel(hour)}</strong>
        </div>
        <label className="timeline-picker">
          <span className="visually-hidden">Choose forecast hour</span>
          <select value={hour} onChange={event => pickHour(event.target.value)}>
            {HOURS.map(item => (
              <option key={item} value={item}>{getHourLabel(item)}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="timeline-controls">
        <button type="button" onClick={() => pickHour(HOURS[Math.max(0, index - 1)])} disabled={index === 0} aria-label="Previous forecast hour">
          ‹
        </button>
        <input
          type="range"
          min="0"
          max={HOURS.length - 1}
          step="1"
          value={index}
          onChange={event => pickHour(HOURS[Number(event.target.value)])}
          aria-label="Forecast hour timeline"
        />
        <button className="timeline-play" type="button" onClick={togglePlay} aria-label={playing ? 'Pause forecast animation' : 'Play forecast animation'}>
          {playing ? 'Ⅱ' : '▶'}
        </button>
        <button type="button" onClick={() => pickHour(HOURS[Math.min(HOURS.length - 1, index + 1)])} disabled={index === HOURS.length - 1} aria-label="Next forecast hour">
          ›
        </button>
      </div>

      <div className="timeline-endpoints" aria-hidden="true">
        <span>F{HOURS[0]}</span>
        <span>F{HOURS.at(-1)}</span>
      </div>
    </section>
  );
}
