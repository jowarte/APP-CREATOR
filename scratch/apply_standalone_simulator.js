const fs = require('fs');

console.log('=== 1. Updating server.js ===');
let serverJs = fs.readFileSync('server.js', 'utf8');

// Add /simulador route before app.get('/quiz')
const srvRouteAnchor = "app.get('/quiz', (req, res) => serveQuiz(req, res, 'quiz'));";
const simRouteCode = `// Rota direta para o Simulador Independente
app.get('/simulador', (req, res) => {
  req.query.step = 'simulator';
  serveQuiz(req, res, 'quiz', { isStandaloneSimulator: true });
});

app.get('/quiz', (req, res) => serveQuiz(req, res, 'quiz'));`;

if (!serverJs.includes("app.get('/simulador'")) {
  if (serverJs.includes(srvRouteAnchor)) {
    serverJs = serverJs.replace(srvRouteAnchor, simRouteCode);
    console.log('✅ Added /simulador route to server.js');
  } else {
    console.log('❌ Could not find srvRouteAnchor in server.js');
  }
} else {
  console.log('ℹ️ /simulador route already present in server.js');
}

// Update serveQuiz signature to accept optional options
const serveQuizSigOld = 'function serveQuiz(req, res, slug) {';
const serveQuizSigNew = 'function serveQuiz(req, res, slug, options = {}) {';
if (serverJs.includes(serveQuizSigOld)) {
  serverJs = serverJs.replace(serveQuizSigOld, serveQuizSigNew);
  console.log('✅ Updated serveQuiz signature');
}

// In serveQuiz quizConf, add isStandaloneSimulator
const quizConfTarget = 'isDefault: true,'; // inside or stages
const srvStagesTarget = 'stages: quiz.stages || null';
const srvStagesReplacement = `stages: quiz.stages || null,
      isStandaloneSimulator: !!(options.isStandaloneSimulator || req.query.step === 'simulator' || req.path === '/simulador')`;

if (serverJs.includes(srvStagesTarget) && !serverJs.includes('isStandaloneSimulator:')) {
  serverJs = serverJs.replace(srvStagesTarget, srvStagesReplacement);
  console.log('✅ Added isStandaloneSimulator to quizConf in server.js');
}

fs.writeFileSync('server.js', serverJs, 'utf8');


console.log('=== 2. Updating views/admin.html ===');
let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// Add copySimDirectUrl and toggleSimCustomEventInput
const adminScriptAnchor = 'function toggleCaptureCustomEventInput() {';
const newAdminSimFuncs = `function copySimDirectUrl() {
      var url = window.location.origin + '/simulador';
      navigator.clipboard.writeText(url).then(function() {
        alert('Link do simulador copiado: ' + url);
      }).catch(function() {
        prompt('Copie o link do simulador:', url);
      });
    }

    function toggleSimCustomEventInput() {
      var sel = document.getElementById('simPixelEvent');
      var box = document.getElementById('simCustomEventBox');
      if (sel && box) {
        if (sel.value === 'Custom') {
          box.classList.remove('hidden');
        } else {
          box.classList.add('hidden');
        }
      }
    }

    function toggleCaptureCustomEventInput() {`;

if (adminHtml.includes(adminScriptAnchor) && !adminHtml.includes('function copySimDirectUrl()')) {
  adminHtml = adminHtml.replace(adminScriptAnchor, newAdminSimFuncs);
  console.log('✅ Added copySimDirectUrl and toggleSimCustomEventInput to admin.html');
}

