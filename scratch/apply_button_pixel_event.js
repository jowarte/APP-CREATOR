const fs = require('fs');

// ==========================================
// 1. UPDATE views/admin.html
// ==========================================
console.log('--- 1. Updating views/admin.html ---');
let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// A. Add HTML selector inside the green card
const targetCardOld = `<p class="text-[11px] text-gray-300 mt-1.5">
                    <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                    Coloque uma URL aqui para o botão abrir seu link. Se deixar <strong>em branco</strong>, o quiz segue normalmente.
                  </p>
                </div>`;

const targetCardNew = `<p class="text-[11px] text-gray-300 mt-1.5">
                    <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                    Coloque uma URL aqui para o botão abrir seu link. Se deixar <strong>em branco</strong>, o quiz segue normalmente.
                  </p>

                  <div class="mt-3 pt-3 border-t border-white/10">
                    <div class="flex items-center justify-between mb-1.5">
                      <label class="block text-xs font-bold uppercase text-white flex items-center gap-1.5">
                        <i class="fa-brands fa-meta text-[#35e6ff]"></i> Evento de Pixel ao Clicar
                      </label>
                      <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">Meta Ads</span>
                    </div>
                    <select id="capturePixelEvent" onchange="toggleCaptureCustomEventInput()" class="w-full px-3 py-2 bg-black/90 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a] focus:outline-none">
                      <option value="Lead">Lead (Cadastro Gerado - Padrão)</option>
                      <option value="InitiateCheckout">InitiateCheckout (Início de Checkout)</option>
                      <option value="ViewContent">ViewContent (Visualização de Conteúdo)</option>
                      <option value="Contact">Contact (Contato / WhatsApp)</option>
                      <option value="CompleteRegistration">CompleteRegistration (Cadastro Completo)</option>
                      <option value="Subscribe">Subscribe (Início de Assinatura)</option>
                      <option value="AddToCart">AddToCart (Adicionar ao Carrinho)</option>
                      <option value="Custom">Custom (Evento Personalizado)</option>
                      <option value="none">Nenhum (Desativar disparo de evento)</option>
                    </select>
                    <div id="captureCustomEventBox" class="hidden mt-2">
                      <input type="text" id="captureCustomEventName" placeholder="Digite o nome do evento (Ex: CliqueBotaoApp, SimularTreino)" class="w-full px-3 py-1.5 bg-black/95 border border-[#35e6ff]/50 rounded-lg text-white text-xs font-mono focus:border-[#35e6ff]">
                    </div>
                    <p class="text-[11px] text-gray-400 mt-1.5">
                      Qual evento o Meta Pixel dispara quando o visitante clica no botão (mesmo redirecionando para seu link).
                    </p>
                  </div>
                </div>`;

if (adminHtml.includes(targetCardOld)) {
  adminHtml = adminHtml.replace(targetCardOld, targetCardNew);
  console.log('✅ Added pixel event selector to green card in admin.html');
} else {
  console.log('❌ Could not find targetCardOld in admin.html');
}

// B. Add toggleCaptureCustomEventInput function
const scriptAnchor = 'function renderStageOrderUI() {';
const toggleFuncCode = `function toggleCaptureCustomEventInput() {
      var sel = document.getElementById('capturePixelEvent');
      var box = document.getElementById('captureCustomEventBox');
      if (sel && box) {
        if (sel.value === 'Custom') {
          box.classList.remove('hidden');
        } else {
          box.classList.add('hidden');
        }
      }
    }

    function renderStageOrderUI() {`;

if (adminHtml.includes(scriptAnchor)) {
  adminHtml = adminHtml.replace(scriptAnchor, toggleFuncCode);
  console.log('✅ Added toggleCaptureCustomEventInput function in admin.html');
} else {
  console.log('❌ Could not find scriptAnchor in admin.html');
}

// C. Populate capturePixelEvent in renderQuizStages
const populateTarget = `if (document.getElementById('captureRedirectUrl')) {
        document.getElementById('captureRedirectUrl').value = cov.captureRedirectUrl || quiz.captureRedirectUrl || '';
      }`;

const populateReplacement = `if (document.getElementById('captureRedirectUrl')) {
        document.getElementById('captureRedirectUrl').value = cov.captureRedirectUrl || quiz.captureRedirectUrl || '';
      }
      if (document.getElementById('capturePixelEvent')) {
        document.getElementById('capturePixelEvent').value = cov.capturePixelEvent || quiz.capturePixelEvent || 'Lead';
        var cEvtName = cov.captureCustomEventName || quiz.captureCustomEventName || '';
        if (document.getElementById('captureCustomEventName')) {
          document.getElementById('captureCustomEventName').value = cEvtName;
        }
        toggleCaptureCustomEventInput();
      }`;

