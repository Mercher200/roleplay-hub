// client/src/pages/RoomPage.jsx
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import api, {
  fetchRoom, fetchCharacters, updateCharacterStats, deleteCharacter as apiDeleteCharacter, 
  joinRoom, leaveRoom, fetchMessages, assignCharacter, extractError,
} from '../api';
import RoomChat from '../components/RoomChat';
import Dice3D from '../components/Dice3D';
import socket from '../socket';
import DiceSelector from '../components/DiceSelector';
import GameSummaryModal from '../components/GameSummaryModal';

function StatBlock({ label, value, onChange, min = -10000, max = 10000 }) {
  const adjust = (delta) => onChange(Math.max(min, Math.min(max, value + delta)));
  return (
    <div className="slider-block">
      <div className="slider-header">
        <span>{label}</span>
        <span style={{ color: 'var(--accent)', fontSize: '16px' }}>{value}</span>
      </div>
      <div style={{ display: 'flex', gap: '4px', marginTop: '8px' }}>
        <button type="button" className="btn btn-small btn-secondary" onClick={() => adjust(-10)} style={{ flex: 1, padding: '4px 0', fontSize: '11px' }}>−10</button>
        <button type="button" className="btn btn-small btn-secondary" onClick={() => adjust(-5)} style={{ flex: 1, padding: '4px 0', fontSize: '11px' }}>−5</button>
        <button type="button" className="btn btn-small btn-secondary" onClick={() => adjust(-1)} style={{ flex: 1, padding: '4px 0', fontSize: '11px' }}>−1</button>
        <button type="button" className="btn btn-small" onClick={() => adjust(1)} style={{ flex: 1, padding: '4px 0', fontSize: '11px' }}>+1</button>
        <button type="button" className="btn btn-small" onClick={() => adjust(5)} style={{ flex: 1, padding: '4px 0', fontSize: '11px' }}>+5</button>
        <button type="button" className="btn btn-small" onClick={() => adjust(10)} style={{ flex: 1, padding: '4px 0', fontSize: '11px' }}>+10</button>
      </div>
    </div>
  );
}

