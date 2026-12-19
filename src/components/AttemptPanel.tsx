'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  Trash2,
  Sparkles,
  Zap,
  Wand2,
  Keyboard,
  Volume2,
  AlertTriangle,
  CheckCircle,
  Loader2,
  Target,
} from 'lucide-react';
import { EvaluationMode, ReferenceDocument } from '@/types/vericheck';
import { SAMPLE_ATTEMPTS } from '@/lib/sample-data';
import { detectLanguage } from '@/lib/file-parsers';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AttemptPanelProps {
  library: ReferenceDocument[];
  autoMatch: boolean;
  onToggleAutoMatch: (val: boolean) => void;
  selectedDocId: string;
  selectedSectionId: string;
  defaultSpeechLang?: 'en-US' | 'en-GB' | 'ur-PK';
  onSelectDoc: (docId: string) => void;
  onSelectSection: (sectionId: string) => void;
  attemptText: string;
  onChangeAttemptText: (text: string) => void;
  evaluationMode: EvaluationMode;
  onChangeEvaluationMode: (mode: EvaluationMode) => void;
  isEvaluating: boolean;
  onEvaluate: () => void;
  validationError: string | null;
}

export default function AttemptPanel({
  library,
  autoMatch,
  onToggleAutoMatch,
  selectedDocId,
  selectedSectionId,
  defaultSpeechLang = 'en-US',
  onSelectDoc,
  onSelectSection,
  attemptText,
  onChangeAttemptText,
  evaluationMode,
  onChangeEvaluationMode,
  isEvaluating,
  onEvaluate,
  validationError,
}: AttemptPanelProps) {
  const [inputMode, setInputMode] = useState<'text' | 'voice'>('text');
  const [speechLang, setSpeechLang] = useState<'en-US' | 'en-GB' | 'ur-PK'>(defaultSpeechLang);

  // Voice & Audio state
  const [speechSupported, setSpeechSupported] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const isPausedRef = useRef(false);
  const attemptTextRef = useRef(attemptText);

  useEffect(() => {
    setSpeechLang(defaultSpeechLang);
  }, [defaultSpeechLang]);

  useEffect(() => {
    attemptTextRef.current = attemptText;
  }, [attemptText]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const win = window as unknown as Record<string, unknown>;
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      setSpeechSupported(Boolean(SpeechRec));
    }
    return () => {
      recognitionRef.current?.stop();
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const selectedDoc = library.find((d) => d.id === selectedDocId) ?? library[0];
  const sections = selectedDoc?.sections ?? [];
  const activeSection = sections.find((s) => s.id === selectedSectionId) ?? sections[0];

  const detectedDir =
    speechLang === 'ur-PK' || detectLanguage(attemptText) === 'ur' ? 'rtl' : 'ltr';

  const startVoiceRecording = async () => {
    setVoiceError(null);
    const win = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setSpeechSupported(false);
      setVoiceError(
        'Web Speech API is not supported in this browser. Please use Chrome or Edge, or type/paste your text.'
      );
      return;
    }

    try {
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          setAudioUrl(url);
          stream.getTracks().forEach((t) => t.stop());
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
      }
    } catch {
      // Optional MediaRecorder
    }

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = speechLang;

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      if (isPausedRef.current) return;
      let finalChunk = '';
      let interimChunk = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalChunk += transcript + ' ';
        } else {
          interimChunk += transcript;
        }
      }

      if (finalChunk.trim()) {
        const prev = attemptTextRef.current.trim();
        const combined = prev ? `${prev} ${finalChunk.trim()}` : finalChunk.trim();
        onChangeAttemptText(combined);
      }
      setInterimText(interimChunk);
    };

    recognition.onerror = (event) => {
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setVoiceError(`Speech recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setIsRecording(false);
      setIsPaused(false);
      isPausedRef.current = false;
      setInterimText('');
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsRecording(true);
    setIsPaused(false);
    isPausedRef.current = false;
  };

  const togglePauseVoice = () => {
    const next = !isPaused;
    setIsPaused(next);
    isPausedRef.current = next;
    if (mediaRecorderRef.current) {
      if (next && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.pause();
      } else if (!next && mediaRecorderRef.current.state === 'paused') {
        mediaRecorderRef.current.resume();
      }
    }
  };

  const stopVoiceRecording = () => {
    recognitionRef.current?.stop();
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setIsPaused(false);
    isPausedRef.current = false;
    setInterimText('');
  };

  const wordCount = attemptText.trim() ? attemptText.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-5">
      {/* Target Selection Card */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-500/20 text-indigo-600 dark:text-cyan-300">
              <Target className="w-4 h-4" />
            </span>
            1. Choose Reference Target
          </h2>
          <label className="inline-flex items-center gap-2 cursor-pointer rounded-full bg-indigo-50 dark:bg-indigo-500/15 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-cyan-300 border border-indigo-200 dark:border-indigo-500/30">
            <input
              type="checkbox"
              checked={autoMatch}
              onChange={(e) => onToggleAutoMatch(e.target.checked)}
              className="rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
            />
            <Wand2 className="w-3.5 h-3.5" />
            <span>Auto-Match Library</span>
          </label>
        </div>

        {autoMatch ? (
          <div className="rounded-2xl border border-indigo-100 dark:border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-500/10 p-3.5 text-xs text-indigo-900 dark:text-indigo-200 leading-relaxed">
            VeriCheck will automatically scan all <strong>{library.length}</strong> documents in
            your Reference Library and match your written or spoken attempt against the closest
            passage, PDF page, or Excel row.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Reference Document
              </label>
              <select
                value={selectedDoc?.id ?? ''}
                onChange={(e) => onSelectDoc(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {library.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.title} ({doc.format.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                Page / Sheet Row / Section
              </label>
              <select
                value={activeSection?.id ?? ''}
                onChange={(e) => onSelectSection(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {sections.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Quick One-Click Sample Attempts */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Demo:
          </span>
          {Object.entries(SAMPLE_ATTEMPTS).map(([docId, sample]) => (
            <button
              key={docId}
              type="button"
              onClick={() => {
                onSelectDoc(docId);
                onChangeAttemptText(sample.text);
                setSpeechLang(sample.language === 'ur' ? 'ur-PK' : 'en-US');
              }}
              className="rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-indigo-400 dark:hover:border-cyan-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 hover:text-indigo-700 dark:hover:text-cyan-300 transition cursor-pointer"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {/* User Attempt Input Card */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            2. Your Written or Spoken Attempt
          </h2>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 text-xs font-semibold border border-slate-200/60 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setInputMode('text')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                inputMode === 'text'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5" />
              Text Mode
            </button>
            <button
              type="button"
              onClick={() => setInputMode('voice')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition cursor-pointer ${
                inputMode === 'voice'
                  ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              Voice Dictation
            </button>
          </div>
        </div>

        {/* Voice Controls Bar */}
        {inputMode === 'voice' && (
          <div className="mb-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-4 space-y-3">
            {!speechSupported && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <span>
                  Live Web Speech Recognition is unavailable in this browser. Try Google Chrome or
                  Microsoft Edge, or paste your text in Text Mode.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Spoken Language:
                </span>
                <select
                  value={speechLang}
                  onChange={(e) => setSpeechLang(e.target.value as 'en-US' | 'en-GB' | 'ur-PK')}
                  disabled={isRecording}
                  className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-100"
                >
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="ur-PK">Urdu (Pakistan)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={() => void startVoiceRecording()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-rose-500/20 hover:brightness-110 transition cursor-pointer"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    Start Speaking / Record
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={togglePauseVoice}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 transition cursor-pointer"
                    >
                      {isPaused ? (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          Resume
                        </>
                      ) : (
                        <>
                          <Pause className="w-3.5 h-3.5" />
                          Pause
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={stopVoiceRecording}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-900 transition cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5" />
                      Stop
                    </button>
                  </>
                )}
              </div>
            </div>

            {isRecording && (
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 dark:text-rose-400">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-ping" />
                {isPaused ? 'Dictation paused' : 'Listening... speak clearly into your microphone'}
              </div>
            )}

            {interimText && (
              <div
                dir={speechLang === 'ur-PK' ? 'rtl' : 'ltr'}
                className="rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-slate-800 px-3 py-2 text-xs italic text-indigo-700 dark:text-cyan-300"
              >
                Live preview: {interimText}
              </div>
            )}

            {voiceError && (
              <div className="flex items-center gap-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                <MicOff className="w-3.5 h-3.5" />
                <span>{voiceError}</span>
              </div>
            )}

            {audioUrl && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Volume2 className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Playback:
                </span>
                <audio controls src={audioUrl} className="h-8 max-w-full" />
              </div>
            )}
          </div>
        )}

        {/* Transcript / Textarea */}
        <textarea
          rows={7}
          dir={detectedDir}
          value={attemptText}
          onChange={(e) => onChangeAttemptText(e.target.value)}
          placeholder="Paste, type, or dictate your test passage here..."
          className="w-full rounded-2xl border border-slate-300 dark:border-slate-700 bg-slate-50/40 dark:bg-slate-900/60 p-4 text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 dark:focus:border-cyan-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none transition"
        />

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium">{wordCount} words</span>
          {attemptText && (
            <button
              type="button"
              onClick={() => {
                onChangeAttemptText('');
                setAudioUrl(null);
              }}
              className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Attempt
            </button>
          )}
        </div>

        {/* Evaluation Mode & Submit */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-900 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => onChangeEvaluationMode('standard')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer ${
                evaluationMode === 'standard'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              Standard Check
            </button>
            <button
              type="button"
              onClick={() => onChangeEvaluationMode('deep-ai')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition cursor-pointer ${
                evaluationMode === 'deep-ai'
                  ? 'bg-white dark:bg-slate-800 text-violet-700 dark:text-violet-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
              Deep AI Check
            </button>
          </div>

          <button
            type="button"
            disabled={isEvaluating}
            onClick={onEvaluate}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 disabled:opacity-60 transition-all cursor-pointer"
          >
            {isEvaluating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Evaluating...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4" />
                Evaluate Passage
              </>
            )}
          </button>
        </div>

        {validationError && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs font-medium text-rose-800 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{validationError}</span>
          </div>
        )}
      </div>
    </div>
  );
}
