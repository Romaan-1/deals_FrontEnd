import { useState, useEffect, useRef } from 'react';
import { Clock, Flame } from 'lucide-react';
import { pluralUk } from '../utils/format';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Людський текст залишку часу (вимога 108):
// «Діє ще 3 дні» → «Закінчується через 5 год 12 хв» → «Закінчується через 4 хв 09 с»
// short — коротко для вузьких карток: «Ще 5 год 12 хв»
export const formatTimeLeft = (ms, short = false) => {
  const prefix = short ? 'Ще' : 'Закінчується через';
  if (ms >= DAY) {
    const days = Math.floor(ms / DAY);
    return { text: `${short ? 'Ще' : 'Діє ще'} ${days} ${pluralUk(days, ['день', 'дні', 'днів'])}`, urgent: false };
  }
  const hours = Math.floor(ms / HOUR);
  const minutes = Math.floor((ms % HOUR) / 60000);
  if (hours >= 1) return { text: `${prefix} ${hours} год ${minutes} хв`, urgent: true };
  const seconds = Math.floor((ms % 60000) / 1000);
  return { text: `${prefix} ${minutes} хв ${String(seconds).padStart(2, '0')} с`, urgent: true };
};

function PromoCountdown({ endDate, onExpire, short = false }) {
  const [timeLeft, setTimeLeft] = useState(() => (endDate ? new Date(endDate).getTime() - Date.now() : null));

  // onExpire у ref, щоб нова функція від батька не перезапускала таймер
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!endDate) return undefined;
    const end = new Date(endDate).getTime();
    let timer;

    const tick = () => {
      const diff = end - Date.now();
      if (diff <= 0) {
        setTimeLeft(0);
        onExpireRef.current?.(); // акція закінчилась — картку прибирають з каталогу
        return;
      }
      setTimeLeft(diff);
      // В останню годину оновлюємо щосекунди, інакше — щохвилини
      timer = setTimeout(tick, diff < HOUR ? 1000 : Math.min(60000, diff % 60000 || 60000));
    };
    tick();
    return () => clearTimeout(timer);
  }, [endDate]);

  if (!endDate || timeLeft <= 0) return null;

  const { text, urgent } = formatTimeLeft(timeLeft, short);
  const Icon = urgent ? Flame : Clock;

  return (
    <span className={`countdown ${urgent ? 'urgent' : ''}`} title={new Date(endDate).toLocaleString('uk-UA')}>
      <Icon size={13} />
      {text}
    </span>
  );
}

export default PromoCountdown;