export default function RoomPage({ roomId, onBack }) {
  const { user } = useAuth();
  const [room, setRoom] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isJoined, setIsJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [password, setPassword] = useState('');
  const [timeLeft, setTimeLeft] = useState(null);
  
  const [editingChar, setEditingChar] = useState(null); 
  const [viewingCharInfo, setViewingCharInfo] = useState(null); 
  
  const [activeTab, setActiveTab] = useState('game');

  const [gameSummary, setGameSummary] = useState(null); 

  // Карта
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const mapContainerRef = useRef(null);

  // Автоматическое определение пропорций карты
  const [mapAspectRatio, setMapAspectRatio] = useState(1);

  useEffect(() => {
    if (!room?.mapImageUrl) {
      setMapAspectRatio(1);
      return;
    }

    const img = new Image();

    img.onload = () => {
      if (img.naturalWidth && img.naturalHeight) {
        setMapAspectRatio(img.naturalWidth / img.naturalHeight);
      }
    };

    img.src = room.mapImageUrl;

    return () => {
      img.onload = null;
    };
  }, [room?.mapImageUrl]);

  const [selectedCharId, setSelectedCharId] = useState(null);

  // Мини-чат в сайдбаре
  const [sidebarMsg, setSidebarMsg] = useState('');
  const [selectedNpcId, setSelectedNpcId] = useState('');
  const [recentMsgs, setRecentMsgs] = useState([]); 
  const [dismissedMsgs, setDismissedMsgs] = useState([]);

  // Стейты для выбора кубиков в игре
  const [gameDiceCount, setGameDiceCount] = useState(1);
  const [gameDiceType, setGameDiceType] = useState(20);

  const isGM = room && user && room.gameMasterId === user.id;
  const myParticipant = room?.participants?.find(p => p.user?.id === user.id);
  const myCharId = myParticipant?.characterId;

  const gameState = room?.gameState || {};
  const isMyTurn = Number(gameState.activePlayerId) === Number(user?.id);
  const activeTurnCharacterId = room?.participants?.find(p => Number(p.user?.id) === Number(gameState.activePlayerId))?.characterId || null;

  
const loadRoom = async () => {
    setLoading(true);
    setError(null);

    try {
      // Сначала загружаем саму комнату и персонажей
      const [roomRes, charsRes] = await Promise.all([
        fetchRoom(roomId),
        fetchCharacters({ roomId })
      ]);

      setRoom(roomRes.data);
      setCharacters(charsRes.data);

      // Сообщения загружаем отдельно:
      // отсутствие доступа к чату не должно мешать входу в комнату
      try {
        const msgsRes = await fetchMessages(roomId, { limit: 15 });
        setRecentMsgs(msgsRes.data || []);
        setIsJoined(true);
      } catch (e) {
        setRecentMsgs([]);

        if (e.response?.status === 403) {
          if (roomRes.data.gameMasterId === user.id) {
            await joinRoom(roomId);
            setIsJoined(true);
          } else {
            setIsJoined(false);
          }
        } else {
          throw e;
        }
      }
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => { loadRoom(); }, [roomId]);

  useEffect(() => { if (room && room.remainingMinutes !== undefined) setTimeLeft(room.remainingMinutes); }, [room]);
  useEffect(() => {
    if (timeLeft === null) return;
    const timer = setInterval(() => setTimeLeft(prev => (prev > 0 ? prev - 1 : 0)), 60000);
    return () => clearInterval(timer);
  }, [timeLeft === null]);
  useEffect(() => { if (timeLeft === 0 && isJoined) { alert('Время истекло.'); onBack(); } }, [timeLeft, isJoined, onBack]);

    useEffect(() => {
    if (socket.connected) socket.emit('joinRoom', roomId);
    
    const onRoomUpdated = (updatedRoom) => {
      setRoom(updatedRoom);
      if (!updatedRoom.gameState?.pendingMove) setSelectedCharId(null);
      if (user && updatedRoom.gameMasterId !== user.id) {
        const isStillParticipant = updatedRoom.participants?.some(p => p.user?.id === user.id);
        if (!isStillParticipant) { alert('Вы были исключены.'); onBack(); }
      }
    };
    
    // ДОБАВИТЬ БЛОК ПРО GAME ENDED:
    const handleGameEnded = (data) => {
      if (Number(data.roomId) === Number(roomId)) {
        setGameSummary(data.stats); // Открываем экран итогов
      }
    };

    const onCharUpdated = (updatedChar) => setCharacters(prev => prev.map(c => c.id === updatedChar.id ? updatedChar : c));
    const onCharDeleted = ({ id }) => setCharacters(prev => prev.filter(c => c.id !== id));
    
    // ИЗМЕНИТЬ handleRoomDeleted:
    const handleRoomDeleted = (deletedRoomId) => { 
      // Если комнату удалили, но у нас открыт экран итогов — НЕ выкидываем сразу
      if (Number(deletedRoomId) === Number(roomId) && !gameSummary) { 
        alert('Игра завершена.'); 
        onBack(); 
      } 
    };
    
    const handleNewMessage = (msg) => {
      setRecentMsgs(prev => [...prev.slice(-14), msg]);
    };
    const handleMessageUpdated = (updatedMsg) => {
      setRecentMsgs(prev => prev.map(msg => msg._id === updatedMsg._id ? updatedMsg : msg));
    };

    socket.on('roomUpdated', onRoomUpdated);
    socket.on('gameEnded', handleGameEnded); // <--- ПОДПИСЫВАЕМСЯ
    socket.on('characterUpdated', onCharUpdated);
    socket.on('characterDeleted', onCharDeleted);
    socket.on('roomDeleted', handleRoomDeleted);
    socket.on('newMessage', handleNewMessage);
    socket.on('messageUpdated', handleMessageUpdated);

    return () => {
      socket.off('roomUpdated', onRoomUpdated);
      socket.off('gameEnded', handleGameEnded); // <--- ОТПИСЫВАЕМСЯ
      socket.off('characterUpdated', onCharUpdated);
      socket.off('characterDeleted', onCharDeleted);
      socket.off('roomDeleted', handleRoomDeleted);
      socket.off('newMessage', handleNewMessage);
      socket.off('messageUpdated', handleMessageUpdated);
    };
  }, [roomId, onBack, user, gameSummary]); // <--- Добавь gameSummary в зависимости

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el) return;
    const handleWheel = (e) => { e.preventDefault(); setZoom(z => Math.max(0.5, Math.min(3, z - e.deltaY * 0.002))); };
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [zoom]);

  const onMouseDown = (e) => { if (e.button === 0) { setIsDragging(true); setDragStart({ x: e.clientX, y: e.clientY }); } };
  const onMouseMove = (e) => {
    if (!isDragging) return;
    setPan(prev => ({ x: prev.x + (e.clientX - dragStart.x), y: prev.y + (e.clientY - dragStart.y) }));
    setDragStart({ x: e.clientX, y: e.clientY });
  };
  const onMouseUp = () => setIsDragging(false);

  const handleCellClick = (x, y) => {
    const clickedChar = characters.find(c => c.posX === x && c.posY === y);

    if (isGM) {
      if (clickedChar) {
        setSelectedCharId(selectedCharId === clickedChar.id ? null : clickedChar.id);
      } else if (selectedCharId) {
        sendGameAction('gm-move', { characterId: selectedCharId, toX: x, toY: y });
        setSelectedCharId(null);
      }
      return;
    }

    if (!isMyTurn || (gameState.pendingMove && gameState.pendingMove.status !== 'previewing')) return; 
    
    if (clickedChar && clickedChar.id === myCharId) {
      setSelectedCharId(selectedCharId === clickedChar.id ? null : clickedChar.id);
      return;
    }

    if (selectedCharId && (!clickedChar || clickedChar.id !== selectedCharId)) {
      const myChar = characters.find(c => c.id === selectedCharId);
      if (myChar && (myChar.posX !== x || myChar.posY !== y)) {
        sendGameAction('preview-move', { characterId: selectedCharId, toX: x, toY: y });
      }
    }
  };

  const confirmMove = async () => {
    if (!gameState.pendingMove) return;
    try { await sendGameAction('propose-move'); } catch (err) { alert(extractError(err)); }
  };

  const handleRollDice = () => {
    const diceString = `${gameDiceCount}d${gameDiceType}`;
    if (!socket.connected) {
      alert('Нет соединения с игровым сервером. Попробуйте ещё раз.');
      return;
    }

    // Один и тот же серверный бросок одновременно попадает в чат,
    // анимацию над персонажем на карте и состояние игрового хода.
    const rollCharacterId = isGM ? activeTurnCharacterId : myCharId;
    socket.emit('rollDice', { roomId: Number(roomId), dice: diceString, characterId: rollCharacterId || undefined }, async (response) => {
      if (!response?.success) {
        alert(response?.error || 'Не удалось бросить кубик');
        return;
      }
      try {
        const { data } = await api.patch(`/rooms/${roomId}/game-state`, {
          action: 'submit-roll',
          payload: { rollResult: response.message.rollResult }
        });
        setRoom(prev => ({ ...prev, gameState: data }));
      } catch (err) {
        alert(extractError(err));
      }
    });
  };

  const sendGameAction = async (action, payload = {}) => {
    try { 
      const { data } = await api.patch(`/rooms/${roomId}/game-state`, { action, payload });
      setRoom(prev => ({ ...prev, gameState: data }));
    }
    catch (err) { alert(extractError(err)); }
  };

  const handleSidebarSend = (e) => {
    e.preventDefault();
    if (!sidebarMsg.trim() || !socket.connected) return;
    socket.emit('chatMessage', {
      roomId: Number(roomId),
      text: sidebarMsg.trim(),
      ...(isGM && selectedNpcId ? { characterId: Number(selectedNpcId) } : {})
    });
    setSidebarMsg('');
  };

  const handleDismissMsg = (e, msgId) => {
    e.stopPropagation();
    setDismissedMsgs(prev => [...prev, msgId]);
  };

  const handleSelectCharacter = async (characterId) => {
    try { await assignCharacter(roomId, characterId); } catch (err) { alert(extractError(err)); }
  };
  const handleJoin = async (e) => {
    if (e) e.preventDefault(); setJoining(true); setError(null);
    try { await joinRoom(roomId, { password }); setIsJoined(true); setPassword(''); loadRoom(); }
    catch (err) { setError(extractError(err)); }
    finally { setJoining(false); }
  };
  const handleLeave = async () => {
    if (!window.confirm('Покинуть комнату?')) return; setLeaving(true);
    try { await leaveRoom(roomId); } catch (err) { if (err.response?.status !== 404) return setError(extractError(err)); }
    setIsJoined(false); onBack();
  };
  const handleExtend = async (minutes) => {
    try { await api.patch(`/rooms/${roomId}/extend`, { additionalMinutes: minutes }); }
    catch (err) { alert(extractError(err)); }
  };
  const handleFinishGame = async () => {
    if (!window.confirm('Завершить игру?')) return;
    try { await api.post(`/rooms/${roomId}/finish`); } catch (err) { alert(extractError(err)); }
  };
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try { await api.put(`/characters/${editingChar.id}`, editingChar); setEditingChar(null); }
    catch (err) { alert(extractError(err)); }
  };

  if (loading) {
    return (
      <div className="panel">
        <div className="loading">⏳ Загрузка...</div>
      </div>
    );
  }

