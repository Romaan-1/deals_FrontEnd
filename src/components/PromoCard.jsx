import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Gift, Store, MapPin, Share2 } from 'lucide-react';
import { discountTone } from '../utils/discount';
import PromoCountdown from './PromoCountdown';
import PromoImage from './PromoImage';
import PromoModal from './PromoModal';
import useTrackView from '../hooks/useTrackView';
import { trackPromoClick } from '../utils/analytics';
import { nativeShare } from '../utils/share';

// Картка акції - однакова на головній, сторінці закладу та в обраному
function PromoCard({ promo, isFavorite, onToggleFavorite, onExpire, showPlace = true, expired = false }) {
  const navigate = useNavigate();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const openDetails = (share = false) => {
    setSharing(share);
    setDetailsOpen(true);
  };
  const closeDetails = useCallback(() => setDetailsOpen(false), []);
  // На телефоні - системне меню, на комп'ютері - вікно деталей із кнопками месенджерів
  const share = async () => {
    if (!(await nativeShare(promo))) openDetails(true);
  };
  const goToPlace = () => navigate(`/places/${promo.place_id}`);
  const viewRef = useTrackView(promo.id, !expired); // перегляд для аналітики закладу

  const takeOffer = () => {
    trackPromoClick(promo.id);
    const link = promo.link_url && promo.link_url.trim();
    if (link) {
      window.open(link.startsWith('http') ? link : `https://${link}`, '_blank', 'noopener,noreferrer');
    } else {
      goToPlace();
    }
  };

  return (
    <article ref={viewRef} className={`card promo-card ${expired ? 'is-expired' : ''}`}>
      {onToggleFavorite && (
        <button
          type="button"
          className={`fav-btn ${isFavorite ? 'active' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(promo.id);
          }}
          title={isFavorite ? 'Видалити з обраного' : 'Зберегти в обране'}
          aria-label={isFavorite ? 'Видалити з обраного' : 'Зберегти в обране'}
          aria-pressed={Boolean(isFavorite)}
        >
          <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      )}

      <div>
        {/* Клік по фото або назві відкриває деталі акції */}
        <div className="promo-media promo-media-click" onClick={() => openDetails()}>
          <PromoImage src={promo.image_url} alt={promo.title} />
          <span className={`discount-badge tone-${discountTone(promo.discount_value)}`}>{promo.discount_value || 'Знижка'}</span>
          {expired && <span className="expired-badge">Завершена</span>}
        </div>

        <h4 className="promo-title">
          <button type="button" className="promo-title-btn" onClick={() => openDetails()}>
            {promo.title || 'Акційна пропозиція'}
          </button>
        </h4>

        {showPlace ? (
          <>
            <p className="promo-place">
              <Store size={14} /> {promo.place_name || 'Заклад'}
            </p>
            <p className="promo-address">
              <MapPin size={13} /> {[promo.region_name, promo.address].filter(Boolean).join(', ') || 'Адреса закладу'}
            </p>
          </>
        ) : (
          promo.description && <p className="promo-description">{promo.description}</p>
        )}

        {!expired && (
          <div className="promo-timer">
            <PromoCountdown endDate={promo.end_date} onExpire={() => onExpire?.(promo.id)} />
          </div>
        )}
      </div>

      <div className="promo-actions">
        <button type="button" className="btn btn-primary promo-take-btn" onClick={takeOffer} disabled={expired}>
          <Gift size={16} /> {expired ? 'Акція завершилась' : 'Забрати'}
        </button>
        {showPlace && (
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={goToPlace}
            title="Перейти до закладу"
            aria-label="Перейти до закладу"
          >
            <Store size={17} />
          </button>
        )}
        {!expired && (
          <button type="button" className="btn btn-secondary btn-icon" onClick={share} title="Поділитися" aria-label="Поділитися">
            <Share2 size={17} />
          </button>
        )}
      </div>

      {detailsOpen && (
        <PromoModal
          promo={promo}
          onClose={closeDetails}
          isFavorite={isFavorite}
          onToggleFavorite={onToggleFavorite}
          showPlace={showPlace}
          expired={expired}
          startSharing={sharing}
        />
      )}
    </article>
  );
}

export default PromoCard;