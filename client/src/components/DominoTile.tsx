import React from 'react';
import { motion } from 'framer-motion';

interface DominoTileProps {
  left: number;
  right: number;
  orientation?: 'vertical' | 'horizontal';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  faceDown?: boolean;
  selected?: boolean;
  playable?: boolean;
  disabled?: boolean;
  highlightOwner?: 'human' | 'agent';
  onClick?: () => void;
  layoutId?: string;
  duration?: number;
}

const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [26, 26],
    [74, 74],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [26, 26],
    [74, 26],
    [26, 74],
    [74, 74],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [26, 22],
    [74, 22],
    [26, 50],
    [74, 50],
    [26, 78],
    [74, 78],
  ],
};

const PIP_COLORS: Record<number, string> = {
  0: '#1e293b',
  1: '#b91c1c',
  2: '#1d4ed8',
  3: '#15803d',
  4: '#7e22ce',
  5: '#c2410c',
  6: '#0f172a',
};

const SIZE_MAP = {
  xs: { w: 28, h: 52, pip: 4.5 },
  sm: { w: 34, h: 64, pip: 5.5 },
  md: { w: 42, h: 80, pip: 6.8 },
  lg: { w: 50, h: 96, pip: 8 },
};

function PipHalf({ value, pipSize }: { value: number; pipSize: number }) {
  const coords = PIP_POSITIONS[value] ?? [];
  const color = PIP_COLORS[value] ?? '#0f172a';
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
            boxShadow: 'inset 0 1px 1px rgba(0,0,0,0.45)',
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
  const width = isHorizontal ? dims.h : dims.w;
  const height = isHorizontal ? dims.w : dims.h;

  if (faceDown) {
    return (
      <div
        style={{ width, height }}
        className="rounded-lg bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 border border-amber-500/35 shadow-[0_6px_14px_rgba(0,0,0,0.55),inset_0_1px_1px_rgba(255,255,255,0.12)] flex items-center justify-center shrink-0"
      >
        <div className="w-3/5 h-3/5 rounded border border-amber-400/20 bg-amber-500/5 flex items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-amber-400/40" />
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
      initial={{ scale: 0.72, opacity: 0, y: -12 }}
      animate={{
        scale: selected ? 1.08 : 1,
        opacity: disabled && !playable ? 0.58 : 1,
        y: selected ? -12 : 0,
      }}
      whileHover={interactive ? { y: selected ? -14 : -6, scale: selected ? 1.09 : 1.04 } : undefined}
      whileTap={interactive ? { scale: 0.96 } : undefined}
      transition={{ type: 'spring', stiffness: 360, damping: 24, duration }}
      style={{ width, height }}
      className={[
        'relative rounded-lg shrink-0 select-none flex',
        isHorizontal ? 'flex-row' : 'flex-col',
        'bg-gradient-to-br from-[#fffdf7] via-[#f7f1e3] to-[#e6dcc8]',
        'shadow-[0_6px_14px_rgba(0,0,0,0.48),0_2px_0_#c2b59b,inset_0_1px_2px_rgba(255,255,255,0.95)]',
        'border',
        selected
          ? 'border-amber-400 ring-3 ring-amber-400/70 shadow-[0_12px_24px_rgba(251,191,36,0.45)]'
          : playable
            ? 'border-emerald-400/90 ring-2 ring-emerald-400/45 cursor-pointer'
            : highlightOwner === 'agent'
              ? 'border-sky-400/60'
              : 'border-[#cbbda2]',
        interactive ? 'cursor-pointer' : 'cursor-default',
      ].join(' ')}
      title={`${left}-${right}`}
    >
      <div className="flex-1 flex items-center justify-center p-0.5">
        <PipHalf value={left} pipSize={dims.pip} />
      </div>

      <div
        className={[
          'bg-slate-400/70 shrink-0',
          isHorizontal ? 'w-[1.5px] h-4/5 my-auto' : 'h-[1.5px] w-4/5 mx-auto',
        ].join(' ')}
      />

      <div className="flex-1 flex items-center justify-center p-0.5">
        <PipHalf value={right} pipSize={dims.pip} />
      </div>
    </motion.button>
  );
};
