// client/src/pages/HistoryPage.jsx
import { useState, useEffect } from 'react';
import api, { extractError } from '../api';

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedGame, setSelectedGame] = useState(null);

  useEffect(() => {
    api.get('/rooms/history')
      .then(({ data }) => setHistory(data))
      .catch(err => setError(extractError(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', width: '100%' }}>
      <h1>📜 История игр</h1>
      <p className="subtitle">Завершенные сессии, в которых вы принимали участие</p>

      <div className="panel">
        {loading ? (
          <div className="loading">⏳ Загрузка истории...</div>
        ) : error ? (
          <div className="error">{error}</div>
        ) : history.length === 0 ? (
          <div className="empty">Вы еще не участвовали ни в одной завершенной игре.</div>
        ) : (
          <div className="grid">
            {history.map(game => (
              <div key={game.id} className="card" style={{ borderLeft: '3px solid var(--accent)' }}>
                <h3 style={{ color: 'var(--accent)' }}>{game.name}</h3>
                <div className="meta">GM: {game.gmUsername}</div>
                <div className="meta">Дата: {new Date(game.finishedAt).toLocaleString('ru-RU')}</div>
                <div style={{ marginTop: 'auto', paddingTop: '12px' }}>
                  <button className="btn btn-small" onClick={() => setSelectedGame(game)} style={{ width: '100%' }}>
                    Посмотреть информацию
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* МОДАЛЬНОЕ ОКНО ДЕТАЛЕЙ */}
      {selectedGame && (
        <div className="modal-overlay" onClick={() => setSelectedGame(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📜 {selectedGame.name}</h2>
              <button className="modal-close" onClick={() => setSelectedGame(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ marginBottom: 16 }}>
                <b style={{ color: 'var(--muted)' }}>Сценарий:</b>
                <p style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{selectedGame.scenario}</p>
              </div>
              <div style={{ marginBottom: 16 }}>
                <b style={{ color: 'var(--muted)' }}>Гейм-Мастер:</b> {selectedGame.gmUsername}
              </div>
              <div>
                <b style={{ color: 'var(--muted)' }}>Участники ({selectedGame.participants.length}):</b>
                <ul style={{ marginTop: 8, paddingLeft: 20 }}>
                  {selectedGame.participants.map((p, idx) => (
                    <li key={idx}>
                      {p.username} {p.role === 'gm' ? '(GM)' : '(Игрок)'}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}