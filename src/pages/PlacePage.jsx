import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, MapPin, Clock, Phone, Star, Navigation, MessageSquare, Trash2, TicketPercent, Store, ShieldAlert
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { trackPlaceView } from '../utils/analytics';
import { isImageUrl, resolveImageUrl, pluralUk, formatDate } from '../utils/format';
import PromoCard from '../components/PromoCard';
import useFavorites from '../hooks/useFavorites';
import { Alert, Badge, EmptyState, Spinner } from '../components/ui';

// Ряд зірок (для показу рейтингу)
function Stars({ value, size = 16 }) {
  return (
    <span className="stars" aria-label={`Оцінка ${value} з 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= Math.round(value) ? 'on' : ''} fill={n <= Math.round(value) ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

// Вибір оцінки зірками
function StarPicker({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const labels = ['', 'Погано', 'Так собі', 'Нормально', 'Добре', 'Чудово'];
  const shown = hover || value;
  return (
    <div className="star-picker" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          className={n <= shown ? 'on' : ''}
          onMouseEnter={() => setHover(n)}
          onClick={() => onChange(n)}
          aria-label={`${n} з 5`}
        >
          <Star size={28} fill={n <= shown ? 'currentColor' : 'none'} />
        </button>
      ))}
      <span className="star-picker-label">{labels[shown]}</span>
    </div>
  );
}

const initialsOf = (name = '') =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

// ==========================================
// СТОРІНКА ЗАКЛАДУ (/places/:id)
// ==========================================
function PlacePage({ user, showToast }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isFavorite, toggleFavorite } = useFavorites(user, showToast);

  const [placeData, setPlaceData] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchPlace = useCallback(() => {
    api.get(`/places/${id}`)
      .then((res) => setPlaceData(res.data))
      .catch((err) => {
        if (err.response?.status === 404) setNotFound(true);
      });
    api.get(`/places/${id}/reviews`)
      .then((res) => setReviews(Array.isArray(res.data) ? res.data : []))
      .catch(() => { });
  }, [id]);

  useEffect(() => {
    setPlaceData(null);
    setNotFound(false);
    fetchPlace();
  }, [fetchPlace]);

  // Перегляд сторінки закладу — для аналітики власника (вимога 121)
  useEffect(() => {
    if (placeData?.place?.is_verified) trackPlaceView(placeData.place.id);
  }, [placeData?.place?.id, placeData?.place?.is_verified]);

  if (notFound) {
    return (
      <div className="page page-narrow">
        <EmptyState icon={Store} title="Заклад не знайдено" text="Можливо, його видалили або він ще проходить перевірку.">
          <Link to="/" className="btn btn-primary">На головну</Link>
        </EmptyState>
      </div>
    );
  }

  if (!placeData?.place) {
    return <div className="page"><Spinner label="Завантажуємо заклад…" /></div>;
  }

  const { place, promotions = [] } = placeData;
  const activePromotions = promotions.filter((p) => !p.end_date || new Date(p.end_date).getTime() > Date.now());
  const hasReviews = reviews.length > 0 && place.rating !== null && place.rating !== undefined;
  const isOwner = user && Number(user.id) === Number(place.merchant_id);
  const myReview = user && reviews.find((r) => Number(r.user_id) === Number(user.id));
  const fullAddress = [place.region_name, place.address].filter(Boolean).join(', ');
  const mapsQuery = encodeURIComponent(`${place.name}, ${fullAddress}`);

  // Розподіл оцінок для «смужок» (скільки п'ятірок, четвірок…)
  const distribution = [5, 4, 3, 2, 1].map((n) => ({
    stars: n,
    count: reviews.filter((r) => Number(r.rating) === n).length
  }));

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (!rating) {
      showToast('Оберіть оцінку від 1 до 5 зірок', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.post(`/places/${id}/reviews`, { rating, comment: comment.trim() });
      showToast(myReview ? 'Відгук оновлено' : 'Дякуємо за відгук!', 'success');
      setComment('');
      setRating(0);
      fetchPlace();
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося зберегти відгук'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Видалити цей відгук?')) return;
    try {
      await api.delete(`/reviews/${reviewId}`);
      showToast('Відгук видалено', 'success');
      fetchPlace();
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося видалити відгук'), 'error');
    }
  };

  return (
    <div className="page place-page">
      <button type="button" className="back-link" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}>
        <ArrowLeft size={16} /> Назад
      </button>

      {!place.is_verified && (
        <Alert type="info">
          Заклад очікує перевірки адміністратором. Поки що його бачите лише ви{user?.role === 'admin' ? ' (як адміністратор) і власник' : ''}.
        </Alert>
      )}

      {/* ===== Шапка закладу ===== */}
      <section className="place-hero">
        <div className="place-hero-logo">
          {isImageUrl(place.logo_url) ? (
            <img src={resolveImageUrl(place.logo_url)} alt={place.name} />
          ) : (
            <span>{place.logo_url || '🏬'}</span>
          )}
        </div>

        <div className="place-hero-main">
          <div className="place-hero-badges">
            {place.category_name && <Badge tone="accent">{place.category_name}</Badge>}
            {isOwner && <Badge tone="success">Ваш заклад</Badge>}
          </div>
          <h1 className="place-hero-title">{place.name}</h1>
          <div className="place-hero-rating">
            {hasReviews ? (
              <>
                <Stars value={Number(place.rating)} />
                <strong>{Number(place.rating).toFixed(1)}</strong>
                <span className="muted">
                  · {reviews.length} {pluralUk(reviews.length, ['відгук', 'відгуки', 'відгуків'])}
                </span>
              </>
            ) : (
              <Badge tone="success">Новий заклад</Badge>
            )}
          </div>
        </div>

        <div className="place-hero-actions">
          {place.phone && (
            <a className="btn btn-primary" href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>
              <Phone size={16} /> Зателефонувати
            </a>
          )}
          <a
            className="btn btn-secondary"
            href={`https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation size={16} /> Маршрут
          </a>
        </div>
      </section>

      <div className="place-layout">
        {/* ===== Основна колонка ===== */}
        <div className="place-main">
          <section>
            <div className="section-head">
              <h2 className="section-title">
                <TicketPercent size={20} className="section-title-icon" />
                Активні акції
                {activePromotions.length > 0 && <span className="count-badge">{activePromotions.length}</span>}
              </h2>
            </div>

            {activePromotions.length === 0 ? (
              <EmptyState
                icon={TicketPercent}
                title="Зараз акцій немає"
                text={isOwner ? 'Додайте першу акцію в кабінеті — вона з’явиться тут.' : 'Збережіть заклад у пам’яті й загляньте пізніше.'}
              >
                {isOwner && <Link to="/merchant" className="btn btn-primary">Додати акцію</Link>}
              </EmptyState>
            ) : (
              <div className="promotions-grid place-promos">
                {activePromotions.map((promo) => (
                  <PromoCard
                    key={promo.id}
                    promo={{ ...promo, place_name: place.name }}
                    showPlace={false}
                    isFavorite={isFavorite(promo.id)}
                    onToggleFavorite={place.is_verified ? toggleFavorite : undefined}
                    onExpire={(pid) =>
                      setPlaceData((prev) => ({ ...prev, promotions: prev.promotions.filter((p) => p.id !== pid) }))
                    }
                  />
                ))}
              </div>
            )}
          </section>

          {/* ===== Відгуки ===== */}
          <section className="reviews-section">
            <div className="section-head">
              <h2 className="section-title">
                <MessageSquare size={20} className="section-title-icon" />
                Відгуки
                {reviews.length > 0 && <span className="count-badge">{reviews.length}</span>}
              </h2>
            </div>

            <div className="reviews-top">
              <div className="reviews-summary panel">
                <div className="reviews-score">{hasReviews ? Number(place.rating).toFixed(1) : '—'}</div>
                <Stars value={hasReviews ? Number(place.rating) : 0} size={18} />
                <div className="muted reviews-total">
                  {reviews.length
                    ? `${reviews.length} ${pluralUk(reviews.length, ['відгук', 'відгуки', 'відгуків'])}`
                    : 'Ще немає оцінок'}
                </div>
                <div className="reviews-bars">
                  {distribution.map(({ stars, count }) => (
                    <div key={stars} className="reviews-bar">
                      <span>{stars}</span>
                      <div className="reviews-bar-track">
                        <div className="reviews-bar-fill" style={{ width: `${reviews.length ? (count / reviews.length) * 100 : 0}%` }} />
                      </div>
                      <span className="muted">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="review-form panel">
                {!user ? (
                  <div className="review-login">
                    <h3>Були тут?</h3>
                    <p className="muted">Увійдіть, щоб оцінити заклад і допомогти іншим.</p>
                    <Link to="/login" state={{ from: `/places/${id}` }} className="btn btn-primary">
                      Увійти й залишити відгук
                    </Link>
                  </div>
                ) : isOwner ? (
                  <div className="review-login">
                    <ShieldAlert size={22} className="muted" />
                    <h3>Це ваш заклад</h3>
                    <p className="muted">Власник не може оцінювати власний заклад — так рейтинг лишається чесним.</p>
                  </div>
                ) : !place.is_verified ? (
                  <div className="review-login">
                    <h3>Відгуки відкриються після перевірки</h3>
                  </div>
                ) : (
                  <form onSubmit={handleAddReview} className="form-stack">
                    <h3>{myReview ? 'Оновити свій відгук' : 'Ваша оцінка'}</h3>
                    <StarPicker value={rating} onChange={setRating} />
                    <div className="field-control">
                      <textarea
                        className="input"
                        placeholder="Що сподобалось, а що ні? (необов'язково)"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        rows={3}
                        maxLength={2000}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={submitting || !rating}>
                      {submitting ? 'Зберігаю…' : myReview ? 'Оновити відгук' : 'Опублікувати'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {reviews.length > 0 && (
              <ul className="review-list">
                {reviews.map((r) => {
                  const own = user && Number(user.id) === Number(r.user_id);
                  const canDelete = user && (user.role === 'admin' || own);
                  return (
                    <li key={r.id} className="review-item">
                      <span className="avatar">{initialsOf(r.full_name)}</span>
                      <div className="review-body">
                        <div className="review-head">
                          <strong>{r.full_name}</strong>
                          {own && <Badge tone="accent">Ваш відгук</Badge>}
                          <span className="muted review-date">{formatDate(r.created_at)}</span>
                        </div>
                        <Stars value={r.rating} size={14} />
                        {r.comment && <p className="review-text">{r.comment}</p>}
                      </div>
                      {canDelete && (
                        <button
                          type="button"
                          className="icon-btn review-delete"
                          onClick={() => handleDeleteReview(r.id)}
                          title={own ? 'Видалити свій відгук' : 'Видалити як адміністратор'}
                          aria-label="Видалити відгук"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* ===== Бічна колонка: контакти й карта ===== */}
        <aside className="place-aside">
          <div className="panel place-info">
            <h3 className="panel-title">Інформація</h3>
            <ul className="info-list">
              {fullAddress && (
                <li>
                  <MapPin size={18} />
                  <div>
                    <span className="info-label">Адреса</span>
                    <span>{fullAddress}</span>
                  </div>
                </li>
              )}
              {place.working_hours && (
                <li>
                  <Clock size={18} />
                  <div>
                    <span className="info-label">Графік роботи</span>
                    <span>{place.working_hours}</span>
                  </div>
                </li>
              )}
              {place.phone && (
                <li>
                  <Phone size={18} />
                  <div>
                    <span className="info-label">Телефон</span>
                    <a href={`tel:${place.phone.replace(/[^\d+]/g, '')}`}>{place.phone}</a>
                  </div>
                </li>
              )}
            </ul>

            {fullAddress && (
              <div className="place-map">
                <iframe
                  title={`Карта: ${place.name}`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  src={`https://maps.google.com/maps?q=${mapsQuery}&z=15&output=embed`}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default PlacePage;