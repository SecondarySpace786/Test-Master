import { NextRequest, NextResponse } from 'next/server';
import { evaluateAttempt } from '@/lib/evaluator';
import {
  EvaluationMode,
  GrammarIssue,
  MatchedSourceInfo,
  SupportedLanguage,
} from '@/types/vericheck';

interface EvaluateRequestBody {
  referenceText: string;
  attemptText: string;
  matchedSource: MatchedSourceInfo;
  language?: SupportedLanguage;
  mode?: EvaluationMode;
}

interface AiFeedbackPayload {
  summary?: string;
  extraGrammarIssues?: Array<{
    type?: GrammarIssue['type'];
    snippet?: string;
    suggestion?: string;
    explanation?: string;
  }>;
}

async function runGeminiDeepCheck(
  referenceText: string,
  attemptText: string,
  language: SupportedLanguage
): Promise<AiFeedbackPayload | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const prompt = `You are VeriCheck's expert language & passage evaluator.
Compare the USER ATTEMPT against the REFERENCE TEXT (language: ${language}).
Return ONLY valid JSON with this exact shape:
{
  "summary": "2-3 concise sentences evaluating accuracy, pronunciation/transcription slips, and grammar/style.",
  "extraGrammarIssues": [
    {
      "type": "grammar|tense|agreement|article|preposition|punctuation|spelling",
      "snippet": "exact problematic phrase from attempt",
      "suggestion": "corrected phrase",
      "explanation": "clear brief explanation"
    }
  ]
}

REFERENCE TEXT:
${referenceText}

USER ATTEMPT:
${attemptText}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    }
  );

  if (!res.ok) return null;
  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;
  return JSON.parse(rawText) as AiFeedbackPayload;
}

async function runOpenAiDeepCheck(
  referenceText: string,
  attemptText: string,
  language: SupportedLanguage
): Promise<AiFeedbackPayload | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are VeriCheck, a precise text and voice passage evaluator. Respond only with JSON containing "summary" (string) and "extraGrammarIssues" (array of {type, snippet, suggestion, explanation}).',
        },
        {
          role: 'user',
          content: `Language: ${language}\n\nREFERENCE TEXT:\n${referenceText}\n\nUSER ATTEMPT:\n${attemptText}`,
        },
      ],
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) return null;
  return JSON.parse(content) as AiFeedbackPayload;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as EvaluateRequestBody;

    if (!body.referenceText?.trim() || !body.attemptText?.trim()) {
      return NextResponse.json(
        { error: 'Both referenceText and attemptText are required.' },
        { status: 400 }
      );
    }

    const baseResult = evaluateAttempt({
      referenceText: body.referenceText,
      attemptText: body.attemptText,
      matchedSource: body.matchedSource,
      language: body.language,
    });

    if (body.mode !== 'deep-ai') {
      return NextResponse.json(baseResult);
    }

    const hasGemini = Boolean(process.env.GEMINI_API_KEY);
    const hasOpenAi = Boolean(process.env.OPENAI_API_KEY);

    if (!hasGemini && !hasOpenAi) {
      return NextResponse.json({
        ...baseResult,
        modeUsed: 'standard',
        aiFallbackReason:
          'No GEMINI_API_KEY or OPENAI_API_KEY configured in environment variables — evaluated instantly with Layer 1 local engine.',
      });
    }

    let aiPayload: AiFeedbackPayload | null = null;
    try {
      if (hasGemini) {
        aiPayload = await runGeminiDeepCheck(
          body.referenceText,
          body.attemptText,
          baseResult.language
        );
      } else if (hasOpenAi) {
        aiPayload = await runOpenAiDeepCheck(
          body.referenceText,
          body.attemptText,
          baseResult.language
        );
      }
    } catch {
      aiPayload = null;
    }

    if (!aiPayload) {
      return NextResponse.json({
        ...baseResult,
        modeUsed: 'standard',
        aiFallbackReason:
          'AI provider request failed or timed out — fell back gracefully to Layer 1 local engine.',
      });
    }

    const extraIssues: GrammarIssue[] = (aiPayload.extraGrammarIssues ?? [])
      .filter((g) => g.snippet && g.explanation)
      .map((g, idx) => ({
        id: `ai-gram-${Date.now()}-${idx}`,
        type: g.type ?? 'grammar',
        snippet: g.snippet!,
        suggestion: g.suggestion ?? '',
        explanation: g.explanation!,
      }));

    // Merge AI grammar issues without duplicating exact snippets
    const existingSnippets = new Set(
      baseResult.grammarIssues.map((g) => g.snippet.toLowerCase())
    );
    const uniqueAiIssues = extraIssues.filter(
      (g) => !existingSnippets.has(g.snippet.toLowerCase())
    );

    const mergedGrammar = [...baseResult.grammarIssues, ...uniqueAiIssues];
    const mergedMistakes = [
      ...baseResult.mistakes,
      ...uniqueAiIssues.map((g) => ({
        id: `m-${g.id}`,
        category: 'grammar' as const,
        severity: 'medium' as const,
        title: `AI Grammar (${g.type}): "${g.snippet}"`,
        actualWritten: g.snippet,
        expectedText: g.suggestion,
        explanation: g.explanation,
        positionLabel: `AI · ${g.type.toUpperCase()}`,
      })),
    ];

    return NextResponse.json({
      ...baseResult,
      modeUsed: 'deep-ai',
      aiFeedbackSummary: aiPayload.summary,
      grammarIssues: mergedGrammar,
      mistakes: mergedMistakes,
      summary: {
        ...baseResult.summary,
        grammarIssuesCount: mergedGrammar.length,
      },
    });
  } catch (err) {
    console.error('Error in /api/evaluate:', err);
    return NextResponse.json({ error: 'Evaluation failed.' }, { status: 500 });
  }
}
