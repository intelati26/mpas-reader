import { useEffect, useMemo, useState } from 'react';
import { getVariableGroupsForRegion } from './mpas.js';

export default function ProductPicker({
  open,
  region,
  currentId,
  favorites,
  storageError,
  onToggleFavorite,
  onPick,
  onClose,
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(() => new Set());
  const words = query.trim().split(/\s+/).filter(Boolean);
  const searching = words.length > 0;

  const groups = useMemo(() => {
    const regionGroups = getVariableGroupsForRegion(region);
    const variables = regionGroups.flatMap(group => group.variables);
    const matches = product => words.every(word =>
      `${product.label} ${product.id}`.toLowerCase().includes(word.toLowerCase())
    );
    const shown = variables.filter(matches);
    return [
      { label: 'Favorites', variables: shown.filter(product => favorites.includes(product.id)) },
      ...regionGroups.map(group => ({
        label: group.label,
        variables: group.variables.filter(matches),
      })),
    ];
  }, [favorites, region, words.join(' ')]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setExpanded(new Set());
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = event => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="picker-backdrop"
      role="presentation"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="product-picker" role="dialog" aria-modal="true" aria-labelledby="picker-title">
        <header className="picker-header">
          <div>
            <p className="eyebrow">FORECAST PRODUCTS</p>
            <h2 id="picker-title">Choose a variable</h2>
          </div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close product picker">×</button>
        </header>

        <label className="picker-search">
          <span className="visually-hidden">Search products</span>
          <input
            type="search"
            autoFocus
            value={query}
            onChange={event => setQuery(event.target.value)}
            placeholder="Search products"
          />
        </label>

        {storageError && (
          <p className="storage-warning" role="status">
            Favorites are available for this session but could not be saved in this browser.
          </p>
        )}

        <div className="picker-groups">
          {groups.map((group, index) => {
            if (group.variables.length === 0 && (index !== 0 || searching)) return null;
            const isExpanded = searching || expanded.has(group.label);
            return (
              <section className="picker-group" key={group.label}>
                <button
                  className="picker-group-heading"
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => {
                    if (searching) return;
                    setExpanded(previous => {
                      const next = new Set(previous);
                      if (next.has(group.label)) next.delete(group.label);
                      else next.add(group.label);
                      return next;
                    });
                  }}
                >
                  <span className="picker-chevron">{isExpanded ? '▾' : '▸'}</span>
                  <span>{group.label}</span>
                  <span className="picker-count">{group.variables.length}</span>
                </button>
                {isExpanded && (
                  group.variables.length === 0 ? (
                    <p className="picker-empty">Star a product to keep it here.</p>
                  ) : (
                    <div className="picker-products">
                      {group.variables.map(product => {
                        const isFavorite = favorites.includes(product.id);
                        return (
                          <div className={`picker-product${currentId === product.id ? ' selected' : ''}`} key={product.id}>
                            <button className="picker-select" type="button" onClick={() => onPick(product.id)}>
                              <span className="picker-product-name">{product.label}</span>
                              <code>{product.id}</code>
                            </button>
                            <button
                              className={`favorite-button${isFavorite ? ' favorited' : ''}`}
                              type="button"
                              aria-label={`${isFavorite ? 'Remove' : 'Add'} ${product.label} ${isFavorite ? 'from' : 'to'} favorites`}
                              aria-pressed={isFavorite}
                              onClick={() => onToggleFavorite(product.id)}
                            >
                              {isFavorite ? '★' : '☆'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )
                )}
              </section>
            );
          })}
          {searching && groups.every(group => group.variables.length === 0) && (
            <p className="picker-empty">No products match “{query}”.</p>
          )}
        </div>
        <footer className="picker-footer">
          <span>Choose a product to load its forecast images.</span>
          <button type="button" onClick={onClose}>Cancel</button>
        </footer>
      </section>
    </div>
  );
}
