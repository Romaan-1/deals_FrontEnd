import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RotateCcw, SearchX, WifiOff } from 'lucide-react';
import api from '../api/client';
import useFavorites from '../hooks/useFavorites';
import PromoDetails from '../components/PromoDetails';
import PromoButtons from '../components/PromoButtons';
import SharePanel from '../components/SharePanel';
import { Alert, EmptyState, Spinner } from '../components/ui';
import { trackPromoView } from '../utils/analytics';
import '../styles/share.css';


// СТОРІНКА АКЦІЇ (/promo/:id) - сюди веде посилання «Поділитися»
function PromoPage({ user, showToast }) {
  const { id } = useParams();
  const { isFavorite, toggleFavorite } = useFavorites(user, showToast);
  const [promo, setPromo] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | missing | error
  const [shareOpen, setShareOpen] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    setStatus('loading');
    api
      .get(`/promotions/${id}`)
      .then((res) => {
        if (cancelled) return;
        setPromo(res.data);
        setStatus('ready');
      })
      .catch((err) => !cancelled && setStatus(err.response?.status === 404 ? 'missing' : 'error'));
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => load(), [load]);

  const title = status === 'ready' ? promo.title : null;
  useEffect(() => {
    if (!title) return undefined;
    const previous = document.title;
    document.title = `${title} - PromoHUB`;
    return () => {
      document.title = previous.startsWith(title) ? 'PromoHUB - акції та знижки вашого міста' : previous;
    };
  }, [title]);

  const expired = Boolean(promo?.is_expired);
  useEffect(() => {
    if (status === 'ready' && !expired) trackPromoView(promo.id);
  }, [status, expired, promo?.id]);

  const markExpired = useCallback(() => setPromo((p) => ({ ...p, is_expired: true })), []);

  if (status === 'loading') return <div className="page"><Spinner label="Завантажуємо акцію…" /></div>;

  if (status === 'missing') {
    return (
      <div className="page page-narrow">
        <EmptyState icon={SearchX} title="Акцію не знайдено" text="Можливо, її прибрав заклад. Подивіться інші пропозиції в каталозі.">
          <Link to="/" className="btn btn-primary">До всіх акцій</Link>
        </EmptyState>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="page page-narrow">
        <EmptyState icon={WifiOff} title="Не вдалося завантажити акцію" text="Перевірте інтернет і спробуйте ще раз.">
          <button type="button" className="btn btn-primary" onClick={load}>
            <RotateCcw size={16} /> Спробувати ще раз
          </button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page promo-page">
      <Link to="/" className="back-link">
        <ArrowLeft size={16} /> Усі акції
      </Link>
      <article className="panel promo-page-card">
        <h1 className="page-title promo-page-title">{promo.title}</h1>
        {expired && <Alert type="info">Ця акція вже завершилась. У каталозі є інші актуальні знижки.</Alert>}
        <PromoDetails promo={promo} expired={expired} onExpire={markExpired} />
        <div className="promo-page-actions">
          {shareOpen && <SharePanel promo={promo} />}
          {expired ? (
            <Link to="/" className="btn btn-primary">До всіх акцій</Link>
          ) : (
            <PromoButtons
              promo={promo}
              isFavorite={isFavorite(promo.id)}
              onToggleFavorite={toggleFavorite}
              shareOpen={shareOpen}
              onToggleShare={() => setShareOpen((v) => !v)}
            />
          )}
        </div>
      </article>
    </div>
  );
}

export default PromoPage;
