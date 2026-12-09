const fs = require('fs');

async function syncLiveVsl() {
  const db = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
  const vsl = db.vsl || {};
  console.log('Sending VSL update to https://appmake.online/api/admin/vsl ...');
  console.log('delayRememberVisitor:', vsl.delayRememberVisitor);

  try {
    const res = await fetch('https://appmake.online/api/admin/vsl', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Admin-Token': 'appmake_session_authenticated'
      },
      body: JSON.stringify({
        pageId: (db.pages && db.pages[0] && db.pages[0].id) || 'p_home',
        vsl: vsl
      })
    });

    const data = await res.json();
    console.log('Live VSL Update status:', res.status, data);
  } catch (err) {
    console.error('Error syncing live VSL:', err.message);
  }
}

syncLiveVsl();
