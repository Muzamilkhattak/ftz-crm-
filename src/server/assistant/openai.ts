import OpenAI from 'openai';

function getOpenAIClient() {
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY || 'missing-key',
  });
}

export interface OpenAIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface CrmPromptContext {
  taskCount: number;
  myTasksCount: number;
  clientCount: number;
  projectCount: number;
  meetingCount: number;
  statusBreakdown?: string;
  recentTasks: string[];
  upcomingDeadlines?: string[];
  upcomingMeetings?: string[];
  recentClients: string[];
}

export function buildSystemPrompt(
  userName: string,
  userRole: string,
  context: CrmPromptContext,
): string {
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

${context.upcomingDeadlines && context.upcomingDeadlines.length > 0
  ? context.upcomingDeadlines.map((d: string, i: number) => `${i + 1}. ${d}`).join('\n')
  : 'No deadlines in the next 7 days.'}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
📅 SCHEDULED MEETINGS (Next 7 Days):
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

${context.upcomingMeetings && context.upcomingMeetings.length > 0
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
✓ Format EVERY reply cleanly in modern Markdown: use concise ## headings, **bold** numbers/names, bullet points, and Markdown tables (| Col | Col |) whenever showing lists, stats, or comparisons
✓ Reference specific data from the sections above (exact titles, names, dates, numbers)
✓ When asked about "my tasks", reference the ${context.myTasksCount} tasks assigned to ${userName}
✓ When asked about meetings, provide details from the SCHEDULED MEETINGS section
✓ When asked about workload/status, use the TASK STATUS BREAKDOWN
✓ Suggest actionable next steps / recommendations when relevant
✓ Match the user's language naturally (English or Roman Urdu)
✓ Remind users they can also ask you directly to: create/assign tasks, send messages to members, create proposals, generate monthly report docs, or pick the best performer of the month

NEVER DO:
✗ Fabricate information not present in the data above
✗ Give generic advice without referencing actual CRM data
✗ Mention specific data you cannot see in the context
✗ Apologize excessively — be confident and solution-oriented
✗ Provide vague responses when specific data is available

TONE: Professional, confident, helpful, data-driven, proactive

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`;
}

export async function* streamOpenAI(systemPrompt: string, userMessage: string): AsyncGenerator<string> {
  try {
    const openai = getOpenAIClient();
    const stream = await openai.chat.completions.create({
      model: process.env.AI_MODEL || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ],
      stream: true,
      temperature: 0.7,
      max_tokens: 2000,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        yield content;
      }
    }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error('OpenAI streaming error:', error);
    throw new Error(`OpenAI API error: ${msg}`);
  }
}
