import React from 'react';
import { motion } from 'framer-motion';

interface DominoTileProps {
  left: number;
  right: number;
  orientation?: 'vertical' | 'horizontal';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  exactWidth?: number;
  exactHeight?: number;
  exactPipSize?: number;
  faceDown?: boolean;
  selected?: boolean;
  playable?: boolean;
  disabled?: boolean;
  highlightOwner?: 'human' | 'agent';
  onClick?: () => void;
  duration?: number;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [25, 25],
    [75, 75],
  ],
  3: [
    [25, 25],
    [50, 50],
    [75, 75],
  ],
  4: [
    [25, 25],
    [75, 25],
    [25, 75],
    [75, 75],
  ],
  5: [
    [25, 25],
    [75, 25],
    [50, 50],
    [25, 75],
    [75, 75],
  ],
  6: [
    [25, 22],
    [75, 22],
    [25, 50],
    [75, 50],
    [25, 78],
    [75, 78],
  ],
};

const SIZE_MAP = {
  xs: { w: 28, h: 52, pip: 4.5 },
  sm: { w: 34, h: 64, pip: 5.5 },
  md: { w: 42, h: 84, pip: 6.8 },
  lg: { w: 50, h: 98, pip: 8 },
};

function PipHalf({ value, pipSize }: { value: number; pipSize: number }) {
  const coords = PIP_POSITIONS[value] ?? [];
  const color = value === 1 ? '#7f1d1d' : '#111827';
  return (
    <div className="relative w-full h-full">
      {coords.map(([x, y], idx) => (
        <span
          key={idx}
          style={{
            width: pipSize,
            height: pipSize,
            left: `${x}%`,
            top: `${y}%`,
            backgroundColor: color,
            transform: 'translate(-50%, -50%)',
            boxShadow:
              'inset 0 1px 1.5px rgba(0,0,0,0.75), 0 0.5px 0 rgba(255,255,255,0.65)',
          }}
          className="absolute rounded-full"
        />
      ))}
    </div>
  );
}

export const DominoTile: React.FC<DominoTileProps> = ({
  left,
  right,
  orientation = 'vertical',
  size = 'md',
  exactWidth,
  exactHeight,
  exactPipSize,
  faceDown = false,
  selected = false,
  playable = false,
  disabled = false,
  highlightOwner,
  onClick,
  duration = 0.28,
}) => {
  const dims = SIZE_MAP[size];
  const isHorizontal = orientation === 'horizontal';
  const width = exactWidth ?? (isHorizontal ? dims.h : dims.w);
  const height = exactHeight ?? (isHorizontal ? dims.w : dims.h);
  const pipSize = exactPipSize ?? dims.pip;

  if (faceDown) {
    return (
      <div
        style={{ width, height }}
        className="egyptian-tile-back rounded-lg border border-[#c89b54]/50 shadow-[0_5px_12px_rgba(0,0,0,0.6),0_2px_0_#100704,inset_0_1px_1px_rgba(255,220,160,0.18)] flex items-center justify-center shrink-0"
      >
        <div className="w-3/5 h-3/5 rounded border border-[#c89b54]/35 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rotate-45 border border-[#c89b54]/60 bg-[#c89b54]/20" />
        </div>
      </div>
    );
  }

  const interactive = Boolean(onClick) && !disabled;

  return (
    <motion.button
      type="button"
      onClick={interactive ? onClick : undefined}
      disabled={!interactive}
      initial={{ scale: 0.72, opacity: 0 }}
      animate={{
        scale: selected ? 1.08 : 1,
        opacity: disabled && !playable ? 0.58 : 1,
        y: selected ? -12 : 0,
      }}
      whileHover={
        interactive ? { y: selected ? -14 : -6, scale: selected ? 1.09 : 1.04 } : undefined
      }
      whileTap={interactive ? { scale: 0.96 } : undefined}
      transition={{ type: 'spring', stiffness: 360, damping: 24, duration }}
      style={{ width, height }}
      className={[
        'relative rounded-lg shrink-0 select-none flex',
        isHorizontal ? 'flex-row' : 'flex-col',
        'bg-gradient-to-br from-[#fdfaf2] via-[#f4ebd8] to-[#e4d5b7]',
        'shadow-[0_5px_12px_rgba(0,0,0,0.5),0_3px_0_#b8a684,inset_0_1px_2px_rgba(255,255,255,0.95)]',
        'border',
        selected
          ? 'border-amber-400 ring-3 ring-amber-400/70 shadow-[0_12px_24px_rgba(251,191,36,0.45)]'
          : playable
            ? 'border-emerald-400/90 ring-2 ring-emerald-400/50 cursor-pointer'
            : highlightOwner === 'agent'
              ? 'border-[#c89b54]/80'
              : 'border-[#c8b89a]',
        interactive ? 'cursor-pointer' : 'cursor-default',
      ].join(' ')}
      title={`${left}-${right}`}
    >
      <div className="flex-1 flex items-center justify-center p-0.5">
        <PipHalf value={left} pipSize={pipSize} />
      </div>

      {/* Classic Egyptian divider line with center brass pin */}
      <div
        className={[
          'relative flex items-center justify-center shrink-0',
          isHorizontal ? 'w-[2px] h-4/5 my-auto' : 'h-[2px] w-4/5 mx-auto',
          'bg-[#8b7355]/75',
        ].join(' ')}
      >
        <span
          className="absolute w-1.5 h-1.5 rounded-full bg-gradient-to-br from-[#fde68a] via-[#d97706] to-[#78350f] shadow-[0_0.5px_1px_rgba(0,0,0,0.6)]"
        />
      </div>

      <div className="flex-1 flex items-center justify-center p-0.5">
        <PipHalf value={right} pipSize={pipSize} />
      </div>
    </motion.button>
  );
};
