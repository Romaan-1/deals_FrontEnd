import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { CircleCheck, CircleAlert } from 'lucide-react';
import api, { errorMessage } from './api/client';
import Header from './components/Header';
import Footer from './components/Footer';
import RegionModal from './components/RegionModal';
import MainPage from './pages/MainPage';
import PlacePage from './pages/PlacePage';
import PromoPage from './pages/PromoPage';
import AuthPage from './pages/AuthPage';
import MerchantCabinet from './pages/MerchantCabinet';
import FavoritesPage from './pages/FavoritesPage';
import AdminPanel from './pages/AdminPanel';
import ResetPasswordPage from './pages/ResetPasswordPage';
import LegalPage from './pages/LegalPage';
import NotFoundPage from './pages/NotFoundPage';

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    return null;
  }
};

const readStoredRegion = () => {
  try {
    const r = JSON.parse(localStorage.getItem('region') || 'null');
    return r && r.id ? r : null;
  } catch {
    return null;
  }
};

// Старі посилання /place/:id ведуть на нову адресу /places/:id
function LegacyPlaceRedirect() {
  const { id } = useParams();
  return <Navigate to={`/places/${id}`} replace />;
}

// Сторінка лише для користувачів, що увійшли (і, за потреби, з певною роллю)
function RequireAuth({ user, roles, children }) {
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

// Прокрутка вгору при переході між сторінками (крім якорів #...)
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo({ top: 0 });
  }, [pathname, hash]);
  return null;
}

// Скидання сесії, коли сервер відповів 401 (див. src/api/client.js)
function SessionWatcher({ onExpired }) {
  const navigate = useNavigate();
  useEffect(() => {
    const handler = () => {
      onExpired();
      navigate('/login', { replace: true });
    };
    window.addEventListener('auth:expired', handler);
    return () => window.removeEventListener('auth:expired', handler);
  }, [navigate, onExpired]);
  return null;
}

// ==========================================
// ГОЛОВНИЙ КОМПОНЕНТ APP
// ==========================================
export default function App() {
  const [currentUser, setCurrentUser] = useState(readStoredUser);
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');

  const [regions, setRegions] = useState([]);
  const [activeRegion, setActiveRegion] = useState(readStoredRegion);
  const [searchQuery, setSearchQuery] = useState('');
  const [showRegionModal, setShowRegionModal] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'light');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  // Автоматично ховаємо сповіщення
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b1120' : '#ffffff');
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Вибране місто зберігається між візитами (вимога 101)
  useEffect(() => {
    if (activeRegion) localStorage.setItem('region', JSON.stringify({ id: activeRegion.id, name: activeRegion.name }));
    else localStorage.removeItem('region');
  }, [activeRegion]);

  // Якщо збережене місто видалили з бази — скидаємо вибір
  useEffect(() => {
    if (regions.length && activeRegion && !regions.some((r) => Number(r.id) === Number(activeRegion.id))) {
      setActiveRegion(null);
    }
  }, [regions, activeRegion]);

  const fetchRegions = useCallback(() => {
    api.get('/regions')
      .then((res) => setRegions(Array.isArray(res.data) ? res.data : []))
      .catch(() => { });
  }, []);

  useEffect(() => {
    fetchRegions();
  }, [fetchRegions]);

  const handleAuthSuccess = (user, newToken) => {
    setCurrentUser(user);
    setToken(newToken);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', newToken);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setToken('');
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    showToast('Ви вийшли з акаунту', 'success');
  };

  const handleSessionExpired = useCallback(() => {
    setCurrentUser(null);
    setToken('');
    showToast('Сесія завершилась. Увійдіть знову.', 'error');
  }, [showToast]);

  // Додавання нового міста (повертає true, якщо вдалося)
  const handleAddCity = async (name) => {
    if (!token) {
      showToast('Увійдіть в акаунт, щоб додати нове місто', 'error');
      return false;
    }
    try {
      const res = await api.post('/regions', { name });
      showToast(`Місто «${res.data.name}» додано`, 'success');
      setActiveRegion(res.data);
      setShowRegionModal(false);
      fetchRegions();
      return true;
    } catch (err) {
      showToast(errorMessage(err, 'Не вдалося додати місто'), 'error');
      return false;
    }
  };

  return (
    <BrowserRouter>
      <ScrollToTop />
      <SessionWatcher onExpired={handleSessionExpired} />

      <Header
        user={currentUser}
        onLogout={handleLogout}
        activeRegion={activeRegion}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        onOpenRegionModal={() => setShowRegionModal(true)}
        theme={theme}
        toggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      />

      <main className="app-main">
        <Routes>
          <Route
            path="/"
            element={
              <MainPage
                user={currentUser}
                activeRegion={activeRegion}
                searchQuery={searchQuery}
                showToast={showToast}
                onClearSearch={() => setSearchQuery('')}
                onResetRegion={() => setActiveRegion(null)}
              />
            }
          />
          <Route path="/places/:id" element={<PlacePage user={currentUser} showToast={showToast} />} />
          <Route path="/promo/:id" element={<PromoPage user={currentUser} showToast={showToast} />} />
          <Route path="/place/:id" element={<LegacyPlaceRedirect />} />
          <Route path="/login" element={<AuthPage onLogin={handleAuthSuccess} />} />
          <Route path="/register" element={<AuthPage onLogin={handleAuthSuccess} />} />
          <Route path="/forgot-password" element={<AuthPage onLogin={handleAuthSuccess} />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage showToast={showToast} />} />
          <Route
            path="/favorites"
            element={
              <RequireAuth user={currentUser}>
                <FavoritesPage user={currentUser} showToast={showToast} />
              </RequireAuth>
            }
          />
          <Route
            path="/merchant"
            element={
              <RequireAuth user={currentUser} roles={['merchant', 'admin']}>
                <MerchantCabinet user={currentUser} regions={regions} showToast={showToast} />
              </RequireAuth>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireAuth user={currentUser} roles={['admin']}>
                <AdminPanel user={currentUser} showToast={showToast} />
              </RequireAuth>
            }
          />
          <Route path="/privacy" element={<LegalPage key="privacy" doc="privacy" />} />
          <Route path="/terms" element={<LegalPage key="terms" doc="terms" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <Footer />

      <RegionModal
        open={showRegionModal}
        onClose={() => setShowRegionModal(false)}
        regions={regions}
        activeRegion={activeRegion}
        onSelect={setActiveRegion}
        onAddCity={handleAddCity}
        canAdd={Boolean(token)}
      />

      {toast && (
        <div key={toast.id} className={`toast toast-${toast.type}`} role="status" aria-live="polite">
          {toast.type === 'error' ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
          <span>{toast.message}</span>
        </div>
      )}
    </BrowserRouter>
  );
}