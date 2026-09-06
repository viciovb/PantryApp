import { GoogleGenerativeAI } from '@google/generative-ai';

// Modern Google AI Studio models in order of priority & availability
export const GEMINI_CANDIDATE_MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-2.0-flash',
  'gemini-1.5-flash'
];

export async function generateContentWithFallback(
  apiKey: string,
  contents: any,
  preferredModel?: string
): Promise<string> {
  const ai = new GoogleGenerativeAI(apiKey);
  const modelsToTry = [
    ...(preferredModel ? [preferredModel] : []),
    ...GEMINI_CANDIDATE_MODELS.filter(m => m !== preferredModel)
  ];

  let lastError: any = null;

  for (const modelName of modelsToTry) {
    try {
      const model = ai.getGenerativeModel({ model: modelName });
      const response = await model.generateContent(contents);
      return response.response.text();
    } catch (err: any) {
      lastError = err;
      const msg = (err.message || '').toLowerCase();
      // If 404 or model not found / not supported in API version, try next model in cascade
      if (msg.includes('404') || msg.includes('not found') || msg.includes('not supported')) {
        continue;
      }
      // If invalid API key, quota limit or other error, throw immediately
      throw err;
    }
  }

  throw lastError || new Error('No available Gemini model found for this API key.');
}
