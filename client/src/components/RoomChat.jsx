// client/src/components/RoomChat.jsx
import { useEffect, useRef, useState } from 'react';
import { fetchMessages, extractError } from '../api';
import { useAuth } from '../contexts/AuthContext';
import socket from '../socket'; // Импортируем наш единый сокет

export default function RoomChat({ roomId }) {
  const { user } = useAuth();
  
  // Состояния для сообщений
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [socketError, setSocketError] = useState(null);

  // Состояния для форм
  const [text, setText] = useState('');
  const [dice, setDice] = useState('1d20');
  const [sending, setSending] = useState(false);
  const [rollingData, setRollingData] = useState(null); // Анимация броска

  const listRef = useRef(null);

  // Автоскролл вниз при новых сообщениях или начале броска
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, rollingData]);

  // Инициализация: загрузка истории и подключение к комнате
  useEffect(() => {
    // 1. Загружаем старую историю через REST API
    const loadHistory = async () => {
      try {
        const { data } = await fetchMessages(roomId, { limit: 100 });
        setMessages(data);
      } catch (err) {
        setError(extractError(err));
      } finally {
        setLoading(false);
      }
    };
    loadHistory();

    // 2. Если сокет не подключен (на случай перезагрузки страницы), подключаемся
    if (!socket.connected) {
      const token = localStorage.getItem('token');
      socket.auth = { token };
      socket.connect();
    }

    // 3. Входим в комнату (подписываемся на события)
    socket.emit('joinRoom', roomId);

    // 4. Обработчики событий от сервера
    const handleNewMessage = (msg) => {
      setMessages((prev) => [...prev, msg]);
      // Если пришел результат броска от другого игрока, убираем анимацию ожидания
      if (msg.type === 'roll') {
        setRollingData(null);
      }
    };

    const handleError = (msg) => setSocketError(msg);
    const handleConnectError = (err) => setSocketError(err.message);

    socket.on('newMessage', handleNewMessage);
    socket.on('error', handleError);
    socket.on('connect_error', handleConnectError);

    // 5. Очистка при выходе из компонента (переход в другую комнату или меню)
    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('error', handleError);
      socket.off('connect_error', handleConnectError);
      socket.emit('leaveRoom', roomId); // Важно: выходим из комнаты на сервере
    };
  }, [roomId]);

  // Отправка текстового сообщения
  const onSend = (e) => {
    e.preventDefault();
    if (!text.trim() || !socket.connected) return;
    
    setSending(true);
    socket.emit('chatMessage', { roomId, text });
    setText('');
    setSending(false);
  };

  // Бросок кубика с анимацией
  const onRoll = (e) => {
    e.preventDefault();
    if (!dice.trim() || !socket.connected) return;
    
    setSending(true);
    setSocketError(null);

    const tempId = `temp-${Date.now()}`;
    setRollingData({ id: tempId, dice: dice.trim(), username: user.username });

    // Отправляем на сервер и ждем подтверждения (callback)
    socket.emit('rollDice', { roomId, dice: dice.trim() }, (response) => {
      setSending(false);
      if (!response.success) {
        setRollingData(null);
        setSocketError(response.error);
      } else {
        // Анимация покрутится 1 секунду и исчезнет, 
        // так как реальное сообщение уже прилетело через newMessage
        setTimeout(() => setRollingData(null), 1000);
      }
    });
  };

  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  // РЕНДЕР
  return (
    <div className="panel">
      <h2>💬 Чат комнаты</h2>
      
      {socketError && <div className="error">{socketError}</div>}
      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="loading">⏳ Загрузка сообщений...</div>
      ) : (
        <div className="chat-list" ref={listRef}>
          {messages.length === 0 && !rollingData && (
            <div className="empty">Сообщений пока нет. Начните первым!</div>
          )}
          
          {messages.map((m) => {
            // Сообщение с броском кубика
            if (m.type === 'roll') {
              const r = m.rollResult || { rolls: [], total: 0, dice: '?' };
              return (
                <div key={m._id} className="chat-message chat-roll">
                  <div className="chat-meta">{m.username} · {formatTime(m.createdAt)}</div>
                  <div>
                    🎲 <b>{m.username}</b> бросил <code>{r.dice}</code>: [{r.rolls.join(', ')}]
                    {r.modifier !== 0 && ` ${r.modifier > 0 ? '+' : ''}${r.modifier}`} = <b>{r.total}</b>
                  </div>
                </div>
              );
            }
            
            // Системное сообщение (вход/выход)
            if (m.type === 'system') {
              return (
                <div key={m._id} className="chat-system">
                  {m.text} · {formatTime(m.createdAt)}
                </div>
              );
            }
            
            // Обычное текстовое сообщение
            return (
              <div key={m._id} className="chat-message">
                <div className="chat-meta">{m.username} · {formatTime(m.createdAt)}</div>
                <div className="chat-text">{m.text}</div>
              </div>
            );
          })}

          {/* Анимация процесса броска */}
          {rollingData && (
            <div className="chat-message chat-roll rolling-animation">
              <div className="chat-meta">{rollingData.username} · сейчас</div>
              <div>
                🎲 <b>{rollingData.username}</b> бросает <code>{rollingData.dice}</code>...
                <span className="dice-icon">🎲</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Форма отправки текста */}
      <form className="chat-form" onSubmit={onSend}>
        <div className="form-row">
          <input
            placeholder="Сообщение..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
          />
          <button className="btn" type="submit" disabled={sending || !text.trim()}>
            Отправить
          </button>
        </div>
      </form>

      {/* Форма броска кубика */}
      <form className="chat-form" onSubmit={onRoll}>
        <div className="form-row">
          <input
            placeholder="2d6+3, d20"
            value={dice}
            onChange={(e) => setDice(e.target.value)}
            style={{ maxWidth: 180 }}
          />
          <button className="btn btn-secondary" type="submit" disabled={sending}>
            🎲 Бросить
          </button>
        </div>
      </form>
    </div>
  );
}