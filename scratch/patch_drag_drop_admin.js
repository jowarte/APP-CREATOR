const fs = require('fs');

let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// 1. Locate the static pipeline grid
const oldPipelineStart = '<!-- PIPELINE VISUAL DO FUNIL (TIMELINE HORIZONTAL COM STATUS) -->';
const oldPipelineEnd = '<!-- FUNNEL TRACKING ANALYTICS & DROP-OFF GRAPH -->';

const pStartIdx = adminHtml.indexOf(oldPipelineStart);
const pEndIdx = adminHtml.indexOf(oldPipelineEnd);

if (pStartIdx === -1 || pEndIdx === -1) {
  console.error('❌ Could not find pipeline bounds in admin.html');
  process.exit(1);
}

const newPipelineHtml = `<!-- PIPELINE VISUAL DO FUNIL (TIMELINE HORIZONTAL COM DRAG & DROP) -->
          <div class="mt-4 pt-4 border-t border-white/5 space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p class="text-xs font-bold uppercase tracking-wider text-gray-300 flex items-center gap-2">
                  <i class="fa-solid fa-arrows-up-down-left-right text-[#2dff8a]"></i> Fluxo do Visitante no Funil:
                  <span class="text-[11px] text-[#2dff8a] font-bold normal-case bg-[#2dff8a]/10 px-2 py-0.5 rounded-full border border-[#2dff8a]/20">
                    <i class="fa-solid fa-hand-pointer mr-1"></i> Arraste os blocos para mudar a ordem
                  </span>
                </p>
                <p class="text-[11px] text-gray-500 mt-1">
                  Clique e arraste qualquer etapa para onde quiser. A ordem é salva instantaneamente no quiz!
                </p>
              </div>

              <!-- Presets Rápidos -->
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="text-[11px] text-gray-500 font-semibold mr-1">Presets:</span>
                <button type="button" onclick="applyStageOrderPreset('simulator_first')" id="pipePresetBtn-simulator_first" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/40 hover:bg-[#2dff8a] hover:text-black transition flex items-center gap-1.5 shadow-sm">
                  <i class="fa-solid fa-bolt"></i> <span>Simulador Primeiro</span>
                </button>
                <button type="button" onclick="applyStageOrderPreset('standard')" id="pipePresetBtn-standard" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 text-gray-300 border border-white/10 hover:text-white hover:bg-white/10 transition flex items-center gap-1.5">
                  <i class="fa-solid fa-list-check"></i> <span>Padrão Oficial</span>
                </button>
                <button type="button" onclick="applyStageOrderPreset('questions_first')" id="pipePresetBtn-questions_first" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 text-gray-300 border border-white/10 hover:text-white hover:bg-white/10 transition flex items-center gap-1.5">
                  <i class="fa-solid fa-circle-question"></i> <span>Perguntas Primeiro</span>
                </button>
              </div>
            </div>

            <!-- CONTAINER DINÂMICO DE CARDS DRAGGABLE -->
            <div id="funnelPipelineCardsContainer" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
              <!-- Renderizado dinamicamente por renderPipelineVisualCards() -->
            </div>
          </div>
        </div>

        `;

adminHtml = adminHtml.slice(0, pStartIdx) + newPipelineHtml + adminHtml.slice(pEndIdx);
console.log('✅ Replaced static pipeline with dynamic draggable container');

// 2. Add PIPELINE_META and renderPipelineVisualCards to the script
const scriptTarget = "var activeFlowOrder = ['cover', 'simulator', 'capture', 'questions', 'result'];";
if (!adminHtml.includes(scriptTarget)) {
  console.error('❌ Could not find scriptTarget in admin.html');
  process.exit(1);
}

