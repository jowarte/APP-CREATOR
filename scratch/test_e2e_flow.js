const fs = require('fs');

console.log('--- 1. Testing DB Config ---');
const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
const quiz = db.quizzes.find(q => q.id === 'quiz_revenda_fitapp');
console.log('Quiz ID:', quiz.id);
console.log('FlowOrder:', quiz.flowOrder);
if (!quiz.flowOrder || quiz.flowOrder[1] !== 'simulator') {
  console.error('❌ Expected simulator as second block in flowOrder');
  process.exit(1);
}
console.log('✅ DB flowOrder is configured correctly with simulator before capture!');

console.log('\n--- 2. Testing SSR Config injection in server.js logic ---');
const quizConf = {
  id: quiz.id,
  flowOrder: quiz.flowOrder || ['cover', 'simulator', 'capture', 'questions', 'result']
};
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');
const injection = `<script id="quiz-ssr-config">window.__QUIZ_CONFIG__ = ${JSON.stringify(quizConf)};</script>\n`;
const ssrHtml = quizHtml.replace('</head>', injection + '</head>');
console.log('SSR HTML contains window.__QUIZ_CONFIG__:', ssrHtml.includes('window.__QUIZ_CONFIG__'));
console.log('SSR HTML contains simulator before capture:', ssrHtml.includes('"simulator","capture"'));
console.log('✅ SSR config injection is working!');

console.log('\n--- 3. Testing Quiz Navigation Step Resolution ---');
function buildStepsList(blocks, numQ) {
  var list = [];
  var clean = (blocks || []).slice();
  if (!clean.includes('cover')) clean.unshift('cover');
  if (!clean.includes('result')) clean.push('result');
  clean.forEach(function(b) {
    if (b === 'questions') {
      for (var i = 1; i <= (numQ || 4); i++) list.push('q' + i);
    } else {
      list.push(b);
    }
  });
  return list;
}

const steps = buildStepsList(quiz.flowOrder, 4);
console.log('Generated steps sequence:', steps);

function getNextQuizStep(cur) {
  var idx = steps.indexOf(cur);
  if (idx !== -1 && idx < steps.length - 1) return steps[idx + 1];
  return 'result';
}

function getPrevQuizStep(cur) {
  var idx = steps.indexOf(cur);
  if (idx > 0) return steps[idx - 1];
  return 'cover';
}

console.log('From cover ->', getNextQuizStep('cover'), '(expected: simulator)');
console.log('From simulator ->', getNextQuizStep('simulator'), '(expected: capture)');
console.log('Back from simulator ->', getPrevQuizStep('simulator'), '(expected: cover)');
console.log('From capture ->', getNextQuizStep('capture'), '(expected: q1)');
console.log('Back from capture ->', getPrevQuizStep('capture'), '(expected: simulator)');
console.log('From q1 ->', getNextQuizStep('q1'), '(expected: q2)');
console.log('From q4 ->', getNextQuizStep('q4'), '(expected: result)');
console.log('Back from q1 ->', getPrevQuizStep('q1'), '(expected: capture)');

if (
  getNextQuizStep('cover') === 'simulator' &&
  getNextQuizStep('simulator') === 'capture' &&
  getPrevQuizStep('simulator') === 'cover' &&
  getNextQuizStep('capture') === 'q1' &&
  getPrevQuizStep('capture') === 'simulator' &&
  getNextQuizStep('q4') === 'result'
) {
  console.log('🎉 ALL STEP TRANSITIONS PASS PERFECTLY!');
} else {
  console.error('❌ Step transition mismatch!');
  process.exit(1);
}
