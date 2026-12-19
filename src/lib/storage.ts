import { AppSettings, EvaluationResult, ReferenceDocument } from '@/types/vericheck';
import { SAMPLE_DOCUMENTS } from './sample-data';

const STORAGE_KEY = 'vericheck_reference_library_v1';
const SETTINGS_KEY = 'vericheck_app_settings_v1';
const HISTORY_KEY = 'vericheck_eval_history_v1';

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'light',
  defaultEvaluationMode: 'standard',
  defaultSpeechLang: 'en-US',
  defaultOcrLang: 'eng+urd',
  autoMatchByDefault: false,
  showGrammarInsights: true,
  autoScrollToResults: true,
};

export function loadLibrary(): ReferenceDocument[] {
  if (typeof window === 'undefined') {
    return SAMPLE_DOCUMENTS;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_DOCUMENTS));
      return SAMPLE_DOCUMENTS;
    }
    const parsed = JSON.parse(raw) as ReferenceDocument[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SAMPLE_DOCUMENTS;
    }
    return parsed;
  } catch {
    return SAMPLE_DOCUMENTS;
  }
}

export function saveLibrary(docs: ReferenceDocument[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
  } catch (err) {
    console.error('Failed to save library to localStorage:', err);
  }
}

export function addDocumentToLibrary(doc: ReferenceDocument): ReferenceDocument[] {
  const current = loadLibrary();
  const updated = [doc, ...current];
  saveLibrary(updated);
  return updated;
}

export function deleteDocumentFromLibrary(id: string): ReferenceDocument[] {
  const current = loadLibrary();
  const updated = current.filter((d) => d.id !== id);
  saveLibrary(updated);
  return updated;
}

export function resetLibraryToSamples(): ReferenceDocument[] {
  saveLibrary(SAMPLE_DOCUMENTS);
  return SAMPLE_DOCUMENTS;
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_APP_SETTINGS;
    return { ...DEFAULT_APP_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save settings:', err);
  }
}

export function loadEvalHistory(): EvaluationResult[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as EvaluationResult[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addEvalHistory(item: EvaluationResult): EvaluationResult[] {
  const current = loadEvalHistory();
  const updated = [item, ...current].slice(0, 20);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    } catch {
      // ignore quota errors
    }
  }
  return updated;
}

export function clearEvalHistory(): EvaluationResult[] {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(HISTORY_KEY);
  }
  return [];
}

