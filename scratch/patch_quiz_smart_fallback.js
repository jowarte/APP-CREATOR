const fs = require('fs');

let content = fs.readFileSync('views/quiz.html', 'utf8');

const oldFunc = 'var altUrl = (_qcover.captureRedirectUrl || _qc.captureRedirectUrl || \'\').trim();';
const newFunc = 'var altUrl = (_qcover.captureRedirectUrl || _qc.captureRedirectUrl || \'\').trim();\n  if (!altUrl && _qcover.captureButtonText && (/^https?:\\/\\//i.test(_qcover.captureButtonText.trim()) || _qcover.captureButtonText.trim().startsWith(\'/\'))) { altUrl = _qcover.captureButtonText.trim(); }';

if (content.includes(oldFunc)) {
  content = content.replace(oldFunc, newFunc);
  console.log('✅ Updated _handleCaptureAdvance with URL auto-detection');
} else {
  console.log('⚠️ Could not find oldFunc');
}

const oldLabel = 'children:(_qcover.captureButtonText||_qcover.buttonText||(_getNextQuizStep("capture")==="simulator"?"COMEÇAR SIMULAÇÃO →":"CONTINUAR →"))';
const newLabel = 'children:((_qcover.captureButtonText && !/^https?:\\/\\//i.test(_qcover.captureButtonText.trim())) ? _qcover.captureButtonText : ((_qcover.buttonText && !/^https?:\\/\\//i.test(_qcover.buttonText.trim())) ? _qcover.buttonText : (_getNextQuizStep("capture")==="simulator"?"COMEÇAR SIMULAÇÃO →":"CONTINUAR →")))';

if (content.includes(oldLabel)) {
  content = content.replace(oldLabel, newLabel);
  console.log('✅ Updated capture button label with smart fallback');
} else {
  console.log('⚠️ Could not find oldLabel');
}

fs.writeFileSync('views/quiz.html', content, 'utf8');
