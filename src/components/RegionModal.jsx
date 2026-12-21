import { useState } from 'react';
import { Search, MapPin, Globe, Plus, Check } from 'lucide-react';
import { Modal } from './ui';

// Вікно вибору міста. Якщо міста немає в списку — його можна додати (для авторизованих).
function RegionModal({ open, onClose, regions, activeRegion, onSelect, onAddCity, canAdd }) {
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const filtered = regions.filter((r) => r.name.toLowerCase().includes(q));
  const exactMatch = regions.some((r) => r.name.toLowerCase() === q);

  const choose = (region) => {
    onSelect(region);
    setQuery('');
    onClose();
  };

  const add = async () => {
    if (!query.trim()) return;
    const ok = await onAddCity(query.trim());
    if (ok) setQuery('');
  };

  return (
    <Modal open={open} onClose={onClose} title="Оберіть місто" size="sm">
      <div className="field-control with-icon region-search">
        <Search size={17} className="field-icon" />
        <input
          className="input"
          autoFocus
          placeholder="Назва міста…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (filtered.length === 1) choose(filtered[0]);
              else if (!filtered.length && q) add();
            }
          }}
        />
      </div>

      <div className="region-list">
        {!q && (
          <button type="button" className={`region-item ${!activeRegion ? 'active' : ''}`} onClick={() => choose(null)}>
            <Globe size={17} />
            <span>Усі міста України</span>
            {!activeRegion && <Check size={16} className="region-check" />}
          </button>
        )}

        {filtered.map((r) => (
          <button
            key={r.id}
            type="button"
            className={`region-item ${activeRegion?.id === r.id ? 'active' : ''}`}
            onClick={() => choose(r)}
          >
            <MapPin size={17} />
            <span>{r.name}</span>
            {activeRegion?.id === r.id && <Check size={16} className="region-check" />}
          </button>
        ))}

        {q && !exactMatch && (
          <button type="button" className="region-item region-add" onClick={add}>
            <Plus size={17} />
            <span>
              {canAdd ? <>Додати місто «{query.trim()}»</> : <>Увійдіть, щоб додати «{query.trim()}»</>}
            </span>
          </button>
        )}

        {q && !filtered.length && (
          <p className="region-empty">Такого міста ще немає в списку.</p>
        )}
      </div>
    </Modal>
  );
}

export default RegionModal;
