const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');

for (let i = 2015; i < 2145; i++) {
  console.log(`${i + 1}: ${lines[i]}`);
}
