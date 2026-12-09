const fs = require('fs');

console.log('=== 1. Updating views/admin.html ===');
let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// Target the hidden inputs we placed in previous turn
const hiddenInputsTarget = `<input type="hidden" id="captureRedirectUrl" value=""><input type="hidden" id="capturePixelEvent" value="Lead"><input type="hidden" id="captureCustomEventName" value="">`;

const newAlternativeButtonCard = `<div class="p-4 bg-gradient-to-r from-black/80 via-[#0e1713] to-black/80 border-2 border-[#2dff8a]/50 rounded-xl shadow-lg shadow-[#2dff8a]/10 space-y-3">
                  <div class="flex items-center justify-between">
                    <label class="block text-xs font-bold uppercase text-[#2dff8a] flex items-center gap-1.5">
                      <i class="fa-solid fa-link"></i> URL do Botão (Destino Alternativo)
                    </label>
                    <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/30">Opcional</span>
                  </div>

                  <div>
                    <input type="url" id="captureRedirectUrl" placeholder="Ex: http://fit-app-1c9616-187-127-28-82.traefik.me/login ou https://checkout.cakto.com.br/..." class="w-full px-4 py-2.5 bg-black/80 border border-[#2dff8a]/40 rounded-xl text-white text-xs font-mono focus:border-[#2dff8a] focus:ring-1 focus:ring-[#2dff8a] placeholder-gray-500">
                    <p class="text-[11px] text-gray-300 mt-1">
                      <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                      Coloque a URL de destino aqui para onde deseja enviar o visitante. Se deixar em branco, o quiz segue sempre o fluxo normal.
                    </p>
                  </div>

                  <div class="pt-2 border-t border-white/10">
                    <label class="block text-xs font-bold uppercase text-white mb-1.5 flex items-center gap-1.5">
                      <i class="fa-solid fa-route text-[#2dff8a]"></i> Em qual etapa do funil essa URL vai entrar?
                    </label>
                    <select id="quizRedirectStage" class="w-full px-3.5 py-2.5 bg-black/95 border border-[#2dff8a]/40 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a] focus:outline-none">
                      <option value="result">🏁 Na Tela Final de Resultado (Padrão: Segue todo o fluxo do quiz até o botão final)</option>
                      <option value="capture">⚡ Logo após a 1ª etapa / Captura (Salva o lead com WhatsApp e já direciona para o teste ou VSL)</option>
                      <option value="cover">🚀 Imediatamente no Botão da Capa (Direcionamento direto sem pedir cadastro)</option>
                    </select>
                    <p class="text-[11px] text-gray-400 mt-1.5">
                      💡 <strong>Controle de Fluxo:</strong> Se você quiser já na 1ª etapa do quiz direcionar a pessoa pra um teste ou VSL, selecione <em>'Logo após a 1ª etapa / Captura'</em>. Se quiser o fluxo normal completo, mantenha <em>'Na Tela Final de Resultado'</em>.
                    </p>
                  </div>

                  <div class="pt-2 border-t border-white/10">
                    <div class="flex items-center justify-between mb-1.5">
                      <label class="block text-xs font-bold uppercase text-white flex items-center gap-1.5">
                        <i class="fa-brands fa-meta text-[#35e6ff]"></i> Evento de Pixel ao Redirecionar
                      </label>
                      <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">Meta Ads</span>
                    </div>
                    <select id="capturePixelEvent" onchange="toggleCaptureCustomEventInput()" class="w-full px-3 py-2 bg-black/90 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a] focus:outline-none">
                      <option value="ViewContent">ViewContent (Visualização de Conteúdo - Recomendado para VSL / App)</option>
                      <option value="Lead">Lead (Cadastro Gerado - Padrão)</option>
                      <option value="InitiateCheckout">InitiateCheckout (Início de Checkout)</option>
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
                      Qual evento o Meta Pixel dispara quando o visitante clica no botão configurado.
                    </p>
                  </div>
                </div>`;

