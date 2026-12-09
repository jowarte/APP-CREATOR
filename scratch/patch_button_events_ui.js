const fs = require('fs');

let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// 1. Verify target in tab-pixels
const staticBoxTarget = '<div class="p-3.5 bg-black/40 rounded-xl border border-white/5 text-xs text-gray-300">';
const staticBoxEndTarget = '<!-- Pixels da Página de Vendas Selecionada -->';

const boxStart = adminHtml.indexOf(staticBoxTarget);
const boxEnd = adminHtml.indexOf('<div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-6">', boxStart);

if (boxStart === -1 || boxEnd === -1) {
  console.error('❌ Could not find static box target in views/admin.html');
  process.exit(1);
}

const newEventConfigBox = `<!-- ======================================================== -->
          <!-- CONFIGURAÇÃO DOS EVENTOS DOS BOTÕES (META PIXEL & CAPI) -->
          <!-- ======================================================== -->
          <div class="p-5 bg-gradient-to-b from-[#0e1713] to-black/60 rounded-2xl border border-[#2dff8a]/30 shadow-xl space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h4 class="text-sm font-bold text-white flex items-center gap-2">
                  <span class="w-6 h-6 rounded-lg bg-[#2dff8a]/20 text-[#2dff8a] flex items-center justify-center text-xs">
                    <i class="fa-solid fa-bullseye"></i>
                  </span>
                  Configuração de Eventos dos Botões (Meta Pixel &amp; API de Conversões)
                </h4>
                <p class="text-xs text-gray-400 mt-0.5">
                  Escolha qual evento o Meta Pixel e a CAPI disparam em cada botão e ação do funil.
                </p>
              </div>
              <span class="text-[10px] uppercase font-black px-2.5 py-1 rounded-full bg-[#2dff8a]/15 text-[#2dff8a] border border-[#2dff8a]/30 self-start sm:self-center">
                Disparo Duplo (Browser + CAPI)
              </span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <!-- Evento 1: Botão Final do Quiz (Leva à VSL / Vídeo) -->
              <div class="p-4 rounded-xl bg-black/50 border border-purple-500/30 space-y-2 hover:border-purple-400 transition">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-black uppercase text-purple-400 flex items-center gap-1.5">
                    <i class="fa-solid fa-arrow-up-right-from-square"></i> Botão Final do Quiz (Vai p/ VSL)
                  </span>
                  <span class="text-[10px] text-gray-500 font-mono">quiz_result</span>
                </div>
                <label class="block text-xs text-gray-300">
                  Evento Meta disparado ao clicar em <strong>"VER COMO FUNCIONA →"</strong>:
                </label>
                <select id="pixelQuizCtaEvent" onchange="syncQuizCtaEventToQuizStages(this.value)" class="w-full px-3.5 py-2.5 bg-[#0a120e] border border-purple-500/40 rounded-xl text-white text-xs font-bold focus:border-purple-400 focus:outline-none">
                  <option value="ViewContent">ViewContent (Visualização de Conteúdo - Recomendado p/ VSL)</option>
                  <option value="InitiateCheckout">InitiateCheckout (Início de Finalização de Compra)</option>
                  <option value="Lead">Lead (Cadastro Gerado)</option>
                  <option value="Contact">Contact (Contato)</option>
                  <option value="CustomizeProduct">CustomizeProduct (Personalizar Produto)</option>
                  <option value="none">Nenhum (Desativar evento neste botão)</option>
                </select>
                <p class="text-[10px] text-gray-400">
                  <i class="fa-solid fa-circle-info text-purple-400 mr-1"></i>
                  Como este botão leva para a VSL e não direto para o checkout, o evento recomendado é <strong>ViewContent</strong>.
                </p>
              </div>

              <!-- Evento 2: Botão de Compra / Checkout da Página de Vendas -->
              <div class="p-4 rounded-xl bg-black/50 border border-amber-500/30 space-y-2 hover:border-amber-400 transition">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-black uppercase text-amber-400 flex items-center gap-1.5">
                    <i class="fa-solid fa-cart-shopping"></i> Botões de Compra (Página de Vendas / VSL)
                  </span>
                  <span class="text-[10px] text-gray-500 font-mono">checkout_click</span>
                </div>
                <label class="block text-xs text-gray-300">
                  Evento Meta disparado ao clicar em <strong>"QUERO MEU FIT APP"</strong> / Planos:
                </label>
                <select id="pixelSalesCheckoutEvent" class="w-full px-3.5 py-2.5 bg-[#0a120e] border border-amber-500/40 rounded-xl text-white text-xs font-bold focus:border-amber-400 focus:outline-none">
                  <option value="InitiateCheckout">InitiateCheckout (Início de Finalização de Compra - Recomendado)</option>
                  <option value="AddPaymentInfo">AddPaymentInfo (Adicionar Informações de Pagamento)</option>
                  <option value="AddToCart">AddToCart (Adicionar ao Carrinho)</option>
                  <option value="Purchase">Purchase (Compra Aprovada)</option>
                  <option value="ViewContent">ViewContent (Visualização de Conteúdo)</option>
                  <option value="none">Nenhum (Desativar evento)</option>
                </select>
                <p class="text-[10px] text-gray-400">
                  <i class="fa-solid fa-circle-info text-amber-400 mr-1"></i>
                  Dispara quando o lead clica em qualquer botão de compra da VSL que abre o checkout de pagamento da Cakto.
                </p>
              </div>

              <!-- Evento 3: Formulário de Captura do Quiz (Nome + WhatsApp) -->
              <div class="p-4 rounded-xl bg-black/50 border border-blue-500/30 space-y-2 hover:border-blue-400 transition">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-black uppercase text-blue-400 flex items-center gap-1.5">
                    <i class="fa-solid fa-address-card"></i> Formulário de Captura (Quiz)
                  </span>
                  <span class="text-[10px] text-gray-500 font-mono">lead_captured</span>
                </div>
                <label class="block text-xs text-gray-300">
                  Evento Meta disparado ao preencher <strong>Nome + WhatsApp</strong> e avançar:
                </label>
                <select id="pixelQuizCaptureEvent" class="w-full px-3.5 py-2.5 bg-[#0a120e] border border-blue-500/40 rounded-xl text-white text-xs font-bold focus:border-blue-400 focus:outline-none">
                  <option value="Lead">Lead (Cadastro Gerado - Padrão Oficial)</option>
                  <option value="CompleteRegistration">CompleteRegistration (Registro Completo)</option>
                  <option value="Contact">Contact (Contato)</option>
                  <option value="none">Nenhum (Desativar evento)</option>
                </select>
                <p class="text-[10px] text-gray-400">
                  <i class="fa-solid fa-circle-info text-blue-400 mr-1"></i>
                  Dispara no Meta Pixel + CAPI e envia os dados via Webhook para o Noé Flow com o telefone e nome do lead.
                </p>
              </div>

              <!-- Evento 4: Visualização Inicial da Página / Quiz -->
              <div class="p-4 rounded-xl bg-black/50 border border-emerald-500/30 space-y-2 hover:border-emerald-400 transition">
                <div class="flex items-center justify-between">
                  <span class="text-[11px] font-black uppercase text-[#2dff8a] flex items-center gap-1.5">
                    <i class="fa-solid fa-eye"></i> Carregamento de Página (Quiz &amp; VSL)
                  </span>
                  <span class="text-[10px] text-gray-500 font-mono">page_view</span>
                </div>
                <label class="block text-xs text-gray-300">
                  Evento disparado automaticamente ao abrir qualquer página:
                </label>
                <div class="px-3.5 py-2.5 bg-[#0a120e] border border-emerald-500/30 rounded-xl text-[#2dff8a] text-xs font-mono font-bold flex items-center justify-between">
                  <span>PageView (Visualização de Página)</span>
                  <i class="fa-solid fa-lock text-gray-500 text-[10px]" title="Padrão obrigatório do Meta"></i>
                </div>
                <p class="text-[10px] text-gray-400">
                  <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                  Padrão do Meta para registrar o tráfego inicial e alimentar os algoritmos de otimização de anúncios.
                </p>
              </div>
            </div>
          </div>
        </div>

        `;

