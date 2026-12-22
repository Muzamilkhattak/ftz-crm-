/**
 * Test DeepSeek API Connectivity
 * Run with: node test-deepseek.js
 */

const DEEPSEEK_API_KEY = 'YOUR_DEEPSEEK_API_KEY';

// Test different possible endpoints
const endpoints = [
  'https://api.deepseek.com/chat/completions',
  'https://api.deepseek.com/v1/chat/completions',
  'https://api.deepseek.com/v1/completions',
];

async function testEndpoint(url) {
  console.log(`\n🧪 Testing: ${url}`);
  console.log('='.repeat(60));

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'user',
            content: 'Say hello'
          }
        ],
        max_tokens: 50,
        stream: false,
      }),
    });

    console.log(`📊 Status: ${response.status} ${response.statusText}`);
    
    const data = await response.text();
    
    if (response.ok) {
      console.log('✅ SUCCESS!');
      console.log('Response:', data.substring(0, 200));
      return true;
    } else {
      console.log('❌ FAILED');
      console.log('Error:', data.substring(0, 500));
      return false;
    }
  } catch (error) {
    console.log('❌ ERROR:', error.message);
    return false;
  }
}

async function main() {
  console.log('\n🚀 DeepSeek API Connectivity Test');
  console.log('API Key:', DEEPSEEK_API_KEY.substring(0, 15) + '...');
  console.log('\n');

  for (const endpoint of endpoints) {
    const success = await testEndpoint(endpoint);
    if (success) {
      console.log('\n\n✨ Found working endpoint:', endpoint);
      console.log('\nUpdate this in src/server/assistant/deepseek.ts:');
      console.log(`const DEEPSEEK_API_URL = '${endpoint}';`);
      return;
    }
  }

  console.log('\n\n⚠️  No working endpoint found!');
  console.log('\nPossible issues:');
  console.log('1. API key is invalid or expired');
  console.log('2. DeepSeek API endpoint has changed');
  console.log('3. Network/firewall blocking the request');
  console.log('4. Account has no credits or is suspended');
  console.log('\nCheck: https://platform.deepseek.com/api-docs/');
}

main();
