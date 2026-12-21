import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Shield, LayoutDashboard, Hourglass, Users, TicketPercent, Store, RefreshCw, Check, ExternalLink, Trash2, Search,
  MapPin, Clock, Phone, Mail, CheckCircle2, CalendarClock, UserCog, X, Eye, EyeOff, Ban, Star
} from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import ReasonModal from '../components/ReasonModal';
import api, { errorMessage } from '../api/client';
import { discountTone } from '../utils/discount';
import { isImageUrl, resolveImageUrl, formatDate, pluralUk } from '../utils/format';
import { Alert, Badge, EmptyState, PageHeader, Spinner, Tabs } from '../components/ui';

const ROLE_LABELS = { user: 'Користувач', merchant: 'Бізнес', admin: 'Адміністратор' };
const ROLE_TONES = { user: 'muted', merchant: 'success', admin: 'warning' };

const REJECT_PRESETS = ['Вкажіть реальну адресу', 'Додайте робочий телефон', 'Невідповідна категорія', 'Схоже на дублікат'];
const HIDE_PRESETS = ['Неправдива знижка', 'Порушує правила платформи', 'Скарги користувачів'];

const PLACE_STATUS = {
  verified: { label: 'Опубліковано', tone: 'success', icon: CheckCircle2 },
  pending: { label: 'На перевірці', tone: 'warning', icon: Hourglass },
  rejected: { label: 'Відхилено', tone: 'danger', icon: Ban }
};

