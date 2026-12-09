import { useCallback, useEffect, useState } from 'react';
import api, { extractError } from '../api';
import GameSummaryModal from '../components/GameSummaryModal';

const formatDate = (value) => {
  if (!value) return 'Дата не указана';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Дата не указана' : date.toLocaleString('ru-RU', {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
};

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedGame, setSelectedGame] = useState(null);
  const [showStats, setShowStats] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/rooms/history');
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  return (
    <main className="history-page">
      <header className="history-heading">
        <div>
          <h1> История игр</h1>
        </div>
      </header>

      {loading ? (
        <section className="panel"><div className="loading">⏳ Загрузка истории...</div></section>
      ) : error ? (
        <section className="panel history-state">
          <div className="error">{error}</div>
          <button className="btn" onClick={loadHistory}>Повторить</button>
        </section>
      ) : history.length === 0 ? (
        <section className="panel history-state">
          <div className="history-empty-icon">🎲</div>
          <h3>Пока нет завершённых игр</h3>
          <p className="subtitle">Когда игровая сессия завершится, она появится здесь.</p>
        </section>
      ) : (
        <section className="history-grid">
          {history.map((game) => {
            const participants = Array.isArray(game.participants) ? game.participants : [];
            const stats = Array.isArray(game.stats) ? game.stats : [];
            const playerCount = participants.filter((p) => p.role !== 'gm').length;
            return (
              <article className="history-card" key={game.id}>
                <div className="history-card-topline">
                  <span className="history-status"><span /> Завершена</span>
                  <span className="history-date">{formatDate(game.finishedAt)}</span>
                </div>
                <h2>{game.name || 'Игровая сессия'}</h2>
                <p className="history-scenario">
                  {game.scenario?.trim() || 'Описание сценария отсутствует'}
                </p>
                <div className="history-card-meta">
                  <div><span>Гейм-мастер</span><b>♛ {game.gmUsername || '—'}</b></div>
                  <div><span>Игроки</span><b>♟ {playerCount}</b></div>
                  <div><span>Персонажи</span><b>⚔ {stats.length}</b></div>
                </div>
                <div className="history-card-actions">
                  <button className="btn btn-small" onClick={() => setSelectedGame(game)}>Подробнее</button>
                  <button
                    className="btn btn-small btn-secondary"
                    disabled={!stats.length}
                    onClick={() => setShowStats(stats)}
                    title={!stats.length ? 'Статистика для этой игры не сохранена' : 'Посмотреть статистику'}
                  >
                    📊 Статистика
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {selectedGame && (
        <div className="modal-overlay" onClick={() => setSelectedGame(null)}>
          <div className="modal-content history-details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📜 {selectedGame.name}</h2>
              <button className="modal-close" onClick={() => setSelectedGame(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="history-detail-row"><span>Дата завершения</span><b>{formatDate(selectedGame.finishedAt)}</b></div>
              <div className="history-detail-row"><span>Гейм-мастер</span><b>{selectedGame.gmUsername || '—'}</b></div>
              <div className="history-detail-block">
                <b>Сценарий</b>
                <p>{selectedGame.scenario || 'Описание отсутствует'}</p>
              </div>
              <div className="history-detail-block">
                <b>Участники ({selectedGame.participants?.length || 0})</b>
                <ul>
                  {(selectedGame.participants || []).map((participant, index) => (
                    <li key={`${participant.userId ?? participant.username}-${index}`}>
                      {participant.username || 'Игрок'} {participant.role === 'gm' ? '· Гейм-мастер' : '· Игрок'}
                    </li>
                  ))}
                </ul>
              </div>
              <button className="btn" disabled={!selectedGame.stats?.length} onClick={() => setShowStats(selectedGame.stats || [])}>
                📊 Открыть статистику персонажей
              </button>
            </div>
          </div>
        </div>
      )}

      {showStats && <GameSummaryModal stats={showStats} onClose={() => setShowStats(null)} />}
    </main>
  );
}
