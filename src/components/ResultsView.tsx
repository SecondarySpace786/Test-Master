'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Check,
  Sparkles,
  FileCheck2,
  Info,
  Filter,
} from 'lucide-react';
import { DiffToken, EvaluationResult, MistakeCategory } from '@/types/vericheck';

interface ResultsViewProps {
  result: EvaluationResult;
  showGrammarInsights?: boolean;
}

type MistakeFilter = 'all' | 'missing' | 'wrong_extra' | 'skipped_sentence' | 'grammar';

export default function ResultsView({ result, showGrammarInsights = true }: ResultsViewProps) {
  const [selectedToken, setSelectedToken] = useState<DiffToken | null>(null);
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<MistakeFilter>('all');

  const isRtl = result.language === 'ur';

  const handleCopyCorrected = async () => {
    try {
      await navigator.clipboard.writeText(result.correctedFullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const visibleMistakes = showGrammarInsights
    ? result.mistakes
    : result.mistakes.filter((m) => m.category !== 'grammar');

  const filteredMistakes = visibleMistakes.filter((m) => {
    if (filter === 'all') return true;
    if (filter === 'wrong_extra') return m.category === 'wrong' || m.category === 'extra';
    return m.category === filter;
  });

  const badgeForCategory = (cat: MistakeCategory) => {
    switch (cat) {
      case 'missing':
        return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
      case 'wrong':
        return 'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
      case 'extra':
        return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30';
      case 'skipped_sentence':
        return 'bg-red-100 text-red-900 border-red-300 dark:bg-red-500/20 dark:text-red-300 dark:border-red-500/40';
      case 'grammar':
        return 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30';
    }
  };

  const accuracyColor =
    result.summary.accuracyPercent >= 85
      ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30'
      : result.summary.accuracyPercent >= 60
      ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30'
      : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30';

  return (
    <div className="space-y-6">
      {/* Matched Source Banner */}
      <div className="rounded-3xl border border-indigo-200/80 dark:border-indigo-500/30 bg-gradient-to-r from-indigo-50/90 via-white to-cyan-50/70 dark:from-indigo-950/50 dark:via-[#0f172a] dark:to-cyan-950/30 p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 p-2.5 text-white shadow-md shadow-indigo-500/20">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-cyan-300">
                  Evaluated Against
                </span>
                {result.matchedSource.isAutoMatched && (
                  <span className="rounded-full bg-indigo-100 dark:bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 dark:text-indigo-200">
                    Auto-Matched ({result.matchedSource.confidence}% confidence)
                  </span>
                )}
                <span className="rounded-full bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {result.modeUsed === 'deep-ai' ? 'Deep AI Check' : 'Standard Local Check'}
                </span>
              </div>
              <h3
                dir={isRtl ? 'rtl' : 'ltr'}
                className="text-sm font-bold text-slate-900 dark:text-white mt-1"
              >
                {result.matchedSource.documentTitle} —{' '}
                <span className="font-medium text-slate-600 dark:text-slate-400">
                  {result.matchedSource.sectionLabel}
                </span>
              </h3>
            </div>
          </div>
        </div>

        {result.aiFallbackReason && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{result.aiFallbackReason}</span>
          </div>
        )}

        {result.aiFeedbackSummary && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/80 dark:bg-indigo-500/10 px-3.5 py-2.5 text-xs text-indigo-950 dark:text-indigo-200">
            <Sparkles className="w-4 h-4 shrink-0 text-violet-600 dark:text-violet-400 mt-0.5" />
            <div>
              <span className="font-bold">AI Evaluator Summary: </span>
              {result.aiFeedbackSummary}
            </div>
          </div>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className={`rounded-2xl border p-3.5 ${accuracyColor}`}>
          <div className="text-[10px] font-bold uppercase tracking-wider opacity-85">Accuracy</div>
          <div className="text-2xl font-extrabold mt-1">{result.summary.accuracyPercent}%</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Words
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {result.summary.totalReferenceWords}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-500/10 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Missing
          </div>
          <div className="text-2xl font-extrabold text-amber-800 dark:text-amber-200 mt-1">
            {result.summary.missingWordsCount}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-500/10 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            Wrong / Extra
          </div>
          <div className="text-2xl font-extrabold text-rose-800 dark:text-rose-200 mt-1">
            {result.summary.wrongOrExtraWordsCount}
          </div>
        </div>
        <div className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50/60 dark:bg-red-500/10 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
            Skipped Lines
          </div>
          <div className="text-2xl font-extrabold text-red-800 dark:text-red-200 mt-1">
            {result.summary.skippedSentencesCount}
          </div>
        </div>
        <div className="rounded-2xl border border-sky-200 dark:border-sky-500/30 bg-sky-50/60 dark:bg-sky-500/10 p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            Grammar
          </div>
          <div className="text-2xl font-extrabold text-sky-800 dark:text-sky-200 mt-1">
            {result.summary.grammarIssuesCount}
          </div>
        </div>
      </div>

      {/* Side-by-Side: Annotated Diff View + Corrected Full Text */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Annotated Diff View */}
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 shadow-sm flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Annotated Diff View{' '}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                (click highlight)
              </span>
            </h3>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
              <span className="rounded-full bg-amber-100 dark:bg-amber-500/20 px-2 py-0.5 text-amber-900 dark:text-amber-300">
                Missing
              </span>
              <span className="rounded-full bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 text-rose-900 dark:text-rose-300">
                Wrong
              </span>
              <span className="rounded-full bg-purple-100 dark:bg-purple-500/20 px-2 py-0.5 text-purple-900 dark:text-purple-300">
                Extra
              </span>
              <span className="rounded-full bg-red-100 dark:bg-red-500/25 px-2 py-0.5 text-red-900 dark:text-red-300">
                Skipped
              </span>
            </div>
          </div>

          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="flex-1 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 text-sm leading-loose text-slate-800 dark:text-slate-200"
          >
            {result.diffTokens.map((tok) => {
              if (tok.type === 'match') {
                return (
                  <span key={tok.id} className="inline">
                    {tok.displayText}{' '}
                  </span>
                );
              }

              if (tok.type === 'skipped_sentence') {
                return (
                  <button
                    key={tok.id}
                    type="button"
                    onClick={() => setSelectedToken(tok)}
                    title={tok.explanation}
                    className="my-2 block w-full rounded-xl border border-dashed border-red-300 dark:border-red-500/40 bg-red-50 dark:bg-red-500/10 px-3 py-2 text-start text-xs text-red-900 dark:text-red-200 hover:bg-red-100/80 dark:hover:bg-red-500/20 transition cursor-pointer"
                  >
                    <span className="font-bold uppercase text-[10px] tracking-wide text-red-700 dark:text-red-400 block mb-0.5">
                      Skipped Sentence #{tok.sentenceIndex} (click to inspect)
                    </span>
                    <span className="underline decoration-red-400 decoration-dotted">
                      {tok.expected}
                    </span>
                  </button>
                );
              }

              if (tok.type === 'missing') {
                return (
                  <button
                    key={tok.id}
                    type="button"
                    onClick={() => setSelectedToken(tok)}
                    title={`Missing: ${tok.expected}`}
                    className="mx-0.5 inline-flex items-center rounded-md border border-dashed border-amber-400 dark:border-amber-500/50 bg-amber-100/90 dark:bg-amber-500/20 px-1.5 py-0.5 text-xs font-semibold text-amber-900 dark:text-amber-200 hover:bg-amber-200 dark:hover:bg-amber-500/30 transition cursor-pointer"
                  >
                    +{tok.expected}
                  </button>
                );
              }

              if (tok.type === 'wrong') {
                return (
                  <button
                    key={tok.id}
                    type="button"
                    onClick={() => setSelectedToken(tok)}
                    title={`Wrote "${tok.actual}" instead of "${tok.expected}"`}
                    className="mx-0.5 inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-500/40 bg-rose-100 dark:bg-rose-500/20 px-1.5 py-0.5 text-xs font-semibold text-rose-900 dark:text-rose-200 hover:bg-rose-200 dark:hover:bg-rose-500/30 transition cursor-pointer"
                  >
                    <span className="line-through opacity-75">{tok.actual}</span>
                    <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                      → {tok.expected}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={tok.id}
                  type="button"
                  onClick={() => setSelectedToken(tok)}
                  title={`Extra word: "${tok.actual}"`}
                  className="mx-0.5 inline-flex items-center rounded-md border border-purple-300 dark:border-purple-500/40 bg-purple-100 dark:bg-purple-500/20 px-1.5 py-0.5 text-xs font-semibold text-purple-900 dark:text-purple-200 line-through hover:bg-purple-200 dark:hover:bg-purple-500/30 transition cursor-pointer"
                >
                  {tok.actual}
                </button>
              );
            })}
          </div>

          {/* Interactive Tooltip / Inspector Card */}
          {selectedToken && (
            <div className="mt-3 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 p-3.5 text-xs text-slate-800 dark:text-slate-200">
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold uppercase tracking-wider text-indigo-800 dark:text-cyan-300">
                  Issue Type: {selectedToken.type.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedToken(null)}
                  className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5">
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-indigo-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    What you wrote / spoke
                  </span>
                  <span className="font-semibold text-rose-700 dark:text-rose-400">
                    {selectedToken.actual ?? '(omitted)'}
                  </span>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-indigo-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Actual reference text
                  </span>
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {selectedToken.expected ?? '(not in reference)'}
                  </span>
                </div>
              </div>
              {selectedToken.explanation && (
                <p className="mt-2 text-slate-700 dark:text-slate-300">
                  {selectedToken.explanation}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Corrected Full Text Panel */}
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Corrected Full Text (Reference)
            </h3>
            <button
              type="button"
              onClick={() => void handleCopyCorrected()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Text
                </>
              )}
            </button>
          </div>
          <div
            dir={isRtl ? 'rtl' : 'ltr'}
            className="flex-1 rounded-2xl border border-emerald-100 dark:border-emerald-500/20 bg-emerald-50/40 dark:bg-emerald-500/5 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap"
          >
            {result.correctedFullText}
          </div>
        </div>
      </div>

      {/* Detailed Mistake Log */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Filter className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
            Detailed Mistake Log ({filteredMistakes.length})
          </h3>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['all', 'All'],
                ['missing', 'Missing Words'],
                ['wrong_extra', 'Wrong / Extra'],
                ['skipped_sentence', 'Skipped Lines'],
                ...(showGrammarInsights ? [['grammar', 'Grammar']] : []),
              ] as Array<[MistakeFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1 font-semibold transition cursor-pointer ${
                  filter === key
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredMistakes.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-500/10 p-6 text-center text-sm font-medium text-emerald-800 dark:text-emerald-300">
            No mistakes found in this category!
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {filteredMistakes.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeForCategory(
                        item.category
                      )}`}
                    >
                      {item.category.replace('_', ' ')}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {item.title}
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {item.positionLabel}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-300 mb-2">{item.explanation}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="rounded-xl bg-white dark:bg-slate-950 px-3 py-1.5 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 mr-1.5">
                      You wrote:
                    </span>
                    <span className="font-semibold text-rose-700 dark:text-rose-400">
                      {item.actualWritten}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white dark:bg-slate-950 px-3 py-1.5 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase text-slate-400 mr-1.5">
                      Expected:
                    </span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {item.expectedText}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
