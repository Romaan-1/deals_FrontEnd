import api from '../api/client';
import { API_URL } from '../config';

// Збір подій для аналітики закладів (вимога 121).
// Події накопичуються в черзі й відправляються пачкою раз на кілька секунд,
// а не окремим запитом на кожну картку.
const FLUSH_DELAY = 4000;
const MAX_BATCH = 30;
const SEEN_KEY = 'promohub_seen_events';

let queue = [];
let timer = null;

// Анонімний id браузера — щоб не рахувати повторні перегляди тієї самої людини
const visitorId = () => {
  try {
    let id = localStorage.getItem('visitor_id');
    if (!id) {
      id = (crypto.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`).replace(/[^A-Za-z0-9-]/g, '');
      localStorage.setItem('visitor_id', id);
    }
    return id;
  } catch {
    return 'anonymous-visitor';
  }
};

// Перегляд тієї самої картки в межах вкладки браузера відправляємо лише раз
const seen = (() => {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
})();
const markSeen = (key) => {
  seen.add(key);
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-500)));
  } catch {
    /* приватний режим — не страшно */
  }
};

const flush = () => {
  clearTimeout(timer);
  timer = null;
  if (queue.length === 0) return;
  const events = queue.splice(0, MAX_BATCH);
  api.post('/events', { visitor_id: visitorId(), events }).catch(() => {
    /* аналітика не повинна заважати користувачу */
  });
  if (queue.length) timer = setTimeout(flush, FLUSH_DELAY);
};

// Коли вкладку закривають — відправляємо залишок запитом, який браузер доставить і після закриття
const flushOnLeave = () => {
  if (queue.length === 0) return;
  const events = queue.splice(0, MAX_BATCH);
  const token = localStorage.getItem('token');
  try {
    fetch(`${API_URL}/events`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ visitor_id: visitorId(), events })
    }).catch(() => {});
  } catch {
    /* ігноруємо */
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushOnLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushOnLeave();
  });
}

const enqueue = (event, { once = true, now = false } = {}) => {
  const key = `${event.type}:${event.promotion_id ?? ''}:${event.place_id ?? ''}`;
  if (once && seen.has(key)) return;
  if (once) markSeen(key);
  queue.push(event);
  if (now || queue.length >= MAX_BATCH) flush();
  else if (!timer) timer = setTimeout(flush, FLUSH_DELAY);
};

export const trackPromoView = (promotionId) => enqueue({ type: 'view', promotion_id: promotionId });
// Клік «Забрати» відправляємо одразу: користувач може піти на сайт закладу
export const trackPromoClick = (promotionId) => enqueue({ type: 'click', promotion_id: promotionId }, { once: false, now: true });
export const trackPlaceView = (placeId) => enqueue({ type: 'place_view', place_id: placeId });
