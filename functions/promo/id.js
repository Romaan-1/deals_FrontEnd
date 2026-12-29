// Cloudflare Pages Function для адрес /promo/:id.
// Віддає звичайну сторінку сайту, але з назвою, описом і фото конкретної акції в тегах Open Graph:
// саме їх читають Telegram, Viber, WhatsApp і Facebook, щоб показати прев'ю посилання.
const DEFAULT_API = 'https://deals-backend-6qg9.onrender.com';
const API_TIMEOUT = 6000; // якщо бекенд ще прокидається, не змушуємо месенджер чекати
const CACHE_SECONDS = 300;

const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

const formatDate = (value) =>
  new Date(value)
    .toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Kiev' })
    .replace(/\s*р\.$/, '');

async function loadPromo(id, { env, request, waitUntil }) {
  const api = (env.VITE_API_URL || DEFAULT_API).replace(/\/+$/, '');
  const cache = caches.default;
  const cacheKey = new Request(new URL(`/__promo-preview/${id}`, request.url));

  const cached = await cache.match(cacheKey);
  if (cached) return { api, promo: await cached.json() };

  const res = await fetch(`${api}/api/promotions/${id}`, { signal: AbortSignal.timeout(API_TIMEOUT) });
  if (!res.ok) return { api, promo: null };
  const promo = await res.json();
  waitUntil(
    cache.put(cacheKey, Response.json(promo, { headers: { 'Cache-Control': `public, max-age=${CACHE_SECONDS}` } }))
  );
  return { api, promo };
}

const buildMeta = (promo, api, origin) => {
  // «-20% · Назва», якщо знижки ще немає в самій назві
  const discount = promo.discount_value && !promo.title.includes(promo.discount_value) ? `${promo.discount_value} · ` : '';
  const until = promo.end_date ? `${promo.is_expired ? 'Діяла' : 'Діє'} до ${formatDate(promo.end_date)}` : '';
  const place = [promo.place_name, promo.region_name].filter(Boolean).join(', ');
  const image = String(promo.image_url || '');
  const photo = image.startsWith('/uploads') ? api + image : /^https?:\/\//.test(image) ? image : null;
  return {
    title: cut(`${discount}${promo.title}`, 110),
    description: cut([place, until, promo.description].filter(Boolean).join('. ').replace(/\s+/g, ' '), 200),
    image: photo || `${origin}/og-image.png`,
    ownPhoto: Boolean(photo),
    url: `${origin}/promo/${promo.id}`
  };
};

const setContent = (value) => ({ element: (el) => el.setAttribute('content', value) });
const remove = { element: (el) => el.remove() };

export async function onRequest(context) {
  const { request, env, params } = context;
  const { origin } = new URL(request.url);

  // Для React Router сторінка та сама, що й головна
  const page = await env.ASSETS.fetch(new URL('/', origin));
  const headers = new Headers(page.headers);
  headers.delete('ETag');
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  const html = new Response(page.body, { status: page.status, headers });

  let found = null;
  if (/^\d{1,9}$/.test(params.id)) {
    try {
      found = await loadPromo(params.id, context);
    } catch (error) {
      console.error('Не вдалося отримати акцію для прев\'ю:', error.message);
    }
  }
  if (!found?.promo) return html; // лишаються загальні теги сайту

  const meta = buildMeta(found.promo, found.api, origin);
  const rewriter = new HTMLRewriter()
    .on('title', { element: (el) => el.setInnerContent(`${meta.title} - PromoHUB`) })
    .on('meta[name="description"]', setContent(meta.description))
    .on('meta[property="og:title"]', setContent(meta.title))
    .on('meta[property="og:description"]', setContent(meta.description))
    .on('meta[property="og:url"]', setContent(meta.url))
    .on('meta[property="og:image"]', setContent(meta.image))
    .on('meta[property="og:image:alt"]', setContent(found.promo.title));
  if (meta.ownPhoto) {
    // Розміри в index.html стосуються лише загальної картинки сайту
    rewriter.on('meta[property="og:image:width"]', remove).on('meta[property="og:image:height"]', remove);
  }
  return rewriter.transform(html);
}
