const fs = require('fs');

let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// 1. Verify insertion target for UI HTML
const navTabsTarget = '<!-- STAGE NAVIGATION TABS -->';
if (!adminHtml.includes(navTabsTarget)) {
  console.error('❌ Could not find navTabsTarget');
  process.exit(1);
}

const flowOrderUiHtml = `<!-- ======================================================== -->
        <!-- FLUXO & ORDEM DAS ETAPAS DO QUIZ (REORDENAR) -->
        <!-- ======================================================== -->
        <div class="bg-[#0a120e] p-6 rounded-2xl border border-white/10 space-y-4 shadow-xl">
          <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div class="flex items-center gap-2">
                <span class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#2dff8a]/20 text-[#2dff8a] font-black text-sm">
                  <i class="fa-solid fa-arrows-turn-to-dots"></i>
                </span>
                <h4 class="text-base font-bold text-white flex items-center gap-2">
                  Fluxo &amp; Ordem das Etapas do Quiz
                  <span class="text-[10px] uppercase font-black px-2 py-0.5 rounded-full bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/30">Personalizável</span>
                </h4>
              </div>
              <p class="text-xs text-gray-400 mt-1">
                Defina a sequência em que o visitante vivencia o quiz. Você pode colocar o Simulador antes do Formulário ou das Perguntas!
              </p>
            </div>
            
            <!-- Quick Presets -->
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs text-gray-400 font-semibold mr-1">Presets Rápidos:</span>
              <button type="button" onclick="applyStageOrderPreset('simulator_first')" id="presetBtn-simulator_first" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/40 hover:bg-[#2dff8a] hover:text-black transition flex items-center gap-1.5">
                <i class="fa-solid fa-bolt"></i> <span>Simulador Primeiro</span>
              </button>
              <button type="button" onclick="applyStageOrderPreset('standard')" id="presetBtn-standard" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 text-gray-300 border border-white/10 hover:text-white hover:bg-white/10 transition flex items-center gap-1.5">
                <i class="fa-solid fa-list-check"></i> <span>Padrão Oficial</span>
              </button>
              <button type="button" onclick="applyStageOrderPreset('questions_first')" id="presetBtn-questions_first" class="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 text-gray-300 border border-white/10 hover:text-white hover:bg-white/10 transition flex items-center gap-1.5">
                <i class="fa-solid fa-circle-question"></i> <span>Perguntas Primeiro</span>
              </button>
            </div>
          </div>

          <!-- Flow sequence blocks visualization -->
          <div class="bg-black/50 p-4 rounded-xl border border-white/5 space-y-3">
            <div class="flex items-center justify-between text-xs">
              <span class="font-bold text-gray-400 uppercase tracking-wider">Caminho Ativo do Lead no Quiz:</span>
              <span id="activeFlowPathBadge" class="font-mono text-[#2dff8a] font-bold">Capa ➔ Simulador ➔ Formulário ➔ Perguntas ➔ Resultado</span>
            </div>
            
            <div id="flowOrderCardsContainer" class="flex flex-wrap items-center gap-2 pt-1">
              <!-- Rendered dynamically by renderStageOrderUI() -->
            </div>
          </div>

          <div class="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
            <p class="text-[11px] text-gray-500">
              <i class="fa-solid fa-circle-info text-cyan-400 mr-1"></i>
              Colocando o <strong>Simulador antes do Formulário</strong>, o visitante simula o lucro primeiro e entrega o WhatsApp com alta taxa de conversão!
            </p>
            <button type="button" onclick="saveQuizStageOrder()" id="btnSaveStageOrder" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#2dff8a] hover:bg-[#25d373] text-black font-black text-xs shadow-lg shadow-[#2dff8a]/20 flex items-center justify-center gap-2 transition active:scale-95">
              <i class="fa-solid fa-floppy-disk"></i>
              <span>Salvar Ordem do Fluxo</span>
            </button>
          </div>
        </div>

        <!-- STAGE NAVIGATION TABS -->`;

adminHtml = adminHtml.replace(navTabsTarget, flowOrderUiHtml);

// 2. Insert JS logic before populateFunnelStagesUI
const populateTarget = 'function populateFunnelStagesUI(quiz) {';
if (!adminHtml.includes(populateTarget)) {
  console.error('❌ Could not find populateTarget');
  process.exit(1);
}