// Add Direct URL banner and Return Button & Pixel card to Simulator panel
const simPanelAnchor = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título do Simulador</label>`;

const simDirectUrlAndBtnCard = `<!-- LINK DIRETO DO SIMULADOR INDEPENDENTE -->
            <div class="p-4 bg-gradient-to-r from-black/80 via-[#181408] to-black/80 border border-amber-400/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md shadow-amber-400/5">
              <div>
                <span class="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <i class="fa-solid fa-link"></i> Link Direto do Simulador Independente
                </span>
                <p class="text-xs text-white font-mono mt-0.5" id="simDirectUrlDisplay">https://appmake.online/simulador</p>
                <p class="text-[11px] text-gray-400 mt-1">Use este link para divulgar o simulador separado, sem passar pelo quiz.</p>
              </div>
              <div class="flex items-center gap-2">
                <button type="button" onclick="copySimDirectUrl()" class="px-3 py-1.5 bg-amber-400/20 hover:bg-amber-400 text-amber-300 hover:text-black border border-amber-400/40 rounded-lg text-xs font-bold transition flex items-center gap-1.5">
                  <i class="fa-regular fa-copy"></i> Copiar Link
                </button>
                <a href="/simulador" target="_blank" class="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5">
                  <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir ↗
                </a>
              </div>
            </div>

            <!-- BOTÃO DE AÇÃO / RETORNO DO SIMULADOR COM RASTREAMENTO META PIXEL -->
            <div class="p-4 bg-gradient-to-r from-black/80 via-[#141208] to-black/80 border-2 border-amber-400/50 rounded-xl shadow-lg shadow-amber-400/10 space-y-4">
              <div class="flex items-center justify-between">
                <h5 class="text-xs font-bold uppercase text-amber-300 flex items-center gap-1.5">
                  <i class="fa-solid fa-arrow-right-to-bracket"></i> Botão de Ação / Retorno do Simulador
                </h5>
                <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">Personalizável</span>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-bold uppercase text-gray-300 mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-font text-amber-400"></i> Texto do Botão
                  </label>
                  <input type="text" id="simReturnButtonText" placeholder="Ex: VOLTAR PARA O APP → ou GARANTIR MEU APP AGORA →" class="w-full px-4 py-2 bg-black/80 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-amber-400">
                  <p class="text-[11px] text-gray-400 mt-1">Texto exibido dentro do botão principal do simulador.</p>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-300 mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-link text-amber-400"></i> URL de Retorno / Destino
                  </label>
                  <input type="url" id="simReturnUrl" placeholder="Ex: / ou http://fit-app-1c9616-187-127-28-82.traefik.me/ ou checkout" class="w-full px-4 py-2 bg-black/80 border border-amber-400/40 rounded-xl text-white text-xs font-mono focus:border-amber-400">
                  <p class="text-[11px] text-gray-400 mt-1">Se preenchida, o botão envia para esta URL. Se vazia, segue o quiz normal.</p>
                </div>
              </div>

              <div class="pt-3 border-t border-white/10">
                <div class="flex items-center justify-between mb-1.5">
                  <label class="block text-xs font-bold uppercase text-white flex items-center gap-1.5">
                    <i class="fa-brands fa-meta text-[#35e6ff]"></i> Evento de Pixel do Facebook ao Clicar
                  </label>
                  <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">Meta Ads</span>
                </div>
                <select id="simPixelEvent" onchange="toggleSimCustomEventInput()" class="w-full px-3 py-2 bg-black/90 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-amber-400 focus:outline-none">
                  <option value="ViewContent">ViewContent (Visualização de Conteúdo - Padrão)</option>
                  <option value="Lead">Lead (Cadastro Gerado)</option>
                  <option value="InitiateCheckout">InitiateCheckout (Início de Checkout)</option>
                  <option value="Contact">Contact (Contato / WhatsApp)</option>
                  <option value="CompleteRegistration">CompleteRegistration (Cadastro Completo)</option>
                  <option value="Subscribe">Subscribe (Início de Assinatura)</option>
                  <option value="AddToCart">AddToCart (Adicionar ao Carrinho)</option>
                  <option value="Custom">Custom (Evento Personalizado)</option>
                  <option value="none">Nenhum (Desativar disparo de evento)</option>
                </select>
                <div id="simCustomEventBox" class="hidden mt-2">
                  <input type="text" id="simCustomEventName" placeholder="Digite o nome do evento (Ex: SimulouLucro, VoltouAoApp)" class="w-full px-3 py-1.5 bg-black/95 border border-[#35e6ff]/50 rounded-lg text-white text-xs font-mono focus:border-[#35e6ff]">
                </div>
                <p class="text-[11px] text-gray-400 mt-1.5">
                  Qual evento o Meta Pixel dispara quando o visitante clica no botão do simulador.
                </p>
              </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título do Simulador</label>`;

if (adminHtml.includes(simPanelAnchor) && !adminHtml.includes('simReturnButtonText')) {
  adminHtml = adminHtml.replace(simPanelAnchor, simDirectUrlAndBtnCard);
  console.log('✅ Added Direct URL & Return Button UI in admin.html');
}

// Populate fields in renderQuizStages
const simPopulateAnchor = `document.getElementById('simTipText').value = sim.tipText || '';`;
const simPopulateCode = `document.getElementById('simTipText').value = sim.tipText || '';
      if (document.getElementById('simReturnButtonText')) {
        document.getElementById('simReturnButtonText').value = sim.returnButtonText || '';
      }
      if (document.getElementById('simReturnUrl')) {
        document.getElementById('simReturnUrl').value = sim.returnUrl || '';
      }
      if (document.getElementById('simPixelEvent')) {
        document.getElementById('simPixelEvent').value = sim.simPixelEvent || 'ViewContent';
      }
      if (document.getElementById('simCustomEventName')) {
        document.getElementById('simCustomEventName').value = sim.simCustomEventName || '';
      }
      if (typeof toggleSimCustomEventInput === 'function') {
        toggleSimCustomEventInput();
      }
      if (document.getElementById('simDirectUrlDisplay')) {
        document.getElementById('simDirectUrlDisplay').textContent = window.location.origin + '/simulador';
      }`;

if (adminHtml.includes(simPopulateAnchor) && !adminHtml.includes('simReturnButtonText').value) {
  adminHtml = adminHtml.replace(simPopulateAnchor, simPopulateCode);
  console.log('✅ Added simulator return fields population in admin.html');
}

// Save fields in saveQuizStages
const simSaveAnchor = `tipText: document.getElementById('simTipText').value.trim()`;
const simSaveReplacement = `tipText: document.getElementById('simTipText').value.trim(),
        returnButtonText: document.getElementById('simReturnButtonText') ? document.getElementById('simReturnButtonText').value.trim() : '',
        returnUrl: document.getElementById('simReturnUrl') ? document.getElementById('simReturnUrl').value.trim() : '',
        simPixelEvent: document.getElementById('simPixelEvent') ? document.getElementById('simPixelEvent').value : 'ViewContent',
        simCustomEventName: document.getElementById('simCustomEventName') ? document.getElementById('simCustomEventName').value.trim() : ''`;

if (adminHtml.includes(simSaveAnchor) && !adminHtml.includes('returnButtonText:')) {
  adminHtml = adminHtml.replace(simSaveAnchor, simSaveReplacement);
  console.log('✅ Added simulator return fields saving in admin.html');
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');


console.log('=== 3. Updating views/quiz.html ===');
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

// Update _initStep to support /simulador
const oldInitStep = `let _urlStep=(typeof window!=="undefined"?new URLSearchParams(window.location.search).get("step"):null);let _initStep=(_urlStep&&_allQuizSteps.includes(_urlStep)?_urlStep:"cover");`;
const newInitStep = `let _isSimStandalone=(typeof window!=="undefined"&&(window.location.pathname.toLowerCase().startsWith('/simulador')||(window.__QUIZ_CONFIG__&&window.__QUIZ_CONFIG__.isStandaloneSimulator)));let _urlStep=(typeof window!=="undefined"?new URLSearchParams(window.location.search).get("step"):null);let _initStep=_isSimStandalone?"simulator":(_urlStep&&_allQuizSteps.includes(_urlStep)?_urlStep:"cover");`;

if (quizHtml.includes(oldInitStep)) {
  quizHtml = quizHtml.replace(oldInitStep, newInitStep);
  console.log('✅ Updated _initStep for standalone simulator');
}

// Add _handleSimulatorAdvance function
const targetBeforeCoverAdv = 'function _handleCoverAdvance(nextStep, setStepFn) {';
const simAdvFunc = `function _handleSimulatorAdvance(nextStep, setStepFn) {
  var simEvt = (_qsim.simPixelEvent || 'ViewContent');
  var customEvt = (_qsim.simCustomEventName || '');
  if (typeof _fireQuizButtonPixel === 'function') {
    _fireQuizButtonPixel(simEvt, customEvt, {
      content_name: 'Botão Simulador',
      sim_students: P,
      sim_price: R,
      sim_mrr: W
    });
  }

  var retUrl = (_qsim.returnUrl || '').trim();
  if (retUrl) {
    try {
      var target = new URL(retUrl, window.location.origin);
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
      }, 150);
      return;
    } catch(err) {
      console.warn('URL de retorno do simulador inválida:', retUrl, err);
    }
  }

  if (typeof _isSimStandalone !== 'undefined' && _isSimStandalone) {
    window.location.href = retUrl || '/';
    return;
  }

  setStepFn(nextStep);
}

