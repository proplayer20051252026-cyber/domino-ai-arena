import React from 'react';
import { motion } from 'framer-motion';
import { History, X } from 'lucide-react';
import { LogEntry } from '../types';

interface MatchLogDrawerProps {
  open: boolean;
  onClose: () => void;
  log: LogEntry[];
}

export const MatchLogDrawer: React.FC<MatchLogDrawerProps> = ({ open, onClose, log }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex justify-start">
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="w-full max-w-md bg-slate-900 border-r border-slate-800 h-full flex flex-col p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
          <div className="flex items-center gap-2 text-white font-bold text-lg">
            <History className="w-5 h-5 text-emerald-400" />
            <span>سجل الماتش الكامل</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {log.length === 0 ? (
            <div className="text-center text-slate-500 text-sm py-12">
              لا توجد حركات مسجلة بعد
            </div>
          ) : (
            [...log].reverse().map((entry) => (
              <div
                key={entry.id}
                className={[
                  'rounded-xl p-3 border text-sm',
                  entry.actor === 'human'
                    ? 'bg-amber-500/10 border-amber-500/25'
                    : entry.actor === 'agent'
                      ? 'bg-sky-500/10 border-sky-500/25'
                      : 'bg-slate-800/70 border-slate-700',
                ].join(' ')}
              >
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span className="font-bold text-slate-200">{entry.actorName}</span>
                  <span className="font-mono-ltr">
                    R{entry.round} · {entry.timestamp}
                  </span>
                </div>
                <p className="text-slate-200 leading-relaxed">{entry.message}</p>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
};