if (adminHtml.includes(hiddenInputsTarget)) {
  adminHtml = adminHtml.replace(hiddenInputsTarget, newAlternativeButtonCard);
  console.log('✅ Added alternative button card with stage selector in views/admin.html');
} else {
  console.log('⚠️ Could not find hiddenInputsTarget in admin.html');
}

// Ensure populateQuizForm sets quizRedirectStage
const populateAnchor = `if (document.getElementById('captureRedirectUrl')) {
        document.getElementById('captureRedirectUrl').value = cov.captureRedirectUrl || quiz.captureRedirectUrl || '';
      }`;

const populateWithStage = `if (document.getElementById('captureRedirectUrl')) {
        document.getElementById('captureRedirectUrl').value = cov.captureRedirectUrl || quiz.captureRedirectUrl || quiz.redirectUrl || '';
      }
      if (document.getElementById('quizRedirectStage')) {
        document.getElementById('quizRedirectStage').value = cov.redirectStage || quiz.redirectStage || 'result';
      }`;

if (adminHtml.includes(populateAnchor)) {
  adminHtml = adminHtml.replace(populateAnchor, populateWithStage);
  console.log('✅ Added quizRedirectStage to populateQuizForm');
}

// Ensure saveQuizStages saves quizRedirectStage
const saveAnchor = `captureRedirectUrl: document.getElementById('captureRedirectUrl') ? document.getElementById('captureRedirectUrl').value.trim() : '',`;

const saveWithStage = `captureRedirectUrl: document.getElementById('captureRedirectUrl') ? document.getElementById('captureRedirectUrl').value.trim() : '',
        redirectStage: document.getElementById('quizRedirectStage') ? document.getElementById('quizRedirectStage').value : 'result',`;

if (adminHtml.includes(saveAnchor)) {
  adminHtml = adminHtml.replace(saveAnchor, saveWithStage);
  console.log('✅ Added redirectStage to saveQuizStages');
}

// Also at the top level quiz payload in saveQuizStages
const topLevelAnchor = `captureRedirectUrl: (quizStagesState.cover && quizStagesState.cover.captureRedirectUrl) || '',`;

const topLevelWithStage = `captureRedirectUrl: (quizStagesState.cover && quizStagesState.cover.captureRedirectUrl) || '',
            redirectStage: (quizStagesState.cover && quizStagesState.cover.redirectStage) || 'result',`;

