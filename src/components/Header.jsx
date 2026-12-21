import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { Search, X, MapPin, ChevronDown, Sun, Moon, Heart, Shield, Store, House, LogIn, UserPlus } from 'lucide-react';
import PromoLogo from './PromoLogo';
import UserMenu from './UserMenu';

// ==========================================
// ШАПКА САЙТУ + НИЖНЯ НАВІГАЦІЯ НА ТЕЛЕФОНІ
// ==========================================
function Header({ searchQuery, setSearchQuery, activeRegion, onOpenRegionModal, theme, toggleTheme, user, onLogout }) {
  const location = useLocation();
  const navigate = useNavigate();

  const regionLabel = activeRegion?.name || 'Усі міста';
  const isDark = theme === 'dark';
  const isMerchant = user && (user.role === 'merchant' || user.role === 'admin');
  const isAdmin = user?.role === 'admin';

  // Пошук працює з будь-якої сторінки: переносимо користувача на каталог
  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (location.pathname !== '/') navigate('/');
  };

  const navClass = ({ isActive }) => `nav-pill-btn desktop-only ${isActive ? 'active' : ''}`;
  const tabClass = ({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`;

  return (
    <>
      <header className="header">
        <div className="header-bar">
          <Link to="/" className="logo-link" aria-label="PromoHUB — на головну">
            <PromoLogo withText />
          </Link>

          <div className="header-search-wrap">
            <Search size={16} className="header-search-icon" />
            <input
              type="search"
              className="header-search"
              placeholder="Пошук акцій, брендів, товарів…"
              value={searchQuery || ''}
              onChange={(e) => handleSearchChange(e.target.value)}
              enterKeyHint="search"
              aria-label="Пошук акцій"
            />
            {searchQuery && (
              <button type="button" className="header-search-clear" onClick={() => setSearchQuery('')} aria-label="Очистити пошук">
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`nav-pill-btn desktop-only header-city ${activeRegion ? 'active' : ''}`}
            onClick={onOpenRegionModal}
          >
            <MapPin size={15} />
            <span>{regionLabel}</span>
            <ChevronDown size={14} />
          </button>

          <div className="header-right">
            <button
              type="button"
              className="nav-pill-btn icon-pill"
              onClick={toggleTheme}
              title={isDark ? 'Світла тема' : 'Темна тема'}
              aria-label={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            {user ? (
              <>
                <NavLink to="/favorites" className={navClass} title="Обране">
                  <Heart size={16} />
                  <span className="nav-label">Обране</span>
                </NavLink>
                {isMerchant && (
                  <NavLink to="/merchant" className={navClass} title="Кабінет закладу">
                    <Store size={16} />
                    <span className="nav-label">Кабінет</span>
                  </NavLink>
                )}
                {isAdmin && (
                  <NavLink to="/admin" className={navClass} title="Адмін-панель">
                    <Shield size={16} />
                    <span className="nav-label">Адмінка</span>
                  </NavLink>
                )}
                <UserMenu user={user} onLogout={onLogout} />
              </>
            ) : (
              <>
                <NavLink to="/login" className={navClass}>
                  Увійти
                </NavLink>
                <Link to="/register" className="header-cta-btn" aria-label="Реєстрація">
                  <span className="desktop-only-inline">Реєстрація</span>
                  <UserPlus size={17} className="mobile-only-inline" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Нижня панель навігації — тільки на телефоні */}
      <nav className="bottom-nav" aria-label="Основна навігація">
        <NavLink to="/" end className={tabClass}>
          <House size={21} />
          <span>Головна</span>
        </NavLink>
        <button type="button" className={`bottom-nav-item ${activeRegion ? 'has-dot' : ''}`} onClick={onOpenRegionModal}>
          <MapPin size={21} />
          <span className="bottom-nav-ellipsis">{activeRegion ? activeRegion.name : 'Місто'}</span>
        </button>
        {user ? (
          <NavLink to="/favorites" className={tabClass}>
            <Heart size={21} />
            <span>Обране</span>
          </NavLink>
        ) : (
          // Для гостя «Обране» веде на вхід, але не підсвічується разом з «Увійти»
          <Link to="/login" state={{ from: '/favorites' }} className="bottom-nav-item">
            <Heart size={21} />
            <span>Обране</span>
          </Link>
        )}
        {isMerchant && (
          <NavLink to="/merchant" className={tabClass}>
            <Store size={21} />
            <span>Кабінет</span>
          </NavLink>
        )}
        {isAdmin && (
          <NavLink to="/admin" className={tabClass}>
            <Shield size={21} />
            <span>Адмінка</span>
          </NavLink>
        )}
        {!user && (
          <NavLink to="/login" className={tabClass}>
            <LogIn size={21} />
            <span>Увійти</span>
          </NavLink>
        )}
      </nav>
    </>
  );
}

export default Header;