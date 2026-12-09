const fs = require('fs');

console.log('=== 1. Updating views/admin.html ===');
let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// A. Clean up the alternative URL card from Capa & Captura (leave just clean Title, Badge and Button Text)
// Find the green card in Capa & Captura
const oldGreenCardStart = '<div class="p-3.5 bg-gradient-to-r from-black/80 via-[#0e1713] to-black/80 border-2 border-[#2dff8a]/50 rounded-xl shadow-lg shadow-[#2dff8a]/10">';
const oldGreenCardEnd = 'Qual evento o Meta Pixel dispara quando o visitante clica no botão (mesmo redirecionando para seu link).\n                    </p>\n                  </div>\n                </div>';

if (adminHtml.includes(oldGreenCardStart)) {
  const startIdx = adminHtml.indexOf(oldGreenCardStart);
  const endIdx = adminHtml.indexOf('</div>', adminHtml.indexOf('Qual evento o Meta Pixel dispara quando o visitante clica no botão', startIdx)) + 6;
  if (startIdx !== -1 && endIdx > startIdx) {
    const cardContent = adminHtml.slice(startIdx, endIdx);
    // Replace with a simple hidden input for backward compatibility so JS doesn't break if looking for ID
    const replacement = `<input type="hidden" id="captureRedirectUrl" value=""><input type="hidden" id="capturePixelEvent" value="Lead"><input type="hidden" id="captureCustomEventName" value="">`;
    adminHtml = adminHtml.replace(cardContent, replacement);
    console.log('✅ Removed alternative redirect card from Capa & Captura');
  }
}

// B. In panel-stage-result, replace the old plain CTA inputs with the magnificent highlighted card!
const oldResCtaAnchor = `<div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Texto do Botão CTA Principal</label>
                <input type="text" id="resCtaText" placeholder="Ex: VER COMO FUNCIONA →" class="w-full px-4 py-2.5 bg-black/50 border border-white/10 rounded-xl text-white text-sm focus:border-[#2dff8a]">
              </div>

              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Subtexto do Botão</label>
                <input type="text" id="resCtaSubText" placeholder="Ex: VER APRESENTAÇÃO EM VÍDEO" class="w-full px-4 py-2.5 bg-black/50 border border-white/10 rounded-xl text-white text-sm focus:border-[#2dff8a]">
              </div>

              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">
                  <i class="fa-brands fa-facebook text-blue-400 mr-1"></i> Evento Meta Pixel do Botão
                </label>
                <select id="resCtaEvent" onchange="const p = document.getElementById('pixelQuizCtaEvent'); if (p) p.value = this.value;" class="w-full px-4 py-2.5 bg-black/50 border border-white/10 rounded-xl text-white text-sm focus:border-[#2dff8a]">
                  <option value="ViewContent">Ver Conteúdo (ViewContent - Recomendado para VSL)</option>
                  <option value="InitiateCheckout">Iniciar Finalização de Compra (InitiateCheckout)</option>
                  <option value="Lead">Lead (Lead)</option>
                  <option value="CustomizeProduct">Personalizar Produto (CustomizeProduct)</option>
                  <option value="PageView">Apenas PageView</option>
                </select>
                <p class="text-[11px] text-gray-400 mt-1">Qual evento o botão avisa para a Meta ao levar o visitante para a VSL.</p>
              </div>

              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Link de Destino do Botão</label>
                <input type="text" id="resRedirectUrl" placeholder="/ (topo da página de vendas / VSL)" class="w-full px-4 py-2.5 bg-black/50 border border-white/10 rounded-xl text-white text-sm focus:border-[#2dff8a]">
              </div>`;

