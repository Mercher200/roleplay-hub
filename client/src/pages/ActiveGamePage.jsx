// client/src/pages/ActiveGamePage.jsx
import { useState, useEffect } from 'react';
import { fetchActiveRoom, extractError } from '../api';

export default function ActiveGamePage({ onGoToRoom }) {
  const [activeRoom, setActiveRoom] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchActiveRoom()
      .then(({ data }) => setActiveRoom(data))
      .catch((err) => setError(extractError(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ width: '100%', maxWidth: 800, margin: '0 auto' }}>
      <h1>🎮 Активная игра</h1>
      <p className="subtitle">Ваша текущая игровая сессия</p>

      <div className="panel">
        {loading ? (
          <div className="loading">⏳ Проверка активных игр...</div>
        ) : error ? (
          <div className="error">{error}</div>
        ) : activeRoom ? (
          // Используем width: '100%' и maxWidth для правильного центрирования без перекосов
          <div className="card" style={{ border: '2px solid var(--accent)', width: '100%', maxWidth: '450px', margin: '0 auto' }}>
            <div className="header">
              <h3>{activeRoom.name}</h3>
              <span className="level-badge">
                {activeRoom.isPrivate ? '🔒 Закрытая' : '🌐 Открытая'}
              </span>
            </div>
            <div className="meta">GM: {activeRoom.gameMaster?.username}</div>
            <div className="meta" style={{ color: 'var(--accent)', fontWeight: 'bold', marginTop: 5 }}>
              Ваша роль: {activeRoom.myRole === 'gm' ? '👑 Гейм-Мастер' : '⚔️ Игрок'}
            </div>
            <div style={{ marginTop: 20 }}>
              <button 
                className="btn" 
                onClick={() => onGoToRoom(activeRoom.id)}
                style={{ width: '100%', padding: '12px' }}
              >
                Открыть игровой стол
              </button>
            </div>
          </div>
        ) : (
          <div className="empty" style={{ width: '100%', maxWidth: '450px', margin: '0 auto' }}>
            <div style={{ fontSize: '40px', marginBottom: '10px' }}>💤</div>
            Вы сейчас не участвуете ни в одной игре.
            <br />
            <span style={{ fontSize: '14px', color: 'var(--muted)' }}>Перейдите во вкладку «Комнаты», чтобы найти игру по душе.</span>
          </div>
        )}
      </div>
    </div>
  );
}