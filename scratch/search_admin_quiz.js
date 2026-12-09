const fs = require('fs');
const content = fs.readFileSync('views/admin.html', 'utf8');
const lines = content.split('\n');

console.log('Total lines in admin.html:', lines.length);

lines.forEach((line, idx) => {
  if (line.includes('Quiz Interativo') || line.includes('tab-quiz') || line.includes('Etapa 1: Capa') || line.includes('Etapa 3: Simulador') || line.includes('populateFunnelStagesUI')) {
    console.log(`${idx + 1}: ${line.slice(0, 140)}`);
  }
});
