import React, { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip,
  XAxis, YAxis, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';

const COLORS = ['#26C6DA', '#fbbf24', '#f87171', '#4ade80', '#a78bfa', '#fb923c'];
const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

export default function GameSummaryModal({ stats = [], onClose, roomName = 'Игровая сессия' }) {
  const [activeTab, setActiveTab] = useState('overview');
  const normalized = useMemo(() => (Array.isArray(stats) ? stats : []).map((item) => ({
    ...item,
    hp: number(item.hp),
    initialHp: item.initialHp == null ? number(item.hp) : number(item.initialHp),
    strength: number(item.strength),
    initialStrength: item.initialStrength == null ? number(item.strength) : number(item.initialStrength),
    dexterity: number(item.dexterity),
    initialDexterity: item.initialDexterity == null ? number(item.dexterity) : number(item.initialDexterity),
    intelligence: number(item.intelligence),
    initialIntelligence: item.initialIntelligence == null ? number(item.intelligence) : number(item.initialIntelligence),
    movesCount: number(item.movesCount),
  })), [stats]);

  const players = normalized.filter((item) => !item.isNpc);
  const totalMoves = normalized.reduce((sum, item) => sum + item.movesCount, 0);
  const avgHp = players.length ? Math.round(players.reduce((sum, item) => sum + item.hp, 0) / players.length) : 0;
  const chartData = players.map((item) => ({
    name: item.name,
    'Начальное HP': item.initialHp,
    'Итоговое HP': item.hp,
    'Сила': item.strength,
    'Ловкость': item.dexterity,
    'Интеллект': item.intelligence,
    'Ходы': item.movesCount,
  }));
  const radarData = [
    { subject: 'Сила', ...Object.fromEntries(chartData.map((item) => [item.name, item['Сила']])) },
    { subject: 'Ловкость', ...Object.fromEntries(chartData.map((item) => [item.name, item['Ловкость']])) },
    { subject: 'Интеллект', ...Object.fromEntries(chartData.map((item) => [item.name, item['Интеллект']])) },
  ];

  if (!normalized.length) return null;

  const tabs = [
    ['overview', 'Обзор'],
    ['health', 'Здоровье'],
    ['attributes', 'Характеристики'],
    ['activity', 'Активность'],
  ];

  return (
    <div className="game-summary-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="game-summary" role="dialog" aria-modal="true" aria-label="Итоги игры">
        <header className="game-summary-header">
          <div>
            <span className="game-summary-eyebrow">СЕССИЯ ЗАВЕРШЕНА</span>
            <h2>🏆 Итоги игры</h2>
            <p>{roomName}</p>
          </div>
          <button className="game-summary-close" onClick={onClose} aria-label="Закрыть">×</button>
        </header>

        <nav className="game-summary-tabs" aria-label="Разделы итогов">
          {tabs.map(([id, label]) => (
            <button key={id} className={activeTab === id ? 'active' : ''} onClick={() => setActiveTab(id)}>{label}</button>
          ))}
        </nav>

        <div className="game-summary-body">
          {activeTab === 'overview' && (
            <>
              <div className="game-summary-metrics">
                <article><span>Игроков</span><strong>{players.length}</strong></article>
                <article><span>Персонажей и NPC</span><strong>{normalized.length}</strong></article>
                <article><span>Совершено ходов</span><strong>{totalMoves}</strong></article>
                <article><span>Среднее HP игроков</span><strong>{avgHp}</strong></article>
              </div>
              <h3 className="game-summary-section-title">Участники сессии</h3>
              <div className="game-summary-character-grid">
                {normalized.map((character, index) => (
                  <article className="game-summary-character" key={`${character.name}-${index}`}>
                    <div className="game-summary-character-top">
                      <div><span className={`game-summary-dot ${character.isNpc ? 'npc' : ''}`} /> <strong>{character.name || 'Без имени'}</strong></div>
                      <span className="game-summary-level">Ур. {character.level ?? 1}</span>
                    </div>
                    <p>{character.isNpc ? 'NPC' : `Игрок: ${character.owner || 'Не указан'}`}</p>
                    <div className="game-summary-character-stats">
                      <span>❤️ {character.hp} HP</span><span>⚔ {character.movesCount} ходов</span>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}

          {activeTab === 'health' && (
            <section className="game-summary-chart">
              <h3>Изменение здоровья персонажей</h3>
              {chartData.length ? <ResponsiveContainer width="100%" height={320}>
                <BarChart data={chartData} margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis dataKey="name" stroke="#cbd5e1" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, color: '#f8fafc' }} />
                  <Legend />
                  <Bar dataKey="Начальное HP" fill="#64748b" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Итоговое HP" fill="#26C6DA" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer> : <p className="game-summary-empty">В сессии нет персонажей игроков для сравнения HP.</p>}
            </section>
          )}

          {activeTab === 'attributes' && (
            <section className="game-summary-chart">
              <h3>Текущие характеристики игроков</h3>
              {chartData.length ? <ResponsiveContainer width="100%" height={340}>
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="#475569" />
                  <PolarAngleAxis dataKey="subject" stroke="#cbd5e1" />
                  <PolarRadiusAxis stroke="#94a3b8" />
                  {chartData.map((entry, index) => <Radar key={entry.name} name={entry.name} dataKey={entry.name} stroke={COLORS[index % COLORS.length]} fill={COLORS[index % COLORS.length]} fillOpacity={0.2} />)}
                  <Legend />
                  <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, color: '#f8fafc' }} />
                </RadarChart>
              </ResponsiveContainer> : <p className="game-summary-empty">Нет данных о характеристиках игроков.</p>}
            </section>
          )}

          {activeTab === 'activity' && (
            <section className="game-summary-chart">
              <h3>Количество ходов по персонажам</h3>
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={normalized.map((item) => ({ name: item.name, 'Количество ходов': item.movesCount }))} layout="vertical" margin={{ top: 8, right: 16, left: 16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#475569" />
                  <XAxis type="number" stroke="#94a3b8" allowDecimals={false} />
                  <YAxis dataKey="name" type="category" stroke="#cbd5e1" width={110} />
                  <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, color: '#f8fafc' }} />
                  <Bar dataKey="Количество ходов" fill="#26C6DA" radius={[0, 5, 5, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </section>
          )}
        </div>

        <footer className="game-summary-footer">
          <span>Статистика сохранена по итоговым данным персонажей</span>
          <button className="btn" onClick={onClose}>Вернуться к комнатам</button>
        </footer>
      </section>
    </div>
  );
}
