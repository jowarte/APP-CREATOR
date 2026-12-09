const fs = require('fs');
const vm = require('vm');

const html = fs.readFileSync('views/index.html', 'utf8');
const scriptRegex = /<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi;
let match;
let count = 0;

while ((match = scriptRegex.exec(html)) !== null) {
  count++;
  const code = match[1];
  if (!code.trim()) continue;
  try {
    new vm.Script(code);
    console.log(`✅ Script #${count} syntax is valid (${code.length} chars)`);
  } catch (err) {
    console.error(`❌ Script #${count} syntax error:`, err.message);
  }
}
