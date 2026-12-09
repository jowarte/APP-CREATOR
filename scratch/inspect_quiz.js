const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');

console.log('--- Lines around 1902-1950 ---');
for (let i = 1901; i < Math.min(1950, lines.length); i++) {
  console.log(`${i + 1}: ${lines[i].slice(0, 140)}`);
}

console.log('\n--- State and step references ---');
for (let i = 1901; i < lines.length; i++) {
  const l = lines[i];
  if (l.includes('useState') || l.includes('capture') || l.includes('simulator') || l.includes('result') || l.includes('setStep')) {
    console.log(`${i + 1}: ${l.slice(0, 140)}`);
  }
}
