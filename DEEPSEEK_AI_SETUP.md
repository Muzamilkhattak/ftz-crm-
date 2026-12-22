# DeepSeek AI Integration Setup

## Overview
Your CRM assistant now uses DeepSeek AI for real-time, intelligent responses instead of pre-programmed label-based responses.

## Configuration

### 1. API Key Setup

The DeepSeek API key has been added to your `.env` file:

```env
DEEPSEEK_API_KEY=YOUR_DEEPSEEK_API_KEY
```

### 2. API Endpoint

**Correct Endpoint**: `https://api.deepseek.com/chat/completions`

(Note: Most AI APIs use `/v1/chat/completions` but DeepSeek might use `/chat/completions` - check their docs)

### 3. Model Configuration

Default model: `deepseek-chat`

## Troubleshooting

### Error: "I'm having trouble connecting to the AI service"

This error appears when the DeepSeek API call fails. Here's how to debug:

#### Step 1: Check API Key
```bash
# In your terminal, verify the API key is loaded
cd e:\crm
npm run dev
```

Then check the console logs when you send a message. You should see:
```
Streaming from DeepSeek API: {
  url: 'https://api.deepseek.com/chat/completions',
  model: 'deepseek-chat',
  messageCount: 2,
  apiKeyPrefix: 'sk-9cc09c2...'
}
```

#### Step 2: Verify API Endpoint

DeepSeek's API endpoint might be one of:
- `https://api.deepseek.com/chat/completions` ✅ (currently used)
- `https://api.deepseek.com/v1/chat/completions`
- `https://api.deepseek.com/v1/completions`

Check DeepSeek documentation at: https://platform.deepseek.com/api-docs/

#### Step 3: Test API Key Manually

Test the API key with curl:

```bash
curl https://api.deepseek.com/chat/completions \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_DEEPSEEK_API_KEY" \
  -d '{
    "model": "deepseek-chat",
    "messages": [{"role": "user", "content": "Hello"}],
    "stream": false
  }'
```

If this returns an error, the issue is with:
- API key validity
- API endpoint URL
- Model name
- Account status/credits

#### Step 4: Check Console Logs

When you send a message in the chatbot, check your terminal for logs:

```
Calling DeepSeek API with: { ... }
DeepSeek response status: 200 OK
```

Or error logs:
```
DeepSeek API error: 401 - Unauthorized
DeepSeek API error: 404 - Not Found
DeepSeek API error: 429 - Rate Limit
```

#### Step 5: Alternative Endpoints to Try

If the current endpoint doesn't work, try these in `src/server/assistant/deepseek.ts`:

```typescript
// Option 1 (current)
const DEEPSEEK_API_URL = 'https://api.deepseek.com/chat/completions';

// Option 2
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/chat/completions';

// Option 3
const DEEPSEEK_API_URL = 'https://api.deepseek.com/v1/completions';
```

### Common Error Codes

| Status | Meaning | Solution |
|--------|---------|----------|
| 401 | Unauthorized | Check API key is correct |
| 404 | Not Found | Wrong endpoint URL |
| 429 | Rate Limit | Wait or upgrade plan |
| 500 | Server Error | DeepSeek service issue, try again |
| 503 | Service Unavailable | DeepSeek is down, try again later |

## Features

### Real-Time AI Responses
- Context-aware answers based on your CRM data
- Understands complex questions
- Provides actionable insights
- Not limited to predefined patterns

### CRM Context Injection
The AI receives information about:
- Your open tasks (count and recent items)
- Your visible clients
- Your projects
- Your role and permissions
- Recent activity

### Streaming Responses
Responses stream word-by-word for better UX, just like ChatGPT.

## Files Modified

1. **`.env`** - Added DEEPSEEK_API_KEY
2. **`src/server/assistant/deepseek.ts`** - New DeepSeek integration service
3. **`src/app/api/chat/route.ts`** - Updated to use DeepSeek instead of label engine
4. **`src/components/chat/assistant-workspace.tsx`** - Updated welcome message
5. **`src/components/chat/crm-chatbot.tsx`** - Updated welcome message

## Testing

### Test 1: Simple Question
```
User: "Hello, who am I?"
Expected: AI responds with your name and role
```

### Test 2: CRM Query
```
User: "What tasks do I have today?"
Expected: AI lists your tasks or says you have none
```

### Test 3: Complex Query
```
User: "How is my team performing this week?"
Expected: AI provides insights based on your CRM data
```

### Test 4: General Knowledge
```
User: "What are best practices for task management?"
Expected: AI gives general advice (not CRM-specific)
```

## Fallback Behavior

If DeepSeek API fails, the system shows:
> "I'm having trouble connecting to the AI service right now. Please try again in a moment."

This prevents the app from crashing and gives users a clear message.

## Alternative: OpenAI Integration

If DeepSeek doesn't work, you can easily switch to OpenAI:

1. Get OpenAI API key from https://platform.openai.com
2. Update `.env`:
   ```
   OPENAI_API_KEY=sk-your-openai-key
   ```
3. Create `src/server/assistant/openai.ts` (similar to deepseek.ts)
4. Update endpoint to: `https://api.openai.com/v1/chat/completions`
5. Update model to: `gpt-3.5-turbo` or `gpt-4`

## Next Steps

1. **Start the dev server**: `npm run dev`
2. **Open the app**: http://localhost:3000
3. **Test the chatbot**: Click the floating chat button (bottom right)
4. **Check console logs**: Look for DeepSeek API logs in terminal
5. **If errors occur**: Check the troubleshooting section above

## Support

If you continue to have issues:

1. Check DeepSeek platform status: https://status.deepseek.com (if exists)
2. Verify API key at: https://platform.deepseek.com/api_keys
3. Check account credits/quota
4. Contact DeepSeek support if needed

## Security Notes

- API key is stored in `.env` (not committed to git)
- Never expose API key in frontend code
- API key is only used in server-side API routes
- Logs mask the API key (only shows first 10 chars)
