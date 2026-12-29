// Поділитися акцією: посилання веде на сторінку /promo/:id,
// для якої месенджери показують прев'ю з фото та назвою (functions/promo/[id].js)
export const promoUrl = (promoId) => `${window.location.origin}/promo/${promoId}`;

export const shareText = (promo) => {
  const title = promo.title || 'Акція';
  const discount = promo.discount_value && !title.includes(promo.discount_value) ? ` (${promo.discount_value})` : '';
  const place = promo.place_name ? ` - ${promo.place_name}` : '';
  return `${title}${discount}${place}`;
};

// Заздалегідь відкриває сторінку акції на сервері, щоб прев'ю було готове,
// коли по нього прийде месенджер
export const warmPreview = (promoId) => {
  fetch(`/promo/${promoId}`).catch(() => {});
};

// На телефоні відкриває системне меню «Поділитися». Повертає false, якщо його немає
export const nativeShare = async (promo) => {
  const isPhone = window.matchMedia?.('(pointer: coarse)').matches;
  if (!isPhone || !navigator.share) return false;
  warmPreview(promo.id);
  try {
    await navigator.share({ title: promo.title, text: shareText(promo), url: promoUrl(promo.id) });
    return true;
  } catch (err) {
    return err?.name === 'AbortError'; // людина просто закрила меню
  }
};

export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