function _handleCoverAdvance(nextStep, setStepFn) {`;

if (quizHtml.includes(targetBeforeCoverAdv) && !quizHtml.includes('_handleSimulatorAdvance')) {
  quizHtml = quizHtml.replace(targetBeforeCoverAdv, simAdvFunc);
  console.log('✅ Added _handleSimulatorAdvance to quiz.html');
}

// Update the buttons in the Simulator section
// Old advance button: onClick:()=>t(_getNextQuizStep("simulator"))
const oldSimAdvBtn = `onClick:()=>t(_getNextQuizStep("simulator")),className:"flex items-center justify-center gap-1 rounded-2xl bg-[#39FF6A] px-4 py-3.5 font-black text-black hover:bg-[#B9FF4B]",children:(_getNextQuizStep("simulator")==="capture"?"AVANÇAR PARA O CADASTRO →":(_qsim.ctaText||"VER MEU RESULTADO →"))`;
const newSimAdvBtn = `onClick:()=>_handleSimulatorAdvance(_getNextQuizStep("simulator"),t),className:"flex items-center justify-center gap-1 rounded-2xl bg-[#39FF6A] px-4 py-3.5 font-black text-black hover:bg-[#B9FF4B]",children:(_qsim.returnButtonText||((typeof _isSimStandalone!=="undefined"&&_isSimStandalone)?"VOLTAR PARA A PÁGINA →":(_getNextQuizStep("simulator")==="capture"?"AVANÇAR PARA O CADASTRO →":(_qsim.ctaText||"VER MEU RESULTADO →"))))`;

if (quizHtml.includes(oldSimAdvBtn)) {
  quizHtml = quizHtml.replace(oldSimAdvBtn, newSimAdvBtn);
  console.log('✅ Updated simulator advance button onClick to use _handleSimulatorAdvance');
} else {
  console.log('❌ Could not find oldSimAdvBtn');
}

// Old back button in simulator: onClick:()=>t(_getPrevQuizStep("simulator"))
const oldSimBackBtn = `onClick:()=>t(_getPrevQuizStep("simulator")),className:"rounded-2xl border border-[#2B372B] bg-[#151915] px-4 py-3.5 font-bold hover:border-[#39FF6A]",children:(_getPrevQuizStep("simulator")==="cover"?"← Voltar para a capa":"← Voltar")`;
const newSimBackBtn = `onClick:()=>{if(typeof _isSimStandalone!=="undefined"&&_isSimStandalone){window.location.href=(_qsim.returnUrl||'/');}else{t(_getPrevQuizStep("simulator"));}},className:"rounded-2xl border border-[#2B372B] bg-[#151915] px-4 py-3.5 font-bold hover:border-[#39FF6A]",children:((typeof _isSimStandalone!=="undefined"&&_isSimStandalone)?"← Voltar para a página":(_getPrevQuizStep("simulator")==="cover"?"← Voltar para a capa":"← Voltar"))`;

if (quizHtml.includes(oldSimBackBtn)) {
  quizHtml = quizHtml.replace(oldSimBackBtn, newSimBackBtn);
  console.log('✅ Updated simulator back button onClick for standalone mode');
} else {
  console.log('❌ Could not find oldSimBackBtn');
}

fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');

console.log('🎉 Scratch update finished!');
