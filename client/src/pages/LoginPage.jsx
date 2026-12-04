// client/src/pages/LoginPage.jsx
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { register, extractError } from '../api';

export default function LoginPage() {
  const { login } = useAuth();
  
  const [isLogin, setIsLogin] = useState(true);
  
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await register(username, email, password);
        setSuccessMsg('Регистрация успешна! Теперь вы можете войти.');
        setIsLogin(true);
        setPassword('');
        setUsername('');
      }
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setError(null);
    setSuccessMsg(null);
    setPassword('');
  };

  return (
    <div className="panel" style={{ maxWidth: 420, margin: '60px auto' }}>
      <h1 style={{ textAlign: 'center' }}>🎲 RolePlay Hub</h1>
      <p className="subtitle" style={{ textAlign: 'center' }}>
        {isLogin ? 'Войдите в свой аккаунт' : 'Создайте новый аккаунт'}
      </p>

      {error && <div className="error">{error}</div>}
      {successMsg && (
        <div style={{ 
          color: 'var(--success)', 
          marginBottom: 16, 
          padding: 10, 
          background: 'rgba(74, 222, 128, 0.1)', 
          border: '1px solid var(--success)',
          borderRadius: 6 
        }}>
          {successMsg}
        </div>
      )}

      <form onSubmit={onSubmit}>
        {!isLogin && (
          <div className="form-row">
            <input
              placeholder="Логин (Username)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
        )}

        <div className="form-row">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <input
            type="password"
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {/* Ряд с двумя кнопками */}
        <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
          <button 
            className="btn" 
            type="submit" 
            disabled={submitting} 
            style={{ flex: 1, padding: '10px 0' }}
          >
            {submitting ? 'Загрузка...' : (isLogin ? 'Войти' : 'Зарегистрироваться')}
          </button>
          
          {/* Убрали btn-secondary, теперь обе кнопки используют --accent */}
          <button 
            className="btn" 
            type="button"
            onClick={toggleMode}
            style={{ flex: 1, padding: '10px 0' }}
          >
            {isLogin ? 'Регистрация' : 'Назад ко входу'}
          </button>
        </div>
      </form>
    </div>
  );
}