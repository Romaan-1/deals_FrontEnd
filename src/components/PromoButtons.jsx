import { ExternalLink, Heart, Share2 } from 'lucide-react';
import { trackPromoClick } from '../utils/analytics';
import { nativeShare } from '../utils/share';

// Кнопки під деталями акції: поділитися, обране, перехід за посиланням закладу
function PromoButtons({ promo, expired = false, isFavorite, onToggleFavorite, shareOpen, onToggleShare }) {
  const link = promo.link_url && promo.link_url.trim();

  const share = async () => {
    if (!(await nativeShare(promo))) onToggleShare();
  };

  const openLink = () => {
    trackPromoClick(promo.id);
    window.open(link.startsWith('http') ? link : `https://${link}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {!expired && (
        <button type="button" className="btn btn-secondary promo-share-btn" onClick={share} aria-expanded={shareOpen}>
          <Share2 size={16} /> Поділитися
        </button>
      )}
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
}

export default PromoButtons;
