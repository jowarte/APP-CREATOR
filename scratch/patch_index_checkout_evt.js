const fs = require('fs');

let indexHtml = fs.readFileSync('views/index.html', 'utf8');

const oldTrack = `if (window.fbq) fbq('track', 'InitiateCheckout');`;
const newTrack = `const checkoutEvt = (publicConfig.pixels && publicConfig.pixels.salesCheckoutEvent) || 'InitiateCheckout';
      if (window.fbq && checkoutEvt !== 'none') fbq('track', checkoutEvt);`;

if (indexHtml.includes(oldTrack)) {
  indexHtml = indexHtml.replace(oldTrack, newTrack);
  fs.writeFileSync('views/index.html', indexHtml, 'utf8');
  console.log('✅ views/index.html patched with dynamic checkoutEvt');
} else {
  console.log('ℹ️ views/index.html already contains dynamic checkoutEvt or target not found');
}
