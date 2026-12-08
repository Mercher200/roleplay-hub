// client/src/components/DiceSelector.jsx
import React from 'react';

// 3D Иконки кубиков
const DiceIcons = {
  4: (
    <g>
      <polygon points="12,2 22,20 2,20" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 17,11 12,20 7,11" fill="currentColor" fillOpacity="0.9" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  6: (
    <g>
      {/* Верхняя грань */}
      <polygon points="2,7 12,2 22,7 12,12" fill="currentColor" fillOpacity="0.9" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      {/* Левая грань */}
      <polygon points="2,7 12,12 12,22 2,17" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      {/* Правая грань */}
      <polygon points="12,12 22,7 22,17 12,22" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      {/* Точки на гранях (опционально) */}
      <circle cx="7" cy="7" r="1" fill="#000" opacity="0.5" />
      <circle cx="17" cy="7" r="1" fill="#000" opacity="0.5" />
      <circle cx="12" cy="17" r="1" fill="#000" opacity="0.5" />
    </g>
  ),
  8: (
    <g>
      <polygon points="12,2 22,12 12,22 2,12" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 22,12 12,12 2,12" fill="currentColor" fillOpacity="0.8" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 22,12 12,22" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 2,12 12,22" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  10: (
    <g>
      <polygon points="12,2 22,9 18,21 6,21 2,9" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 18,21 6,21" fill="currentColor" fillOpacity="0.8" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 22,9 18,21" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 2,9 6,21" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  12: (
    <g>
      <polygon points="12,2 22,9 18,21 6,21 2,9" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,6 16,16 8,16" fill="currentColor" fillOpacity="0.9" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,6 16,16 20,12" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,6 8,16 4,12" fill="currentColor" fillOpacity="0.7" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  20: (
    <g>
      <polygon points="12,2 22,7 22,17 12,22 2,17 2,7" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 22,7 12,12" fill="currentColor" fillOpacity="0.9" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 22,7 22,17" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 22,17 12,22" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 12,22 2,17" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 2,17 2,7" fill="currentColor" fillOpacity="0.6" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,12 2,7 12,2" fill="currentColor" fillOpacity="0.8" stroke="currentColor" strokeWidth="1" />
    </g>
  )
};

export default function DiceSelector({ count, setCount, type, setType }) {
  const types = [4, 6, 8, 10, 12, 20];
  const counts = [1, 2, 3, 4, 5, 6];

  const DiceStack = ({ amount, diceType, size = 20 }) => {
    // Тень для объема
    const shadow = 'drop-shadow(2px 3px 3px rgba(0,0,0,0.6))';
    
    if (amount === 1) return (
      <svg width={size} height={size} viewBox="0 0 24 24" style={{ color: 'var(--accent)', filter: shadow }}>
        {DiceIcons[diceType]}
      </svg>
    );
    if (amount === 2) return (
      <div style={{ position: 'relative', width: size + 6, height: size }}>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 0, top: 4, color: 'var(--accent)', opacity: 0.5, filter: shadow }}>{DiceIcons[diceType]}</svg>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 6, top: 0, color: 'var(--accent)', filter: shadow }}>{DiceIcons[diceType]}</svg>
      </div>
    );
    if (amount === 3) return (
      <div style={{ position: 'relative', width: size + 12, height: size }}>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 0, top: 4, color: 'var(--accent)', opacity: 0.3, filter: shadow }}>{DiceIcons[diceType]}</svg>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 6, top: 2, color: 'var(--accent)', opacity: 0.6, filter: shadow }}>{DiceIcons[diceType]}</svg>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ position: 'absolute', left: 12, top: 0, color: 'var(--accent)', filter: shadow }}>{DiceIcons[diceType]}</svg>
      </div>
    );
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent)' }}>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ filter: shadow }}>{DiceIcons[diceType]}</svg>
        <span style={{ fontWeight: 'bold', fontSize: '14px' }}>x{amount}</span>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', background: 'rgba(0,0,0,0.2)', padding: '12px', borderRadius: '10px', border: '1px solid var(--border)' }}>
      
      {/* Выбор количества */}
      <div>
        <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '1px' }}>Количество кубиков</div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {counts.map(c => (
            <button key={c} type="button" onClick={() => setCount(c)}
              style={{
                background: count === c ? 'radial-gradient(circle at 30% 30%, rgba(38, 198, 218, 0.4), rgba(38, 198, 218, 0.1))' : 'var(--panel-2)',
                border: `1px solid ${count === c ? 'var(--accent)' : 'var(--border)'}`, 
                borderRadius: '8px', padding: '6px 8px',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', 
                minWidth: '50px', height: '36px', transition: 'all 0.1s',
                boxShadow: count === c ? 'inset 0 0 8px rgba(38,198,218,0.3), 0 2px 4px rgba(0,0,0,0.3)' : '0 2px 4px rgba(0,0,0,0.2)',
                transform: count === c ? 'translateY(1px)' : 'none'
              }}
            ><DiceStack amount={c} diceType={type} size={22} /></button>
          ))}
        </div>
      </div>

      {/* Выбор типа кубика */}
      <div>
        <div style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '1px' }}>Тип кубика</div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {types.map(t => (
            <button key={t} type="button" onClick={() => setType(t)}
              style={{
                background: type === t ? 'radial-gradient(circle at 30% 30%, rgba(38, 198, 218, 0.4), rgba(38, 198, 218, 0.1))' : 'var(--panel-2)',
                border: `1px solid ${type === t ? 'var(--accent)' : 'var(--border)'}`, 
                borderRadius: '8px', padding: '6px 12px',
                cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', 
                color: type === t ? 'var(--accent)' : 'var(--text)', transition: 'all 0.1s',
                boxShadow: type === t ? 'inset 0 0 8px rgba(38,198,218,0.3), 0 2px 4px rgba(0,0,0,0.3)' : '0 2px 4px rgba(0,0,0,0.2)',
                transform: type === t ? 'translateY(1px)' : 'none'
              }}
            >
              <svg width={18} height={18} viewBox="0 0 24 24" style={{ color: type === t ? 'var(--accent)' : 'var(--muted)', filter: 'drop-shadow(1px 2px 2px rgba(0,0,0,0.5))' }}>{DiceIcons[t]}</svg>
              <span style={{ fontSize: '13px', fontWeight: 'bold' }}>d{t}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}