const fs = require('fs');
const html = fs.readFileSync('views/quiz.html', 'utf8');
const lines = html.split('\n');
const line = lines[1956];

console.log(line.slice(12300, 12700));
