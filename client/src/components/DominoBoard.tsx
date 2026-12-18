import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, ArrowDown, Sparkles } from 'lucide-react';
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

const LONG = 84;
const SHORT = 42;
const PIP = 6.8;
const GAP = 3;
const MAX_ROW_TILES = 8;

interface PositionedTile {
  tile: PlacedTile;
  cx: number;
  cy: number;
  w: number;
  h: number;
  orientation: 'horizontal' | 'vertical';
  displayLeft: number;
  displayRight: number;
}

interface DropPoint {
  cx: number;
  cy: number;
  w: number;
  h: number;
  direction: 'left' | 'right' | 'down';
}

function computeSnakeLayout(board: PlacedTile[]): {
  items: PositionedTile[];
  leftDrop: DropPoint | null;
  rightDrop: DropPoint | null;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
} {
  if (board.length === 0) {
    return {
      items: [],
      leftDrop: null,
      rightDrop: null,
      bounds: { minX: 0, maxX: 0, minY: 0, maxY: 0 },
    };
  }

  const items: PositionedTile[] = [];
  let dir: 1 | -1 = 1; // 1 = left-to-right, -1 = right-to-left
  let edgeX = 0;
  let rowCenterY = 0;
  let rowCount = 0;

  for (let i = 0; i < board.length; i += 1) {
    const tile = board[i];
    const shouldTurnDown = rowCount >= MAX_ROW_TILES && i > 0;

    if (shouldTurnDown) {
      const prev = items[items.length - 1];
      const prevOuterEdge = edgeX - dir * GAP;
      const cx = prevOuterEdge - dir * (SHORT / 2);
      const connectorTop = prev.cy + prev.h / 2 + GAP;
      const cy = connectorTop + LONG / 2;

      items.push({
        tile,
        cx,
        cy,
        w: SHORT,
        h: LONG,
        orientation: 'vertical',
        // Top half connects to previous row end; bottom half connects to next row
        displayLeft: tile.left,
        displayRight: tile.right,
      });

      const connectorBottom = connectorTop + LONG;
      rowCenterY = connectorBottom - SHORT / 2;
      dir = dir === 1 ? -1 : 1;
      edgeX = cx + dir * (SHORT / 2 + GAP);
      rowCount = 0;
      continue;
    }

    const orientation: 'horizontal' | 'vertical' = tile.isDouble
      ? 'vertical'
      : 'horizontal';
    const w = orientation === 'horizontal' ? LONG : SHORT;
    const h = orientation === 'horizontal' ? SHORT : LONG;
    const cx = edgeX + dir * (w / 2);
    const cy = rowCenterY;

    // Reverse visual halves on RTL rows so adjacent pips meet edge-to-edge
    const displayLeft =
      orientation === 'horizontal' && dir === -1 ? tile.right : tile.left;
    const displayRight =
      orientation === 'horizontal' && dir === -1 ? tile.left : tile.right;

    items.push({
      tile,
      cx,
      cy,
      w,
      h,
      orientation,
      displayLeft,
      displayRight,
    });

    edgeX += dir * (w + GAP);
    rowCount += 1;
  }

  const first = items[0];
  const leftDrop: DropPoint = {
    cx: first.cx - first.w / 2 - GAP - 34,
    cy: first.cy,
    w: 62,
    h: 44,
    direction: 'left',
  };

  const last = items[items.length - 1];
  const rightDrop: DropPoint =
    rowCount >= MAX_ROW_TILES
      ? {
          cx: last.cx + last.w / 2 - SHORT / 2,
          cy: last.cy + last.h / 2 + GAP + 26,
          w: 64,
          h: 44,
          direction: 'down',
        }
      : {
          cx: edgeX + dir * 31,
          cy: rowCenterY,
          w: 62,
          h: 44,
          direction: dir === 1 ? 'right' : 'left',
        };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const item of items) {
    minX = Math.min(minX, item.cx - item.w / 2);
    maxX = Math.max(maxX, item.cx + item.w / 2);
    minY = Math.min(minY, item.cy - item.h / 2);
    maxY = Math.max(maxY, item.cy + item.h / 2);
  }

  // Include space for drop points so buttons never clip when active
  minX = Math.min(minX, leftDrop.cx - leftDrop.w / 2, rightDrop.cx - rightDrop.w / 2);
  maxX = Math.max(maxX, leftDrop.cx + leftDrop.w / 2, rightDrop.cx + rightDrop.w / 2);
  minY = Math.min(minY, leftDrop.cy - leftDrop.h / 2, rightDrop.cy - rightDrop.h / 2);
  maxY = Math.max(maxY, leftDrop.cy + leftDrop.h / 2, rightDrop.cy + rightDrop.h / 2);

  return {
    items,
    leftDrop,
    rightDrop,
    bounds: { minX, maxX, minY, maxY },
  };
}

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState({ width: 760, height: 280 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      setBoxSize({
        width: el.clientWidth,
        height: el.clientHeight,
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(() => computeSnakeLayout(board), [board]);
  const contentWidth = Math.max(1, layout.bounds.maxX - layout.bounds.minX + 36);
  const contentHeight = Math.max(1, layout.bounds.maxY - layout.bounds.minY + 36);

  const scale = useMemo(() => {
    if (board.length === 0) return 1;
    const fitW = (boxSize.width - 16) / contentWidth;
    const fitH = (boxSize.height - 12) / contentHeight;
    return Math.min(1, Math.max(0.3, Math.min(fitW, fitH)));
  }, [board.length, boxSize.width, boxSize.height, contentWidth, contentHeight]);

  const showEmptyDrop = board.length === 0 && Boolean(selectedTile) && isHumanTurn;

  return (
    <div className="wood-frame rounded-3xl p-2.5 sm:p-4 w-full">
      <div className="felt-surface rounded-2xl min-h-[270px] sm:min-h-[340px] p-3 sm:p-5 flex flex-col justify-between relative overflow-hidden">
        {/* Top corner end indicators */}
        <div className="flex items-center justify-between text-xs text-amber-100/85 mb-2" dir="ltr">
          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-sm px-3 py-1 rounded-full border border-[#c89b54]/35">
            <span className="text-amber-300/90 font-semibold">LEFT:</span>
            <span className="font-mono-ltr font-bold text-amber-300 text-sm">
              {leftEnd !== null ? leftEnd : '—'}
            </span>
          </div>
          <div className="text-amber-100/70 font-semibold hidden sm:block">
            {board.length} {board.length === 1 ? 'حجر على الطاولة' : 'حجر على الطاولة'}
          </div>
          <div className="flex items-center gap-2 bg-black/40 backdrop-blur-sm px-3 py-1 rounded-full border border-[#c89b54]/35">
            <span className="text-amber-300/90 font-semibold">RIGHT:</span>
            <span className="font-mono-ltr font-bold text-amber-300 text-sm">
              {rightEnd !== null ? rightEnd : '—'}
            </span>
          </div>
        </div>

        {/* Auto-scaling connected 2D snake canvas */}
        <div
          ref={containerRef}
          dir="ltr"
          className="flex-1 w-full min-h-[200px] sm:min-h-[250px] flex items-center justify-center relative overflow-hidden"
        >
          {board.length === 0 ? (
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
                  <span>اضغط هنا لنزول {selectedTile} على الطاولة</span>
                </motion.button>
              ) : (
                <div className="text-amber-100/60 text-sm sm:text-base border border-dashed border-[#c89b54]/35 rounded-2xl px-6 py-5 bg-black/20">
                  طاولة القهوة جاهزة — في انتظار أول حجر
                </div>
              )}
            </div>
          ) : (
            <motion.div
              animate={{ scale }}
              transition={{ type: 'spring', stiffness: 220, damping: 26 }}
              style={{
                width: contentWidth,
                height: contentHeight,
                transformOrigin: 'center center',
              }}
              className="relative shrink-0"
            >
              <AnimatePresence initial={false}>
                {layout.items.map((item) => {
                  const left = item.cx - item.w / 2 - layout.bounds.minX + 18;
                  const top = item.cy - item.h / 2 - layout.bounds.minY + 18;
                  return (
                    <motion.div
                      key={item.tile.id}
                      initial={{ opacity: 0, scale: 0.65 }}
                      animate={{ opacity: 1, scale: 1, left, top }}
                      transition={{ type: 'spring', stiffness: 320, damping: 24, duration }}
                      style={{ position: 'absolute', width: item.w, height: item.h }}
                    >
                      <DominoTile
                        left={item.displayLeft}
                        right={item.displayRight}
                        orientation={item.orientation}
                        exactWidth={item.w}
                        exactHeight={item.h}
                        exactPipSize={PIP}
                        highlightOwner={item.tile.playedBy}
                        duration={duration}
                      />
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              {canPlayLeft && layout.leftDrop && (
                <motion.button
                  type="button"
                  onClick={() => onPlayEnd('left')}
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: [1, 1.08, 1], opacity: 1 }}
                  transition={{ repeat: Infinity, duration: 1.4 }}
                  style={{
                    position: 'absolute',
                    left: layout.leftDrop.cx - layout.leftDrop.w / 2 - layout.bounds.minX + 18,
                    top: layout.leftDrop.cy - layout.leftDrop.h / 2 - layout.bounds.minY + 18,
                    width: layout.leftDrop.w,
                    height: layout.leftDrop.h,
                  }}
                  className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-400/30 text-amber-100 font-bold text-[11px] flex items-center justify-center gap-1 hover:bg-amber-400/45 cursor-pointer shadow-lg z-10"
                >
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-300" />
                  <span>{leftEnd}</span>
                </motion.button>
              )}

              {canPlayRight && layout.rightDrop && (
                <motion.button
                  type="button"
                  onClick={() => onPlayEnd('right')}
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: [1, 1.08, 1], opacity: 1 }}
                  transition={{ repeat: Infinity, duration: 1.4 }}
                  style={{
                    position: 'absolute',
                    left: layout.rightDrop.cx - layout.rightDrop.w / 2 - layout.bounds.minX + 18,
                    top: layout.rightDrop.cy - layout.rightDrop.h / 2 - layout.bounds.minY + 18,
                    width: layout.rightDrop.w,
                    height: layout.rightDrop.h,
                  }}
                  className="rounded-xl border-2 border-dashed border-amber-300 bg-amber-400/30 text-amber-100 font-bold text-[11px] flex items-center justify-center gap-1 hover:bg-amber-400/45 cursor-pointer shadow-lg z-10"
                >
                  {layout.rightDrop.direction === 'down' ? (
                    <ArrowDown className="w-3.5 h-3.5 text-amber-300" />
                  ) : layout.rightDrop.direction === 'left' ? (
                    <ArrowLeft className="w-3.5 h-3.5 text-amber-300" />
                  ) : (
                    <ArrowRight className="w-3.5 h-3.5 text-amber-300" />
                  )}
                  <span>{rightEnd}</span>
                </motion.button>
              )}
            </motion.div>
          )}
        </div>

        {/* Bottom hint */}
        <div className="text-center text-xs text-amber-100/70 mt-1">
          {isHumanTurn
            ? selectedTile
              ? canPlayLeft || canPlayRight || board.length === 0
                ? 'اختر الطرف المضيء على الطاولة لوضع الحجر'
                : 'هذا الحجر لا يطابق أياً من الطرفين'
              : 'اختر حجراً مضيئاً من يدك للعب'
            : 'انتظر حركة الخصم عبر الـ API...'}
        </div>
      </div>
    </div>
  );
};
