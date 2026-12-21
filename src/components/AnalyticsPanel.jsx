import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, MousePointerClick, Heart, Store, Percent, Users, TrendingUp, TrendingDown, Minus, Table2, BarChart3, RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { discountTone } from '../utils/discount';
import { Alert, EmptyState, Spinner } from './ui';

// ==========================================
// Аналітика закладу (вимога 121): перегляди, кліки «Забрати», збереження за 7 / 30 днів
// ==========================================

const METRICS = [
  { key: 'views', label: 'Перегляди акцій', short: 'Перегляди', icon: Eye },
  { key: 'clicks', label: 'Кліки «Забрати»', short: 'Кліки', icon: MousePointerClick },
  { key: 'favorites', label: 'Збереження в обране', short: 'Збереження', icon: Heart },
  { key: 'place_views', label: 'Відкриття сторінки закладу', short: 'Сторінка закладу', icon: Store }
];

const nf = new Intl.NumberFormat('uk-UA');
const fmt = (n) => nf.format(n || 0);
const dayLabel = (iso, opts = { day: 'numeric', month: 'short' }) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('uk-UA', opts).replace('.', '');

// Зміна відносно попереднього періоду
const delta = (cur, prev) => {
  if (!prev) return cur ? { text: 'нове', dir: 'up' } : { text: 'без змін', dir: 'flat' };
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (pct === 0) return { text: '0%', dir: 'flat' };
  return { text: `${pct > 0 ? '+' : ''}${pct}%`, dir: pct > 0 ? 'up' : 'down' };
};

const deltaPoints = (cur, prev) => {
  const d = Math.round((cur - prev) * 10) / 10;
  if (d === 0) return { text: '0 п.п.', dir: 'flat' };
  return { text: `${d > 0 ? '+' : ''}${String(d).replace('.', ',')} п.п.`, dir: d > 0 ? 'up' : 'down' };
};

function Delta({ value, period }) {
  const Icon = value.dir === 'up' ? TrendingUp : value.dir === 'down' ? TrendingDown : Minus;
  return (
    <span className={`an-delta is-${value.dir}`} title={`Порівняно з попередніми ${period} днями`}>
      <Icon size={13} aria-hidden="true" />
      {value.text}
    </span>
  );
}

// «Круглі» поділки осі Y: 0, 50, 100, 150…
const niceTicks = (max, count = 4) => {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) || raw;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + 1e-9; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
};

// Стовпчик: заокруглений верх 4px, прямий низ біля осі
const barPath = (x, y, w, h) => {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
};

