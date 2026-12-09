const fs = require('fs');

let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// Target the grid in Personalização do Formulário de Captura
const oldGridStart = '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">';
const oldButtonDiv = `                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Texto do Botão do Formulário</label>
                  <input type="text" id="captureButtonText" placeholder="Ex: COMEÇAR SIMULAÇÃO →" class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                  <p class="text-[11px] text-gray-500 mt-1">Texto que o visitante clica após preencher Nome e WhatsApp.</p>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Instrução sob o botão</label>
                  <input type="text" id="captureInstructionText" placeholder="Ex: Complete os dois campos para continuar." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                  <p class="text-[11px] text-gray-500 mt-1">Exibido enquanto os campos não estiverem preenchidos.</p>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título de Segurança (Em Negrito)</label>
                  <input type="text" id="captureNoticeStrong" placeholder="Ex: Seus dados ficam 100% seguros." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                </div>

                <div>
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
                </div>`;

const newButtonDiv = `                <div>
                  <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-font text-[#2dff8a]"></i> Texto do Botão do Formulário
                  </label>
                  <input type="text" id="captureButtonText" placeholder="Ex: COMEÇAR SIMULAÇÃO →" class="w-full px-4 py-2.5 bg-black/50 border border-white/10 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a]">
                  <p class="text-[11px] text-gray-400 mt-1">Texto exibido dentro do botão principal do formulário.</p>
                </div>

                <div class="p-3.5 bg-gradient-to-r from-black/80 via-[#0e1713] to-black/80 border-2 border-[#2dff8a]/50 rounded-xl shadow-lg shadow-[#2dff8a]/10">
                  <div class="flex items-center justify-between mb-1">
                    <label class="block text-xs font-bold uppercase text-[#2dff8a] flex items-center gap-1.5">
                      <i class="fa-solid fa-link"></i> URL do Botão (Destino Alternativo)
                    </label>
                    <span class="text-[9px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/30">Opcional</span>
                  </div>
                  <input type="url" id="captureRedirectUrl" placeholder="Ex: https://checkout.cakto.com.br/... ou https://seusite.com/oferta" class="w-full px-4 py-2.5 bg-black/80 border border-[#2dff8a]/40 rounded-xl text-white text-xs font-mono focus:border-[#2dff8a] focus:ring-1 focus:ring-[#2dff8a] placeholder-gray-500">
                  <p class="text-[11px] text-gray-300 mt-1.5">
                    <i class="fa-solid fa-circle-info text-[#2dff8a] mr-1"></i>
                    Coloque uma URL aqui para o botão abrir seu link. Se deixar <strong>em branco</strong>, o quiz segue normalmente.
                  </p>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Instrução sob o botão</label>
                  <input type="text" id="captureInstructionText" placeholder="Ex: Complete os dois campos para continuar." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                  <p class="text-[11px] text-gray-500 mt-1">Exibido enquanto os campos não estiverem preenchidos.</p>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título de Segurança (Em Negrito)</label>
                  <input type="text" id="captureNoticeStrong" placeholder="Ex: Seus dados ficam 100% seguros." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                </div>

                <div class="md:col-span-2">
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Texto de Privacidade & Acesso</label>
                  <input type="text" id="captureNoticeText" placeholder="Ex: Usaremos seu WhatsApp para liberar sua simulação e atendimento." class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                </div>`;

if (adminHtml.includes(oldButtonDiv)) {
  adminHtml = adminHtml.replace(oldButtonDiv, newButtonDiv);
  fs.writeFileSync('views/admin.html', adminHtml, 'utf8');
  console.log('✅ Updated views/admin.html: captureRedirectUrl is now right next to captureButtonText!');
} else {
  console.error('❌ oldButtonDiv target not found');
}
