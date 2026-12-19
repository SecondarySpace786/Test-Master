import {
  ParseFileResult,
  ParsedSpreadsheetSheet,
  ReferenceSection,
  SupportedLanguage,
} from '@/types/vericheck';

export function detectLanguage(text: string): SupportedLanguage {
  const urduMatches = text.match(/[\u0600-\u06FF]/g)?.length ?? 0;
  const latinMatches = text.match(/[a-zA-Z]/g)?.length ?? 0;

  if (urduMatches > 10 && latinMatches > 15) {
    return urduMatches > latinMatches * 0.4 ? 'mixed' : 'en';
  }
  if (urduMatches > latinMatches) {
    return 'ur';
  }
  return 'en';
}

export function cleanBaseTitle(fileName: string): string {
  return fileName.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Reference';
}

export async function extractTextFromImage(
  file: File,
  ocrLanguage: 'eng' | 'urd' | 'eng+urd' = 'eng+urd',
  onProgress?: (percent: number, status: string) => void
): Promise<ParseFileResult> {
  onProgress?.(5, 'Initializing OCR engine...');
  const Tesseract = await import('tesseract.js');

  const worker = await Tesseract.createWorker(ocrLanguage, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(Math.round(15 + m.progress * 85), 'Recognizing text from image...');
      } else if (m.status) {
        onProgress?.(10, m.status);
      }
    },
  });

  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    const cleaned = text.trim();
    onProgress?.(100, 'OCR complete');

    return {
      format: 'image',
      suggestedTitle: cleanBaseTitle(file.name),
      detectedLanguage: detectLanguage(cleaned),
      fullText: cleaned,
      sections: [
        {
          id: `sec-${Date.now()}-1`,
          label: 'Extracted Image Text',
          content: cleaned,
        },
      ],
    };
  } finally {
    await worker.terminate();
  }
}

export async function parsePdfFile(
  file: File,
  onProgress?: (percent: number, status: string) => void
): Promise<ParseFileResult> {
  onProgress?.(10, 'Loading PDF parser...');
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;

  const sections: ReferenceSection[] = [];
  const allPagesText: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    onProgress?.(
      Math.round(15 + (pageNum / pdf.numPages) * 80),
      `Extracting page ${pageNum} of ${pdf.numPages}...`
    );
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    let lastY: number | null = null;
    const lines: string[] = [];
    let currentLine = '';

    for (const item of textContent.items) {
      if (!('str' in item)) continue;
      const str = item.str;
      const y = Array.isArray(item.transform) ? item.transform[5] : null;

      if (lastY !== null && y !== null && Math.abs(y - lastY) > 5) {
        if (currentLine.trim()) lines.push(currentLine.trim());
        currentLine = str;
      } else {
        currentLine += (currentLine && !currentLine.endsWith(' ') && !str.startsWith(' ') ? ' ' : '') + str;
      }
      lastY = y;
    }
    if (currentLine.trim()) lines.push(currentLine.trim());

    const pageText = lines.join('\n').trim();
    if (pageText) {
      allPagesText.push(pageText);
      sections.push({
        id: `sec-pdf-${Date.now()}-${pageNum}`,
        label: `Page ${pageNum}`,
        content: pageText,
        metadata: { pageNumber: pageNum },
      });
    }
  }

  const fullText = allPagesText.join('\n\n');
  onProgress?.(100, 'PDF extracted');

  if (sections.length === 0) {
    sections.push({
      id: `sec-pdf-${Date.now()}-empty`,
      label: 'Page 1 (No embedded text found — try Image OCR for scanned PDFs)',
      content: '',
      metadata: { pageNumber: 1 },
    });
  }

  return {
    format: 'pdf',
    suggestedTitle: cleanBaseTitle(file.name),
    detectedLanguage: detectLanguage(fullText),
    sections,
    fullText,
  };
}

export async function parseDocxFile(file: File): Promise<ParseFileResult> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();

  const rawResult = await mammoth.extractRawText({ arrayBuffer });
  const fullText = rawResult.value.trim();

  // Split into logical passages/sections by double newlines or headings
  const paragraphs = fullText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const sections: ReferenceSection[] = [];
  if (paragraphs.length <= 1) {
    sections.push({
      id: `sec-docx-${Date.now()}-1`,
      label: 'Full Document',
      content: fullText,
    });
  } else {
    // Group into ~3-paragraph passages or individual sections if short
    if (paragraphs.length <= 6) {
      paragraphs.forEach((p, idx) => {
        sections.push({
          id: `sec-docx-${Date.now()}-${idx + 1}`,
          label: `Section ${idx + 1}`,
          content: p,
        });
      });
    } else {
      const chunkSize = 3;
      for (let i = 0; i < paragraphs.length; i += chunkSize) {
        const chunk = paragraphs.slice(i, i + chunkSize).join('\n\n');
        sections.push({
          id: `sec-docx-${Date.now()}-${i}`,
          label: `Passage ${Math.floor(i / chunkSize) + 1}`,
          content: chunk,
        });
      }
    }
  }

  return {
    format: 'docx',
    suggestedTitle: cleanBaseTitle(file.name),
    detectedLanguage: detectLanguage(fullText),
    sections,
    fullText,
  };
}

export async function parseSpreadsheetFile(file: File): Promise<ParseFileResult> {
  const XLSX = await import('xlsx');
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array' });

  const spreadsheetSheets: ParsedSpreadsheetSheet[] = [];
  const sections: ReferenceSection[] = [];
  const allTexts: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    const cleanRows = rawRows
      .map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : []))
      .filter((row) => row.some((cell) => cell.length > 0));

    if (cleanRows.length === 0) continue;

    const headers = cleanRows[0];
    const dataRows = cleanRows.slice(1);

    spreadsheetSheets.push({
      name: sheetName,
      headers,
      rows: dataRows.length > 0 ? dataRows : [headers],
    });

    // Detect Q&A columns if present
    const qIdx = headers.findIndex((h) => /question|prompt|topic|term|word|title/i.test(h));
    const aIdx = headers.findIndex((h) => /answer|reference|passage|definition|text|meaning/i.test(h));

    const effectiveRows = dataRows.length > 0 ? dataRows : [headers];
    effectiveRows.forEach((row, idx) => {
      const rowNum = dataRows.length > 0 ? idx + 2 : idx + 1;
      let content = '';
      let label = `${sheetName} · Row ${rowNum}`;
      let question: string | undefined;
      let answer: string | undefined;

      if (qIdx >= 0 && aIdx >= 0 && row[aIdx]) {
        question = row[qIdx] || `Item ${idx + 1}`;
        answer = row[aIdx];
        content = answer;
        label = `${sheetName} · Row ${rowNum} (${question.slice(0, 36)}${question.length > 36 ? '...' : ''})`;
      } else {
        content = row.filter(Boolean).join(' — ');
        if (row[0]) {
          label = `${sheetName} · Row ${rowNum} (${row[0].slice(0, 32)}${row[0].length > 32 ? '...' : ''})`;
        }
      }

      if (content.trim()) {
        allTexts.push(content.trim());
        sections.push({
          id: `sec-xls-${Date.now()}-${sheetName}-${rowNum}`,
          label,
          content: content.trim(),
          metadata: {
            sheetName,
            rowIndex: rowNum,
            question,
            answer,
          },
        });
      }
    });
  }

  const fullText = allTexts.join('\n');

  return {
    format: 'spreadsheet',
    suggestedTitle: cleanBaseTitle(file.name),
    detectedLanguage: detectLanguage(fullText),
    sections,
    fullText,
    spreadsheetSheets,
  };
}
