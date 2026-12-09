
import React from 'react';

// 3D-иконки кубиков
const DiceIcons = {
  4: (
    <g>
      <polygon points="12,2 22,20 2,20" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="1" />
      <polygon points="12,2 17,11 12,20 7,11" fill="currentColor" fillOpacity="0.9" stroke="currentColor" strokeWidth="1" />
    </g>
  ),
  6: (
    <g>
      <polygon points="2,7 12,2 22,7 12,12" fill="currentColor" fillOpacity="0.9" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      <polygon points="2,7 12,12 12,22 2,17" fill="currentColor" fillOpacity="0.5" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
      <polygon points="12,12 22,7 22,17 12,22" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1" strokeLinejoin="round" />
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

export default function DiceSelector({
  count,
  setCount,
  type,
  setType,
  compact = false
}) {
  const types = [4, 6, 8, 10, 12, 20];
  const counts = [1, 2, 3, 4, 5, 6];

  const DiceStack = ({ amount, diceType, size = 20 }) => {
    const shadow = 'drop-shadow(1px 2px 2px rgba(0,0,0,0.4))';

    if (amount === 1) {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24"
          style={{ color: 'var(--accent)', filter: shadow }}>
          {DiceIcons[diceType]}
        </svg>
      );
    }

    if (amount === 2) {
      return (
        <div style={{ position: 'relative', width: size + 6, height: size }}>
          <svg width={size} height={size} viewBox="0 0 24 24"
            style={{ position: 'absolute', left: 0, top: 4, color: 'var(--accent)', opacity: 0.5, filter: shadow }}>
            {DiceIcons[diceType]}
          </svg>
          <svg width={size} height={size} viewBox="0 0 24 24"
            style={{ position: 'absolute', left: 6, top: 0, color: 'var(--accent)', filter: shadow }}>
            {DiceIcons[diceType]}
          </svg>
        </div>
      );
    }

    if (amount === 3) {
      return (
        <div style={{ position: 'relative', width: size + 12, height: size }}>
          <svg width={size} height={size} viewBox="0 0 24 24"
            style={{ position: 'absolute', left: 0, top: 4, color: 'var(--accent)', opacity: 0.3, filter: shadow }}>
            {DiceIcons[diceType]}
          </svg>
          <svg width={size} height={size} viewBox="0 0 24 24"
            style={{ position: 'absolute', left: 6, top: 2, color: 'var(--accent)', opacity: 0.6, filter: shadow }}>
            {DiceIcons[diceType]}
          </svg>
          <svg width={size} height={size} viewBox="0 0 24 24"
            style={{ position: 'absolute', left: 12, top: 0, color: 'var(--accent)', filter: shadow }}>
            {DiceIcons[diceType]}
          </svg>
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--accent)' }}>
        <svg width={size} height={size} viewBox="0 0 24 24" style={{ filter: shadow }}>
          {DiceIcons[diceType]}
        </svg>
        <span style={{ fontWeight: 'bold', fontSize: compact ? '12px' : '14px' }}>
          x{amount}
        </span>
      </div>
    );
  };

  const buttonStyle = (selected) => ({
    background: selected
      ? 'rgba(38, 198, 218, 0.13)'
      : 'var(--panel-2)',
    border: `1px solid ${selected ? 'var(--accent)' : 'var(--border)'}`,
    borderRadius: compact ? '6px' : '8px',
    padding: compact ? '4px 7px' : '6px 8px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: compact ? '42px' : '50px',
    height: compact ? '30px' : '36px',
    transition: 'all 0.15s',
    boxShadow: selected
      ? '0 0 5px rgba(38,198,218,0.15)'
      : 'none'
  });

  const labelStyle = {
    fontSize: compact ? '10px' : '12px',
    color: 'var(--muted)',
    marginBottom: compact ? '4px' : '6px',
    textTransform: 'uppercase',
    letterSpacing: compact ? '0.5px' : '1px'
  };

  return (
    <div
      className={compact ? 'dice-selector dice-selector-compact' : 'dice-selector'}
      style={{
        display: 'flex',
        flexDirection: compact ? 'row' : 'column',
        alignItems: compact ? 'center' : 'stretch',
        flexWrap: compact ? 'wrap' : 'nowrap',
        gap: compact ? '8px 14px' : '12px',
        background: 'rgba(0,0,0,0.12)',
        padding: compact ? '5px 7px' : '12px',
        borderRadius: '10px',
        border: '1px solid var(--border)'
      }}
    >   

    {/* Тип кубика */}
      <div className={compact ? 'dice-selector-group dice-selector-group-compact' : 'dice-selector-group'}>
        <div style={labelStyle}>
          Тип кубика
        </div>

        <div className={compact ? 'dice-selector-options dice-selector-options-compact' : 'dice-selector-options'} style={{ display: 'flex', gap: compact ? '3px' : '6px', flexWrap: 'wrap' }}>
          {types.map(t => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              aria-label={`Кубик d${t}`}
              aria-pressed={type === t}
              style={{
                ...buttonStyle(type === t),
                padding: compact ? '4px 7px' : '6px 12px',
                gap: compact ? '4px' : '6px',
                color: type === t ? 'var(--accent)' : 'var(--text)'
              }}
            >
              <svg
                width={compact ? 15 : 18}
                height={compact ? 15 : 18}
                viewBox="0 0 24 24"
                style={{
                  color: type === t ? 'var(--accent)' : 'var(--muted)',
                  filter: 'drop-shadow(1px 2px 2px rgba(0,0,0,0.4))'
                }}
              >
                {DiceIcons[t]}
              </svg>

              <span style={{
                fontSize: compact ? '11px' : '13px',
                fontWeight: 'bold'
              }}>
                d{t}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Количество кубиков */}
      <div className={compact ? 'dice-selector-group dice-selector-group-compact' : 'dice-selector-group'}>
        <div style={labelStyle}>
          Количество кубиков
        </div>

        <div className={compact ? 'dice-selector-options dice-selector-options-compact' : 'dice-selector-options'} style={{ display: 'flex', gap: compact ? '3px' : '6px', flexWrap: 'wrap' }}>
          {counts.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => setCount(c)}
              aria-label={`${c} кубиков`}
              aria-pressed={count === c}
              style={buttonStyle(count === c)}
            >
              <DiceStack
                amount={c}
                diceType={type}
                size={compact ? 18 : 22}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
