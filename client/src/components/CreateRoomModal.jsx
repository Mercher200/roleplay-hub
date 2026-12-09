// client/src/components/CreateRoomModal.jsx
import { useState } from 'react';
import { createRoom, extractError } from '../api';

const EMPTY_CHAR = {
  name: '', race: '', class: '', description: '',
  level: 1, hp: 10, strength: 10, dexterity: 10, intelligence: 10, isNpc: false, avatarUrl: ''
};

export default function CreateRoomModal({ onClose, onCreated }) {
  const [step, setStep] = useState(1);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  
  // Данные комнаты (включая настройки карты для 3-го шага)
  const [roomData, setRoomData] = useState({
    name: '', 
    scenario: '', 
    isPrivate: false, 
    password: '', 
    maxPlayers: 5, 
    durationMinutes: 30,
    mapImageUrl: 'https://i.pinimg.com/736x/2b/8f/90/2b8f90a6d9c1e4a3d5b1a2c3d4e5f6a7.jpg', // Пример фэнтези-карты
    gridCols: 10, 
    gridRows: 10
  });
  
  const [characters, setCharacters] = useState([]);
  const [charForm, setCharForm] = useState(EMPTY_CHAR);
  const [charError, setCharError] = useState(null);
  const [activeCharType, setActiveCharType] = useState('hero');
  
  // Для 3-го шага (кого сейчас ставим на карту)
  const [selectedCharToPlace, setSelectedCharToPlace] = useState(null);

  // Переход между шагами
  const handleNextStep = () => {
    setError(null);
    if (step === 1) {
      if (!roomData.name.trim() || !roomData.scenario.trim()) return setError('Название и описание обязательны');
      if (roomData.isPrivate && roomData.password.length < 3) return setError('Пароль минимум 3 символа');
    }
    if (step === 2) {
      if (characters.length === 0) return setError('Добавьте хотя бы одного персонажа или NPC');
    }
    setStep(step + 1);
  };

  // Добавление героя/NPC на 2-м шаге
  const handleAddChar = () => {
    setCharError(null);
    if (!charForm.name.trim() || !charForm.race.trim() || !charForm.class.trim()) {
      return setCharError('Заполните имя, расу и класс');
    }
    setCharacters([...characters, { ...charForm, tempId: Date.now(), posX: null, posY: null }]);
    setCharForm({ ...EMPTY_CHAR, isNpc: activeCharType === 'npc' });
  };

  // Удаление героя из списка (на 2-м шаге)
  const removeChar = (tempId) => {
    setCharacters(characters.filter(c => c.tempId !== tempId));
  };

  // Клик по клетке карты (3-й шаг)
  const handlePlaceChar = (x, y) => {
    if (!selectedCharToPlace) {
      return alert('Сначала выберите персонажа в списке справа!');
    }
    setCharacters(prev => prev.map(c => 
      c.tempId === selectedCharToPlace.tempId ? { ...c, posX: x, posY: y } : c
    ));
    setSelectedCharToPlace(null); // Сбрасываем выбор после установки
  };

  // Финальная отправка на сервер
    const handleSubmit = async () => {
        setError(null);
        if (characters.length === 0) return setError('Нет персонажей');

        const unplaced = characters.filter(c => c.posX === null || c.posY === null);
        if (unplaced.length > 0) {
        return setError(`Расставьте на карте всех персонажей. Осталось: ${unplaced.map(c => c.name).join(', ')}`);
        }

        setSubmitting(true);
        try {
        const { data } = await createRoom({ ...roomData, characters });
        onCreated(data.id);
        } catch (err) { setError(extractError(err)); setStep(1); }
        finally { setSubmitting(false); }
    };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div 
        className="modal-content" 
        onClick={(e) => e.stopPropagation()} 
        style={{ maxWidth: step === 3 ? '1100px' : '800px', minHeight: step === 3 ? '80vh' : '600px' }}
      >
        <div className="modal-header">
          <h2>
            {step === 1 ? '🏰 Шаг 1: Настройки' : 
             step === 2 ? '⚔️ Шаг 2: Персонажи и NPC' : 
             '🗺️ Шаг 3: Карта и расстановка'}
          </h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body" style={{ overflowY: 'auto' }}>
          {error && <div className="error">{error}</div>}

          {/* ================= ШАГ 1 ================= */}
          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ flex: 1 }}>
                <label className="input-label">Название комнаты <span className="required-star">*</span></label>
                <input 
                  value={roomData.name} 
                  onChange={e => setRoomData({...roomData, name: e.target.value})} 
                  placeholder="Например: Подземелья и Драконы"
                />
                
                <label className="input-label">Сценарий <span className="required-star">*</span></label>
                <textarea 
                  rows={4} 
                  value={roomData.scenario} 
                  onChange={e => setRoomData({...roomData, scenario: e.target.value})} 
                  placeholder="Описание сюжета..."
                />
                
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: 15, cursor: 'pointer' }}>
                  <input 
                    type="checkbox" 
                    checked={roomData.isPrivate} 
                    onChange={e => setRoomData({...roomData, isPrivate: e.target.checked})} 
                    style={{ width: 18, height: 18 }}
                  />
                  Закрытая комната (по паролю)
                </label>
                
                {roomData.isPrivate && (
                  <div style={{ marginTop: 10 }}>
                    <label className="input-label">Пароль <span className="required-star">*</span></label>
                    <input 
                      type="password" 
                      placeholder="Минимум 3 символа" 
                      value={roomData.password} 
                      onChange={e => setRoomData({...roomData, password: e.target.value})} 
                    />
                  </div>
                )}

                <div style={{ display: 'flex', gap: '20px', marginTop: '20px' }}>
                  <div style={{ flex: 1 }}>
                    <label className="input-label">Макс. игроков</label>
                    <input 
                      type="number" min="1" max="5" 
                      value={roomData.maxPlayers} 
                      onChange={e => setRoomData({...roomData, maxPlayers: Number(e.target.value)})} 
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="input-label">Время жизни</label>
                    <select 
                      value={roomData.durationMinutes} 
                      onChange={e => setRoomData({...roomData, durationMinutes: Number(e.target.value)})}
                    >
                      <option value={10}>10 минут</option>
                      <option value={30}>30 минут</option>
                      <option value={60}>1 час</option>
                      <option value={180}>3 часа</option>
                      <option value={720}>12 часов</option>
                      <option value={1440}>24 часа</option>
                    </select>
                  </div>
                </div>
              </div>
              
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={onClose}>Отмена</button>
                <button className="btn" onClick={handleNextStep}>Далее к героям →</button>
              </div>
            </div>
          )}

          {/* ================= ШАГ 2 ================= */}
          {step === 2 && (
            <div className="create-characters-step">
              {charError && <div className="error">{charError}</div>}

              <div className="character-type-switch" role="group" aria-label="Тип персонажа">
                <button
                  type="button"
                  className={`character-type-option hero-option ${activeCharType === 'hero' ? 'active' : ''}`}
                  onClick={() => { setActiveCharType('hero'); setCharForm({ ...charForm, isNpc: false }); }}
                >
                  <span className="character-type-icon">⚔️</span>
                  <span><strong>Герой</strong><small>Персонаж игрока</small></span>
                </button>
                <button
                  type="button"
                  className={`character-type-option npc-option ${activeCharType === 'npc' ? 'active' : ''}`}
                  onClick={() => { setActiveCharType('npc'); setCharForm({ ...charForm, isNpc: true }); }}
                >
                  <span className="character-type-icon">👹</span>
                  <span><strong>NPC</strong><small>Под управлением ГМ</small></span>
                </button>
              </div>

              <div className="character-editor">
                <div className="character-editor-heading">
                  <div>
                    <h3>{activeCharType === 'npc' ? 'Создание NPC' : 'Создание героя'}</h3>
                    <p>{activeCharType === 'npc' ? 'Добавьте персонажа, которым будет управлять гейм-мастер' : 'Создайте персонажа, за которого будет играть участник'}</p>
                  </div>
                  <span className={`character-kind-badge ${activeCharType === 'npc' ? 'npc' : 'hero'}`}>
                    {activeCharType === 'npc' ? '👹 NPC' : '⚔️ Герой'}
                  </span>
                </div>

                <div className="character-basic-fields">
                  <input placeholder="Имя персонажа" value={charForm.name} onChange={e => setCharForm({ ...charForm, name: e.target.value })} />
                  <input placeholder="Раса" value={charForm.race} onChange={e => setCharForm({ ...charForm, race: e.target.value })} />
                  <input placeholder="Класс" value={charForm.class} onChange={e => setCharForm({ ...charForm, class: e.target.value })} />
                </div>
                <textarea placeholder="Описание персонажа..." rows={2} value={charForm.description} onChange={e => setCharForm({ ...charForm, description: e.target.value })} />
                <input placeholder="URL аватара (необязательно)" value={charForm.avatarUrl} onChange={e => setCharForm({ ...charForm, avatarUrl: e.target.value })} />

                <div className="abilities-heading">
                  <div><h3>Характеристики</h3><p>Настройте параметры персонажа</p></div>
                  <span>Уровень {charForm.level}</span>
                </div>
                <div className="character-stats-grid">
                  {[
                    ['Уровень', 'level', 1, 20],
                    ['Здоровье (HP)', 'hp', 1, 10000],
                    ['Сила (СИЛ)', 'strength', -10000, 10000],
                    ['Ловкость (ЛОВ)', 'dexterity', -10000, 10000],
                    ['Интеллект (ИНТ)', 'intelligence', -10000, 10000],
                  ].map(([label, key, min, max]) => (
                    <div className="slider-block" key={key}>
                      <div className="slider-header"><span>{label}</span><strong>{charForm[key]}</strong></div>
                      <input type="range" min={min} max={max} value={charForm[key]} onChange={e => setCharForm({ ...charForm, [key]: Number(e.target.value) })} />
                    </div>
                  ))}
                </div>
                <button className="btn add-character-btn" onClick={handleAddChar}>
                  + Добавить {activeCharType === 'npc' ? 'NPC' : 'героя'}
                </button>
              </div>

              <div className="created-characters">
                <div className="created-characters-heading">
                  <div><h3>Участники комнаты</h3><p>Персонажи, которых вы добавили для этой игры</p></div>
                  <span className="character-total">{characters.length}</span>
                </div>
                <div className="created-character-columns">
                  {[
                    { key: 'hero', title: 'Герои игроков', icon: '⚔️', npc: false },
                    { key: 'npc', title: 'NPC / Персонажи ГМ', icon: '👹', npc: true },
                  ].map(group => {
                    const groupCharacters = characters.filter(c => c.isNpc === group.npc);
                    return (
                      <section className={`created-character-group ${group.key}`} key={group.key}>
                        <h4><span>{group.icon}</span>{group.title}<small>{groupCharacters.length}</small></h4>
                        {groupCharacters.length === 0 ? (
                          <div className="empty-character-group">Пока никого нет</div>
                        ) : groupCharacters.map(c => (
                          <div className="created-character-card" key={c.tempId}>
                            <div className="created-character-avatar">
                              {c.avatarUrl ? <img src={c.avatarUrl} alt="" onError={e => { e.currentTarget.style.display = 'none'; }} /> : group.icon}
                            </div>
                            <div className="created-character-info"><strong>{c.name}</strong><small>{c.race} · {c.class}</small></div>
                            <button type="button" className="remove-character-btn" onClick={() => removeChar(c.tempId)} aria-label={`Удалить ${c.name}`}>×</button>
                          </div>
                        ))}
                      </section>
                    );
                  })}
                </div>
              </div>

              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setStep(1)}>← Назад</button>
                <button className="btn" onClick={handleNextStep}>Далее к карте →</button>
              </div>
            </div>
          )}

          {/* ================= ШАГ 3 ================= */}
          {step === 3 && (
            <div className="placement-step">
              <div className="placement-layout">
                <div className="map-editor">
                  <div className="map-settings-row">
                    <div className="map-url-field">
                      <label className="input-label">URL изображения карты</label>
                      <input value={roomData.mapImageUrl} onChange={e => setRoomData({ ...roomData, mapImageUrl: e.target.value })} placeholder="https://..." />
                    </div>
                    <div className="map-dimension-field">
                      <label className="input-label">Столбцы</label>
                      <input type="number" min="5" max="30" value={roomData.gridCols} onChange={e => setRoomData({ ...roomData, gridCols: Math.min(30, Math.max(5, Number(e.target.value) || 5)) })} />
                    </div>
                    <div className="map-dimension-field">
                      <label className="input-label">Строки</label>
                      <input type="number" min="5" max="30" value={roomData.gridRows} onChange={e => setRoomData({ ...roomData, gridRows: Math.min(30, Math.max(5, Number(e.target.value) || 5)) })} />
                    </div>
                  </div>
                  <div className="map-placement-hint">
                    {selectedCharToPlace ? <><strong>{selectedCharToPlace.name}</strong> выбран — нажмите на клетку карты</> : 'Выберите персонажа справа, затем укажите его позицию на карте'}
                  </div>
                  <div className="placement-map-frame">
                    <div className="placement-map" style={{ aspectRatio: `${roomData.gridCols} / ${roomData.gridRows}`, backgroundImage: roomData.mapImageUrl ? `url("${roomData.mapImageUrl}")` : 'none' }}>
                      <div className="placement-map-grid" style={{ gridTemplateColumns: `repeat(${roomData.gridCols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${roomData.gridRows}, minmax(0, 1fr))` }}>
                        {Array.from({ length: roomData.gridRows }).map((_, y) =>
                          Array.from({ length: roomData.gridCols }).map((_, x) => {
                            const charsHere = characters.filter(c => c.posX === x && c.posY === y);
                            return (
                              <button type="button" key={`${x}-${y}`} className={`placement-cell ${selectedCharToPlace ? 'selectable' : ''}`} onClick={() => handlePlaceChar(x, y)} aria-label={`Клетка ${x + 1}, ${y + 1}`}>
                                {charsHere.map(c => (
                                  <span key={c.tempId} className={`map-character-token ${c.isNpc ? 'npc' : 'hero'}`} title={c.name}>
                                    {c.avatarUrl ? <img src={c.avatarUrl} alt={c.name} onError={e => { e.currentTarget.style.display = 'none'; }} /> : <span>{c.isNpc ? '👹' : '⚔️'}</span>}
                                  </span>
                                ))}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <aside className="placement-sidebar">
                  <div className="placement-sidebar-heading"><div><h3>Расстановка</h3><p>Выберите персонажа и поставьте его на карту</p></div><span>{characters.filter(c => c.posX !== null && c.posY !== null).length}/{characters.length}</span></div>
                  {[
                    { key: 'hero', title: 'Герои', icon: '⚔️', npc: false },
                    { key: 'npc', title: 'NPC', icon: '👹', npc: true },
                  ].map(group => {
                    const groupCharacters = characters.filter(c => c.isNpc === group.npc);
                    return (
                      <section className={`placement-character-group ${group.key}`} key={group.key}>
                        <h4>{group.icon} {group.title}<small>{groupCharacters.length}</small></h4>
                        {groupCharacters.length === 0 ? <p className="placement-empty">Нет персонажей</p> : groupCharacters.map(c => {
                          const placed = c.posX !== null && c.posY !== null;
                          return (
                            <button type="button" key={c.tempId} onClick={() => setSelectedCharToPlace(c)} className={`placement-character ${selectedCharToPlace?.tempId === c.tempId ? 'selected' : ''} ${placed ? 'placed' : ''}`}>
                              <span className="placement-avatar">{c.avatarUrl ? <img src={c.avatarUrl} alt="" onError={e => { e.currentTarget.style.display = 'none'; }} /> : group.icon}</span>
                              <span className="placement-character-name"><strong>{c.name}</strong><small>{placed ? `Клетка ${c.posX + 1}, ${c.posY + 1}` : 'Не размещён'}</small></span>
                              <span className="placement-status">{placed ? '✓' : '○'}</span>
                            </button>
                          );
                        })}
                      </section>
                    );
                  })}
                </aside>
              </div>
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setStep(2)}>← Назад</button>
                <button className="btn" onClick={handleSubmit} disabled={submitting}>{submitting ? 'Создание...' : 'Создать игру'}</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}