const fs = require('fs');

const filePath = 'views/admin.html';
let html = fs.readFileSync(filePath, 'utf8');

const secStart = html.indexOf('<section id="tab-vsl"');
const nextTabComment = '      <!-- ======================================================== -->\n      <!-- TAB 5: PLANOS & OFERTAS -->';
const secEndMarker = html.indexOf(nextTabComment, secStart);
if (secStart === -1 || secEndMarker === -1) {
  throw new Error('Could not locate #tab-vsl section boundaries');
}

const oldVslSectionWithTrail = html.slice(secStart, secEndMarker);
const origIds = new Set([...oldVslSectionWithTrail.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
console.log('Original IDs count in #tab-vsl:', origIds.size);

function extractBlock(src, startMarker, endMarker) {
  const s = src.indexOf(startMarker);
  if (s === -1) throw new Error('Start marker not found: ' + startMarker);
  const e = src.indexOf(endMarker, s);
  if (e === -1) throw new Error('End marker not found: ' + endMarker);
  return src.slice(s, e);
}

// 1. Top Header
const headerStart = '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/10">';
const videoTypeMarker = '<!-- Video Type Selector (Principal) -->';
const headerInner = extractBlock(oldVslSectionWithTrail, headerStart, videoTypeMarker).trim();

const compactHeader = `<div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-4">
          ${headerInner}
        </div>`;

// 2. Navigation Bar
const vslNavBar = `<!-- VSL NAVIGATION TABS -->
        <div class="bg-[#0a120e] p-4 rounded-2xl border border-white/10 space-y-2">
          <p class="text-[10px] uppercase font-bold text-gray-400 tracking-wider flex items-center gap-1.5">
            <span>🎬 Configuração da VSL por Etapas</span>
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <button onclick="switchVslSubTab('vsl-source')" id="tabBtn-vsl-source" class="vsl-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-[#2dff8a]/15 text-[#2dff8a] border border-[#2dff8a]/30 transition">
              <i class="fa-solid fa-film mr-1.5"></i> Vídeo Principal
            </button>
            <button onclick="switchVslSubTab('vsl-layout')" id="tabBtn-vsl-layout" class="vsl-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
              <i class="fa-solid fa-mobile-screen mr-1.5"></i> Formato &amp; Mobile
            </button>
            <button onclick="switchVslSubTab('vsl-poster')" id="tabBtn-vsl-poster" class="vsl-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
              <i class="fa-solid fa-image mr-1.5"></i> Capa (Thumbnail)
            </button>
            <button onclick="switchVslSubTab('vsl-delay')" id="tabBtn-vsl-delay" class="vsl-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
              <i class="fa-solid fa-hourglass-start mr-1.5"></i> Pitch Delay
            </button>
            <button onclick="switchVslSubTab('vsl-preview')" id="tabBtn-vsl-preview" class="vsl-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
              <i class="fa-solid fa-eye mr-1.5"></i> Textos &amp; Prévia
            </button>
          </div>
        </div>`;

// 3. Extract source block
const layoutMarker = '<!-- ============================================== -->\n          <!-- 📱 CONFIGURAÇÃO DE VÍDEO PARA CELULAR & FORMATO -->';
const sourceBlock = extractBlock(oldVslSectionWithTrail, videoTypeMarker, layoutMarker).trim();

const panelSource = `<!-- PANEL 1: VÍDEO PRINCIPAL -->
        <div id="panel-vsl-source" class="vsl-panel space-y-6">
          <div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-6">
            <div>
              <h4 class="text-base font-bold text-white flex items-center gap-2">
                <i class="fa-solid fa-film text-[#35e6ff]"></i> Origem do Vídeo Principal
              </h4>
              <p class="text-xs text-gray-400">Escolha entre link do YouTube ou arquivo MP4/WebM hospedado no seu servidor.</p>
            </div>
            ${sourceBlock}
          </div>
        </div>`;

// 4. Extract layout block (the inner `<div class="p-5 bg-black/40 ...">...</div>` of CONFIGURAÇÃO DE VÍDEO PARA CELULAR & FORMATO)
const posterMarker = '<!-- ============================================== -->\n          <!-- 📸 CAPA DO VÍDEO (POSTER / THUMBNAIL)          -->';
const layoutBlock = extractBlock(oldVslSectionWithTrail, layoutMarker, posterMarker).trim();

const panelLayout = `<!-- PANEL 2: FORMATO & MOBILE -->
        <div id="panel-vsl-layout" class="vsl-panel hidden space-y-6">
          <div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-5">
            ${layoutBlock}
          </div>
        </div>`;

// 5. Extract poster block (already a complete styled card `<div class="p-5 bg-gradient-to-br ...">...</div>`)
const delayMarker = '<!-- ============================================== -->\n          <!-- ⏱️ PITCH DELAY (OCULTAR RESTANTE DA PÁGINA)   -->';
const posterBlock = extractBlock(oldVslSectionWithTrail, posterMarker, delayMarker).trim();

const panelPoster = `<!-- PANEL 3: CAPA (THUMBNAIL) -->
        <div id="panel-vsl-poster" class="vsl-panel hidden space-y-6">
          ${posterBlock}
        </div>`;

// 6. Extract pitch delay block (already a complete styled card `<div class="p-6 bg-gradient-to-br ...">...</div>`)
const titlesMarker = '<!-- VSL Titles & Labels -->';
const delayBlock = extractBlock(oldVslSectionWithTrail, delayMarker, titlesMarker).trim();

const panelDelay = `<!-- PANEL 4: PITCH DELAY -->
        <div id="panel-vsl-delay" class="vsl-panel hidden space-y-6">
          ${delayBlock}
        </div>`;

// 7. Extract titles & live preview block (up to `<div class="flex justify-end">\n            <button onclick="saveVslConfig()"`)
const saveBtnMarker = '<div class="flex justify-end">\n            <button onclick="saveVslConfig()"';
const previewBlock = extractBlock(oldVslSectionWithTrail, titlesMarker, saveBtnMarker).trim();

const panelPreview = `<!-- PANEL 5: TEXTOS & PRÉVIA -->
        <div id="panel-vsl-preview" class="vsl-panel hidden space-y-6">
          <div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-6">
            <div>
              <h4 class="text-base font-bold text-white flex items-center gap-2">
                <i class="fa-solid fa-eye text-[#35e6ff]"></i> Textos do Player &amp; Prévia ao Vivo
              </h4>
              <p class="text-xs text-gray-400">Edite etiqueta, título, duração, descrição e confira o player em tempo real.</p>
            </div>
            ${previewBlock}
          </div>
        </div>`;

// 8. Bottom save bar
const bottomSaveBar = `<!-- Bottom Save Bar -->
        <div class="p-4 rounded-2xl bg-black/60 border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-2 text-xs text-gray-400">
            <i class="fa-solid fa-circle-check text-[#2dff8a]"></i>
            <span>As alterações da VSL valem para todas as abas acima ao salvar.</span>
          </div>
          <button onclick="saveVslConfig()" class="px-6 py-3 bg-[#35e6ff] text-black font-black uppercase text-xs tracking-wider rounded-xl hover:bg-[#20cce5] transition shadow-lg shadow-[#35e6ff]/20">
            Salvar Configurações da VSL
          </button>
        </div>`;

const newVslSection = `<section id="tab-vsl" class="tab-content hidden space-y-6">
        ${compactHeader}

        ${vslNavBar}

        ${panelSource}

        ${panelLayout}

        ${panelPoster}

        ${panelDelay}

        ${panelPreview}

        ${bottomSaveBar}
      </section>\n\n`;

html = html.slice(0, secStart) + newVslSection + html.slice(secEndMarker);

// Add pure-navigation switchVslSubTab(tabId) right after switchQuizStageTab
const switchQuizAnchor = `      var targetBtn = document.getElementById('tabBtn-' + tabId);
      if (targetBtn) {
        targetBtn.classList.remove('bg-white/5', 'text-gray-400', 'border-white/5');
        targetBtn.classList.add('bg-[#2dff8a]/15', 'text-[#2dff8a]', 'border-[#2dff8a]/30');
      }
    }`;

const switchVslAddition = `${switchQuizAnchor}

    function switchVslSubTab(tabId) {
      document.querySelectorAll('.vsl-panel').forEach(function(p) { p.classList.add('hidden'); });
      document.querySelectorAll('.vsl-tab-btn').forEach(function(b) {
        b.classList.remove('bg-[#2dff8a]/15', 'text-[#2dff8a]', 'border-[#2dff8a]/30');
        b.classList.add('bg-white/5', 'text-gray-400', 'border-white/5');
      });

      var targetPanel = document.getElementById('panel-' + tabId);
      if (targetPanel) targetPanel.classList.remove('hidden');

      var targetBtn = document.getElementById('tabBtn-' + tabId);
      if (targetBtn) {
        targetBtn.classList.remove('bg-white/5', 'text-gray-400', 'border-white/5');
        targetBtn.classList.add('bg-[#2dff8a]/15', 'text-[#2dff8a]', 'border-[#2dff8a]/30');
      }
    }`;

if (!html.includes(switchQuizAnchor)) {
  throw new Error('Could not find switchQuizStageTab closing anchor');
}
html = html.replace(switchQuizAnchor, switchVslAddition);

// Verify all IDs & HTML balance inside new #tab-vsl before saving
const newSecStart = html.indexOf('<section id="tab-vsl"');
const newSecEnd = html.indexOf(nextTabComment, newSecStart);
const newSectionSlice = html.slice(newSecStart, newSecEnd);

const newIdMatches = [...newSectionSlice.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const newIds = new Set(newIdMatches);

const missingIds = [...origIds].filter(id => !newIds.has(id));
const expectedNewIds = [
  'tabBtn-vsl-source', 'panel-vsl-source',
  'tabBtn-vsl-layout', 'panel-vsl-layout',
  'tabBtn-vsl-poster', 'panel-vsl-poster',
  'tabBtn-vsl-delay', 'panel-vsl-delay',
  'tabBtn-vsl-preview', 'panel-vsl-preview'
];
const missingExpectedNew = expectedNewIds.filter(id => !newIds.has(id));

const idCounts = {};
newIdMatches.forEach(id => { idCounts[id] = (idCounts[id] || 0) + 1; });
const dupIds = Object.entries(idCounts).filter(([, c]) => c > 1);

let divDepth = 0, secDepth = 0, minDiv = 0, minSec = 0;
newSectionSlice.split('\n').forEach(line => {
  const od = (line.match(/<div\b/g) || []).length;
  const cd = (line.match(/<\/div>/g) || []).length;
  const os = (line.match(/<section\b/g) || []).length;
  const cs = (line.match(/<\/section>/g) || []).length;
  divDepth += od - cd;
  secDepth += os - cs;
  if (divDepth < minDiv) minDiv = divDepth;
  if (secDepth < minSec) minSec = secDepth;
});

console.log('Missing original IDs:', missingIds);
console.log('Missing expected new IDs:', missingExpectedNew);
console.log('Duplicate IDs in #tab-vsl:', dupIds);
console.log('Final divDepth:', divDepth, 'minDiv:', minDiv);
console.log('Final secDepth:', secDepth, 'minSec:', minSec);

if (missingIds.length || missingExpectedNew.length || dupIds.length || divDepth !== 0 || secDepth !== 0 || minDiv < 0 || minSec < 0) {
  throw new Error('Verification failed before write!');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('✅ Successfully reorganized #tab-vsl in views/admin.html!');
