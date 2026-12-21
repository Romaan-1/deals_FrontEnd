import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, HeartOff, Trash2 } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { pluralUk } from '../utils/format';
import PromoCard from '../components/PromoCard';
import { EmptyState, PageHeader, Tabs } from '../components/ui';

// ==========================================
// СТОРІНКА ОБРАНОГО (/favorites)
// ==========================================
function FavoritesPage({ showToast }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('active');

  useEffect(() => {
    api.get('/favorites')
      .then((res) => setItems(Array.isArray(res.data) ? res.data : []))
      .catch((err) => showToast(errorMessage(err, 'Не вдалося завантажити обране'), 'error'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const isExpired = (p) => p.is_expired || (p.end_date && new Date(p.end_date).getTime() <= Date.now());
  const active = items.filter((p) => !isExpired(p));
  const expired = items.filter(isExpired);
  const shown = filter === 'active' ? active : expired;

  const remove = async (promoId) => {
    const prev = items;
    setItems((list) => list.filter((p) => Number(p.promotion_id || p.id) !== Number(promoId)));
    try {
      await api.delete(`/favorites/${promoId}`);
      showToast('Видалено з обраного', 'success');
    } catch (err) {
      setItems(prev);
      showToast(errorMessage(err, 'Не вдалося видалити'), 'error');
    }
  };

  const clearExpired = async () => {
    if (!window.confirm(`Прибрати ${expired.length} ${pluralUk(expired.length, ['завершену акцію', 'завершені акції', 'завершених акцій'])} з обраного?`)) return;
    await Promise.allSettled(expired.map((p) => api.delete(`/favorites/${p.promotion_id || p.id}`)));
    setItems((list) => list.filter((p) => !isExpired(p)));
    showToast('Завершені акції прибрано', 'success');
  };

  // Позначаємо акцію завершеною, коли таймер дійшов до нуля
  const markExpired = (promoId) =>
    setItems((list) => list.map((p) => (Number(p.promotion_id || p.id) === Number(promoId) ? { ...p, is_expired: true } : p)));

  return (
    <div className="page">
      <PageHeader
        eyebrow={<><Heart size={14} /> Обране</>}
        title="Збережені акції"
        subtitle="Усе, що ви зберегли, в одному місці. Завершені акції ми відкладаємо окремо."
        actions={
          filter === 'expired' && expired.length > 0 && (
            <button type="button" className="btn btn-danger-soft" onClick={clearExpired}>
              <Trash2 size={16} /> Прибрати завершені
            </button>
          )
        }
      />

      {!loading && items.length > 0 && (
        <div className="toolbar">
          <Tabs
            active={filter}
            onChange={setFilter}
            tabs={[
              { key: 'active', label: 'Активні', count: active.length },
              { key: 'expired', label: 'Завершені', count: expired.length }
            ]}
          />
        </div>
      )}

      {loading ? (
        <div className="promotions-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card skeleton-card" aria-hidden="true">
              <div className="skeleton sk-media" />
              <div className="skeleton sk-line w80" />
              <div className="skeleton sk-line w50" />
              <div className="skeleton sk-button" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={HeartOff}
          title="Тут поки порожньо"
          text="Натискайте на сердечко на картці акції — і вона збережеться тут, щоб ви не загубили вигідну пропозицію."
        >
          <Link to="/" className="btn btn-primary">Переглянути акції</Link>
        </EmptyState>
      ) : shown.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={filter === 'active' ? 'Активних акцій в обраному немає' : 'Завершених акцій немає'}
          text={filter === 'active' ? 'Усі збережені акції вже закінчились. Знайдіть нові на головній.' : 'Усі збережені акції ще діють.'}
        >
          {filter === 'active' && <Link to="/" className="btn btn-primary">До каталогу</Link>}
        </EmptyState>
      ) : (
        <div className="promotions-grid">
          {shown.map((promo) => {
            const pid = promo.promotion_id || promo.id;
            return (
              <PromoCard
                key={pid}
                promo={{ ...promo, id: pid }}
                isFavorite
                onToggleFavorite={remove}
                onExpire={markExpired}
                expired={filter === 'expired'}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FavoritesPage;
