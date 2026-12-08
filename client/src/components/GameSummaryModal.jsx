// client/src/components/GameSummaryModal.jsx
import React, { useState } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';

export default function GameSummaryModal({ stats, onClose }) {
  const [activeTab, setActiveTab] = useState('hp'); // 'hp' | 'stats' | 'moves'

  if (!stats || stats.length === 0) return null;

  // Подготовка данных для графиков (отфильтровываем НПС для чистоты статистики игроков)
  const chartData = stats.filter(s => !s.isNpc).map(s => ({
    name: s.name,
    'Стартовое HP': s.initialHp,
    'Текущее HP': s.hp,
    'Старт СИЛ': s.initialStrength,
    'Текущая СИЛ': s.strength,
    'Старт ЛОВ': s.initialDexterity,
    'Текущая ЛОВ': s.dexterity,
    'Старт ИНТ': s.initialIntelligence,
    'Текущая ИНТ': s.intelligence,
    'Пройдено клеток': s.movesCount,
  }));

  // Данные для Радар-чарта (сравнение текущих статов всех игроков)
  const radarData = [
    { subject: 'Сила', ...chartData.reduce((acc, curr) => ({ ...acc, [curr.name]: curr['Текущая СИЛ'] }), {}) },
    { subject: 'Ловкость', ...chartData.reduce((acc, curr) => ({ ...acc, [curr.name]: curr['Текущая ЛОВ'] }), {}) },
    { subject: 'Интеллект', ...chartData.reduce((acc, curr) => ({ ...acc, [curr.name]: curr['Текущая ИНТ'] }), {}) },
  ];

  // Цвета для разных игроков в радар-чарте
  const colors = ['#26C6DA', '#fbbf24', '#f87171', '#4ade80', '#a78bfa'];

  return (
    <div className="modal-overlay" style={{ backdropFilter: 'blur(10px)', backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 9999 }}>
      <div className="modal-content" style={{ maxWidth: 900, width: '95%', height: '85vh', padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        
        <div className="modal-header" style={{ background: 'var(--accent)', color: '#000' }}>
          <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 'bold' }}>🏆 Итоги матча</h2>
          <button className="modal-close" onClick={onClose} style={{ color: '#000' }}>×</button>
        </div>

        {/* Вкладки графиков */}
        <div style={{ display: 'flex', background: 'var(--panel-2)', borderBottom: '1px solid var(--border)' }}>
          <button className={`btn ${activeTab === 'hp' ? '' : 'btn-secondary'}`} onClick={() => setActiveTab('hp')} style={{ flex: 1, borderRadius: 0 }}>❤️ Здоровье (HP)</button>
          <button className={`btn ${activeTab === 'stats' ? '' : 'btn-secondary'}`} onClick={() => setActiveTab('stats')} style={{ flex: 1, borderRadius: 0 }}>⚔️ Характеристики</button>
          <button className={`btn ${activeTab === 'moves' ? '' : 'btn-secondary'}`} onClick={() => setActiveTab('moves')} style={{ flex: 1, borderRadius: 0 }}>👣 Активность</button>
        </div>
        
        <div className="modal-body" style={{ padding: '20px', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          
          {/* ВКЛАДКА 1: HP (Сравнение) */}
          {activeTab === 'hp' && (
            <div style={{ flex: 1, minHeight: 300 }}>
              <h3 style={{ textAlign: 'center', marginBottom: 20, color: 'var(--muted)' }}>Стартовое и текущее здоровье героев</h3>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="name" stroke="var(--text)" />
                  <YAxis stroke="var(--text)" />
                  <RechartsTooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--accent)', borderRadius: '8px' }} />
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                  <Bar dataKey="Стартовое HP" fill="rgba(38, 198, 218, 0.3)" stroke="var(--accent)" strokeWidth={2} />
                  <Bar dataKey="Текущее HP" fill="var(--accent)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ВКЛАДКА 2: СТАТЫ (Радар) */}
          {activeTab === 'stats' && (
            <div style={{ flex: 1, minHeight: 300 }}>
              <h3 style={{ textAlign: 'center', marginBottom: 20, color: 'var(--muted)' }}>Сравнение характеристик (СИЛ / ЛОВ / ИНТ)</h3>
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={radarData}>
                  <PolarGrid stroke="rgba(255,255,255,0.2)" />
                  <PolarAngleAxis dataKey="subject" stroke="var(--text)" />
                  <PolarRadiusAxis angle={30} domain={[0, 20]} stroke="var(--muted)" />
                  {chartData.map((entry, index) => (
                    <Radar 
                      key={entry.name} 
                      name={entry.name} 
                      dataKey={entry.name} 
                      stroke={colors[index % colors.length]} 
                      fill={colors[index % colors.length]} 
                      fillOpacity={0.4} 
                    />
                  ))}
                  <Legend wrapperStyle={{ paddingTop: '20px' }} />
                  <RechartsTooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--accent)', borderRadius: '8px' }} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* ВКЛАДКА 3: ПЕРЕМЕЩЕНИЯ */}
          {activeTab === 'moves' && (
            <div style={{ flex: 1, minHeight: 300 }}>
              <h3 style={{ textAlign: 'center', marginBottom: 20, color: 'var(--muted)' }}>Кто сколько клеток прошел</h3>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis type="number" stroke="var(--text)" />
                  <YAxis dataKey="name" type="category" stroke="var(--text)" />
                  <RechartsTooltip contentStyle={{ background: 'var(--panel)', border: '1px solid var(--accent)', borderRadius: '8px' }} />
                  <Legend />
                  <Bar dataKey="Пройдено клеток" fill="var(--warning)" barSize={30} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Общий список подробностей */}
          <div style={{ marginTop: 30 }}>
            <h3 style={{ fontSize: '16px', borderBottom: '1px solid var(--border)', paddingBottom: 8, marginBottom: 15 }}>Детальная сводка</h3>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
              {stats.map((s, i) => (
                <div key={i} style={{ background: 'var(--panel-2)', padding: '12px', borderRadius: '6px', borderLeft: `3px solid ${s.isNpc ? 'var(--warning)' : 'var(--accent)'}` }}>
                  <div style={{ fontWeight: 'bold', fontSize: '15px', marginBottom: '5px' }}>{s.isNpc ? '👹' : '⚔️'} {s.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '8px' }}>Игрок: {s.owner}</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                    <span>Уровень: <b>{s.level}</b></span>
                    <span>Ходов: <b>{s.movesCount}</b></span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

        <div className="modal-footer" style={{ padding: '15px 30px', borderTop: '1px solid var(--border)', background: 'var(--panel)' }}>
          <button className="btn" onClick={onClose} style={{ width: '100%', padding: '12px', fontSize: '16px' }}>
            Вернуться в меню
          </button>
        </div>
      </div>
    </div>
  );
}