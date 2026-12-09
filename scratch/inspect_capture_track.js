const fs = require('fs');
const html = fs.readFileSync('views/quiz.html', 'utf8');
const lines = html.split('\n');

for (let i = 2150; i < 2210; i++) {
  console.log(`${i + 1}: ${lines[i]}`);
}
