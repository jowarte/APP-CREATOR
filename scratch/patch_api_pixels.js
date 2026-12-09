const fs = require('fs');

let api = fs.readFileSync('routes/api.js', 'utf8');

const targetPoint = '  // Sincroniza Token da API de Conversões da Meta (CAPI) e Código de Teste';

const newPixelSync = `  // Sincroniza Eventos de Botões (Meta Pixel & CAPI)
  if (pixelData.quizCtaEvent !== undefined) {
    currentDb.pixels.quizCtaEvent = pixelData.quizCtaEvent;
    if (Array.isArray(currentDb.quizzes)) {
      currentDb.quizzes.forEach(q => {
        q.ctaEvent = pixelData.quizCtaEvent;
        if (q.stages && q.stages.result) {
          q.stages.result.ctaEvent = pixelData.quizCtaEvent;
        }
      });
    }
  }
  if (pixelData.salesCheckoutEvent !== undefined) {
    currentDb.pixels.salesCheckoutEvent = pixelData.salesCheckoutEvent;
  }
  if (pixelData.quizCaptureEvent !== undefined) {
    currentDb.pixels.quizCaptureEvent = pixelData.quizCaptureEvent;
  }

  // Sincroniza Token da API de Conversões da Meta (CAPI) e Código de Teste`;

if (api.includes(targetPoint) && !api.includes('Sincroniza Eventos de Botões')) {
  api = api.replace(targetPoint, newPixelSync);
  fs.writeFileSync('routes/api.js', api, 'utf8');
  console.log('✅ routes/api.js patched with button event synchronization');
} else {
  console.log('ℹ️ routes/api.js already contains button event sync or target not found');
}