function DailyChart({ daily, metric, days }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(720);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = 260;
  const pad = { top: 16, right: 8, bottom: 30, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const values = daily.map((d) => d[metric.key]);
  const ticks = niceTicks(Math.max(...values, 0));
  const yMax = ticks[ticks.length - 1] || 1;
  const band = plotW / daily.length;
  const barW = Math.max(2, Math.min(24, band - 2)); // ≤24px, щонайменше 2px повітря між стовпчиками
  const y = (v) => pad.top + plotH - (v / yMax) * plotH;
  const labelEvery = days === 30 ? (width < 560 ? 7 : 5) : width < 420 ? 2 : 1;
  const metricInfo = METRICS;

  const onKeyDown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    setActive((cur) => {
      const last = daily.length - 1;
      if (e.key === 'Home') return 0;
      if (e.key === 'End') return last;
      if (cur === null) return last;
      return Math.min(last, Math.max(0, cur + (e.key === 'ArrowRight' ? 1 : -1)));
    });
  };

  const tip = active !== null ? daily[active] : null;
  const tipLeft = active !== null ? pad.left + band * active + band / 2 : 0;

  return (
    <div className="an-chart" ref={wrapRef}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${metric.label} по днях. Стрілками ліворуч і праворуч можна переглянути значення.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((cur) => (cur === null ? daily.length - 1 : cur))}
        onBlur={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        {/* сітка й підписи осі Y */}
        {ticks.map((t) => (
          <g key={t}>
            <line className="an-grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
            <text className="an-axis" x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{fmt(t)}</text>
          </g>
        ))}

        {/* стовпчики */}
        {daily.map((d, i) => {
          const v = d[metric.key];
          const h = v > 0 ? Math.max(2, plotH - (y(v) - pad.top)) : 0;
          const x = pad.left + band * i + (band - barW) / 2;
          return (
            <g key={d.date}>
              {h > 0 && <path className={`an-bar ${active === i ? 'is-active' : ''}`} d={barPath(x, pad.top + plotH - h, barW, h)} />}
              {/* зона наведення — уся смуга дня, а не лише стовпчик */}
              <rect
                className="an-hit"
                x={pad.left + band * i}
                y={pad.top}
                width={band}
                height={plotH}
                onPointerEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              />
              {(i % labelEvery === (daily.length - 1) % labelEvery) && (
                <text className="an-axis" x={pad.left + band * i + band / 2} y={height - 10} textAnchor="middle">
                  {dayLabel(d.date)}
                </text>
              )}
            </g>
          );
        })}
        <line className="an-baseline" x1={pad.left} x2={width - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} />
      </svg>

      {tip && (
        <div
          className={`an-tooltip ${tipLeft > width - 190 ? 'is-left' : ''}`}
          style={{ left: tipLeft }}
          role="status"
        >
          <div className="an-tooltip-date">{dayLabel(tip.date, { weekday: 'short', day: 'numeric', month: 'long' })}</div>
          {metricInfo.map((m) => (
            <div key={m.key} className={`an-tooltip-row ${m.key === metric.key ? 'is-current' : ''}`}>
              <strong>{fmt(tip[m.key])}</strong>
              <span>{m.short}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AnalyticsPanel({ places = [] }) {
  const [days, setDays] = useState(7);
  const [placeId, setPlaceId] = useState('');
  const [metricKey, setMetricKey] = useState('views');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showTable, setShowTable] = useState(false);
  const reqRef = useRef(0);

  const verifiedPlaces = places.filter((p) => p.is_verified);

  const load = useCallback(() => {
    const id = ++reqRef.current;
    setLoading(true);
    setError('');
    api.get('/merchant/analytics', { params: { days, ...(placeId ? { place_id: placeId } : {}) } })
      .then((res) => id === reqRef.current && setData(res.data))
      .catch((err) => id === reqRef.current && setError(errorMessage(err, 'Не вдалося завантажити аналітику')))
      .finally(() => id === reqRef.current && setLoading(false));
  }, [days, placeId]);

  useEffect(() => {
    load();
  }, [load]);

  const metric = METRICS.find((m) => m.key === metricKey);
  const totals = data?.totals;
  const prev = data?.previous;
  const isEmpty = totals && METRICS.every((m) => !totals[m.key]);

  const topMax = useMemo(() => Math.max(1, ...(data?.top || []).map((t) => t.views)), [data]);

  return (
    <div className="analytics">
      {/* фільтри — один ряд над усім, що вони змінюють */}
      <div className="an-filters">
        <div className="segmented" role="group" aria-label="Період">
          {[7, 30].map((d) => (
            <button key={d} type="button" className={days === d ? 'active' : ''} aria-pressed={days === d} onClick={() => setDays(d)}>
              {d} днів
            </button>
          ))}
        </div>
        {verifiedPlaces.length > 1 && (
          <select className="input an-select" value={placeId} onChange={(e) => setPlaceId(e.target.value)} aria-label="Заклад">
            <option value="">Усі заклади</option>
            {verifiedPlaces.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        )}
        {data && (
          <span className="an-range muted">
            {dayLabel(data.from, { day: 'numeric', month: 'long' })} — {dayLabel(data.to, { day: 'numeric', month: 'long' })}
          </span>
        )}
        <button type="button" className="icon-btn an-refresh" onClick={load} title="Оновити" aria-label="Оновити">
          <RefreshCw size={16} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {error && <Alert type="error" action={<button type="button" className="btn btn-sm btn-secondary" onClick={load}>Повторити</button>}>{error}</Alert>}

      {!data && loading && <Spinner label="Рахуємо статистику…" />}

      {data && (
        <div className={`an-body ${loading ? 'is-refreshing' : ''}`}>
          {verifiedPlaces.length === 0 && (
            <Alert type="info">Статистика з'явиться, коли адміністратор підтвердить ваш заклад і покупці побачать акції.</Alert>
          )}

          {/* плитки показників: натискання обирає, що показати на графіку */}
          <div className="an-tiles">
            {METRICS.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.key}
                  type="button"
                  className={`an-tile ${metricKey === m.key ? 'active' : ''}`}
                  aria-pressed={metricKey === m.key}
                  onClick={() => setMetricKey(m.key)}
                >
                  <span className="an-tile-label"><Icon size={15} aria-hidden="true" /> {m.label}</span>
                  <span className="an-tile-value">{fmt(totals[m.key])}</span>
                  <Delta value={delta(totals[m.key], prev[m.key])} period={days} />
                </button>
              );
            })}
            <div className="an-tile is-static">
              <span className="an-tile-label"><Percent size={15} aria-hidden="true" /> Конверсія в клік</span>
              <span className="an-tile-value">{String(totals.ctr).replace('.', ',')}%</span>
              <Delta value={prev.views ? deltaPoints(totals.ctr, prev.ctr) : delta(totals.views, 0)} period={days} />
            </div>
            <div className="an-tile is-static">
              <span className="an-tile-label"><Users size={15} aria-hidden="true" /> Унікальні відвідувачі</span>
              <span className="an-tile-value">{fmt(totals.visitors)}</span>
              <Delta value={delta(totals.visitors, prev.visitors)} period={days} />
            </div>
          </div>

          <section className="panel an-chart-panel">
            <div className="an-chart-head">
              <h2 className="panel-title">
                <BarChart3 size={18} /> {metric.label} по днях
              </h2>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
                {showTable ? <><BarChart3 size={15} /> Графік</> : <><Table2 size={15} /> Таблиця</>}
              </button>
            </div>

            {isEmpty ? (
              <EmptyState
                icon={BarChart3}
                title="Ще немає даних за цей період"
                text="Перегляди й кліки з'являться, щойно покупці побачать ваші акції в каталозі."
              />
            ) : showTable ? (
              <div className="table-scroll">
                <table className="an-table">
                  <thead>
                    <tr>
                      <th scope="col">Дата</th>
                      {METRICS.map((m) => <th key={m.key} scope="col" className="num">{m.short}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.daily].reverse().map((d) => (
                      <tr key={d.date}>
                        <th scope="row">{dayLabel(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</th>
                        {METRICS.map((m) => <td key={m.key} className="num">{fmt(d[m.key])}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <DailyChart daily={data.daily} metric={metric} days={days} />
            )}
          </section>

          <section className="panel">
            <h2 className="panel-title"><TrendingUp size={18} /> Найпопулярніші акції</h2>
            {data.top.length === 0 ? (
              <p className="muted">Додайте першу акцію, щоб побачити її статистику.</p>
            ) : (
              <div className="table-scroll">
                <table className="an-table an-top">
                  <thead>
                    <tr>
                      <th scope="col">Акція</th>
                      <th scope="col" className="num">Перегляди</th>
                      <th scope="col" className="num">Кліки</th>
                      <th scope="col" className="num">Конверсія</th>
                      <th scope="col" className="num">Збереження</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.top.map((t) => (
                      <tr key={t.id} className={t.is_live ? '' : 'is-ended'}>
                        <th scope="row">
                          <div className="an-top-title">
                            <span className={`row-discount tone-${discountTone(t.discount_value)}`}>{t.discount_value}</span>
                            <span>
                              <span className="an-top-name">{t.title}</span>
                              <span className="muted an-top-place">{t.place_name}{t.is_live ? '' : ' · завершена'}</span>
                            </span>
                          </div>
                        </th>
                        <td className="num">
                          <span className="an-inline-bar" style={{ '--w': `${(t.views / topMax) * 100}%` }} aria-hidden="true" />
                          {fmt(t.views)}
                        </td>
                        <td className="num">{fmt(t.clicks)}</td>
                        <td className="num">{String(t.ctr).replace('.', ',')}%</td>
                        <td className="num">{fmt(t.favorites)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <p className="an-footnote muted">
            Перегляд рахується, коли картку акції видно на екрані хоча б секунду; повтори від того самого відвідувача
            протягом 30 хвилин не враховуються. Ваші власні перегляди не рахуються. Дні — за київським часом.
          </p>
        </div>
      )}
    </div>
  );
}

export default AnalyticsPanel;
