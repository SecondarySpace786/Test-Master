'use client';

import React from 'react';
import {
  X,
  Sun,
  Moon,
  Monitor,
  Sparkles,
  Zap,
  RotateCcw,
  Trash2,
  Sliders,
  Mic,
  CheckCircle2,
} from 'lucide-react';
import { AppSettings, ThemePreference } from '@/types/vericheck';
import { DEFAULT_APP_SETTINGS } from '@/lib/storage';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onResetLibrary: () => void;
  onClearHistory: () => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetLibrary,
  onClearHistory,
}: SettingsModalProps) {
  const [savedToast, setSavedToast] = React.useState<string | null>(null);

  if (!isOpen) return null;

  const update = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const triggerToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2200);
  };

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    icon: React.ReactNode;
  }> = [
    { value: 'light', label: 'Light', icon: <Sun className="w-4 h-4 text-amber-500" /> },
    { value: 'dark', label: 'Dark', icon: <Moon className="w-4 h-4 text-indigo-400" /> },
    { value: 'system', label: 'System', icon: <Monitor className="w-4 h-4 text-cyan-500" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f172a] shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0f172a]/95 backdrop-blur-md px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                VeriCheck Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Customize appearance, evaluation defaults, voice, and OCR preferences
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {savedToast && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedToast}</span>
            </div>
          )}

          {/* Appearance */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Appearance & Theme
            </h3>
            <div className="grid grid-cols-3 gap-3">
              {themeOptions.map((opt) => {
                const active = settings.theme === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => update('theme', opt.value)}
                    className={`flex flex-col items-center gap-2 rounded-2xl border p-3.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-500/15 text-indigo-700 dark:text-cyan-300 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Evaluation Defaults */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Evaluation Engine
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => update('defaultEvaluationMode', 'standard')}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  settings.defaultEvaluationMode === 'standard'
                    ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50'
                }`}
              >
                <Zap className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Standard Local Check
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Zero-latency word/sentence diffing & local grammar rules.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => update('defaultEvaluationMode', 'deep-ai')}
                className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                  settings.defaultEvaluationMode === 'deep-ai'
                    ? 'border-violet-500 bg-violet-50/60 dark:bg-violet-500/15'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50'
                }`}
              >
                <Sparkles className="w-5 h-5 text-violet-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Deep AI Check
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Uses Gemini / OpenAI API keys when configured, with local fallback.
                  </div>
                </div>
              </button>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Auto-Match from Library by Default
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Automatically find the closest reference passage when evaluating
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoMatchByDefault}
                  onChange={(e) => update('autoMatchByDefault', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 px-4 py-3 cursor-pointer">
                <div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Auto-Scroll to Results
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Smoothly scroll down to the diff view right after evaluation completes
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoScrollToResults}
                  onChange={(e) => update('autoScrollToResults', e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
              </label>
            </div>
          </section>

          {/* Voice & OCR Defaults */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5" />
              Voice & OCR Defaults
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Default Voice Dictation Language
                </label>
                <select
                  value={settings.defaultSpeechLang}
                  onChange={(e) =>
                    update(
                      'defaultSpeechLang',
                      e.target.value as AppSettings['defaultSpeechLang']
                    )
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="ur-PK">Urdu (Pakistan)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  Default Image OCR Script
                </label>
                <select
                  value={settings.defaultOcrLang}
                  onChange={(e) =>
                    update('defaultOcrLang', e.target.value as AppSettings['defaultOcrLang'])
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="eng+urd">English + Urdu</option>
                  <option value="eng">English Only</option>
                  <option value="urd">Urdu Only</option>
                </select>
              </div>
            </div>
          </section>

          {/* Data Management */}
          <section className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Data & Reset
            </h3>
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings(DEFAULT_APP_SETTINGS);
                  triggerToast('Settings restored to defaults.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Settings
              </button>

              <button
                type="button"
                onClick={() => {
                  onResetLibrary();
                  triggerToast('Reference Library restored to built-in samples.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restore Sample Library
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  triggerToast('Evaluation history cleared.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear History
              </button>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex justify-end border-t border-slate-200 dark:border-slate-800 bg-slate-50/95 dark:bg-[#0b1120]/95 backdrop-blur-md px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:brightness-110 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