if (adminHtml.includes(populateTarget)) {
  adminHtml = adminHtml.replace(populateTarget, populateReplacement);
  console.log('✅ Added capturePixelEvent population in renderQuizStages');
} else {
  console.log('❌ Could not find populateTarget in admin.html');
}

// D. Save capturePixelEvent in saveQuizStages
const saveTarget = `captureRedirectUrl: document.getElementById('captureRedirectUrl') ? document.getElementById('captureRedirectUrl').value.trim() : ''
      };`;

const saveReplacement = `captureRedirectUrl: document.getElementById('captureRedirectUrl') ? document.getElementById('captureRedirectUrl').value.trim() : '',
        capturePixelEvent: document.getElementById('capturePixelEvent') ? document.getElementById('capturePixelEvent').value : 'Lead',
        captureCustomEventName: document.getElementById('captureCustomEventName') ? document.getElementById('captureCustomEventName').value.trim() : ''
      };`;

if (adminHtml.includes(saveTarget)) {
  adminHtml = adminHtml.replace(saveTarget, saveReplacement);
  console.log('✅ Added capturePixelEvent to saveQuizStages cover object');
} else {
  console.log('❌ Could not find saveTarget in admin.html');
}

// E. Add to fetch PUT body in saveQuizStages
const putBodyTarget = `captureRedirectUrl: (quizStagesState.cover && quizStagesState.cover.captureRedirectUrl) || '',`;
const putBodyReplacement = `captureRedirectUrl: (quizStagesState.cover && quizStagesState.cover.captureRedirectUrl) || '',
            capturePixelEvent: (quizStagesState.cover && quizStagesState.cover.capturePixelEvent) || 'Lead',
            captureCustomEventName: (quizStagesState.cover && quizStagesState.cover.captureCustomEventName) || '',`;

