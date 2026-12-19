export type DocumentFormat = 'text' | 'image' | 'pdf' | 'docx' | 'spreadsheet';

export type SupportedLanguage = 'en' | 'ur' | 'mixed';

export type EvaluationMode = 'standard' | 'deep-ai';

export interface ReferenceSection {
  id: string;
  label: string; // e.g., "Page 1", "Sheet1 · Row 2", "Full Passage"
  content: string;
  metadata?: {
    pageNumber?: number;
    sheetName?: string;
    rowIndex?: number;
    question?: string;
    answer?: string;
  };
}

export interface ReferenceDocument {
  id: string;
  title: string;
  format: DocumentFormat;
  language: SupportedLanguage;
  tags: string[];
  fileName?: string;
  createdAt: string;
  updatedAt: string;
  sections: ReferenceSection[];
  fullText: string;
  isSample?: boolean;
}

export type DiffTokenType =
  | 'match'
  | 'missing'
  | 'wrong'
  | 'extra'
  | 'skipped_sentence';

export interface DiffToken {
  id: string;
  type: DiffTokenType;
  expected?: string; // What was in the reference text
  actual?: string; // What the user wrote/spoke
  displayText: string;
  explanation?: string;
  sentenceIndex?: number;
}

export type MistakeCategory =
  | 'missing'
  | 'wrong'
  | 'extra'
  | 'skipped_sentence'
  | 'grammar';

export interface MistakeItem {
  id: string;
  category: MistakeCategory;
  severity: 'high' | 'medium' | 'low';
  title: string;
  actualWritten: string;
  expectedText: string;
  explanation: string;
  positionLabel: string;
}

export interface GrammarIssue {
  id: string;
  type:
    | 'grammar'
    | 'tense'
    | 'agreement'
    | 'article'
    | 'preposition'
    | 'punctuation'
    | 'spelling'
    | 'repetition';
  snippet: string;
  suggestion: string;
  explanation: string;
  offset?: number;
}

export interface MatchedSourceInfo {
  documentId: string;
  documentTitle: string;
  sectionId: string;
  sectionLabel: string;
  format: DocumentFormat;
  confidence: number; // 0-100
  isAutoMatched: boolean;
}

export interface EvaluationSummary {
  accuracyPercent: number;
  totalReferenceWords: number;
  totalAttemptWords: number;
  matchedWordsCount: number;
  missingWordsCount: number;
  wrongOrExtraWordsCount: number;
  skippedSentencesCount: number;
  grammarIssuesCount: number;
}

export interface EvaluationResult {
  id: string;
  evaluatedAt: string;
  modeUsed: EvaluationMode;
  aiFallbackReason?: string;
  aiFeedbackSummary?: string;
  language: SupportedLanguage;
  matchedSource: MatchedSourceInfo;
  referenceText: string;
  attemptText: string;
  correctedFullText: string;
  summary: EvaluationSummary;
  diffTokens: DiffToken[];
  mistakes: MistakeItem[];
  grammarIssues: GrammarIssue[];
}

export interface ParsedSpreadsheetSheet {
  name: string;
  headers: string[];
  rows: string[][];
}

export interface ParseFileResult {
  format: DocumentFormat;
  suggestedTitle: string;
  detectedLanguage: SupportedLanguage;
  sections: ReferenceSection[];
  fullText: string;
  spreadsheetSheets?: ParsedSpreadsheetSheet[];
}

export type ThemePreference = 'light' | 'dark' | 'system';

export interface AppSettings {
  theme: ThemePreference;
  defaultEvaluationMode: EvaluationMode;
  defaultSpeechLang: 'en-US' | 'en-GB' | 'ur-PK';
  defaultOcrLang: 'eng+urd' | 'eng' | 'urd';
  autoMatchByDefault: boolean;
  showGrammarInsights: boolean;
  autoScrollToResults: boolean;
}

