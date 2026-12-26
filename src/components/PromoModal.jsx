import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, ExternalLink, Heart, MapPin, Store } from 'lucide-react';
import { Modal } from './ui';
import PromoImage from './PromoImage';
import PromoCountdown from './PromoCountdown';
import { formatDate, isImageUrl } from '../utils/format';
import { discountTone } from '../utils/discount';
import { trackPromoClick } from '../utils/analytics';

// Вікно «Деталі акції»: велике фото, умови, термін дії та перехід до закладу
function PromoModal({ promo, onClose, isFavorite, onToggleFavorite, showPlace = true, expired = false }) {
  const navigate = useNavigate();
  const link = promo.link_url && promo.link_url.trim();
  const address = [promo.region_name, promo.address].filter(Boolean).join(', ');

  const openLink = () => {
    trackPromoClick(promo.id);
    window.open(link.startsWith('http') ? link : `https://${link}`, '_blank', 'noopener,noreferrer');
  };

  const footer = (
    <>
      {onToggleFavorite && (
        <button
          type="button"
          className={`btn btn-secondary promo-modal-fav ${isFavorite ? 'active' : ''}`}
          onClick={() => onToggleFavorite(promo.id)}
          aria-pressed={Boolean(isFavorite)}
        >
          <Heart size={16} fill={isFavorite ? 'currentColor' : 'none'} />
          {isFavorite ? 'В обраному' : 'В обране'}
        </button>
      )}
      {link && !expired && (
        <button type="button" className="btn btn-primary" onClick={openLink}>
          <ExternalLink size={16} /> Перейти до акції
        </button>
      )}
    </>
  );

  // Портал у body: картка має transform при наведенні, і вікно всередині неї «з'їжджало» б
  return createPortal(
    <Modal open title={promo.title || 'Акційна пропозиція'} onClose={onClose} footer={footer}>
      <div className={`promo-media ${isImageUrl(promo.image_url) ? 'promo-media-lg' : ''}`}>
        <PromoImage src={promo.image_url} alt={promo.title} />
        <span className={`discount-badge tone-${discountTone(promo.discount_value)}`}>
          {promo.discount_value || 'Знижка'}
        </span>
        {expired && <span className="expired-badge">Завершена</span>}
      </div>

      <div className="promo-modal-dates">
        {!expired && <PromoCountdown endDate={promo.end_date} onExpire={onClose} />}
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
    </Modal>,
    document.body
  );
}

export default PromoModal;
