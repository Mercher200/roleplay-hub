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
  // Стейты для кубиков
  const [diceCount, setDiceCount] = useState(1);
  const [diceType, setDiceType] = useState(20);

  const [sending, setSending] = useState(false);
  const [rollingData, setRollingData] = useState(null);

  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length, rollingData]);

  useEffect(() => {
    const loadHistory = async () => {
      try {
        const { data } = await fetchMessages(roomId, { limit: 100 });
        setMessages(data);
      } catch (err) { setError(extractError(err)); } 
      finally { setLoading(false); }
    };
    loadHistory();

    if (socket.connected) socket.emit('joinRoom', roomId);

    const handleNewMessage = (msg) => {
      setMessages((prev) => [...prev, msg]);
      if (msg.type === 'roll') setRollingData(null);
    };
    socket.on('newMessage', handleNewMessage);

    return () => {
      socket.off('newMessage', handleNewMessage);
    };
  }, [roomId]);

  const onSend = (e) => {
    e.preventDefault();
    if (!text.trim() || !socket.connected) return;
    setSending(true);
    socket.emit('chatMessage', { roomId, text });
    setText('');
    setSending(false);
  };

  const onRoll = (e) => {
    e.preventDefault();
    if (!socket.connected) return;
    if (!canRollDice) return alert('Сейчас нельзя бросать кубик!');

    const diceString = `${diceCount}d${diceType}`;
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setRollingData({ id: tempId, dice: diceString, username: user.username });

    socket.emit('rollDice', { roomId, dice: diceString }, (response) => {
      setSending(false);
      if (!response.success) {
        setRollingData(null);
        setSocketError(response.error);
      } else {
        setTimeout(() => setRollingData(null), 1000);
        if (onGameRoll && response.message.rollResult) {
          onGameRoll(response.message.rollResult);
        }
      }
    });
  };

  const formatTime = (iso) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="panel">
      <h2>💬 Чат комнаты</h2>
      {socketError && <div className="error">{socketError}</div>}
      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="loading">⏳ Загрузка сообщений...</div>
      ) : (
        <div className="chat-list" ref={listRef}>
          {messages.length === 0 && !rollingData && <div className="empty">Сообщений нет</div>}
          
          {messages.map((m) => {
            if (m.type === 'roll') {
              const r = m.rollResult || { rolls: [], total: 0, dice: '?' };
              return (
                <div key={m._id} className="chat-message chat-roll">
                  <div className="chat-meta">{m.username} · {formatTime(m.createdAt)}</div>
                  <div>🎲 <b>{m.username}</b> бросил <code>{r.dice}</code>: [{r.rolls.join(', ')}] {r.modifier !== 0 && ` ${r.modifier > 0 ? '+' : ''}${r.modifier}`} = <b>{r.total}</b></div>
                </div>
              );
            }
            if (m.type === 'system') {
              return <div key={m._id} className="chat-system">{m.text} · {formatTime(m.createdAt)}</div>;
            }
            return (
              <div key={m._id} className="chat-message">
                <div className="chat-meta">{m.username} · {formatTime(m.createdAt)}</div>
                <div className="chat-text">{m.text}</div>
              </div>
            );
          })}

          {rollingData && (
            <div className="chat-message chat-roll rolling-animation">
              <div className="chat-meta">{rollingData.username} · сейчас</div>
              <div>🎲 <b>{rollingData.username}</b> бросает <code>{rollingData.dice}</code>...<span className="dice-icon">🎲</span></div>
            </div>
          )}
        </div>
      )}

      <form className="chat-form" onSubmit={onSend} style={{ marginBottom: 10 }}>
        <div className="form-row">
          <input placeholder="Сообщение..." value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          <button className="btn" type="submit" disabled={sending || !text.trim()}>Отправить</button>
        </div>
      </form>

      <form className="chat-form" onSubmit={onRoll}>
        <div className="form-row" style={{ alignItems: 'center' }}>
          {/* ВЫБОР КОЛИЧЕСТВА КУБИКОВ */}
          <select 
            value={diceCount} 
            onChange={(e) => setDiceCount(Number(e.target.value))}
            style={{ maxWidth: 80 }}
          >
            {[1,2,3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n}</option>)}
          </select>

          {/* ВЫБОР ТИПА КУБИКА */}
          <select 
            value={diceType} 
            onChange={(e) => setDiceType(Number(e.target.value))}
            style={{ maxWidth: 100 }}
          >
            {[4,6,8,10,12,20,100].map(n => <option key={n} value={n}>d{n}</option>)}
          </select>

          <button 
            className={`btn btn-secondary ${!canRollDice ? 'crossed-out' : ''}`} 
            type="submit" 
            disabled={sending || !canRollDice}
            style={{ flex: 1 }}
          >
            🎲 Бросить
          </button>
        </div>
      </form>
    </div>
  );
}