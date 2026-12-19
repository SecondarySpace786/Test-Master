import {
  DiffToken,
  EvaluationResult,
  GrammarIssue,
  MatchedSourceInfo,
  MistakeItem,
  ReferenceDocument,
  ReferenceSection,
  SupportedLanguage,
} from '@/types/vericheck';
import { detectLanguage } from './file-parsers';

function normalizeWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip Urdu/Arabic diacritics
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/^[.,!?;:'"()\[\]{}«»۔،؟\-–—]+|[.,!?;:'"()\[\]{}«»۔،؟\-–—]+$/g, '')
    .trim();
}

function tokenizeWords(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function splitSentences(text: string): string[] {
  // Split on English (. ! ?) and Urdu (۔ ؟) sentence boundaries or newlines
  const raw = text
    .replace(/([.!?۔؟]+)\s+/g, '$1\n')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  return raw;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function findBestMatchingSection(
  attemptText: string,
  library: ReferenceDocument[]
): {
  document: ReferenceDocument;
  section: ReferenceSection;
  confidence: number;
} | null {
  const attemptWords = tokenizeWords(attemptText)
    .map(normalizeWord)
    .filter((w) => w.length > 1);

  if (attemptWords.length === 0 || library.length === 0) {
    return null;
  }

  const attemptSet = new Set(attemptWords);
  let bestMatch: {
    document: ReferenceDocument;
    section: ReferenceSection;
    confidence: number;
  } | null = null;

  for (const doc of library) {
    const sectionsToCheck =
      doc.sections.length > 0
        ? doc.sections
        : [{ id: `${doc.id}-full`, label: 'Full Document', content: doc.fullText }];

    for (const sec of sectionsToCheck) {
      const refWords = tokenizeWords(sec.content)
        .map(normalizeWord)
        .filter((w) => w.length > 1);
      if (refWords.length === 0) continue;

      const refSet = new Set(refWords);
      let intersection = 0;
      for (const w of attemptSet) {
        if (refSet.has(w)) intersection++;
      }

      const attemptCoverage = intersection / attemptSet.size;
      const refCoverage = intersection / refSet.size;
      const jaccard = intersection / (attemptSet.size + refSet.size - intersection || 1);

      // Weighted score favoring how much of the user's attempt matches this section
      const score = Math.round((attemptCoverage * 0.55 + refCoverage * 0.25 + jaccard * 0.2) * 100);

      if (!bestMatch || score > bestMatch.confidence) {
        bestMatch = {
          document: doc,
          section: sec,
          confidence: Math.min(99, Math.max(score, intersection > 0 ? 15 : 0)),
        };
      }
    }
  }

  return bestMatch;
}

export function analyzeEnglishGrammar(text: string): GrammarIssue[] {
  const issues: GrammarIssue[] = [];
  if (!text.trim()) return issues;

  // 1. Repeated consecutive words
  const repeatRegex = /\b([a-zA-Z]+)\s+\1\b/gi;
  let match: RegExpExecArray | null;
  while ((match = repeatRegex.exec(text)) !== null) {
    issues.push({
      id: `gram-rep-${match.index}`,
      type: 'repetition',
      snippet: match[0],
      suggestion: match[1],
      explanation: `The word "${match[1]}" is repeated twice in a row.`,
      offset: match.index,
    });
  }

  // 2. Indefinite article a/an checks
  const aVowelRegex = /\b(a)\s+([aeiou][a-z]+)\b/gi;
  while ((match = aVowelRegex.exec(text)) !== null) {
    const nextWord = match[2].toLowerCase();
    // Skip words with consonant "yu" sound like university, user, uniform, unique, euro, one
    if (!/^(uni|use|user|usu|uti|euro|one|once)/.test(nextWord)) {
      issues.push({
        id: `gram-an-${match.index}`,
        type: 'article',
        snippet: match[0],
        suggestion: `an ${match[2]}`,
        explanation: `Use "an" instead of "a" before vowel sound "${match[2]}".`,
        offset: match.index,
      });
    }
  }

  const anConsonantRegex = /\b(an)\s+([bcdfghjklmnpqrstvwxyz][a-z]+)\b/gi;
  while ((match = anConsonantRegex.exec(text)) !== null) {
    const nextWord = match[2].toLowerCase();
    // Skip silent-h words like hour, honest, honor, heir
    if (!/^(hour|honest|honor|honour|heir)/.test(nextWord)) {
      issues.push({
        id: `gram-a-${match.index}`,
        type: 'article',
        snippet: match[0],
        suggestion: `a ${match[2]}`,
        explanation: `Use "a" instead of "an" before consonant sound "${match[2]}".`,
        offset: match.index,
      });
    }
  }

  // 3. Common subject-verb agreement patterns
  const svaPatterns: Array<{
    regex: RegExp;
    suggestion: (m: RegExpExecArray) => string;
    explanation: string;
  }> = [
    {
      regex: /\b(he|she|it)\s+(are|were|have|do|don't|go|make|describe|heat|use|need|want|seem)\b/gi,
      suggestion: (m) => {
        const map: Record<string, string> = {
          are: 'is',
          were: 'was',
          have: 'has',
          do: 'does',
          "don't": "doesn't",
          go: 'goes',
          make: 'makes',
          describe: 'describes',
          heat: 'heats',
          use: 'uses',
          need: 'needs',
          want: 'wants',
          seem: 'seems',
        };
        return `${m[1]} ${map[m[2].toLowerCase()] ?? m[2] + 's'}`;
      },
      explanation: 'Singular third-person subject requires a singular verb.',
    },
    {
      regex: /\b(they|we|plants|people|students|oceans|rivers|clouds|cycles)\s+(is|was|has|does|doesn't|uses|makes|describes|heats|falls)\b/gi,
      suggestion: (m) => {
        const map: Record<string, string> = {
          is: 'are',
          was: 'were',
          has: 'have',
          does: 'do',
          "doesn't": "don't",
          uses: 'use',
          makes: 'make',
          describes: 'describe',
          heats: 'heat',
          falls: 'fall',
        };
        return `${m[1]} ${map[m[2].toLowerCase()] ?? m[2]}`;
      },
      explanation: 'Plural subject requires a plural verb form.',
    },
    {
      regex: /\b(water cycle|solar energy|the process|gravity|science)\s+(describe|heat|pull|keep|use|fall|cause)\b/gi,
      suggestion: (m) => `${m[1]} ${m[2]}s`,
      explanation: 'Singular noun subject requires the -s verb ending in present simple tense.',
    },
  ];

  for (const pat of svaPatterns) {
    while ((match = pat.regex.exec(text)) !== null) {
      issues.push({
        id: `gram-sva-${match.index}-${match[1]}`,
        type: 'agreement',
        snippet: match[0],
        suggestion: pat.suggestion(match),
        explanation: pat.explanation,
        offset: match.index,
      });
    }
  }

  // 4. Common preposition / redundancy issues
  const prepPatterns: Array<{
    regex: RegExp;
    suggestion: string;
    explanation: string;
    type: GrammarIssue['type'];
  }> = [
    {
      regex: /\bdiscuss about\b/gi,
      suggestion: 'discuss',
      explanation: '"Discuss" is transitive and does not take "about".',
      type: 'preposition',
    },
    {
      regex: /\breturn back\b/gi,
      suggestion: 'return',
      explanation: '"Return" already means "go/come back"; "back" is redundant.',
      type: 'grammar',
    },
    {
      regex: /\bdepends of\b/gi,
      suggestion: 'depends on',
      explanation: 'Use the preposition "on" with "depends".',
      type: 'preposition',
    },
    {
      regex: /\bmore better\b/gi,
      suggestion: 'better',
      explanation: 'Avoid double comparatives; use "better" alone.',
      type: 'grammar',
    },
    {
      regex: /\bdidn't\s+(went|saw|did|had|made|took|wrote|spoke)\b/gi,
      suggestion: "didn't + base verb",
      explanation: 'Use the base form of the verb after "didn\'t" (e.g., "didn\'t go").',
      type: 'tense',
    },
  ];

  for (const p of prepPatterns) {
    while ((match = p.regex.exec(text)) !== null) {
      issues.push({
        id: `gram-prep-${match.index}`,
        type: p.type,
        snippet: match[0],
        suggestion: p.suggestion,
        explanation: p.explanation,
        offset: match.index,
      });
    }
  }

  // 5. Standalone lowercase "i"
  const lowerIRegex = /(?:^|\s)(i)(?=\s|['’]|$)/g;
  while ((match = lowerIRegex.exec(text)) !== null) {
    issues.push({
      id: `gram-cap-i-${match.index}`,
      type: 'punctuation',
      snippet: 'i',
      suggestion: 'I',
      explanation: 'The pronoun "I" should always be capitalized.',
      offset: match.index,
    });
  }

  // 6. Missing terminal punctuation
  const trimmed = text.trim();
  if (trimmed.length > 15 && !/[.!?]$/.test(trimmed)) {
    issues.push({
      id: 'gram-end-punct',
      type: 'punctuation',
      snippet: trimmed.slice(-18),
      suggestion: `${trimmed.slice(-18)}.`,
      explanation: 'The passage ends without terminal punctuation (., !, or ?).',
    });
  }

  return issues;
}

interface RawOp {
  op: 'equal' | 'delete' | 'insert';
  refWord?: string;
  attWord?: string;
}

function alignWordSequences(refWords: string[], attWords: string[]): RawOp[] {
  const m = refWords.length;
  const n = attWords.length;
  const refNorm = refWords.map(normalizeWord);
  const attNorm = attWords.map(normalizeWord);

  // Guard for very long passages: fall back to chunked LCS if m*n > 400_000
  if (m * n > 400_000) {
    return greedyAlign(refWords, attWords, refNorm, attNorm);
  }

  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (refNorm[i - 1] === attNorm[j - 1] && refNorm[i - 1].length > 0) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
      }
    }
  }

  const ops: RawOp[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && refNorm[i - 1] === attNorm[j - 1] && refNorm[i - 1].length > 0) {
      ops.push({ op: 'equal', refWord: refWords[i - 1], attWord: attWords[j - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      ops.push({ op: 'insert', attWord: attWords[j - 1] });
      j--;
    } else if (i > 0) {
      ops.push({ op: 'delete', refWord: refWords[i - 1] });
      i--;
    }
  }

  ops.reverse();
  return ops;
}

function greedyAlign(
  refWords: string[],
  attWords: string[],
  refNorm: string[],
  attNorm: string[]
): RawOp[] {
  const ops: RawOp[] = [];
  let i = 0;
  let j = 0;
  const window = 18;

  while (i < refWords.length && j < attWords.length) {
    if (refNorm[i] === attNorm[j]) {
      ops.push({ op: 'equal', refWord: refWords[i], attWord: attWords[j] });
      i++;
      j++;
      continue;
    }

    let foundRef = -1;
    let foundAtt = -1;
    for (let k = 1; k <= window; k++) {
      if (j + k < attWords.length && refNorm[i] === attNorm[j + k]) {
        foundAtt = j + k;
        break;
      }
      if (i + k < refWords.length && refNorm[i + k] === attNorm[j]) {
        foundRef = i + k;
        break;
      }
    }

    if (foundAtt !== -1) {
      while (j < foundAtt) {
        ops.push({ op: 'insert', attWord: attWords[j++] });
      }
    } else if (foundRef !== -1) {
      while (i < foundRef) {
        ops.push({ op: 'delete', refWord: refWords[i++] });
      }
    } else {
      ops.push({ op: 'delete', refWord: refWords[i++] });
      ops.push({ op: 'insert', attWord: attWords[j++] });
    }
  }

  while (i < refWords.length) ops.push({ op: 'delete', refWord: refWords[i++] });
  while (j < attWords.length) ops.push({ op: 'insert', attWord: attWords[j++] });

  return ops;
}

export function evaluateAttempt(params: {
  referenceText: string;
  attemptText: string;
  matchedSource: MatchedSourceInfo;
  language?: SupportedLanguage;
}): EvaluationResult {
  const { referenceText, attemptText, matchedSource } = params;
  const language = params.language ?? detectLanguage(referenceText || attemptText);

  const refSentences = splitSentences(referenceText);
  const attWordsAll = tokenizeWords(attemptText);
  const attNormSet = new Set(attWordsAll.map(normalizeWord).filter(Boolean));

  // Detect completely skipped sentences
  const skippedSentenceIndices = new Set<number>();
  const activeRefSentences: Array<{ index: number; text: string }> = [];

  refSentences.forEach((sentence, idx) => {
    const sWords = tokenizeWords(sentence).map(normalizeWord).filter((w) => w.length > 1);
    if (sWords.length >= 4) {
      const hits = sWords.filter((w) => attNormSet.has(w)).length;
      if (hits / sWords.length < 0.25) {
        skippedSentenceIndices.add(idx);
        return;
      }
    }
    activeRefSentences.push({ index: idx, text: sentence });
  });

  // Align active reference words against attempt words
  const activeRefWords = tokenizeWords(activeRefSentences.map((s) => s.text).join(' '));
  const rawOps = alignWordSequences(activeRefWords, attWordsAll);

  // Convert rawOps into DiffTokens, pairing adjacent delete+insert into 'wrong'
  const diffTokens: DiffToken[] = [];
  const mistakes: MistakeItem[] = [];

  let tokenSeq = 0;
  let k = 0;
  let matchedWordsCount = 0;
  let missingWordsCount = 0;
  let wrongOrExtraWordsCount = 0;

  while (k < rawOps.length) {
    const cur = rawOps[k];

    if (cur.op === 'equal') {
      matchedWordsCount++;
      diffTokens.push({
        id: `tok-${tokenSeq++}`,
        type: 'match',
        expected: cur.refWord,
        actual: cur.attWord,
        displayText: cur.refWord ?? cur.attWord ?? '',
      });
      k++;
      continue;
    }

    // Collect consecutive deletes and inserts to pair substitutions
    const deletes: string[] = [];
    const inserts: string[] = [];
    while (k < rawOps.length && rawOps[k].op !== 'equal') {
      if (rawOps[k].op === 'delete' && rawOps[k].refWord) {
        deletes.push(rawOps[k].refWord!);
      } else if (rawOps[k].op === 'insert' && rawOps[k].attWord) {
        inserts.push(rawOps[k].attWord!);
      }
      k++;
    }

    const pairCount = Math.min(deletes.length, inserts.length);
    for (let p = 0; p < pairCount; p++) {
      const expected = deletes[p];
      const actual = inserts[p];
      const dist = levenshtein(normalizeWord(expected), normalizeWord(actual));
      const isClose = dist <= 2;
      wrongOrExtraWordsCount++;

      const id = `tok-${tokenSeq++}`;
      diffTokens.push({
        id,
        type: 'wrong',
        expected,
        actual,
        displayText: actual,
        explanation: isClose
          ? `Possible misspelling or mispronunciation of "${expected}".`
          : `Replaced "${expected}" with "${actual}".`,
      });

      mistakes.push({
        id: `m-${id}`,
        category: 'wrong',
        severity: 'high',
        title: `Wrong word: "${actual}"`,
        actualWritten: actual,
        expectedText: expected,
        explanation: isClose
          ? `You wrote/spoke "${actual}", which is close to "${expected}" (possible spelling or speech recognition slip).`
          : `Expected "${expected}", but you wrote/spoke "${actual}".`,
        positionLabel: `Word #${tokenSeq}`,
      });
    }

    for (let p = pairCount; p < deletes.length; p++) {
      const expected = deletes[p];
      missingWordsCount++;
      const id = `tok-${tokenSeq++}`;
      diffTokens.push({
        id,
        type: 'missing',
        expected,
        displayText: expected,
        explanation: `Missing word "${expected}" from reference text.`,
      });
      mistakes.push({
        id: `m-${id}`,
        category: 'missing',
        severity: 'medium',
        title: `Missing word: "${expected}"`,
        actualWritten: '(omitted)',
        expectedText: expected,
        explanation: `You skipped the word "${expected}" from the reference passage.`,
        positionLabel: `Word #${tokenSeq}`,
      });
    }

    for (let p = pairCount; p < inserts.length; p++) {
      const actual = inserts[p];
      wrongOrExtraWordsCount++;
      const id = `tok-${tokenSeq++}`;
      diffTokens.push({
        id,
        type: 'extra',
        actual,
        displayText: actual,
        explanation: `Extra word "${actual}" not found in reference text.`,
      });
      mistakes.push({
        id: `m-${id}`,
        category: 'extra',
        severity: 'low',
        title: `Extra word: "${actual}"`,
        actualWritten: actual,
        expectedText: '(none)',
        explanation: `You added "${actual}", which is not present in the reference passage.`,
        positionLabel: `Word #${tokenSeq}`,
      });
    }
  }

  // Insert skipped sentences into diffTokens & mistakes
  const skippedSentencesCount = skippedSentenceIndices.size;
  if (skippedSentencesCount > 0) {
    refSentences.forEach((sentence, idx) => {
      if (skippedSentenceIndices.has(idx)) {
        const sWords = tokenizeWords(sentence);
        missingWordsCount += sWords.length;

        const id = `tok-skip-${idx}`;
        const skipToken: DiffToken = {
          id,
          type: 'skipped_sentence',
          expected: sentence,
          displayText: sentence,
          sentenceIndex: idx + 1,
          explanation: `Entire sentence #${idx + 1} was skipped.`,
        };

        // Place at proportional position in diffTokens
        const insertAt = Math.min(
          diffTokens.length,
          Math.round((idx / Math.max(1, refSentences.length)) * diffTokens.length)
        );
        diffTokens.splice(insertAt, 0, skipToken);

        mistakes.unshift({
          id: `m-skip-${idx}`,
          category: 'skipped_sentence',
          severity: 'high',
          title: `Skipped Sentence #${idx + 1}`,
          actualWritten: '(entire sentence omitted)',
          expectedText: sentence,
          explanation: `Sentence ${idx + 1} of the reference material was completely omitted.`,
          positionLabel: `Sentence #${idx + 1}`,
        });
      }
    });
  }

  // Grammar checks (for English or mixed text)
  const grammarIssues = language === 'ur' ? [] : analyzeEnglishGrammar(attemptText);
  for (const g of grammarIssues) {
    mistakes.push({
      id: `m-${g.id}`,
      category: 'grammar',
      severity: 'low',
      title: `Grammar (${g.type}): "${g.snippet}"`,
      actualWritten: g.snippet,
      expectedText: g.suggestion,
      explanation: g.explanation,
      positionLabel: g.type.toUpperCase(),
    });
  }

  const totalReferenceWords = tokenizeWords(referenceText).length;
  const totalAttemptWords = attWordsAll.length;
  const penaltyWords = missingWordsCount + wrongOrExtraWordsCount;
  const rawAccuracy =
    totalReferenceWords > 0
      ? Math.max(0, Math.round(((totalReferenceWords - penaltyWords * 0.85) / totalReferenceWords) * 100))
      : 0;
  const accuracyPercent = Math.min(100, matchedWordsCount === 0 && totalReferenceWords > 0 ? 0 : rawAccuracy);

  return {
    id: `eval-${Date.now()}`,
    evaluatedAt: new Date().toISOString(),
    modeUsed: 'standard',
    language,
    matchedSource,
    referenceText,
    attemptText,
    correctedFullText: referenceText,
    summary: {
      accuracyPercent,
      totalReferenceWords,
      totalAttemptWords,
      matchedWordsCount,
      missingWordsCount,
      wrongOrExtraWordsCount,
      skippedSentencesCount,
      grammarIssuesCount: grammarIssues.length,
    },
    diffTokens,
    mistakes,
    grammarIssues,
  };
}
