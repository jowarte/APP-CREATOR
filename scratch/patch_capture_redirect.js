const fs = require('fs');

// 1. Patch server.js
let serverJs = fs.readFileSync('server.js', 'utf8');
const oldServerRedirect = `      redirectUrl: quiz.redirectUrl || '/',`;
const newServerRedirect = `      redirectUrl: quiz.redirectUrl || '/',
      captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',`;

if (serverJs.includes(oldServerRedirect) && !serverJs.includes('captureRedirectUrl:')) {
  serverJs = serverJs.replace(oldServerRedirect, newServerRedirect);
  fs.writeFileSync('server.js', serverJs, 'utf8');
  console.log('✅ server.js patched with captureRedirectUrl');
} else {
  console.log('ℹ️ server.js already has captureRedirectUrl or target not found');
}

// 2. Patch routes/api.js
let apiJs = fs.readFileSync('routes/api.js', 'utf8');
const oldApiRedirect = `    redirectUrl: quiz.redirectUrl || '/',`;
const newApiRedirect = `    redirectUrl: quiz.redirectUrl || '/',
    captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',`;

if (apiJs.includes(oldApiRedirect) && !apiJs.includes('captureRedirectUrl:')) {
  apiJs = apiJs.replace(oldApiRedirect, newApiRedirect);
  fs.writeFileSync('routes/api.js', apiJs, 'utf8');
  console.log('✅ routes/api.js patched with captureRedirectUrl');
} else {
  console.log('ℹ️ routes/api.js already has captureRedirectUrl or target not found');
}

// 3. Patch views/admin.html
let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// A) Add input in HTML
const noticeTextDiv = `                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Texto de Privacidade & Acesso</label>
                  <input type="text" id="captureNoticeText" placeholder="Ex: Usaremos seu WhatsApp para liberar sua simulação e atendimento." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                </div>
              </div>`;

const newNoticeAndRedirect = `                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Texto de Privacidade & Acesso</label>
                  <input type="text" id="captureNoticeText" placeholder="Ex: Usaremos seu WhatsApp para liberar sua simulação e atendimento." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                </div>

                <div class="md:col-span-2 p-3.5 rounded-xl bg-[#2dff8a]/5 border border-[#2dff8a]/20">
                  <div class="flex items-center justify-between mb-1">
                    <label class="block text-xs font-bold uppercase text-[#2dff8a] flex items-center gap-1.5">
                      <i class="fa-solid fa-link"></i> URL Alternativa do Botão "Começar Simulação" (Opcional)
                    </label>
                    <span class="text-[10px] uppercase font-bold text-gray-400">Desvio de Destino</span>
                  </div>
                  <input type="url" id="captureRedirectUrl" placeholder="Ex: https://checkout.cakto.com.br/... ou https://seusite.com/oferta (Deixe vazio para seguir o quiz normalmente)" class="w-full px-4 py-2.5 bg-black/60 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a] placeholder-gray-500 font-mono">
                  <p class="text-[11px] text-gray-400 mt-1.5 leading-relaxed">
                    <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                    <strong>Como funciona:</strong> Se você preencher uma URL acima, ao clicar em "Começar Simulação", o lead será enviado diretamente para esse endereço (com nome e telefone repassados). Se deixar <strong>em branco</strong>, o botão segue normalmente para a próxima etapa do quiz.
                  </p>
                </div>
              </div>`;

if (adminHtml.includes(noticeTextDiv) && !adminHtml.includes('id="captureRedirectUrl"')) {
  adminHtml = adminHtml.replace(noticeTextDiv, newNoticeAndRedirect);
  console.log('✅ Injected captureRedirectUrl input in admin.html');
}

// B) Populate in populateFunnelStagesUI
const populateTarget = `document.getElementById('captureNoticeText').value = cov.noticeText || 'Usaremos seu WhatsApp para liberar seu resultado personalizado e acesso.';`;
const populateAddition = `document.getElementById('captureNoticeText').value = cov.noticeText || 'Usaremos seu WhatsApp para liberar seu resultado personalizado e acesso.';
      if (document.getElementById('captureRedirectUrl')) {
        document.getElementById('captureRedirectUrl').value = cov.captureRedirectUrl || quiz.captureRedirectUrl || '';
      }`;

if (adminHtml.includes(populateTarget) && !adminHtml.includes("document.getElementById('captureRedirectUrl').value")) {
  adminHtml = adminHtml.replace(populateTarget, populateAddition);
  console.log('✅ Populated captureRedirectUrl in admin.html');
}

// C) Save in saveAllQuizStages
const saveCoverTarget = `noticeText: document.getElementById('captureNoticeText').value.trim() || 'Usaremos seu WhatsApp para liberar seu resultado personalizado e acesso.'
      };`;

