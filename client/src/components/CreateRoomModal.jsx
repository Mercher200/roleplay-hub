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
    setCharForm(EMPTY_CHAR);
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
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ flex: 1 }}>
                {charError && <div className="error">{charError}</div>}
                
                {characters.length > 0 && (
                    <div style={{ display: 'flex', gap: '15px', marginBottom: 15 }}>
                        {/* Колонка Героев */}
                        <div style={{ flex: 1, background: 'rgba(38, 198, 218, 0.05)', padding: 10, borderRadius: 8, border: '1px solid var(--accent)' }}>
                        <b style={{ color: 'var(--accent)', fontSize: '13px', display: 'block', marginBottom: 5 }}>⚔️ Герои игроков</b>
                        {characters.filter(c => !c.isNpc).length === 0 ? <span style={{fontSize: 12, color: 'var(--muted)'}}>Нет героев</span> : characters.filter(c => !c.isNpc).map(c => (
                            <div key={c.tempId} style={{ fontSize: '13px', marginBottom: 4 }}>{c.name} <button onClick={() => removeChar(c.tempId)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}>×</button></div>
                        ))}
                        </div>
                        {/* Колонка Монстров */}
                        <div style={{ flex: 1, background: 'rgba(251, 191, 36, 0.05)', padding: 10, borderRadius: 8, border: '1px solid var(--warning)' }}>
                        <b style={{ color: 'var(--warning)', fontSize: '13px', display: 'block', marginBottom: 5 }}>👹 Монстры (ГМ)</b>
                        {characters.filter(c => c.isNpc).length === 0 ? <span style={{fontSize: 12, color: 'var(--muted)'}}>Нет монстров</span> : characters.filter(c => c.isNpc).map(c => (
                            <div key={c.tempId} style={{ fontSize: '13px', marginBottom: 4 }}>{c.name} <button onClick={() => removeChar(c.tempId)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}>×</button></div>
                        ))}
                        </div>
                    </div>
                )}

                <div style={{ background: 'rgba(0,0,0,0.2)', padding: 15, borderRadius: 8 }}>
                  <div className="form-row">
                    <input placeholder="Имя" value={charForm.name} onChange={e => setCharForm({...charForm, name: e.target.value})} />
                    <input placeholder="Раса" value={charForm.race} onChange={e => setCharForm({...charForm, race: e.target.value})} />
                    <input placeholder="Класс" value={charForm.class} onChange={e => setCharForm({...charForm, class: e.target.value})} />
                  </div>
                  <div className="form-row">
                    <textarea placeholder="Описание персонажа..." rows={2} value={charForm.description} onChange={e => setCharForm({...charForm, description: e.target.value})} style={{ width: '100%', marginBottom: 10 }} />
                  </div>
                  <div className="form-row">
                    <input 
                        placeholder="URL картинки (необязательно)" 
                        value={charForm.avatarUrl} 
                        onChange={e => setCharForm({...charForm, avatarUrl: e.target.value})} 
                        style={{ width: '100%', marginBottom: '10px' }}
                    />
                  </div>

                  {/* ПОЛЗУНКИ */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                    <div className="slider-block">
                      <div className="slider-header"><span>Уровень</span> <span>{charForm.level}</span></div>
                      <input type="range" min="1" max="20" value={charForm.level} onChange={e => setCharForm({...charForm, level: Number(e.target.value)})} />
                    </div>
                    <div className="slider-block">
                      <div className="slider-header"><span>HP</span> <span>{charForm.hp}</span></div>
                      <input type="range" min="1" max="10000" value={charForm.hp} onChange={e => setCharForm({...charForm, hp: Number(e.target.value)})} />
                    </div>
                    <div className="slider-block">
                      <div className="slider-header"><span>Сила (СИЛ)</span> <span>{charForm.strength}</span></div>
                      <input type="range" min="-10000" max="10000" value={charForm.strength} onChange={e => setCharForm({...charForm, strength: Number(e.target.value)})} />
                    </div>
                    <div className="slider-block">
                      <div className="slider-header"><span>Ловкость (ЛОВ)</span> <span>{charForm.dexterity}</span></div>
                      <input type="range" min="-10000" max="10000" value={charForm.dexterity} onChange={e => setCharForm({...charForm, dexterity: Number(e.target.value)})} />
                    </div>
                    <div className="slider-block">
                      <div className="slider-header"><span>Интеллект (ИНТ)</span> <span>{charForm.intelligence}</span></div>
                      <input type="range" min="-10000" max="10000" value={charForm.intelligence} onChange={e => setCharForm({...charForm, intelligence: Number(e.target.value)})} />
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: 15, color: 'var(--warning)', fontWeight: 'bold', cursor: 'pointer' }}>
                    <input type="checkbox" checked={charForm.isNpc} onChange={e => setCharForm({...charForm, isNpc: e.target.checked})} style={{ width: 18, height: 18, accentColor: 'var(--warning)' }} />
                    Это NPC (управляется Гейм-Мастером)
                  </label>

                  <button className="btn btn-secondary" onClick={handleAddChar} style={{ width: '100%', marginTop: 15 }}>+ Добавить персонажа</button>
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
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ display: 'flex', gap: '20px', flex: 1, flexWrap: 'wrap' }}>
                
                {/* ЛЕВАЯ ЧАСТЬ: НАСТРОЙКИ КАРТЫ И СЕТКА */}
                <div style={{ flex: '2 1 500px' }}>
                  <div style={{ display: 'flex', gap: '10px', marginBottom: 10 }}>
                    <div style={{ flex: 1 }}>
                      <label className="input-label">URL картинки карты</label>
                      <input 
                        value={roomData.mapImageUrl} 
                        onChange={e => setRoomData({...roomData, mapImageUrl: e.target.value})} 
                        placeholder="https://..."
                      />
                    </div>
                    <div style={{ width: '100px' }}>
                      <label className="input-label">Сетка X</label>
                      <input type="number" min="5" max="30" value={roomData.gridCols} onChange={e => setRoomData({...roomData, gridCols: Number(e.target.value)})} />
                    </div>
                    <div style={{ width: '100px' }}>
                      <label className="input-label">Сетка Y</label>
                      <input type="number" min="5" max="30" value={roomData.gridRows} onChange={e => setRoomData({...roomData, gridRows: Number(e.target.value)})} />
                    </div>
                  </div>
                  
                  {/* Сетка */}
                  <div style={{ 
                    position: 'relative', width: '100%', aspectRatio: '1', 
                    backgroundImage: `url(${roomData.mapImageUrl})`, backgroundSize: 'cover', 
                    backgroundColor: '#111',
                    borderRadius: '8px', overflow: 'hidden', border: '2px solid var(--border)'
                  }}>
                    <div style={{ 
                      display: 'grid', 
                      gridTemplateColumns: `repeat(${roomData.gridCols}, 1fr)`, 
                      gridTemplateRows: `repeat(${roomData.gridRows}, 1fr)`, 
                      width: '100%', height: '100%' 
                    }}>
                      {Array.from({ length: roomData.gridRows }).map((_, y) => (
                        Array.from({ length: roomData.gridCols }).map((_, x) => {
                          const charsHere = characters.filter(c => c.posX === x && c.posY === y);
                          return (
                            <div 
                              key={`${x}-${y}`} 
                              onClick={() => handlePlaceChar(x, y)}
                              style={{ border: '1px solid rgba(255,255,255,0.15)', position: 'relative', cursor: selectedCharToPlace ? 'crosshair' : 'pointer' }}
                            >
                              {charsHere.map(c => (
                                <div key={c.tempId} title={c.name} style={{ 
                                  position: 'absolute', top: '2px', left: '2px', right: '2px', bottom: '2px', 
                                  background: c.isNpc ? 'rgba(251, 191, 36, 0.9)' : 'rgba(38, 198, 218, 0.9)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  borderRadius: '50%', fontSize: '12px', fontWeight: 'bold', color: '#000',
                                  boxShadow: '0 0 5px rgba(0,0,0,0.5)'
                                }}>
                                  {c.name[0]}
                                </div>
                              ))}
                            </div>
                          );
                        })
                      ))}
                    </div>
                  </div>
                </div>

                {/* ПРАВАЯ ЧАСТЬ: СПИСОК ПЕРСОНАЖЕЙ ДЛЯ РАССТАНОВКИ */}
                <div style={{ flex: '1 1 250px', background: 'rgba(0,0,0,0.2)', padding: 15, borderRadius: 8, border: '1px solid var(--border)' }}>
                  <h3 style={{ marginTop: 0, fontSize: '16px', color: 'var(--accent)' }}>Расстановка</h3>
                  <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: 15 }}>
                    1. Нажмите на героя в списке.<br/>
                    2. Нажмите на клетку на карте.
                  </p>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {characters.map(c => (
                        <div key={c.tempId} onClick={() => setSelectedCharToPlace(c)}
                        style={{ 
                            padding: '8px', borderRadius: '6px', cursor: 'pointer',
                            background: selectedCharToPlace?.tempId === c.tempId ? 'var(--accent)' : 'var(--panel-2)',
                            color: selectedCharToPlace?.tempId === c.tempId ? '#000' : 'var(--text)',
                            border: c.posX !== null ? '1px solid var(--success)' : '1px solid var(--danger)' // Красная рамка, если не поставлен
                        }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <b>{c.name}</b> 
                            {c.posX !== null ? <span style={{ color: 'var(--success)' }}>✅</span> : <span style={{ color: 'var(--danger)' }}>❌</span>}
                        </div>
                        <div style={{ fontSize: '11px' }}>{c.isNpc ? '👹 Монстр' : '⚔️ Герой'}</div>
                        </div>
                    ))}
                    </div>
                </div>
              </div>
              
              <div className="modal-footer">
                <button className="btn btn-secondary" onClick={() => setStep(2)}>← Назад</button>
                <button className="btn" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? 'Создание...' : 'Создать игру'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}