const fs = require('fs');

let indexHtml = fs.readFileSync('views/index.html', 'utf8');

// 1. Replace head anti-flash check
const oldHead = `    // Immediate anti-flash check for pitch delay
    (function() {
      try {
        const conf = window.__INITIAL_CONFIG__ || {};
        const v = conf.vsl || {};
        const params = new URLSearchParams(window.location.search);
        const bypass = params.get('delay') === 'off' || params.get('pitch') === 'true';
        const isTest = params.has('test_delay') || params.has('reset') || params.has('teste');
        const slug = (conf.pageInfo && conf.pageInfo.slug) || 'home';
        const pageKey = 'pitch_revealed_' + slug;

        if (isTest) {
          try { localStorage.removeItem(pageKey); } catch(e) {}
        }

        const isRemembered = !isTest && v.delayRememberVisitor === true && localStorage.getItem(pageKey) === 'true';

        if (v.delayEnabled && !bypass && !isRemembered) {
          document.documentElement.classList.add('pitch-delay-active');
        }
      } catch(e) {}
    })();`;

const newHead = `    // Immediate anti-flash check for pitch delay (dual localStorage + cookie)
    (function() {
      try {
        const conf = window.__INITIAL_CONFIG__ || {};
        const v = conf.vsl || {};
        const params = new URLSearchParams(window.location.search);
        const bypass = params.get('delay') === 'off' || params.get('pitch') === 'true';
        const isTest = params.has('test_delay') || params.has('reset') || params.has('teste');
        const slug = (conf.pageInfo && conf.pageInfo.slug) || 'home';
        const pageKey = 'pitch_revealed_' + slug;

        if (isTest) {
          try {
            localStorage.removeItem(pageKey);
            localStorage.removeItem('pitch_revealed');
            document.cookie = pageKey + '=; path=/; max-age=0';
            document.cookie = 'pitch_revealed=; path=/; max-age=0';
          } catch(e) {}
        }

        const isWatchedStorage = (localStorage.getItem(pageKey) === 'true' || localStorage.getItem('pitch_revealed') === 'true');
        const isWatchedCookie = document.cookie.indexOf(pageKey + '=true') !== -1 || document.cookie.indexOf('pitch_revealed=true') !== -1;
        const rememberEnabled = v.delayRememberVisitor !== false;
        const isRemembered = !isTest && rememberEnabled && (isWatchedStorage || isWatchedCookie);

        if (v.delayEnabled && !bypass && !isRemembered) {
          document.documentElement.classList.add('pitch-delay-active');
        }
      } catch(e) {}
    })();`;

if (indexHtml.includes(oldHead)) {
  indexHtml = indexHtml.replace(oldHead, newHead);
  console.log('✅ Head check replaced in index.html');
} else {
  console.error('❌ Could not find oldHead in index.html');
  process.exit(1);
}

// 2. Replace initPitchDelay check
const oldInitCheck = `      // If already watched and remember visitor is explicitly enabled
      if (!isTestMode && v.delayRememberVisitor === true && localStorage.getItem(pageKey) === 'true') {
        document.documentElement.classList.remove('pitch-delay-active');
        revealDelayedContent(false);
        return;
      }`;

const newInitCheck = `      // If already watched and remember visitor is enabled (checks localStorage + cookie)
      const isWatchedStorage = (localStorage.getItem(pageKey) === 'true' || localStorage.getItem('pitch_revealed') === 'true');
      const isWatchedCookie = document.cookie.indexOf(pageKey + '=true') !== -1 || document.cookie.indexOf('pitch_revealed=true') !== -1;
      const rememberEnabled = v.delayRememberVisitor !== false;

      if (!isTestMode && rememberEnabled && (isWatchedStorage || isWatchedCookie)) {
        document.documentElement.classList.remove('pitch-delay-active');
        revealDelayedContent(false);
        console.log('%c[Pitch Delay] Visitante reconhecido! Página liberada 100% aberta sem esperar.', 'color:#2dff8a; font-weight:bold;');
        return;
      }`;

if (indexHtml.includes(oldInitCheck)) {
  indexHtml = indexHtml.replace(oldInitCheck, newInitCheck);
  console.log('✅ Init check replaced in index.html');
} else {
  console.error('❌ Could not find oldInitCheck in index.html');
  process.exit(1);
}

// 3. Replace revealDelayedContent save
const oldRevealSave = `      if (!isTestMode && v.delayRememberVisitor === true) {
        const slug = (publicConfig.pageInfo && publicConfig.pageInfo.slug) || 'home';
        try {
          localStorage.setItem('pitch_revealed_' + slug, 'true');
        } catch (e) {}
      }`;

const newRevealSave = `      if (!isTestMode && (v.delayRememberVisitor !== false)) {
        const slug = (publicConfig.pageInfo && publicConfig.pageInfo.slug) || 'home';
        const pageKey = 'pitch_revealed_' + slug;
        try {
          localStorage.setItem(pageKey, 'true');
          localStorage.setItem('pitch_revealed', 'true');
          document.cookie = pageKey + '=true; path=/; max-age=2592000; SameSite=Lax';
          document.cookie = 'pitch_revealed=true; path=/; max-age=2592000; SameSite=Lax';
        } catch (e) {}
      }`;

if (indexHtml.includes(oldRevealSave)) {
  indexHtml = indexHtml.replace(oldRevealSave, newRevealSave);
  console.log('✅ Reveal save replaced in index.html');
} else {
  console.error('❌ Could not find oldRevealSave in index.html');
  process.exit(1);
}

fs.writeFileSync('views/index.html', indexHtml, 'utf8');
console.log('🎉 views/index.html successfully updated with bulletproof visitor memory!');
