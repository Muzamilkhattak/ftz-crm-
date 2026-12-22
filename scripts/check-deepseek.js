/**
 * DeepSeek API Health Check
 * Comprehensive test of all DeepSeek endpoints and configurations
 */

const API_KEY = process.env.DEEPSEEK_API_KEY || 'sk-9cc09c236cee4b1db44a45649fb68034';

const TEST_CONFIGS = [
  {
    name: 'Official v1 endpoint',
    url: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-chat',
  },
  {
    name: 'Base endpoint',
    url: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-chat',
  },
  {
    name: 'V1 with deepseek-coder',
    url: 'https://api.deepseek.com/v1/chat/completions',
    model: 'deepseek-coder',
  },
  {
    name: 'Official Beta endpoint',
    url: 'https://api.deepseek.com/beta/chat/completions',
    model: 'deepseek-chat',
  },
];

async function testConfig(config) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🧪 Testing: ${config.name}`);
  console.log(`📍 URL: ${config.url}`);
  console.log(`🤖 Model: ${config.model}`);
  console.log('='.repeat(70));

  const payload = {
    model: config.model,
    messages: [
      {
        role: 'system',
        content: 'You are a helpful assistant.',
      },
      {
        role: 'user',
        content: 'Say "Hello, I am working!" if you receive this.',
      },
    ],
    max_tokens: 50,
    temperature: 0.7,
    stream: false,
  };

  try {
    console.log('📤 Sending request...');
    const startTime = Date.now();

    const response = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    const duration = Date.now() - startTime;
    console.log(`⏱️  Response time: ${duration}ms`);
    console.log(`📊 Status: ${response.status} ${response.statusText}`);

    const responseText = await response.text();
    
    if (response.ok) {
      console.log('✅ SUCCESS!');
      try {
        const data = JSON.parse(responseText);
        console.log('💬 Response:', data.choices[0]?.message?.content || 'No content');
        console.log('📈 Usage:', JSON.stringify(data.usage, null, 2));
        return { success: true, config, data };
      } catch (e) {
        console.log('⚠️  Response:', responseText.substring(0, 200));
        return { success: true, config, raw: responseText };
      }
    } else {
      console.log('❌ FAILED');
      try {
        const error = JSON.parse(responseText);
        console.log('🔴 Error:', JSON.stringify(error, null, 2));
        
        if (error.error?.type === 'insufficient_balance_error') {
          console.log('\n💰 BALANCE ISSUE DETECTED');
          console.log('   Your API key is valid but has no credits.');
          console.log('   Add funds at: https://platform.deepseek.com/top_up');
        } else if (response.status === 401) {
          console.log('\n🔑 AUTHENTICATION ISSUE');
          console.log('   API key might be invalid or expired.');
          console.log('   Check at: https://platform.deepseek.com/api_keys');
        } else if (response.status === 404) {
          console.log('\n🚫 ENDPOINT NOT FOUND');
          console.log('   This endpoint might not be available.');
        }
      } catch (e) {
        console.log('🔴 Error:', responseText.substring(0, 500));
      }
      return { success: false, config, error: responseText };
    }
  } catch (error) {
    console.log('❌ REQUEST FAILED');
    console.log('🔴 Error:', error.message);
    return { success: false, config, error: error.message };
  }
}

async function testStreamingEndpoint(config) {
  console.log(`\n${'='.repeat(70)}`);
  console.log(`🌊 Testing STREAMING: ${config.name}`);
  console.log('='.repeat(70));

  const payload = {
    model: config.model,
    messages: [
      { role: 'user', content: 'Count to 5 slowly.' },
    ],
    max_tokens: 50,
    stream: true,
  };

  try {
    const response = await fetch(config.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.log('❌ Streaming failed:', response.status);
      return { success: false };
    }

    console.log('✅ Stream started...');
    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let chunks = 0;

    if (reader) {
      let buffer = '';
      while (chunks < 10) {
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim() && line.startsWith('data: ')) {
            chunks++;
            if (chunks <= 3) {
              console.log('📦 Chunk:', line.substring(0, 80));
            }
          }
        }
      }
      reader.releaseLock();
      console.log(`✅ Received ${chunks} chunks successfully`);
      return { success: true };
    }
  } catch (error) {
    console.log('❌ Streaming error:', error.message);
    return { success: false };
  }
}

async function main() {
  console.log('\n🚀 DeepSeek API Comprehensive Health Check');
  console.log('='.repeat(70));
  console.log('API Key:', API_KEY.substring(0, 15) + '...' + API_KEY.substring(API_KEY.length - 4));
  console.log('Time:', new Date().toISOString());
  
  const results = [];

  // Test all configurations
  for (const config of TEST_CONFIGS) {
    const result = await testConfig(config);
    results.push(result);
    await new Promise(r => setTimeout(r, 1000)); // Rate limit protection
  }

  // Test streaming if any config worked
  const workingConfig = results.find(r => r.success);
  if (workingConfig) {
    await testStreamingEndpoint(workingConfig.config);
  }

  // Summary
  console.log('\n' + '='.repeat(70));
  console.log('📋 SUMMARY');
  console.log('='.repeat(70));
  
  const successCount = results.filter(r => r.success).length;
  console.log(`✅ Successful: ${successCount}/${results.length}`);
  console.log(`❌ Failed: ${results.length - successCount}/${results.length}`);

  if (successCount > 0) {
    console.log('\n🎉 WORKING CONFIGURATION FOUND:');
    const working = results.find(r => r.success);
    console.log(`   Name: ${working.config.name}`);
    console.log(`   URL: ${working.config.url}`);
    console.log(`   Model: ${working.config.model}`);
    console.log('\n📝 Update your .env file:');
    console.log(`   DEEPSEEK_API_URL=${working.config.url}`);
    console.log(`   DEEPSEEK_MODEL=${working.config.model}`);
  } else {
    console.log('\n⚠️  NO WORKING CONFIGURATION FOUND');
    console.log('\n🔧 Troubleshooting Steps:');
    console.log('   1. Check API key at: https://platform.deepseek.com/api_keys');
    console.log('   2. Add credits at: https://platform.deepseek.com/top_up');
    console.log('   3. Check API status at: https://status.deepseek.com');
    console.log('   4. Review docs at: https://platform.deepseek.com/api-docs');
  }

  console.log('\n' + '='.repeat(70));
}

main().catch(console.error);
