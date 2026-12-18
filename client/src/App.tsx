import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  History,
  Layers,
  PlusCircle,
  RefreshCw,
  Settings,
  SkipForward,
  Trophy,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DominoBoard } from './components/DominoBoard';
import { DominoTile } from './components/DominoTile';
import { MatchLogDrawer } from './components/MatchLogDrawer';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SetupModal } from './components/SetupModal';
import { soundFX } from './sound';
import { AnimationSpeed, GameSettings, HumanGameState } from './types';

function parseTileNums(tileStr: string): [number, number] {
  const [a, b] = tileStr.split('-').map(Number);
  return [a, b];
}

export function App() {
  const [state, setState] = useState<HumanGameState | null>(null);
  const [connected, setConnected] = useState(false);
  const [selectedTile, setSelectedTile] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [animSpeed, setAnimSpeed] = useState<AnimationSpeed>('normal');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const prevBoardLen = useRef<number>(0);
  const prevStatus = useRef<string | null>(null);

  useEffect(() => {
    soundFX.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const es = new EventSource('/events');
    es.onopen = () => setConnected(true);
    es.onmessage = (event) => {
      try {
        const next: HumanGameState = JSON.parse(event.data);
        setConnected(true);
        setState(next);
      } catch {
        // ignore parse failure
      }
    };
    es.onerror = () => {
      setConnected(false);
    };
    return () => es.close();
  }, []);

  useEffect(() => {
    if (!state) return;
    if (state.board.length > prevBoardLen.current) {
      soundFX.playClack();
    }
    prevBoardLen.current = state.board.length;

    if (
      prevStatus.current === 'playing' &&
      (state.status === 'round_over' || state.status === 'match_over')
    ) {
      soundFX.playWin();
    }
    prevStatus.current = state.status;

    if (state.turn !== 'human' || state.status !== 'playing') {
      setSelectedTile(null);
    }
  }, [state]);

  const playableSet = useMemo(() => {
    const set = new Set<string>();
    if (!state || state.turn !== 'human' || state.status !== 'playing') return set;
    for (const m of state.legalMoves) {
      if (m.type === 'play' && m.tile) {
        set.add(m.tile);
      }
    }
    return set;
  }, [state]);

  const selectedLegalEnds = useMemo(() => {
    if (!state || !selectedTile) return { left: false, right: false };
    const moves = state.legalMoves.filter(
      (m) => m.type === 'play' && m.tile === selectedTile,
    );
    return {
      left: moves.some((m) => m.end === 'left'),
      right: moves.some((m) => m.end === 'right'),
    };
  }, [state, selectedTile]);

  const showError = (msg: string) => {
    soundFX.playError();
    setErrorBanner(msg);
    setTimeout(() => setErrorBanner(null), 3500);
  };

  const handleSetup = async (nextSettings: GameSettings) => {
    const res = await fetch('/api/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextSettings),
    });
    const data = await res.json();
    setState(data);
  };

  const handleUpdateSettings = async (
    next: Partial<GameSettings> & { resetMatch?: boolean },
  ) => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    const data = await res.json();
    setState(data);
  };

  const submitHumanMove = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/human/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showError(data.error || 'حركة غير صالحة');
      return;
    }
    setSelectedTile(null);
    if (payload.action === 'draw') {
      soundFX.playDraw();
    }
  };

  const handleTileClick = async (tileStr: string) => {
    if (!state || state.turn !== 'human' || state.status !== 'playing') return;
    const matchingMoves = state.legalMoves.filter(
      (m) => m.type === 'play' && m.tile === tileStr,
    );
    if (matchingMoves.length === 0) {
      showError(`القطعة ${tileStr} لا تنفع على أي طرف حالياً.`);
      return;
    }
    if (state.board.length === 0 || matchingMoves.length === 1) {
      await submitHumanMove({ tile: tileStr, end: matchingMoves[0].end });
      return;
    }
    setSelectedTile((prev) => (prev === tileStr ? null : tileStr));
  };

  const handleNextRound = async () => {
    const res = await fetch('/api/next-round', { method: 'POST' });
    const data = await res.json();
    setState(data);
  };

  const handleRematch = async () => {
    const res = await fetch('/api/rematch', { method: 'POST' });
    const data = await res.json();
    setState(data);
    setSelectedTile(null);
  };

  const handleTestAgentCmd = async (cmd: string) => {
    const res = await fetch('/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cmd }),
    });
    return res.json();
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-300 text-lg">
        جاري الاتصال بطاولة اللعب...
      </div>
    );
  }

  const isHumanTurn = state.status === 'playing' && state.turn === 'human';
  const canDraw = isHumanTurn && state.legalMoves.some((m) => m.type === 'draw');
  const canPass = isHumanTurn && state.legalMoves.some((m) => m.type === 'pass');

  return (
    <div className="min-h-screen flex flex-col justify-between p-3 sm:p-5 max-w-6xl mx-auto gap-3">
      {state.setupRequired && (
        <SetupModal initialSettings={state.settings} onStart={handleSetup} />
      )}

      {/* Top HUD */}
      <header className="bg-slate-900/85 backdrop-blur-md border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-amber-500/15 border border-amber-400/30 rounded-xl px-3 py-1.5">
            <User className="w-4 h-4 text-amber-300" />
            <span className="font-bold text-sm text-white">{state.settings.humanName}</span>
            <span className="font-mono-ltr font-extrabold text-amber-300 text-base">
              {state.scores.human}
            </span>
          </div>

          <span className="text-slate-500 font-bold text-xs">VS</span>

          <div className="flex items-center gap-2 bg-sky-500/15 border border-sky-400/30 rounded-xl px-3 py-1.5">
            <Bot className="w-4 h-4 text-sky-300" />
            <span className="font-bold text-sm text-white">{state.settings.agentName}</span>
            <span className="font-mono-ltr font-extrabold text-sky-300 text-base">
              {state.scores.agent}
            </span>
          </div>
        </div>

        {/* Center Status Pill */}
        <div className="flex items-center gap-2.5 text-xs sm:text-sm">
          <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-300 font-semibold">
            جولة {state.round}
            {state.settings.targetScore > 0 ? ` · الهدف ${state.settings.targetScore}` : ' · جولة واحدة'}
          </span>

          <span
            className={[
              'px-3 py-1 rounded-full font-bold flex items-center gap-1.5',
              state.status !== 'playing'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                : isHumanTurn
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40 animate-pulse'
                  : 'bg-sky-500/20 text-sky-300 border border-sky-400/40',
            ].join(' ')}
          >
            {state.status === 'playing'
              ? `الدور: ${state.turnName}`
              : 'انتهت الجولة'}
          </span>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <span
            className="p-2 rounded-xl bg-slate-800/80 text-slate-400"
            title={connected ? 'متصل لحظياً' : 'إعادة الاتصال...'}
          >
            {connected ? (
              <Wifi className="w-4 h-4 text-emerald-400" />
            ) : (
              <WifiOff className="w-4 h-4 text-rose-400" />
            )}
          </span>

          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-4 h-4 text-emerald-400" />
            <span className="hidden sm:inline">السجل ({state.log.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">التحكم والـ API</span>
          </button>
        </div>
      </header>

      {/* Opponent Hand & Boneyard */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
            <Bot className="w-4 h-4" />
            <span>يد {state.settings.agentName} ({state.agentTileCount}):</span>
          </span>
          <div className="flex items-center gap-1 overflow-x-auto py-1">
            {state.agentHand
              ? state.agentHand.map((t, idx) => {
                  const [l, r] = parseTileNums(t);
                  return (
                    <DominoTile
                      key={`${t}-${idx}`}
                      left={l}
                      right={r}
                      size="xs"
                      highlightOwner="agent"
                    />
                  );
                })
              : Array.from({ length: state.agentTileCount }).map((_, idx) => (
                  <DominoTile key={idx} left={0} right={0} size="xs" faceDown />
                ))}
          </div>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
          <Layers className="w-4 h-4 text-amber-400" />
          <span className="text-slate-300">الكومة:</span>
          <span className="font-mono-ltr font-bold text-amber-300">
            {state.boneyardCount}
          </span>
          <span className="text-slate-500">·</span>
          <span className="text-slate-400">
            {state.settings.mode === 'draw' ? 'سحب' : 'باص مباشر'}
          </span>
        </div>
      </div>

      {/* Error Toast */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-auto px-4 py-2 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-sm font-semibold"
          >
            {errorBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Board */}
      <main className="flex-1 flex items-center">
        <DominoBoard
          board={state.board}
          leftEnd={state.leftEnd}
          rightEnd={state.rightEnd}
          selectedTile={selectedTile}
          canPlayLeft={selectedLegalEnds.left}
          canPlayRight={selectedLegalEnds.right}
          isHumanTurn={isHumanTurn}
          animSpeed={animSpeed}
          onPlayEnd={(end) => {
            if (selectedTile) {
              void submitHumanMove({ tile: selectedTile, end });
            }
          }}
        />
      </main>

      {/* Human Hand & Controls */}
      <footer className="bg-slate-900/90 backdrop-blur-md border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <User className="w-4 h-4" />
            <span>
              ورق {state.settings.humanName} ({state.hand.length})
            </span>
          </div>

          <div className="flex items-center gap-2">
            {canDraw && (
              <button
                type="button"
                onClick={() => void submitHumanMove({ action: 'draw' })}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
              >
                <PlusCircle className="w-4 h-4" />
                <span>اسحب قطعة من الكومة</span>
              </button>
            )}

            {canPass && (
              <button
                type="button"
                onClick={() => void submitHumanMove({ action: 'pass' })}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                <span>باص (PASS)</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center flex-wrap gap-2.5 sm:gap-3 pt-1">
          {state.hand.map((tileStr, idx) => {
            const [l, r] = parseTileNums(tileStr);
            const isPlayable = playableSet.has(tileStr);
            return (
              <DominoTile
                key={`${tileStr}-${idx}`}
                left={l}
                right={r}
                size="lg"
                playable={isPlayable}
                selected={selectedTile === tileStr}
                disabled={!isHumanTurn || !isPlayable}
                onClick={() => void handleTileClick(tileStr)}
              />
            );
          })}
        </div>
      </footer>

      {/* Round / Match Over Overlay */}
      <AnimatePresence>
        {(state.status === 'round_over' || state.status === 'match_over') &&
          state.roundSummary && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-30 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div
                initial={{ scale: 0.9, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                className="w-full max-w-md rounded-3xl bg-slate-900 border border-amber-400/40 p-6 text-center shadow-2xl space-y-4"
              >
                <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                  <Trophy className="w-8 h-8" />
                </div>

                <h2 className="text-2xl font-extrabold text-white">
                  {state.status === 'match_over'
                    ? `انتهى الماتش! الفائز: ${state.roundSummary.winnerName}`
                    : `انتهت الجولة ${state.roundSummary.round}`}
                </h2>

                <p className="text-sm text-slate-300">
                  {state.roundSummary.winner === 'draw'
                    ? 'تعادل في القفلة بنفس مجموع النقاط.'
                    : `فاز ${state.roundSummary.winnerName} (${
                        state.roundSummary.reason === 'domino' ? 'دومينو' : 'قفلة'
                      }) وحصل على +${state.roundSummary.pointsAwarded} نقطة!`}
                </p>

                <div className="grid grid-cols-2 gap-3 bg-slate-950 rounded-2xl p-3 border border-slate-800 text-sm">
                  <div>
                    <div className="text-slate-400 text-xs">{state.settings.humanName}</div>
                    <div className="font-mono-ltr font-extrabold text-xl text-amber-300">
                      {state.scores.human}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      باقي {state.roundSummary.humanRemainingPips} نقطة
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400 text-xs">{state.settings.agentName}</div>
                    <div className="font-mono-ltr font-extrabold text-xl text-sky-300">
                      {state.scores.agent}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      باقي {state.roundSummary.agentRemainingPips} نقطة
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-2">
                  {state.status === 'round_over' ? (
                    <button
                      type="button"
                      onClick={() => void handleNextRound()}
                      className="flex-1 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer"
                    >
                      الجولة التالية
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void handleRematch()}
                    className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>إعادة اللعب</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* Drawers */}
      <AnimatePresence>
        {settingsOpen && (
          <SettingsDrawer
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            settings={state.settings}
            animSpeed={animSpeed}
            soundEnabled={soundEnabled}
            agentTextPreview={state.agentTextPreview}
            onUpdateSettings={handleUpdateSettings}
            onChangeAnimSpeed={setAnimSpeed}
            onToggleSound={() => setSoundEnabled((v) => !v)}
            onRematch={handleRematch}
            onTestAgentCmd={handleTestAgentCmd}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {logOpen && (
          <MatchLogDrawer
            open={logOpen}
            onClose={() => setLogOpen(false)}
            log={state.log}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
