// client/src/App.jsx
import { useState, useEffect, useRef } from 'react';
import { useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import RoomsPage from './pages/RoomsPage';
import RoomPage from './pages/RoomPage';
import ProfilePage from './pages/ProfilePage';
import ActiveGamePage from './pages/ActiveGamePage';
import CreateRoomModal from './components/CreateRoomModal';

export default function App() {
  const { user, loading, logout } = useAuth();
  
  const [currentView, setCurrentView] = useState('rooms');
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (loading) return <div className="panel"><div className="loading">⏳ Загрузка...</div></div>;
  if (!user) return <LoginPage />;

  const goToRooms = () => {
    setCurrentView('rooms');
    setSelectedRoomId(null);
    setDropdownOpen(false);
  };

  const goToProfile = () => {
    setCurrentView('profile');
    setSelectedRoomId(null);
    setDropdownOpen(false);
  };

  const goToActiveGame = () => {
    setCurrentView('activeGame');
    setSelectedRoomId(null);
    setDropdownOpen(false);
  };

  const enterRoom = (roomId) => {
    setCurrentView('rooms'); 
    setSelectedRoomId(roomId);
  };

  const handleRoomCreated = (newRoomId) => {
    setIsCreateModalOpen(false);
    setCurrentView('rooms');
    setSelectedRoomId(newRoomId);
  };

  return (
    <div>
      {/* ШАПКА САЙТА */}
      <div className="navbar">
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <button 
            className="btn btn-small" 
            onClick={() => setIsCreateModalOpen(true)}
          >
            + Создать комнату
          </button>

          <div className="navbar-user" ref={dropdownRef}>
            <div className="user-trigger" onClick={() => setDropdownOpen(!dropdownOpen)}>
              <div className="mini-avatar">
                {user.avatarUrl ? <img src={user.avatarUrl} alt="av" /> : '👤'}
              </div>
              <span>{user.username}</span>
              <span style={{ fontSize: '10px', marginLeft: '4px' }}>▼</span>
            </div>

            {dropdownOpen && (
              <div className="dropdown-menu">
                <div className="dropdown-item" onClick={goToProfile}>👤 Профиль</div>
                <div className="dropdown-item" onClick={goToActiveGame}>🎮 Активная игра</div>
                <div className="dropdown-item" onClick={goToRooms}>🏰 Комнаты</div>
                <div className="dropdown-divider"></div>
                <div className="dropdown-item logout" onClick={logout}>🚪 Выйти</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* КОНТЕНТ */}
      <div className="main-content">
        {currentView === 'profile' ? (
          <ProfilePage />
        ) : currentView === 'activeGame' ? (
          <ActiveGamePage onGoToRoom={enterRoom} />
        ) : selectedRoomId ? (
          <RoomPage roomId={selectedRoomId} onBack={goToRooms} />
        ) : (
          <RoomsPage onSelectRoom={setSelectedRoomId} />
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