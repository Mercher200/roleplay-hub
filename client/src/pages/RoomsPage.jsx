// client/src/pages/RoomsPage.jsx
import { useEffect, useState } from 'react';
import { fetchRooms, extractError } from '../api';

export default function RoomsPage({ onSelectRoom }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Состояния для поиска
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Функция загрузки (принимает поисковый запрос)
  const loadRooms = async (query = '') => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await fetchRooms({ search: query || undefined });
      setRooms(data);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  // Первичная загрузка при монтировании (без поиска)
  useEffect(() => {
    loadRooms();
  }, []);

  // Эффект для Debounce (задержка ввода)
  useEffect(() => {
    const timer = setTimeout(() => {
      // Если введенный текст отличается от того, что мы уже искали
      if (searchInput !== searchQuery) {
        setSearchQuery(searchInput);
        loadRooms(searchInput);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  return (
    <div>
      <h1>🏰 Игровые комнаты</h1>
      <p className="subtitle">Выберите активную сессию или создайте свою</p>

      {/* Панель поиска (сверху экрана) */}
      <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
        <span style={{ fontSize: '20px' }}>🔍</span>
        <input
          type="text"
          placeholder="Поиск по названию комнаты..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          style={{
            flex: 1,
            padding: '12px 16px',
            background: 'var(--panel-2)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            color: 'var(--text)',
            fontSize: '16px',
            outline: 'none',
          }}
        />
        {searchInput !== searchQuery && (
          <span style={{ color: 'var(--accent)', fontSize: '14px' }}>Поиск...</span>
        )}
      </div>

      {loading && <div className="panel"><div className="loading">⏳ Загрузка комнат...</div></div>}

      {error && (
        <div className="panel">
          <div className="error">{error}</div>
          <button className="btn" onClick={() => loadRooms(searchQuery)}>Повторить</button>
        </div>
      )}

      {!loading && !error && (
        <div className="panel">
          {rooms.length === 0 ? (
            <div className="empty">
              {searchQuery 
                ? `По запросу "${searchQuery}" ничего не найдено` 
                : 'Активных комнат пока нет'}
            </div>
          ) : (
            <div className="grid">
              {rooms.map((room) => (
                <div key={room.id} className="card">
                  <div className="header">
                    <h3>{room.name}</h3>
                    <span className="level-badge">
                      {room.isPrivate ? '🔒 Закрытая' : '🌐 Открытая'}
                    </span>
                  </div>
                  <div className="meta">GM: {room.gameMaster?.username ?? '—'}</div>
                  <div className="meta">Макс. игроков: {room.maxPlayers}</div>
                  <div className="meta" style={{ marginTop: 8, color: 'var(--text)' }}>
                    {room.scenario.slice(0, 100)}
                    {room.scenario.length > 100 ? '…' : ''}
                  </div>
                  <div className="controls">
                    <button className="btn" onClick={() => onSelectRoom(room.id)}>
                      Открыть
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}