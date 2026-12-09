// client/src/components/RoomChat.jsx
import { useEffect, useRef, useState } from 'react';
import { fetchMessages, extractError } from '../api';
import socket from '../socket';
import { useAuth } from '../contexts/AuthContext';
import DiceSelector from './DiceSelector';
import Dice3D from './Dice3D'; // Импортируем кубик

export default function RoomChat({ roomId, canRollDice = true, onGameRoll, rollCharacterId = null }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [socketError, setSocketError] = useState(null);

  const [text, setText] = useState('');
  const [diceCount, setDiceCount] = useState(1);
  const [diceType, setDiceType] = useState(20);
  const [sending, setSending] = useState(false);

  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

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
    };

    // Обновление сообщения (когда кубик остановился)
    const handleMessageUpdated = (updatedMsg) => {
      setMessages((prev) => prev.map(m => m._id === updatedMsg._id ? updatedMsg : m));
    };

    const handleMessageDeleted = ({ _id }) => {
      setMessages((prev) => prev.filter((message) => message._id !== _id));
    };

    socket.on('newMessage', handleNewMessage);
    socket.on('messageUpdated', handleMessageUpdated);
    socket.on('messageDeleted', handleMessageDeleted);

    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('messageUpdated', handleMessageUpdated);
      socket.off('messageDeleted', handleMessageDeleted);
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

    socket.emit('rollDice', { roomId, dice: diceString, characterId: rollCharacterId || undefined }, (response) => {
      setSending(false);
      if (!response.success) {
        setSocketError(response.error);
      } else {
        if (onGameRoll) onGameRoll(response.message.rollResult);
      }
    });
  };

  const formatTime = (iso) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="panel">
      {socketError && <div className="error">{socketError}</div>}
      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="loading">⏳ Загрузка сообщений...</div>
      ) : (
        <div className="chat-list" ref={listRef}>
          {messages.length === 0 && <div className="empty">Сообщений нет</div>}
          
          {messages.map((m) => {
            if (m.type === 'roll') {
              const r = m.rollResult || {};
              const sides = Number(r.sides) || Number(String(r.dice || 'd6').split('d')[1]) || 6;
              const values = Array.isArray(r.rolls) && r.rolls.length ? r.rolls : Array.from({ length: Number(r.count) || 1 }, () => 1);
              return (
                <div key={m._id} className="chat-message chat-roll" style={{ textAlign: 'center', padding: '14px 12px' }}>
                  <div className="chat-meta">{m.username} {r.isRolling ? `бросает ${r.dice}...` : `· ${formatTime(m.createdAt)}`}</div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                    {values.map((value, index) => (
                      <Dice3D key={`${m._id}-${index}`} result={value} type={sides} size={150} animateKey={`${m._id}-${index}`} isRolling={Boolean(r.isRolling)} />
                    ))}
                  </div>
                  {!r.isRolling && <div style={{ marginTop: 4 }}>🎲 <code>{r.dice}</code>: [{values.join(', ')}] = <b style={{ fontSize: '19px', color: 'var(--accent)' }}>{r.total}</b></div>}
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
        </div>
      )}

      <form className="chat-form" onSubmit={onSend} style={{ marginBottom: 10 }}>
        <div className="form-row">
          <input placeholder="Сообщение..." value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} />
          <button className="btn" type="submit" disabled={sending || !text.trim()}>Отправить</button>
        </div>
      </form>

      <form className="chat-form chat-roll-form" onSubmit={onRoll}>
        <DiceSelector
          count={diceCount}
          setCount={setDiceCount}
          type={diceType}
          setType={setDiceType}
          compact
        />
        <button className="btn btn-secondary chat-roll-button" type="submit" disabled={sending || !canRollDice}>
          🎲 Бросить
        </button>
      </form>
    </div>
  );
}