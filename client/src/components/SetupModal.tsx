import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Bot, Play, Sparkles, User } from 'lucide-react';
import { GameMode, GameSettings, StarterRule } from '../types';

interface SetupModalProps {
  initialSettings: GameSettings;
  onStart: (settings: GameSettings) => Promise<void>;
}

export const SetupModal: React.FC<SetupModalProps> = ({ initialSettings, onStart }) => {
  const [humanName, setHumanName] = useState(
    initialSettings.humanName === 'اللاعب' ? '' : initialSettings.humanName,
  );
  const [agentName, setAgentName] = useState(
    initialSettings.agentName === 'الوكيل' ? '' : initialSettings.agentName,
  );
  const [mode, setMode] = useState<GameMode>(initialSettings.mode);
  const [targetScore, setTargetScore] = useState<number>(initialSettings.targetScore);
  const [starterRule, setStarterRule] = useState<StarterRule>(initialSettings.starterRule);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onStart({
        humanName: humanName.trim() || 'اللاعب',
        agentName: agentName.trim() || 'الوكيل',
        mode,
        targetScore,
        starterRule,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-700/80 shadow-2xl p-6 sm:p-8"
      >
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white">
              إعداد طاولة الدومينو
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              حدد أسماء اللاعبين وقواعد الماتش قبل التوزيع
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                اسمك (اللاعب)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={humanName}
                  onChange={(e) => setHumanName(e.target.value)}
                  placeholder="مثال: عمر"
                  maxLength={32}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                اسم الوكيل الذكي (AI Agent)
              </label>
              <div className="relative">
                <Bot className="w-4 h-4 text-sky-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  placeholder="اكتب اسم الوكيل..."
                  maxLength={32}
                  required
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pr-9 pl-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                نظام اللعب
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as GameMode)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              >
                <option value="draw">سحب من الكومة (Draw)</option>
                <option value="block">باص مباشر بدون سحب (Block)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                نهاية الماتش
              </label>
              <select
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
              >
                <option value={0}>جولة واحدة فقط</option>
                <option value={50}>تراكمي حتى 50 نقطة</option>
                <option value={100}>تراكمي حتى 100 نقطة</option>
                <option value={150}>تراكمي حتى 150 نقطة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">
              من يبدأ أول دور؟
            </label>
            <select
              value={starterRule}
              onChange={(e) => setStarterRule(e.target.value as StarterRule)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              <option value="highest-double">صاحب أعلى دبل (القواعد الرسمية)</option>
              <option value="human">اللاعب يبدأ دائماً</option>
              <option value="agent">الوكيل يبدأ دائماً</option>
              <option value="alternate">بالتبادل كل جولة</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-2 py-3 rounded-xl bg-gradient-to-l from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-extrabold text-base flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-60"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{submitting ? 'جاري التوزيع...' : 'ابدأ الجيم ووزّع الورق'}</span>
          </button>
        </form>
      </motion.div>
    </div>
  );
};
