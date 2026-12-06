// client/src/components/CreateRoomModal.jsx
import { useState } from 'react';
import { createRoom, extractError } from '../api';

export default function CreateRoomModal({ onClose, onCreated }) {
  const [form, setForm] = useState({
    name: '',
    scenario: '',
    isPrivate: false,
    password: '',
    maxPlayers: 5,
    durationMinutes: 30, // По умолчанию 30 минут
  });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.name.trim() || !form.scenario.trim()) {
      return setError('Название и описание обязательны');
    }
    if (form.isPrivate && form.password.length < 3) {
      return setError('Для закрытой комнаты нужен пароль (минимум 3 символа)');
    }

    setSubmitting(true);
    try {
      const { data } = await createRoom({
        name: form.name,
        scenario: form.scenario,
        isPrivate: form.isPrivate,
        password: form.isPrivate ? form.password : undefined,
        maxPlayers: Number(form.maxPlayers),
        durationMinutes: Number(form.durationMinutes), // Передаем время
      });
      
      onCreated(data.id);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>🏰 Создание комнаты</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          {error && <div className="error">{error}</div>}

          <div className="form-row">
            <input
              placeholder="Название комнаты"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              maxLength={50}
            />
          </div>

          <div className="form-row">
            <textarea
              placeholder="Описание сценария..."
              value={form.scenario}
              onChange={(e) => setForm({ ...form, scenario: e.target.value })}
              rows={3}
            />
          </div>

          <div className="form-row" style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <label style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '14px' }}>
              <input
                type="checkbox"
                checked={form.isPrivate}
                onChange={(e) => setForm({ ...form, isPrivate: e.target.checked })}
                style={{ width: 16, height: 16, accentColor: 'var(--accent)' }}
              />
              Закрытая (по паролю)
            </label>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label style={{ color: 'var(--muted)', fontSize: '14px' }}>Время:</label>
              <select
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                style={{ width: 'auto', padding: '6px 10px' }}
              >
                <option value={10}>10 мин</option>
                <option value={30}>30 мин</option>
                <option value={60}>1 час</option>
                <option value={180}>3 часа</option>
                <option value={360}>6 часов</option>
                <option value={720}>12 часов</option>
                <option value={1440}>24 часа</option>
              </select>
            </div>
          </div>

          {form.isPrivate && (
            <div className="form-row">
              <input
                type="password"
                placeholder="Пароль для входа"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
          )}

          <div className="form-row" style={{ alignItems: 'center', gap: '10px' }}>
            <label style={{ color: 'var(--muted)' }}>Макс. игроков:</label>
            <input
              type="number"
              min="1" max="10"
              value={form.maxPlayers}
              onChange={(e) => setForm({ ...form, maxPlayers: e.target.value })}
              style={{ width: '80px' }}
            />
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Отмена
            </button>
            <button type="submit" className="btn" disabled={submitting}>
              {submitting ? 'Создание...' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}