const fs = require('fs');
const html = fs.readFileSync('views/quiz.html', 'utf8');
const lines = html.split('\n');

lines.forEach((l, i) => {
  if (l.includes('_getNextQuizStep') && l.includes('capture')) {
    console.log(`Line ${i + 1}: length ${l.length}`);
    let idx = 0;
    while ((idx = l.indexOf('capture', idx)) !== -1) {
      console.log(`  at ${idx}: ...${l.slice(Math.max(0, idx - 40), Math.min(l.length, idx + 80))}...`);
      idx += 7;
    }
  }
});
