Build a responsive web application in Next.js (App Router) and Tailwind CSS called "VeriCheck" (Text & Voice Passage Evaluator) that allows users to upload or input their correct reference material first (via Images, PDF, Word Docs, Excel/CSV, or plain text), and then submit their written text OR speak/dictate their test/passage aloud using voice features to compare against that reference material and highlight every mistake clearly.

### Core Features & User Flow:

1. **Reference Material Library & Multi-Format Upload (Source of Truth):**
   - Users can pre-upload and save their correct reference notes, books, or answer keys into a **"Reference Material"** section before taking a test.
   - **Supported Upload Formats:**
     - **Images (`JPG`, `PNG`, `WEBP`):** Extract text automatically using OCR (`tesseract.js` on client/server or Vision API fallback) for both English and Urdu scripts, showing an editable extracted-text preview so the user can verify or tweak it before saving.
     - **PDF Documents (`.pdf`):** Parse multi-page PDFs (using `pdf-parse` / `pdfjs-dist`) and split them into selectable pages, chapters, or passages.
     - **Word Documents (`.docx`):** Extract clean paragraphs and headings (using `mammoth`).
     - **Excel & Spreadsheets (`.xlsx`, `.xls`, `.csv`):** Parse rows/columns (using `xlsx`)—ideal for Q&A pairs, vocabulary lists, idioms, or sentence sets—allowing users to pick a specific sheet, row range, or question-answer set as the test target.
     - **Direct Paste / Manual Entry:** Paste or type reference text directly.
   - **Reference Management & Auto-Matching:**
     - Save uploaded materials in a local/persistent Reference Library (`localStorage` / IndexedDB with clean data models ready for database sync) with titles, tags, and preview snippets.
     - When taking a test, the user can either **select a specific uploaded document/section/row** OR choose **"Auto-Match from Library"** so the system automatically finds the closest matching passage/topic from their uploaded files based on what they wrote or spoke.

2. **User Attempt Area (Text Paste/Type & Voice Dictation):**
   - **Text Mode:** User pastes or types their written attempt directly.
   - **Voice Mode:** User can click "Start Speaking / Record" using Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with live interim transcript preview, pause/resume/clear controls, and optional audio recording playback (`MediaRecorder`) so they can re-listen to what they spoke. Support language selection (e.g., English and Urdu) so spoken words are transcribed accurately.

3. **Comparison, Diff & Error Detection Engine:**
   - Compare the user's submitted text (typed or voice-transcribed) against the matched/selected reference text from their uploaded file (and also run grammar/punctuation/word-usage checks, especially for English submissions).
   - Detect and visually distinguish:
     - **Missing Words:** Words present in the reference text that the user skipped, showing the exact missing word and where it belonged.
     - **Extra / Wrong Words:** Words the user added or mispronounced/misspelled, showing what the user wrote/said vs. what the actual word was in the reference text.
     - **Skipped Lines / Sentences / Clauses:** Entire lines or sentences from the reference text that were omitted by the user, clearly flagged with their position and actual text.
     - **English Grammar & Style Points:** When evaluating English text/speech, note grammar, tense, agreement, article, preposition, and punctuation issues with clear explanations and corrections.

4. **Interactive Results & Side-by-Side View:**
   - **Matched Source Banner:** Shows which uploaded file, page, or Excel row the test was evaluated against, along with match confidence.
   - **Summary Cards:** Accuracy score (%), Total Words, Missing Words count, Wrong/Extra Words count, Skipped Sentences count, and Grammar Issues count.
   - **Annotated Diff View:** Color-coded inline view highlighting missing words, wrong/replaced words, extra words, and skipped sentences—hovering or clicking any highlight shows a tooltip/card with: *"What you wrote/spoke"*, *"Actual text"*, and *"Issue type"*.
   - **Corrected Full Text Panel:** Clean, readable final corrected version with a one-click "Copy Corrected Text" button.
   - **Detailed Mistake Log:** Filterable list of every mistake (All, Missing Words, Wrong Words, Skipped Lines/Sentences, Grammar) so the user can review each point systematically.

### Hybrid Evaluation Architecture (Instant Local + AI-Ready API):
- **Layer 1 — Instant Client/Server File Parsing & Alignment Engine:** Fast local parsers (`pdfjs-dist`, `mammoth`, `xlsx`, `tesseract.js`) + zero-latency word-level and sentence-level alignment algorithms alongside foundational English grammar/punctuation rules so users get immediate feedback without needing an external API key to start.
- **Layer 2 — Smart AI Evaluation & Vision OCR Route (`/api/evaluate` & `/api/extract`):** Create clean Next.js API routes with an optional toggle ("Standard Check" vs. "Deep AI Grammar, OCR & Speech Check") that can connect to an LLM/Vision API via environment variables (`OPENAI_API_KEY` or `GEMINI_API_KEY`) for high-accuracy handwriting/Urdu image OCR, complex spoken English transcripts, context-aware grammar, and subtle pronunciation/transcription errors—falling back gracefully to Layer 1 if no API key is configured.

### UI/UX & Technical Requirements:
- **Tech Stack:** Next.js (App Router), Tailwind CSS, TypeScript, and clean modular React components.
- **Design & Responsiveness:** Modern, clean, distraction-free UI with drag-and-drop file upload dropzones, well-aligned cards, clear visual hierarchy, high-contrast badges for error types, RTL/LTR friendly text handling (including clean support for Urdu script as well as English), and full responsiveness across mobile, tablet, laptop, and desktop screens.
- **Sample Data & Edge Cases:** Include 2–3 built-in sample passages/documents (one English, one Urdu, and a sample Q&A sheet) so the user can test immediately with one click, plus handle empty inputs, unsupported file alerts, OCR loading progress bars, browser speech recognition fallback messages, and long passages smoothly.

Start by setting up the project structure, installing the needed document/OCR parsing libraries, creating clean modular components for the Reference Upload & Library manager, input/voice panel, hybrid comparison/grammar analyzer, and annotated results view, and make sure the app runs without errors.