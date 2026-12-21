import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  X, MapPin, ChevronDown, ChevronLeft, ChevronRight, Check, Heart, Store, Sparkles, Gift,
  Star, Plus, SearchX, RotateCcw, Flame, ArrowRight, TicketPercent, Building2
} from 'lucide-react';
import api from '../api/client';
import { isImageUrl, resolveImageUrl, pluralUk } from '../utils/format';
import CategoryIcon from '../components/CategoryIcon';
import PromoCard from '../components/PromoCard';
import useFavorites from '../hooks/useFavorites';
import useDebouncedValue from '../hooks/useDebouncedValue';

const PAGE_SIZE = 12; // скільки карток довантажувати за раз (вимога 102)
const DISCOUNT_PARAMS = { '30': { min_discount: 30 }, '50': { min_discount: 50 }, urgent: { ending_within_hours: 24 } };

// ==========================================
// 2. ГОЛОВНА СТОРІНКА (MAIN CATALOG)
// ==========================================
const HOW_IT_WORKS_STEPS = [
  { icon: MapPin, title: 'Оберіть місто', text: 'Покажемо акції закладів саме поруч із вами.' },
  { icon: Heart, title: 'Зберігайте вигідне', text: 'Додавайте пропозиції в обране, щоб не загубити їх.' },
  { icon: Gift, title: 'Забирайте знижку', text: 'Натисніть «Забрати» і скористайтеся акцією в закладі чи онлайн.' }
];

const DISCOUNT_CHIPS = [
  { key: 'all', label: 'Усі пропозиції' },
  { key: '30', label: 'Знижка від 30%' },
  { key: '50', label: 'Хіти від 50%' },
  { key: 'urgent', label: 'Останні 24 год' }
];

function PromoCardSkeleton() {
  return (
    <div className="card skeleton-card" aria-hidden="true">
      <div className="skeleton sk-media" />
      <div className="skeleton sk-line w80" />
      <div className="skeleton sk-line w50" />
      <div className="skeleton sk-line w40" />
      <div className="skeleton sk-button" />
    </div>
  );
}

function PlaceCardSkeleton() {
  return (
    <div className="place-card skeleton-card" aria-hidden="true">
      <div className="skeleton sk-logo" />
      <div style={{ flex: 1 }}>
        <div className="skeleton sk-line w60" />
        <div className="skeleton sk-line w40" style={{ marginBottom: 0 }} />
      </div>
    </div>
  );
}