const flowOrderJs = `// ========================================================
    // QUIZ STAGES FLOW ORDER MANAGER
    // ========================================================
    var activeFlowOrder = ['cover', 'simulator', 'capture', 'questions', 'result'];

    var STAGE_BLOCK_META = {
      cover: {
        id: 'cover',
        label: 'Capa (Boas-Vindas)',
        short: 'Capa',
        icon: 'fa-flag',
        color: 'text-amber-400',
        bg: 'bg-amber-400/10',
        border: 'border-amber-400/30'
      },
      simulator: {
        id: 'simulator',
        label: 'Simulador de Ganhos',
        short: 'Simulador',
        icon: 'fa-calculator',
        color: 'text-[#2dff8a]',
        bg: 'bg-[#2dff8a]/10',
        border: 'border-[#2dff8a]/30'
      },
      capture: {
        id: 'capture',
        label: 'Formulário de Captura',
        short: 'Formulário',
        icon: 'fa-address-card',
        color: 'text-cyan-400',
        bg: 'bg-cyan-400/10',
        border: 'border-cyan-400/30'
      },
      questions: {
        id: 'questions',
        label: 'Perguntas (Q1-Q4)',
        short: 'Perguntas',
        icon: 'fa-list-ol',
        color: 'text-indigo-400',
        bg: 'bg-indigo-400/10',
        border: 'border-indigo-400/30'
      },
      result: {
        id: 'result',
        label: 'Resultado (VSL)',
        short: 'Resultado',
        icon: 'fa-rocket',
        color: 'text-fuchsia-400',
        bg: 'bg-fuchsia-400/10',
        border: 'border-fuchsia-400/30'
      }
    };

    function renderStageOrderUI() {
      var container = document.getElementById('flowOrderCardsContainer');
      if (!container) return;
      container.innerHTML = '';

      var clean = activeFlowOrder.filter(function(x) { return x !== 'cover' && x !== 'result'; });
      activeFlowOrder = ['cover'].concat(clean).concat(['result']);

      var pathBadge = document.getElementById('activeFlowPathBadge');
      if (pathBadge) {
        var labels = activeFlowOrder.map(function(s) {
          return STAGE_BLOCK_META[s] ? STAGE_BLOCK_META[s].short : s;
        });
        pathBadge.textContent = labels.join(' ➔ ');
      }

      updatePresetButtonsHighlight();

      activeFlowOrder.forEach(function(stageKey, idx) {
        var meta = STAGE_BLOCK_META[stageKey] || {
          id: stageKey,
          label: stageKey,
          short: stageKey,
          icon: 'fa-cube',
          color: 'text-gray-300',
          bg: 'bg-white/5',
          border: 'border-white/10'
        };

        var isFixed = (idx === 0 || idx === activeFlowOrder.length - 1);
        var canMoveLeft = idx > 1;
        var canMoveRight = idx < activeFlowOrder.length - 2;

        var card = document.createElement('div');
        card.className = 'flex items-center gap-1.5 p-2 rounded-xl ' + meta.bg + ' border ' + meta.border + ' shadow-sm transition';

        var inner = '<div class="flex items-center gap-2 px-1">' +
          '<span class="w-5 h-5 rounded-md bg-black/40 flex items-center justify-center text-[10px] font-black text-white">' +
            (idx + 1) +
          '</span>' +
          '<i class="fa-solid ' + meta.icon + ' ' + meta.color + ' text-xs"></i>' +
          '<span class="text-xs font-bold text-white whitespace-nowrap">' + meta.label + '</span>' +
        '</div>';

        if (!isFixed) {
          inner += '<div class="flex items-center gap-1 ml-1 pl-1.5 border-l border-white/10">' +
            '<button type="button" onclick="moveStageOrder(' + idx + ', -1)" ' + (!canMoveLeft ? 'disabled' : '') +
              ' title="Mover etapa para antes" class="p-1 rounded-md bg-black/40 hover:bg-white/20 text-gray-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed text-xs transition">' +
              '<i class="fa-solid fa-arrow-left"></i>' +
            '</button>' +
            '<button type="button" onclick="moveStageOrder(' + idx + ', 1)" ' + (!canMoveRight ? 'disabled' : '') +
              ' title="Mover etapa para depois" class="p-1 rounded-md bg-black/40 hover:bg-white/20 text-gray-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed text-xs transition">' +
              '<i class="fa-solid fa-arrow-right"></i>' +
            '</button>' +
          '</div>';
        } else {
          inner += '<span class="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-black/40 text-gray-400 ml-1">' +
            (idx === 0 ? 'Início' : 'Final') +
          '</span>';
        }

        card.innerHTML = inner;
        container.appendChild(card);

        if (idx < activeFlowOrder.length - 1) {
          var arrow = document.createElement('div');
          arrow.className = 'text-gray-600 text-xs px-0.5';
          arrow.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
          container.appendChild(arrow);
        }
      });

      updateQuizStageTabsLabels();
    }

    function moveStageOrder(idx, dir) {
      var targetIdx = idx + dir;
      if (targetIdx <= 0 || targetIdx >= activeFlowOrder.length - 1) return;
      var temp = activeFlowOrder[idx];
      activeFlowOrder[idx] = activeFlowOrder[targetIdx];
      activeFlowOrder[targetIdx] = temp;
      renderStageOrderUI();
    }

    function applyStageOrderPreset(presetKey) {
      if (presetKey === 'simulator_first') {
        activeFlowOrder = ['cover', 'simulator', 'capture', 'questions', 'result'];
      } else if (presetKey === 'standard') {
        activeFlowOrder = ['cover', 'capture', 'questions', 'simulator', 'result'];
      } else if (presetKey === 'questions_first') {
        activeFlowOrder = ['cover', 'questions', 'simulator', 'capture', 'result'];
      }
      renderStageOrderUI();
      showToast('Preset aplicado! Lembre-se de clicar em "Salvar Ordem do Fluxo".');
    }

    function updatePresetButtonsHighlight() {
      var sOrder = activeFlowOrder.join(',');
      var pSim = 'cover,simulator,capture,questions,result';
      var pStd = 'cover,capture,questions,simulator,result';
      var pQst = 'cover,questions,simulator,capture,result';

      var bSim = document.getElementById('presetBtn-simulator_first');
      var bStd = document.getElementById('presetBtn-standard');
      var bQst = document.getElementById('presetBtn-questions_first');

      function styleActive(btn, active) {
        if (!btn) return;
        if (active) {
          btn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-[#2dff8a]/20 text-[#2dff8a] border border-[#2dff8a]/40 shadow-sm flex items-center gap-1.5';
        } else {
          btn.className = 'px-3 py-1.5 rounded-xl text-xs font-bold bg-white/5 text-gray-300 border border-white/10 hover:text-white hover:bg-white/10 transition flex items-center gap-1.5';
        }
      }

      styleActive(bSim, sOrder === pSim);
      styleActive(bStd, sOrder === pStd);
      styleActive(bQst, sOrder === pQst);
    }

    function updateQuizStageTabsLabels() {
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
    }

    async function saveQuizStageOrder() {
      var btn = document.getElementById('btnSaveStageOrder');
      var origText = btn ? btn.innerHTML : '';
      if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>Salvando...</span>';
      }

      try {
        if (!activeQuizId) {
          if (quizzesList.length > 0) activeQuizId = quizzesList[0].id;
          else throw new Error('Nenhum quiz ativo selecionado.');
        }

        var res = await fetch('/api/quizzes/' + activeQuizId, {
          method: 'PUT',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Token': 'appmake_session_authenticated'
          },
          body: JSON.stringify({
            flowOrder: activeFlowOrder,
            stages: {
              ...(quizStagesState || {}),
              flowOrder: activeFlowOrder
            }
          })
        });

        if (res.status === 401) {
          alert('Sua sessão expirou. Faça login novamente.');
          window.location.href = '/login';
          return;
        }

        var data = await res.json();
        if (data && data.success) {
          showToast('Ordem do fluxo salva com sucesso! O quiz agora roda: ' + activeFlowOrder.join(' ➔ '));
        } else {
          showToast(data.message || 'Erro ao salvar ordem do fluxo.', 'error');
        }
      } catch (err) {
        console.error('Error saving stage order:', err);
        showToast('Erro ao salvar ordem do fluxo.', 'error');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = origText;
        }
      }
    }

    function populateFunnelStagesUI(quiz) {`;

