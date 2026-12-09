const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');
const l1929 = lines[1928]; // 0-indexed 1928 is line 1929

console.log('Total length of line 1929:', l1929.length);
// Find occurrences of key terms in line 1929
const terms = ['useState', 'capture', 'simulator', 'result', 'cover', 'q1', 'q2', 'q3', 'q4', '_getNextQuizStep'];
terms.forEach(term => {
  let idx = 0;
  const positions = [];
  while ((idx = l1929.indexOf(term, idx)) !== -1) {
    positions.push(idx);
    idx += term.length;
  }
  console.log(`Term "${term}": ${positions.length} occurrences`);
  if (positions.length > 0 && positions.length <= 5) {
    positions.forEach(p => {
      console.log(`  at ${p}: ...${l1929.slice(Math.max(0, p - 30), Math.min(l1929.length, p + 50))}...`);
    });
  }
});
