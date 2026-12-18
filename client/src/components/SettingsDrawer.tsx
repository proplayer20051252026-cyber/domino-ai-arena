import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  RefreshCw,
  Send,
  Settings,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AnimationSpeed,
  GameMode,
  GameSettings,
  StarterRule,
} from '../types';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: GameSettings;
  animSpeed: AnimationSpeed;
  soundEnabled: boolean;
  agentTextPreview: string;
  onUpdateSettings: (
    next: Partial<GameSettings> & { resetMatch?: boolean },
  ) => Promise<void>;
  onChangeAnimSpeed: (speed: AnimationSpeed) => void;
  onToggleSound: () => void;
  onRematch: () => Promise<void>;
  onTestAgentCmd: (cmd: string) => Promise<{ ok: boolean; error?: string }>;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  onClose,
  settings,
  animSpeed,
  soundEnabled,
  agentTextPreview,
  onUpdateSettings,
  onChangeAnimSpeed,
  onToggleSound,
  onRematch,
  onTestAgentCmd,
}) => {
  const [humanName, setHumanName] = useState(settings.humanName);
  const [agentName, setAgentName] = useState(settings.agentName);
  const [mode, setMode] = useState<GameMode>(settings.mode);
  const [targetScore, setTargetScore] = useState<number>(settings.targetScore);
  const [starterRule, setStarterRule] = useState<StarterRule>(settings.starterRule);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [testCmd, setTestCmd] = useState('');
  const [testFeedback, setTestFeedback] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setHumanName(settings.humanName);
    setAgentName(settings.agentName);
    setMode(settings.mode);
    setTargetScore(settings.targetScore);
    setStarterRule(settings.starterRule);
  }, [settings]);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const endpoints = [
    { key: 'txt', label: 'حالة النص للوكيل (GET)', url: `${origin}/state.txt` },
    { key: 'json', label: 'حالة JSON للوكيل (GET)', url: `${origin}/state.json` },
    {
      key: 'moveTile',
      label: 'إرسال حركة بالقطعة (GET/POST)',
      url: `${origin}/move?tile=6-3&end=right`,
    },
    {
      key: 'moveCmd',
      label: 'إرسال حركة بالرقم أو النص (GET/POST)',
      url: `${origin}/move?cmd=1`,
    },
  ];

  const copyUrl = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onUpdateSettings({
        humanName: humanName.trim() || settings.humanName,
        agentName: agentName.trim() || settings.agentName,
        mode,
        targetScore,
        starterRule,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testCmd.trim()) return;
    const res = await onTestAgentCmd(testCmd.trim());
    if (res.ok) {
      setTestFeedback('تم تنفيذ حركة الوكيل بنجاح.');
      setTestCmd('');
    } else {
      setTestFeedback(res.error ?? 'تم رفض الحركة');
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs flex justify-end">
      <motion.div
        initial={{ x: '-100%' }}
        animate={{ x: 0 }}
        exit={{ x: '-100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className="w-full max-w-md bg-slate-900 border-l border-slate-800 h-full overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-6"
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2 text-white font-bold text-lg">
            <Settings className="w-5 h-5 text-amber-400" />
            <span>إعدادات التحكم والربط</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Game Settings Form */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">اسم اللاعب</label>
              <input
                type="text"
                value={humanName}
                onChange={(e) => setHumanName(e.target.value)}
                maxLength={32}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">اسم الوكيل</label>
              <input
                type="text"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                maxLength={32}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">نظام اللعب</label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as GameMode)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value="draw">سحب (Draw)</option>
                <option value="block">بدون سحب (Block)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">نقط الفوز</label>
              <select
                value={targetScore}
                onChange={(e) => setTargetScore(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              >
                <option value={0}>جولة واحدة</option>
                <option value={50}>50 نقطة</option>
                <option value={100}>100 نقطة</option>
                <option value={150}>150 نقطة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">أولوية البدء</label>
            <select
              value={starterRule}
              onChange={(e) => setStarterRule(e.target.value as StarterRule)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
            >
              <option value="highest-double">أعلى دبل</option>
              <option value="human">اللاعب يبدأ دائماً</option>
              <option value="agent">الوكيل يبدأ دائماً</option>
              <option value="alternate">بالتبادل</option>
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}
            </button>
            <button
              type="button"
              onClick={onRematch}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>إعادة الماتش</span>
            </button>
          </div>
        </form>

        {/* UI Controls: Animation & Sound */}
        <div className="border-t border-slate-800 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-200">سرعة الأنيميشن</span>
            <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              {(['slow', 'normal', 'fast'] as AnimationSpeed[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => onChangeAnimSpeed(sp)}
                  className={[
                    'px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer',
                    animSpeed === sp
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-slate-400 hover:text-white',
                  ].join(' ')}
                >
                  {sp === 'slow' ? 'بطيء' : sp === 'normal' ? 'عادي' : 'سريع'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-200">مؤثرات الصوت</span>
            <button
              type="button"
              onClick={onToggleSound}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <span>مفعل</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-rose-400" />
                  <span>مكتوم</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Agent HTTP Endpoints */}
        <div className="border-t border-slate-800 pt-4 space-y-3">
          <div className="flex items-center gap-2 text-sky-300 font-bold text-sm">
            <Terminal className="w-4 h-4" />
            <span>روابط ربط الوكيل الذكي ({settings.agentName})</span>
          </div>

          <div className="space-y-2">
            {endpoints.map((ep) => (
              <div
                key={ep.key}
                className="bg-slate-950 border border-slate-800 rounded-xl p-2.5"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] text-slate-400">{ep.label}</span>
                  <button
                    type="button"
                    onClick={() => copyUrl(ep.key, ep.url)}
                    className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === ep.key ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="font-mono-ltr text-[11px] text-slate-200 break-all">
                  {ep.url}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Text Layer Preview & Sandbox Tester */}
        <div className="border-t border-slate-800 pt-4 space-y-3">
          <div className="text-xs font-bold text-slate-300">
            معاينة الرسالة النصية المباشرة للوكيل (<span className="font-mono-ltr">/state.txt</span>)
          </div>
          <pre className="font-mono-ltr text-[11px] leading-relaxed bg-slate-950 border border-slate-800 rounded-xl p-3 text-emerald-300 overflow-x-auto whitespace-pre-wrap">
            {agentTextPreview}
          </pre>

          <form onSubmit={handleSendTest} className="space-y-2">
            <label className="block text-xs text-slate-400">
              تجربة أمر مكان الوكيل (مثلاً: <span className="font-mono-ltr">1</span> أو{' '}
              <span className="font-mono-ltr">PLAY 6-3 right</span> أو{' '}
              <span className="font-mono-ltr">DRAW</span>)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={testCmd}
                onChange={(e) => setTestCmd(e.target.value)}
                placeholder="1"
                className="font-mono-ltr flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>إرسال</span>
              </button>
            </div>
            {testFeedback && (
              <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                {testFeedback}
              </p>
            )}
          </form>
        </div>
      </motion.div>
    </div>
  );
};