const newResCtaCard = `<!-- BOTÃO CTA PRINCIPAL DE RESULTADO & CONVERSÃO (DESTINO & PIXEL) -->
              <div class="md:col-span-2 p-5 bg-gradient-to-r from-black/80 via-[#0e1713] to-black/80 border-2 border-[#2dff8a]/60 rounded-2xl shadow-xl shadow-[#2dff8a]/10 space-y-4">
                <div class="flex items-center justify-between border-b border-white/10 pb-3">
                  <div class="flex items-center gap-2">
                    <div class="w-8 h-8 rounded-xl bg-[#2dff8a]/20 border border-[#2dff8a]/40 grid place-items-center text-[#2dff8a]">
                      <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </div>
                    <div>
                      <h5 class="text-xs font-black uppercase text-white flex items-center gap-2">
                        Botão CTA Principal da Tela de Resultado (Destino & Pixel)
                      </h5>
                      <p class="text-[11px] text-gray-400">É este botão verde final que o lead clica após ver o lucro simulado e as respostas do quiz.</p>
                    </div>
                  </div>
                  <span class="text-[10px] uppercase font-black px-2.5 py-1 rounded-full bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/30">
                    Botão Final de Conversão
                  </span>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                      <i class="fa-solid fa-font text-[#2dff8a]"></i> Texto do Botão
                    </label>
                    <input type="text" id="resCtaText" placeholder="Ex: VER COMO FUNCIONA →" class="w-full px-4 py-2.5 bg-black/80 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a]">
                    <p class="text-[11px] text-gray-400 mt-1">Texto principal no botão (Ex: VER COMO FUNCIONA → ou QUERO MEU APP).</p>
                  </div>

                  <div>
                    <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                      <i class="fa-solid fa-subscript text-[#2dff8a]"></i> Subtexto do Botão
                    </label>
                    <input type="text" id="resCtaSubText" placeholder="Ex: VER APRESENTAÇÃO EM VÍDEO" class="w-full px-4 py-2.5 bg-black/80 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a]">
                    <p class="text-[11px] text-gray-400 mt-1">Linha menor exibida dentro do botão.</p>
                  </div>

                  <div class="md:col-span-2">
                    <label class="block text-xs font-bold uppercase text-[#2dff8a] mb-1 flex items-center gap-1.5">
                      <i class="fa-solid fa-link text-[#2dff8a]"></i> URL / Link de Destino do Botão (Checkout, App ou Página de Vendas)
                    </label>
                    <input type="text" id="resRedirectUrl" placeholder="Ex: https://checkout.cakto.com.br/... ou http://fit-app-1c9616-187-127-28-82.traefik.me/login ou /" class="w-full px-4 py-2.5 bg-black/90 border-2 border-[#2dff8a]/40 rounded-xl text-white text-xs font-mono focus:border-[#2dff8a] placeholder-gray-500">
                    <p class="text-[11px] text-gray-300 mt-1.5">
                      <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                      Para onde o lead é enviado ao clicar no botão final do resultado (o sistema repassa automaticamente Nome, WhatsApp e UTMs).
                    </p>
                  </div>

                  <div class="md:col-span-2 pt-3 border-t border-white/10">
                    <div class="flex items-center justify-between mb-1.5">
                      <label class="block text-xs font-bold uppercase text-white flex items-center gap-1.5">
                        <i class="fa-brands fa-meta text-[#35e6ff]"></i> Evento de Pixel ao Clicar no Botão Final
                      </label>
                      <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">Meta Ads</span>
                    </div>
                    <select id="resCtaEvent" onchange="const p = document.getElementById('pixelQuizCtaEvent'); if (p) p.value = this.value;" class="w-full px-3.5 py-2.5 bg-black/90 border border-white/20 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a] focus:outline-none">
                      <option value="ViewContent">ViewContent (Visualização de Conteúdo - Recomendado para VSL)</option>
                      <option value="InitiateCheckout">InitiateCheckout (Iniciar Finalização de Compra / Checkout)</option>
                      <option value="Lead">Lead (Cadastro Gerado)</option>
                      <option value="Contact">Contact (Contato / WhatsApp)</option>
                      <option value="CompleteRegistration">CompleteRegistration (Cadastro Completo)</option>
                      <option value="Subscribe">Subscribe (Início de Assinatura)</option>
                      <option value="AddToCart">AddToCart (Adicionar ao Carrinho)</option>
                      <option value="CustomizeProduct">CustomizeProduct (Personalizar Produto)</option>
                      <option value="PageView">Apenas PageView</option>
                    </select>
                    <p class="text-[11px] text-gray-400 mt-1.5">
                      Qual evento o Meta Pixel dispara quando o visitante clica para comprar ou ver a apresentação final.
                    </p>
                  </div>
                </div>
              </div>`;