const pipelineFunctions = `var activeFlowOrder = ['cover', 'simulator', 'capture', 'questions', 'result'];

    var PIPELINE_META = {
      cover: {
        id: 'cover',
        title: 'Capa do Quiz',
        desc: 'Headline & Boas-Vindas',
        icon: 'fa-flag-checkered',
        color: 'text-[#2dff8a]',
        badgeBg: 'bg-[#2dff8a]/15 text-[#2dff8a]',
        hoverBorder: 'hover:border-[#2dff8a]/60',
        tab: 'stage-cover',
        previewKey: 'cover'
      },
      simulator: {
        id: 'simulator',
        title: 'Simulador de Lucro',
        desc: 'MRR, Churn & Projeção',
        icon: 'fa-calculator',
        color: 'text-amber-400',
        badgeBg: 'bg-amber-400/15 text-amber-400',
        hoverBorder: 'hover:border-amber-400/60',
        tab: 'stage-simulator',
        previewKey: 'simulator'
      },
      capture: {
        id: 'capture',
        title: 'Formulário de Captura',
        desc: 'WhatsApp + Nome do Lead',
        icon: 'fa-address-card',
        color: 'text-cyan-400',
        badgeBg: 'bg-cyan-400/15 text-cyan-400',
        hoverBorder: 'hover:border-cyan-400/60',
        tab: 'stage-cover',
        previewKey: 'cover'
      },
      questions: {
        id: 'questions',
        title: 'Perguntas do Quiz',
        desc: 'Qualificação e Perfil',
        icon: 'fa-circle-question',
        color: 'text-indigo-400',
        badgeBg: 'bg-indigo-400/15 text-indigo-400',
        hoverBorder: 'hover:border-indigo-400/60',
        tab: 'stage-questions',
        previewKey: 'q1'
      },
      result: {
        id: 'result',
        title: 'Oferta & VSL',
        desc: 'CTA + VSL + Conversão',
        icon: 'fa-trophy',
        color: 'text-purple-400',
        badgeBg: 'bg-purple-400/15 text-purple-400',
        hoverBorder: 'hover:border-purple-400/60',
        tab: 'stage-result',
        previewKey: 'result'
      }
    };

    var dragSrcIndex = null;
    var touchSrcCard = null;
    var touchSrcIndex = null;

    function renderPipelineVisualCards() {
      var container = document.getElementById('funnelPipelineCardsContainer');
      if (!container) return;
      container.innerHTML = '';

      activeFlowOrder.forEach(function(stageKey, idx) {
        var meta = PIPELINE_META[stageKey] || {
          id: stageKey,
          title: stageKey,
          desc: '',
          icon: 'fa-cube',
          color: 'text-white',
          badgeBg: 'bg-white/10 text-white',
          hoverBorder: 'hover:border-white/50',
          tab: 'stage-cover',
          previewKey: 'cover'
        };

        var card = document.createElement('div');
        card.className = 'quiz-step-card p-3.5 rounded-2xl bg-black/40 border border-white/10 ' + meta.hoverBorder + ' transition-all duration-200 group relative cursor-grab active:cursor-grabbing select-none hover:shadow-xl hover:shadow-black/50';
        card.setAttribute('draggable', 'true');
        card.setAttribute('data-index', idx);
        card.setAttribute('data-stage', stageKey);

        var qCountText = (stageKey === 'questions')
          ? (((quizStagesState && quizStagesState.questions && quizStagesState.questions.length) || 4) + ' Perguntas')
          : ('Etapa ' + (idx + 1));

        card.innerHTML =
          '<div class="absolute top-2.5 right-2.5 flex items-center gap-1 z-10">' +
            '<button onclick="openStageLivePreview(\\'' + meta.previewKey + '\\'); event.stopPropagation();" class="p-1.5 rounded-lg bg-black/70 hover:bg-[#2dff8a] text-gray-400 hover:text-black border border-white/10 text-xs transition" title="Ver no Celular (Olho)">' +
              '<i class="fa-solid fa-eye"></i>' +
            '</button>' +
          '</div>' +
          '<div onclick="switchQuizStageTab(\\'' + meta.tab + '\\')" class="cursor-pointer">' +
            '<div class="flex items-center justify-between mb-2 pr-7">' +
              '<span class="text-[10px] font-black uppercase px-2 py-0.5 rounded-md ' + meta.badgeBg + ' flex items-center gap-1">' +
                '<i class="fa-solid fa-grip-vertical text-gray-400 group-hover:text-white mr-0.5"></i>' +
                qCountText +
              '</span>' +
              '<i class="fa-solid ' + meta.icon + ' ' + meta.color + ' group-hover:scale-110 transition"></i>' +
            '</div>' +
            '<h4 class="text-xs font-bold text-white flex items-center gap-1">' +
              meta.title +
            '</h4>' +
            '<p class="text-[11px] text-gray-400 mt-1 line-clamp-1">' + meta.desc + '</p>' +
            '<div class="mt-2.5 text-[10px] ' + meta.color + ' font-bold flex items-center justify-between">' +
              '<span class="flex items-center gap-1">Configurar <i class="fa-solid fa-arrow-right text-[9px]"></i></span>' +
              '<span class="text-[9px] text-gray-500 font-mono">#' + (idx + 1) + '</span>' +
            '</div>' +
          '</div>';

        // Drag & Drop handlers
        card.addEventListener('dragstart', function(e) {
          dragSrcIndex = parseInt(this.getAttribute('data-index'), 10);
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', dragSrcIndex);
          this.classList.add('opacity-40', 'scale-95', 'border-[#2dff8a]', 'border-dashed');
        });

        card.addEventListener('dragover', function(e) {
          if (e.preventDefault) e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          this.classList.add('border-[#2dff8a]', 'bg-[#2dff8a]/10', 'ring-2', 'ring-[#2dff8a]/40');
          return false;
        });

        card.addEventListener('dragleave', function() {
          this.classList.remove('border-[#2dff8a]', 'bg-[#2dff8a]/10', 'ring-2', 'ring-[#2dff8a]/40');
        });

        card.addEventListener('drop', function(e) {
          if (e.stopPropagation) e.stopPropagation();
          this.classList.remove('border-[#2dff8a]', 'bg-[#2dff8a]/10', 'ring-2', 'ring-[#2dff8a]/40');
          var targetIndex = parseInt(this.getAttribute('data-index'), 10);

          if (dragSrcIndex !== null && dragSrcIndex !== targetIndex) {
            var moved = activeFlowOrder.splice(dragSrcIndex, 1)[0];
            activeFlowOrder.splice(targetIndex, 0, moved);

            renderPipelineVisualCards();
            if (typeof renderStageOrderUI === 'function') renderStageOrderUI();
            if (typeof updateQuizStageTabsLabels === 'function') updateQuizStageTabsLabels();
            saveQuizStageOrder(true);
          }
          return false;
        });

        card.addEventListener('dragend', function() {
          this.classList.remove('opacity-40', 'scale-95', 'border-[#2dff8a]', 'border-dashed');
          var allCards = document.querySelectorAll('#funnelPipelineCardsContainer .quiz-step-card');
          allCards.forEach(function(c) {
            c.classList.remove('border-[#2dff8a]', 'bg-[#2dff8a]/10', 'ring-2', 'ring-[#2dff8a]/40');
          });
        });

        // Touch handlers for mobile
        card.addEventListener('touchstart', function(e) {
          touchSrcCard = this;
          touchSrcIndex = parseInt(this.getAttribute('data-index'), 10);
        }, { passive: true });

        card.addEventListener('touchmove', function(e) {
          if (!touchSrcCard) return;
          var touch = e.touches[0];
          var targetElem = document.elementFromPoint(touch.clientX, touch.clientY);
          var dropCard = targetElem ? targetElem.closest('.quiz-step-card') : null;
          var allCards = document.querySelectorAll('#funnelPipelineCardsContainer .quiz-step-card');
          allCards.forEach(function(c) {
            c.classList.remove('border-[#2dff8a]', 'bg-[#2dff8a]/10');
          });
          if (dropCard && dropCard !== touchSrcCard) {
            dropCard.classList.add('border-[#2dff8a]', 'bg-[#2dff8a]/10');
          }
        }, { passive: false });

        card.addEventListener('touchend', function(e) {
          if (!touchSrcCard || touchSrcIndex === null) return;
          var touch = e.changedTouches[0];
          var targetElem = document.elementFromPoint(touch.clientX, touch.clientY);
          var dropCard = targetElem ? targetElem.closest('.quiz-step-card') : null;
          var allCards = document.querySelectorAll('#funnelPipelineCardsContainer .quiz-step-card');
          allCards.forEach(function(c) {
            c.classList.remove('border-[#2dff8a]', 'bg-[#2dff8a]/10');
          });

          if (dropCard) {
            var targetIndex = parseInt(dropCard.getAttribute('data-index'), 10);
            if (targetIndex !== touchSrcIndex && !isNaN(targetIndex)) {
              var moved = activeFlowOrder.splice(touchSrcIndex, 1)[0];
              activeFlowOrder.splice(targetIndex, 0, moved);
              renderPipelineVisualCards();
              if (typeof renderStageOrderUI === 'function') renderStageOrderUI();
              if (typeof updateQuizStageTabsLabels === 'function') updateQuizStageTabsLabels();
              saveQuizStageOrder(true);
            }
          }
          touchSrcCard = null;
          touchSrcIndex = null;
        });

        container.appendChild(card);
      });
    }`;

