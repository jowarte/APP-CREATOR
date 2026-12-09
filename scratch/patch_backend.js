const fs = require('fs');

// 1. Patch server.js
let serverCode = fs.readFileSync('server.js', 'utf8');

const oldServerConf = `      ctaEvent: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaEvent) || quiz.ctaEvent || 'ViewContent',
      facebookPixelId: quiz.facebookPixelId || currentDb.pixels?.quizFacebookPixelId || currentDb.pixels?.facebookPixelId || '',`;

const newServerConf = `      ctaEvent: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaEvent) || quiz.ctaEvent || 'ViewContent',
      flowOrder: quiz.flowOrder || (quiz.stages && quiz.stages.flowOrder) || ['cover', 'simulator', 'capture', 'questions', 'result'],
      facebookPixelId: quiz.facebookPixelId || currentDb.pixels?.quizFacebookPixelId || currentDb.pixels?.facebookPixelId || '',`;

if (serverCode.includes(oldServerConf)) {
  serverCode = serverCode.replace(oldServerConf, newServerConf);
  fs.writeFileSync('server.js', serverCode, 'utf8');
  console.log('✅ server.js patched with flowOrder');
} else if (serverCode.includes('flowOrder: quiz.flowOrder')) {
  console.log('ℹ️ server.js already contains flowOrder');
} else {
  console.error('❌ Could not find target in server.js');
}

// 2. Patch routes/api.js
let apiCode = fs.readFileSync('routes/api.js', 'utf8');

const oldApiConf = `    ctaEvent: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaEvent) || quiz.ctaEvent || 'ViewContent',
    facebookPixelId: fbPixel,`;

const newApiConf = `    ctaEvent: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaEvent) || quiz.ctaEvent || 'ViewContent',
    flowOrder: quiz.flowOrder || (quiz.stages && quiz.stages.flowOrder) || ['cover', 'simulator', 'capture', 'questions', 'result'],
    facebookPixelId: fbPixel,`;

if (apiCode.includes(oldApiConf)) {
  apiCode = apiCode.replace(oldApiConf, newApiConf);
  fs.writeFileSync('routes/api.js', apiCode, 'utf8');
  console.log('✅ routes/api.js patched with flowOrder');
} else if (apiCode.includes('flowOrder: quiz.flowOrder')) {
  console.log('ℹ️ routes/api.js already contains flowOrder');
} else {
  console.error('❌ Could not find target in routes/api.js');
}
