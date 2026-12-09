const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');
const l1929 = lines[1928];

let p = l1929.indexOf('Lr=');
if (p === -1) p = l1929.indexOf('Lr =');
console.log('Lr at', p);
if (p !== -1) {
  console.log(l1929.slice(p - 50, p + 200));
}

let pb = l1929.indexOf('Lr/4*100');
console.log('Progress bar at', pb);
if (pb !== -1) {
  console.log(l1929.slice(pb - 100, pb + 100));
}
