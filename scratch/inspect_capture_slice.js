const fs = require('fs');
const html = fs.readFileSync('views/quiz.html', 'utf8');
const lines = html.split('\n');
const line = lines[1956]; // 1957 is 1-indexed

console.log(line.slice(12600, 12760));