const saveCoverAddition = `noticeText: document.getElementById('captureNoticeText').value.trim() || 'Usaremos seu WhatsApp para liberar seu resultado personalizado e acesso.',
        captureRedirectUrl: document.getElementById('captureRedirectUrl') ? document.getElementById('captureRedirectUrl').value.trim() : ''
      };`;

if (adminHtml.includes(saveCoverTarget) && !adminHtml.includes('captureRedirectUrl: document.getElementById')) {
  adminHtml = adminHtml.replace(saveCoverTarget, saveCoverAddition);
  console.log('✅ Included captureRedirectUrl in saveAllQuizStages');
}

// D) Also pass captureRedirectUrl in root of save payload
const saveRootTarget = `ctaText: quizStagesState.result.ctaText,
            redirectUrl: quizStagesState.result.redirectUrl,`;

const saveRootAddition = `ctaText: quizStagesState.result.ctaText,
            redirectUrl: quizStagesState.result.redirectUrl,
            captureRedirectUrl: (quizStagesState.cover && quizStagesState.cover.captureRedirectUrl) || '',`;

if (adminHtml.includes(saveRootTarget) && !adminHtml.includes('captureRedirectUrl: (quizStagesState.cover')) {
  adminHtml = adminHtml.replace(saveRootTarget, saveRootAddition);
  console.log('✅ Included captureRedirectUrl in root save payload');
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');

// 4. Patch views/quiz.html
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

// A) Inject _handleCaptureAdvance after _getPrevQuizStep
const prevStepTarget = `function _getPrevQuizStep(cur) {
  var idx = _allQuizSteps.indexOf(cur);
  if (idx > 0) return _allQuizSteps[idx - 1];
  return 'cover';
}`;

const handleCaptureCode = `function _getPrevQuizStep(cur) {
  var idx = _allQuizSteps.indexOf(cur);
  if (idx > 0) return _allQuizSteps[idx - 1];
  return 'cover';
}
function _handleCaptureAdvance(nextStep, nameVal, phoneVal, setStepFn) {
  var altUrl = (_qcover.captureRedirectUrl || _qc.captureRedirectUrl || '').trim();
  if (altUrl) {
    try {
      var target = new URL(altUrl, window.location.origin);
      if (nameVal) target.searchParams.set('name', nameVal);
      if (phoneVal) target.searchParams.set('phone', phoneVal.replace(/\\D/g, ''));
      try {
        var sid = localStorage.getItem('appmake_sid');
        if (sid) target.searchParams.set('sid', sid);
        var lid = localStorage.getItem('appmake_lid');
        if (lid) target.searchParams.set('lid', lid);
      } catch(e) {}
      var curParams = new URLSearchParams(window.location.search);
      curParams.forEach(function(v, k) {
        if (k.startsWith('utm_') && !target.searchParams.has(k)) {
          target.searchParams.set(k, v);
        }
      });
      setTimeout(function() {
        window.location.href = target.toString();
      }, 100);
      return;
    } catch(err) {
      window.location.href = altUrl;
      return;
    }
  }
  setStepFn(nextStep);
}`;

if (quizHtml.includes(prevStepTarget) && !quizHtml.includes('function _handleCaptureAdvance')) {
  quizHtml = quizHtml.replace(prevStepTarget, handleCaptureCode);
  console.log('✅ Injected _handleCaptureAdvance in quiz.html');
}

// B) Update onClick handler of capture advance button
const oldCaptureBtnClick = `disabled:!w,onClick:()=>t(_getNextQuizStep("capture")),className:"mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#39FF6A]`;
const newCaptureBtnClick = `disabled:!w,onClick:()=>_handleCaptureAdvance(_getNextQuizStep("capture"),X,q,t),className:"mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#39FF6A]`;

if (quizHtml.includes(oldCaptureBtnClick)) {
  quizHtml = quizHtml.replace(oldCaptureBtnClick, newCaptureBtnClick);
  console.log('✅ Replaced capture button onClick with _handleCaptureAdvance');
} else {
  console.log('ℹ️ oldCaptureBtnClick not found in quiz.html');
}

fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');

// 5. Update data/db.json and data/db.seed.json
function updateDbFile(p) {
  if (!fs.existsSync(p)) return;
  const db = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (Array.isArray(db.quizzes)) {
    db.quizzes.forEach(q => {
      if (!q.captureRedirectUrl) q.captureRedirectUrl = '';
      if (q.stages && q.stages.cover && q.stages.cover.captureRedirectUrl === undefined) {
        q.stages.cover.captureRedirectUrl = '';
      }
    });
  }
  fs.writeFileSync(p, JSON.stringify(db, null, 2), 'utf8');
  console.log(`✅ Updated ${p} with captureRedirectUrl`);
}

updateDbFile('data/db.json');
updateDbFile('data/db.seed.json');