if (adminHtml.includes(putBodyTarget)) {
  adminHtml = adminHtml.replace(putBodyTarget, putBodyReplacement);
  console.log('✅ Added capturePixelEvent to PUT body in saveQuizStages');
} else {
  console.log('❌ Could not find putBodyTarget in admin.html');
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');

// ==========================================
// 2. UPDATE views/quiz.html
// ==========================================
console.log('--- 2. Updating views/quiz.html ---');
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

// Add helper _fireQuizButtonPixel right before _handleCoverAdvance
const coverFuncTarget = 'function _handleCoverAdvance(nextStep, setStepFn) {';
const firePixelFunc = `function _fireQuizButtonPixel(eventName, customName, extraParams) {
  var evt = eventName || 'Lead';
  if (evt === 'none') return;
  var finalEvt = (evt === 'Custom' && customName) ? customName.trim() : evt;
  if (!finalEvt) return;

  var params = Object.assign({
    content_name: 'Botão Capa/Captura Quiz',
    content_category: 'Quiz Funnel',
    currency: 'BRL'
  }, extraParams || {});

  try {
    if (window.fbq) {
      if (['Lead', 'InitiateCheckout', 'ViewContent', 'Contact', 'CompleteRegistration', 'Subscribe', 'AddToCart', 'PageView'].includes(finalEvt)) {
        fbq('track', finalEvt, params);
      } else {
        fbq('trackCustom', finalEvt, params);
      }
    }
  } catch(e) {
    console.warn('Erro ao disparar pixel no clique:', e);
  }

  try {
    var sid = localStorage.getItem('appmake_sid');
    var lid = localStorage.getItem('appmake_lid');
    var payload = {
      sessionId: sid,
      leadId: lid || undefined,
      eventName: finalEvt,
      step: 'button_clicked',
      quizSlug: 'quiz'
    };
    if (extraParams && extraParams.name) payload.name = extraParams.name;
    if (extraParams && extraParams.whatsapp) payload.whatsapp = extraParams.whatsapp;
    if (navigator.sendBeacon) {
      navigator.sendBeacon('/api/funnel/track', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
    } else {
      fetch('/api/funnel/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(function(){});
    }
  } catch(e) {}
}

function _handleCoverAdvance(nextStep, setStepFn) {
  var covEvt = (_qcover.capturePixelEvent || _qc.capturePixelEvent || 'Lead');
  var customEvt = (_qcover.captureCustomEventName || _qc.captureCustomEventName || '');
  _fireQuizButtonPixel(covEvt, customEvt);`;

if (quizHtml.includes(coverFuncTarget)) {
  quizHtml = quizHtml.replace(coverFuncTarget, firePixelFunc);
  console.log('✅ Integrated _fireQuizButtonPixel in _handleCoverAdvance');
} else {
  console.log('❌ Could not find coverFuncTarget in quiz.html');
}

// In _handleCaptureAdvance, fire pixel with name and phone
const capFuncTarget = 'function _handleCaptureAdvance(nextStep, nameVal, phoneVal, setStepFn) {';
const capFuncReplacement = `function _handleCaptureAdvance(nextStep, nameVal, phoneVal, setStepFn) {
  var capEvt = (_qcover.capturePixelEvent || _qc.capturePixelEvent || 'Lead');
  var customEvt = (_qcover.captureCustomEventName || _qc.captureCustomEventName || '');
  _fireQuizButtonPixel(capEvt, customEvt, { name: nameVal, whatsapp: phoneVal });`;

if (quizHtml.includes(capFuncTarget)) {
  quizHtml = quizHtml.replace(capFuncTarget, capFuncReplacement);
  console.log('✅ Integrated _fireQuizButtonPixel in _handleCaptureAdvance');
} else {
  console.log('❌ Could not find capFuncTarget in quiz.html');
}

fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');

// ==========================================
// 3. UPDATE server.js
// ==========================================
console.log('--- 3. Updating server.js ---');
let serverJs = fs.readFileSync('server.js', 'utf8');

const srvTarget = `captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',`;
const srvReplacement = `captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',
      capturePixelEvent: (quiz.stages && quiz.stages.cover && quiz.stages.cover.capturePixelEvent) || quiz.capturePixelEvent || 'Lead',
      captureCustomEventName: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureCustomEventName) || quiz.captureCustomEventName || '',`;

if (serverJs.includes(srvTarget)) {
  serverJs = serverJs.replace(srvTarget, srvReplacement);
  console.log('✅ Added capturePixelEvent to server.js quizConf');
} else {
  console.log('❌ Could not find srvTarget in server.js');
}

fs.writeFileSync('server.js', serverJs, 'utf8');

// ==========================================
// 4. UPDATE routes/api.js
// ==========================================
console.log('--- 4. Updating routes/api.js ---');
let apiJs = fs.readFileSync('routes/api.js', 'utf8');

const apiTarget = `captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',`;
const apiReplacement = `captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',
    capturePixelEvent: (quiz.stages && quiz.stages.cover && quiz.stages.cover.capturePixelEvent) || quiz.capturePixelEvent || 'Lead',
    captureCustomEventName: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureCustomEventName) || quiz.captureCustomEventName || '',`;

if (apiJs.includes(apiTarget)) {
  apiJs = apiJs.replace(apiTarget, apiReplacement);
  console.log('✅ Added capturePixelEvent to routes/api.js public-quiz-config');
} else {
  console.log('❌ Could not find apiTarget in routes/api.js');
}

fs.writeFileSync('routes/api.js', apiJs, 'utf8');

// ==========================================
// 5. UPDATE data/db.json and db.seed.json
// ==========================================
console.log('--- 5. Updating data/db.json ---');
const dbJson = JSON.parse(fs.readFileSync('data/db.json', 'utf8'));
if (dbJson.quizzes && dbJson.quizzes[0]) {
  if (!dbJson.quizzes[0].stages) dbJson.quizzes[0].stages = {};
  if (!dbJson.quizzes[0].stages.cover) dbJson.quizzes[0].stages.cover = {};
  dbJson.quizzes[0].stages.cover.capturePixelEvent = dbJson.quizzes[0].stages.cover.capturePixelEvent || 'Lead';
  dbJson.quizzes[0].stages.cover.captureCustomEventName = dbJson.quizzes[0].stages.cover.captureCustomEventName || '';
  dbJson.quizzes[0].capturePixelEvent = dbJson.quizzes[0].capturePixelEvent || 'Lead';
  dbJson.quizzes[0].captureCustomEventName = dbJson.quizzes[0].captureCustomEventName || '';
  fs.writeFileSync('data/db.json', JSON.stringify(dbJson, null, 2), 'utf8');
  console.log('✅ Updated data/db.json with default capturePixelEvent: Lead');
}

if (fs.existsSync('data/db.seed.json')) {
  const seedJson = JSON.parse(fs.readFileSync('data/db.seed.json', 'utf8'));
  if (seedJson.quizzes && seedJson.quizzes[0]) {
    if (!seedJson.quizzes[0].stages) seedJson.quizzes[0].stages = {};
    if (!seedJson.quizzes[0].stages.cover) seedJson.quizzes[0].stages.cover = {};
    seedJson.quizzes[0].stages.cover.capturePixelEvent = seedJson.quizzes[0].stages.cover.capturePixelEvent || 'Lead';
    seedJson.quizzes[0].stages.cover.captureCustomEventName = seedJson.quizzes[0].stages.cover.captureCustomEventName || '';
    seedJson.quizzes[0].capturePixelEvent = seedJson.quizzes[0].capturePixelEvent || 'Lead';
    seedJson.quizzes[0].captureCustomEventName = seedJson.quizzes[0].captureCustomEventName || '';
    fs.writeFileSync('data/db.seed.json', JSON.stringify(seedJson, null, 2), 'utf8');
    console.log('✅ Updated data/db.seed.json');
  }
}

console.log('🎉 All files updated successfully!');
