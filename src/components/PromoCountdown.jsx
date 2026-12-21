import { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

function PromoCountdown({ endDate, onExpire }) {
  const [timeLeft, setTimeLeft] = useState(() => {
    if (!endDate) return null;
    return new Date(endDate).getTime() - Date.now();
  });

  useEffect(() => {
    if (!endDate) return;

    const interval = setInterval(() => {
      const diff = new Date(endDate).getTime() - Date.now();
      if (diff <= 0) {
        clearInterval(interval);
        setTimeLeft(0);
        if (onExpire) onExpire(); // повідомляємо батьківський компонент, що акція закінчилась
      } else {
        setTimeLeft(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [endDate, onExpire]);

  if (!endDate) return null;
  if (timeLeft <= 0) return null;

  const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
  const hours = Math.floor((timeLeft / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((timeLeft / (1000 * 60)) % 60);
  const seconds = Math.floor((timeLeft / 1000) % 60);

  const pad = (n) => String(n).padStart(2, '0');
  const isUrgent = timeLeft < 24 * 60 * 60 * 1000; // менше 24 годин

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: '700',
        fontVariantNumeric: 'tabular-nums',
        backgroundColor: isUrgent ? 'rgba(239, 68, 68, 0.14)' : 'rgba(99, 102, 241, 0.12)',
        color: isUrgent ? '#ef4444' : '#6366f1',
        marginTop: '8px'
      }}
    >
      <Clock size={13} />
      <span>
        {days > 0 ? `${days} дн. ` : ''}
        {pad(hours)}:{pad(minutes)}:{pad(seconds)}
      </span>
    </div>
  );
}

export default PromoCountdown;
