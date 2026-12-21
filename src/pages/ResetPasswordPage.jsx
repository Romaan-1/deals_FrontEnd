import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { Field, PasswordInput, Alert } from '../components/ui';

// ==========================================
// СТОРІНКА ВСТАНОВЛЕННЯ НОВОГО ПАРОЛЯ (/reset-password/:token)
// ==========================================
function ResetPasswordPage({ showToast }) {
  const { token } = useParams();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) return setError('Пароль має містити щонайменше 6 символів');
    if (newPassword !== confirmPassword) return setError('Паролі не збігаються');

    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/reset-password', { token, newPassword });
      showToast(res.data.message, 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Не вдалося змінити пароль'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page auth-page-single">
      <div className="auth-card">
        <div className="auth-card-icon"><KeyRound size={24} /></div>
        <h1 className="auth-title">Новий пароль</h1>
        <p className="auth-subtitle">Придумайте новий пароль для свого акаунту</p>

        {error && (
          <Alert type="error">
            {error}
            {error.includes('застаріло') && (
              <> <Link to="/forgot-password" className="link-subtle">Отримати нове посилання</Link></>
            )}
          </Alert>
        )}

        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <Field label="Новий пароль" hint="Щонайменше 6 символів">
            <PasswordInput value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" placeholder="Новий пароль" />
          </Field>
          <Field label="Повторіть пароль">
            <PasswordInput value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" placeholder="Ще раз" />
          </Field>
          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading}>
            {loading ? 'Зберігаю…' : 'Зберегти пароль'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default ResetPasswordPage;