if (adminHtml.includes(topLevelAnchor)) {
  adminHtml = adminHtml.replace(topLevelAnchor, topLevelWithStage);
  console.log('✅ Added redirectStage to top level quiz payload');
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');


console.log('=== 2. Updating views/quiz.html ===');
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

// Update _handleCoverAdvance and _handleCaptureAdvance to respect redirectStage
const oldCaptureAdvanceStart = 'function _handleCaptureAdvance(nextStep, nameVal, phoneVal, setStepFn) {';
const newCaptureAdvance = `function _handleCoverAdvance(nextStep, setStepFn) {
  var covEvt = (_qcover.capturePixelEvent || _qc.capturePixelEvent || 'Lead');
  var customEvt = (_qcover.captureCustomEventName || _qc.captureCustomEventName || '');
  var redirectStage = (_qcover.redirectStage || _qc.redirectStage || 'result');
  var altUrl = (_qcover.coverRedirectUrl || _qcover.captureRedirectUrl || _qc.captureRedirectUrl || '').trim();

  // Redireciona na Capa SOMENTE se redirectStage for explicitamente 'cover'
  if (redirectStage === 'cover' && altUrl) {
    _fireQuizButtonPixel(covEvt, customEvt);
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
    } catch(e) {
      window.location.href = altUrl;
      return;
    }
  }

  // Caso contrário, avança no fluxo normal
  setStepFn(nextStep);
}

function _handleCaptureAdvance(nextStep, nameVal, phoneVal, setStepFn) {
  var capEvt = (_qcover.capturePixelEvent || _qc.capturePixelEvent || 'Lead');
  var customEvt = (_qcover.captureCustomEventName || _qc.captureCustomEventName || '');
  _fireQuizButtonPixel(capEvt, customEvt, { name: nameVal, whatsapp: phoneVal });

  var redirectStage = (_qcover.redirectStage || _qc.redirectStage || 'result');
  var altUrl = (_qcover.captureRedirectUrl || _qc.captureRedirectUrl || '').trim();

  // Redireciona na Captura (1ª etapa) SOMENTE se redirectStage for 'capture'
  if (redirectStage === 'capture' && altUrl) {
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
        if (!target.searchParams.has(k)) target.searchParams.set(k, v);
      });
      setTimeout(function() {
        window.location.href = target.toString();
      }, 150);
      return;
    } catch(err) {
      window.location.href = altUrl;
      return;
    }
  }

  // Se redirectStage for 'result' ou não especificado, o fluxo normal segue para as próximas perguntas!
  setStepFn(nextStep);
}`;

// Find old _handleCoverAdvance and _handleCaptureAdvance
const oldCoverAdvanceIdx = quizHtml.indexOf('function _handleCoverAdvance');
const oldCaptureAdvanceEnd = quizHtml.indexOf('setStepFn(nextStep);', quizHtml.indexOf('function _handleCaptureAdvance')) + 'setStepFn(nextStep);'.length + 2;

if (oldCoverAdvanceIdx !== -1 && oldCaptureAdvanceEnd > oldCoverAdvanceIdx) {
  const oldBlock = quizHtml.slice(oldCoverAdvanceIdx, oldCaptureAdvanceEnd);
  quizHtml = quizHtml.replace(oldBlock, newCaptureAdvance);
  console.log('✅ Replaced _handleCoverAdvance and _handleCaptureAdvance in quiz.html');
} else {
  console.log('⚠️ Could not locate advance functions in quiz.html');
}

// In _handleResultCtaClick, make sure it also falls back to captureRedirectUrl if resConf.redirectUrl is default '/'
const oldResClickFunc = 'var targetUrl = (resConf.redirectUrl || qc.redirectUrl || \'/\').replace(/#oferta\\\\b/g, \'\').trim() || \'/\';';
const newResClickFunc = `var targetUrl = ((resConf.redirectUrl && resConf.redirectUrl !== '/') ? resConf.redirectUrl : ((conf.cover && conf.cover.captureRedirectUrl) || qc.redirectUrl || '/')).replace(/#oferta\\\\b/g, '').trim() || '/';`;

if (quizHtml.includes(oldResClickFunc)) {
  quizHtml = quizHtml.replace(oldResClickFunc, newResClickFunc);
  console.log('✅ Updated targetUrl fallback in _handleResultCtaClick');
}

fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');

console.log('=== 3. Updating data/db.json & db.seed.json ===');
['data/db.json', 'data/db.seed.json'].forEach(f => {
  if (fs.existsSync(f)) {
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (d.quizzes && d.quizzes[0]) {
      const q = d.quizzes[0];
      if (!q.stages) q.stages = {};
      if (!q.stages.cover) q.stages.cover = {};
      if (!q.stages.result) q.stages.result = {};

      q.redirectStage = 'result';
      q.stages.cover.redirectStage = 'result';
      q.stages.cover.captureRedirectUrl = 'http://fit-app-1c9616-187-127-28-82.traefik.me/login';
      q.stages.result.redirectUrl = 'http://fit-app-1c9616-187-127-28-82.traefik.me/login';
      q.redirectUrl = 'http://fit-app-1c9616-187-127-28-82.traefik.me/login';

      fs.writeFileSync(f, JSON.stringify(d, null, 2), 'utf8');
      console.log('✅ Updated ' + f);
    }
  }
});

console.log('🎉 Done configuring flexible funnel stage redirect!');
