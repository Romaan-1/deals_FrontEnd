import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Hourglass } from 'lucide-react';
import api from '../api/client';
import PromoCountdown from './PromoCountdown';
import PromoImage from './PromoImage';
import PromoModal from './PromoModal';

const WITHIN_HOURS = 24 * 7; // акції, що закінчуються протягом тижня
const LIMIT = 3;

// Блок «Встигніть забрати» на головній. Якщо таких акцій немає — не показується.
function EndingSoon({ regionId, isFavorite, onToggleFavorite, onShowAll }) {
  const [promos, setPromos] = useState([]);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const params = { sort: 'ending_soon', ending_within_hours: WITHIN_HOURS, limit: LIMIT, offset: 0 };
    if (regionId) params.region_id = regionId;
    api
      .get('/promotions', { params })
      .then((res) => !cancelled && setPromos(Array.isArray(res.data) ? res.data : []))
      .catch(() => !cancelled && setPromos([]));
    return () => {
      cancelled = true;
    };
  }, [regionId]);

  const remove = (id) => setPromos((prev) => prev.filter((p) => p.id !== id));
  const close = useCallback(() => setSelected(null), []);

  if (promos.length === 0) return null;

  return (
    <section className="ending-section">
      <div className="section-head">
        <h3 className="section-title">
          <Hourglass size={19} className="section-title-icon" /> Встигніть забрати
        </h3>
        <button type="button" className="ending-all" onClick={onShowAll}>
          Усі <ArrowRight size={15} />
        </button>
      </div>

      <div className="ending-grid">
        {promos.map((promo) => (
          <button key={promo.id} type="button" className="ending-card" onClick={() => setSelected(promo)}>
            <span className="ending-media">
              <PromoImage src={promo.image_url} />
            </span>
            <span className="ending-info">
              <span className="ending-top">
                <span className="ending-discount">{promo.discount_value}</span>
                <span className="ending-place">{promo.place_name}</span>
              </span>
              <span className="ending-title">{promo.title}</span>
              <PromoCountdown short endDate={promo.end_date} onExpire={() => remove(promo.id)} />
            </span>
          </button>
        ))}
      </div>

      {selected && (
        <PromoModal
          promo={selected}
          onClose={close}
          isFavorite={isFavorite(selected.id)}
          onToggleFavorite={onToggleFavorite}
        />
      )}
    </section>
  );
}

export default EndingSoon;
