const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');
const l1929 = lines[1928];

let idx = l1929.indexOf('Os=');
if (idx === -1) idx = l1929.indexOf('Os =');
if (idx === -1) idx = l1929.indexOf('function Os');
console.log('Os index:', idx);
if (idx !== -1) {
  console.log(l1929.slice(idx - 50, idx + 300));
} else {
  // search Os(
  let p = l1929.indexOf('Os(');
  console.log('Os( at', p);
  console.log(l1929.slice(Math.max(0, p - 300), p + 100));
}