adminHtml = adminHtml.slice(0, boxStart) + newEventConfigBox + adminHtml.slice(boxEnd);
console.log('✅ Injected button events config box into views/admin.html');

// 2. Add sync functions and update populatePageDetails & savePixelsConfig
const syncFunction = `
    function syncQuizCtaEventToQuizStages(val) {
      const resCtaSelect = document.getElementById('resCtaEvent');
      if (resCtaSelect) resCtaSelect.value = val;
      if (quizStagesState && quizStagesState.result) {
        quizStagesState.result.ctaEvent = val;
      }
    }
`;

const resCtaEventChange = `id="resCtaEvent"`;
const newResCtaEventChange = `id="resCtaEvent" onchange="const p = document.getElementById('pixelQuizCtaEvent'); if (p) p.value = this.value;"`;

if (adminHtml.includes(resCtaEventChange) && !adminHtml.includes(newResCtaEventChange)) {
  adminHtml = adminHtml.replace(resCtaEventChange, newResCtaEventChange);
}

// Add syncFunction before savePixelsConfig
const savePixelsTarget = 'async function savePixelsConfig() {';
if (adminHtml.includes(savePixelsTarget)) {
  adminHtml = adminHtml.replace(savePixelsTarget, syncFunction + '\n    ' + savePixelsTarget);
}

