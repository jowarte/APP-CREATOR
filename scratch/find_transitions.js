const fs = require('fs');
const content = fs.readFileSync('views/quiz.html', 'utf8');
const lines = content.split('\n');
const l1929 = lines[1928];

function printAround(str, span = 150) {
  let idx = 0;
  while ((idx = l1929.indexOf(str, idx)) !== -1) {
    console.log(`\n=== MATCH FOR: "${str}" at index ${idx} ===`);
    console.log(l1929.slice(Math.max(0, idx - span), Math.min(l1929.length, idx + str.length + span)));
    idx += str.length;
  }
}

printAround('onClick:()=>t("capture")');
printAround('e==="capture"');
printAround('captureButtonText');
printAround('e==="q1"?"capture"');
printAround('simulator');
printAround('onClick:()=>t("result")');
printAround('Voltar');