// Комната не найдена или игра уже завершена
if (!room) {
  return (
    <div className="panel" style={{ textAlign: 'center', padding: 40 }}>
      <h2>Комната недоступна</h2>
      <p className="subtitle">
        {error || 'Эта игра завершена или комната была удалена.'}
      </p>
      <button className="btn btn-secondary" onClick={onBack}>
        Вернуться к списку комнат
      </button>
    </div>
  );
}

if (!isJoined) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <div className="panel" style={{ width: '100%', maxWidth: '400px', textAlign: 'center' }}>
          <h2 style={{ marginTop: 10 }}>{room.name}</h2>
          <p className="subtitle">{room.isPrivate ? '🔒 Закрытая' : '🌐 Открытая'}</p>
          {error && <div className="error">{error}</div>}
          <form onSubmit={handleJoin} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {room.isPrivate && <input type="password" placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />}
            <button className="btn" type="submit" disabled={joining}>Войти</button>
          </form>
        </div>
      </div>
    );
  }

  if (!isGM && !myCharId) {
    const availableChars = characters.filter(c => !c.isNpc && !room.participants?.some(p => p.characterId === c.id));
    return (
      <div style={{ maxWidth: '900px', margin: '0 auto', textAlign: 'center' }}>
        <h1>Выберите своего персонажа</h1>
        <p className="subtitle">За вами будет закреплен этот герой до конца игры</p>
        {availableChars.length === 0 ? (
          <div className="panel" style={{ padding: 40 }}>
            <h2 style={{ color: 'var(--danger)' }}>Все места заняты!</h2>
            <button className="btn btn-secondary" onClick={handleLeave}>Покинуть комнату</button>
          </div>
        ) : (
          <div className="grid" style={{ textAlign: 'left' }}>
            {availableChars.map(c => (
              <div key={c.id} className="card" style={{ cursor: 'pointer' }} onClick={() => handleSelectCharacter(c.id)}>
                <div className="header"><h3>{c.name}</h3><span className="level-badge">Ур. {c.level}</span></div>
                <div className="meta">{c.race} · {c.class}</div>
                <button className="btn" style={{ width: '100%', marginTop: 10 }}>Выбрать</button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const playersList = room.participants?.filter(p => p.role === 'player') || [];
  const heroes = characters.filter(c => !c.isNpc);
  const npcs = characters.filter(c => c.isNpc);

  const gmName = room.gameMaster?.username;
  const lastGmMsg = recentMsgs.filter(m => m.type === 'chat' && m.username === gmName).slice(-1)[0];
  const isGmMsgDismissed = lastGmMsg && dismissedMsgs.includes(lastGmMsg._id);

  return (
    <div style={{ width: '100%', margin: '0 auto', padding: '0 5px 5px 5px' }}>
      
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '10px', borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>
        <button className={`btn ${activeTab === 'info' ? '' : 'btn-secondary'}`} onClick={() => setActiveTab('info')}>ℹ️ О комнате</button>
        <button className={`btn ${activeTab === 'game' ? '' : 'btn-secondary'}`} onClick={() => setActiveTab('game')}>⚔️ Игра</button>
        <button className={`btn ${activeTab === 'chat' ? '' : 'btn-secondary'}`} onClick={() => setActiveTab('chat')}>💬 Чат</button>
      </div>

      {/* ==================== ВКЛАДКА 1: ИНФОРМАЦИЯ ==================== */}
      {activeTab === 'info' && (
         <div>
         <div className="panel">
           <h2>📜 {room.name}</h2>
           <div style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '15px' }}>
             GM: <b style={{ color: 'var(--accent)' }}>{room.gameMaster?.username}</b> · {room.isPrivate ? '🔒 Закрытая' : '🌐 Открытая'}
           </div>
           <div style={{ whiteSpace: 'pre-wrap', fontSize: '15px', lineHeight: '1.6' }}>{room.scenario}</div>
         </div>

         <div className="panel">
           <h2>👥 Участники</h2>
           <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '15px', background: 'var(--panel-2)', padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--accent)' }}>
               <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', overflow: 'hidden', flexShrink: 0 }}>{room.gameMaster?.avatarUrl ? <img src={room.gameMaster.avatarUrl} alt={room.gameMaster.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '👑'}</div>
               <div><b style={{ color: 'var(--accent)' }}>{room.gameMaster?.username}</b><div style={{ fontSize: '12px', color: 'var(--muted)' }}>Гейм-Мастер</div></div>
             </div>
             {playersList.map((p, idx) => {
               const pChar = characters.find(c => c.id === p.characterId);
               return (
                 <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.03)', padding: '10px 15px', borderRadius: '8px', border: '1px solid var(--border)' }}>
                   <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                     <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', overflow: 'hidden', flexShrink: 0 }}>{p.user?.avatarUrl ? <img src={p.user.avatarUrl} alt={p.user.username} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '⚔️'}</div>
                     <div><b>{p.user?.username}</b><div style={{ fontSize: '12px', color: 'var(--muted)' }}>Игрок {pChar ? `(${pChar.name})` : '(Выбирает)'}</div></div>
                   </div>
                   {isGM && <button className="btn btn-small btn-danger" onClick={async () => { if(window.confirm(`Кикнуть?`)){ await api.delete(`/rooms/${roomId}/participants/${p.user.id}`).catch(e=>alert(extractError(e))); } }}>Кикнуть</button>}
                 </div>
               );
             })}
           </div>
         </div>

         <div className="panel" style={{ background: 'rgba(251, 191, 36, 0.05)', borderColor: 'var(--warning)' }}>
           <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '15px' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
               <span style={{ fontSize: '24px' }}>⏱</span>
               <div>
                 <div style={{ fontSize: '12px', color: 'var(--muted)', textTransform: 'uppercase' }}>Время игры</div>
                 <div style={{ color: timeLeft === 0 ? 'var(--danger)' : 'var(--warning)', fontWeight: 'bold', fontSize: '20px' }}>{timeLeft === 0 ? 'Время истекло' : `${timeLeft} мин.`}</div>
               </div>
             </div>
             {isGM && (
               <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--panel)', padding: '5px 10px', borderRadius: '8px', flexWrap: 'wrap' }}>
                 <span style={{ color: 'var(--muted)', fontSize: '13px', marginRight: '5px' }}>Продлить:</span>
                 <button className="btn btn-small btn-warning" onClick={() => handleExtend(15)}>+15</button>
                 <button className="btn btn-small btn-warning" onClick={() => handleExtend(30)}>+30</button>
                 <button className="btn btn-small btn-warning" onClick={() => handleExtend(60)}>+60</button>
               </div>
             )}
             <div>
               {isGM ? <button className="btn btn-danger" onClick={handleFinishGame} style={{ padding: '10px 20px' }}>🛑 Завершить игру</button> 
                     : <button className="btn btn-danger" onClick={handleLeave} disabled={leaving} style={{ padding: '10px 20px' }}>🚶 Покинуть игру</button>}
             </div>
           </div>
         </div>
       </div>
      )}

      {/* ==================== ВКЛАДКА 2: ИГРА ==================== */}
      {activeTab === 'game' && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '15px', height: 'calc(100vh - 150px)' }}>
          
          <div 
            ref={mapContainerRef} className="panel" 
            style={{ flex: '1 1 600px', padding: 0, margin: 0, display: 'flex', justifyContent: 'center', alignItems: 'center', overflow: 'hidden', position: 'relative', backgroundImage: room.mapImageUrl ? `url(${room.mapImageUrl})` : 'none', backgroundSize: 'cover', backgroundPosition: 'center', cursor: isDragging ? 'grabbing' : ((isMyTurn || isGM) && !gameState.pendingMove ? 'crosshair' : 'grab') }}
            onMouseDown={onMouseDown} onMouseMove={onMouseMove} onMouseUp={onMouseUp} onMouseLeave={onMouseUp}
          >
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backdropFilter: 'blur(15px)', background: 'rgba(15, 23, 42, 0.7)', zIndex: 1 }}></div>
            
            {/* СООБЩЕНИЕ ГМА (НАД КАРТОЙ) */}
            {lastGmMsg && !isGmMsgDismissed && (
              <div style={{
                position: 'absolute', top: '20px', left: '50%', transform: 'translateX(-50%)', zIndex: 10, 
                background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(5px)', color: '#f8fafc', 
                padding: '12px 25px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '15px',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)', border: '1px solid rgba(251, 191, 36, 0.3)', pointerEvents: 'auto'
              }}>
                <span style={{ fontSize: '20px' }}>📜</span>
                <span style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: '16px', letterSpacing: '0.5px', textShadow: '0 2px 4px rgba(0,0,0,0.8)' }}>
                  "{lastGmMsg.text}"
                </span>
                <button onClick={(e) => handleDismissMsg(e, lastGmMsg._id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', color: 'var(--muted)', marginLeft: '10px' }}>✕</button>
              </div>
            )}
              <div style={{
                position: 'relative',
                zIndex: 2,
                width: `min(100%, calc((100vh - 150px) * ${mapAspectRatio}))`,
                height: 'auto',
                aspectRatio: `${mapAspectRatio}`,
                maxWidth: '100%',
                maxHeight: '100%',
                flexShrink: 0,
                backgroundImage: `url(${room.mapImageUrl})`,
                backgroundSize: '100% 100%',
                backgroundPosition: 'center',
                backgroundRepeat: 'no-repeat',
                borderRadius: '8px',
                overflow: 'visible',
                border: '2px solid var(--accent)',
                boxShadow: '0 0 30px rgba(0,0,0,0.8)',
                transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                transition: isDragging ? 'none' : 'transform 0.2s ease-out',
                pointerEvents: 'none'
              }}>
            
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${room.gridCols}, 1fr)`, gridTemplateRows: `repeat(${room.gridRows}, 1fr)`, width: '100%', height: '100%', pointerEvents: 'auto' }}>
                {Array.from({ length: room.gridRows }).map((_, y) => (
                  Array.from({ length: room.gridCols }).map((_, x) => {
                    const charsHere = characters.filter(c => c.posX === x && c.posY === y);
                    return (
                      <div key={`${x}-${y}`} onClick={() => handleCellClick(x, y)} style={{ border: '1px solid rgba(255,255,255,0.15)', position: 'relative' }}>
                        {charsHere.map(c => {
                          const owner = room.participants?.find(p => Number(p.characterId) === Number(c.id));
                          const lastMsg = recentMsgs.filter(m => {
                            if (m.type !== 'chat' && m.type !== 'roll') return false;
                            if (m.characterId !== undefined && m.characterId !== null) return Number(m.characterId) === Number(c.id);
                            return !c.isNpc && owner && Number(m.userId) === Number(owner.user?.id);
                          }).slice(-1)[0];
                          const isDismissed = lastMsg && dismissedMsgs.includes(lastMsg._id);
                          const messageAvatar = lastMsg?.avatarUrl || (lastMsg?.characterId ? c.avatarUrl : owner?.user?.avatarUrl) || (Number(lastMsg?.userId) === Number(room.gameMasterId) ? room.gameMaster?.avatarUrl : null);

                          const heroHue = (c.id * 137.5) % 360; 
                          const heroColor = `hsl(${heroHue}, 30%, 45%)`; 

                          // Определяем стили в зависимости от того, НПС это или Герой
                          const isNpc = c.isNpc;
                          const bgColor = c.avatarUrl ? 'transparent' : (isNpc ? '#7f1d1d' : heroColor); // Темно-красный для НПС, пастельный для героев
                          const borderColor = c.id === myCharId ? '#fff' : (c.id === selectedCharId ? '#fbbf24' : (isNpc ? '#ef4444' : 'var(--accent)'));

                          return (
                            <div key={c.id} style={{ 
                              position: 'absolute',
                              top: '2px',
                              left: '2px',
                              right: '2px',
                              bottom: '2px',
                              zIndex: lastMsg && !isDismissed ? 50 : 10,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}>
                              
                              {/* ФИШКА ПЕРСОНАЖА */}
                              <div title={c.name} style={{ 
                                width: '100%', height: '100%',
                                background: bgColor,
                                borderRadius: '50%', 
                                border: `2px solid ${borderColor}`,
                                boxShadow: c.id === myCharId ? '0 0 10px #fff' : 'inset 0 0 5px rgba(0,0,0,0.8), 0 2px 4px rgba(0,0,0,0.5)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center', 
                                fontSize: '13px', fontWeight: 'bold', color: '#fff',
                                overflow: 'hidden', 
                                textShadow: '0 1px 2px rgba(0,0,0,0.8)'
                              }}>
                                {c.avatarUrl ? (
                                  <img src={c.avatarUrl} alt={c.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  isNpc ? '👹' : c.name[0]
                                )}
                              </div>

                              {/* ВСПЛЫВАЮЩЕЕ СООБЩЕНИЕ */}
                              {lastMsg && !isDismissed && (
                                <div
                                  onClick={(e) => handleDismissMsg(e, lastMsg._id)}
                                  style={{
                                    position: 'absolute', bottom: '135%', left: '50%', transform: 'translateX(-50%)',
                                    width: lastMsg.type === 'roll' ? 'min(270px, 72vw)' : 'min(250px, 72vw)',
                                    background: 'rgba(15,23,42,.97)', color: '#f8fafc', padding: '10px 12px',
                                    borderRadius: '12px', border: `2px solid ${lastMsg.characterId ? '#ef4444' : 'var(--accent)'}`,
                                    boxShadow: '0 8px 24px rgba(0,0,0,.65)', whiteSpace: 'normal', fontSize: '14px',
                                    fontWeight: 'normal', display: 'flex', flexDirection: 'column', gap: '7px',
                                    cursor: 'pointer', zIndex: 9999, textAlign: 'left'
                                  }}
                                >
                                  <div style={{display:'flex',alignItems:'center',gap:8,minWidth:0}}>
                                    <div style={{width:34,height:34,borderRadius:'50%',overflow:'hidden',flex:'0 0 34px',border:'2px solid var(--accent)',background:'#334155',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:800}}>
                                      {messageAvatar
                                        ? <img src={messageAvatar} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}} />
                                        : (lastMsg.username || c.name || '?').slice(0,1).toUpperCase()}
                                    </div>
                                    <b style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',fontSize:13}}>{lastMsg.username || c.name}</b>
                                    <span style={{marginLeft:'auto',color:'var(--danger)',fontSize:16,lineHeight:1}}>✕</span>
                                  </div>
                                  {lastMsg.type === 'roll' ? (() => {
                                    const roll = lastMsg.rollResult || {};
                                    const sides = Number(roll.sides) || Number(String(roll.dice || 'd6').split('d')[1]) || 6;
                                    const values = Array.isArray(roll.rolls) && roll.rolls.length ? roll.rolls : Array.from({length:Number(roll.count)||1},()=>1);
                                    return <>
                                      <div style={{fontSize:12,color:'#cbd5e1'}}>{roll.isRolling ? `Бросает ${roll.dice}…` : `Бросок ${roll.dice}`}</div>
                                      <div style={{display:'flex',justifyContent:'center',alignItems:'center',flexWrap:'wrap',gap:2,margin:'-3px 0'}}>
                                        {values.map((value,index)=><Dice3D key={`${lastMsg._id}-${index}`} result={value} type={sides} size={68} animateKey={`${lastMsg._id}-${index}`} isRolling={Boolean(roll.isRolling)} />)}
                                      </div>
                                      {!roll.isRolling && <div style={{textAlign:'center',fontWeight:800,color:'var(--accent)'}}>[{values.join(', ')}] = {roll.total}</div>}
                                    </>;
                                  })() : <div style={{lineHeight:1.35,overflowWrap:'anywhere'}}>{lastMsg.text}</div>}
                                  <div style={{position:'absolute',top:'100%',left:'50%',marginLeft:'-7px',width:0,height:0,borderLeft:'7px solid transparent',borderRight:'7px solid transparent',borderTop:`7px solid ${lastMsg.characterId ? '#ef4444' : 'var(--accent)'}`}} />
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })
                ))}
              </div>
              <svg viewBox="0 0 100 100" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 10 }}>
                {gameState.pendingMove && (
                  <>
                    {(() => {
                      const c = characters.find(ch => ch.id === gameState.pendingMove.characterId);
                      if (!c) return null;

                      // Координаты начала и конца
                      const x1 = (c.posX + 0.5) * (100 / room.gridCols);
                      const y1 = (c.posY + 0.5) * (100 / room.gridRows);
                      const x2 = (gameState.pendingMove.toX + 0.5) * (100 / room.gridCols);
                      const y2 = (gameState.pendingMove.toY + 0.5) * (100 / room.gridRows);

                      // Вектор направления
                      const dx = x2 - x1;
                      const dy = y2 - y1;
                      const dist = Math.sqrt(dx * dx + dy * dy);
                      
                      // Угол наклона линии в градусах (0 - вправо, 90 - вниз)
                      const angle = Math.atan2(dy, dx) * (180 / Math.PI);
                      
                      // Настройки шагов
                      const stepDist = 5; // Расстояние между шагами
                      const numSteps = Math.floor(dist / stepDist);
                      const footprints = [];

                      for (let i = 1; i <= numSteps; i++) {
                        const t = (i * stepDist) / dist; 
                        
                        // Смещение влево/вправо для чередования ног
                        const perpX = -dy;
                        const perpY = dx;
                        const sideOffset = (i % 2 === 0 ? 1.2 : -1.2); 
                        
                        const px = x1 + dx * t + (perpX / dist) * sideOffset;
                        const py = y1 + dy * t + (perpY / dist) * sideOffset;

                        // Рисуем след (носок и пятка) направленный вправо
                        footprints.push(
                          <g key={i} transform={`translate(${px}, ${py}) rotate(${angle})`}>
                            {/* Носок */}
                            <ellipse cx="1.2" cy="0" rx="1" ry="0.7" fill="#94a3b8" opacity="0.6" />
                            {/* Пятка */}
                            <ellipse cx="-1" cy="0" rx="0.7" ry="0.5" fill="#94a3b8" opacity="0.6" />
                          </g>
                        );
                      }

                      return (
                        <>
                          {footprints}
                          {/* Крестик в конце пути */}
                          <text 
                            x={x2} y={y2 + 1} 
                            fill="#94a3b8" fontSize="4" textAnchor="middle" fontWeight="bold"
                          >✕</text>
                        </>
                      );
                    })()}
                  </>
                )}
              </svg>
            </div>
            
            <div style={{ position: 'absolute', bottom: '20px', right: '20px', zIndex: 10, display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <button className="btn btn-secondary" style={{ width: 40, height: 40, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: '1px solid var(--border)' }} onClick={() => setZoom(z => Math.min(z + 0.2, 3))}>➕</button>
              <button className="btn btn-secondary" style={{ width: 40, height: 40, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: '1px solid var(--border)' }} onClick={() => { setZoom(1); setPan({x:0, y:0}); }}>↺</button>
              <button className="btn btn-secondary" style={{ width: 40, height: 40, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: '1px solid var(--border)' }} onClick={() => setZoom(z => Math.max(z - 0.2, 0.5))}>➖</button>
            </div>
          </div>

          <div className="panel" style={{ flex: '0 0 380px', margin: 0, maxHeight: '100%', display: 'flex', flexDirection: 'column', padding: '15px' }}>
            
            <div style={{ background: 'rgba(0,0,0,0.3)', padding: '15px', borderRadius: '8px', border: '1px solid var(--accent)', marginBottom: '15px' }}>
              <h3 style={{ margin: '0 0 10px 0', color: 'var(--accent)' }}>Управление ходом</h3>
              
              {isGM ? (
                <div>
                  {!gameState.activePlayerId ? (
                    <div>
                      <p style={{ fontSize: '13px', marginBottom: 8 }}>Выберите, кто ходит:</p>
                      {playersList.map(p => (
                        <button key={p.user.id} className="btn btn-small btn-secondary" style={{ width: '100%', marginBottom: 5 }} onClick={() => sendGameAction('set-turn', { playerId: p.user.id })}>
                          Дать ход {p.user.username}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div>
                      <p style={{ fontSize: '13px', color: 'var(--warning)', marginBottom: 10 }}>
                        Ходит: <b>{playersList.find(p => p.user.id === gameState.activePlayerId)?.user.username}</b>
                      </p>
                      
                      {gameState.pendingMove?.status === 'pending_approval' && (
                        <div style={{ marginTop: 10, padding: 10, background: 'rgba(255,255,255,0.05)', borderRadius: 6 }}>
                          <button className="btn btn-small btn-warning" style={{ width: '100%', marginBottom: 5 }} onClick={() => sendGameAction('request-roll')}>Запросить бросок</button>
                          <button className="btn btn-small" style={{ width: '100%', marginBottom: 5 }} onClick={() => sendGameAction('approve-move')}>Одобрить</button>
                          <button className="btn btn-small btn-danger" style={{ width: '100%' }} onClick={() => sendGameAction('reject-move')}>Отклонить</button>
                        </div>
                      )}

                      {gameState.pendingMove?.status === 'needs_dice' && (
                        <div style={{ marginTop: 10 }}>
                          <DiceSelector count={gameDiceCount} setCount={setGameDiceCount} type={gameDiceType} setType={setGameDiceType} />
                          <button className="btn btn-small btn-secondary" style={{ width: '100%', marginTop: 8, marginBottom: 5 }} onClick={handleRollDice}>
                            Бросить за игрока
                          </button>
                          <button className="btn btn-small" style={{ width: '100%', marginBottom: 5 }} onClick={() => sendGameAction('approve-move')}>Одобрить без кубика</button>
                          <button className="btn btn-small btn-danger" style={{ width: '100%' }} onClick={() => sendGameAction('reject-move')}>Отклонить</button>
                        </div>
                      )}

                      {gameState.pendingMove?.status === 'ready_for_approval' && (
                        <div style={{ marginTop: 10, padding: 10, background: 'rgba(74, 222, 128, 0.1)', borderRadius: 6, border: '1px solid var(--success)' }}>
                          <p style={{ fontSize: '12px', marginBottom: 8, color: 'var(--success)' }}>Игрок выбросил: <b>{gameState.diceResult?.total}</b></p>
                          <button className="btn btn-small" style={{ width: '100%', marginBottom: 5, background: 'var(--success)' }} onClick={() => sendGameAction('approve-move')}>Одобрить ход</button>
                          <button className="btn btn-small btn-danger" style={{ width: '100%' }} onClick={() => sendGameAction('reject-move')}>Отклонить</button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {isMyTurn ? (
                    <div>
                      <p style={{ fontSize: '13px', color: 'var(--success)' }}>Ваш ход!</p>
                      {!gameState.pendingMove ? (
                        <p style={{ fontSize: '12px', color: 'var(--muted)' }}>Кликните на героя и точку назначения.</p>
                      ) : gameState.pendingMove.status === 'previewing' ? (
                        <div style={{ marginTop: 10 }}>
                          <button className="btn btn-small" style={{ width: '100%', marginBottom: 5 }} onClick={confirmMove}>Подтвердить ход</button>
                        </div>
                      ) : gameState.pendingMove.status === 'pending_approval' ? (
                        <p style={{ fontSize: '13px', color: 'var(--warning)' }}>Ожидайте решения ГМа...</p>
                      ) : gameState.pendingMove.status === 'needs_dice' ? (
                            <div style={{ marginTop: 10 }}>
                              <DiceSelector count={gameDiceCount} setCount={setGameDiceCount} type={gameDiceType} setType={setGameDiceType} />
                              <button className="btn btn-small" style={{ width: '100%', marginTop: 8 }} onClick={handleRollDice}>🎲 Бросить</button>
                            </div>
                          ) : gameState.pendingMove.status === 'ready_for_approval' ? (
                        <p style={{ fontSize: '13px', color: 'var(--success)' }}>Выброшено: {gameState.diceResult?.total}. Ждем ГМа...</p>
                      ) : null}
                      {gameState.pendingMove && (
                        <button
                          className="btn btn-small btn-secondary"
                          style={{ width: '100%', marginTop: 8 }}
                          onClick={() => sendGameAction('cancel-move')}
                        >
                          Отменить ход и выбрать другую клетку
                        </button>
                      )}
                    </div>
                  ) : (
                    <p style={{ fontSize: '13px', color: 'var(--muted)' }}>
                      {gameState.activePlayerId ? 'Ход другого игрока.' : 'Ожидание...'}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div style={{ flex: 1, overflowY: 'auto', marginBottom: '15px' }}>
              <h3 style={{ color: 'var(--accent)', fontSize: '15px', marginBottom: 10, borderBottom: '1px solid var(--border)', paddingBottom: 5 }}>⚔️ Герои</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: 15 }}>
                {heroes.map(c => {
                  const owner = room.participants?.find(p => p.characterId === c.id);
                  return (
                    <div key={c.id} style={{ padding: '10px', background: 'var(--panel-2)', borderRadius: '6px', borderLeft: '3px solid var(--success)', position: 'relative' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <b style={{ fontSize: '14px' }}>{c.name}</b>
                        <button className="btn btn-secondary btn-small" onClick={() => setViewingCharInfo(c)}>ℹ️ Инфо</button>
                      </div>
                      <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                        Игрок: <b>{owner?.user?.username || 'Свободен'}</b>
                      </div>
                      {isGM && <button className="btn btn-small" style={{ width: '100%', marginTop: 8 }} onClick={() => setEditingChar(c)}>Редактировать</button>}
                    </div>
                  );
                })}
              </div>

              <h3 style={{ color: 'var(--warning)', fontSize: '15px', marginBottom: 10, borderBottom: '1px solid var(--border)', paddingBottom: 5 }}>👹 НПС</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {npcs.map(c => (
                  <div key={c.id} style={{ padding: '10px', background: 'var(--panel-2)', borderRadius: '6px', borderLeft: '3px solid var(--warning)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <b style={{ fontSize: '14px' }}>{c.name}</b>
                      <button className="btn btn-secondary btn-small" onClick={() => setViewingCharInfo(c)}>ℹ️ Инфо</button>
                    </div>
                    {isGM && <button className="btn btn-small" style={{ width: '100%' }} onClick={() => setEditingChar(c)}>Редактировать</button>}
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleSidebarSend} style={{ borderTop: '1px solid var(--border)', paddingTop: '15px' }}>
              {isGM && (
                <select
                  value={selectedNpcId}
                  onChange={e => setSelectedNpcId(e.target.value)}
                  style={{ width: '100%', marginBottom: 8, padding: '8px', background: 'var(--panel-2)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 6 }}
                >
                  <option value="">Говорить от своего имени</option>
                  {npcs.map(npc => <option key={npc.id} value={npc.id}>От имени: {npc.name}</option>)}
                </select>
              )}
              <div style={{ display: 'flex', gap: '5px' }}>
                <input
                  placeholder={isGM && selectedNpcId ? `Сообщение от имени ${npcs.find(n => String(n.id) === selectedNpcId)?.name || 'NPC'}...` : 'Сказать что-то...'}
                  value={sidebarMsg}
                  onChange={e => setSidebarMsg(e.target.value)}
                  maxLength={1000}
                  style={{ flex: 1, padding: '8px' }}
                />
                <button className="btn btn-small" type="submit" disabled={!sidebarMsg.trim() || !socket.connected}>➤</button>
              </div>
            </form>

          </div>
        </div>
      )}

      {activeTab === 'chat' && (
        <RoomChat 
          roomId={room.id} 
          canRollDice={isGM || (isMyTurn && gameState.pendingMove?.status === 'needs_dice')}
          rollCharacterId={isGM ? activeTurnCharacterId : myCharId}
          onGameRoll={async (rollResult) => {
            if (isMyTurn && gameState.pendingMove?.status === 'needs_dice') {
              await sendGameAction('submit-roll', { rollResult });
            }
          }}
        />
      )}

      {/* МОДАЛКА ИНФОРМАЦИИ О ПЕРСОНАЖЕ (ИСПРАВЛЕНА ВЫСОТА) */}
      {viewingCharInfo && (
        <div className="modal-overlay" onClick={() => setViewingCharInfo(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 500, height: 'fit-content', minHeight: 'auto' }}>
            <div className="modal-header">
              <h2>📜 {viewingCharInfo.name}</h2>
              <button className="modal-close" onClick={() => setViewingCharInfo(null)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 15 }}>
                <span style={{ color: 'var(--muted)' }}>{viewingCharInfo.race} · {viewingCharInfo.class}</span>
                <span className="level-badge">Ур. {viewingCharInfo.level}</span>
              </div>
              
              {viewingCharInfo.description && (
                <div style={{ marginBottom: 15, fontStyle: 'italic', background: 'var(--panel-2)', padding: 10, borderRadius: 6 }}>
                  "{viewingCharInfo.description}"
                </div>
              )}

              <div className="stats-line" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 15, fontSize: '15px' }}>
                <span>СИЛ: <b>{viewingCharInfo.strength}</b></span>
                <span>ЛОВ: <b>{viewingCharInfo.dexterity}</b></span>
                <span>ИНТ: <b>{viewingCharInfo.intelligence}</b></span>
              </div>

              <div className="hp-bar" style={{ height: '10px', marginBottom: 5 }}><div className="hp-bar-fill" style={{ width: `${Math.max(0, Math.min(100, (viewingCharInfo.hp / 50) * 100))}%` }} /></div>
              <div style={{ textAlign: 'right', fontSize: '13px', color: 'var(--muted)' }}>HP: {viewingCharInfo.hp} / 50 (базовый)</div>
            </div>
          </div>
        </div>
      )}

      {/* МОДАЛКА РЕДАКТИРОВАНИЯ (Только ГМ) */}
      {editingChar && (
        <div className="modal-overlay" onClick={() => setEditingChar(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 650, minHeight: 'auto' }}>
            <div className="modal-header">
              <h2>✏️ Редактирование: {editingChar.name}</h2>
              <button className="modal-close" onClick={() => setEditingChar(null)}>×</button>
            </div>
            <form className="modal-body" onSubmit={handleSaveEdit}>
              <div className="form-row">
                <input value={editingChar.name} onChange={e => setEditingChar({...editingChar, name: e.target.value})} placeholder="Имя" />
                <input value={editingChar.race} onChange={e => setEditingChar({...editingChar, race: e.target.value})} placeholder="Раса" />
                <input value={editingChar.class} onChange={e => setEditingChar({...editingChar, class: e.target.value})} placeholder="Класс" />
              </div>
              <textarea value={editingChar.description || ''} onChange={e => setEditingChar({...editingChar, description: e.target.value})} placeholder="Описание" rows={2} style={{ marginTop: 10, marginBottom: 10, width: '100%' }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <StatBlock label="Уровень" value={editingChar.level} onChange={(val) => setEditingChar({...editingChar, level: val})} min={1} max={20} />
                <StatBlock label="Здоровье (HP)" value={editingChar.hp} onChange={(val) => setEditingChar({...editingChar, hp: val})} min={0} max={10000} />
                <StatBlock label="Сила (СИЛ)" value={editingChar.strength} onChange={(val) => setEditingChar({...editingChar, strength: val})} min={-10000} max={10000} />
                <StatBlock label="Ловкость (ЛОВ)" value={editingChar.dexterity} onChange={(val) => setEditingChar({...editingChar, dexterity: val})} min={-10000} max={10000} />
                <StatBlock label="Интеллект (ИНТ)" value={editingChar.intelligence} onChange={(val) => setEditingChar({...editingChar, intelligence: val})} min={-10000} max={10000} />
              </div>
              <div className="modal-footer" style={{ justifyContent: 'center', gap: '20px', marginTop: '20px' }}>
                <button type="submit" className="btn" style={{ minWidth: '150px' }}>Сохранить</button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditingChar(null)} style={{ minWidth: '150px' }}>Отмена</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ДОБАВИТЬ СЮДА: ЭКРАН ИТОГОВ ИГРЫ */}
      {gameSummary && (
        <GameSummaryModal 
          stats={gameSummary} 
          onClose={() => {
            setGameSummary(null); // Закрываем модалку
            onBack();             // Возвращаемся в главное меню
          }} 
        />
      )}

    </div>
  );
}