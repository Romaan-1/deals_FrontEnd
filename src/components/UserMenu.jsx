import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ChevronDown, Heart, Shield, Store, LogOut } from 'lucide-react';

// МЕНЮ КОРИСТУВАЧА (аватар + випадаючий список)
function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const displayName = user.full_name || user.email || 'Користувач';
  const firstName = displayName.split(/\s+/)[0];
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const roleLabel =
    { admin: 'Адміністратор', merchant: 'Бізнес', user: 'Користувач' }[user.role] || 'Користувач';

  // Закриваємо меню при переході на іншу сторінку та по Escape
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const go = (path) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <div className="user-menu">
      <button
        type="button"
        className={`user-menu-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <span className="avatar">{initials}</span>
        <span className="user-menu-name">{firstName}</span>
        <ChevronDown size={14} className={`chevron ${open ? 'rotated' : ''}`} />
      </button>

      {open && (
        <>
          <div className="dropdown-backdrop" onClick={() => setOpen(false)} />
          <div className="user-menu-dropdown" role="menu">
            <div className="user-menu-head">
              <span className="avatar avatar-lg">{initials}</span>
              <div style={{ minWidth: 0 }}>
                <div className="user-menu-fullname">{displayName}</div>
                {user.email && <div className="user-menu-email">{user.email}</div>}
                <span className={`role-badge role-${user.role || 'user'}`}>{roleLabel}</span>
              </div>
            </div>

            <div className="dropdown-sep" />

            <button type="button" className="dropdown-item" onClick={() => go('/favorites')}>
              <Heart size={16} /> Обране
            </button>
            {(user.role === 'merchant' || user.role === 'admin') && (
              <button type="button" className="dropdown-item" onClick={() => go('/merchant')}>
                <Store size={16} /> Кабінет закладу
              </button>
            )}
            {user.role === 'admin' && (
              <button type="button" className="dropdown-item" onClick={() => go('/admin')}>
                <Shield size={16} /> Адмін-панель
              </button>
            )}

            <div className="dropdown-sep" />

            <button
              type="button"
              className="dropdown-item danger"
              onClick={() => {
                setOpen(false);
                if (onLogout) onLogout();
                navigate('/');
              }}
            >
              <LogOut size={16} /> Вийти
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default UserMenu;
