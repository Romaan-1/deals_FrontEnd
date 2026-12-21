import { useEffect, useRef } from 'react';
import { trackPromoView } from '../utils/analytics';

// Рахує перегляд картки, коли щонайменше половина її пробула на екрані 1 секунду
export default function useTrackView(promotionId, enabled = true) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || !promotionId || typeof IntersectionObserver === 'undefined') return undefined;

    let timer = null;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timer = setTimeout(() => {
            trackPromoView(promotionId);
            observer.disconnect();
          }, 1000);
        } else {
          clearTimeout(timer);
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [promotionId, enabled]);

  return ref;
}
