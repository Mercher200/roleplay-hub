// client/src/components/Dice3D.jsx
import React, { useEffect, useState } from 'react';

const DiceIcons = {
  4: <polygon points="12,2 22,20 2,20" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />,
  8: <polygon points="12,2 22,12 12,22 2,12" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />,
  10: <polygon points="12,2 22,9 18,20 6,20 2,9" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />,
  12: <polygon points="12,2 22,9 18,20 6,20 2,9" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />, 
  20: <polygon points="12,2 22,7 22,17 12,22 2,17 2,7" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
};

const styles = `
  .dice-scene { width: 60px; height: 60px; perspective: 600px; display: inline-flex; align-items: center; justify-content: center; }
  .dice-cube { width: 100%; height: 100%; position: relative; transform-style: preserve-3d; transition: transform 2s cubic-bezier(0.2, 1.5, 0.5, 1); }
  .dice-face { 
    position: absolute; width: 60px; height: 60px; 
    background: #1e293b; /* Непрозрачный фон */
    border: 2px solid var(--accent); display: flex; align-items: center; justify-content: center; 
    font-size: 24px; font-weight: bold; color: var(--accent); 
    box-shadow: inset 0 0 15px rgba(38,198,218,0.3);
    backface-visibility: hidden; 
  }
  .face-1 { transform: rotateY(0deg) translateZ(30px); }
  .face-2 { transform: rotateY(90deg) translateZ(30px); }
  .face-3 { transform: rotateY(180deg) translateZ(30px); }
  .face-4 { transform: rotateY(-90deg) translateZ(30px); }
  .face-5 { transform: rotateX(90deg) translateZ(30px); }
  .face-6 { transform: rotateX(-90deg) translateZ(30px); }
  
  /* 3D-анимация для остальных кубиков */
  .dice-spin { 
    width: 100%; height: 100%; 
    transform-style: preserve-3d; 
    transition: transform 2s cubic-bezier(0.2, 1.5, 0.5, 1); 
    display: flex; align-items: center; justify-content: center;
    filter: drop-shadow(0px 10px 10px rgba(0,0,0,0.8));
  }
  .dice-spin svg { width: 100%; height: 100%; }
`;

export default function Dice3D({ result, type = 6, onRollEnd }) {
  const [rotation, setRotation] = useState({ x: 0, y: 0, z: 0 });
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    const randomTurns = Math.floor(Math.random() * 4 + 4) * 360;
    
    if (type === 6) {
      // Для D6 - кубическая анимация
      setRotation({ x: randomTurns, y: randomTurns, z: 0 });
      const timer = setTimeout(() => {
        let targetX = 0, targetY = 0;
        switch (result) {
          case 1: targetX = 0; targetY = 0; break;
          case 2: targetX = 0; targetY = -90; break;
          case 3: targetX = 0; targetY = -180; break;
          case 4: targetX = 0; targetY = 90; break;
          case 5: targetX = -90; targetY = 0; break;
          case 6: targetX = 90; targetY = 0; break;
        }
        setRotation({ x: targetX, y: targetY, z: 0 });
        if (onRollEnd) onRollEnd();
      }, 2000);
      return () => clearTimeout(timer);
    } else {
      // Для остальных - 3D-вращение сферы/фигуры
      setRotation({ x: randomTurns, y: randomTurns, z: randomTurns });
      const timer = setTimeout(() => {
        setRotation({ x: 360, y: 720, z: 0 }); // Останавливаем лицом к экрану
        setShowResult(true);
        if (onRollEnd) onRollEnd();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [result, type]);

  if (type === 6) {
    return (
      <>
        <style>{styles}</style>
        <div className="dice-scene">
          <div className="dice-cube" style={{ transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)` }}>
            <div className="dice-face face-1">1</div>
            <div className="dice-face face-2">2</div>
            <div className="dice-face face-3">3</div>
            <div className="dice-face face-4">4</div>
            <div className="dice-face face-5">5</div>
            <div className="dice-face face-6">6</div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <style>{styles}</style>
      <div className="dice-scene">
        <div className="dice-spin" style={{ transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg) rotateZ(${rotation.z}deg)` }}>
          {showResult ? (
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width={60} height={60} viewBox="0 0 24 24" style={{ position: 'absolute', color: 'var(--accent)' }}>
                {DiceIcons[type] || DiceIcons[6]}
              </svg>
              <span style={{ position: 'relative', zIndex: 2, fontSize: '20px', fontWeight: 'bold', color: '#fff' }}>{result}</span>
            </div>
          ) : (
            <svg width={60} height={60} viewBox="0 0 24 24" style={{ color: 'var(--accent)' }}>
              {DiceIcons[type] || DiceIcons[6]}
            </svg>
          )}
        </div>
      </div>
    </>
  );
}