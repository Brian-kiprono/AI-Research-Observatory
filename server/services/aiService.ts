import { GoogleGenAI, Type } from '@google/genai';
import type { AssistantResponse, PaperSummaryResult } from '../../src/types/research.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export async function summarizeResearchPaper(input: {
  title: string;
  abstract: string;
  authors: string[];
  officialUrl: string;
  publishedDate: string;
  venue: string | null;
}): Promise<PaperSummaryResult> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_UNCONFIGURED');
  }

  const prompt = [
    'Analyze the following scientific paper metadata and abstract strictly without fabricating claims or metrics.',
    'Explicitly separate what the abstract states from interpretive analysis.',
    `Title: ${input.title}`,
    `Authors: ${input.authors.join(', ') || 'Not specified'}`,
    `Published Date: ${input.publishedDate}`,
    `Venue: ${input.venue ?? 'Preprint / Unspecified'}`,
    `Official URL: ${input.officialUrl}`,
    `Abstract:\n${input.abstract}`,
  ].join('\n\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a rigorous scientific research analyst. Summarize strictly from the provided title and abstract. Never invent benchmark numbers, datasets, or experimental results not mentioned in the abstract. If limitations or future directions are not explicitly stated, note that they are inferred or not specified in the abstract.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          shortSummary: { type: Type.STRING },
          detailedSummary: { type: Type.STRING },
          keyContributions: { type: Type.ARRAY, items: { type: Type.STRING } },
          methodology: { type: Type.STRING },
          mainFindings: { type: Type.ARRAY, items: { type: Type.STRING } },
          limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          futureDirections: { type: Type.ARRAY, items: { type: Type.STRING } },
          explicitlyStatedVsInterpretationNote: { type: Type.STRING },
        },
        required: [
          'shortSummary',
          'detailedSummary',
          'keyContributions',
          'methodology',
          'mainFindings',
          'limitations',
          'futureDirections',
          'explicitlyStatedVsInterpretationNote',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Omit<
    PaperSummaryResult,
    'sourceCitations'
  >;

  return {
    ...parsed,
    sourceCitations: [{ label: 'Primary Publication Record', url: input.officialUrl }],
  };
}

export async function runGroundedResearchAssistant(input: {
  question: string;
  contextItems: Array<{ title: string; provider: string; url: string; excerpt: string }>;
}): Promise<AssistantResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_UNCONFIGURED');
  }

  const contextBlock =
    input.contextItems.length > 0
      ? input.contextItems
          .map(
            (item, idx) =>
              `[Source ${idx + 1}] Title: ${item.title}\nProvider: ${item.provider}\nURL: ${item.url}\nExcerpt: ${item.excerpt}`,
          )
          .join('\n\n')
      : 'No retrieved source excerpts were supplied.';

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Research Question: ${input.question}\n\nRetrieved Evidence:\n${contextBlock}`,
    config: {
      systemInstruction:
        'You are the AI Research Observatory Grounded Assistant. Answer using ONLY the provided Retrieved Evidence. Never fabricate citations, DOIs, or statistics. If the supplied evidence is insufficient to answer confidently, set evidenceSufficient to false and state clearly what evidence is missing.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: { type: Type.STRING },
          evidenceSufficient: { type: Type.BOOLEAN },
          citedSourceIndices: { type: Type.ARRAY, items: { type: Type.INTEGER } },
        },
        required: ['answer', 'evidenceSufficient', 'citedSourceIndices'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    answer?: string;
    evidenceSufficient?: boolean;
    citedSourceIndices?: number[];
  };

  const citations = (parsed.citedSourceIndices ?? [])
    .map((idx) => input.contextItems[idx - 1])
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .map((item) => ({ title: item.title, provider: item.provider, url: item.url }));

  return {
    answer: parsed.answer ?? 'Unable to generate a grounded response.',
    evidenceSufficient: Boolean(parsed.evidenceSufficient),
    citations,
  };
}
