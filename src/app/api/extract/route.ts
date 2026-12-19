import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file');
    const languageHint = String(formData.get('language') ?? 'English and Urdu');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Image file is required.' }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const openAiKey = process.env.OPENAI_API_KEY;

    if (!geminiKey && !openAiKey) {
      return NextResponse.json({
        fallbackToLocal: true,
        reason:
          'No GEMINI_API_KEY or OPENAI_API_KEY configured — using local Tesseract.js OCR.',
      });
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const mimeType = file.type || 'image/png';

    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Transcribe all text in this image accurately (${languageHint}). Preserve paragraph breaks and return only the extracted text without extra commentary.`,
                  },
                  {
                    inlineData: {
                      mimeType,
                      data: base64,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return NextResponse.json({ fallbackToLocal: false, text, provider: 'gemini' });
        }
      }
    }

    if (openAiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Transcribe all text in this image accurately (${languageHint}). Return only the extracted text.`,
                },
                {
                  type: 'image_url',
                  image_url: { url: `data:${mimeType};base64,${base64}` },
                },
              ],
            },
          ],
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) {
          return NextResponse.json({ fallbackToLocal: false, text, provider: 'openai' });
        }
      }
    }

    return NextResponse.json({
      fallbackToLocal: true,
      reason: 'Vision OCR request failed — using local Tesseract.js OCR.',
    });
  } catch (err) {
    console.error('Error in /api/extract:', err);
    return NextResponse.json({
      fallbackToLocal: true,
      reason: 'Server OCR error — using local Tesseract.js OCR.',
    });
  }
}
