const fs = require('fs');

const filePath = 'views/admin.html';
let html = fs.readFileSync(filePath, 'utf8');

const secStart = html.indexOf('<section id="tab-quiz"');
const nextTabComment = '<!-- ======================================================== -->\n      <!-- TAB 7: LEADS CAPTURADOS -->';
const secEndMarker = html.indexOf(nextTabComment, secStart);
if (secStart === -1 || secEndMarker === -1) {
  throw new Error('Could not locate #tab-quiz section boundaries');
}

// Find closing </section></section> right before TAB 7 comment
const oldQuizSectionWithTrail = html.slice(secStart, secEndMarker);
const origIds = new Set([...oldQuizSectionWithTrail.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
console.log('Original IDs count in #tab-quiz:', origIds.size);

// Helper to extract exact block between markers
function extractBlock(src, startMarker, endMarker) {
  const s = src.indexOf(startMarker);
  if (s === -1) throw new Error('Start marker not found: ' + startMarker);
  const e = src.indexOf(endMarker, s);
  if (e === -1) throw new Error('End marker not found: ' + endMarker);
  return src.slice(s, e);
}

// 1. Extract Top Header (compact: just title + buttons, before PIPELINE VISUAL)
const topHeaderStart = '<div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-4">';
const pipelineMarker = '<!-- PIPELINE VISUAL DO FUNIL (TIMELINE HORIZONTAL COM DRAG & DROP) -->';
const headerWithPipelineOpen = extractBlock(oldQuizSectionWithTrail, topHeaderStart, pipelineMarker);
// Header ends with whitespace before pipelineMarker; wrap it cleanly by closing the outer card div
const compactHeader = headerWithPipelineOpen.replace(/\s*$/, '\n        </div>\n');

// 2. Extract Pipeline Visual block (from <!-- PIPELINE VISUAL ... --> up to end of its card, before <!-- FUNNEL TRACKING)
const analyticsMarker = '<!-- FUNNEL TRACKING ANALYTICS & DROP-OFF GRAPH -->';
let pipelineInnerBlock = extractBlock(oldQuizSectionWithTrail, pipelineMarker, analyticsMarker).trim();
// Remove the outer header card's closing </div> at the end of pipelineInnerBlock
if (!pipelineInnerBlock.endsWith('</div>')) {
  throw new Error('Expected pipelineInnerBlock to end with </div>');
}
pipelineInnerBlock = pipelineInnerBlock.slice(0, -'</div>'.length).trim();
// Strip the top margin/border-top from the extracted pipeline div and wrap it in its own standalone card
const pipelineCard = pipelineInnerBlock.replace(
  '<div class="mt-4 pt-4 border-t border-white/5 space-y-3">',
  '<div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-4">'
);

// 3. Extract Funnel Analytics block
const flowOrderComment = '<!-- ======================================================== -->\n        <!-- FLUXO & ORDEM DAS ETAPAS DO QUIZ (REORDENAR) -->';
const analyticsCard = extractBlock(oldQuizSectionWithTrail, analyticsMarker, flowOrderComment).trim();

// 4. Extract Flow Order block
const stageNavComment = '<!-- STAGE NAVIGATION TABS -->';
const flowOrderCard = extractBlock(oldQuizSectionWithTrail, flowOrderComment, stageNavComment).trim();

// 5. Extract Cover & Capture contents and split cleanly
const panel1Marker = '<!-- PANEL 1: ETAPA 1 - CAPA & CAPTURA DE LEADS -->';
const panel2Marker = '<!-- ======================================================== -->\n        <!-- PANEL 2: ETAPA 2 - PERGUNTAS DE QUALIFICAÇÃO -->';
const panel1Full = extractBlock(oldQuizSectionWithTrail, '<!-- ======================================================== -->\n        ' + panel1Marker, panel2Marker);

const captureFormMarker = '<!-- FORMULÁRIO DE CAPTURA EDITÁVEL -->';
const captureFieldsMarker = '<div class="p-4 rounded-xl bg-black/30 border border-white/5 space-y-2">';

// Cover top part: from <div id="panel-stage-cover" up to <!-- FORMULÁRIO DE CAPTURA EDITÁVEL -->
const coverPanelStart = panel1Full.indexOf('<div id="panel-stage-cover"');
const captureFormStart = panel1Full.indexOf(captureFormMarker);
const coverHeadAndFields = panel1Full.slice(coverPanelStart, captureFormStart).trimEnd();
// Close the card div and #panel-stage-cover div
const newPanelCover = `<!-- ======================================================== -->
        <!-- PANEL 1: ETAPA 1 - CAPA E BOAS-VINDAS -->
        <!-- ======================================================== -->
        ${coverHeadAndFields}
          </div>
        </div>`;

// Capture form inner block: between <!-- FORMULÁRIO DE CAPTURA EDITÁVEL --> and end of panel 1
let captureBlock = panel1Full.slice(captureFormStart).trimEnd();
// Note: panel1Full originally ended with:
//               </div>   (closes fields card line 1295)
//           </div>     (closes bg-[#0a120e] card line 1296)
//         </div>       (closes #panel-stage-cover line 1297)
// And inside captureFormStart -> captureFieldsMarker there was a stray extra </div> right after the green card (line 1263)!
const strayCloseTarget = `                    </p>
                  </div>
                </div>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Instrução sob o botão</label>`;

const cleanCloseReplacement = `                    </p>
                  </div>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Instrução sob o botão</label>`;

if (!captureBlock.includes(strayCloseTarget)) {
  throw new Error('Could not find stray </div> target inside capture block');
}
captureBlock = captureBlock.replace(strayCloseTarget, cleanCloseReplacement);

// Strip the trailing 2 closing </div> of the outer cover card + panel-stage-cover
captureBlock = captureBlock.replace(/\s*<\/div>\s*<\/div>\s*$/, '');

// Strip outer wrapper `<div class="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">` and its matching closing `</div>`?
// Actually keeping its inner styling OR turning the outer wrapper into the clean card header makes it match Panel 1, 2, 3, 4!
// Let's replace the inner capture header with a full panel card header matching the other panels, and remove its outer `p-5 rounded-2xl bg-black/40` closing div.
const oldCaptureWrapperStart = `<!-- FORMULÁRIO DE CAPTURA EDITÁVEL -->
            <div class="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">
              <div class="flex items-center justify-between border-b border-white/5 pb-2.5">
                <h5 class="text-xs font-black uppercase text-white flex items-center gap-2">
                  <i class="fa-solid fa-pen-to-square text-[#2dff8a]"></i> Personalização do Formulário de Captura (WhatsApp & Nome)
                </h5>
                <span class="text-[10px] font-bold text-gray-400">100% Editável</span>
              </div>`;

if (!captureBlock.includes(oldCaptureWrapperStart)) {
  throw new Error('Could not find oldCaptureWrapperStart');
}

// Before captureFieldsMarker, there is `</div>\n              </div>\n            </div>` — the last `</div>` closes the p-5 rounded-2xl wrapper.
const fieldsIdx = captureBlock.indexOf(captureFieldsMarker);
if (fieldsIdx === -1) throw new Error('Could not find captureFieldsMarker');

let captureFormOnly = captureBlock.slice(0, fieldsIdx).trimEnd();
const captureInfoBox = captureBlock.slice(fieldsIdx).trim();

// Remove the closing </div> of `p-5 rounded-2xl` at the end of captureFormOnly
if (!captureFormOnly.endsWith('</div>')) {
  throw new Error('Expected captureFormOnly to end with </div>');
}
captureFormOnly = captureFormOnly.slice(0, -'</div>'.length).trimEnd();
captureFormOnly = captureFormOnly.replace(
  oldCaptureWrapperStart,
  `<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 class="text-base font-bold text-white flex items-center gap-2">
                  <i class="fa-solid fa-address-card text-cyan-400"></i> Personalização do Formulário de Captura (WhatsApp &amp; Nome)
                </h4>
                <p class="text-xs text-gray-400">Configure os textos, botão e regra de redirecionamento do formulário de captura do lead.</p>
              </div>
              <div class="flex items-center gap-2">
                <span class="text-[10px] font-bold text-gray-400 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10">100% Editável</span>
                <button onclick="openStageLivePreview('cover')" class="px-4 py-2 bg-[#2dff8a]/15 hover:bg-[#2dff8a] text-[#2dff8a] hover:text-black border border-[#2dff8a]/40 font-bold text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-[#2dff8a]/10 transition">
                  <i class="fa-solid fa-eye text-sm"></i>
                  <span>Ver no Celular (Olho)</span>
                </button>
              </div>
            </div>`
);

const newPanelCapture = `<!-- ======================================================== -->
        <!-- PANEL 2: ETAPA 2 - FORMULÁRIO DE CAPTURA DE LEADS -->
        <!-- ======================================================== -->
        <div id="panel-stage-capture" class="stage-panel hidden space-y-6">
          <div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-5">
            ${captureFormOnly}

            ${captureInfoBox}
          </div>
        </div>`;

// 6. Extract Panels 2, 3, 4, 5 and Bottom Save Bar
const panel3Marker = '<!-- ======================================================== -->\n        <!-- PANEL 3: ETAPA 3 - SIMULADOR DE GANHOS & MRR -->';
const panel4Marker = '<!-- ======================================================== -->\n        <!-- PANEL 4: ETAPA 4 - RESULTADO & SUGESTÕES DE ALTA CONVERSÃO -->';
const panel5Marker = '<!-- ======================================================== -->\n        <!-- PANEL 5: LISTA DE QUIZZES & PIXELS -->';
const bottomBarMarker = '<!-- Bottom Save Bar (Fixed / Action) -->';

const panelQuestions = extractBlock(oldQuizSectionWithTrail, panel2Marker, panel3Marker).trimEnd();
let panelSimulator = extractBlock(oldQuizSectionWithTrail, panel3Marker, panel4Marker).trimEnd();
const panelResult = extractBlock(oldQuizSectionWithTrail, panel4Marker, panel5Marker).trimEnd();
const panelList = extractBlock(oldQuizSectionWithTrail, panel5Marker, bottomBarMarker).trimEnd();

// Add visual subsection header inside #panel-stage-simulator right above `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">\n              <div>\n                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título do Simulador`
const simParamsTarget = `            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título do Simulador</label>`;
const simParamsReplacement = `            <div class="pt-4 border-t border-white/10">
              <h5 class="text-xs font-black uppercase tracking-wider text-amber-300 flex items-center gap-2 mb-4">
                <i class="fa-solid fa-sliders"></i> Parâmetros &amp; Cálculos do Simulador
              </h5>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-bold uppercase text-gray-400 mb-1">Título do Simulador</label>`;
const simParamsEndTarget = `                <textarea id="simTipText" rows="2" class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs"></textarea>
              </div>
            </div>`;
const simParamsEndReplacement = `                <textarea id="simTipText" rows="2" class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs"></textarea>
              </div>
              </div>
            </div>`;
if (!panelSimulator.includes(simParamsTarget) || !panelSimulator.includes(simParamsEndTarget)) {
  throw new Error('Could not find simulator params grid markers');
}
panelSimulator = panelSimulator
  .replace(simParamsTarget, simParamsReplacement)
  .replace(simParamsEndTarget, simParamsEndReplacement);

// Bottom Save Bar up to closing </section></section>
let bottomSaveBar = oldQuizSectionWithTrail.slice(oldQuizSectionWithTrail.indexOf(bottomBarMarker)).trimEnd();
bottomSaveBar = bottomSaveBar.replace(/<\/section>\s*<\/section>\s*$/, '</section>');

// Build Clean 2-Group Navigation Card
const navCard = `<!-- QUIZ NAVIGATION TABS (ORGANIZADO POR CATEGORIAS) -->
        <div class="bg-[#0a120e] p-4 rounded-2xl border border-white/10 space-y-3">
          <div class="space-y-2">
            <p class="text-[10px] uppercase font-bold text-gray-400 tracking-wider flex items-center gap-1.5">
              <span>✏️ Etapas do Quiz</span>
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="switchQuizStageTab('stage-cover')" id="tabBtn-stage-cover" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-[#2dff8a]/15 text-[#2dff8a] border border-[#2dff8a]/30 transition">
                <i class="fa-solid fa-flag mr-1.5"></i> Etapa 1: Capa
              </button>
              <button onclick="switchQuizStageTab('stage-capture')" id="tabBtn-stage-capture" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-address-card mr-1.5"></i> Etapa 2: Captura (WhatsApp)
              </button>
              <button onclick="switchQuizStageTab('stage-questions')" id="tabBtn-stage-questions" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-list-ol mr-1.5"></i> Etapa 3: Perguntas (<span id="stageQuestionsCount">4</span>)
              </button>
              <button onclick="switchQuizStageTab('stage-simulator')" id="tabBtn-stage-simulator" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-calculator mr-1.5"></i> Etapa 4: Simulador
              </button>
              <button onclick="switchQuizStageTab('stage-result')" id="tabBtn-stage-result" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-rocket mr-1.5"></i> Etapa 5: Resultado
              </button>
            </div>
          </div>

          <div class="border-t border-white/5 pt-2.5 space-y-2">
            <p class="text-[10px] uppercase font-bold text-gray-400 tracking-wider flex items-center gap-1.5">
              <span>⚙️ Fluxo, Métricas &amp; Gerenciamento</span>
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <button onclick="switchQuizStageTab('stage-flow')" id="tabBtn-stage-flow" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-arrows-up-down-left-right mr-1.5"></i> Ordem do Fluxo
              </button>
              <button onclick="switchQuizStageTab('stage-analytics')" id="tabBtn-stage-analytics" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-chart-column mr-1.5"></i> Métricas &amp; Funil
              </button>
              <button onclick="switchQuizStageTab('stage-list')" id="tabBtn-stage-list" class="stage-tab-btn px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-400 hover:text-white border border-white/5 transition">
                <i class="fa-solid fa-gear mr-1.5"></i> Gerenciar Quizzes
              </button>
            </div>
          </div>
        </div>`;

const newPanelFlow = `<!-- ======================================================== -->
        <!-- PANEL 6: ORDEM DO FLUXO (DRAG & DROP + PRESETS) -->
        <!-- ======================================================== -->
        <div id="panel-stage-flow" class="stage-panel hidden space-y-6">
          ${pipelineCard}

          ${flowOrderCard}
        </div>`;

const newPanelAnalytics = `<!-- ======================================================== -->
        <!-- PANEL 7: MÉTRICAS & GRÁFICO DE FUNIL -->
        <!-- ======================================================== -->
        <div id="panel-stage-analytics" class="stage-panel hidden space-y-6">
          ${analyticsCard}
        </div>`;

const newQuizSection = `<section id="tab-quiz" class="tab-content hidden space-y-6">
        <!-- Top Header & Actions -->
        ${compactHeader}
        ${navCard}

        ${newPanelCover}

        ${newPanelCapture}

        ${panelQuestions}

        ${panelSimulator}

        ${panelResult}

        ${newPanelFlow}

        ${newPanelAnalytics}

        ${panelList}

        ${bottomSaveBar}


      `;

html = html.slice(0, secStart) + newQuizSection + html.slice(secEndMarker);

// JS Minimal Update 1: PIPELINE_META.capture.tab
const oldPipelineCaptureTab = `      capture: {
        id: 'capture',
        title: 'Formulário de Captura',
        desc: 'WhatsApp + Nome do Lead',
        icon: 'fa-address-card',
        color: 'text-cyan-400',
        badgeBg: 'bg-cyan-400/15 text-cyan-400',
        hoverBorder: 'hover:border-cyan-400/60',
        tab: 'stage-cover',`;
const newPipelineCaptureTab = `      capture: {
        id: 'capture',
        title: 'Formulário de Captura',
        desc: 'WhatsApp + Nome do Lead',
        icon: 'fa-address-card',
        color: 'text-cyan-400',
        badgeBg: 'bg-cyan-400/15 text-cyan-400',
        hoverBorder: 'hover:border-cyan-400/60',
        tab: 'stage-capture',`;
if (!html.includes(oldPipelineCaptureTab)) {
  throw new Error('Could not find PIPELINE_META.capture.tab');
}
html = html.replace(oldPipelineCaptureTab, newPipelineCaptureTab);

// JS Minimal Update 2: updateQuizStageTabsLabels()
const oldUpdateLabels = `    function updateQuizStageTabsLabels() {
      var idxCov = activeFlowOrder.indexOf('cover') + 1;
      var idxCap = activeFlowOrder.indexOf('capture') + 1;
      var idxQst = activeFlowOrder.indexOf('questions') + 1;
      var idxSim = activeFlowOrder.indexOf('simulator') + 1;
      var idxRes = activeFlowOrder.indexOf('result') + 1;

      var tabCov = document.getElementById('tabBtn-stage-cover');
      var tabQst = document.getElementById('tabBtn-stage-questions');
      var tabSim = document.getElementById('tabBtn-stage-simulator');
      var tabRes = document.getElementById('tabBtn-stage-result');

      var qCount = (quizStagesState && quizStagesState.questions && quizStagesState.questions.length) || 4;

      if (tabCov) {
        var covLabel = (idxCov === 1 && idxCap === 2)
          ? 'Etapa 1: Capa & Captura'
          : 'Etapa ' + idxCov + ': Capa (Boas-Vindas)';
        tabCov.innerHTML = '<i class="fa-solid fa-flag mr-1.5"></i> ' + covLabel;
      }
      if (tabQst) {
        tabQst.innerHTML = '<i class="fa-solid fa-list-ol mr-1.5"></i> Etapa ' + idxQst + ': Perguntas de Qualificação (<span id="stageQuestionsCount">' + qCount + '</span>)';
      }
      if (tabSim) {
        tabSim.innerHTML = '<i class="fa-solid fa-calculator mr-1.5"></i> Etapa ' + idxSim + ': Simulador de Ganhos';
      }
      if (tabRes) {
        tabRes.innerHTML = '<i class="fa-solid fa-rocket mr-1.5"></i> Etapa ' + idxRes + ': Resultado & Conversão';
      }
    }`;

const newUpdateLabels = `    function updateQuizStageTabsLabels() {
      var idxCov = activeFlowOrder.indexOf('cover') + 1;
      var idxCap = activeFlowOrder.indexOf('capture') + 1;
      var idxQst = activeFlowOrder.indexOf('questions') + 1;
      var idxSim = activeFlowOrder.indexOf('simulator') + 1;
      var idxRes = activeFlowOrder.indexOf('result') + 1;

      var tabCov = document.getElementById('tabBtn-stage-cover');
      var tabCap = document.getElementById('tabBtn-stage-capture');
      var tabQst = document.getElementById('tabBtn-stage-questions');
      var tabSim = document.getElementById('tabBtn-stage-simulator');
      var tabRes = document.getElementById('tabBtn-stage-result');

      var qCount = (quizStagesState && quizStagesState.questions && quizStagesState.questions.length) || 4;

      if (tabCov) {
        tabCov.innerHTML = '<i class="fa-solid fa-flag mr-1.5"></i> Etapa ' + idxCov + ': Capa';
      }
      if (tabCap) {
        tabCap.innerHTML = '<i class="fa-solid fa-address-card mr-1.5"></i> Etapa ' + idxCap + ': Captura (WhatsApp)';
      }
      if (tabQst) {
        tabQst.innerHTML = '<i class="fa-solid fa-list-ol mr-1.5"></i> Etapa ' + idxQst + ': Perguntas (<span id="stageQuestionsCount">' + qCount + '</span>)';
      }
      if (tabSim) {
        tabSim.innerHTML = '<i class="fa-solid fa-calculator mr-1.5"></i> Etapa ' + idxSim + ': Simulador';
      }
      if (tabRes) {
        tabRes.innerHTML = '<i class="fa-solid fa-rocket mr-1.5"></i> Etapa ' + idxRes + ': Resultado';
      }
    }`;

if (!html.includes(oldUpdateLabels)) {
  throw new Error('Could not find oldUpdateLabels');
}
html = html.replace(oldUpdateLabels, newUpdateLabels);

// Verify all IDs & HTML balance inside new #tab-quiz before saving
const newSecStart = html.indexOf('<section id="tab-quiz"');
const newSecEnd = html.indexOf(nextTabComment, newSecStart);
const newSectionSlice = html.slice(newSecStart, newSecEnd);

const newIdMatches = [...newSectionSlice.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
const newIds = new Set(newIdMatches);

const missingIds = [...origIds].filter(id => !newIds.has(id));
const expectedNewIds = ['tabBtn-stage-capture', 'panel-stage-capture', 'tabBtn-stage-flow', 'panel-stage-flow', 'tabBtn-stage-analytics', 'panel-stage-analytics'];
const missingExpectedNew = expectedNewIds.filter(id => !newIds.has(id));

// Check duplicates inside #tab-quiz
const idCounts = {};
newIdMatches.forEach(id => { idCounts[id] = (idCounts[id] || 0) + 1; });
const dupIds = Object.entries(idCounts).filter(([, c]) => c > 1);

// Check div & section balance
let divDepth = 0, secDepth = 0, minDiv = 0, minSec = 0;
newSectionSlice.split('\n').forEach((line, idx) => {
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
console.log('Duplicate IDs in #tab-quiz:', dupIds);
console.log('Final divDepth:', divDepth, 'minDiv:', minDiv);
console.log('Final secDepth:', secDepth, 'minSec:', minSec);

if (missingIds.length || missingExpectedNew.length || dupIds.length || divDepth !== 0 || secDepth !== 0 || minDiv < 0 || minSec < 0) {
  throw new Error('Verification failed before write!');
}

fs.writeFileSync(filePath, html, 'utf8');
console.log('✅ Successfully reorganized #tab-quiz in views/admin.html!');
