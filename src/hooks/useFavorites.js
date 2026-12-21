import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';

// Спільна логіка «обраного» для головної, сторінки закладу та сторінки обраного
export default function useFavorites(user, showToast) {
  const navigate = useNavigate();
  const [ids, setIds] = useState(() => new Set());

  useEffect(() => {
    if (!user) {
      setIds(new Set());
      return;
    }
    api.get('/favorites')
      .then((res) => setIds(new Set(res.data.map((i) => Number(i.promotion_id || i.id)))))
      .catch(() => { });
  }, [user]);

  const isFavorite = useCallback((promoId) => ids.has(Number(promoId)), [ids]);

  const toggleFavorite = useCallback(async (promoId) => {
    if (!user) {
      showToast?.('Увійдіть в акаунт, щоб зберігати акції', 'error');
      navigate('/login', { state: { from: window.location.pathname } });
      return false;
    }

    const id = Number(promoId);
    const wasFavorite = ids.has(id);

    // Оптимістичне оновлення: серце змінюється одразу, а при помилці повертається назад
    setIds((prev) => {
      const next = new Set(prev);
      if (wasFavorite) next.delete(id); else next.add(id);
      return next;
    });

    try {
      if (wasFavorite) await api.delete(`/favorites/${id}`);
      else await api.post('/favorites', { promotion_id: id });
      showToast?.(wasFavorite ? 'Видалено з обраного' : 'Збережено в обране', 'success');
      return true;
    } catch (err) {
      setIds((prev) => {
        const next = new Set(prev);
        if (wasFavorite) next.add(id); else next.delete(id);
        return next;
      });
      showToast?.(errorMessage(err, 'Не вдалося оновити обране'), 'error');
      return false;
    }
  }, [ids, user, navigate, showToast]);

  return { isFavorite, toggleFavorite, favoriteCount: ids.size };
}
