// client/src/pages/RoomsPage.jsx
import { useEffect, useState } from 'react';
import { fetchRooms, extractError } from '../api';
import socket from '../socket';

export default function RoomsPage({ onSelectRoom }) {
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // ===== Загрузка списка комнат =====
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

  // Первичная загрузка
  useEffect(() => {
    loadRooms();
  }, []);

  // ===== Подключение к WebSocket и слушание событий =====
  useEffect(() => {
    // Если сокет не подключен, подключаем
    if (!socket.connected) {
      socket.auth = { token: localStorage.getItem('token') };
      socket.connect();
    }

    // Когда кто-то создал комнату — добавляем её в начало
    const handleRoomCreated = (newRoom) => {
      setRooms(prev => {
        if (prev.find(r => r.id === newRoom.id)) return prev;
        return [newRoom, ...prev];
      });
    };

    // Когда комнату удалили (или истекло время) — убираем из списка
    const handleRoomDeleted = (deletedRoomId) => {
      setRooms(prev => prev.filter(r => r.id !== deletedRoomId));
    };

    socket.on('roomCreated', handleRoomCreated);
    socket.on('roomDeleted', handleRoomDeleted);

    // Отписка при уходе со страницы
    return () => {
      socket.off('roomCreated', handleRoomCreated);
      socket.off('roomDeleted', handleRoomDeleted);
    };
  }, []);

  // ===== Локальный таймер для карточек (тикает каждую минуту) =====
  useEffect(() => {
    const timer = setInterval(() => {
      setRooms(prevRooms => 
        prevRooms
          .map(r => {
            if (r.remainingMinutes > 0) {
              return { ...r, remainingMinutes: r.remainingMinutes - 1 };
            }
            return r;
          })
          .filter(r => r.remainingMinutes > 0) // Удаляем сгоревшие комнаты с экрана
      );
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // ===== Дебаунс для поиска =====
  useEffect(() => {
    const timer = setTimeout(() => {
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

      {/* Панель поиска */}
      <div className="panel" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
        <span style={{ fontSize: '20px' }}>🔍</span>
        <input
          type="text"
          placeholder="Поиск по названию комнаты..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          style={{ flex: 1, padding: '12px 16px', background: 'var(--panel-2)', border: '1px solid var(--border)', borderRadius: '8px', color: 'var(--text)', fontSize: '16px', outline: 'none' }}
        />
        {searchInput !== searchQuery && <span style={{ color: 'var(--accent)', fontSize: '14px' }}>Поиск...</span>}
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
              {searchQuery ? `По запросу "${searchQuery}" ничего не найдено` : 'Активных комнат пока нет'}
            </div>
          ) : (
            <div className="grid">
              {rooms.map((room) => (
                <div key={room.id} className={`card ${room.isPrivate ? 'private-room' : ''}`}>
                  <div className="header">
                    <h3>{room.name}</h3>
                    {room.isPrivate && <span className="lock-badge" title="Закрытая комната">🔒</span>}
                  </div>
                  <div className="meta" style={{ marginBottom: '6px' }}>GM: {room.gameMaster?.username ?? '—'}</div>
                  <div className="meta" style={{ marginBottom: '6px' }}>Макс. игроков: {room.maxPlayers}</div>
                  
                  <div className="meta" style={{ marginBottom: '6px', color: 'var(--warning)' }}>
                    ⏱ Осталось: {room.remainingMinutes} мин.
                  </div>

                  <div style={{ flex: 1, marginTop: 4, color: 'var(--text)', fontSize: '14px', lineHeight: '1.4' }}>
                    {room.scenario.slice(0, 100)}{room.scenario.length > 100 ? '…' : ''}
                  </div>

                  <div className="controls" style={{ marginTop: 'auto', paddingTop: '12px' }}>
                    <button 
                      className={`btn ${room.isPrivate ? 'btn-warning' : ''}`} 
                      onClick={() => onSelectRoom(room.id)} 
                      style={{ width: '100%' }}
                    >
                      {room.isPrivate ? 'Ввести пароль' : 'Открыть'}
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