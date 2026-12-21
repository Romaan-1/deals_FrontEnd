import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import { Mail, User, Search, Store, ArrowLeft, MapPin, Heart, Gift, Check } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import PromoLogo from '../components/PromoLogo';
import { Field, PasswordInput, Alert } from '../components/ui';

const MODE_BY_PATH = {
  '/login': 'login',
  '/register': 'register',
  '/signup': 'register',
  '/forgot-password': 'forgot'
};

const PATH_BY_MODE = { login: '/login', register: '/register', forgot: '/forgot-password' };

const BENEFITS = [
  { icon: MapPin, text: 'Акції закладів саме у вашому місті' },
  { icon: Heart, text: 'Обране та нагадування про вигідне' },
  { icon: Gift, text: 'Для бізнесу — безкоштовне розміщення акцій' }
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
      <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
    </svg>
  );
}

// ==========================================
// СТОРІНКА ВХОДУ / РЕЄСТРАЦІЇ / ВІДНОВЛЕННЯ ПАРОЛЯ
// ==========================================
function AuthPage({ onLogin }) {
  const navigate = useNavigate();
  const location = useLocation();
  const mode = MODE_BY_PATH[location.pathname] || 'login';
  const isLogin = mode === 'login';
  const isRegister = mode === 'register';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // При зміні режиму прибираємо старі повідомлення
  useEffect(() => {
    setError('');
    setNotice('');
  }, [mode]);

  const goTo = (target) => navigate(PATH_BY_MODE[target]);

  const finishAuth = (token, user) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    if (onLogin) onLogin(user, token);
    const backTo = location.state?.from;
    navigate(backTo || (user.role === 'merchant' ? '/merchant' : '/'), { replace: true });
  };

  const googleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      setError('');
      setLoading(true);
      try {
        // Передаємо лише токен Google — сервер сам перевіряє його і бере email у Google
        const res = await api.post('/auth/google', {
          access_token: tokenResponse.access_token,
          role: isRegister ? role : 'user'
        });
        finishAuth(res.data.token, res.data.user);
      } catch (err) {
        setError(errorMessage(err, 'Не вдалося увійти через Google'));
      } finally {
        setLoading(false);
      }
    },
    onError: () => setError('Не вдалося виконати вхід через Google')
  });

  const validate = () => {
    if (isRegister && fullName.trim().length < 2) return "Вкажіть ім'я або назву закладу";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return 'Вкажіть коректний email';
    if (!isLogin && mode !== 'forgot' && password.length < 6) return 'Пароль має містити щонайменше 6 символів';
    if (isLogin && !password) return 'Введіть пароль';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'forgot') {
        const res = await api.post('/auth/forgot-password', { email: email.trim() });
        setNotice(res.data.message);
      } else if (isLogin) {
        const res = await api.post('/auth/login', { email: email.trim(), password });
        finishAuth(res.data.token, res.data.user);
      } else {
        // Реєстрація одразу повертає токен — окремий вхід не потрібен
        const res = await api.post('/auth/register', { full_name: fullName.trim(), email: email.trim(), password, role });
        finishAuth(res.data.token, res.data.user);
      }
    } catch (err) {
      setError(errorMessage(err, isLogin ? 'Невірний email або пароль' : 'Не вдалося виконати запит'));
    } finally {
      setLoading(false);
    }
  };

  const title = { login: 'З поверненням!', register: 'Створіть акаунт', forgot: 'Відновлення пароля' }[mode];
  const subtitle = {
    login: 'Увійдіть, щоб зберігати акції та залишати відгуки',
    register: 'Кілька секунд — і ви бачите всі знижки свого міста',
    forgot: 'Вкажіть email, і ми надішлемо посилання для нового пароля'
  }[mode];

  return (
    <div className="auth-page">
      <aside className="auth-aside" aria-hidden="true">
        <PromoLogo size={40} withText />
        <h2>Усі знижки вашого міста — в одному місці</h2>
        <ul className="auth-benefits">
          {BENEFITS.map(({ icon: Icon, text }) => (
            <li key={text}>
              <span className="auth-benefit-icon"><Icon size={18} /></span>
              {text}
            </li>
          ))}
        </ul>
        <div className="auth-aside-glow" />
      </aside>

      <div className="auth-card">
        {mode === 'forgot' ? (
          <button type="button" className="auth-back" onClick={() => goTo('login')}>
            <ArrowLeft size={16} /> До входу
          </button>
        ) : (
          <div className="auth-switch" role="tablist">
            <button type="button" role="tab" aria-selected={isLogin} className={isLogin ? 'active' : ''} onClick={() => goTo('login')}>
              Вхід
            </button>
            <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'active' : ''} onClick={() => goTo('register')}>
              Реєстрація
            </button>
          </div>
        )}

        <h1 className="auth-title">{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>

        {error && <Alert type="error">{error}</Alert>}
        {notice && (
          <Alert type="success">
            {notice}
            {mode === 'forgot' && <><br /><small>Лист приходить протягом кількох хвилин. Не бачите його — перевірте папку «Спам».</small></>}
          </Alert>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          {isRegister && (
            <>
              <div className="role-picker" role="radiogroup" aria-label="Тип акаунту">
                {[
                  { key: 'user', icon: Search, title: 'Шукаю акції', text: 'Переглядаю та зберігаю знижки' },
                  { key: 'merchant', icon: Store, title: 'Маю заклад', text: 'Додаю акції свого бізнесу' }
                ].map(({ key, icon: Icon, title: t, text }) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={role === key}
                    className={`role-option ${role === key ? 'active' : ''}`}
                    onClick={() => setRole(key)}
                  >
                    <span className="role-option-icon"><Icon size={18} /></span>
                    <span className="role-option-title">{t}</span>
                    <span className="role-option-text">{text}</span>
                    {role === key && <Check size={16} className="role-option-check" />}
                  </button>
                ))}
              </div>

              <Field label={role === 'merchant' ? "Ваше ім'я або назва закладу" : "Ваше ім'я"} icon={User}>
                <input
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={role === 'merchant' ? 'Кава на Театральній' : 'Олена Коваль'}
                  autoComplete="name"
                />
              </Field>
            </>
          )}

          <Field label="Email" icon={Mail}>
            <input
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              inputMode="email"
            />
          </Field>

          {mode !== 'forgot' && (
            <Field
              label={
                <span className="field-label-row">
                  Пароль
                  {isLogin && (
                    <Link to="/forgot-password" className="link-subtle" onClick={(e) => e.stopPropagation()}>
                      Забули пароль?
                    </Link>
                  )}
                </span>
              }
              hint={isRegister ? 'Щонайменше 6 символів' : undefined}
            >
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
              />
            </Field>
          )}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
            {loading
              ? 'Зачекайте…'
              : { login: 'Увійти', register: 'Створити акаунт', forgot: 'Надіслати посилання' }[mode]}
          </button>
        </form>

        {mode !== 'forgot' && (
          <>
            <div className="divider-text"><span>або</span></div>
            <button type="button" className="btn btn-google btn-block" onClick={() => googleLogin()} disabled={loading}>
              <GoogleIcon /> Продовжити з Google
            </button>
          </>
        )}

        <p className="auth-footnote">
          {isLogin && <>Немає акаунту? <button type="button" className="link-btn" onClick={() => goTo('register')}>Зареєструватися</button></>}
          {isRegister && <>Вже маєте акаунт? <button type="button" className="link-btn" onClick={() => goTo('login')}>Увійти</button></>}
          {mode === 'forgot' && <>Згадали пароль? <button type="button" className="link-btn" onClick={() => goTo('login')}>Увійти</button></>}
        </p>
      </div>
    </div>
  );
}

export default AuthPage;