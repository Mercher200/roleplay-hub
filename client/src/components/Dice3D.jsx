// client/src/components/Dice3D.jsx
// Thin adapter around react-3d-dice. The server remains authoritative for results.
import { useEffect, useState } from 'react';
import DiceRenderer from 'react-3d-dice';

const SUPPORTED_SIDES = new Set([4, 6, 8, 10, 12, 20]);

export default function Dice3D({
  result = 1,
  type = 6,
  size = 128,
  animateKey,
  isRolling = false,
  onRollEnd
}) {
  const sides = SUPPORTED_SIDES.has(Number(type)) ? Number(type) : 6;
  const safeResult = Math.max(1, Math.min(sides, Number(result) || 1));
  const [rollTrigger, setRollTrigger] = useState(0);

  // A unique animateKey starts one animation for each die/message.
  // Old history messages settle immediately without replaying a long roll.
  useEffect(() => {
    setRollTrigger((current) => current + 1);
  }, [animateKey]);

  // The library owns the visual animation. The server still supplies the
  // authoritative result through `results` and controls isRolling.
  useEffect(() => {
    if (!isRolling && onRollEnd) onRollEnd();
  }, [isRolling, onRollEnd]);

  return (
    <div
      className="roleplay-dice-renderer"
      style={{
        width: size,
        height: size,
        minWidth: size,
        minHeight: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flex: '0 0 auto',
        overflow: 'visible',
        filter: 'drop-shadow(0 0 4px rgba(38, 198, 218, 0.55))'
      }}
    >
      <DiceRenderer
        sides={sides}
        color={0x1e293b}
        results={[safeResult]}
        isRolling={Boolean(isRolling)}
        animationMode={isRolling ? 'full' : 'none'}
        rollTrigger={rollTrigger}
        d6Style="numbers"
        height={size}
        className="roleplay-dice-canvas"
        style={{
        width: size,
        height: size,
        background: 'transparent',
        imageRendering: 'auto'
        }}
        emptyText=""
      />
    </div>
  );
}
