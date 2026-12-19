'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  FileType,
  Upload,
  Plus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  BookOpen,
  Search,
} from 'lucide-react';
import {
  DocumentFormat,
  ParseFileResult,
  ReferenceDocument,
  ReferenceSection,
  SupportedLanguage,
} from '@/types/vericheck';
import {
  detectLanguage,
  extractTextFromImage,
  parseDocxFile,
  parsePdfFile,
  parseSpreadsheetFile,
} from '@/lib/file-parsers';

interface ReferenceManagerProps {
  library: ReferenceDocument[];
  selectedDocId: string;
  defaultOcrLang?: 'eng+urd' | 'eng' | 'urd';
  onAddDocument: (doc: ReferenceDocument) => void;
  onDeleteDocument: (id: string) => void;
  onResetSamples: () => void;
  onSelectForTest: (docId: string, sectionId?: string) => void;
}

const FORMAT_BADGE: Record<DocumentFormat, { label: string; color: string }> = {
  text: {
    label: 'Text',
    color:
      'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  },
  image: {
    label: 'Image OCR',
    color:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-500/30',
  },
  pdf: {
    label: 'PDF',
    color:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  docx: {
    label: 'Word',
    color:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  spreadsheet: {
    label: 'Excel / CSV',
    color:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
};

export default function ReferenceManager({
  library,
  selectedDocId,
  defaultOcrLang = 'eng+urd',
  onAddDocument,
  onDeleteDocument,
  onResetSamples,
  onSelectForTest,
}: ReferenceManagerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadMode, setUploadMode] = useState<'file' | 'manual'>('file');

  // Extraction & OCR state
  const [ocrLang, setOcrLang] = useState<'eng+urd' | 'eng' | 'urd'>(defaultOcrLang);
  const [useVisionOcr, setUseVisionOcr] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStatus, setProgressStatus] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    setOcrLang(defaultOcrLang);
  }, [defaultOcrLang]);

  // Draft / Preview state before saving
  const [draftTitle, setDraftTitle] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftLanguage, setDraftLanguage] = useState<SupportedLanguage>('en');
  const [draftFormat, setDraftFormat] = useState<DocumentFormat>('text');
  const [draftFileName, setDraftFileName] = useState<string | undefined>(undefined);
  const [draftText, setDraftText] = useState('');
  const [draftSections, setDraftSections] = useState<ReferenceSection[]>([]);
  const [hasDraft, setHasDraft] = useState(false);

  // Library filter
  const [searchQuery, setSearchQuery] = useState('');

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setInfoMsg(null);
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

    const isImage = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) || file.type.startsWith('image/');
    const isPdf = ext === 'pdf' || file.type === 'application/pdf';
    const isDocx = ext === 'docx';
    const isSheet = ['xlsx', 'xls', 'csv'].includes(ext);

    if (!isImage && !isPdf && !isDocx && !isSheet) {
      setErrorMsg(
        `Unsupported file format ".${ext || 'unknown'}". Please upload JPG, PNG, WEBP, PDF, DOCX, XLSX, XLS, or CSV.`
      );
      return;
    }

    setIsProcessing(true);
    setProgressPercent(5);
    setProgressStatus(`Processing ${file.name}...`);

    try {
      let parsed: ParseFileResult;

      if (isImage) {
        let visionText: string | null = null;
        if (useVisionOcr) {
          setProgressPercent(25);
          setProgressStatus('Checking Vision AI OCR...');
          const fd = new FormData();
          fd.append('file', file);
          fd.append(
            'language',
            ocrLang === 'urd' ? 'Urdu' : ocrLang === 'eng' ? 'English' : 'English and Urdu'
          );
          const res = await fetch('/api/extract', { method: 'POST', body: fd });
          const data = await res.json();
          if (!data.fallbackToLocal && data.text) {
            visionText = data.text;
          } else if (data.reason) {
            setInfoMsg(data.reason);
          }
        }

        if (visionText) {
          parsed = {
            format: 'image',
            suggestedTitle: file.name.replace(/\.[^/.]+$/, ''),
            detectedLanguage: detectLanguage(visionText),
            fullText: visionText,
            sections: [
              { id: `sec-vis-${Date.now()}`, label: 'Vision OCR Text', content: visionText },
            ],
          };
          setProgressPercent(100);
          setProgressStatus('Vision OCR complete');
        } else {
          parsed = await extractTextFromImage(file, ocrLang, (pct, st) => {
            setProgressPercent(pct);
            setProgressStatus(st);
          });
        }
      } else if (isPdf) {
        parsed = await parsePdfFile(file, (pct, st) => {
          setProgressPercent(pct);
          setProgressStatus(st);
        });
      } else if (isDocx) {
        setProgressPercent(40);
        setProgressStatus('Extracting Word document...');
        parsed = await parseDocxFile(file);
        setProgressPercent(100);
      } else {
        setProgressPercent(40);
        setProgressStatus('Parsing spreadsheet rows...');
        parsed = await parseSpreadsheetFile(file);
        setProgressPercent(100);
      }

      setDraftTitle(parsed.suggestedTitle);
      setDraftFormat(parsed.format);
      setDraftLanguage(parsed.detectedLanguage);
      setDraftFileName(file.name);
      setDraftText(parsed.fullText);
      setDraftSections(parsed.sections);
      setDraftTags(parsed.detectedLanguage === 'ur' ? 'Urdu' : 'English');
      setHasDraft(true);
    } catch (err) {
      console.error(err);
      setErrorMsg(
        `Failed to parse "${file.name}". Please ensure the file is not password-protected or corrupted.`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveDraft = () => {
    const trimmedText = draftText.trim();
    if (!trimmedText) {
      setErrorMsg('Reference text cannot be empty. Please extract or enter text before saving.');
      return;
    }

    const title = draftTitle.trim() || 'Untitled Reference';
    const tags = draftTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const sections: ReferenceSection[] =
      draftSections.length > 1
        ? draftSections
        : [
            {
              id: `sec-${Date.now()}-1`,
              label: draftSections[0]?.label ?? 'Full Passage',
              content: trimmedText,
            },
          ];

    const newDoc: ReferenceDocument = {
      id: `doc-${Date.now()}`,
      title,
      format: uploadMode === 'manual' && !hasDraft ? 'text' : draftFormat,
      language: draftLanguage,
      tags: tags.length > 0 ? tags : [draftLanguage === 'ur' ? 'Urdu' : 'English'],
      fileName: draftFileName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      sections,
      fullText: trimmedText,
    };

    onAddDocument(newDoc);
    onSelectForTest(newDoc.id, sections[0]?.id);

    setDraftTitle('');
    setDraftTags('');
    setDraftText('');
    setDraftSections([]);
    setDraftFileName(undefined);
    setHasDraft(false);
    setErrorMsg(null);
    setInfoMsg(`Saved "${title}" to your Reference Library.`);
  };

  const filteredLibrary = library.filter((doc) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.tags.some((t) => t.toLowerCase().includes(q)) ||
      doc.fullText.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Upload / Manual Entry Card */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-100 dark:bg-violet-500/20 text-violet-600 dark:text-violet-300">
                <Upload className="w-4 h-4" />
              </span>
              Add Reference Material
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Source of truth: Images (OCR), PDF, Word (.docx), Excel/CSV, or pasted text.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-900 p-1 text-xs font-semibold border border-slate-200/60 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setUploadMode('file');
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                uploadMode === 'file'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              File Upload
            </button>
            <button
              type="button"
              onClick={() => {
                setUploadMode('manual');
                setDraftFormat('text');
                setDraftSections([]);
                setHasDraft(true);
                setErrorMsg(null);
              }}
              className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                uploadMode === 'manual'
                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Direct Paste
            </button>
          </div>
        </div>

        {uploadMode === 'file' && (
          <>
            {/* OCR Options Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5 border border-slate-200/70 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  OCR Script:
                </span>
                <select
                  value={ocrLang}
                  onChange={(e) => setOcrLang(e.target.value as 'eng+urd' | 'eng' | 'urd')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="eng+urd">English + Urdu</option>
                  <option value="eng">English Only</option>
                  <option value="urd">Urdu Only</option>
                </select>
              </div>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                <input
                  type="checkbox"
                  checked={useVisionOcr}
                  onChange={(e) => setUseVisionOcr(e.target.checked)}
                  className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <Sparkles className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                <span>Vision AI OCR</span>
              </label>
            </div>

            {/* Drag & Drop Zone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`group cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-all ${
                isDragging
                  ? 'border-violet-500 bg-violet-50/70 dark:bg-violet-500/10 scale-[1.01]'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 hover:border-indigo-400 dark:hover:border-cyan-500/60 hover:bg-indigo-50/40 dark:hover:bg-indigo-500/5'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,.docx,.xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
              <div className="flex justify-center gap-3 mb-3">
                <span className="p-2 rounded-xl bg-violet-100/80 dark:bg-violet-500/15 text-violet-600 dark:text-violet-300">
                  <ImageIcon className="w-5 h-5" />
                </span>
                <span className="p-2 rounded-xl bg-rose-100/80 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300">
                  <FileText className="w-5 h-5" />
                </span>
                <span className="p-2 rounded-xl bg-sky-100/80 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300">
                  <FileType className="w-5 h-5" />
                </span>
                <span className="p-2 rounded-xl bg-emerald-100/80 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  <FileSpreadsheet className="w-5 h-5" />
                </span>
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Drop reference file here, or{' '}
                <span className="text-indigo-600 dark:text-cyan-400 underline underline-offset-2">
                  browse
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                JPG, PNG, WEBP (OCR) · PDF · Word (.docx) · Excel (.xlsx/.xls) · CSV
              </p>
            </div>
          </>
        )}

        {/* Progress Bar */}
        {isProcessing && (
          <div className="mt-4 rounded-2xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-900 dark:text-indigo-200 mb-2">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {progressStatus}
              </span>
              <span>{progressPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-indigo-200/80 dark:bg-slate-800">
              <div
                className="h-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Alerts */}
        {errorMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs font-medium text-rose-800 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
        {infoMsg && (
          <div className="mt-3 flex items-start gap-2 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 p-3 text-xs font-medium text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {/* Editable Preview Before Saving */}
        {(hasDraft || uploadMode === 'manual') && (
          <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Verify & Edit Reference Text
              </span>
              {draftSections.length > 1 && (
                <span className="rounded-full bg-indigo-100 dark:bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                  {draftSections.length} sections detected
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                placeholder="Document title..."
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
              <select
                value={draftLanguage}
                onChange={(e) => setDraftLanguage(e.target.value as SupportedLanguage)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="en">English (LTR)</option>
                <option value="ur">Urdu (RTL)</option>
                <option value="mixed">Mixed (EN + UR)</option>
              </select>
            </div>

            <input
              type="text"
              placeholder="Tags (comma-separated, e.g. Biology, Chapter 2)"
              value={draftTags}
              onChange={(e) => setDraftTags(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            />

            <textarea
              rows={5}
              dir={draftLanguage === 'ur' ? 'rtl' : 'ltr'}
              placeholder="Paste or edit the correct reference passage here..."
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                if (draftSections.length <= 1) {
                  setDraftLanguage(detectLanguage(e.target.value));
                }
              }}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setHasDraft(false);
                  setDraftText('');
                  setDraftTitle('');
                  setDraftSections([]);
                }}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:brightness-110 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Save to Library
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Saved Reference Library */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0f172a] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300">
              <BookOpen className="w-4 h-4" />
            </span>
            Reference Library ({library.length})
          </h3>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter library..."
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onResetSamples}
              title="Restore built-in sample documents"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>

        <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
          {filteredLibrary.length === 0 ? (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-6">
              No matching reference documents found.
            </p>
          ) : (
            filteredLibrary.map((doc) => {
              const badge = FORMAT_BADGE[doc.format];
              const isSelected = doc.id === selectedDocId;
              return (
                <div
                  key={doc.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? 'border-indigo-500 dark:border-cyan-400 bg-indigo-50/50 dark:bg-indigo-500/10 ring-1 ring-indigo-500/20 dark:ring-cyan-400/20'
                      : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          dir={doc.language === 'ur' ? 'rtl' : 'ltr'}
                          className="text-sm font-bold text-slate-900 dark:text-white truncate"
                        >
                          {doc.title}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                        <span className="rounded-full bg-slate-200/70 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 uppercase">
                          {doc.language}
                        </span>
                        {doc.sections.length > 1 && (
                          <span className="rounded-full bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                            {doc.sections.length} sections
                          </span>
                        )}
                      </div>
                      <p
                        dir={doc.language === 'ur' ? 'rtl' : 'ltr'}
                        className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed"
                      >
                        {doc.fullText}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectForTest(doc.id, doc.sections[0]?.id)}
                        className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-cyan-400'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Use Target'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteDocument(doc.id)}
                        title="Delete reference"
                        className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
