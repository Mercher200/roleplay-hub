// client/src/components/RoomChat.jsx
import { useEffect, useRef, useState } from 'react';
import { fetchMessages, extractError } from '../api';
import socket from '../socket';
import { useAuth } from '../contexts/AuthContext';

export default function RoomChat({ roomId, canRollDice = true, onGameRoll }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [socketError, setSocketError] = useState(null);

  const [text, setText] = useState('');
  const [dice, setDice] = useState('1d20');
  const [sending, setSending] = useState(false);
  const [rollingData, setRollingData] = useState(null);

  const listRef = useRef(null);

  // Автоскролл вниз при новых сообщениях или начале анимации
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, rollingData]);

  // Инициализация: загрузка истории и подписка на сокет
  useEffect(() => {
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

    // Убеждаемся, что мы подключены к комнате в сокете
    if (!socket.connected) {
      socket.auth = { token: localStorage.getItem('token') };
      socket.connect();
    }
    socket.emit('joinRoom', roomId);

    const handleNewMessage = (msg) => {
      setMessages((prev) => [...prev, msg]);
      if (msg.type === 'roll') setRollingData(null);
    };

    socket.on('newMessage', handleNewMessage);

    return () => {
      socket.off('newMessage', handleNewMessage);
    };
  }, [roomId]);

  // Отправка текста
  const onSend = (e) => {
    e.preventDefault();
    if (!text.trim() || !socket.connected) return;
    
    setSending(true);
    socket.emit('chatMessage', { roomId, text });
    setText('');
    setSending(false);
  };

  // Бросок кубика
  const onRoll = (e) => {
    e.preventDefault();
    if (!dice.trim() || !socket.connected) return;
    if (!canRollDice) return alert('Сейчас бросать кубик нельзя. Дождитесь своей очереди или запроса от ГМа.');

    setSending(true);
    setSocketError(null);
    
    const tempId = `temp-${Date.now()}`;
    setRollingData({ id: tempId, dice: dice.trim(), username: user.username });

    // Отправляем через сокет и ждем ответ (callback)
    socket.emit('rollDice', { roomId, dice: dice.trim() }, (response) => {
      setSending(false);
      if (!response.success) {
        setRollingData(null);
        setSocketError(response.error);
      } else {
        // Анимация крутится 1 секунду, потом исчезает
        setTimeout(() => setRollingData(null), 1000);
        
        // Если это бросок для подтверждения хода (передана функция), вызываем её
        if (onGameRoll && response.message.rollResult) {
          onGameRoll(response.message.rollResult);
        }
      }
    });
  };

  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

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

          {/* Анимация броска */}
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
            disabled={!canRollDice}
          />
          <button 
            // Добавляем класс перечеркивания, если бросать нельзя
            className={`btn btn-secondary ${!canRollDice ? 'crossed-out' : ''}`} 
            type="submit" 
            disabled={sending || !canRollDice}
          >
            🎲 Бросить
          </button>
        </div>
      </form>
    </div>
  );
}