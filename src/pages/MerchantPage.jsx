import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
    Store, Plus, TicketPercent, LayoutDashboard, Clock, CheckCircle2, Hourglass, Star, Pencil, Trash2,
    ExternalLink, MapPin, Phone, AlertTriangle, CalendarClock, MessageSquare, EyeOff, Ban, BarChart3
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { discountTone } from '../utils/discount';
import { isImageUrl, resolveImageUrl, pluralUk, formatDate } from '../utils/format';
import { Alert, Badge, EmptyState, Field, Modal, PageHeader, Spinner, Tabs } from '../components/ui';
import ImageInput from '../components/ImageInput';
import AnalyticsPanel from '../components/AnalyticsPanel';

// ---------- Допоміжне ----------
const toLocalInput = (date) => {
    const d = new Date(date);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const inDays = (days) => toLocalInput(Date.now() + days * 864e5);

const EMPTY_PLACE = { name: '', address: '', region_id: '', category_id: '', logo_url: '', working_hours: '', phone: '' };
const EMPTY_PROMO = { place_id: '', title: '', description: '', discount_value: '', image_url: '', link_url: '', end_date: '' };

// Статус акції для кабінету
const promoStatus = (promo) => {
    if (promo.is_hidden) return { key: 'hidden', label: 'Приховано адміністратором', tone: 'danger', icon: EyeOff };
    if (promo.place_is_rejected) return { key: 'pending', label: 'Заклад відхилено', tone: 'danger', icon: Ban };
    if (promo.place_is_verified === false) return { key: 'pending', label: 'Чекає модерації закладу', tone: 'warning', icon: Hourglass };
    if (promo.is_active === false) return { key: 'ended', label: 'Вимкнена', tone: 'muted', icon: Clock };
    if (promo.end_date && new Date(promo.end_date).getTime() <= Date.now()) return { key: 'ended', label: 'Завершена', tone: 'muted', icon: Clock };
    if (promo.end_date && new Date(promo.end_date).getTime() - Date.now() < 24 * 3600 * 1000)
        return { key: 'live', soon: true, label: 'Закінчується сьогодні', tone: 'danger', icon: AlertTriangle };
    return { key: 'live', label: 'Активна', tone: 'success', icon: CheckCircle2 };
};

function Thumb({ url, fallback, fit = 'cover' }) {
    return (
        <div className={`thumb fit-${fit}`}>
            {isImageUrl(url) ? <img src={resolveImageUrl(url)} alt="" /> : <span>{url || fallback}</span>}
        </div>
    );
}

function StatCard({ icon: Icon, label, value, hint, tone = 'accent' }) {
    return (
        <div className={`stat-card tone-${tone}`}>
            <div className="stat-icon"><Icon size={20} /></div>
            <div className="stat-label">{label}</div>
            <div className="stat-value">{value}</div>
            {hint && <div className="stat-hint">{hint}</div>}
        </div>
    );
}

// ==========================================
// КАБІНЕТ ЗАКЛАДУ (/merchant)
// ==========================================
function MerchantCabinet({ user, showToast }) {
    const [tab, setTab] = useState('overview');
    const [places, setPlaces] = useState([]);
    const [promos, setPromos] = useState([]);
    const [regions, setRegions] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    const [promoFilter, setPromoFilter] = useState('all');
    const [placeModal, setPlaceModal] = useState(null); // { mode: 'create'|'edit', data }
    const [promoModal, setPromoModal] = useState(null);
    const [formError, setFormError] = useState('');
    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoadError('');
        const [pl, pr, rg, ct] = await Promise.allSettled([
            api.get('/places/my'),
            api.get('/promotions/my'),
            api.get('/regions'),
            api.get('/categories')
        ]);
        if (pl.status === 'fulfilled') setPlaces(pl.value.data);
        if (pr.status === 'fulfilled') setPromos(pr.value.data);
        if (rg.status === 'fulfilled') setRegions(rg.value.data);
        if (ct.status === 'fulfilled') setCategories(ct.value.data);
        if ([pl, pr].some((r) => r.status === 'rejected')) {
            setLoadError('Не вдалося завантажити дані кабінету. Перевірте, що сервер запущено.');
        }
        setLoading(false);
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // ---------- Похідні дані ----------
    const stats = useMemo(() => {
        const withStatus = promos.map((p) => ({ ...p, status: promoStatus(p) }));
        const live = withStatus.filter((p) => p.status.key === 'live');
        const rated = places.filter((p) => Number(p.reviews_count) > 0 && p.rating !== null);
        const reviewsTotal = places.reduce((sum, p) => sum + Number(p.reviews_count || 0), 0);
        const avgRating = rated.length
            ? rated.reduce((sum, p) => sum + Number(p.rating) * Number(p.reviews_count), 0) / reviewsTotal
            : null;
        return {
            withStatus,
            live: live.length,
            endingSoon: live.filter((p) => p.status.soon),
            ended: withStatus.filter((p) => p.status.key === 'ended'),
            pendingPromos: withStatus.filter((p) => p.status.key === 'pending').length,
            verified: places.filter((p) => p.is_verified).length,
            pendingPlaces: places.filter((p) => !p.is_verified && !p.rejection_reason),
            rejectedPlaces: places.filter((p) => !p.is_verified && p.rejection_reason),
            hidden: withStatus.filter((p) => p.status.key === 'hidden'),
            avgRating,
            reviewsTotal
        };
    }, [promos, places]);

    const promosByPlace = useMemo(() => {
        const map = {};
        stats.withStatus.forEach((p) => {
            if (p.status.key === 'live') map[p.place_id] = (map[p.place_id] || 0) + 1;
        });
        return map;
    }, [stats.withStatus]);

    const filteredPromos = stats.withStatus.filter((p) => promoFilter === 'all' || p.status.key === promoFilter);

    // ---------- Модалки ----------
    const openPlaceModal = (place) => {
        setFormError('');
        setPlaceModal(
            place
                ? { mode: 'edit', wasRejected: Boolean(place.rejection_reason), reason: place.rejection_reason, data: { ...EMPTY_PLACE, ...Object.fromEntries(Object.keys(EMPTY_PLACE).map((k) => [k, place[k] ?? ''])), id: place.id } }
                : { mode: 'create', data: { ...EMPTY_PLACE, region_id: regions[0]?.id || '', category_id: categories[0]?.id || '' } }
        );
    };

    const openPromoModal = (promo, placeId) => {
        if (!places.length) {
            showToast('Спочатку додайте заклад', 'error');
            openPlaceModal();
            return;
        }
        setFormError('');
        setPromoModal(
            promo
                ? {
                    mode: 'edit',
                    data: {
                        ...EMPTY_PROMO,
                        ...Object.fromEntries(Object.keys(EMPTY_PROMO).map((k) => [k, promo[k] ?? ''])),
                        end_date: promo.end_date ? toLocalInput(promo.end_date) : '',
                        id: promo.id
                    }
                }
                : { mode: 'create', data: { ...EMPTY_PROMO, place_id: placeId || places[0].id, end_date: inDays(7) } }
        );
    };

    const setPlaceField = (key, value) => setPlaceModal((m) => ({ ...m, data: { ...m.data, [key]: value } }));
    const setPromoField = (key, value) => setPromoModal((m) => ({ ...m, data: { ...m.data, [key]: value } }));

    const savePlace = async (e) => {
        e.preventDefault();
        const d = placeModal.data;
        if (!d.name.trim() || !d.address.trim()) return setFormError('Вкажіть назву та адресу закладу');
        if (!d.region_id || !d.category_id) return setFormError('Оберіть місто та категорію');

        setSaving(true);
        setFormError('');
        try {
            const body = { ...d, region_id: Number(d.region_id), category_id: Number(d.category_id) };
            if (placeModal.mode === 'edit') {
                await api.put(`/places/${d.id}`, body);
                showToast(placeModal.wasRejected ? 'Зміни збережено — заклад знову надіслано на перевірку' : 'Заклад оновлено', 'success');
            } else {
                await api.post('/places', body);
                showToast('Заклад надіслано на перевірку адміністратору', 'success');
                setTab('places');
            }
            setPlaceModal(null);
            load();
        } catch (err) {
            setFormError(errorMessage(err, 'Не вдалося зберегти заклад'));
        } finally {
            setSaving(false);
        }
    };

    const savePromo = async (e) => {
        e.preventDefault();
        const d = promoModal.data;
        if (!d.title.trim() || !d.discount_value.trim()) return setFormError('Вкажіть назву акції та розмір знижки');
        if (promoModal.mode === 'create' && d.end_date && new Date(d.end_date).getTime() <= Date.now()) {
            return setFormError('Дата завершення має бути в майбутньому');
        }

        setSaving(true);
        setFormError('');
        try {
            const body = {
                ...d,
                place_id: Number(d.place_id),
                end_date: d.end_date ? new Date(d.end_date).toISOString() : null,
                link_url: d.link_url.trim() || null
            };
            if (promoModal.mode === 'edit') {
                await api.put(`/promotions/${d.id}`, body);
                showToast('Акцію оновлено', 'success');
            } else {
                const res = await api.post('/promotions', body);
                showToast(res.data?.message || 'Акцію опубліковано', 'success');
                setTab('promos');
            }
            setPromoModal(null);
            load();
        } catch (err) {
            setFormError(errorMessage(err, 'Не вдалося зберегти акцію'));
        } finally {
            setSaving(false);
        }
    };

    const deletePromo = async (promo) => {
        if (!window.confirm(`Видалити акцію «${promo.title}»?`)) return;
        try {
            await api.delete(`/promotions/${promo.id}`);
            setPromos((list) => list.filter((p) => p.id !== promo.id));
            showToast('Акцію видалено', 'success');
        } catch (err) {
            showToast(errorMessage(err, 'Не вдалося видалити акцію'), 'error');
        }
    };

    // Подовжити завершену акцію ще на 7 днів
    const renewPromo = async (promo) => {
        try {
            await api.put(`/promotions/${promo.id}`, {
                ...promo,
                is_active: true,
                end_date: new Date(Date.now() + 7 * 864e5).toISOString()
            });
            showToast('Акцію подовжено на 7 днів', 'success');
            load();
        } catch (err) {
            showToast(errorMessage(err, 'Не вдалося подовжити акцію'), 'error');
        }
    };

    if (loading) return <div className="page"><Spinner label="Завантажуємо кабінет…" /></div>;

    const firstName = (user?.full_name || '').split(/\s+/)[0];

    return (
        <div className="page">
            <PageHeader
                eyebrow={<><Store size={14} /> Кабінет закладу</>}
                title={firstName ? `Вітаємо, ${firstName}!` : 'Кабінет закладу'}
                subtitle="Керуйте закладами й акціями та стежте, що потребує вашої уваги."
                actions={
                    <>
                        <button type="button" className="btn btn-secondary" onClick={() => openPlaceModal()}>
                            <Plus size={16} /> Заклад
                        </button>
                        <button type="button" className="btn btn-primary" onClick={() => openPromoModal()}>
                            <Plus size={16} /> Нова акція
                        </button>
                    </>
                }
            />

            {loadError && <Alert type="error" action={<button type="button" className="btn btn-sm btn-secondary" onClick={load}>Повторити</button>}>{loadError}</Alert>}

            <div className="toolbar">
                <Tabs
                    active={tab}
                    onChange={setTab}
                    tabs={[
                        { key: 'overview', label: 'Огляд', icon: LayoutDashboard },
                        { key: 'analytics', label: 'Аналітика', icon: BarChart3 },
                        { key: 'promos', label: 'Акції', icon: TicketPercent, count: promos.length },
                        { key: 'places', label: 'Заклади', icon: Store, count: places.length }
                    ]}
                />
            </div>

            {/* ================= АНАЛІТИКА ================= */}
            {tab === 'analytics' && <AnalyticsPanel places={places} />}

            {/* ================= ОГЛЯД ================= */}
            {tab === 'overview' && (
                places.length === 0 ? (
                    <div className="panel onboarding">
                        <h2 className="panel-title">Почніть за 3 кроки</h2>
                        <ol className="steps">
                            <li className="active">
                                <span>1</span>
                                <div>
                                    <strong>Додайте заклад</strong>
                                    <p className="muted">Назва, адреса, місто, графік і логотип.</p>
                                </div>
                            </li>
                            <li>
                                <span>2</span>
                                <div>
                                    <strong>Дочекайтесь перевірки</strong>
                                    <p className="muted">Адміністратор підтвердить, що заклад справжній.</p>
                                </div>
                            </li>
                            <li>
                                <span>3</span>
                                <div>
                                    <strong>Публікуйте акції</strong>
                                    <p className="muted">Вони з'являться в каталозі для покупців вашого міста.</p>
                                </div>
                            </li>
                        </ol>
                        <button type="button" className="btn btn-primary btn-lg" onClick={() => openPlaceModal()}>
                            <Plus size={18} /> Додати перший заклад
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="stats-grid">
                            <StatCard
                                icon={TicketPercent}
                                label="Активні акції"
                                value={stats.live}
                                hint={`${stats.ended.length} завершено${stats.pendingPromos ? ` · ${stats.pendingPromos} на модерації` : ''}`}
                            />
                            <StatCard
                                icon={Store}
                                label="Заклади"
                                value={places.length}
                                tone="success"
                                hint={`${stats.verified} підтверджено${stats.pendingPlaces.length ? ` · ${stats.pendingPlaces.length} на перевірці` : ''}`}
                            />
                            <StatCard
                                icon={Star}
                                label="Середній рейтинг"
                                value={stats.avgRating ? stats.avgRating.toFixed(1) : '—'}
                                tone="warning"
                                hint={stats.reviewsTotal ? `${stats.reviewsTotal} ${pluralUk(stats.reviewsTotal, ['відгук', 'відгуки', 'відгуків'])}` : 'Ще немає відгуків'}
                            />
                            <StatCard
                                icon={CalendarClock}
                                label="Закінчуються сьогодні"
                                value={stats.endingSoon.length}
                                tone="danger"
                                hint="Подовжте, щоб не втратити клієнтів"
                            />
                        </div>

                        <div className="panel">
                            <div className="panel-head">
                                <h2 className="panel-title"><AlertTriangle size={18} /> Потребує уваги</h2>
                            </div>
                            {stats.rejectedPlaces.length + stats.hidden.length + stats.pendingPlaces.length + stats.endingSoon.length + stats.ended.length === 0 ? (
                                <p className="muted">Усе гаразд — нічого термінового. 🎉</p>
                            ) : (
                                <ul className="attention-list">
                                    {stats.rejectedPlaces.map((p) => (
                                        <li key={`rej-${p.id}`}>
                                            <Badge tone="danger" icon={Ban}>Відхилено</Badge>
                                            <span>Заклад <strong>{p.name}</strong> не пройшов перевірку. Причина: «{p.rejection_reason}».</span>
                                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => openPlaceModal(p)}>Виправити</button>
                                        </li>
                                    ))}
                                    {stats.hidden.map((p) => (
                                        <li key={`hid-${p.id}`}>
                                            <Badge tone="danger" icon={EyeOff}>Приховано</Badge>
                                            <span>
                                                Акцію <strong>{p.title}</strong> приховав адміністратор{p.hidden_reason ? `: «${p.hidden_reason}»` : ''}. Її не видно покупцям.
                                            </span>
                                        </li>
                                    ))}
                                    {stats.pendingPlaces.map((p) => (
                                        <li key={`pl-${p.id}`}>
                                            <Badge tone="warning" icon={Hourglass}>Перевірка</Badge>
                                            <span>Заклад <strong>{p.name}</strong> чекає підтвердження адміністратором. Його акції поки не видно в каталозі.</span>
                                        </li>
                                    ))}
                                    {stats.endingSoon.map((p) => (
                                        <li key={`soon-${p.id}`}>
                                            <Badge tone="danger" icon={AlertTriangle}>Сьогодні</Badge>
                                            <span>Акція <strong>{p.title}</strong> закінчується сьогодні.</span>
                                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => renewPromo(p)}>+7 днів</button>
                                        </li>
                                    ))}
                                    {stats.ended.slice(0, 5).map((p) => (
                                        <li key={`end-${p.id}`}>
                                            <Badge tone="muted" icon={Clock}>Завершена</Badge>
                                            <span>Акція <strong>{p.title}</strong> більше не показується покупцям.</span>
                                            <button type="button" className="btn btn-sm btn-secondary" onClick={() => renewPromo(p)}>Подовжити</button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </>
                )
            )}

            {/* ================= АКЦІЇ ================= */}
            {tab === 'promos' && (
                <>
                    <div className="filter-chips filter-row">
                        {[
                            { key: 'all', label: 'Усі', n: promos.length },
                            { key: 'live', label: 'Активні', n: stats.live },
                            { key: 'pending', label: 'На модерації', n: stats.pendingPromos },
                            { key: 'ended', label: 'Завершені', n: stats.ended.length },
                            ...(stats.hidden.length ? [{ key: 'hidden', label: 'Приховані', n: stats.hidden.length }] : [])
                        ].map((f) => (
                            <button
                                key={f.key}
                                type="button"
                                className={`filter-chip ${promoFilter === f.key ? 'active' : ''}`}
                                onClick={() => setPromoFilter(f.key)}
                            >
                                {f.label} <span className="chip-count">{f.n}</span>
                            </button>
                        ))}
                    </div>

                    {filteredPromos.length === 0 ? (
                        <EmptyState
                            icon={TicketPercent}
                            title={promos.length ? 'Немає акцій з таким статусом' : 'Ще немає жодної акції'}
                            text={promos.length ? 'Оберіть інший фільтр.' : 'Створіть першу акцію — це займе хвилину.'}
                        >
                            {!promos.length && (
                                <button type="button" className="btn btn-primary" onClick={() => openPromoModal()}>
                                    <Plus size={16} /> Нова акція
                                </button>
                            )}
                        </EmptyState>
                    ) : (
                        <ul className="row-list">
                            {filteredPromos.map((p) => {
                                const StatusIcon = p.status.icon;
                                return (
                                    <li key={p.id} className="row-item">
                                        <Thumb url={p.image_url} fallback="🎁" />
                                        <div className="row-main">
                                            <div className="row-title">
                                                <span className={`row-discount tone-${discountTone(p.discount_value)}`}>{p.discount_value}</span>
                                                {p.title}
                                            </div>
                                            <div className="row-meta">
                                                <span><Store size={13} /> {p.place_name}</span>
                                                <span>
                                                    <CalendarClock size={13} />
                                                    {p.end_date ? `до ${formatDate(p.end_date)}` : 'Безстрокова'}
                                                </span>
                                                {p.is_hidden && p.hidden_reason && <span className="row-reason">Причина: {p.hidden_reason}</span>}
                                            </div>
                                        </div>
                                        <Badge tone={p.status.tone} icon={StatusIcon}>{p.status.label}</Badge>
                                        <div className="row-actions">
                                            {p.status.key === 'ended' && (
                                                <button type="button" className="btn btn-sm btn-secondary" onClick={() => renewPromo(p)}>Подовжити</button>
                                            )}
                                            <button type="button" className="icon-btn" onClick={() => openPromoModal(p)} title="Редагувати" aria-label="Редагувати">
                                                <Pencil size={16} />
                                            </button>
                                            <button type="button" className="icon-btn icon-btn-danger" onClick={() => deletePromo(p)} title="Видалити" aria-label="Видалити">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </>
            )}

            {/* ================= ЗАКЛАДИ ================= */}
            {tab === 'places' && (
                places.length === 0 ? (
                    <EmptyState icon={Store} title="Ще немає закладів" text="Додайте заклад, щоб публікувати акції.">
                        <button type="button" className="btn btn-primary" onClick={() => openPlaceModal()}>
                            <Plus size={16} /> Додати заклад
                        </button>
                    </EmptyState>
                ) : (
                    <div className="venue-grid">
                        {places.map((pl) => (
                            <article key={pl.id} className={`venue-card ${pl.rejection_reason ? 'is-rejected' : ''}`}>
                                <div className="venue-head">
                                    <Thumb url={pl.logo_url} fallback="🏬" fit="contain" />
                                    <div className="venue-title">
                                        <h3>{pl.name}</h3>
                                        <div className="venue-badges">
                                            {pl.is_verified
                                                ? <Badge tone="success" icon={CheckCircle2}>Підтверджено</Badge>
                                                : pl.rejection_reason
                                                    ? <Badge tone="danger" icon={Ban}>Відхилено</Badge>
                                                    : <Badge tone="warning" icon={Hourglass}>Очікує модерації</Badge>}
                                            {pl.category_name && <Badge tone="muted">{pl.category_name}</Badge>}
                                        </div>
                                    </div>
                                </div>

                                <ul className="venue-info">
                                    <li><MapPin size={14} /> {[pl.region_name, pl.address].filter(Boolean).join(', ')}</li>
                                    {pl.working_hours && <li><Clock size={14} /> {pl.working_hours}</li>}
                                    {pl.phone && <li><Phone size={14} /> {pl.phone}</li>}
                                </ul>

                                {pl.rejection_reason && (
                                    <p className="reason-note">
                                        <strong>Причина відхилення:</strong> {pl.rejection_reason}
                                        <br />
                                        <span className="muted">Виправте дані — після збереження заклад автоматично повернеться на перевірку.</span>
                                    </p>
                                )}

                                <div className="venue-stats">
                                    <div>
                                        <strong>{promosByPlace[pl.id] || 0}</strong>
                                        <span>{pluralUk(promosByPlace[pl.id] || 0, ['активна акція', 'активні акції', 'активних акцій'])}</span>
                                    </div>
                                    <div>
                                        <strong>{Number(pl.reviews_count) > 0 ? Number(pl.rating).toFixed(1) : '—'}</strong>
                                        <span>рейтинг</span>
                                    </div>
                                    <div>
                                        <strong>{pl.reviews_count || 0}</strong>
                                        <span><MessageSquare size={11} /> відгуків</span>
                                    </div>
                                </div>

                                <div className="venue-actions">
                                    <button type="button" className="btn btn-primary btn-sm" onClick={() => openPromoModal(null, pl.id)}>
                                        <Plus size={15} /> Акція
                                    </button>
                                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => openPlaceModal(pl)}>
                                        <Pencil size={15} /> {pl.rejection_reason ? 'Виправити' : 'Редагувати'}
                                    </button>
                                    <Link to={`/places/${pl.id}`} className="btn btn-ghost btn-sm">
                                        <ExternalLink size={15} /> Сторінка
                                    </Link>
                                </div>
                            </article>
                        ))}
                    </div>
                )
            )}

            {/* ================= МОДАЛКА ЗАКЛАДУ ================= */}
            <Modal
                open={Boolean(placeModal)}
                onClose={() => setPlaceModal(null)}
                title={placeModal?.mode === 'edit' ? 'Редагування закладу' : 'Новий заклад'}
                size="lg"
                footer={
                    <>
                        <button type="button" className="btn btn-secondary" onClick={() => setPlaceModal(null)}>Скасувати</button>
                        <button type="submit" form="place-form" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Зберігаю…' : placeModal?.mode === 'edit' ? (placeModal.wasRejected ? 'Зберегти й надіслати повторно' : 'Зберегти зміни') : 'Надіслати на перевірку'}
                        </button>
                    </>
                }
            >
                {placeModal && (
                    <form id="place-form" onSubmit={savePlace} className="form-grid" noValidate>
                        {formError && <div className="span-2"><Alert type="error">{formError}</Alert></div>}
                        {placeModal.wasRejected && (
                            <div className="span-2">
                                <Alert type="error">Адміністратор відхилив заклад: «{placeModal.reason}». Виправте дані та збережіть — заклад знову піде на перевірку.</Alert>
                            </div>
                        )}
                        {placeModal.mode === 'create' && (
                            <div className="span-2">
                                <Alert type="info">Після створення заклад перевірить адміністратор. Акції з'являться в каталозі після підтвердження.</Alert>
                            </div>
                        )}
                        <Field label="Назва закладу *" className="span-2">
                            <input className="input" value={placeModal.data.name} onChange={(e) => setPlaceField('name', e.target.value)} placeholder="Кава на Театральній" maxLength={150} />
                        </Field>
                        <Field label="Місто *">
                            <select className="input" value={placeModal.data.region_id} onChange={(e) => setPlaceField('region_id', e.target.value)}>
                                {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                            </select>
                        </Field>
                        <Field label="Категорія *">
                            <select className="input" value={placeModal.data.category_id} onChange={(e) => setPlaceField('category_id', e.target.value)}>
                                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                            </select>
                        </Field>
                        <Field label="Адреса *" className="span-2">
                            <input className="input" value={placeModal.data.address} onChange={(e) => setPlaceField('address', e.target.value)} placeholder="вул. Театральна, 12" maxLength={255} />
                        </Field>
                        <Field label="Графік роботи" hint="Напр.: Пн–Пт 09:00–20:00">
                            <input className="input" value={placeModal.data.working_hours} onChange={(e) => setPlaceField('working_hours', e.target.value)} maxLength={120} />
                        </Field>
                        <Field label="Телефон">
                            <input className="input" type="tel" value={placeModal.data.phone} onChange={(e) => setPlaceField('phone', e.target.value)} placeholder="+380 67 000 00 00" maxLength={30} />
                        </Field>
                        <div className="span-2">
                            <ImageInput
                                label="Логотип"
                                value={placeModal.data.logo_url}
                                onChange={(v) => setPlaceField('logo_url', v)}
                                fallback="🏬"
                                fit="contain"
                                onError={setFormError}
                            />
                        </div>
                    </form>
                )}
            </Modal>

            {/* ================= МОДАЛКА АКЦІЇ ================= */}
            <Modal
                open={Boolean(promoModal)}
                onClose={() => setPromoModal(null)}
                title={promoModal?.mode === 'edit' ? 'Редагування акції' : 'Нова акція'}
                size="lg"
                footer={
                    <>
                        <button type="button" className="btn btn-secondary" onClick={() => setPromoModal(null)}>Скасувати</button>
                        <button type="submit" form="promo-form" className="btn btn-primary" disabled={saving}>
                            {saving ? 'Зберігаю…' : promoModal?.mode === 'edit' ? 'Зберегти зміни' : 'Опублікувати'}
                        </button>
                    </>
                }
            >
                {promoModal && (
                    <form id="promo-form" onSubmit={savePromo} className="form-grid" noValidate>
                        {formError && <div className="span-2"><Alert type="error">{formError}</Alert></div>}
                        <Field label="Заклад *" className="span-2">
                            <select className="input" value={promoModal.data.place_id} onChange={(e) => setPromoField('place_id', e.target.value)}>
                                {places.map((p) => (
                                    <option key={p.id} value={p.id}>{p.name}{p.is_verified ? '' : ' (на перевірці)'}</option>
                                ))}
                            </select>
                        </Field>
                        <Field label="Назва акції *" className="span-2">
                            <input className="input" value={promoModal.data.title} onChange={(e) => setPromoField('title', e.target.value)} placeholder="1+1 на капучино до 11:00" maxLength={200} />
                        </Field>
                        <Field label="Знижка *" hint="Напр.: -30%, 1+1, -100 грн">
                            <input className="input" value={promoModal.data.discount_value} onChange={(e) => setPromoField('discount_value', e.target.value)} placeholder="-30%" maxLength={50} />
                        </Field>
                        <Field label="Діє до" hint="Порожньо — безстрокова акція">
                            <input className="input" type="datetime-local" value={promoModal.data.end_date} onChange={(e) => setPromoField('end_date', e.target.value)} />
                        </Field>
                        <div className="span-2 quick-dates">
                            {[1, 3, 7, 14, 30].map((d) => (
                                <button key={d} type="button" className="filter-chip" onClick={() => setPromoField('end_date', inDays(d))}>
                                    +{d} {pluralUk(d, ['день', 'дні', 'днів'])}
                                </button>
                            ))}
                        </div>
                        <Field label="Опис" className="span-2">
                            <textarea className="input" rows={3} value={promoModal.data.description} onChange={(e) => setPromoField('description', e.target.value)} placeholder="Умови акції, на що діє знижка…" maxLength={3000} />
                        </Field>
                        <Field label="Посилання на акцію" hint="Сайт або сторінка в соцмережі (необов'язково)" className="span-2">
                            <input className="input" type="url" value={promoModal.data.link_url} onChange={(e) => setPromoField('link_url', e.target.value)} placeholder="https://…" />
                        </Field>
                        <div className="span-2">
                            <ImageInput label="Зображення" value={promoModal.data.image_url} onChange={(v) => setPromoField('image_url', v)} fallback="🎁" onError={setFormError} />
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
}

export default MerchantCabinet;