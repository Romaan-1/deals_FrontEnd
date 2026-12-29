import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, MapPin, Store } from 'lucide-react';
import PromoImage from './PromoImage';
import PromoCountdown from './PromoCountdown';
import { formatDate, isImageUrl } from '../utils/format';
import { discountTone } from '../utils/discount';

// Фото, термін, умови та заклад акції - спільне для вікна деталей і сторінки /promo/:id
function PromoDetails({ promo, expired = false, onExpire, showPlace = true }) {
  const navigate = useNavigate();
  const address = [promo.region_name, promo.address].filter(Boolean).join(', ');

  return (
    <>
      <div className={`promo-media ${isImageUrl(promo.image_url) ? 'promo-media-lg' : ''}`}>
        <PromoImage src={promo.image_url} alt={promo.title} />
        <span className={`discount-badge tone-${discountTone(promo.discount_value)}`}>
          {promo.discount_value || 'Знижка'}
        </span>
        {expired && <span className="expired-badge">Завершена</span>}
      </div>

      <div className="promo-modal-dates">
        {!expired && <PromoCountdown endDate={promo.end_date} onExpire={onExpire} />}
        <span className="promo-modal-date">
          <CalendarDays size={14} />
          {promo.end_date ? `${expired ? 'Діяла' : 'Діє'} до ${formatDate(promo.end_date)}` : 'Без обмеження терміну'}
        </span>
      </div>

      <h4 className="promo-modal-subtitle">Умови акції</h4>
      <p className="promo-modal-text">
        {promo.description || 'Заклад не вказав додаткових умов. Уточніть деталі на місці.'}
      </p>

      {showPlace && (
        <button type="button" className="promo-modal-place" onClick={() => navigate(`/places/${promo.place_id}`)}>
          <span className="promo-modal-place-icon">
            <Store size={18} />
          </span>
          <span className="promo-modal-place-info">
            <strong>{promo.place_name || 'Заклад'}</strong>
            {address && (
              <span>
                <MapPin size={12} /> {address}
              </span>
            )}
          </span>
          <ChevronRight size={18} />
        </button>
      )}
    </>
  );
}

export default PromoDetails;
