/**
 * DeepSeek AI Integration
 * Uses DeepSeek API for real-time, context-aware responses
 */

const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const USE_MOCK_AI = process.env.USE_MOCK_AI === 'true'; // For testing without credits

export interface DeepSeekMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface DeepSeekResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

/**
 * Mock AI for testing (when USE_MOCK_AI=true or no credits)
 */
async function* mockAIStream(messages: DeepSeekMessage[]): AsyncGenerator<string, void, unknown> {
  const userMessage = messages[messages.length - 1].content.toLowerCase();
  
  let response = '';
  
  if (userMessage.includes('task')) {
    response = "I can see you're asking about tasks. While I'm running in demo mode without AI credits, the smart label-based engine is analyzing your CRM data to provide accurate information. Add DeepSeek credits for enhanced AI responses!";
  } else if (userMessage.includes('client')) {
    response = "I'd love to help with client information! Currently using the built-in smart engine. For more natural conversations and advanced insights, consider adding credits to your DeepSeek account.";
  } else if (userMessage.includes('hello') || userMessage.includes('hi')) {
    response = "Hello! I'm your CRM assistant. I'm currently using the smart fallback engine because DeepSeek AI needs credits. I can still help you with tasks, clients, projects, and more!";
  } else {
    response = `I understand you're asking: "${messages[messages.length - 1].content}". I'm using the intelligent fallback system to help you. For the best AI experience with natural language understanding, add credits to DeepSeek at platform.deepseek.com/top_up`;
  }

  // Simulate streaming
  const words = response.split(' ');
  for (const word of words) {
    yield word + ' ';
    await new Promise(r => setTimeout(r, 50));
  }
}

/**
 * Check if DeepSeek API is available (has credits)
 */
export async function isDeepSeekAvailable(): Promise<boolean> {
  if (!DEEPSEEK_API_KEY || USE_MOCK_AI) {
    return false;
  }

  try {
    const response = await fetch(DEEPSEEK_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 5,
        stream: false,
      }),
    });

    // 402 = insufficient balance, but API works
    // 200 = all good
    return response.status === 200;
  } catch (error) {
    console.log('DeepSeek availability check failed:', error);
    return false;
  }
}

/**
 * Call DeepSeek API for chat completion
 */
export async function callDeepSeek(
  messages: DeepSeekMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    stream?: boolean;
  }
): Promise<DeepSeekResponse> {
  if (!DEEPSEEK_API_KEY) {
    throw new Error('DEEPSEEK_API_KEY is not configured');
  }

  if (USE_MOCK_AI) {
    throw new Error('Mock AI mode enabled');
  }

  const response = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: options?.model || 'deepseek-chat',
      messages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 2000,
      stream: options?.stream ?? false,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`DeepSeek API error: ${response.status} - ${error}`);
  }

  return response.json();
}

/**
 * Stream response from DeepSeek API
 */
export async function* streamDeepSeek(
  messages: DeepSeekMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }
): AsyncGenerator<string, void, unknown> {
  if (!DEEPSEEK_API_KEY) {
    console.log('⚠️  No DeepSeek API key, using mock AI');
    yield* mockAIStream(messages);
    return;
  }

  if (USE_MOCK_AI) {
    console.log('⚠️  Mock AI mode enabled');
    yield* mockAIStream(messages);
    return;
  }

  const response = await fetch(DEEPSEEK_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
    },
    body: JSON.stringify({
      model: options?.model || 'deepseek-chat',
      messages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 2000,
      stream: true,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    
    // Check if it's insufficient balance
    if (response.status === 402 || errorText.includes('insufficient_balance')) {
      console.log('💰 DeepSeek has insufficient balance, using mock AI');
      yield* mockAIStream(messages);
      return;
    }
    
    throw new Error(`DeepSeek API error: ${response.status} - ${errorText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error('No response body from DeepSeek API');
  }

  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === 'data: [DONE]') continue;
        if (!trimmed.startsWith('data: ')) continue;

        try {
          const json = JSON.parse(trimmed.slice(6));
          const content = json.choices?.[0]?.delta?.content;
          if (content) {
            yield content;
          }
        } catch (e) {
          // Skip invalid JSON
          console.debug('Failed to parse SSE line:', trimmed);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Build system prompt with CRM context
 */
export function buildSystemPrompt(
  userName: string,
  userRole: string,
  contextData?: {
    taskCount?: number;
    clientCount?: number;
    projectCount?: number;
    recentTasks?: string[];
    recentClients?: string[];
  }
): string {
  return `You are an AI assistant for FTZ Agency CRM system. You help users manage their work efficiently.

Current User: ${userName} (Role: ${userRole})

${contextData ? `
CRM Context:
- Tasks in scope: ${contextData.taskCount ?? 'N/A'}
- Clients visible: ${contextData.clientCount ?? 'N/A'}
- Projects: ${contextData.projectCount ?? 'N/A'}
${contextData.recentTasks?.length ? `\nRecent tasks:\n${contextData.recentTasks.map(t => `  • ${t}`).join('\n')}` : ''}
${contextData.recentClients?.length ? `\nRecent clients:\n${contextData.recentClients.map(c => `  • ${c}`).join('\n')}` : ''}
` : ''}

Capabilities:
- Answer questions about tasks, clients, projects, deadlines, and team members
- Provide insights on work status, priorities, and upcoming deadlines
- Help navigate the CRM system
- Offer guidance on best practices for task management

Guidelines:
- Be concise and helpful
- Use bullet points for lists
- Include relevant dates and status information
- Suggest actions when appropriate (e.g., "You can view this at /tasks/123")
- If you don't have specific data, acknowledge it and suggest where to find it

Respond naturally and conversationally. Use the context provided to give accurate, helpful answers.`;
}
