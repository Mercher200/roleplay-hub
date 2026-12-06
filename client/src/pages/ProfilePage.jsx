// client/src/pages/ProfilePage.jsx
import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api, { extractError } from '../api';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  
  const [avatarUrl, setAvatarUrl] = useState(user.avatarUrl || '');
  const [bio, setBio] = useState(user.bio || '');
  
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);

    try {
      const { data } = await api.put('/auth/profile', { avatarUrl, bio });
      updateUser(data);
      setSuccess('Профиль успешно обновлен!');
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', width: '100%' }}>
      <h1>👤 Мой профиль</h1>
      <p className="subtitle">Настройте свою учетную запись</p>

      <div className="panel">
        <form onSubmit={handleSave}>
          {error && <div className="error">{error}</div>}
          {success && <div style={{ color: 'var(--success)', marginBottom: 16 }}>{success}</div>}

          {/* ВЕРХНИЙ БЛОК: Аватар + Информация */}
          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: '20px' }}>
            
            {/* Большой аватар */}
            <div style={{
              width: 110, 
              height: 110, 
              borderRadius: '50%', 
              background: 'var(--panel-2)', 
              border: '3px solid var(--accent)',
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              fontSize: '40px', 
              overflow: 'hidden',
              flexShrink: 0,
              boxShadow: '0 0 15px rgba(38, 198, 218, 0.2)'
            }}>
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                '👤'
              )}
            </div>

            {/* Логин, Email и URL (занимают высоту аватара) */}
            <div style={{ flex: 1, minWidth: '250px', display: 'flex', flexDirection: 'column', gap: '10px', justifyContent: 'center', height: '110px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--muted)' }}>Логин:</span>
                <b style={{ fontSize: '16px' }}>{user.username}</b>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '6px' }}>
                <span style={{ color: 'var(--muted)' }}>Email:</span>
                <b style={{ fontSize: '16px' }}>{user.email}</b>
              </div>
              <div>
                <input
                  type="url"
                  placeholder="Ссылка на аватар (URL)"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  style={{ padding: '8px 12px', fontSize: '13px' }}
                />
              </div>
            </div>
          </div>

          {/* Блок Био */}
          <div className="form-row" style={{ flexDirection: 'column' }}>
            <label style={{ display: 'block', marginBottom: 8, color: 'var(--muted)' }}>О себе (Био)</label>
            <textarea
              placeholder="Расскажите о своем опыте в ролевых играх..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
            />
          </div>

          {/* Кнопка сохранения */}
          <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Сохранение...' : 'Сохранить изменения'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}