adminHtml = adminHtml.replace(scriptTarget, pipelineFunctions);

// 3. Make sure populateFunnelStagesUI also calls renderPipelineVisualCards()
const populateCallTarget = 'renderStageOrderUI();';
if (adminHtml.includes(populateCallTarget)) {
  adminHtml = adminHtml.replace(populateCallTarget, 'renderStageOrderUI(); renderPipelineVisualCards();');
}

// 4. In applyStageOrderPreset also call renderPipelineVisualCards()
const presetCallTarget = 'renderStageOrderUI();\n      showToast(';
if (adminHtml.includes(presetCallTarget)) {
  adminHtml = adminHtml.replace(presetCallTarget, 'renderStageOrderUI(); renderPipelineVisualCards();\n      showToast(');
}

// 5. In saveQuizStageOrder add isSilent parameter
const saveOrderTarget = 'async function saveQuizStageOrder() {';
const newSaveOrder = `async function saveQuizStageOrder(isSilent) {`;
if (adminHtml.includes(saveOrderTarget)) {
  adminHtml = adminHtml.replace(saveOrderTarget, newSaveOrder);
}

const toastTarget = "showToast('Ordem do fluxo salva com sucesso! O quiz agora roda: ' + activeFlowOrder.join(' ➔ '));";
const newToast = `var pathText = activeFlowOrder.map(function(s) { return PIPELINE_META[s] ? PIPELINE_META[s].title : s; }).join(' ➔ ');
        showToast((isSilent ? '✓ Ordem salva: ' : 'Ordem do fluxo salva com sucesso! ') + pathText);`;

if (adminHtml.includes(toastTarget)) {
  adminHtml = adminHtml.replace(toastTarget, newToast);
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');
console.log('🎉 views/admin.html successfully patched with interactive Drag & Drop blocks!');
