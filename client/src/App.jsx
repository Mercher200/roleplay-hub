// client/src/App.jsx
import { useState, useEffect, useRef } from 'react';
import { useAuth } from './contexts/AuthContext';
import { fetchActiveRoom, extractError } from './api';
import socket from './socket'; // <-- Импорт глобального сокета

// Страницы
import LoginPage from './pages/LoginPage';
import RoomsPage from './pages/RoomsPage';
import RoomPage from './pages/RoomPage';
import ProfilePage from './pages/ProfilePage';
import ActiveGamePage from './pages/ActiveGamePage';
import HistoryPage from './pages/HistoryPage';
import CreateRoomModal from './components/CreateRoomModal';

export default function App() {
  const { user, loading, logout } = useAuth();
  
  // Состояния для навигации
  const [currentView, setCurrentView] = useState('rooms'); // 'rooms' | 'profile' | 'activeGame' | 'history'
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  
  // Состояния для UI
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [warningMsg, setWarningMsg] = useState(null);
  const [checkingRoom, setCheckingRoom] = useState(false);

  const dropdownRef = useRef(null);

  // 1. Подключение WebSocket при авторизации пользователя
  useEffect(() => {
    if (user) {
      const token = localStorage.getItem('token');
      socket.auth = { token };
      if (!socket.connected) {
        socket.connect();
        console.log('🔌 Инициализация WebSocket подключения...');
      }
    } else {
      if (socket.connected) {
        socket.disconnect();
        console.log('❌ WebSocket отключен (пользователь вышел)');
      }
    }
  }, [user]);

  // 2. Закрытие выпадающего меню при клике вне его области
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 3. Экран загрузки (пока проверяется токен)
  if (loading) return <div className="panel"><div className="loading">⏳ Загрузка...</div></div>;
  if (!user) return <LoginPage />;

  // ================= НАВИГАЦИЯ =================
  const goToRooms = () => { setCurrentView('rooms'); setSelectedRoomId(null); setDropdownOpen(false); };
  const goToProfile = () => { setCurrentView('profile'); setSelectedRoomId(null); setDropdownOpen(false); };
  const goToActiveGame = () => { setCurrentView('activeGame'); setSelectedRoomId(null); setDropdownOpen(false); };
  const goToHistory = () => { setCurrentView('history'); setSelectedRoomId(null); setDropdownOpen(false); };
  
  // Переход в конкретную комнату
  const enterRoom = (roomId) => { 
    setCurrentView('rooms'); 
    setSelectedRoomId(roomId); 
    setDropdownOpen(false);
  };

  // Коллбэк после успешного создания комнаты в модалке
  const handleRoomCreated = (newRoomId) => {
    setIsCreateModalOpen(false);
    setCurrentView('rooms');
    setSelectedRoomId(newRoomId);
  };

  // 4. Проверка перед открытием модалки создания комнаты
  const handleOpenCreateModal = async () => {
    setWarningMsg(null);
    setCheckingRoom(true);
    try {
      const { data } = await fetchActiveRoom();
      if (data) {
        // Если пользователь уже в игре
        if (data.myRole === 'gm') {
          setWarningMsg('Вы уже являетесь Гейм-Мастером активной игры. Дождитесь её завершения или завершите её досрочно.');
        } else {
          setWarningMsg('Вы участвуете в другой игре как игрок. Сначала покиньте текущую игру.');
        }
        // Автоматически скрываем плашку через 6 секунд
        setTimeout(() => setWarningMsg(null), 6000);
      } else {
        // Если нигде не играем — открываем модалку
        setIsCreateModalOpen(true);
      }
    } catch (err) {
      console.error(err);
      setIsCreateModalOpen(true); 
    } finally {
      setCheckingRoom(false);
    }
  };

  // ================= РЕНДЕР =================
  return (
    <div className={`app-shell ${selectedRoomId ? 'app-shell-room' : ''}`}>
      {/* ШАПКА САЙТА (NAVBAR) */}
      <div className="navbar">
        {/* Левая часть: Лого и Назад */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div className="navbar-brand" onClick={goToRooms}>
            🎲 RolePlay Hub
          </div>
          {selectedRoomId && (
            <button className="btn btn-small" onClick={goToRooms}>
              ← К комнатам
            </button>
          )}
        </div>

        {/* Правая часть: Создать и Профиль */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <button 
            className="btn btn-small" 
            onClick={handleOpenCreateModal}
            disabled={checkingRoom}
          >
            {checkingRoom ? 'Проверка...' : '+ Создать комнату'}
          </button>

          <div className="navbar-user" ref={dropdownRef}>
            <div className="user-trigger" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="mini-avatar">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="av" /> : '👤'}
              </div>
              <span>{user.username}</span>
              <span style={{ fontSize: '10px', marginLeft: '4px' }}>▼</span>
            </div>

            {/* Выпадающее меню */}
            {dropdownOpen && (
              <div className="dropdown-menu">
                <div className="dropdown-item" onClick={goToProfile}>   Профиль</div>
                <div className="dropdown-item" onClick={goToActiveGame}>   Активная игра</div>
                <div className="dropdown-item" onClick={goToHistory}>   История игр</div>
                <div className="dropdown-divider"></div>
                <div className="dropdown-item logout" onClick={logout}>🚪 Выйти</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ПЛАШКА ПРЕДУПРЕЖДЕНИЯ (Если есть активная игра) */}
      {warningMsg && (
        <div style={{ padding: '0 20px' }}>
          <div className="error" style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <span>⚠️ {warningMsg}</span>
            <button 
              onClick={() => setWarningMsg(null)}
              style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: '18px' }}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* ОСНОВНОЙ КОНТЕНТ (Роутинг) */}
      <div className={`main-content ${selectedRoomId ? 'main-content-room' : ''}`}>
        {currentView === 'profile' ? (
          <ProfilePage />
        ) : currentView === 'activeGame' ? (
          <ActiveGamePage onGoToRoom={enterRoom} />
        ) : currentView === 'history' ? (
          <HistoryPage />
        ) : selectedRoomId ? (
          <RoomPage roomId={selectedRoomId} onBack={goToRooms} />
        ) : (
          <RoomsPage onSelectRoom={enterRoom} />
        )}
      </div>

      {/* МОДАЛЬНОЕ ОКНО СОЗДАНИЯ КОМНАТЫ */}
      {isCreateModalOpen && (
        <CreateRoomModal 
          onClose={() => setIsCreateModalOpen(false)} 
          onCreated={handleRoomCreated} 
        />
      )}
    </div>
  );
}