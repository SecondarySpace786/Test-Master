'use client';

import React, { useEffect, useRef, useState } from 'react';
import { BookOpenCheck, ArrowRight, History, Trash2, Clock } from 'lucide-react';
import {
  AppSettings,
  EvaluationMode,
  EvaluationResult,
  MatchedSourceInfo,
  ReferenceDocument,
} from '@/types/vericheck';
import {
  DEFAULT_APP_SETTINGS,
  addDocumentToLibrary,
  addEvalHistory,
  clearEvalHistory,
  deleteDocumentFromLibrary,
  loadEvalHistory,
  loadLibrary,
  loadSettings,
  resetLibraryToSamples,
  saveSettings,
} from '@/lib/storage';
import { evaluateAttempt, findBestMatchingSection } from '@/lib/evaluator';
import Navbar, { NavTab } from '@/components/Navbar';
import SettingsModal from '@/components/SettingsModal';
import ReferenceManager from '@/components/ReferenceManager';
import AttemptPanel from '@/components/AttemptPanel';
import ResultsView from '@/components/ResultsView';

export default function HomePage() {
  const [library, setLibrary] = useState<ReferenceDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [autoMatch, setAutoMatch] = useState<boolean>(false);

  const [attemptText, setAttemptText] = useState<string>('');
  const [evaluationMode, setEvaluationMode] = useState<EvaluationMode>('standard');
  const [isEvaluating, setIsEvaluating] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [result, setResult] = useState<EvaluationResult | null>(null);

  const [activeNav, setActiveNav] = useState<NavTab>('workspace');
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const [history, setHistory] = useState<EvaluationResult[]>([]);

  const resultsRef = useRef<HTMLDivElement | null>(null);

  // Load library, settings, and history on mount
  useEffect(() => {
    const docs = loadLibrary();
    setLibrary(docs);
    if (docs.length > 0) {
      setSelectedDocId(docs[0].id);
      setSelectedSectionId(docs[0].sections[0]?.id ?? '');
    }

    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    setEvaluationMode(loadedSettings.defaultEvaluationMode);
    setAutoMatch(loadedSettings.autoMatchByDefault);

    setHistory(loadEvalHistory());
  }, []);

  // Sync theme preference to <html class="dark">
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const effective: 'light' | 'dark' =
        settings.theme === 'system'
          ? prefersDark
            ? 'dark'
            : 'light'
          : settings.theme;
      setResolvedTheme(effective);
      document.documentElement.classList.toggle('dark', effective === 'dark');
    };

    applyTheme();
    if (settings.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', applyTheme);
      return () => mq.removeEventListener('change', applyTheme);
    }
  }, [settings.theme]);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    setEvaluationMode(next.defaultEvaluationMode);
  };

  const handleToggleTheme = () => {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    handleUpdateSettings({ ...settings, theme: nextTheme });
  };

  const handleAddDocument = (doc: ReferenceDocument) => {
    const updated = addDocumentToLibrary(doc);
    setLibrary(updated);
  };

  const handleDeleteDocument = (id: string) => {
    const updated = deleteDocumentFromLibrary(id);
    setLibrary(updated);
    if (selectedDocId === id) {
      const next = updated[0];
      setSelectedDocId(next?.id ?? '');
      setSelectedSectionId(next?.sections[0]?.id ?? '');
    }
  };

  const handleResetSamples = () => {
    const updated = resetLibraryToSamples();
    setLibrary(updated);
    if (updated.length > 0) {
      setSelectedDocId(updated[0].id);
      setSelectedSectionId(updated[0].sections[0]?.id ?? '');
    }
  };

  const handleSelectDoc = (docId: string, sectionId?: string) => {
    setSelectedDocId(docId);
    const doc = library.find((d) => d.id === docId);
    const nextSec = sectionId ?? doc?.sections[0]?.id ?? '';
    setSelectedSectionId(nextSec);
    setAutoMatch(false);
  };

  const finishEvaluation = (evalRes: EvaluationResult) => {
    setResult(evalRes);
    const updatedHistory = addEvalHistory(evalRes);
    setHistory(updatedHistory);
    if (settings.autoScrollToResults) {
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  };

  const handleEvaluate = async () => {
    setValidationError(null);

    if (!attemptText.trim()) {
      setValidationError('Please enter, paste, or dictate your attempt text before evaluating.');
      return;
    }

    if (library.length === 0) {
      setValidationError('Your Reference Library is empty. Please add a reference document first.');
      return;
    }

    let matchedSource: MatchedSourceInfo;
    let referenceText = '';
    let language: ReferenceDocument['language'] = 'en';

    if (autoMatch) {
      const best = findBestMatchingSection(attemptText, library);
      if (!best) {
        setValidationError('Could not find a matching passage in your Reference Library.');
        return;
      }
      referenceText = best.section.content;
      language = best.document.language;
      matchedSource = {
        documentId: best.document.id,
        documentTitle: best.document.title,
        sectionId: best.section.id,
        sectionLabel: best.section.label,
        format: best.document.format,
        confidence: best.confidence,
        isAutoMatched: true,
      };
    } else {
      const doc = library.find((d) => d.id === selectedDocId) ?? library[0];
      const sec =
        doc.sections.find((s) => s.id === selectedSectionId) ??
        doc.sections[0] ?? {
          id: `${doc.id}-full`,
          label: 'Full Passage',
          content: doc.fullText,
        };
      referenceText = sec.content;
      language = doc.language;
      matchedSource = {
        documentId: doc.id,
        documentTitle: doc.title,
        sectionId: sec.id,
        sectionLabel: sec.label,
        format: doc.format,
        confidence: 100,
        isAutoMatched: false,
      };
    }

    setIsEvaluating(true);
    try {
      if (evaluationMode === 'standard') {
        const localRes = evaluateAttempt({
          referenceText,
          attemptText,
          matchedSource,
          language,
        });
        finishEvaluation(localRes);
      } else {
        const res = await fetch('/api/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            referenceText,
            attemptText,
            matchedSource,
            language,
            mode: 'deep-ai',
          }),
        });
        if (!res.ok) {
          throw new Error('Evaluation request failed');
        }
        const data = (await res.json()) as EvaluationResult;
        finishEvaluation(data);
      }
    } catch {
      const fallback = evaluateAttempt({
        referenceText,
        attemptText,
        matchedSource,
        language,
      });
      finishEvaluation({
        ...fallback,
        aiFallbackReason: 'Network error reaching /api/evaluate — evaluated locally.',
      });
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#070b14] transition-colors">
      <Navbar
        activeNav={activeNav}
        onChangeNav={setActiveNav}
        libraryCount={library.length}
        historyCount={history.length}
        resolvedTheme={resolvedTheme}
        themePreference={settings.theme}
        onToggleTheme={handleToggleTheme}
        evaluationMode={evaluationMode}
        onToggleEvaluationMode={() =>
          setEvaluationMode((m) => (m === 'standard' ? 'deep-ai' : 'standard'))
        }
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {activeNav === 'workspace' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5">
              <ReferenceManager
                library={library}
                selectedDocId={selectedDocId}
                defaultOcrLang={settings.defaultOcrLang}
                onAddDocument={handleAddDocument}
                onDeleteDocument={handleDeleteDocument}
                onResetSamples={handleResetSamples}
                onSelectForTest={(docId, secId) => {
                  handleSelectDoc(docId, secId);
                }}
              />
            </section>

            <section className="lg:col-span-7 space-y-6">
              <AttemptPanel
                library={library}
                autoMatch={autoMatch}
                onToggleAutoMatch={setAutoMatch}
                selectedDocId={selectedDocId}
                selectedSectionId={selectedSectionId}
                defaultSpeechLang={settings.defaultSpeechLang}
                onSelectDoc={(docId) => handleSelectDoc(docId)}
                onSelectSection={setSelectedSectionId}
                attemptText={attemptText}
                onChangeAttemptText={setAttemptText}
                evaluationMode={evaluationMode}
                onChangeEvaluationMode={setEvaluationMode}
                isEvaluating={isEvaluating}
                onEvaluate={() => void handleEvaluate()}
                validationError={validationError}
              />

              <div ref={resultsRef}>
                {result ? (
                  <ResultsView
                    result={result}
                    showGrammarInsights={settings.showGrammarInsights}
                  />
                ) : (
                  <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-[#0f172a]/70 p-8 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/15 to-cyan-500/15 text-indigo-600 dark:text-cyan-400">
                      <BookOpenCheck className="h-6 w-6" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ready to Evaluate Your Passage
                    </h3>
                    <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Pick a reference document or click one of the{' '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Quick Demo
                      </span>{' '}
                      buttons above, then hit{' '}
                      <span className="font-semibold text-indigo-600 dark:text-cyan-400">
                        Evaluate Passage
                      </span>{' '}
                      <ArrowRight className="inline w-3 h-3" /> to see word-level diffs, missing
                      lines, and grammar insights.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeNav === 'library' && (
          <div className="mx-auto max-w-4xl">
            <ReferenceManager
              library={library}
              selectedDocId={selectedDocId}
              defaultOcrLang={settings.defaultOcrLang}
              onAddDocument={handleAddDocument}
              onDeleteDocument={handleDeleteDocument}
              onResetSamples={handleResetSamples}
              onSelectForTest={(docId, secId) => {
                handleSelectDoc(docId, secId);
                setActiveNav('workspace');
              }}
            />
          </div>
        )}

        {activeNav === 'history' && (
          <div className="mx-auto max-w-4xl rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-indigo-600 dark:text-cyan-400" />
                  Evaluation History ({history.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Click any past evaluation to reload its full annotated diff report.
                </p>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory(clearEvalHistory())}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear History
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No evaluations yet. Run a check in the Workspace tab to see your history here.
              </div>
            ) : (
              <div className="space-y-3">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-4 hover:border-indigo-300 dark:hover:border-cyan-500/40 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.matchedSource.documentTitle}
                        </span>
                        <span className="rounded-full bg-indigo-100 dark:bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-cyan-300">
                          {item.summary.accuracyPercent}% Accuracy
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(item.evaluatedAt).toLocaleString()}
                        </span>
                        <span>{item.summary.missingWordsCount} missing</span>
                        <span>{item.summary.wrongOrExtraWordsCount} wrong/extra</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResult(item);
                        setAttemptText(item.attemptText);
                        setActiveNav('workspace');
                      }}
                      className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:brightness-110 cursor-pointer"
                    >
                      Open Report
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onResetLibrary={handleResetSamples}
        onClearHistory={() => setHistory(clearEvalHistory())}
      />
    </div>
  );
}
