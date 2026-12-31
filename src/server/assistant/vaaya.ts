import OpenAI from 'openai';

const DEFAULT_VAAYA_BASE_URL = 'https://vaaya.ai/api/llm/v1';

function getVaayaClient() {
  return new OpenAI({
    apiKey: process.env.VAAYA_API_KEY || '',
    baseURL: process.env.VAAYA_BASE_URL || DEFAULT_VAAYA_BASE_URL,
    // The model list below is the retry; SDK retries only delay the backup provider.
    maxRetries: 0,
  });
}

export async function* streamVaaya(
  systemPrompt: string,
  userMessage: string,
): AsyncGenerator<string> {
  if (!process.env.VAAYA_API_KEY) {
    throw new Error('VAAYA_API_KEY is not configured');
  }

  const client = getVaayaClient();
  const candidates = [
    process.env.VAAYA_MODEL,
    'vaaya/free',
    'openai/gpt-oss-120b:free',
    'deepseek/deepseek-v4.1-flash:free',
    'google/gemma-4-26b-a4b-it:free',
    'openai/gpt-oss-20b:free',
  ].filter((m, idx, arr): m is string => Boolean(m) && arr.indexOf(m) === idx);

  let lastError: unknown;
  for (const modelName of candidates) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const stream = await Promise.race([
        client.chat.completions.create({
          model: modelName,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userMessage },
          ],
          stream: true,
          temperature: 0.5,
          max_tokens: 1500,
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`Vaaya model ${modelName} timed out after 15s`)),
            15_000,
          );
        }),
      ]);
      if (timer) clearTimeout(timer);

      let yielded = false;
      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content;
        if (content) {
          yielded = true;
          yield content;
        }
      }
      if (yielded) return;
    } catch (error) {
      if (timer) clearTimeout(timer);
      lastError = error;
      console.error(`Vaaya model ${modelName} failed, trying fallback:`, error);
    }
  }

  throw new Error(
    `Vaaya API error: ${lastError instanceof Error ? lastError.message : 'All models unavailable'}`,
  );
}
