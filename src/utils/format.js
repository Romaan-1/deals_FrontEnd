import { BACKEND_URL } from '../config';

// Чи є значення посиланням на картинку (а не емодзі-заглушкою)
export const isImageUrl = (url) =>
  typeof url === 'string' && (url.startsWith('http') || url.startsWith('/uploads'));

// /uploads/xxx.jpg -> повна адреса на бекенді
export const resolveImageUrl = (url) =>
  typeof url === 'string' && url.startsWith('/uploads') ? `${BACKEND_URL}${url}` : url;

// Українські відмінки: 1 акція, 2 акції, 5 акцій
export const pluralUk = (n, [one, few, many]) => {
  const n10 = Math.abs(n) % 10;
  const n100 = Math.abs(n) % 100;
  if (n10 === 1 && n100 !== 11) return one;
  if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
  return many;
};

// Дата у форматі «21 грудня 2026»
export const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
};