const initialsOf = (name = '') =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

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
// АДМІН-ПАНЕЛЬ (/admin)
// ==========================================
function AdminPanel({ user, showToast }) {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [pending, setPending] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [places, setPlaces] = useState([]);
  const [dialog, setDialog] = useState(null); // { kind: 'reject' | 'hide' | 'delete-place' | 'delete-promo', target }
  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [userQuery, setUserQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [promoQuery, setPromoQuery] = useState('');
  const [promoFilter, setPromoFilter] = useState('all');
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeFilter, setPlaceFilter] = useState('all');

  // Кожен блок вантажиться окремо: якщо впаде один запит, інші дані все одно покажуться
  const load = useCallback(async () => {
    setLoadError('');
    const requests = [
      ['статистику', '/admin/stats', setStats],
      ['користувачів', '/admin/users', setUsers],
      ['заклади на модерації', '/admin/places/pending', setPending],
      ['відхилені заклади', '/admin/places/rejected', setRejected],
      ['заклади', '/admin/places', setPlaces],
      ['акції', '/admin/promotions', setPromos]
    ];
    const results = await Promise.allSettled(requests.map(([, url]) => api.get(url)));
    const failed = [];
    results.forEach((res, i) => {
      const [label, , apply] = requests[i];
      if (res.status === 'fulfilled') apply(res.value.data);
      else failed.push(`${label} (${res.reason?.response?.status ? `код ${res.reason.response.status}` : 'сервер недоступний'})`);
    });
    if (failed.length) setLoadError(`Не вдалося завантажити: ${failed.join(', ')}.`);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const approvePlace = async (place) => {
    setBusyId(`place-${place.id}`);
    try {
      await api.put(`/admin/places/${place.id}/approve`, { is_verified: true });
      setPending((list) => list.filter((p) => p.id !== place.id));
      setRejected((list) => list.filter((p) => p.id !== place.id));
      showToast(`Заклад «${place.name}» підтверджено`, 'success');
      load();
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося підтвердити заклад'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Відхилення закладу з причиною (вимога 114)
  const rejectPlace = async (place, reason) => {
    setBusyId(`place-${place.id}`);
    try {
      await api.put(`/admin/places/${place.id}/reject`, { reason });
      setPending((list) => list.filter((p) => p.id !== place.id));
      setRejected((list) => [{ ...place, rejection_reason: reason }, ...list]);
      setDialog(null);
      showToast(`Заклад «${place.name}» відхилено`, 'success');
      load();
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося відхилити заклад'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Приховати / показати акцію (вимога 114)
  const setPromoHidden = async (promo, isHidden, reason = '') => {
    setBusyId(`promo-${promo.id}`);
    try {
      const res = await api.put(`/admin/promotions/${promo.id}/visibility`, { is_hidden: isHidden, reason });
      const updated = res.data.promotion;
      setPromos((list) =>
        list.map((p) =>
          p.id === promo.id
            ? {
              ...p,
              is_hidden: updated.is_hidden,
              hidden_reason: updated.hidden_reason,
              is_live: !updated.is_hidden && updated.is_active && (!updated.end_date || new Date(updated.end_date) > new Date())
            }
            : p
        )
      );
      setDialog(null);
      showToast(isHidden ? 'Акцію приховано з каталогу' : 'Акцію знову показано', 'success');
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося змінити видимість акції'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const changeRole = async (target, role) => {
    if (role === target.role) return;
    if (role === 'admin' && !window.confirm(`Надати ${target.full_name} права адміністратора?`)) return;
    setBusyId(`user-${target.id}`);
    try {
      await api.put(`/admin/users/${target.id}/role`, { role });
      setUsers((list) => list.map((u) => (u.id === target.id ? { ...u, role } : u)));
      showToast(`Роль змінено: ${ROLE_LABELS[role]}`, 'success');
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося змінити роль'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const deletePromo = async (promo) => {
    setBusyId(`promo-${promo.id}`);
    try {
      await api.delete(`/promotions/${promo.id}`);
      setPromos((list) => list.filter((p) => p.id !== promo.id));
      setDialog(null);
      showToast('Акцію видалено', 'success');
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося видалити акцію'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Видалення закладу разом з акціями, відгуками, обраним і статистикою
  const deletePlace = async (place) => {
    setBusyId(`place-${place.id}`);
    try {
      const res = await api.delete(`/places/${place.id}`);
      const strip = (list) => list.filter((p) => p.id !== place.id);
      setPlaces(strip);
      setPending(strip);
      setRejected(strip);
      setPromos((list) => list.filter((p) => p.place_id !== place.id));
      setDialog(null);
      showToast(res.data?.message || 'Заклад видалено', 'success');
      load();
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося видалити заклад'), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Для картки з модерації беремо повні дані (кількість акцій, відгуків) зі списку всіх закладів
  const askDeletePlace = (place) => setDialog({ kind: 'delete-place', target: places.find((p) => p.id === place.id) || place });

  // ---------- Фільтри ----------
  const roleCounts = useMemo(
    () => users.reduce((acc, u) => ({ ...acc, [u.role]: (acc[u.role] || 0) + 1 }), {}),
    [users]
  );

  const shownUsers = users.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    const matches = !q || u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
    return matches && (roleFilter === 'all' || u.role === roleFilter);
  });

  const promoState = (p) => (p.is_hidden ? 'hidden' : !p.place_is_verified ? 'unverified' : p.is_live ? 'live' : 'ended');
  const promoCounts = useMemo(
    () => promos.reduce((acc, p) => ({ ...acc, [promoState(p)]: (acc[promoState(p)] || 0) + 1 }), {}),
    [promos]
  );
  const shownPromos = promos.filter((p) => {
    const q = promoQuery.trim().toLowerCase();
    const matches = !q || p.title?.toLowerCase().includes(q) || p.place_name?.toLowerCase().includes(q);
    return matches && (promoFilter === 'all' || promoState(p) === promoFilter);
  });

  const placeCounts = places.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});
  const shownPlaces = places.filter((p) => {
    const q = placeQuery.trim().toLowerCase();
    const matches = !q || [p.name, p.merchant_email, p.merchant_name, p.region_name, p.address]
      .some((v) => v?.toLowerCase().includes(q));
    return matches && (placeFilter === 'all' || p.status === placeFilter);
  });

  if (loading) return <div className="page"><Spinner label="Завантажуємо панель…" /></div>;

  const s = stats || {};
  const newestUsers = [...users].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 5);

  const renderPendingCard = (pl) => (
    <article key={pl.id} className={`venue-card ${pl.rejection_reason ? 'is-rejected' : ''}`}>
      <div className="venue-head">
        <Thumb url={pl.logo_url} fallback="🏬" fit="contain" />
        <div className="venue-title">
          <h3>{pl.name}</h3>
          <div className="venue-badges">
            {pl.rejection_reason
              ? <Badge tone="danger" icon={Ban}>Відхилено</Badge>
              : <Badge tone="warning" icon={Hourglass}>Очікує перевірки</Badge>}
            {pl.category_name && <Badge tone="muted">{pl.category_name}</Badge>}
          </div>
        </div>
      </div>
      <ul className="venue-info">
        <li><MapPin size={14} /> {[pl.region_name, pl.address].filter(Boolean).join(', ')}</li>
        {pl.working_hours && <li><Clock size={14} /> {pl.working_hours}</li>}
        {pl.phone && <li><Phone size={14} /> {pl.phone}</li>}
        <li><Mail size={14} /> {pl.merchant_name ? `${pl.merchant_name} · ` : ''}{pl.merchant_email || 'власник невідомий'}</li>
        {pl.created_at && <li><CalendarClock size={14} /> Заявка від {formatDate(pl.created_at)}</li>}
      </ul>
      {pl.rejection_reason && (
        <p className="reason-note"><strong>Причина:</strong> {pl.rejection_reason}</p>
      )}
      <div className="venue-actions">
        <button
          type="button"
          className="btn btn-success btn-sm"
          onClick={() => approvePlace(pl)}
          disabled={busyId === `place-${pl.id}`}
        >
          <Check size={15} /> {pl.rejection_reason ? 'Підтвердити все одно' : 'Підтвердити'}
        </button>
        {!pl.rejection_reason ? (
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={() => setDialog({ kind: 'reject', target: pl })}
            disabled={busyId === `place-${pl.id}`}
          >
            <X size={15} /> Відхилити
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-danger-soft btn-sm"
            onClick={() => askDeletePlace(pl)}
            disabled={busyId === `place-${pl.id}`}
          >
            <Trash2 size={15} /> Видалити
          </button>
        )}
        <Link to={`/places/${pl.id}`} className="btn btn-secondary btn-sm">
          <ExternalLink size={15} /> Переглянути
        </Link>
      </div>
    </article>
  );

  return (
    <div className="page">
      <PageHeader
        eyebrow={<><Shield size={14} /> Адмін-панель</>}
        title="Керування платформою"
        subtitle="Модерація закладів, ролі користувачів та контроль акцій."
        actions={
          <button type="button" className="btn btn-secondary" onClick={() => { setLoading(true); load(); }}>
            <RefreshCw size={16} /> Оновити
          </button>
        }
      />

      {loadError && (
        <Alert type="error" action={<button type="button" className="btn btn-sm btn-secondary" onClick={load}>Повторити</button>}>
          {loadError}
        </Alert>
      )}

      <div className="toolbar">
        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { key: 'overview', label: 'Огляд', icon: LayoutDashboard },
            { key: 'moderation', label: 'Модерація', icon: Hourglass, count: pending.length },
            { key: 'places', label: 'Заклади', icon: Store, count: places.length },
            { key: 'users', label: 'Користувачі', icon: Users, count: users.length },
            { key: 'promos', label: 'Акції', icon: TicketPercent, count: promos.length }
          ]}
        />
      </div>

      {/* ================= ОГЛЯД ================= */}
      {tab === 'overview' && (
        <>
          <div className="stats-grid">
            <StatCard
              icon={Users}
              label="Користувачі"
              value={s.users?.total ?? users.length}
              hint={`${s.users?.users_count ?? roleCounts.user ?? 0} клієнтів · ${s.users?.merchants_count ?? roleCounts.merchant ?? 0} бізнесів`}
            />
            <StatCard
              icon={Store}
              label="Заклади"
              value={s.places?.total ?? '—'}
              tone="success"
              hint={`${s.places?.verified ?? 0} підтверджено${s.places?.rejected ? ` · ${s.places.rejected} відхилено` : ''}`}
            />
            <StatCard
              icon={TicketPercent}
              label="Активні акції"
              value={s.promotions?.active ?? '—'}
              tone="accent"
              hint={`з ${s.promotions?.total ?? promos.length} усього${s.promotions?.hidden ? ` · ${s.promotions.hidden} приховано` : ''}`}
            />
            <StatCard
              icon={Hourglass}
              label="Чекають модерації"
              value={pending.length}
              tone={pending.length ? 'danger' : 'success'}
              hint={pending.length ? 'Перевірте заявки закладів' : 'Черга порожня'}
            />
          </div>

          <div className="admin-overview">
            <div className="panel">
              <div className="panel-head">
                <h2 className="panel-title"><Hourglass size={18} /> Черга модерації</h2>
                {pending.length > 2 && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab('moderation')}>Усі заявки</button>
                )}
              </div>
              {pending.length === 0 ? (
                <p className="muted">Нових заявок немає. 🎉</p>
              ) : (
                <ul className="attention-list">
                  {pending.slice(0, 4).map((pl) => (
                    <li key={pl.id}>
                      <Thumb url={pl.logo_url} fallback="🏬" fit="contain" />
                      <span>
                        <strong>{pl.name}</strong>
                        <br />
                        <span className="muted">{[pl.region_name, pl.category_name].filter(Boolean).join(' · ')}</span>
                      </span>
                      <button type="button" className="btn btn-success btn-sm" onClick={() => approvePlace(pl)} disabled={busyId === `place-${pl.id}`}>
                        <Check size={15} /> Підтвердити
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2 className="panel-title"><UserCog size={18} /> Нові користувачі</h2>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTab('users')}>Усі</button>
              </div>
              <ul className="mini-user-list">
                {newestUsers.map((u) => (
                  <li key={u.id}>
                    <span className="avatar">{initialsOf(u.full_name)}</span>
                    <div>
                      <strong>{u.full_name}</strong>
                      <span className="muted">{formatDate(u.created_at)}</span>
                    </div>
                    <Badge tone={ROLE_TONES[u.role]}>{ROLE_LABELS[u.role] || u.role}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}

      {/* ================= МОДЕРАЦІЯ ================= */}
      {tab === 'moderation' && (
        <>
          {pending.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Усі заявки розглянуто" text="Коли бізнес додасть новий заклад, він з'явиться тут." />
          ) : (
            <div className="venue-grid">{pending.map(renderPendingCard)}</div>
          )}
          {rejected.length > 0 && (
            <section className="moderation-rejected">
              <h2 className="panel-title"><Ban size={18} /> Відхилені <span className="chip-count">{rejected.length}</span></h2>
              <p className="muted">Після того як власник виправить дані, заклад автоматично повернеться в чергу.</p>
              <div className="venue-grid">{rejected.map(renderPendingCard)}</div>
            </section>
          )}
        </>
      )}

      {/* ================= КОРИСТУВАЧІ ================= */}
      {tab === 'places' && (
        <>
          <div className="list-toolbar">
            <div className="field-control with-icon list-search">
              <Search size={17} className="field-icon" />
              <input className="input" placeholder="Пошук за назвою, містом або email власника…" value={placeQuery} onChange={(e) => setPlaceQuery(e.target.value)} />
            </div>
            <div className="filter-chips filter-row">
              {[
                { key: 'all', label: 'Усі', n: places.length },
                { key: 'verified', label: 'Опубліковані', n: placeCounts.verified || 0 },
                { key: 'pending', label: 'На перевірці', n: placeCounts.pending || 0 },
                { key: 'rejected', label: 'Відхилені', n: placeCounts.rejected || 0 }
              ].map((f) => (
                <button key={f.key} type="button" className={`filter-chip ${placeFilter === f.key ? 'active' : ''}`} onClick={() => setPlaceFilter(f.key)}>
                  {f.label} <span className="chip-count">{f.n}</span>
                </button>
              ))}
            </div>
          </div>

          {shownPlaces.length === 0 ? (
            <EmptyState icon={Store} title="Закладів не знайдено" text="Спробуйте інший запит або фільтр." />
          ) : (
            <ul className="row-list">
              {shownPlaces.map((pl) => {
                const st = PLACE_STATUS[pl.status];
                const busy = busyId === `place-${pl.id}`;
                return (
                  <li key={pl.id} className={`row-item place-row ${pl.status === 'rejected' ? 'is-hidden-soft' : ''}`}>
                    <Thumb url={pl.logo_url} fallback="🏪" fit="contain" />
                    <div className="row-main">
                      <div className="row-title">{pl.name}</div>
                      <div className="row-meta">
                        <span><MapPin size={13} /> {[pl.region_name, pl.category_name].filter(Boolean).join(' · ') || '—'}</span>
                        <span><Mail size={13} /> {pl.merchant_email || 'власника видалено'}</span>
                        <span>
                          <TicketPercent size={13} /> {pl.promotions_count} {pluralUk(pl.promotions_count, ['акція', 'акції', 'акцій'])}
                          {pl.active_promotions_count > 0 && ` (${pl.active_promotions_count} активн.)`}
                        </span>
                        {pl.rating && <span><Star size={13} /> {Number(pl.rating).toFixed(1)} · {pl.reviews_count} {pluralUk(pl.reviews_count, ['відгук', 'відгуки', 'відгуків'])}</span>}
                        {pl.rejection_reason && <span className="row-reason">Причина: {pl.rejection_reason}</span>}
                      </div>
                    </div>
                    <Badge tone={st.tone} icon={st.icon}>{st.label}</Badge>
                    <div className="row-actions">
                      <Link to={`/places/${pl.id}`} className="icon-btn" title="Сторінка закладу" aria-label="Сторінка закладу">
                        <ExternalLink size={16} />
                      </Link>
                      {pl.status === 'verified' ? (
                        <button type="button" className="icon-btn" onClick={() => setDialog({ kind: 'reject', target: pl })} disabled={busy} title="Зняти з публікації" aria-label="Зняти з публікації">
                          <Ban size={16} />
                        </button>
                      ) : (
                        <button type="button" className="icon-btn" onClick={() => approvePlace(pl)} disabled={busy} title="Підтвердити й опублікувати" aria-label="Підтвердити й опублікувати">
                          <Check size={16} />
                        </button>
                      )}
                      <button type="button" className="icon-btn icon-btn-danger" onClick={() => askDeletePlace(pl)} disabled={busy} title="Видалити заклад" aria-label="Видалити заклад">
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

      {tab === 'users' && (
        <>
          <div className="list-toolbar">
            <div className="field-control with-icon list-search">
              <Search size={17} className="field-icon" />
              <input className="input" placeholder="Пошук за ім'ям або email…" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} />
            </div>
            <div className="filter-chips filter-row">
              {[
                { key: 'all', label: 'Усі', n: users.length },
                { key: 'user', label: 'Клієнти', n: roleCounts.user || 0 },
                { key: 'merchant', label: 'Бізнес', n: roleCounts.merchant || 0 },
                { key: 'admin', label: 'Адміни', n: roleCounts.admin || 0 }
              ].map((f) => (
                <button key={f.key} type="button" className={`filter-chip ${roleFilter === f.key ? 'active' : ''}`} onClick={() => setRoleFilter(f.key)}>
                  {f.label} <span className="chip-count">{f.n}</span>
                </button>
              ))}
            </div>
          </div>

          {shownUsers.length === 0 ? (
            <EmptyState icon={Users} title="Нікого не знайдено" text="Спробуйте інший запит або фільтр." />
          ) : (
            <ul className="row-list">
              {shownUsers.map((u) => {
                const isMe = Number(u.id) === Number(user?.id);
                return (
                  <li key={u.id} className="row-item user-row">
                    <span className="avatar avatar-lg">{initialsOf(u.full_name)}</span>
                    <div className="row-main">
                      <div className="row-title">
                        {u.full_name}
                        {isMe && <Badge tone="accent">Це ви</Badge>}
                      </div>
                      <div className="row-meta">
                        <span><Mail size={13} /> {u.email}</span>
                        {u.created_at && <span><CalendarClock size={13} /> з {formatDate(u.created_at)}</span>}
                      </div>
                    </div>
                    <Badge tone={ROLE_TONES[u.role]}>{ROLE_LABELS[u.role] || u.role}</Badge>
                    <div className="row-actions">
                      <select
                        className="input role-select"
                        value={u.role}
                        onChange={(e) => changeRole(u, e.target.value)}
                        disabled={isMe || busyId === `user-${u.id}`}
                        title={isMe ? 'Не можна змінити власну роль' : 'Змінити роль'}
                        aria-label={`Роль користувача ${u.full_name}`}
                      >
                        <option value="user">Користувач</option>
                        <option value="merchant">Бізнес</option>
                        <option value="admin">Адміністратор</option>
                      </select>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {/* ================= АКЦІЇ ================= */}
      {tab === 'promos' && (
        <>
          <div className="list-toolbar">
            <div className="field-control with-icon list-search">
              <Search size={17} className="field-icon" />
              <input className="input" placeholder="Пошук за назвою акції або закладу…" value={promoQuery} onChange={(e) => setPromoQuery(e.target.value)} />
            </div>
            <div className="filter-chips filter-row">
              {[
                { key: 'all', label: 'Усі', n: promos.length },
                { key: 'live', label: 'Активні', n: promoCounts.live || 0 },
                { key: 'ended', label: 'Завершені', n: promoCounts.ended || 0 },
                { key: 'unverified', label: 'Заклад не перевірено', n: promoCounts.unverified || 0 },
                { key: 'hidden', label: 'Приховані', n: promoCounts.hidden || 0 }
              ].map((f) => (
                <button key={f.key} type="button" className={`filter-chip ${promoFilter === f.key ? 'active' : ''}`} onClick={() => setPromoFilter(f.key)}>
                  {f.label} <span className="chip-count">{f.n}</span>
                </button>
              ))}
            </div>
          </div>

          {shownPromos.length === 0 ? (
            <EmptyState icon={TicketPercent} title="Акцій не знайдено" text="Спробуйте інший запит або фільтр." />
          ) : (
            <ul className="row-list">
              {shownPromos.map((p) => {
                const state = promoState(p);
                return (
                  <li key={p.id} className={`row-item ${state === 'hidden' ? 'is-hidden' : ''}`}>
                    <Thumb url={p.image_url} fallback="🎁" />
                    <div className="row-main">
                      <div className="row-title">
                        <span className={`row-discount tone-${discountTone(p.discount_value)}`}>{p.discount_value}</span>
                        {p.title}
                      </div>
                      <div className="row-meta">
                        <span><Store size={13} /> {p.place_name}{p.region_name ? `, ${p.region_name}` : ''}</span>
                        <span><CalendarClock size={13} /> {p.end_date ? `до ${formatDate(p.end_date)}` : 'Безстрокова'}</span>
                        {state === 'hidden' && p.hidden_reason && <span className="row-reason">Причина: {p.hidden_reason}</span>}
                      </div>
                    </div>
                    {state === 'live' && <Badge tone="success" icon={CheckCircle2}>Активна</Badge>}
                    {state === 'ended' && <Badge tone="muted" icon={Clock}>Завершена</Badge>}
                    {state === 'unverified' && <Badge tone="warning" icon={Hourglass}>Заклад на перевірці</Badge>}
                    {state === 'hidden' && <Badge tone="danger" icon={EyeOff}>Приховано</Badge>}
                    <div className="row-actions">
                      <Link to={`/places/${p.place_id}`} className="icon-btn" title="Сторінка закладу" aria-label="Сторінка закладу">
                        <ExternalLink size={16} />
                      </Link>
                      {p.is_hidden ? (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setPromoHidden(p, false)}
                          disabled={busyId === `promo-${p.id}`}
                          title="Показати в каталозі"
                          aria-label="Показати в каталозі"
                        >
                          <Eye size={16} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setDialog({ kind: 'hide', target: p })}
                          disabled={busyId === `promo-${p.id}`}
                          title="Приховати з каталогу"
                          aria-label="Приховати з каталогу"
                        >
                          <EyeOff size={16} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => setDialog({ kind: 'delete-promo', target: p })}
                        disabled={busyId === `promo-${p.id}`}
                        title="Видалити акцію"
                        aria-label="Видалити акцію"
                      >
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

      <ReasonModal
        open={dialog?.kind === 'reject'}
        title={`${dialog?.target?.is_verified ? 'Зняти з публікації' : 'Відхилити'} «${dialog?.target?.name ?? ''}»`}
        text={
          dialog?.target?.is_verified
            ? 'Заклад і всі його акції зникнуть з каталогу. Власник побачить причину в кабінеті й зможе виправити дані — тоді заклад знову піде на перевірку.'
            : "Власник побачить причину в кабінеті. Коли він виправить дані, заклад знову з'явиться в черзі модерації."
        }
        presets={REJECT_PRESETS}
        required
        confirmLabel={dialog?.target?.is_verified ? 'Зняти з публікації' : 'Відхилити'}
        confirmIcon={X}
        busy={busyId === `place-${dialog?.target?.id}`}
        onConfirm={(reason) => rejectPlace(dialog.target, reason)}
        onClose={() => setDialog(null)}
      />
      <ReasonModal
        open={dialog?.kind === 'hide'}
        title={`Приховати «${dialog?.target?.title ?? ''}»`}
        text="Акція зникне з каталогу, сторінки закладу та обраного. Власник побачить її в кабінеті з позначкою «Приховано»."
        presets={HIDE_PRESETS}
        confirmLabel="Приховати"
        confirmIcon={EyeOff}
        busy={busyId === `promo-${dialog?.target?.id}`}
        onConfirm={(reason) => setPromoHidden(dialog.target, true, reason)}
        onClose={() => setDialog(null)}
      />
      <ConfirmModal
        open={dialog?.kind === 'delete-place'}
        title={`Видалити заклад «${dialog?.target?.name ?? ''}»?`}
        text="Це остаточно, відновити не вийде. Разом із закладом буде видалено:"
        details={[
          `${dialog?.target?.promotions_count ?? 0} ${pluralUk(dialog?.target?.promotions_count ?? 0, ['акція', 'акції', 'акцій'])}`,
          `${dialog?.target?.reviews_count ?? 0} ${pluralUk(dialog?.target?.reviews_count ?? 0, ['відгук', 'відгуки', 'відгуків'])}`,
          'записи користувачів в обраному та статистику переглядів'
        ]}
        requireText={dialog?.target?.name}
        confirmLabel="Видалити заклад"
        busy={busyId === `place-${dialog?.target?.id}`}
        onConfirm={() => deletePlace(dialog.target)}
        onClose={() => setDialog(null)}
      />
      <ConfirmModal
        open={dialog?.kind === 'delete-promo'}
        title={`Видалити акцію «${dialog?.target?.title ?? ''}»?`}
        text="Акція зникне з каталогу, обраного користувачів і статистики закладу. Відновити її не вийде."
        confirmLabel="Видалити акцію"
        busy={busyId === `promo-${dialog?.target?.id}`}
        onConfirm={() => deletePromo(dialog.target)}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

export default AdminPanel;