if (adminHtml.includes(oldResCtaAnchor)) {
  adminHtml = adminHtml.replace(oldResCtaAnchor, newResCtaCard);
  console.log('✅ Upgraded Result CTA Button card in admin.html');
} else {
  console.log('⚠️ Could not find oldResCtaAnchor');
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');


console.log('=== 2. Updating views/quiz.html ===');
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

// In views/quiz.html, define _handleResultCtaClick
const resBtnTarget = 'p("a",{id:"quiz-final-cta-btn",href:((_qres.redirectUrl || _qc.redirectUrl || "/").replace(/#oferta\\b/g, "").trim() || "/"),';
const resBtnReplacement = `p("a",{id:"quiz-final-cta-btn",onClick:(e)=>{e.preventDefault();_handleResultCtaClick();},href:((_qres.redirectUrl || _qc.redirectUrl || "/").replace(/#oferta\\b/g, "").trim() || "/"),`;

if (quizHtml.includes(resBtnTarget)) {
  quizHtml = quizHtml.replace(resBtnTarget, resBtnReplacement);
  console.log('✅ Added onClick to #quiz-final-cta-btn in quiz.html');
}

// Add function _handleResultCtaClick
const helperTarget = 'function _fireQuizButtonPixel(';
const resultClickFunc = `function _handleResultCtaClick() {
  var conf = (window.__QUIZ_CONFIG__ && window.__QUIZ_CONFIG__.stages) || {};
  var resConf = conf.result || _qres || {};
  var pixelEvent = resConf.ctaEvent || window.__QUIZ_CONFIG__?.ctaEvent || 'ViewContent';
  var targetUrl = (resConf.redirectUrl || _qc.redirectUrl || '/').replace(/#oferta\\b/g, '').trim() || '/';

  // 1. Fire Browser Meta Pixel
  try {
    if (window.fbq && pixelEvent !== 'none') {
      fbq('track', pixelEvent, {
        content_name: 'Quiz - Botao Final Resultado',
        content_category: 'Quiz Funnel',
        currency: 'BRL'
      });
    }
  } catch(e) {}

  // 2. Fire Server-side CAPI / Funnel track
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

  // 3. Prepare redirect URL with parameters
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
    return;
  } catch(err) {
    window.location.href = targetUrl;
  }
}

function _fireQuizButtonPixel(`;

if (quizHtml.includes(helperTarget) && !quizHtml.includes('_handleResultCtaClick')) {
  quizHtml = quizHtml.replace(helperTarget, resultClickFunc);
  console.log('✅ Added _handleResultCtaClick to quiz.html');
}

fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');

console.log('=== 3. Updating data/db.json & db.seed.json ===');
['data/db.json', 'data/db.seed.json'].forEach(f => {
  if (fs.existsSync(f)) {
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (d.quizzes && d.quizzes[0]) {
      if (!d.quizzes[0].stages) d.quizzes[0].stages = {};
      if (!d.quizzes[0].stages.cover) d.quizzes[0].stages.cover = {};
      if (!d.quizzes[0].stages.simulator) d.quizzes[0].stages.simulator = {};
      if (!d.quizzes[0].stages.result) d.quizzes[0].stages.result = {};

      // Set destination URL in result!
      d.quizzes[0].stages.result.redirectUrl = 'http://fit-app-1c9616-187-127-28-82.traefik.me/login';
      d.quizzes[0].redirectUrl = 'http://fit-app-1c9616-187-127-28-82.traefik.me/login';

      // Clear cover alternative redirect so quiz flows naturally
      d.quizzes[0].stages.cover.captureRedirectUrl = '';
      d.quizzes[0].captureRedirectUrl = '';

      // Clear simulator returnUrl and buttonText dot
      d.quizzes[0].stages.simulator.returnUrl = '';
      d.quizzes[0].stages.simulator.returnButtonText = '';

      fs.writeFileSync(f, JSON.stringify(d, null, 2), 'utf8');
      console.log('✅ Updated stages in ' + f);
    }
  }
});

console.log('🎉 Fix complete!');
