import { ReferenceDocument } from '@/types/vericheck';

export const SAMPLE_DOCUMENTS: ReferenceDocument[] = [
  {
    id: 'sample-en-science',
    title: 'The Water Cycle & Earth Systems',
    format: 'text',
    language: 'en',
    tags: ['English', 'Science', 'Sample'],
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-01-10T09:00:00.000Z',
    isSample: true,
    fullText:
      'The water cycle describes the continuous movement of water on, above, and below the surface of the Earth. Solar energy heats liquid water in oceans and rivers, causing evaporation into the atmosphere. As water vapor rises and cools, it condenses into tiny droplets to form clouds. Eventually, precipitation falls back to the ground as rain or snow, replenishing freshwater ecosystems.',
    sections: [
      {
        id: 'sample-en-science-s1',
        label: 'Full Passage',
        content:
          'The water cycle describes the continuous movement of water on, above, and below the surface of the Earth. Solar energy heats liquid water in oceans and rivers, causing evaporation into the atmosphere. As water vapor rises and cools, it condenses into tiny droplets to form clouds. Eventually, precipitation falls back to the ground as rain or snow, replenishing freshwater ecosystems.',
      },
    ],
  },
  {
    id: 'sample-ur-iqbal',
    title: 'علم اور محنت کی اہمیت (Urdu Passage)',
    format: 'text',
    language: 'ur',
    tags: ['Urdu', 'Literature', 'Sample'],
    createdAt: '2026-01-11T10:00:00.000Z',
    updatedAt: '2026-01-11T10:00:00.000Z',
    isSample: true,
    fullText:
      'علم انسان کی سب سے بڑی طاقت ہے جو اسے اندھیروں سے روشنی کی طرف لے جاتا ہے۔ محنت اور لگن کے بغیر کوئی بھی قوم ترقی کی منزلیں طے نہیں کر سکتی۔ کامیاب لوگ ہمیشہ وقت کی قدر کرتے ہیں اور ہر مشکل کا سامنا حوصلے سے کرتے ہیں۔',
    sections: [
      {
        id: 'sample-ur-iqbal-s1',
        label: 'مکمل اقتباس (Full Passage)',
        content:
          'علم انسان کی سب سے بڑی طاقت ہے جو اسے اندھیروں سے روشنی کی طرف لے جاتا ہے۔ محنت اور لگن کے بغیر کوئی بھی قوم ترقی کی منزلیں طے نہیں کر سکتی۔ کامیاب لوگ ہمیشہ وقت کی قدر کرتے ہیں اور ہر مشکل کا سامنا حوصلے سے کرتے ہیں۔',
      },
    ],
  },
  {
    id: 'sample-qa-sheet',
    title: 'General Knowledge Q&A Sheet (Spreadsheet)',
    format: 'spreadsheet',
    language: 'en',
    tags: ['Q&A', 'Spreadsheet', 'Sample'],
    fileName: 'general_knowledge_qa.xlsx',
    createdAt: '2026-01-12T11:00:00.000Z',
    updatedAt: '2026-01-12T11:00:00.000Z',
    isSample: true,
    fullText:
      'Photosynthesis is the process by which green plants use sunlight, water, and carbon dioxide to produce glucose and oxygen.\nGravity is the fundamental force of attraction that pulls objects with mass toward one another, keeping planets in orbit around the sun.',
    sections: [
      {
        id: 'sample-qa-row-1',
        label: 'Sheet1 · Row 1 (Q: What is photosynthesis?)',
        content:
          'Photosynthesis is the process by which green plants use sunlight, water, and carbon dioxide to produce glucose and oxygen.',
        metadata: {
          sheetName: 'Sheet1',
          rowIndex: 1,
          question: 'What is photosynthesis?',
          answer:
            'Photosynthesis is the process by which green plants use sunlight, water, and carbon dioxide to produce glucose and oxygen.',
        },
      },
      {
        id: 'sample-qa-row-2',
        label: 'Sheet1 · Row 2 (Q: What is gravity?)',
        content:
          'Gravity is the fundamental force of attraction that pulls objects with mass toward one another, keeping planets in orbit around the sun.',
        metadata: {
          sheetName: 'Sheet1',
          rowIndex: 2,
          question: 'What is gravity?',
          answer:
            'Gravity is the fundamental force of attraction that pulls objects with mass toward one another, keeping planets in orbit around the sun.',
        },
      },
    ],
  },
];

export const SAMPLE_ATTEMPTS: Record<string, { label: string; text: string; language: 'en' | 'ur' }> = {
  'sample-en-science': {
    label: 'Try Sample English Attempt (with mistakes)',
    language: 'en',
    text: 'The water cycle describe the movement of water on, above, and below the surface of the Earth. Solar energy heat liquid water in ocean and rivers, causing evaporation into the sky. Eventually, precipitation falls back to the ground as rain or snow, replenishing freshwater ecosystems.',
  },
  'sample-ur-iqbal': {
    label: 'Try Sample Urdu Attempt (with mistakes)',
    language: 'ur',
    text: 'علم انسان کی بڑی طاقت ہے جو اسے اندھیروں سے روشنی طرف لے جاتا ہے۔ کامیاب لوگ ہمیشہ وقت کی قدر کرتے ہیں اور ہر مشکل کا سامنا حوصلے سے کرتے ہیں۔',
  },
  'sample-qa-sheet': {
    label: 'Try Sample Q&A Attempt (with mistakes)',
    language: 'en',
    text: 'Photosynthesis is a process by which green plants uses sunlight, water, and carbon dioxide to produce glucose and energy.',
  },
};
