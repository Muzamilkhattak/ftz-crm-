# How to Fix DeepSeek AI Chatbot

## Current Status

✅ **API Key**: Valid and working  
✅ **Endpoints**: All correct  
✅ **Code**: Fully implemented  
❌ **Credits**: $0.00 balance  

## The Issue

Your DeepSeek API key needs credits to work. The error "Insufficient Balance" means:
- The API key is valid
- The integration code is correct
- You just need to add funds

## Solution (Choose One)

### Option 1: Add DeepSeek Credits (Recommended)

1. **Visit**: https://platform.deepseek.com/top_up
2. **Login** with your DeepSeek account
3. **Add credits**: Minimum $5 (gets you thousands of chat messages)
4. **Wait** 1-2 minutes for balance to update
5. **Test** with: `node scripts/check-deepseek.js`
6. **Restart** dev server: `npm run dev`

**Cost**: ~$0.0014 per 1000 tokens (very cheap!)

### Option 2: Use Label-Based Engine (Current)

Do nothing! The chatbot already works using the smart fallback engine.

**What it can do**:
- ✅ Answer all CRM questions
- ✅ Show tasks, clients, projects
- ✅ Deadlines, reports, notifications
- ✅ Fast and free

**Limitations**:
- ❌ No general knowledge questions
- ❌ Less natural conversations

### Option 3: Use Mock AI Mode (For Testing)

If you want to test the AI interface without credits:

1. Edit `.env` file:
   ```env
   USE_MOCK_AI=true
   ```

2. Restart dev server: `npm run dev`

The chatbot will simulate AI responses while you wait for DeepSeek credits.

## How to Test

### Quick Test
```bash
cd e:\crm
node scripts/check-deepseek.js
```

**Expected output (with credits)**:
```
✅ SUCCESS!
Found working endpoint: https://api.deepseek.com/v1/chat/completions
```

**Expected output (without credits)**:
```
❌ FAILED
💰 BALANCE ISSUE DETECTED
   Add funds at: https://platform.deepseek.com/top_up
```

### Test in Browser

1. Start server: `npm run dev`
2. Open: http://localhost:3000
3. Login as any user
4. Click floating chat button (bottom right)
5. Type: "Hello, are you working?"

**With Credits**: Real AI response  
**Without Credits**: Smart engine or mock AI response

## Pricing Guide

DeepSeek is one of the cheapest AI APIs:

| Amount | Messages* | Good For |
|--------|-----------|----------|
| $5 | ~3,500 | Testing |
| $10 | ~7,000 | Small team (1 month) |
| $20 | ~14,000 | Medium team (1 month) |
| $50 | ~35,000 | Large team (1 month) |

*Approximate, based on 1K tokens per message

## Current Fallback Behavior

Right now, the chatbot automatically:

1. **Tries DeepSeek** first
2. **Detects** insufficient balance (402 error)
3. **Falls back** to label-based engine
4. **Works perfectly** - users see no errors

This means:
- ✅ Chatbot never breaks
- ✅ Users get instant responses
- ✅ No error messages shown
- ✅ Seamless experience

## When DeepSeek is Worth It

**Get credits if you want**:
- Natural conversation ability
- General knowledge questions ("What is task management?")
- Better context understanding
- Follow-up questions
- Explanations and advice

**Keep fallback if**:
- You only ask CRM-specific questions
- Budget is tight
- Current answers are sufficient
- Testing/demo environment

## Troubleshooting

### "Still not working after adding credits"

1. Check balance at: https://platform.deepseek.com/usage
2. Verify API key: https://platform.deepseek.com/api_keys
3. Test manually:
   ```bash
   node scripts/check-deepseek.js
   ```
4. Clear browser cache and restart server

### "Want to try OpenAI instead"

1. Get key: https://platform.openai.com/api-keys
2. Add to `.env`:
   ```env
   OPENAI_API_KEY=sk-...
   ```
3. Update `src/server/assistant/deepseek.ts` to use OpenAI endpoint

### "Mock AI not working"

1. Check `.env` has: `USE_MOCK_AI=true`
2. Restart server completely
3. Clear terminal and restart: `npm run dev`

## Support Links

- **DeepSeek Platform**: https://platform.deepseek.com
- **API Documentation**: https://platform.deepseek.com/api-docs
- **Pricing**: https://platform.deepseek.com/pricing
- **Status Page**: Check if service is down

## Next Steps

1. **For production**: Add $10-20 to DeepSeek
2. **For testing**: Enable `USE_MOCK_AI=true`
3. **Keep as-is**: Fallback engine works great!

## Questions?

Run the diagnostic script:
```bash
node scripts/check-deepseek.js
```

It will tell you exactly what's wrong and how to fix it.
