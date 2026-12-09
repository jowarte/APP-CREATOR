const fs = require('fs');

function updatePixelsInDb(filePath) {
  if (!fs.existsSync(filePath)) return;
  const db = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!db.pixels) db.pixels = {};
  db.pixels.quizCtaEvent = 'ViewContent';
  db.pixels.salesCheckoutEvent = 'InitiateCheckout';
  db.pixels.quizCaptureEvent = 'Lead';
  if (Array.isArray(db.pages)) {
    db.pages.forEach(p => {
      if (!p.pixels) p.pixels = {};
      p.pixels.quizCtaEvent = 'ViewContent';
      p.pixels.salesCheckoutEvent = 'InitiateCheckout';
      p.pixels.quizCaptureEvent = 'Lead';
    });
  }
  fs.writeFileSync(filePath, JSON.stringify(db, null, 2), 'utf8');
  console.log(`✅ Updated pixel events in ${filePath}`);
}

updatePixelsInDb('data/db.json');
updatePixelsInDb('data/db.seed.json');
