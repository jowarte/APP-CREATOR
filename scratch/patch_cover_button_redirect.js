const fs = require('fs');

let content = fs.readFileSync('views/quiz.html', 'utf8');

// Define _handleCoverAdvance right after _handleCaptureAdvance
const targetFunc = 'function _handleCaptureAdvance(';
const newCoverFunc = `function _handleCoverAdvance(nextStep, setStepFn) {
  var altUrl = (_qcover.coverRedirectUrl || _qcover.captureRedirectUrl || _qc.captureRedirectUrl || '').trim();
  if (altUrl) {
    try {
      var target = new URL(altUrl, window.location.origin);
      try {
        var sid = localStorage.getItem('appmake_sid');
        if (sid) target.searchParams.set('sid', sid);
        var lid = localStorage.getItem('appmake_lid');
        if (lid) target.searchParams.set('lid', lid);
      } catch(e) {}
      var curParams = new URLSearchParams(window.location.search);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'src', 'sck'].forEach(function(k) {
        var val = curParams.get(k);
        if (val) target.searchParams.set(k, val);
      });
      setTimeout(function() {
        window.location.href = target.toString();
      }, 100);
      return;
    } catch(err) {
      console.warn('URL redirect error on cover:', err);
    }
  }
  setStepFn(nextStep);
}
function _handleCaptureAdvance(`;

if (content.includes(targetFunc)) {
  content = content.replace(targetFunc, newCoverFunc);
  console.log('✅ Added _handleCoverAdvance');
} else {
  console.log('❌ Could not find targetFunc');
}

// Update the cover button onClick from onClick:()=>t(_getNextQuizStep("cover"))
const oldCoverBtn = 'onClick:()=>t(_getNextQuizStep("cover"))';
const newCoverBtn = 'onClick:()=>_handleCoverAdvance(_getNextQuizStep("cover"),t)';

if (content.includes(oldCoverBtn)) {
  content = content.replace(oldCoverBtn, newCoverBtn);
  console.log('✅ Updated cover button onClick to use _handleCoverAdvance');
} else {
  console.log('❌ Could not find oldCoverBtn');
}

fs.writeFileSync('views/quiz.html', content, 'utf8');
