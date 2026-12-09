const fs = require('fs');

// 1. Update data/db.json
const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
if (db.vsl) db.vsl.delayRememberVisitor = true;
if (db.pages) {
  db.pages.forEach(p => {
    if (p.vsl) p.vsl.delayRememberVisitor = true;
  });
}
fs.writeFileSync('data/db.json', JSON.stringify(db, null, 2), 'utf8');
console.log('✅ Updated data/db.json: delayRememberVisitor = true');

// 2. Update data/db.seed.json
const seed = JSON.parse(fs.readFileSync('data/db.seed.json', 'utf8'));
if (seed.vsl) seed.vsl.delayRememberVisitor = true;
if (seed.pages) {
  seed.pages.forEach(p => {
    if (p.vsl) p.vsl.delayRememberVisitor = true;
  });
}
fs.writeFileSync('data/db.seed.json', JSON.stringify(seed, null, 2), 'utf8');
console.log('✅ Updated data/db.seed.json: delayRememberVisitor = true');
