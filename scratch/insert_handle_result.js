const fs = require('fs');
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

const resultClickFunc = `function _handleResultCtaClick() {
  var conf = (window.__QUIZ_CONFIG__ && window.__QUIZ_CONFIG__.stages) || {};
  var resConf = conf.result || (typeof _qres !== 'undefined' ? _qres : {}) || {};
  var qc = (typeof _qc !== 'undefined' ? _qc : {}) || {};
  var pixelEvent = resConf.ctaEvent || (window.__QUIZ_CONFIG__ && window.__QUIZ_CONFIG__.ctaEvent) || 'ViewContent';
  var targetUrl = (resConf.redirectUrl || qc.redirectUrl || '/').replace(/#oferta\\b/g, '').trim() || '/';

  // 1. Dispara Meta Pixel do navegador
  try {
    if (window.fbq && pixelEvent !== 'none') {
      fbq('track', pixelEvent, {
        content_name: 'Quiz - Botao Final Resultado',
        content_category: 'Quiz Funnel',
        currency: 'BRL'
      });
    }
  } catch(e) {}

  // 2. Dispara CAPI no servidor
  try {
    var sid = localStorage.getItem('appmake_sid');
    var lid = localStorage.getItem('appmake_lid');
    var payload = {
      sessionId: sid,
      leadId: lid || undefined,
      eventName: pixelEvent,
      step: 'quiz_completed_cta',
      quizSlug: 'quiz'
    };
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/funnel/track', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    }
  } catch(e) {}

  // 3. Monta URL com UTMs e dados do lead
  try {
    var target = new URL(targetUrl, window.location.origin);
    try {
      var sid = localStorage.getItem('appmake_sid');
      if (sid) target.searchParams.set('sid', sid);
      var lid = localStorage.getItem('appmake_lid');
      if (lid) target.searchParams.set('lid', lid);
      if (typeof X !== 'undefined' && X) target.searchParams.set('name', X);
      if (typeof q !== 'undefined' && q) target.searchParams.set('phone', q);
      var curParams = new URLSearchParams(window.location.search);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'src', 'sck'].forEach(function(k) {
        var val = curParams.get(k);
        if (val) target.searchParams.set(k, val);
      });
    } catch(e) {}
    setTimeout(function() {
      window.location.href = target.toString();
    }, 150);
  } catch(err) {
    window.location.href = targetUrl;
  }
}

`;

const target = 'function _fireQuizButtonPixel(';
if (!quizHtml.includes('function _handleResultCtaClick()')) {
  quizHtml = quizHtml.replace(target, resultClickFunc + target);
  fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');
  console.log('✅ Added function _handleResultCtaClick() to views/quiz.html');
} else {
  console.log('Already includes function _handleResultCtaClick()');
}
