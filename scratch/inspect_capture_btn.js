const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');
const l1929 = lines[1928];

console.log(l1929.slice(12500, 13700));