adminHtml = adminHtml.replace(populateTarget, flowOrderJs);

// 3. Inside populateFunnelStagesUI: initialize activeFlowOrder and render
const populateInitTarget = 'quizStagesState = JSON.parse(JSON.stringify(quiz.stages));';
const populateInitAddition = `quizStagesState = JSON.parse(JSON.stringify(quiz.stages));
      activeFlowOrder = (quiz.flowOrder && Array.isArray(quiz.flowOrder) && quiz.flowOrder.length >= 3)
        ? quiz.flowOrder
        : ((quiz.stages && quiz.stages.flowOrder) || ['cover', 'simulator', 'capture', 'questions', 'result']);
      renderStageOrderUI();`;

if (!adminHtml.includes(populateInitTarget)) {
  console.error('❌ Could not find populateInitTarget');
  process.exit(1);
}
adminHtml = adminHtml.replace(populateInitTarget, populateInitAddition);

// 4. In saveAllQuizStages: include flowOrder in payload
const saveAllTarget = `          body: JSON.stringify({
            title: quizStagesState.cover.title,
            subtitle: quizStagesState.cover.subtitle,
            badgeText: quizStagesState.cover.badge,
            ctaText: quizStagesState.result.ctaText,
            redirectUrl: quizStagesState.result.redirectUrl,
            stages: quizStagesState
          })`;

const saveAllReplacement = `          body: JSON.stringify({
            title: quizStagesState.cover.title,
            subtitle: quizStagesState.cover.subtitle,
            badgeText: quizStagesState.cover.badge,
            ctaText: quizStagesState.result.ctaText,
            redirectUrl: quizStagesState.result.redirectUrl,
            flowOrder: activeFlowOrder,
            stages: {
              ...quizStagesState,
              flowOrder: activeFlowOrder
            }
          })`;

if (!adminHtml.includes(saveAllTarget)) {
  console.error('❌ Could not find saveAllTarget');
  process.exit(1);
}
adminHtml = adminHtml.replace(saveAllTarget, saveAllReplacement);

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');
console.log('🎉 views/admin.html successfully patched with visual flow order UI!');
