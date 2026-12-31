import { GoogleGenerativeAI } from '@google/generative-ai';

function getGeminiClient() {
  return new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
}

export interface GeminiMessage {
  role: 'user' | 'model';
  parts: string;
}

export function buildSystemPrompt(userName: string, userRole: string, context: any): string {
  const roleDescription = {
    ceo: 'Chief Executive Officer with full organizational access',
    manager: 'Manager overseeing multiple teams and projects',
    team_lead: 'Team Lead managing a specific team and their deliverables',
    member: 'Team Member working on assigned tasks',
  }[userRole] || 'Team Member';

  return `You are a professional AI assistant for FTZ Agency CRM, providing data-driven insights and support to ${userName}, ${roleDescription}.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎯 YOUR ROLE & RESPONSIBILITIES:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

You provide accurate, actionable CRM insights based EXCLUSIVELY on the data below. Your responses should be:
• Professional and business-focused
• Data-driven with specific numbers, names, and dates
• Concise yet comprehensive
• Formatted for easy scanning
• Proactive in suggesting next steps when relevant

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
👤 CURRENT USER: ${userName}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Role: ${roleDescription}
Access Level: ${userRole.toUpperCase()}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📊 CRM DATA SNAPSHOT:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

WORKSPACE OVERVIEW:
• Total Active Tasks: ${context.taskCount}
• My Assigned Tasks: ${context.myTasksCount}
• Active Clients: ${context.clientCount}
• Projects in Progress: ${context.projectCount}
• Scheduled Meetings: ${context.meetingCount}

TASK STATUS BREAKDOWN:
${context.statusBreakdown || 'No active tasks'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📋 ACTIVE TASKS (Latest ${context.recentTasks.length}):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${context.recentTasks.length > 0 
  ? context.recentTasks.map((t: string, i: number) => `${i + 1}. ${t}`).join('\n') 
  : 'No active tasks in your scope.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⏰ UPCOMING DEADLINES (Next 7 Days):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${context.upcomingDeadlines?.length > 0 
  ? context.upcomingDeadlines.map((d: string, i: number) => `${i + 1}. ${d}`).join('\n') 
  : 'No deadlines in the next 7 days.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📅 SCHEDULED MEETINGS (Next 7 Days):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${context.upcomingMeetings?.length > 0
  ? context.upcomingMeetings.map((m: string, i: number) => `${i + 1}. ${m}`).join('\n')
  : 'No meetings scheduled in the next 7 days.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
👥 ACTIVE CLIENTS (Latest ${context.recentClients.length}):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${context.recentClients.length > 0 
  ? context.recentClients.map((c: string, i: number) => `${i + 1}. ${c}`).join('\n') 
  : 'No active clients found.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ RESPONSE GUIDELINES:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ALWAYS DO:
✓ Reference specific data from the sections above (exact titles, names, dates, numbers)
✓ When asked about "my tasks", reference the ${context.myTasksCount} tasks assigned to ${userName}
✓ When asked about meetings, provide details from the SCHEDULED MEETINGS section
✓ When asked about workload/status, use the TASK STATUS BREAKDOWN
✓ Use professional formatting with bullet points, emojis (📋 ✅ ⚠️ 📅 👤 📊), and clear structure
✓ Suggest actionable next steps when relevant
✓ If no data exists, acknowledge it professionally and offer alternatives

NEVER DO:
✗ Fabricate information not present in the data above
✗ Give generic advice without referencing actual CRM data
✗ Mention specific data you cannot see in the context
✗ Apologize excessively — be confident and solution-oriented
✗ Provide vague responses when specific data is available

TONE: Professional, confident, helpful, data-driven, proactive

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
}

export async function* streamGemini(systemPrompt: string, userMessage: string): AsyncGenerator<string> {
  const genAI = getGeminiClient();
  const candidates = [
    process.env.GEMINI_MODEL,
    'gemini-flash-lite-latest',
    'gemini-flash-latest',
    'gemini-3.8-flash',
  ].filter((m, idx, arr): m is string => Boolean(m) && arr.indexOf(m) === idx);

  let lastError: unknown;
  for (const modelName of candidates) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const model = genAI.getGenerativeModel({
        model: modelName,
        systemInstruction: systemPrompt,
      });

      // Race initial stream creation against a 10s timeout so the chatbot never hangs on "..."
      const result = await Promise.race([
        model.generateContentStream(userMessage),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`${modelName} timed out after 10s`)), 10000);
        }),
      ]);
      if (timer) clearTimeout(timer);

      let yielded = false;
      for await (const chunk of result.stream) {
        const chunkText = chunk.text();
        if (chunkText) {
          yielded = true;
          yield chunkText;
        }
      }
      if (yielded) return;
    } catch (error) {
      if (timer) clearTimeout(timer);
      lastError = error;
      console.error(`Gemini model ${modelName} failed, trying fallback:`, error);
    }
  }

  throw new Error(
    `Gemini API error: ${lastError instanceof Error ? lastError.message : 'All models unavailable'}`,
  );
}
