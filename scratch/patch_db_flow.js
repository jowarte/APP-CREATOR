const fs = require('fs');

function patchDbFile(filePath) {
  if (!fs.existsSync(filePath)) {
    console.log('Skipping non-existent:', filePath);
    return;
  }
  const dbData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  let patched = 0;
  if (dbData.quizzes && Array.isArray(dbData.quizzes)) {
    dbData.quizzes.forEach(q => {
      if (!q.flowOrder) {
        // default to simulator before capture as requested by user
        q.flowOrder = ['cover', 'simulator', 'capture', 'questions', 'result'];
        if (q.stages) q.stages.flowOrder = q.flowOrder;
        patched++;
      }
    });
  }
  if (patched > 0) {
    fs.writeFileSync(filePath, JSON.stringify(dbData, null, 2), 'utf8');
    console.log(`✅ Patched ${patched} quizzes in ${filePath}`);
  } else {
    console.log(`ℹ️ Quizzes already had flowOrder in ${filePath}`);
  }
}

patchDbFile('data/db.json');
patchDbFile('data/db.seed.json');