function MainPage({ user, activeRegion, searchQuery, showToast, onClearSearch, onResetRegion }) {
  const [promotions, setPromotions] = useState([]);
  const [popularPlaces, setPopularPlaces] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedPromoModal, setSelectedPromoModal] = useState(null);
  const [sortBy, setSortBy] = useState('newest');
  const [discountFilter, setDiscountFilter] = useState('all');
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [loadingPromos, setLoadingPromos] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [totalPromos, setTotalPromos] = useState(0);
  const requestRef = useRef(0);
  // Пошук із затримкою 250 мс — не шлемо запит на кожну літеру (вимога 103)
  const debouncedSearch = useDebouncedValue((searchQuery || '').trim(), 250);
  const [loadingPlaces, setLoadingPlaces] = useState(true);
  const [catScroll, setCatScroll] = useState({ left: false, right: false });
  const categoriesRef = useRef(null);
  const location = useLocation();
  const { isFavorite, toggleFavorite } = useFavorites(user, showToast);

  const isMerchant = Boolean(user && (user.role === 'merchant' || user.role === 'admin'));
  const businessLink = isMerchant ? '/merchant' : '/register';

  const sortOptions = [
    { key: 'newest', label: 'Найновіші' },
    { key: 'discount', label: 'Найбільша знижка' },
    { key: 'ending_soon', label: 'Скоро закінчуються' },
    { key: 'rating', label: 'За рейтингом закладу' }
  ];

  const currentSort = sortOptions.find((opt) => opt.key === sortBy) || sortOptions[0];
  const navigate = useNavigate();
  const categoryNameById = categories.reduce((acc, c) => {
    acc[Number(c.id)] = c.name;
    return acc;
  }, {});

  // Фільтри й сортування виконує бекенд; тут лише прибираємо картки, що прострочились під час перегляду
  const isNotExpired = (p) => !p.end_date || new Date(p.end_date).getTime() > Date.now();
  const activePromotions = promotions.filter(isNotExpired);
  const hasMore = promotions.length < totalPromos;

  // Заклади з активними акціями — першими
  const sortedPlaces = [...popularPlaces].sort(
    (a, b) => Number(b.active_promos_count || 0) - Number(a.active_promos_count || 0)
  );

  useEffect(() => {
    api
      .get('/categories')
      .then((res) => setCategories(Array.isArray(res.data) ? res.data : []))
      .catch(() => { });
  }, []);

  // Популярні заклади — з урахуванням вибраного міста
  useEffect(() => {
    setLoadingPlaces(true);
    api
      .get('/places/popular', { params: activeRegion ? { region_id: activeRegion.id } : {} })
      .then((res) => setPopularPlaces(Array.isArray(res.data) ? res.data : []))
      .catch(() => setPopularPlaces([]))
      .finally(() => setLoadingPlaces(false));
  }, [activeRegion]);

  const fetchPromotions = useCallback(
    (offset) => {
      const params = { sort: sortBy, limit: PAGE_SIZE, offset, ...(DISCOUNT_PARAMS[discountFilter] || {}) };
      if (selectedCategory !== null) params.category_id = selectedCategory;
      if (activeRegion) params.region_id = activeRegion.id;
      if (debouncedSearch) params.search = debouncedSearch;
      return api.get('/promotions', { params });
    },
    [sortBy, discountFilter, selectedCategory, activeRegion, debouncedSearch]
  );

  // Перша сторінка — при кожній зміні фільтрів
  useEffect(() => {
    const requestId = ++requestRef.current;
    setLoadingPromos(true);
    fetchPromotions(0)
      .then((res) => {
        if (requestId !== requestRef.current) return; // відповідь на застарілий запит
        const data = Array.isArray(res.data) ? res.data : [];
        setPromotions(data);
        setTotalPromos(Number(res.headers['x-total-count']) || data.length);
      })
      .catch((err) => {
        if (requestId !== requestRef.current) return;
        console.error('Помилка завантаження акцій:', err);
        setPromotions([]);
        setTotalPromos(0);
      })
      .finally(() => {
        if (requestId === requestRef.current) setLoadingPromos(false);
      });
  }, [fetchPromotions]);

  // «Показати ще» — наступна порція
  const loadMore = () => {
    const requestId = requestRef.current;
    setLoadingMore(true);
    fetchPromotions(promotions.length)
      .then((res) => {
        if (requestId !== requestRef.current) return;
        const data = Array.isArray(res.data) ? res.data : [];
        setPromotions((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...data.filter((p) => !seen.has(p.id))];
        });
        setTotalPromos(Number(res.headers['x-total-count']) || totalPromos);
      })
      .catch(() => showToast?.('Не вдалося завантажити ще акції', 'error'))
      .finally(() => setLoadingMore(false));
  };

  const handleExpire = useCallback((id) => {
    setPromotions((prev) => prev.filter((item) => item.id !== id));
    setTotalPromos((t) => Math.max(0, t - 1));
  }, []);

  // Стрілки та затемнення країв стрічки категорій
  const updateCategoryArrows = () => {
    const el = categoriesRef.current;
    if (!el) return;
    setCatScroll({
      left: el.scrollLeft > 4,
      right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    });
  };

  useEffect(() => {
    updateCategoryArrows();
    window.addEventListener('resize', updateCategoryArrows);
    return () => window.removeEventListener('resize', updateCategoryArrows);
  }, [categories]);

  const scrollCategories = (direction) => {
    categoriesRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });
  };

  // Прокрутка до якоря (#offers, #how-it-works, #for-business) з футера
  useEffect(() => {
    if (!location.hash) return;
    const timer = setTimeout(() => {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => clearTimeout(timer);
  }, [location.hash]);

  const scrollToOffers = () => {
    document.getElementById('offers')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const hasActiveFilters =
    discountFilter !== 'all' || selectedCategory !== null || Boolean(searchQuery) || Boolean(activeRegion);

  const resetAllFilters = () => {
    setDiscountFilter('all');
    setSortBy('newest');
    setSelectedCategory(null);
    if (onClearSearch) onClearSearch();
    if (onResetRegion) onResetRegion();
  };

  const emptyTitle = searchQuery
    ? `За запитом «${searchQuery}» нічого не знайдено`
    : hasActiveFilters
      ? 'Немає акцій за цими фільтрами'
      : 'Поки що тут порожньо';

  const emptyText = searchQuery
    ? 'Спробуйте інше слово, назву закладу або змініть категорію.'
    : hasActiveFilters
      ? 'Спробуйте іншу категорію, місто чи розмір знижки — або скиньте всі фільтри.'
      : 'Заклади ще не додали свіжих пропозицій. Зазирніть трохи пізніше або додайте першу акцію самі.';


  return (
    <div className="container home-page">
      {/* ===== HERO ===== */}
      <section className="hero-banner">
        <div className="hero-content">
          <span className="hero-eyebrow">
            <MapPin size={14} />
            {activeRegion ? activeRegion.name : 'Уся Україна'}
          </span>
          <h1 className="hero-title">
            {activeRegion ? (
              <>Акції та знижки у місті <span className="hero-accent">{activeRegion.name}</span></>
            ) : (
              <>Усі акції та знижки <span className="hero-accent">в одному місці</span></>
            )}
          </h1>
          <p className="hero-subtitle">
            Кава, супермаркети, техніка та одяг — актуальні пропозиції від перевірених закладів.
          </p>
          <div className="hero-actions">
            <button type="button" className="hero-btn hero-btn-light" onClick={scrollToOffers}>
              Дивитися акції <ArrowRight size={16} />
            </button>
            <button type="button" className="hero-btn hero-btn-ghost" onClick={() => navigate(businessLink)}>
              <Store size={16} /> {isMerchant ? 'Мій кабінет' : 'Додати свій заклад'}
            </button>
          </div>
        </div>

        <div className="hero-stats">
          <div className="hero-stat">
            <strong>{loadingPromos ? '—' : totalPromos}</strong>
            <span>{pluralUk(totalPromos, ['активна акція', 'активні акції', 'активних акцій'])}</span>
          </div>
          <div className="hero-stat">
            <strong>{loadingPlaces ? '—' : popularPlaces.length}</strong>
            <span>{pluralUk(popularPlaces.length, ['заклад', 'заклади', 'закладів'])}</span>
          </div>
          <div className="hero-stat">
            <strong>{categories.length || '—'}</strong>
            <span>{pluralUk(categories.length, ['категорія', 'категорії', 'категорій'])}</span>
          </div>
        </div>
      </section>

      {/* ===== КАТЕГОРІЇ ===== */}
      <div className="section-head">
        <h3 className="section-title">Категорії</h3>
        {(catScroll.left || catScroll.right) && (
          <div className="scroll-arrows">
            <button
              type="button"
              className="icon-btn"
              onClick={() => scrollCategories(-1)}
              disabled={!catScroll.left}
              aria-label="Прокрутити категорії ліворуч"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => scrollCategories(1)}
              disabled={!catScroll.right}
              aria-label="Прокрутити категорії праворуч"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      <div className={`categories-wrap ${catScroll.left ? 'fade-left' : ''} ${catScroll.right ? 'fade-right' : ''}`}>
        <div
          className="categories-scroll"
          ref={categoriesRef}
          onScroll={updateCategoryArrows}
          onWheel={(e) => {
            if (e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
        >
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className={`category-chip ${selectedCategory === null ? 'active' : ''}`}
          >
            <Sparkles size={16} /> Всі
          </button>

          {categories.map((cat) => (
            <button
              type="button"
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`category-chip ${selectedCategory === cat.id ? 'active' : ''}`}
            >
              <CategoryIcon name={cat.name} /> {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* ===== ПОПУЛЯРНІ ЗАКЛАДИ ===== */}
      <div className="section-head">
        <h3 className="section-title">Популярні заклади</h3>
      </div>
      <div className="places-grid home-places">
        {loadingPlaces
          ? [1, 2, 3, 4].map((i) => <PlaceCardSkeleton key={i} />)
          : sortedPlaces.map((place) => {
            const promosCount = Number(place.active_promos_count || 0);
            const hasRating =
              place.reviews_count !== undefined
                ? Number(place.reviews_count) > 0
                : Number(place.rating) > 0;
            const categoryName = place.category_name || categoryNameById[Number(place.category_id)];

            return (
              <button
                type="button"
                key={place.id}
                className="place-card"
                onClick={() => navigate(`/places/${place.id}`)}
              >
                <div className="place-logo">
                  {isImageUrl(place.logo_url) ? (
                    <img src={resolveImageUrl(place.logo_url)} alt={place.name} />
                  ) : (
                    <span>{place.logo_url || '🏬'}</span>
                  )}
                </div>

                <div className="place-info">
                  <div className="place-name">{place.name}</div>
                  <div className="place-meta">
                    {hasRating ? (
                      <span className="place-rating">
                        <Star size={13} fill="currentColor" /> {Number(place.rating).toFixed(1)}
                      </span>
                    ) : (
                      <span className="place-new">Новий</span>
                    )}
                    <span className="place-dot">•</span>
                    {promosCount > 0 ? (
                      <span>
                        {promosCount} {pluralUk(promosCount, ['акція', 'акції', 'акцій'])}
                      </span>
                    ) : (
                      <span className="place-muted">Немає акцій</span>
                    )}
                  </div>
                  {categoryName && <div className="place-category">{categoryName}</div>}
                </div>

                <ChevronRight size={18} className="place-arrow" />
              </button>
            );
          })}

        {!loadingPlaces && (
          <button type="button" className="place-card place-card-cta" onClick={() => navigate(businessLink)}>
            <div className="place-logo place-logo-cta">
              <Plus size={22} />
            </div>
            <div className="place-info">
              <div className="place-name">{isMerchant ? 'Додати заклад' : 'Ваш заклад тут'}</div>
              <div className="place-meta">
                <span className="place-muted">Розміщення акцій безкоштовне</span>
              </div>
            </div>
          </button>
        )}
      </div>

      {/* ===== ГАРЯЧІ ПРОПОЗИЦІЇ ===== */}
      <div className="section-head" id="offers">
        <h3 className="section-title">
          <Flame size={20} className="section-title-icon" />
          {searchQuery ? `Результати пошуку «${searchQuery}»` : 'Гарячі пропозиції'}
          {!loadingPromos && totalPromos > 0 && (
            <span className="count-badge">{totalPromos}</span>
          )}
        </h3>
      </div>

      {/* Один рівний рядок: чип-фільтри зліва + компактне сортування справа */}
      <div className="offers-toolbar">
        <div className="filter-chips">
          {DISCOUNT_CHIPS.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={() => setDiscountFilter(chip.key)}
              className={`filter-chip ${discountFilter === chip.key ? 'active' : ''}`}
            >
              {chip.label}
            </button>
          ))}

          {(discountFilter !== 'all' || sortBy !== 'newest' || selectedCategory !== null) && (
            <button
              type="button"
              className="filter-chip filter-chip-reset"
              onClick={() => {
                setDiscountFilter('all');
                setSortBy('newest');
                setSelectedCategory(null);
              }}
            >
              <X size={13} /> Скинути
            </button>
          )}
        </div>

        <div className="sort-wrap">
          <button
            type="button"
            className={`sort-btn ${sortMenuOpen ? 'open' : ''}`}
            onClick={() => setSortMenuOpen((prev) => !prev)}
            aria-haspopup="listbox"
            aria-expanded={sortMenuOpen}
          >
            <span className="sort-btn-label">Сортування:</span>
            <span>{currentSort.label}</span>
            <ChevronDown size={14} className={`chevron ${sortMenuOpen ? 'rotated' : ''}`} />
          </button>

          {sortMenuOpen && (
            <>
              <div className="dropdown-backdrop" onClick={() => setSortMenuOpen(false)} />
              <div className="sort-menu" role="listbox">
                {sortOptions.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="option"
                    aria-selected={sortBy === opt.key}
                    className={`sort-option ${sortBy === opt.key ? 'selected' : ''}`}
                    onClick={() => {
                      setSortBy(opt.key);
                      setSortMenuOpen(false);
                    }}
                  >
                    <span>{opt.label}</span>
                    {sortBy === opt.key && <Check size={14} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {loadingPromos ? (
        <div className="promotions-grid">
          {[1, 2, 3, 4, 5, 6].map((i) => <PromoCardSkeleton key={i} />)}
        </div>
      ) : activePromotions.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            {searchQuery || hasActiveFilters ? <SearchX size={30} /> : <TicketPercent size={30} />}
          </div>
          <h4 className="empty-title">{emptyTitle}</h4>
          <p className="empty-text">{emptyText}</p>
          <div className="empty-actions">
            {hasActiveFilters && (
              <button type="button" className="btn btn-primary" onClick={resetAllFilters}>
                <RotateCcw size={15} /> Скинути фільтри
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={() => navigate(businessLink)}>
              <Store size={15} /> {isMerchant ? 'Додати акцію' : 'Я представник бізнесу'}
            </button>
          </div>
        </div>
      ) : (
        <div className="promotions-grid">
          {activePromotions.map((promo) => (
            <PromoCard
              key={promo.id}
              promo={promo}
              isFavorite={isFavorite(promo.id)}
              onToggleFavorite={toggleFavorite}
              onExpire={handleExpire}
            />
          ))}
        </div>
      )}

      {!loadingPromos && hasMore && (
        <div className="load-more">
          <button type="button" className="btn btn-secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Завантаження…' : 'Показати ще'}
          </button>
          <span className="load-more-note">
            Показано {promotions.length} з {totalPromos}
          </span>
        </div>
      )}

      {/* ===== ЯК ЦЕ ПРАЦЮЄ + ДЛЯ БІЗНЕСУ ===== */}
      {!searchQuery && (
        <>
          <section className="how-section" id="how-it-works">
            <div className="section-head">
              <h3 className="section-title">Як це працює</h3>
            </div>
            <div className="how-grid">
              {HOW_IT_WORKS_STEPS.map((step, i) => {
                const StepIcon = step.icon;
                return (
                  <div key={step.title} className="how-card">
                    <span className="how-step">{i + 1}</span>
                    <div className="how-icon">
                      <StepIcon size={22} />
                    </div>
                    <h4>{step.title}</h4>
                    <p>{step.text}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="biz-banner" id="for-business">
            <div className="biz-banner-icon">
              <Building2 size={28} />
            </div>
            <div className="biz-banner-text">
              <h3>Маєте заклад або магазин?</h3>
              <p>Розміщуйте акції безкоштовно, керуйте ними в кабінеті та отримуйте нових клієнтів.</p>
            </div>
            <button type="button" className="hero-btn hero-btn-light" onClick={() => navigate(businessLink)}>
              {isMerchant ? 'Перейти в кабінет' : 'Зареєструвати заклад'} <ArrowRight size={16} />
            </button>
          </section>
        </>
      )}

      {/* */}
      {selectedPromoModal && (
        <div className="modal-overlay" onClick={() => setSelectedPromoModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '420px', borderRadius: '24px', padding: '28px', textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '8px' }}>🎁</div>
            <span style={{ background: '#ef4444', color: '#fff', padding: '4px 12px', borderRadius: '8px', fontSize: '13px', fontWeight: 'bold' }}>
              {selectedPromoModal.discount_value}
            </span>
            <h3 style={{ fontSize: '20px', fontWeight: 'bold', marginTop: '12px', marginBottom: '6px' }}>
              {selectedPromoModal.title}
            </h3>
            <p style={{ color: '#64748b', fontSize: '13px', marginBottom: '20px' }}>
              🏬 {selectedPromoModal.place_name} • 📍 {selectedPromoModal.address}
            </p>

            <div style={{ background: '#f8fafc', border: '2px dashed #cbd5e1', borderRadius: '16px', padding: '16px', marginBottom: '20px' }}>
              <div style={{ fontSize: '11px', color: '#64748b', textTransform: 'uppercase', fontWeight: 'bold', marginBottom: '4px' }}>
                Ваш персональний купон:
              </div>
              <div style={{ fontSize: '22px', fontWeight: '800', color: '#4f46e5', letterSpacing: '2px' }}>
                PROMO-{selectedPromoModal.id}2026
              </div>
              <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '4px' }}>
                Покажіть цей код на касі закладу
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(`PROMO-${selectedPromoModal.id}2026`);
                  showToast('Промокод успішно скопійовано! 📋', 'success');
                }}
                style={{ flex: 1, background: '#10b981', color: '#fff', border: 'none', padding: '12px', borderRadius: '12px', fontWeight: 'bold', cursor: 'pointer', fontSize: '14px' }}
              >
                📋 Скопіювати
              </button>
              <button
                onClick={() => setSelectedPromoModal(null)}
                className="btn-secondary"
                style={{ padding: '12px 16px', borderRadius: '12px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: '600' }}
              >
                Закрити
              </button>
            </div>
          </div>
        </div>
      )}


    </div>
  );
}

export default MainPage;