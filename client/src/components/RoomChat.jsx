// client/src/components/RoomChat.jsx
import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { fetchMessages, extractError } from '../api';
import { useAuth } from '../contexts/AuthContext';

export default function RoomChat({ roomId }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [socketError, setSocketError] = useState(null);

  const [text, setText] = useState('');
  const [dice, setDice] = useState('1d20');
  const [sending, setSending] = useState(false);
  
  const [rollingData, setRollingData] = useState(null);
  
  const socketRef = useRef(null);
  const listRef = useRef(null);

  // Автоскролл вниз
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, rollingData]);

  // ===== Инициализация WebSocket и загрузка истории =====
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

    // 2. Подключаем WebSocket
    const token = localStorage.getItem('token');
    const socket = io('http://localhost:3000', {
      auth: { token }
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('🟢 WebSocket подключен');
      socket.emit('joinRoom', roomId); // Входим в комнату
    });

    socket.on('newMessage', (msg) => {
      setMessages((prev) => [...prev, msg]);
      // Если сообщение от другого юзера, убираем анимацию броска (если была)
      if (msg.type === 'roll') setRollingData(null);
    });

    socket.on('error', (msg) => setSocketError(msg));
    socket.on('connect_error', (err) => setSocketError(err.message));

    // Очистка при размонтировании
    return () => {
      socket.disconnect();
    };
  }, [roomId]);

  // ===== Отправка текста =====
  const onSend = (e) => {
    e.preventDefault();
    if (!text.trim() || !socketRef.current) return;
    
    setSending(true);
    socketRef.current.emit('chatMessage', { roomId, text });
    setText('');
    setSending(false);
  };

  // ===== Бросок кубика =====
  const onRoll = (e) => {
    e.preventDefault();
    if (!dice.trim() || !socketRef.current) return;
    
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setRollingData({ id: tempId, dice: dice.trim(), username: user.username });

    // Отправляем через сокет и ждем коллбэк
    socketRef.current.emit('rollDice', { roomId, dice: dice.trim() }, (response) => {
      setSending(false);
      if (!response.success) {
        setRollingData(null);
        setSocketError(response.error);
      } else {
        // Анимация покрутится 1 секунду и исчезнет (сам результат придет через newMessage)
        setTimeout(() => setRollingData(null), 1000);
      }
    });
  };

  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  // ===== Рендер =====
  return (
    <div className="panel">
      <h2>💬 Чат комнаты (Real-time)</h2>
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
            if (m.type === 'system') {
              return (
                <div key={m._id} className="chat-system">
                  {m.text} · {formatTime(m.createdAt)}
                </div>
              );
            }
            return (
              <div key={m._id} className="chat-message">
                <div className="chat-meta">{m.username} · {formatTime(m.createdAt)}</div>
                <div className="chat-text">{m.text}</div>
              </div>
            );
          })}

          {/* Анимация */}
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

      <form className="chat-form" onSubmit={onSend}>
        <div className="form-row">
          <input
            placeholder="Сообщение..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
          />
          <button className="btn" type="submit" disabled={sending || !text.trim()}>Отправить</button>
        </div>
      </form>

      <form className="chat-form" onSubmit={onRoll}>
        <div className="form-row">
          <input
            placeholder="2d6+3, d20"
            value={dice}
            onChange={(e) => setDice(e.target.value)}
            style={{ maxWidth: 180 }}
          />
          <button className="btn btn-secondary" type="submit" disabled={sending}>🎲 Бросить</button>
        </div>
      </form>
    </div>
  );
}