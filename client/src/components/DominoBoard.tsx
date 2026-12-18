import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { AnimationSpeed, PlacedTile } from '../types';
import { DominoTile } from './DominoTile';

interface DominoBoardProps {
  board: PlacedTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  selectedTile: string | null;
  canPlayLeft: boolean;
  canPlayRight: boolean;
  isHumanTurn: boolean;
  animSpeed: AnimationSpeed;
  onPlayEnd: (end: 'left' | 'right') => void;
}

const SPEED_DURATION: Record<AnimationSpeed, number> = {
  slow: 0.45,
  normal: 0.28,
  fast: 0.14,
};

export const DominoBoard: React.FC<DominoBoardProps> = ({
  board,
  leftEnd,
  rightEnd,
  selectedTile,
  canPlayLeft,
  canPlayRight,
  isHumanTurn,
  animSpeed,
  onPlayEnd,
}) => {
  const duration = SPEED_DURATION[animSpeed];
  const tileSize = board.length > 15 ? 'xs' : board.length > 9 ? 'sm' : 'md';
  const showEmptyDrop = board.length === 0 && Boolean(selectedTile) && isHumanTurn;

  return (
    <div className="wood-frame rounded-3xl p-2.5 sm:p-4 w-full">
      <div className="felt-surface rounded-2xl min-h-[240px] sm:min-h-[300px] p-4 sm:p-6 flex flex-col justify-between relative overflow-hidden">
        {/* Corner end indicators */}
        <div className="flex items-center justify-between text-xs text-emerald-100/80 mb-3" dir="ltr">
          <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-3 py-1 rounded-full border border-white/10">
            <span className="text-emerald-300 font-semibold">LEFT END:</span>
            <span className="font-mono-ltr font-bold text-amber-300 text-sm">
              {leftEnd !== null ? leftEnd : '—'}
            </span>
          </div>
          <div className="text-emerald-200/70 font-medium hidden sm:block">
            {board.length} {board.length === 1 ? 'قطعة على الطاولة' : 'قطع على الطاولة'}
          </div>
          <div className="flex items-center gap-2 bg-black/30 backdrop-blur-sm px-3 py-1 rounded-full border border-white/10">
            <span className="text-emerald-300 font-semibold">RIGHT END:</span>
            <span className="font-mono-ltr font-bold text-amber-300 text-sm">
              {rightEnd !== null ? rightEnd : '—'}
            </span>
          </div>
        </div>

        {/* Chain area (always LTR so left end stays left and right end stays right) */}
        <div
          dir="ltr"
          className="flex-1 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 py-4"
        >
          {board.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-3 text-center py-6">
              {showEmptyDrop ? (
                <motion.button
                  type="button"
                  onClick={() => onPlayEnd('left')}
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  whileHover={{ scale: 1.05 }}
                  className="px-6 py-4 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-400/20 text-amber-100 font-bold flex items-center gap-2 shadow-lg cursor-pointer"
                >
                  <Sparkles className="w-5 h-5 text-amber-300" />
                  <span>اضغط هنا لوضع {selectedTile} في بداية الطاولة</span>
                </motion.button>
              ) : (
                <div className="text-emerald-100/55 text-sm sm:text-base border border-dashed border-emerald-200/25 rounded-2xl px-6 py-5 bg-black/15">
                  الطاولة فاضية — في انتظار أول قطعة
                </div>
              )}
            </div>
          )}

          {board.length > 0 && canPlayLeft && (
            <motion.button
              type="button"
              onClick={() => onPlayEnd('left')}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: [1, 1.07, 1], opacity: 1 }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="h-14 px-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-400/25 text-amber-100 font-bold text-xs flex flex-col items-center justify-center gap-1 hover:bg-amber-400/35 cursor-pointer shadow-lg"
            >
              <ArrowLeft className="w-4 h-4 text-amber-300" />
              <span>شمال ({leftEnd})</span>
            </motion.button>
          )}

          <AnimatePresence initial={false}>
            {board.map((tile) => (
              <motion.div
                key={tile.id}
                layout
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24, duration }}
                className="flex items-center"
              >
                <DominoTile
                  left={tile.left}
                  right={tile.right}
                  orientation={tile.isDouble ? 'vertical' : 'horizontal'}
                  size={tileSize}
                  highlightOwner={tile.playedBy}
                  duration={duration}
                />
              </motion.div>
            ))}
          </AnimatePresence>

          {board.length > 0 && canPlayRight && (
            <motion.button
              type="button"
              onClick={() => onPlayEnd('right')}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: [1, 1.07, 1], opacity: 1 }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="h-14 px-3 rounded-xl border-2 border-dashed border-amber-300 bg-amber-400/25 text-amber-100 font-bold text-xs flex flex-col items-center justify-center gap-1 hover:bg-amber-400/35 cursor-pointer shadow-lg"
            >
              <ArrowRight className="w-4 h-4 text-amber-300" />
              <span>يمين ({rightEnd})</span>
            </motion.button>
          )}
        </div>

        {/* Bottom hint */}
        <div className="text-center text-xs text-emerald-100/70">
          {isHumanTurn
            ? selectedTile
              ? canPlayLeft || canPlayRight || board.length === 0
                ? 'اختر الطرف المضيء على الطاولة لوضع القطعة'
                : 'هذه القطعة لا تطابق أياً من الطرفين'
              : 'اختر قطعة مضيئة من يدك للعب'
            : 'انتظر حركة الخصم عبر الـ API...'}
        </div>
      </div>
    </div>
  );
};
