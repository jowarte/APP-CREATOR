const fs = require('fs');
const html = fs.readFileSync('views/admin.html', 'utf8');
const lines = html.split('\n');
lines.forEach((l, i) => {
  if (l.includes('pixelFacebookId')) {
    console.log(i + 1, l.slice(0, 120));
  }
});