// 3. Update payload in savePixelsConfig
const oldPayload = `      const payload = {
        facebookPixelId: document.getElementById('pixelFacebookId').value.trim(),
        facebookApiToken: document.getElementById('pixelFacebookToken').value.trim(),
        googleAnalyticsId: document.getElementById('pixelGoogleId').value.trim(),
        tiktokPixelId: document.getElementById('pixelTiktokId').value.trim(),
        customHead: document.getElementById('pixelCustomHead').value,
        customBody: document.getElementById('pixelCustomBody').value
      };`;

const newPayload = `      const qCtaEl = document.getElementById('pixelQuizCtaEvent');
      const sChkEl = document.getElementById('pixelSalesCheckoutEvent');
      const qCapEl = document.getElementById('pixelQuizCaptureEvent');
      const payload = {
        facebookPixelId: document.getElementById('pixelFacebookId').value.trim(),
        facebookApiToken: document.getElementById('pixelFacebookToken').value.trim(),
        googleAnalyticsId: document.getElementById('pixelGoogleId').value.trim(),
        tiktokPixelId: document.getElementById('pixelTiktokId').value.trim(),
        customHead: document.getElementById('pixelCustomHead').value,
        customBody: document.getElementById('pixelCustomBody').value,
        quizCtaEvent: qCtaEl ? qCtaEl.value : 'ViewContent',
        salesCheckoutEvent: sChkEl ? sChkEl.value : 'InitiateCheckout',
        quizCaptureEvent: qCapEl ? qCapEl.value : 'Lead'
      };`;

if (adminHtml.includes(oldPayload)) {
  adminHtml = adminHtml.replace(oldPayload, newPayload);
}

// 4. Update populatePageDetails to set values in these dropdowns
const populatePixelTarget = `document.getElementById('pixelCustomBody').value = px.customBody || '';`;
const populatePixelAddition = `document.getElementById('pixelCustomBody').value = px.customBody || '';
        const elQCta = document.getElementById('pixelQuizCtaEvent');
        if (elQCta) {
          const qObj = (quizzesList && quizzesList[0]) || {};
          const qStageRes = (qObj.stages && qObj.stages.result) || {};
          elQCta.value = qStageRes.ctaEvent || qObj.ctaEvent || px.quizCtaEvent || 'ViewContent';
        }
        const elSChk = document.getElementById('pixelSalesCheckoutEvent');
        if (elSChk) elSChk.value = px.salesCheckoutEvent || 'InitiateCheckout';
        const elQCap = document.getElementById('pixelQuizCaptureEvent');
        if (elQCap) elQCap.value = px.quizCaptureEvent || 'Lead';`;

if (adminHtml.includes(populatePixelTarget)) {
  adminHtml = adminHtml.replace(populatePixelTarget, populatePixelAddition);
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');
console.log('🎉 views/admin.html successfully updated with button pixel event configuration!');
