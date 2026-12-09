const fs = require('fs');

async function syncLivePixelEvents() {
  const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
  const payload = {
    facebookPixelId: db.pixels?.facebookPixelId || '1099884963052081',
    quizFacebookPixelId: db.pixels?.quizFacebookPixelId || '1099884963052081',
    metaAccessToken: db.pixels?.metaAccessToken || '',
    quizCtaEvent: 'ViewContent',
    salesCheckoutEvent: 'InitiateCheckout',
    quizCaptureEvent: 'Lead'
  };

  try {
    const res = await fetch('https://appmake.online/api/admin/pixels', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': 'appmake_session_authenticated'
      },
      body: JSON.stringify(payload)
    });
    console.log('Live Pixels Update status:', res.status, await res.json());
  } catch (err) {
    console.error('Error syncing live pixels:', err.message);
  }
}

syncLivePixelEvents();
