const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const db = require('../data/db');

// Prevent browser/proxy caching on all API endpoints
router.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Multer storage for uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const isVideo = (file.mimetype && file.mimetype.startsWith('video/')) || /\.(mp4|webm|mov|mkv)$/i.test(file.originalname);
    const folder = isVideo 
      ? path.join(__dirname, '../public/uploads/videos') 
      : path.join(__dirname, '../public/uploads/images');
    try {
      if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder, { recursive: true });
      }
      cb(null, folder);
    } catch (err) {
      console.error('Error creating upload folder:', err);
      cb(err);
    }
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.mp4';
    const unique = `${Date.now()}-${Math.round(Math.random() * 1E9)}${ext}`;
    cb(null, unique);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 500 * 1024 * 1024 } // 500MB max for video
});


function resolveQuizByRef(currentDb, ref = {}) {
  const quizzes = (currentDb && Array.isArray(currentDb.quizzes)) ? currentDb.quizzes : [];
  if (!quizzes.length) return null;
  if (ref.quizId) {
    const byId = quizzes.find(q => q.id === ref.quizId);
    if (byId) return byId;
  }
  const slugCandidate = (ref.quizSlug || ref.pageSlug || '').toLowerCase();
  if (slugCandidate && slugCandidate !== 'quiz') {
    const bySlug = quizzes.find(q => (q.slug || '').toLowerCase() === slugCandidate);
    if (bySlug) return bySlug;
  }
  return quizzes.find(q => q.isDefault) || quizzes[0];
}

// ==================== META CONVERSIONS API (CAPI) HELPER ====================
async function sendMetaConversionsApi(eventName, eventSourceUrl, userData = {}, customData = {}, pixelIdOverride = null, quizRef = null) {
  try {
    const currentDb = db.readDb();
    let pixelId = pixelIdOverride || '';
    let accessToken = '';
    let testCode = '';

    if (quizRef) {
      const targetQuiz = typeof quizRef === 'object' && quizRef.id ? quizRef : resolveQuizByRef(currentDb, typeof quizRef === 'string' ? { quizId: quizRef, quizSlug: quizRef } : quizRef);
      if (targetQuiz) {
        pixelId = pixelId || targetQuiz.facebookPixelId || '';
        accessToken = targetQuiz.metaAccessToken || '';
        testCode = targetQuiz.metaTestEventCode || '';
      }
    } else {
      pixelId = pixelId || currentDb.pixels?.facebookPixelId || '';
      accessToken = currentDb.pixels?.metaAccessToken || currentDb.pixels?.facebookApiToken || '';
      testCode = currentDb.pixels?.metaTestEventCode || '';
    }

    if (!pixelId || !accessToken) {
      return { success: false, skipped: true, reason: 'Pixel ID ou Meta Access Token não configurado neste Quiz/Página' };
    }

    const payload = {
      data: [
        {
          event_name: eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_source_url: eventSourceUrl || 'https://appmake.online/quiz',
          action_source: 'website',
          user_data: {
            client_ip_address: userData.client_ip_address || '',
            client_user_agent: userData.client_user_agent || '',
            em: userData.email ? [crypto.createHash('sha256').update(userData.email.trim().toLowerCase()).digest('hex')] : undefined,
            ph: userData.phone ? [crypto.createHash('sha256').update(normalizePhone(userData.phone)).digest('hex')] : undefined,
            fbc: userData.fbc || undefined,
            fbp: userData.fbp || undefined
          },
          custom_data: customData || {}
        }
      ]
    };

    if (testCode && testCode.trim()) {
      payload.test_event_code = testCode.trim();
    }

    const metaUrl = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(pixelId.trim()) + '/events?access_token=' + encodeURIComponent(accessToken.trim());
    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const resJson = await response.json();
    return { success: response.ok, status: response.status, data: resJson };
  } catch (err) {
    console.error('Meta CAPI Error:', err.message);
    return { success: false, error: err.message };
  }
}

// Helper for outbound webhooks with full HTTP response inspection and per-quiz routing
async function triggerOutboundWebhooks(event, payload) {
  const currentDb = db.readDb();
  let outbound = [];

  // Route to the specific quiz's dedicated webhook if configured!
  if (payload && (payload.quiz_id || payload.quiz_slug)) {
    const targetQuiz = resolveQuizByRef(currentDb, { quizId: payload.quiz_id, quizSlug: payload.quiz_slug });
    if (targetQuiz) {
      if (targetQuiz.webhookEnabled === false) {
        return [{ url: targetQuiz.webhookUrl || 'disabled', status: 0, skipped: true, reason: 'Webhook desativado neste quiz' }];
      }
      const dedicatedUrl = (targetQuiz.webhookUrl || (targetQuiz.stages && targetQuiz.stages.webhookUrl) || '').trim();
      if (dedicatedUrl) {
        outbound = [{ url: dedicatedUrl }];
      }
    }
  }

  // Fallback to global outbound webhooks if the quiz has no dedicated webhookUrl set
  if (outbound.length === 0) {
    outbound = (currentDb.webhooks && currentDb.webhooks.outboundWebhooks) || [];
  }
  const results = [];

  for (const hook of outbound) {
    if (!hook.url) continue;
    try {
      const response = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-AppMake-Event': event,
          'X-AppMake-Timestamp': new Date().toISOString()
        },
        body: JSON.stringify({
          event,
          timestamp: new Date().toISOString(),
          ...payload,
          data: payload
        })
      });

      const resText = await response.text();
      let resJson = null;
      try { resJson = JSON.parse(resText); } catch(e) {}

      results.push({
        url: hook.url,
        status: response.status,
        success: response.ok,
        response: resJson || resText
      });

      if (!response.ok) {
        console.error(`[WEBHOOK ERROR] Outbound webhook ${hook.url} returned HTTP ${response.status}: ${resText}`);
      } else {
        console.log(`[WEBHOOK OK] Outbound webhook ${hook.url} delivered successfully! HTTP ${response.status}`);
      }
    } catch (e) {
      console.error(`[WEBHOOK EXCEPTION] Failed to send to ${hook.url}:`, e.message);
      results.push({ url: hook.url, status: 0, success: false, error: e.message });
    }
  }
  return results;
}

// ==================== FUNNEL TRACKING & HYBRID AI WEBHOOK HELPERS ====================
const FUNNEL_STAGES = [
  { key: 'quiz_open', label: 'Abriu o Quiz (Capa)', rank: 1 },
  { key: 'quiz_q1', label: 'Pergunta 1', rank: 2 },
  { key: 'quiz_q2', label: 'Pergunta 2', rank: 3 },
  { key: 'quiz_q3', label: 'Pergunta 3', rank: 4 },
  { key: 'quiz_q4', label: 'Pergunta 4', rank: 5 },
  { key: 'quiz_q5', label: 'Pergunta 5', rank: 6 },
  { key: 'quiz_capture', label: 'Tela de Cadastro', rank: 7 },
  { key: 'lead_captured', label: 'Deixou WhatsApp (Lead)', rank: 8 },
  { key: 'quiz_simulator', label: 'Diagnóstico / Simulador', rank: 9 },
  { key: 'quiz_result', label: 'Viu Resultado do Quiz', rank: 10 },
  { key: 'sales_page_view', label: 'Chegou na Página de Vendas', rank: 11 },
  { key: 'vsl_play', label: 'Assistiu à VSL', rank: 12 },
  { key: 'checkout_click', label: 'Clicou no Checkout', rank: 13 },
  { key: 'purchase_approved', label: 'Compra Aprovada', rank: 14 }
];

function getStageMeta(stepKey) {
  return FUNNEL_STAGES.find(s => s.key === stepKey) || { key: stepKey || 'quiz_open', label: stepKey || 'Início', rank: 1 };
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith('55')) {
    return '55' + digits;
  }
  return digits;
}

function getAiTrackingConfig(currentDb) {
  const defaults = {
    enabled: true,
    abandonDelayMinutes: 2,
    sendOnLeadCapture: true, // ENVIO AUTOMÁTICO IMEDIATO AO CADASTRAR O LEAD!
    sendOnAbandon: true,
    sendOnCheckoutClick: true,
    sendOnPurchase: true
  };
  return { ...defaults, ...((currentDb && currentDb.webhooks && currentDb.webhooks.aiTrackingConfig) || {}) };
}

function buildAiLeadPayload(lead, eventName, currentDb) {
  const dbSnapshot = currentDb || db.readDb();
  const homePage = (dbSnapshot.pages || []).find(p => p.isHome) || (dbSnapshot.pages && dbSnapshot.pages[0]) || {};
  const plans = homePage.plans || dbSnapshot.plans || [];
  const ob = homePage.orderBump || dbSnapshot.orderBump || {};
  const checkoutUrl = (plans[0] && plans[0].checkoutUrl) || '';
  const checkoutBumpUrl = ob.checkoutUrl || checkoutUrl;

  const firstName = (lead.name || 'Visitante').trim().split(/\s+/)[0] || 'Visitante';
  const lastStep = lead.lastStep || (lead.reachedSalesPage ? 'sales_page_view' : 'lead_captured');
  const stageMeta = getStageMeta(lastStep);
  const vslPct = Number(lead.vslMaxPercent || 0);
  const vslSec = Number(lead.vslMaxSeconds || 0);

  // Engagement & Sales Page Telemetry
  const totalSecs = Math.max(Number(lead.timeOnPageSeconds || 0), Number(lead.activeTimeSeconds || 0));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const timeFormatted = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

  const scrollPct = Math.max(0, Math.min(100, Number(lead.scrollMaxPercent || 0)));
  const sectionsList = Array.isArray(lead.sectionsViewed) && lead.sectionsViewed.length > 0
    ? lead.sectionsViewed.join(', ')
    : (lead.reachedSalesPage ? 'Topo / VSL' : 'Não visitou a página');

  const clicksList = Array.isArray(lead.clickedElements) ? lead.clickedElements : [];
  const clicksSummary = clicksList.length > 0
    ? clicksList.map(c => `  • ${typeof c === 'string' ? c : (c.label || c.action)}`).join('\n')
    : '  • Visualização passiva (nenhum clique extra)';

  const faqClicks = clicksList
    .map(c => (typeof c === 'string' ? c : (c.label || '')))
    .filter(l => l.includes('FAQ:') || l.includes('Abriu FAQ'));
  const inferredObjection = faqClicks.length > 0
    ? faqClicks[faqClicks.length - 1].replace(/^.*FAQ:?\s*["']?/, '').replace(/["']?$/, '').trim()
    : (lead.inferredObjection || null);

  let vslExitFormatted = 'Não assistiu';
  if (lead.vslCompleted) {
    vslExitFormatted = 'Assistiu 100% da VSL (Vídeo Completo)';
  } else if (lead.vslExitSecond !== undefined && lead.vslExitSecond !== null && lead.vslExitSecond > 0) {
    const vM = Math.floor(lead.vslExitSecond / 60);
    const vS = lead.vslExitSecond % 60;
    const vPct = lead.vslExitPercent !== undefined && lead.vslExitPercent !== null ? lead.vslExitPercent : vslPct;
    vslExitFormatted = `${String(vM).padStart(2, '0')}:${String(vS).padStart(2, '0')} (${vPct}%)${lead.pitchRevealed ? ' - APÓS o pitch da oferta' : ' - Antes de liberar a oferta'}`;
  } else if (vslPct > 0 || vslSec > 0) {
    const vM = Math.floor(vslSec / 60);
    const vS = vslSec % 60;
    vslExitFormatted = `${String(vM).padStart(2, '0')}:${String(vS).padStart(2, '0')} (${vslPct}%)`;
  }

  const sourceQuiz = resolveQuizByRef(dbSnapshot, { quizId: lead.quizId, quizSlug: lead.quizSlug, pageSlug: lead.pageSlug });
  const quizPath = (sourceQuiz && sourceQuiz.slug && sourceQuiz.slug !== 'quiz' && !sourceQuiz.isDefault)
    ? '/quiz/' + sourceQuiz.slug
    : '/quiz';
  const baseUrl = process.env.APP_BASE_URL || 'https://relacionamento.187.127.28.82.nip.io';
  const sid = encodeURIComponent(lead.sessionId || '');
  const lid = encodeURIComponent(lead.id || '');
  const querySuffix = 'sid=' + sid + '&lid=' + lid;

  const salesPath = (sourceQuiz && (sourceQuiz.template === 'reconexao' || sourceQuiz.id === 'quiz_metodo_reconexao'))
    ? '/reconexao'
    : '/';
  const linkSimulador = baseUrl + quizPath + '?step=simulator&' + querySuffix;
  const linkPaginaVendas = baseUrl + salesPath + '?' + querySuffix;
  const linkVsl = baseUrl + salesPath + '?' + querySuffix + '#vsl';

  let tagFluxo = 'novo_lead';
  if (eventName === 'lead_captured') {
    tagFluxo = 'novo_lead';
  } else if (lead.purchased) {
    tagFluxo = 'comprou';
  } else if (lead.checkoutClicked) {
    tagFluxo = 'abandonou_checkout';
  } else if (lead.vslPlayed) {
    tagFluxo = 'abandonou_vsl';
  } else if (lead.reachedSalesPage) {
    tagFluxo = 'abandonou_pagina_vendas';
  } else if (lastStep === 'quiz_result') {
    tagFluxo = 'abandonou_resultado';
  } else if (lastStep === 'quiz_simulator') {
    tagFluxo = 'abandonou_simulador';
  } else if (['quiz_q1', 'quiz_q2', 'quiz_q3', 'quiz_q4', 'quiz_q5', 'quiz_capture', 'lead_captured'].includes(lastStep)) {
    tagFluxo = 'abandonou_quiz';
  }

  let linkRecuperacao = linkPaginaVendas;
  let fluxoSugerido = 'recuperacao_pagina_vendas';
  let motivoRecuperacao = 'Lead visitou a página de vendas mas não avançou.';

  if (eventName === 'lead_captured') {
    linkRecuperacao = linkSimulador;
    fluxoSugerido = 'boas_vindas_cadastro';
    motivoRecuperacao = 'Lead acabou de se cadastrar no formulário.';
  } else if (lead.purchased) {
    linkRecuperacao = checkoutUrl || linkPaginaVendas;
    fluxoSugerido = 'pos_compra_onboarding';
    motivoRecuperacao = 'Compra confirmada. Enviar dados de boas-vindas e acesso ao app.';
  } else if (lead.checkoutClicked) {
    linkRecuperacao = lead.orderBumpSelected ? checkoutBumpUrl : checkoutUrl;
    fluxoSugerido = 'recuperacao_checkout';
    motivoRecuperacao = 'Lead clicou no botão de compra mas não concluiu o pagamento.';
  } else if (lead.vslPlayed) {
    linkRecuperacao = linkVsl;
    fluxoSugerido = 'recuperacao_vsl';
    motivoRecuperacao = 'Lead assistiu ' + vslPct + '% do vídeo de apresentação (VSL) mas saiu antes de comprar.';
  } else if (lead.reachedSalesPage) {
    linkRecuperacao = linkPaginaVendas;
    fluxoSugerido = 'recuperacao_pagina_vendas';
    motivoRecuperacao = 'Lead abriu a página oficial mas saiu antes de interagir com o checkout.';
  } else if (lastStep === 'quiz_result') {
    linkRecuperacao = linkPaginaVendas;
    fluxoSugerido = 'recuperacao_resultado_quiz';
    motivoRecuperacao = 'Lead viu o resultado da simulação mas não abriu a apresentação completa.';
  } else if (lastStep === 'quiz_simulator') {
    linkRecuperacao = linkSimulador;
    fluxoSugerido = 'recuperacao_simulador';
    motivoRecuperacao = 'Lead estava no simulador de lucros mas saiu antes de avançar para a oferta.';
  } else if (['quiz_q1', 'quiz_q2', 'quiz_q3', 'quiz_q4', 'quiz_q5', 'quiz_capture', 'lead_captured'].includes(lastStep)) {
    linkRecuperacao = linkSimulador;
    fluxoSugerido = 'recuperacao_quiz_simulador';
    motivoRecuperacao = 'Lead deixou o WhatsApp no início mas não concluiu as perguntas do quiz. Liberar direto o simulador de lucros!';
  }

  let temperatura = 'frio';
  if (lead.purchased || lead.checkoutClicked || (vslPct >= 60 && scrollPct >= 50)) {
    temperatura = 'ultra_quente';
  } else if (vslPct >= 35 || scrollPct >= 60 || inferredObjection) {
    temperatura = 'quente';
  } else if (lead.reachedSalesPage || lastStep === 'quiz_result' || lastStep === 'quiz_simulator') {
    temperatura = 'morno';
  }

  const sim = lead.simulation || {};
  const mrrFormatted = sim.monthlyRevenue ? `R$ ${Math.round(Number(sim.monthlyRevenue)).toLocaleString('pt-BR')}/mês` : (lead.estimatedEarnings || '');
  const answersList = Array.isArray(lead.answers) ? lead.answers : [];

  let suggestedMsg = `Oi ${firstName}! Vi que você iniciou seu diagnóstico do Fit App aqui comigo.`;
  if (tagFluxo === 'comprou') {
    suggestedMsg = `Parabéns pela decisão, ${firstName}! Já recebemos a confirmação do seu Fit App e vamos liberar seu acesso.`;
  } else if (tagFluxo === 'abandonou_checkout') {
    suggestedMsg = `Oi ${firstName}! Vi que você chegou até a página de pagamento do seu App (${mrrFormatted || 'Fit App'}). Aconteceu alguma dúvida com Pix, cartão ou sobre a entrega em 24h?`;
  } else if (inferredObjection) {
    suggestedMsg = `Oi ${firstName}! Vi sua simulação de ${mrrFormatted || 'ganhos'} no quiz e vi que na página oficial você estava conferindo sobre "${inferredObjection}". Quer tirar essa dúvida rapidinho por aqui?`;
  } else if (vslPct >= 50) {
    suggestedMsg = `Oi ${firstName}! Vi que você simulou ${mrrFormatted || 'seu ganho'} no quiz e assistiu à apresentação do app (${vslPct}%). O que achou dos treinos prontos? Ficou alguma dúvida de como funciona pra colocar sua marca?`;
  } else if (tagFluxo === 'abandonou_pagina_vendas' || scrollPct >= 50) {
    suggestedMsg = `Oi ${firstName}! Vi que você finalizou seu perfil no quiz (${mrrFormatted || 'Fit App'}) e abriu a página oficial. Quer que eu te mostre um exemplo do app rodando no celular com a sua logo?`;
  } else if (tagFluxo === 'abandonou_resultado' || tagFluxo === 'abandonou_simulador') {
    suggestedMsg = `Oi ${firstName}! Vi sua simulação de ${mrrFormatted || 'ganhos mensais'} no quiz do Fit App. Quer ver a apresentação rápida mostrando o painel por dentro?`;
  } else if (tagFluxo === 'abandonou_quiz') {
    suggestedMsg = `Oi ${firstName}! Vi que você começou o quiz do Fit App (${stageMeta.label}), mas precisou sair antes de ver sua projeção. Posso te ajudar por aqui mesmo?`;
  }

  const answersText = answersList.length > 0
    ? answersList.map((a, idx) => `  ${idx + 1}. ${a.question}: ${a.selected}`).join('\n')
    : '  (Nenhuma pergunta respondida ainda)';

  const simText = sim.students
    ? `${sim.students} alunos x R$ ${sim.price || 47}/mês = R$ ${Math.round(Number(sim.monthlyRevenue || 0)).toLocaleString('pt-BR')}/mês (Lucro anual estimado: R$ ${Math.round(Number(sim.yearlyNetProfit || 0)).toLocaleString('pt-BR')})`
    : (lead.estimatedEarnings || 'Não simulou ainda');

  const resumoParaIa = [
    `DOSSIÊ COMPLETO DO LEAD PARA ATENDIMENTO & FECHAMENTO WHATSAPP`,
    `=============================================================`,
    `1. DADOS CADASTRAIS:`,
    `- Nome: ${lead.name || 'Sem nome'}`,
    `- WhatsApp: ${lead.whatsapp || 'Não informado'}`,
    `- Email: ${lead.email || 'Não informado'}`,
    `- Temperatura do Lead: ${temperatura.toUpperCase()}`,
    `- Classificação do Fluxo: ${tagFluxo}`,
    ``,
    `2. JORNADA NO FUNIL:`,
    `- Etapa de Abandono: ${stageMeta.label} (${lastStep})`,
    `- Chegou na Página de Vendas: ${lead.reachedSalesPage ? 'SIM' : 'NÃO'}`,
    `- Clicou no Checkout: ${lead.checkoutClicked ? `SIM${lead.orderBumpSelected ? ' (COM Order Bump selecionado)' : ''}` : 'NÃO'}`,
    `- Compra Aprovada: ${lead.purchased ? 'SIM' : 'NÃO'}`,
    ``,
    `3. COMPORTAMENTO DETALHADO NA PÁGINA DE VENDAS:`,
    `- Tempo Ativo na Página: ${timeFormatted} (${totalSecs} segundos)`,
    `- Profundidade de Rolagem (Scroll): ${scrollPct}% da página`,
    `- Seções Visualizadas: ${sectionsList}`,
    `- Ponto de Saída do Vídeo (VSL): ${vslExitFormatted}`,
    `- Pitch de Vendas Liberado: ${lead.pitchRevealed ? 'SIM' : 'NÃO'}`,
    `- Ações e Cliques Realizados:\n${clicksSummary}`,
    inferredObjection ? `- DÚVIDA / OBJEÇÃO IDENTIFICADA NO FAQ: "${inferredObjection}"` : `- Dúvida Específica: Não abriu FAQ (interação direta)`,
    ``,
    `4. DIAGNÓSTICO DO QUIZ & RESPOSTAS ESCOLHIDAS:`,
    `${answersText}`,
    ``,
    `5. SIMULAÇÃO FINANCEIRA & PERFIL:`,
    `- Projeção: ${simText}`,
    `- Perfil: ${lead.profileSummary || lead.estimatedEarnings || 'Perfil Dono de App (MRR)'}`,
    ``,
    `6. LINKS DE ACESSO & RECUPERAÇÃO:`,
    `- Link de Recuperação Direto (onde parou): ${linkRecuperacao}`,
    `- Link Direto do Simulador de Lucros: ${linkSimulador}`,
    `- Link Direto da Página Oficial: ${linkPaginaVendas}`,
    `- Checkout Normal: ${checkoutUrl || '(não configurado)'}`,
    `- Checkout com Order Bump: ${checkoutBumpUrl || '(não configurado)'}`,
    ``,
    `7. ESTRATÉGIA RECOMENDADA PARA A IA / ATENDENTE:`,
    inferredObjection
      ? `-> FOCO: Quebrar de imediato a objeção "${inferredObjection}". Mostre que a entrega em 24h é garantida, com a logo e cores dele, e que há 7 dias de garantia incondicional.`
      : lead.checkoutClicked
        ? `-> FOCO: Recuperação direta de checkout. Pergunte se teve problema com Pix ou cartão e envie o link direto.`
        : vslPct >= 50
          ? `-> FOCO: O lead assistiu a maior parte da apresentação. Valide o faturamento simulado de ${mrrFormatted} e convide para garantir o valor promocional de R$ 197 único.`
          : `-> FOCO: Conexão e valor. Envie demonstração curta de como o aplicativo funciona no celular e como elimina as planilhas.`
  ].join('\n');

  const normalizedPhone = normalizePhone(lead.whatsapp);
  return {
    event: eventName || tagFluxo,
    timestamp: new Date().toISOString(),
    // Standard phone fields for NoeFlow, CRMs and WhatsApp bots
    phone: normalizedPhone,
    telefone: normalizedPhone,
    whatsapp: lead.whatsapp || '',
    whatsapp_e164: normalizedPhone,
    // Standard name fields
    name: lead.name || 'Sem nome',
    nome: lead.name || 'Sem nome',
    primeiro_nome: firstName,
    first_name: firstName,
    email: lead.email || '',
    // Tag and Segment fields
    tag: tagFluxo,
    tag_fluxo: tagFluxo,
    tags: [tagFluxo],
    temperatura,
    lead_id: lead.id,
    session_id: lead.sessionId || null,
    quiz_id: sourceQuiz ? sourceQuiz.id : (lead.quizId || ''),
    quiz_nome: sourceQuiz ? sourceQuiz.name : '',
    quiz_slug: sourceQuiz ? sourceQuiz.slug : (lead.quizSlug || lead.pageSlug || 'quiz'),
    // Standard link fields
    link: linkRecuperacao,
    origem: lead.pageSlug || 'quiz',
    ultima_etapa: lastStep,
    ultima_etapa_label: stageMeta.label,
    etapas_concluidas: lead.reachedSteps || [],
    percurso_timeline: lead.timeline || [],
    // Telemetria Comportamental da Página de Vendas
    tempo_pagina_segundos: totalSecs,
    tempo_pagina_formatado: timeFormatted,
    profundidade_rolagem_percent: scrollPct,
    secoes_visualizadas: lead.sectionsViewed || [],
    vsl_ponto_abandono: vslExitFormatted,
    vsl_segundo_abandono: lead.vslExitSecond !== undefined ? lead.vslExitSecond : vslSec,
    vsl_porcentagem_abandono: lead.vslExitPercent !== undefined ? lead.vslExitPercent : vslPct,
    vsl_completada: !!lead.vslCompleted,
    pitch_revelado: !!lead.pitchRevealed,
    cliques_pagina: clicksList,
    objecao_identificada_faq: inferredObjection,
    // Funil e Conversão
    chegou_pagina_vendas: !!lead.reachedSalesPage,
    assistiu_vsl: !!lead.vslPlayed,
    vsl_percent: vslPct,
    vsl_segundos: vslSec,
    clicou_checkout: !!lead.checkoutClicked,
    selecionou_order_bump: !!lead.orderBumpSelected,
    comprou: !!lead.purchased,
    respostas_quiz: answersList,
    simulacao: {
      alunos: sim.students || null,
      ticket_mensal: sim.price || null,
      churn_percent: sim.churn !== undefined ? sim.churn : null,
      novos_por_mes: sim.newPerMonth !== undefined ? sim.newPerMonth : null,
      faturamento_mensal: sim.monthlyRevenue || null,
      lucro_anual_estimado: sim.yearlyNetProfit || null,
      mrr_mes_12: sim.month12Mrr || null
    },
    perfil_resumo: lead.profileSummary || '',
    projecao: lead.estimatedEarnings || '',
    link_recuperacao: linkRecuperacao,
    link_simulador: linkSimulador,
    link_pagina_vendas: linkPaginaVendas,
    link_vsl: linkVsl,
    link_checkout: checkoutUrl,
    link_checkout_com_bump: checkoutBumpUrl,
    fluxo_sugerido_noeflow: fluxoSugerido,
    motivo_recuperacao: motivoRecuperacao,
    mensagem_sugerida_whatsapp: suggestedMsg,
    resumo_para_ia: resumoParaIa
  };
}

const abandonTimers = new Map();

function scheduleLeadAbandonCheck(leadId) {
  if (!leadId) return;
  if (abandonTimers.has(leadId)) {
    clearTimeout(abandonTimers.get(leadId));
    abandonTimers.delete(leadId);
  }

  const currentDb = db.readDb();
  const aiCfg = getAiTrackingConfig(currentDb);
  if (!aiCfg.enabled || !aiCfg.sendOnAbandon) return;

  const delayMs = Math.max(1, Number(aiCfg.abandonDelayMinutes) || 2) * 60 * 1000;
  
  // Persist check time into lead in DB so container restarts don't lose the abandon event
  const leadIdx = (currentDb.leads || []).findIndex(l => l.id === leadId);
  if (leadIdx >= 0) {
    currentDb.leads[leadIdx].abandonCheckAt = new Date(Date.now() + delayMs).toISOString();
    db.writeDb(currentDb);
  }

  const timer = setTimeout(async () => {
    abandonTimers.delete(leadId);
    try {
      const freshDb = db.readDb();
      const lIdx = (freshDb.leads || []).findIndex(l => l.id === leadId);
      if (lIdx === -1) return;
      const lead = freshDb.leads[lIdx];
      if (!lead || lead.purchased || !lead.whatsapp) return;

      const signature = `${lead.lastStep || 'lead_captured'}:${Math.floor((lead.vslMaxPercent || 0) / 25)}:${lead.checkoutClicked ? 1 : 0}`;
      if (lead.lastAiSignature === signature) return;

      let eventName = 'lead_abandoned_quiz';
      if (lead.checkoutClicked) eventName = 'lead_abandoned_checkout';
      else if (lead.vslPlayed) eventName = 'lead_abandoned_vsl';
      else if (lead.reachedSalesPage) eventName = 'lead_abandoned_sales_page';
      else if (lead.lastStep === 'quiz_result') eventName = 'lead_abandoned_resultado';
      else if (lead.lastStep === 'quiz_simulator') eventName = 'lead_abandoned_simulador';

      const payload = buildAiLeadPayload(lead, eventName, freshDb);
      await triggerOutboundWebhooks(eventName, payload);

      lead.aiWebhookSentAt = new Date().toISOString();
      lead.aiWebhookEvent = eventName;
      lead.lastAiSignature = signature;
      delete lead.abandonCheckAt;

      if (!freshDb.webhooks) freshDb.webhooks = { inboundSecret: 'appmake_secret_2026', outboundWebhooks: [], logs: [] };
      if (!freshDb.webhooks.logs) freshDb.webhooks.logs = [];
      freshDb.webhooks.logs.unshift({
        id: `ai_${Date.now()}`,
        receivedAt: new Date().toISOString(),
        event: `outbound:${eventName}`,
        sender: 'appmake_ai_tracker',
        payload: { nome: payload.nome, whatsapp: payload.whatsapp, tag_fluxo: payload.tag_fluxo, ultima_etapa: payload.ultima_etapa_label }
      });
      if (freshDb.webhooks.logs.length > 50) freshDb.webhooks.logs.pop();

      db.writeDb(freshDb);
    } catch (err) {
      console.error('Abandon webhook scheduler error:', err.message);
    }
  }, delayMs);

  if (typeof timer.unref === 'function') timer.unref();
  abandonTimers.set(leadId, timer);
}

// Background runner: guarantees abandon webhooks fire even across server redeploys
async function checkPendingDbAbandons() {
  try {
    const currentDb = db.readDb();
    const aiCfg = getAiTrackingConfig(currentDb);
    if (!aiCfg.enabled || !aiCfg.sendOnAbandon) return;

    const nowMs = Date.now();
    let changed = false;

    for (const lead of (currentDb.leads || [])) {
      if (lead.purchased || !lead.whatsapp || !lead.abandonCheckAt) continue;
      const dueMs = new Date(lead.abandonCheckAt).getTime();
      if (dueMs <= nowMs) {
        delete lead.abandonCheckAt;
        changed = true;

        const signature = `${lead.lastStep || 'lead_captured'}:${Math.floor((lead.vslMaxPercent || 0) / 25)}:${lead.checkoutClicked ? 1 : 0}`;
        if (lead.lastAiSignature === signature) continue;

        let eventName = 'lead_abandoned_quiz';
        if (lead.checkoutClicked) eventName = 'lead_abandoned_checkout';
        else if (lead.vslPlayed) eventName = 'lead_abandoned_vsl';
        else if (lead.reachedSalesPage) eventName = 'lead_abandoned_sales_page';

        const payload = buildAiLeadPayload(lead, eventName, currentDb);
        triggerOutboundWebhooks(eventName, payload);

        lead.aiWebhookSentAt = new Date().toISOString();
        lead.aiWebhookEvent = eventName;
        lead.lastAiSignature = signature;

        if (!currentDb.webhooks) currentDb.webhooks = { inboundSecret: 'appmake_secret_2026', outboundWebhooks: [], logs: [] };
        if (!currentDb.webhooks.logs) currentDb.webhooks.logs = [];
        currentDb.webhooks.logs.unshift({
          id: `ai_${Date.now()}`,
          receivedAt: new Date().toISOString(),
          event: `outbound:${eventName}`,
          sender: 'appmake_ai_tracker',
          payload: { nome: payload.nome, whatsapp: payload.whatsapp, tag_fluxo: payload.tag_fluxo, ultima_etapa: payload.ultima_etapa_label }
        });
        if (currentDb.webhooks.logs.length > 50) currentDb.webhooks.logs.pop();
      }
    }

    if (changed) {
      db.writeDb(currentDb);
    }
  } catch (err) {
    console.error('Error in checkPendingDbAbandons:', err.message);
  }
}

const abandonInterval = setInterval(checkPendingDbAbandons, 20000);
if (typeof abandonInterval.unref === 'function') abandonInterval.unref();

// Middleware: Check Admin Auth
function requireAdmin(req, res, next) {
  const token = (req.cookies && req.cookies.admin_token) || req.headers['x-admin-token'];
  if (token === 'appmake_session_authenticated') {
    return next();
  }
  return res.status(401).json({ success: false, message: 'Não autorizado. Faça login.' });
}

// ==================== AUTH ROUTES ====================
router.post('/auth/login', (req, res) => {
  const { username, password } = req.body;
  const currentDb = db.readDb();
  const auth = {
    username: process.env.ADMIN_USER || currentDb.adminAuth?.username || 'admin',
    password: process.env.ADMIN_PASSWORD || currentDb.adminAuth?.password || '123'
  };

  if (username === auth.username && password === auth.password) {
    res.cookie('admin_token', 'appmake_session_authenticated', {
      maxAge: 7 * 24 * 60 * 60 * 1000,
      httpOnly: false,
      sameSite: 'lax'
    });
    return res.json({ success: true, message: 'Login realizado com sucesso!' });
  }

  return res.status(401).json({ success: false, message: 'Usuário ou senha inválidos.' });
});

router.post('/auth/logout', (req, res) => {
  res.clearCookie('admin_token');
  return res.json({ success: true, message: 'Desconectado com sucesso.' });
});

router.get('/auth/check', (req, res) => {
  const token = req.cookies && req.cookies.admin_token;
  return res.json({ authenticated: token === 'appmake_session_authenticated' });
});

// ==================== PAGES MANAGEMENT (MULTI-PAGE) ====================
router.get('/pages', (req, res) => {
  const pages = db.getPagesList();
  res.json(pages);
});

router.get('/pages/:id', (req, res) => {
  const page = db.getPageById(req.params.id);
  if (!page) {
    return res.status(404).json({ success: false, message: 'Página não encontrada.' });
  }
  res.json(page);
});

router.post('/pages', requireAdmin, (req, res) => {
  const { name, slug, copyFromId } = req.body;
  if (!name) {
    return res.status(400).json({ success: false, message: 'Nome da página é obrigatório.' });
  }
  const newPage = db.createPage({ name, slug, copyFromId });
  res.json({ success: true, message: 'Página criada com sucesso!', page: newPage });
});

router.post('/pages/:id/duplicate', requireAdmin, (req, res) => {
  const { name, slug } = req.body;
  const duplicated = db.duplicatePage(req.params.id, name, slug);
  if (!duplicated) {
    return res.status(404).json({ success: false, message: 'Página de origem não encontrada.' });
  }
  res.json({ success: true, message: 'Página duplicada com sucesso!', page: duplicated });
});

router.put('/pages/:id', requireAdmin, (req, res) => {
  const updated = db.updatePage(req.params.id, req.body);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Página não encontrada.' });
  }
  res.json({ success: true, message: 'Página atualizada com sucesso!', page: updated });
});

router.delete('/pages/:id', requireAdmin, (req, res) => {
  const result = db.deletePage(req.params.id);
  if (!result.success) {
    return res.status(400).json(result);
  }
  res.json(result);
});

router.post('/pages/:id/set-home', requireAdmin, (req, res) => {
  const result = db.setHomePage(req.params.id);
  if (!result.success) {
    return res.status(400).json(result);
  }
  res.json(result);
});

// ==================== QUIZZES MANAGEMENT (MULTI-QUIZ) ====================
// Public endpoint for Quiz config & Pixels
router.get('/public-quiz-config', (req, res) => {
  const { slug, id } = req.query;
  const currentDb = db.readDb();
  let quiz = null;

  if (id) {
    quiz = (currentDb.quizzes || []).find(q => q.id === id);
  } else if (slug && slug !== 'quiz') {
    quiz = (currentDb.quizzes || []).find(q => q.slug.toLowerCase() === slug.toLowerCase());
  }

  if (!quiz) {
    quiz = (currentDb.quizzes || []).find(q => q.isDefault) || (currentDb.quizzes && currentDb.quizzes[0]) || {};
  }

  // Each quiz uses its own independent Pixel & Token!
  const fbPixel = quiz.facebookPixelId !== undefined ? quiz.facebookPixelId : '';
  const gaPixel = quiz.googleAnalyticsId !== undefined ? quiz.googleAnalyticsId : '';
  const ttPixel = quiz.tiktokPixelId !== undefined ? quiz.tiktokPixelId : '';
  const customHead = quiz.customHead || '';

  res.json({
    id: quiz.id,
    name: quiz.name,
    slug: quiz.slug,
    title: quiz.title,
    subtitle: quiz.subtitle,
    redirectUrl: (quiz.stages && quiz.stages.result && quiz.stages.result.redirectUrl !== undefined) ? quiz.stages.result.redirectUrl : (quiz.redirectUrl !== undefined ? quiz.redirectUrl : ''),
    captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl !== undefined) ? quiz.stages.cover.captureRedirectUrl : (quiz.captureRedirectUrl || ''),
    capturePixelEvent: (quiz.stages && quiz.stages.cover && quiz.stages.cover.capturePixelEvent) || quiz.capturePixelEvent || 'Lead',
    captureCustomEventName: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureCustomEventName) || quiz.captureCustomEventName || '',
    ctaText: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaText) || quiz.ctaText || 'VER COMO FUNCIONA →',
    ctaSubText: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaSubText) || 'VER APRESENTAÇÃO EM VÍDEO',
    ctaEvent: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaEvent) || quiz.ctaEvent || 'ViewContent',
    flowOrder: quiz.flowOrder || (quiz.stages && quiz.stages.flowOrder) || ['cover', 'questions', 'simulator', 'capture', 'result'],
    facebookPixelId: fbPixel,
    hasMetaCapi: !!(quiz.metaAccessToken),
    googleAnalyticsId: gaPixel,
    tiktokPixelId: ttPixel,
    customHead: customHead,
    stages: quiz.stages || null
  });
});

router.get('/quizzes', (req, res) => {
  const currentDb = db.readDb();
  res.json(currentDb.quizzes || []);
});

router.get('/quizzes/:id', (req, res) => {
  const currentDb = db.readDb();
  const q = (currentDb.quizzes || []).find(x => x.id === req.params.id);
  if (!q) return res.status(404).json({ success: false, message: 'Quiz não encontrado.' });
  res.json(q);
});

router.post('/quizzes', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  if (!currentDb.quizzes) currentDb.quizzes = [];

  const { name, slug, title, subtitle, redirectUrl, ctaText, facebookPixelId, googleAnalyticsId, tiktokPixelId, customHead } = req.body;
  const newQuiz = {
    id: `quiz_${Date.now()}`,
    name: name || 'Novo Quiz Método Reconexão',
    slug: db.sanitizeSlug(slug || name || `quiz-${Date.now()}`),
    template: 'reconexao',
    status: 'active',
    isDefault: currentDb.quizzes.length === 0,
    title: title || 'Qual padrão está acabando com a sua relação?',
    subtitle: subtitle || 'Descubra em 40 segundos por que vocês se amam e mesmo assim se machucam.',
    redirectUrl: redirectUrl || '/',
    ctaText: ctaText || 'Ver meu plano personalizado',
    flowOrder: ['cover', 'questions', 'capture', 'result'],
    facebookPixelId: facebookPixelId || '',
    googleAnalyticsId: googleAnalyticsId || '',
    tiktokPixelId: tiktokPixelId || '',
    customHead: customHead || '',
    createdAt: new Date().toISOString(),
    views: 0,
    leadsCount: 0
  };

  currentDb.quizzes.push(newQuiz);
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Quiz criado com sucesso!', quiz: newQuiz });
});

router.post('/quizzes/:id/set-default', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  const target = (currentDb.quizzes || []).find(x => x.id === req.params.id);
  if (!target) return res.status(404).json({ success: false, message: 'Quiz não encontrado.' });

  currentDb.quizzes.forEach(q => {
    if (q.id === target.id) {
      q.isDefault = true;
      q.slug = 'quiz';
    } else {
      q.isDefault = false;
      if (q.slug === 'quiz') {
        q.slug = db.sanitizeSlug(q.name || q.id);
      }
    }
  });
  // Keep Principal quiz at index 0 so Admin opens it first
  currentDb.quizzes.sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0));
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Quiz definido como Principal (/quiz)!', quizzes: currentDb.quizzes });
});

router.post('/quizzes/:id/test-webhook', requireAdmin, async (req, res) => {
  try {
    const currentDb = db.readDb();
    const quiz = (currentDb.quizzes || []).find(x => x.id === req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: 'Quiz não encontrado.' });

    const testUrl = ((req.body && req.body.webhookUrl) || quiz.webhookUrl || (quiz.stages && quiz.stages.webhookUrl) || '').trim();
    if (!testUrl) {
      return res.status(400).json({ success: false, message: 'Informe a URL de Webhook deste Quiz antes de testar.' });
    }

    const sampleLead = {
      id: 'lead_test_' + Date.now(),
      sessionId: 'sess_test_' + Date.now(),
      quizId: quiz.id,
      quizSlug: quiz.slug,
      pageSlug: quiz.slug,
      name: 'Maria Clara (Teste Webhook)',
      whatsapp: '(11) 99876-5432',
      email: 'teste@exemplo.com',
      lastStep: 'quiz_result',
      reachedSteps: ['quiz_open', 'quiz_q1', 'quiz_q2', 'quiz_q3', 'quiz_q4', 'quiz_q5', 'quiz_capture', 'lead_captured', 'quiz_result'],
      answers: ((quiz.stages && quiz.stages.questions) || []).slice(0, 5).map((q, idx) => ({
        step: 'q' + (idx + 1),
        question: String(q.title || ('Pergunta ' + (idx + 1))).replace(/^[^\wÀ-ÿ]+/, '').trim(),
        selected: (q.options && q.options[0] && (typeof q.options[0] === 'string' ? q.options[0] : `${q.options[0].emoji || ''} ${q.options[0].title || ''}`.trim())) || 'Opção 1'
      })),
      estimatedEarnings: quiz.template === 'fitapp' ? 'R$ 1.410/mês' : 'Divórcio Emocional (82% compatibilidade)',
      profileSummary: quiz.template === 'fitapp' ? 'Perfil Dono de App (MRR)' : 'Padrão 02 • Divórcio Emocional (82% de compatibilidade)',
      createdAt: new Date().toISOString()
    };

    const payload = buildAiLeadPayload(sampleLead, 'test_quiz_webhook', currentDb);
    const response = await fetch(testUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AppMake-Event': 'test_quiz_webhook',
        'X-Quiz-Id': quiz.id
      },
      body: JSON.stringify({
        event: 'test_quiz_webhook',
        timestamp: new Date().toISOString(),
        ...payload,
        data: payload
      })
    });
    const resText = await response.text();
    if (!response.ok) {
      return res.status(400).json({ success: false, message: `O Webhook respondeu com status HTTP ${response.status}: ${resText.slice(0, 180)}` });
    }
    return res.json({ success: true, message: `Teste enviado com sucesso para o Webhook do quiz "${quiz.name}" (HTTP ${response.status})!` });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Falha ao conectar no Webhook: ' + err.message });
  }
});

router.post('/quizzes/:id/duplicate', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  const source = (currentDb.quizzes || []).find(x => x.id === req.params.id);
  if (!source) return res.status(404).json({ success: false, message: 'Quiz de origem não encontrado.' });

  const { name, slug } = req.body;
  const clone = {
    ...JSON.parse(JSON.stringify(source)),
    id: `quiz_${Date.now()}`,
    name: name || `${source.name} (Cópia)`,
    slug: db.sanitizeSlug(slug || `${source.slug}-copia`),
    isDefault: false,
    createdAt: new Date().toISOString(),
    views: 0,
    leadsCount: 0
  };

  currentDb.quizzes.push(clone);
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Quiz duplicado com sucesso!', quiz: clone });
});

router.put('/quizzes/:id', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  const idx = (currentDb.quizzes || []).findIndex(x => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Quiz não encontrado.' });

  currentDb.quizzes[idx] = {
    ...currentDb.quizzes[idx],
    ...req.body,
    updatedAt: new Date().toISOString()
  };

  db.writeDb(currentDb);
  res.json({ success: true, message: 'Quiz atualizado com sucesso!', quiz: currentDb.quizzes[idx] });
});

router.delete('/quizzes/:id', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  if ((currentDb.quizzes || []).length <= 1) {
    return res.status(400).json({ success: false, message: 'Você não pode excluir o único quiz ativo.' });
  }

  currentDb.quizzes = (currentDb.quizzes || []).filter(x => x.id !== req.params.id);
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Quiz excluído com sucesso!' });
});

// ==================== PUBLIC CONFIG (FRONTEND SALES PAGE) ====================
router.get('/public-config', (req, res) => {
  const { slug, pageId } = req.query;
  const currentDb = db.readDb();

  let targetPage = null;
  if (pageId) {
    targetPage = db.getPageById(pageId);
  } else if (slug) {
    targetPage = db.getPageBySlug(slug);
  }

  if (!targetPage) {
    targetPage = db.getPageBySlug('home') || (currentDb.pages && currentDb.pages[0]);
  }

  const settings = (targetPage && targetPage.settings) || currentDb.settings;
  const vsl = (targetPage && targetPage.vsl) || currentDb.vsl;
  const plans = (targetPage && targetPage.plans) || currentDb.plans;
  const orderBump = (targetPage && targetPage.orderBump) || currentDb.orderBump;
  const sections = (targetPage && targetPage.sections) || currentDb.sections;
  const faq = (targetPage && targetPage.faq) || currentDb.faq;
  const pixels = (targetPage && targetPage.pixels) || currentDb.pixels;

  res.json({
    pageInfo: targetPage ? {
      id: targetPage.id,
      name: targetPage.name,
      slug: targetPage.slug,
      isHome: targetPage.isHome
    } : null,
    settings,
    vsl,
    plans,
    orderBump,
    sections,
    faq,
    quizzes: currentDb.quizzes || [],
    pixels: {
      facebookPixelId: pixels.facebookPixelId || '',
      googleAnalyticsId: pixels.googleAnalyticsId || '',
      tiktokPixelId: pixels.tiktokPixelId || '',
      customHead: pixels.customHead || '',
      customBody: pixels.customBody || ''
    }
  });
});

// ==================== METRICS TRACKING ====================
router.post('/metrics/track', (req, res) => {
  const { type, pageId, slug } = req.body;
  const currentDb = db.readDb();
  if (!currentDb.metrics) {
    currentDb.metrics = { pageViews: 0, quizStarts: 0, quizCompletions: 0, checkoutClicks: 0 };
  }

  if (type === 'pageview') {
    currentDb.metrics.pageViews = (currentDb.metrics.pageViews || 0) + 1;
    if (pageId || slug) {
      const p = pageId ? db.getPageById(pageId) : db.getPageBySlug(slug);
      if (p) {
        p.views = (p.views || 0) + 1;
        db.updatePage(p.id, { views: p.views });
      }
    }
  } else if (type === 'quiz_start') {
    currentDb.metrics.quizStarts = (currentDb.metrics.quizStarts || 0) + 1;
  } else if (type === 'quiz_complete') {
    currentDb.metrics.quizCompletions = (currentDb.metrics.quizCompletions || 0) + 1;
  } else if (type === 'checkout_click') {
    currentDb.metrics.checkoutClicks = (currentDb.metrics.checkoutClicks || 0) + 1;
  }

  db.writeDb(currentDb);
  res.json({ success: true });
});

// ==================== FUNNEL JOURNEY & LEAD TRACKING (PUBLIC) ====================
router.post('/funnel/track', async (req, res) => {
  try {
    const body = req.body || {};
    const step = body.step || 'quiz_open';
    const sessionId = String(body.sessionId || `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    const now = new Date().toISOString();
    const stageMeta = getStageMeta(step);

    const currentDb = db.readDb();
    if (!Array.isArray(currentDb.funnelSessions)) currentDb.funnelSessions = [];
    if (!Array.isArray(currentDb.leads)) currentDb.leads = [];

    // 1. Upsert funnel session
    let session = currentDb.funnelSessions.find(s => s.sessionId === sessionId);
    if (!session) {
      session = {
        sessionId,
        leadId: body.leadId || null,
        reachedSteps: [],
        lastStep: step,
        maxStepRank: 0,
        answers: [],
        simulation: null,
        vslMaxPercent: 0,
        vslMaxSeconds: 0,
        reachedSalesPage: false,
        vslPlayed: false,
        checkoutClicked: false,
        orderBumpSelected: false,
        purchased: false,
        pageSlug: body.pageSlug || body.quizSlug || 'quiz',
        quizSlug: body.quizSlug || body.pageSlug || 'quiz',
        quizId: body.quizId || null,
        utm: body.utm || null,
        createdAt: now,
        updatedAt: now
      };
      currentDb.funnelSessions.unshift(session);
      if (currentDb.funnelSessions.length > 500) {
        currentDb.funnelSessions = currentDb.funnelSessions.slice(0, 500);
      }
    }

    if (!session.reachedSteps.includes(step)) {
      session.reachedSteps.push(step);
    }
    if (stageMeta.rank >= (session.maxStepRank || 0)) {
      session.maxStepRank = stageMeta.rank;
      session.lastStep = step;
    }
    if (body.utm && !session.utm) session.utm = body.utm;
    if (Array.isArray(body.answers) && body.answers.length > 0) {
      const merged = Array.isArray(session.answers) ? [...session.answers] : [];
      for (const ans of body.answers) {
        if (!ans || !ans.question) continue;
        const idx = merged.findIndex(x => (ans.step && x.step === ans.step) || x.question === ans.question);
        if (idx >= 0) merged[idx] = { ...merged[idx], ...ans };
        else merged.push(ans);
      }
      session.answers = merged;
    }
    if (body.simulation && typeof body.simulation === 'object') {
      session.simulation = { ...(session.simulation || {}), ...body.simulation };
    }
    if (body.profileSummary) session.profileSummary = body.profileSummary;
    if (body.estimatedEarnings) session.estimatedEarnings = body.estimatedEarnings;
    if (['sales_page_view', 'vsl_play', 'checkout_click', 'purchase_approved'].includes(step)) {
      session.reachedSalesPage = true;
      if (!session.reachedSteps.includes('sales_page_view')) session.reachedSteps.push('sales_page_view');
    }
    if (step === 'vsl_play') {
      session.vslPlayed = true;
      session.vslMaxPercent = Math.max(session.vslMaxPercent || 0, Number(body.vslPercent || 0));
      session.vslMaxSeconds = Math.max(session.vslMaxSeconds || 0, Number(body.vslSeconds || 0));
    }
    if (body.timeOnPageSeconds !== undefined) {
      session.timeOnPageSeconds = Math.max(session.timeOnPageSeconds || 0, Number(body.timeOnPageSeconds || 0));
    }
    if (body.scrollMaxPercent !== undefined) {
      session.scrollMaxPercent = Math.max(session.scrollMaxPercent || 0, Number(body.scrollMaxPercent || 0));
    }
    if (Array.isArray(body.sectionsViewed) && body.sectionsViewed.length > 0) {
      session.sectionsViewed = Array.from(new Set([...(session.sectionsViewed || []), ...body.sectionsViewed]));
    }
    if (body.vslExitSecond !== undefined && body.vslExitSecond !== null) {
      session.vslExitSecond = Number(body.vslExitSecond);
    }
    if (body.vslExitPercent !== undefined && body.vslExitPercent !== null) {
      session.vslExitPercent = Number(body.vslExitPercent);
    }
    if (body.vslCompleted) session.vslCompleted = true;
    if (body.vslPaused) session.vslPaused = true;
    if (body.pitchRevealed) session.pitchRevealed = true;
    if (Array.isArray(body.clickedElements) && body.clickedElements.length > 0) {
      const mergedClicks = Array.isArray(session.clickedElements) ? [...session.clickedElements] : [];
      for (const clk of body.clickedElements) {
        if (!clk) continue;
        const clkLabel = typeof clk === 'string' ? clk : (clk.label || clk.action);
        if (!mergedClicks.some(c => (typeof c === 'string' ? c : (c.label || c.action)) === clkLabel)) {
          mergedClicks.push(typeof clk === 'string' ? { label: clk, at: now } : clk);
        }
      }
      session.clickedElements = mergedClicks.slice(-30);
    }
    if (step === 'checkout_click') {
      session.checkoutClicked = true;
      if (body.orderBumpSelected !== undefined) session.orderBumpSelected = !!body.orderBumpSelected;
    }
    if (body.quizId) session.quizId = body.quizId;
    if (body.quizSlug) session.quizSlug = body.quizSlug;
    session.updatedAt = now;

    // 2. Find or create Lead (ignore raw button_clicked without form submission)
    const phoneDigits = String(body.whatsapp || '').replace(/\D/g, '');
    let lead = null;
    if (body.leadId) {
      lead = currentDb.leads.find(l => l.id === body.leadId);
    }
    if (!lead && session.leadId) {
      lead = currentDb.leads.find(l => l.id === session.leadId);
    }
    if (!lead) {
      lead = currentDb.leads.find(l => l.sessionId === sessionId);
    }
    if (!lead && phoneDigits.length >= 8) {
      const targetTail = phoneDigits.slice(-8);
      lead = currentDb.leads.find(l => {
        const d = String(l.whatsapp || '').replace(/\D/g, '');
        return d.length >= 8 && d.slice(-8) === targetTail;
      });
    }

    const matchedQuiz = resolveQuizByRef(currentDb, {
      quizId: body.quizId || session.quizId,
      quizSlug: body.quizSlug || session.quizSlug,
      pageSlug: body.pageSlug || session.pageSlug
    });

    let isNewLead = false;
    if (!lead && step !== 'button_clicked' && body.name && phoneDigits.length >= 8) {
      isNewLead = true;
      lead = {
        id: `lead_${Date.now()}`,
        sessionId,
        quizId: matchedQuiz ? matchedQuiz.id : (body.quizId || null),
        quizSlug: matchedQuiz ? matchedQuiz.slug : (body.quizSlug || body.pageSlug || 'quiz'),
        name: String(body.name).trim(),
        whatsapp: String(body.whatsapp).trim(),
        phoneNormalized: normalizePhone(body.whatsapp),
        email: body.email || '',
        answers: [],
        estimatedEarnings: body.estimatedEarnings || 'Diagnóstico Concluído',
        pageSlug: body.pageSlug || body.quizSlug || 'quiz',
        reachedSteps: [...session.reachedSteps],
        timeline: [],
        lastStep: step,
        lastStepLabel: stageMeta.label,
        maxStepRank: stageMeta.rank,
        reachedSalesPage: !!session.reachedSalesPage,
        vslPlayed: !!session.vslPlayed,
        vslMaxPercent: session.vslMaxPercent || 0,
        vslMaxSeconds: session.vslMaxSeconds || 0,
        checkoutClicked: !!session.checkoutClicked,
        orderBumpSelected: !!session.orderBumpSelected,
        purchased: false,
        utm: session.utm || null,
        createdAt: now,
        updatedAt: now
      };
      currentDb.leads.unshift(lead);
      if (!currentDb.metrics) currentDb.metrics = {};
      currentDb.metrics.quizCompletions = (currentDb.metrics.quizCompletions || 0) + 1;
      if (matchedQuiz) {
        matchedQuiz.leadsCount = (matchedQuiz.leadsCount || 0) + 1;
      }
    } else if (lead && (body.isFormSubmission || step === 'lead_captured') && body.name && phoneDigits.length >= 8 && lead.sessionId !== sessionId) {
      // Fresh quiz form submission by returning phone number: promote to top with new session, quiz, timestamp, and fresh webhook!
      lead.sessionId = sessionId;
      lead.createdAt = now;
      lead.updatedAt = now;
      lead.quizId = matchedQuiz ? matchedQuiz.id : (body.quizId || lead.quizId || null);
      lead.quizSlug = matchedQuiz ? matchedQuiz.slug : (body.quizSlug || body.pageSlug || lead.quizSlug || 'quiz');
      lead.pageSlug = body.pageSlug || body.quizSlug || lead.pageSlug || 'quiz';
      lead.reachedSteps = [...session.reachedSteps];
      lead.maxStepRank = stageMeta.rank;
      lead.lastStep = step;
      lead.lastStepLabel = stageMeta.label;
      lead.aiWebhookSentAt = null;
      lead.reachedSalesPage = false;
      lead.vslPlayed = false;
      lead.checkoutClicked = false;
      if (Array.isArray(session.answers) && session.answers.length > 0) {
        lead.answers = session.answers;
      }
      const existingIdx = currentDb.leads.findIndex(x => x.id === lead.id);
      if (existingIdx > 0) {
        currentDb.leads.splice(existingIdx, 1);
        currentDb.leads.unshift(lead);
      }
    }

    if (lead) {
      session.leadId = lead.id;
      lead.sessionId = lead.sessionId || sessionId;
      if (matchedQuiz && !['sales_page_view', 'vsl_play', 'checkout_click', 'purchase_approved'].includes(step)) {
        lead.quizId = matchedQuiz.id;
        lead.quizSlug = matchedQuiz.slug;
      }
      if (body.name && String(body.name).trim().length >= 2) lead.name = String(body.name).trim();
      if (body.whatsapp && phoneDigits.length >= 8) {
        lead.whatsapp = String(body.whatsapp).trim();
        lead.phoneNormalized = normalizePhone(body.whatsapp);
      }
      if (body.email) lead.email = body.email;

      if (!Array.isArray(lead.reachedSteps)) lead.reachedSteps = [];
      for (const sKey of session.reachedSteps) {
        if (!lead.reachedSteps.includes(sKey)) lead.reachedSteps.push(sKey);
      }

      if (!Array.isArray(lead.timeline)) lead.timeline = [];
      const lastEntry = lead.timeline[lead.timeline.length - 1];
      const detailText = step === 'vsl_play'
        ? `Assistiu ${Math.max(lead.vslMaxPercent || 0, Number(body.vslPercent || 0))}%`
        : (body.detail || '');

      if (!lastEntry || lastEntry.step !== step) {
        lead.timeline.push({
          step,
          label: stageMeta.label,
          at: now,
          detail: detailText
        });
      } else if (step === 'vsl_play' && detailText) {
        lastEntry.detail = detailText;
        lastEntry.at = now;
      }

      // Record high-value behavioral milestones into timeline
      if (body.vslPaused && body.vslExitSecond !== undefined) {
        const vM = Math.floor(body.vslExitSecond / 60);
        const vS = body.vslExitSecond % 60;
        const pauseLabel = `Pausou VSL aos ${String(vM).padStart(2, '0')}:${String(vS).padStart(2, '0')} (${body.vslExitPercent || 0}%)`;
        if (!lead.timeline.some(t => t.detail === pauseLabel)) {
          lead.timeline.push({ step: 'vsl_pause', label: 'Pausa na VSL', at: now, detail: pauseLabel });
        }
      }
      if (body.detail && body.detail.startsWith('Dúvida FAQ:')) {
        const faqDetail = body.detail.replace('Dúvida FAQ:', '').trim();
        if (!lead.timeline.some(t => t.detail === faqDetail)) {
          lead.timeline.push({ step: 'faq_open', label: 'Abriu FAQ', at: now, detail: faqDetail });
        }
      }
      if (Number(body.scrollMaxPercent || 0) >= 75 && !lead.timeline.some(t => t.step === 'scroll_offer')) {
        lead.timeline.push({ step: 'scroll_offer', label: 'Rolagem na Oferta', at: now, detail: `Atingiu ${body.scrollMaxPercent}% da página (Viu preço e garantia)` });
      }

      if (stageMeta.rank >= (lead.maxStepRank || 0)) {
        lead.maxStepRank = stageMeta.rank;
        lead.lastStep = step;
        lead.lastStepLabel = stageMeta.label;
      }
      if (session.answers && session.answers.length > 0) {
        lead.answers = session.answers;
      }
      if (session.simulation) lead.simulation = session.simulation;
      if (session.profileSummary) lead.profileSummary = session.profileSummary;
      if (session.estimatedEarnings) lead.estimatedEarnings = session.estimatedEarnings;
      if (session.reachedSalesPage) lead.reachedSalesPage = true;
      if (session.vslPlayed) lead.vslPlayed = true;
      lead.vslMaxPercent = Math.max(lead.vslMaxPercent || 0, session.vslMaxPercent || 0);
      lead.vslMaxSeconds = Math.max(lead.vslMaxSeconds || 0, session.vslMaxSeconds || 0);

      // Merge granular sales page behavioral telemetry
      lead.timeOnPageSeconds = Math.max(lead.timeOnPageSeconds || 0, session.timeOnPageSeconds || 0, Number(body.timeOnPageSeconds || 0));
      lead.scrollMaxPercent = Math.max(lead.scrollMaxPercent || 0, session.scrollMaxPercent || 0, Number(body.scrollMaxPercent || 0));
      lead.sectionsViewed = Array.from(new Set([...(lead.sectionsViewed || []), ...(session.sectionsViewed || [])]));
      if (body.vslExitSecond !== undefined && body.vslExitSecond !== null) {
        lead.vslExitSecond = Number(body.vslExitSecond);
      } else if (session.vslExitSecond !== undefined) {
        lead.vslExitSecond = session.vslExitSecond;
      }
      if (body.vslExitPercent !== undefined && body.vslExitPercent !== null) {
        lead.vslExitPercent = Number(body.vslExitPercent);
      } else if (session.vslExitPercent !== undefined) {
        lead.vslExitPercent = session.vslExitPercent;
      }
      if (session.vslCompleted || body.vslCompleted) lead.vslCompleted = true;
      if (session.vslPaused || body.vslPaused) lead.vslPaused = true;
      if (session.pitchRevealed || body.pitchRevealed) lead.pitchRevealed = true;

      // Merge clicked elements
      if (session.clickedElements && session.clickedElements.length > 0) {
        const mergedLeadClicks = Array.isArray(lead.clickedElements) ? [...lead.clickedElements] : [];
        for (const clk of session.clickedElements) {
          if (!clk) continue;
          const clkLabel = typeof clk === 'string' ? clk : (clk.label || clk.action);
          if (!mergedLeadClicks.some(c => (typeof c === 'string' ? c : (c.label || c.action)) === clkLabel)) {
            mergedLeadClicks.push(typeof clk === 'string' ? { label: clk, at: now } : clk);
          }
        }
        lead.clickedElements = mergedLeadClicks.slice(-30);
      }

      // Inferred objection detection
      if (Array.isArray(lead.clickedElements)) {
        const faqClicks = lead.clickedElements
          .map(c => (typeof c === 'string' ? c : (c.label || '')))
          .filter(l => l.includes('FAQ:') || l.includes('Abriu FAQ'));
        if (faqClicks.length > 0) {
          lead.inferredObjection = faqClicks[faqClicks.length - 1].replace(/^.*FAQ:?\s*["']?/, '').replace(/["']?$/, '').trim();
        }
      }

      if (session.checkoutClicked) {
        lead.checkoutClicked = true;
        lead.orderBumpSelected = !!session.orderBumpSelected;
      }
      lead.updatedAt = now;
    }

    const aiCfg = getAiTrackingConfig(currentDb);
    let immediateEvent = null;
    if (lead && aiCfg.enabled) {
      if ((isNewLead || !lead.aiWebhookSentAt) && aiCfg.sendOnLeadCapture) {
        immediateEvent = 'lead_captured';
      } else if (step === 'checkout_click' && aiCfg.sendOnCheckoutClick && !lead.checkoutWebhookSent) {
        lead.checkoutWebhookSent = true;
        immediateEvent = 'checkout_clicked';
      }
    }

    if (immediateEvent && lead) {
      // Dispara evento na Meta Conversions API (Server-Side) usando o Pixel e Token PRÓPRIO daquele Quiz!
      if (immediateEvent === 'lead_captured') {
        const clientIp = req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : (req.socket?.remoteAddress || '');
        sendMetaConversionsApi('Lead', 'https://relacionamento.187.127.28.82.nip.io/quiz', {
          client_ip_address: clientIp,
          client_user_agent: req.headers['user-agent'] || '',
          phone: lead.whatsapp,
          name: lead.name
        }, { content_name: matchedQuiz ? matchedQuiz.name : 'Cadastro Quiz', currency: 'BRL' }, null, matchedQuiz || { quizId: lead.quizId, quizSlug: lead.quizSlug }).catch(() => {});
      } else if (immediateEvent === 'checkout_clicked') {
        const clientIp = req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : (req.socket?.remoteAddress || '');
        sendMetaConversionsApi('InitiateCheckout', 'https://relacionamento.187.127.28.82.nip.io/', {
          client_ip_address: clientIp,
          client_user_agent: req.headers['user-agent'] || '',
          phone: lead.whatsapp,
          name: lead.name
        }, { content_name: 'Compra Iniciada', value: 197, currency: 'BRL' }, null, null).catch(() => {});
      }

      const aiPayload = buildAiLeadPayload(lead, immediateEvent, currentDb);
      lead.aiWebhookSentAt = now;
      lead.aiWebhookEvent = immediateEvent;
      if (!currentDb.webhooks) currentDb.webhooks = { inboundSecret: 'appmake_secret_2026', outboundWebhooks: [], logs: [] };
      if (!currentDb.webhooks.logs) currentDb.webhooks.logs = [];
      currentDb.webhooks.logs.unshift({
        id: `ai_${Date.now()}`,
        receivedAt: now,
        event: `outbound:${immediateEvent}`,
        sender: 'appmake_ai_tracker',
        payload: { nome: aiPayload.nome, whatsapp: aiPayload.whatsapp, tag_fluxo: aiPayload.tag_fluxo, ultima_etapa: aiPayload.ultima_etapa_label }
      });
      if (currentDb.webhooks.logs.length > 50) currentDb.webhooks.logs.pop();
      db.writeDb(currentDb);
      triggerOutboundWebhooks(immediateEvent, aiPayload);
    } else {
      db.writeDb(currentDb);
    }

    if (lead && lead.whatsapp && !lead.purchased) {
      scheduleLeadAbandonCheck(lead.id);
    }

    return res.json({
      success: true,
      sessionId,
      leadId: lead ? lead.id : null
    });
  } catch (err) {
    console.error('Funnel track error:', err);
    return res.status(500).json({ success: false, message: 'Erro ao rastrear funil.' });
  }
});

// ==================== QUIZ SUBMISSION (PUBLIC) ====================
router.post('/quiz/submit', async (req, res) => {
  try {
    const { sessionId, name, whatsapp, email, answers, simulation, profileSummary, estimatedEarnings, pageSlug } = req.body;
    const currentDb = db.readDb();
    if (!currentDb.leads) currentDb.leads = [];

    const phoneDigits = String(whatsapp || '').replace(/\D/g, '');
    const targetTail = phoneDigits.length >= 8 ? phoneDigits.slice(-8) : '';
    let lead = null;
    if (sessionId) lead = currentDb.leads.find(l => l.sessionId === sessionId);
    if (!lead && targetTail) {
      lead = currentDb.leads.find(l => {
        const d = String(l.whatsapp || '').replace(/\D/g, '');
        return d.length >= 8 && d.slice(-8) === targetTail;
      });
    }

    const now = new Date().toISOString();
    if (lead) {
      if (name) lead.name = name;
      if (whatsapp) {
        lead.whatsapp = whatsapp;
        lead.phoneNormalized = normalizePhone(whatsapp);
      }
      if (email) lead.email = email;
      if (Array.isArray(answers) && answers.length > 0) lead.answers = answers;
      if (simulation) lead.simulation = simulation;
      if (profileSummary) lead.profileSummary = profileSummary;
      if (estimatedEarnings) lead.estimatedEarnings = estimatedEarnings;
      lead.updatedAt = now;
    } else {
      lead = {
        id: `lead_${Date.now()}`,
        sessionId: sessionId || null,
        name: name || 'Sem nome',
        whatsapp: whatsapp || '',
        phoneNormalized: normalizePhone(whatsapp),
        email: email || '',
        answers: answers || [],
        simulation: simulation || null,
        profileSummary: profileSummary || '',
        estimatedEarnings: estimatedEarnings || 'Perfil Dono de App (MRR)',
        pageSlug: pageSlug || 'quiz',
        reachedSteps: ['quiz_open', 'lead_captured'],
        timeline: [{ step: 'lead_captured', label: 'Deixou WhatsApp (Lead)', at: now, detail: '' }],
        lastStep: 'lead_captured',
        lastStepLabel: 'Deixou WhatsApp (Lead)',
        maxStepRank: 3,
        createdAt: now,
        updatedAt: now
      };
      currentDb.leads.unshift(lead);
      if (!currentDb.metrics) currentDb.metrics = {};
      currentDb.metrics.quizCompletions = (currentDb.metrics.quizCompletions || 0) + 1;
      if (currentDb.quizzes && currentDb.quizzes.length > 0) {
        currentDb.quizzes[0].leadsCount = (currentDb.quizzes[0].leadsCount || 0) + 1;
      }
    }

    db.writeDb(currentDb);

    const aiCfg = getAiTrackingConfig(currentDb);
    if (aiCfg.enabled && aiCfg.sendOnLeadCapture) {
      const eventName = 'lead_captured';
      const payload = buildAiLeadPayload(lead, eventName, currentDb);
      lead.aiWebhookSentAt = now;
      lead.aiWebhookEvent = eventName;
      if (!currentDb.webhooks) currentDb.webhooks = { inboundSecret: 'appmake_secret_2026', outboundWebhooks: [], logs: [] };
      if (!currentDb.webhooks.logs) currentDb.webhooks.logs = [];
      currentDb.webhooks.logs.unshift({
        id: `ai_${Date.now()}`,
        receivedAt: now,
        event: `outbound:${eventName}`,
        sender: 'appmake_ai_tracker',
        payload: { nome: payload.nome, whatsapp: payload.whatsapp, tag_fluxo: payload.tag_fluxo, ultima_etapa: payload.ultima_etapa_label }
      });
      if (currentDb.webhooks.logs.length > 50) currentDb.webhooks.logs.pop();
      db.writeDb(currentDb);
      triggerOutboundWebhooks(eventName, payload);
    }
    if (lead.whatsapp && !lead.purchased) {
      scheduleLeadAbandonCheck(lead.id);
    }

    return res.json({
      success: true,
      message: 'Diagnóstico e simulação concluídos!',
      leadId: lead.id
    });
  } catch (err) {
    console.error('Quiz submit error:', err);
    return res.status(500).json({ success: false, message: 'Erro ao processar quiz.' });
  }
});

// ==================== ADMIN ALL DATA ====================
router.get('/admin/all-data', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  res.json(currentDb);
});

router.post('/admin/settings', requireAdmin, (req, res) => {
  const pageId = req.body.pageId;
  const settingsData = req.body.settings || req.body;

  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) {
      page.settings = { ...page.settings, ...settingsData };
      const updated = db.updatePage(pageId, { settings: page.settings });
      return res.json({ success: true, message: 'Configurações da página salvas com sucesso!', settings: updated.settings });
    }
  }

  const currentDb = db.readDb();
  currentDb.settings = { ...currentDb.settings, ...settingsData };
  if (currentDb.pages && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    homePage.settings = { ...(homePage.settings || {}), ...settingsData };
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Configurações da página salvas com sucesso!', settings: currentDb.settings });
});

// VSL Configuration
router.post('/admin/vsl', requireAdmin, (req, res) => {
  const pageId = req.body.pageId;
  const vslData = req.body.vsl || req.body;

  if (vslData.youtubeUrl) {
    const match = vslData.youtubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    if (match && match[1]) {
      vslData.youtubeId = match[1];
    }
  }
  if (vslData.mobileYoutubeUrl) {
    const matchM = vslData.mobileYoutubeUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
    if (matchM && matchM[1]) {
      vslData.mobileYoutubeId = matchM[1];
    }
  }

  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) {
      page.vsl = { ...page.vsl, ...vslData };
      const updated = db.updatePage(pageId, { vsl: page.vsl });
      return res.json({ success: true, message: 'Configurações de VSL salvas!', vsl: updated.vsl });
    }
  }

  const currentDb = db.readDb();
  currentDb.vsl = { ...currentDb.vsl, ...vslData };
  if (currentDb.pages && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    homePage.vsl = { ...(homePage.vsl || {}), ...vslData };
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Configurações de VSL salvas!', vsl: currentDb.vsl });
});

// Save Captured Frame as VSL Poster/Cover
router.post('/admin/vsl/save-frame', requireAdmin, (req, res) => {
  const { imageBase64, pageId } = req.body;
  if (!imageBase64) {
    return res.status(400).json({ success: false, message: 'Nenhuma imagem enviada.' });
  }

  try {
    const matches = imageBase64.match(/^data:image\/([A-Za-z-+\/]+);base64,(.+)$/);
    if (!matches || matches.length !== 3) {
      return res.status(400).json({ success: false, message: 'Formato de imagem inválido.' });
    }
    const ext = matches[1].includes('png') ? 'png' : 'jpg';
    const buffer = Buffer.from(matches[2], 'base64');
    const folder = path.join(__dirname, '../public/uploads/images');
    if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });

    const filename = `vsl-poster-${Date.now()}.${ext}`;
    const fullImgPath = path.join(folder, filename);
    fs.writeFileSync(fullImgPath, buffer);

    const relativeUrl = `/uploads/images/${filename}`;
    db.saveMediaToPg(relativeUrl, fullImgPath).catch(() => {});

    // Update DB vsl posterImage
    if (pageId) {
      const page = db.getPageById(pageId);
      if (page) {
        page.vsl = page.vsl || {};
        page.vsl.posterImage = relativeUrl;
        db.updatePage(pageId, { vsl: page.vsl });
        return res.json({
          success: true,
          url: relativeUrl,
          message: 'Trecho do vídeo salvo como capa com sucesso!'
        });
      }
    }
    const currentDb = db.readDb();
    currentDb.vsl = currentDb.vsl || {};
    currentDb.vsl.posterImage = relativeUrl;
    if (currentDb.pages && currentDb.pages.length > 0) {
      const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
      homePage.vsl = homePage.vsl || {};
      homePage.vsl.posterImage = relativeUrl;
    }
    db.writeDb(currentDb);

    return res.json({
      success: true,
      url: relativeUrl,
      message: 'Trecho do vídeo salvo como capa com sucesso!'
    });
  } catch (err) {
    console.error('Erro ao salvar frame como capa:', err);
    return res.status(500).json({ success: false, message: 'Erro ao salvar capa do vídeo: ' + err.message });
  }
});

// Plans Management
router.get('/admin/plans', requireAdmin, (req, res) => {
  const pageId = req.query.pageId;
  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) return res.json(page.plans || []);
  }
  const currentDb = db.readDb();
  res.json(currentDb.plans || []);
});

router.post('/admin/plans', requireAdmin, (req, res) => {
  const pageId = req.body.pageId;
  const rawPlan = req.body.plan || req.body;
  const planData = { ...rawPlan };
  delete planData.pageId;
  delete planData.plan;

  if (!planData.id) {
    planData.id = `plan_${Date.now()}`;
  }

  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) {
      if (!page.plans) page.plans = [];
      const idx = page.plans.findIndex(p => p.id === planData.id);
      if (idx >= 0) page.plans[idx] = { ...page.plans[idx], ...planData };
      else page.plans.push(planData);
      const updated = db.updatePage(pageId, { plans: page.plans });
      return res.json({ success: true, message: 'Plano salvo com sucesso!', plans: updated.plans });
    }
  }

  const currentDb = db.readDb();
  if (!currentDb.plans) currentDb.plans = [];
  const existingIndex = currentDb.plans.findIndex(p => p.id === planData.id);
  if (existingIndex >= 0) {
    currentDb.plans[existingIndex] = { ...currentDb.plans[existingIndex], ...planData };
  } else {
    currentDb.plans.push(planData);
  }

  if (currentDb.pages && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    if (!homePage.plans) homePage.plans = [];
    const hIdx = homePage.plans.findIndex(p => p.id === planData.id);
    if (hIdx >= 0) homePage.plans[hIdx] = { ...homePage.plans[hIdx], ...planData };
    else homePage.plans.push(planData);
  }

  db.writeDb(currentDb);
  res.json({ success: true, message: 'Plano salvo com sucesso!', plans: currentDb.plans });
});

router.post('/admin/plans/batch-save', requireAdmin, (req, res) => {
  const { pageId, plans } = req.body;
  if (!Array.isArray(plans)) {
    return res.status(400).json({ success: false, message: 'Array de planos inválido.' });
  }

  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) {
      const updated = db.updatePage(pageId, { plans });
      return res.json({ success: true, message: 'Planos atualizados com sucesso!', plans: updated.plans });
    }
  }

  const currentDb = db.readDb();
  currentDb.plans = plans;
  if (currentDb.pages && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    homePage.plans = plans;
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Planos atualizados com sucesso!', plans: currentDb.plans });
});

router.delete('/admin/plans/:id', requireAdmin, (req, res) => {
  const pageId = req.query.pageId;

  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) {
      const filtered = (page.plans || []).filter(p => p.id !== req.params.id);
      const updated = db.updatePage(pageId, { plans: filtered });
      return res.json({ success: true, message: 'Plano removido com sucesso!', plans: updated.plans });
    }
  }

  const currentDb = db.readDb();
  currentDb.plans = (currentDb.plans || []).filter(p => p.id !== req.params.id);
  if (currentDb.pages && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    homePage.plans = (homePage.plans || []).filter(p => p.id !== req.params.id);
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Plano removido com sucesso!', plans: currentDb.plans });
});

// Order Bump
router.post('/admin/order-bump', requireAdmin, (req, res) => {
  const pageId = req.body.pageId;
  const rawData = req.body.orderBump || req.body;
  const bumpData = { ...rawData };
  delete bumpData.pageId;
  delete bumpData.orderBump;

  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) {
      const updatedBump = { ...(page.orderBump || {}), ...bumpData };
      delete updatedBump.orderBump;
      const updated = db.updatePage(pageId, { orderBump: updatedBump });
      return res.json({ success: true, message: 'Order bump atualizado com sucesso!', orderBump: updated.orderBump });
    }
  }

  const currentDb = db.readDb();
  currentDb.orderBump = { ...(currentDb.orderBump || {}), ...bumpData };
  delete currentDb.orderBump.orderBump;
  if (currentDb.pages && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    homePage.orderBump = { ...(homePage.orderBump || {}), ...bumpData };
    delete homePage.orderBump.orderBump;
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Order bump atualizado com sucesso!', orderBump: currentDb.orderBump });
});

// Sections & Copy
router.post('/admin/sections', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  currentDb.sections = { ...currentDb.sections, ...req.body };
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Seções atualizadas com sucesso!' });
});

// FAQ
router.post('/admin/faq', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  currentDb.faq = req.body.faq || [];
  db.writeDb(currentDb);
  res.json({ success: true, message: 'FAQ atualizado com sucesso!' });
});

// Leads
router.get('/admin/leads', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  res.json(currentDb.leads || []);
});

router.delete('/admin/leads/:id', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  currentDb.leads = (currentDb.leads || []).filter(l => l.id !== req.params.id);
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Lead removido com sucesso!' });
});

router.get('/admin/leads/export-csv', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  const leads = currentDb.leads || [];

  let csv = 'Data,Nome,WhatsApp,Email,Ultima Etapa,Chegou Pagina Vendas,VSL %,Clicou Checkout,Comprou,Simulacao,Projecao,Respostas Quiz\n';
  leads.forEach(l => {
    const date = new Date(l.createdAt).toLocaleString('pt-BR');
    const answersStr = (l.answers || []).map(a => `${a.question}: ${a.selected}`).join(' | ');
    const sim = l.simulation || {};
    const simStr = sim.students ? `${sim.students} alunos x R$ ${sim.price}/mes = R$ ${Math.round(sim.monthlyRevenue || 0)}/mes` : '';
    const lastStage = l.lastStepLabel || getStageMeta(l.lastStep || 'lead_captured').label;
    csv += `"${date}","${(l.name || '').replace(/"/g, '""')}","${l.whatsapp || ''}","${l.email || ''}","${lastStage}","${l.reachedSalesPage ? 'Sim' : 'Nao'}","${l.vslMaxPercent || 0}%","${l.checkoutClicked ? 'Sim' : 'Nao'}","${l.purchased ? 'Sim' : 'Nao'}","${simStr}","${(l.estimatedEarnings || '').replace(/"/g, '""')}","${answersStr.replace(/"/g, '""')}"\n`;
  });

  res.header('Content-Type', 'text/csv; charset=utf-8');
  res.attachment(`leads_appmake_${Date.now()}.csv`);
  res.send('\uFEFF' + csv);
});

// Funnel Analytics (Chart & Drop-off Analysis)
router.get('/admin/funnel-analytics', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  const daysParam = req.query.days || 'all';
  let cutoffMs = 0;
  if (daysParam !== 'all') {
    const daysNum = parseInt(daysParam, 10);
    if (!isNaN(daysNum) && daysNum > 0) {
      cutoffMs = Date.now() - daysNum * 24 * 60 * 60 * 1000;
    }
  }

  const sessions = [...(currentDb.funnelSessions || [])];
  const sessionIdsSeen = new Set(sessions.map(s => s.sessionId).filter(Boolean));
  const leadIdsSeen = new Set(sessions.map(s => s.leadId).filter(Boolean));

  // Include legacy leads without an explicit funnelSession record so historical leads also reflect in analytics
  for (const l of (currentDb.leads || [])) {
    if (l.sessionId && sessionIdsSeen.has(l.sessionId)) continue;
    if (l.id && leadIdsSeen.has(l.id)) continue;
    const steps = Array.isArray(l.reachedSteps) && l.reachedSteps.length > 0
      ? [...l.reachedSteps]
      : ['quiz_open', 'lead_captured'];
    if (l.purchased && !steps.includes('purchase_approved')) steps.push('purchase_approved');
    if (l.checkoutClicked && !steps.includes('checkout_click')) steps.push('checkout_click');
    if (l.vslPlayed && !steps.includes('vsl_play')) steps.push('vsl_play');
    if (l.reachedSalesPage && !steps.includes('sales_page_view')) steps.push('sales_page_view');
    sessions.push({
      sessionId: l.sessionId || `legacy_${l.id}`,
      leadId: l.id,
      reachedSteps: steps,
      answers: l.answers || [],
      reachedSalesPage: !!l.reachedSalesPage,
      vslPlayed: !!l.vslPlayed,
      checkoutClicked: !!l.checkoutClicked,
      purchased: !!l.purchased || l.estimatedEarnings === 'COMPRA APROVADA',
      createdAt: l.createdAt
    });
  }

  const filtered = cutoffMs > 0
    ? sessions.filter(s => new Date(s.createdAt || 0).getTime() >= cutoffMs)
    : sessions;

  const coreStages = FUNNEL_STAGES.filter(s => s.key !== 'quiz_capture');
  const stageCounts = {};
  for (const st of coreStages) stageCounts[st.key] = 0;

  for (const s of filtered) {
    const steps = new Set(s.reachedSteps || []);
    if (s.leadId) steps.add('lead_captured');
    if (s.reachedSalesPage) steps.add('sales_page_view');
    if (s.vslPlayed) steps.add('vsl_play');
    if (s.checkoutClicked) steps.add('checkout_click');
    if (s.purchased) steps.add('purchase_approved');

    // Only count quiz_open if the session actually entered the quiz (not direct visits to / without quiz)
    const hasQuizStep = ['quiz_open', 'quiz_capture', 'lead_captured', 'quiz_q1', 'quiz_q2', 'quiz_q3', 'quiz_q4', 'quiz_q5', 'quiz_simulator', 'quiz_result'].some(k => steps.has(k));
    if (hasQuizStep) steps.add('quiz_open');

    for (const st of coreStages) {
      if (steps.has(st.key)) stageCounts[st.key]++;
    }
  }

  const baseTotal = Math.max(stageCounts.quiz_open || 0, filtered.length, 1);
  let prevCount = null;
  let biggestDropOff = null;

  const stages = coreStages.map(st => {
    const count = stageCounts[st.key] || 0;
    const percentOfStart = Math.round((count / baseTotal) * 100);
    let conversionFromPrev = 100;
    let dropOffCount = 0;
    let dropOffPercent = 0;
    if (prevCount !== null && prevCount > 0) {
      conversionFromPrev = Math.min(100, Math.round((count / prevCount) * 100));
      dropOffCount = Math.max(0, prevCount - count);
      dropOffPercent = Math.max(0, Math.round((dropOffCount / prevCount) * 100));
      if (!biggestDropOff || dropOffCount > biggestDropOff.dropOffCount) {
        biggestDropOff = {
          fromLabel: biggestDropOff ? biggestDropOff.fromLabel : '',
          stageKey: st.key,
          stageLabel: st.label,
          dropOffCount,
          dropOffPercent
        };
      }
    }
    if (count > 0 || prevCount === null) {
      prevCount = count;
    }
    return {
      key: st.key,
      label: st.label,
      rank: st.rank,
      count,
      percentOfStart,
      conversionFromPrev,
      dropOffCount,
      dropOffPercent
    };
  });

  // Compute biggest drop between adjacent non-zero stages with clear stage label
  biggestDropOff = null;
  for (let i = 1; i < stages.length; i++) {
    const prev = stages[i - 1];
    const curr = stages[i];
    if (prev.count > 0) {
      const drop = Math.max(0, prev.count - curr.count);
      const dropPct = Math.round((drop / prev.count) * 100);
      if (drop > 0 && (!biggestDropOff || drop > biggestDropOff.dropOffCount)) {
        biggestDropOff = {
          fromLabel: prev.label,
          toLabel: curr.label,
          dropOffCount: drop,
          dropOffPercent: dropPct
        };
      }
    }
  }

  // Answer breakdown across sessions & leads
  const answerMap = new Map();
  for (const s of filtered) {
    for (const a of (s.answers || [])) {
      if (!a || !a.question || !a.selected) continue;
      if (a.question === 'Origem') continue;
      const qKey = a.step || a.question;
      if (!answerMap.has(qKey)) {
        answerMap.set(qKey, { step: a.step || '', question: a.question, total: 0, options: new Map() });
      }
      const qObj = answerMap.get(qKey);
      qObj.total++;
      qObj.options.set(a.selected, (qObj.options.get(a.selected) || 0) + 1);
    }
  }

  const answerBreakdown = Array.from(answerMap.values()).map(q => ({
    step: q.step,
    question: q.question,
    total: q.total,
    options: Array.from(q.options.entries())
      .map(([text, count]) => ({ text, count, percent: Math.round((count / q.total) * 100) }))
      .sort((a, b) => b.count - a.count)
  }));

  res.json({
    days: daysParam,
    totals: {
      sessions: filtered.length,
      quizStarts: stageCounts.quiz_open || 0,
      leads: stageCounts.lead_captured || 0,
      reachedSalesPage: stageCounts.sales_page_view || 0,
      vslPlayed: stageCounts.vsl_play || 0,
      checkoutClicked: stageCounts.checkout_click || 0,
      purchased: stageCounts.purchase_approved || 0
    },
    biggestDropOff,
    stages,
    answerBreakdown
  });
});

// Manual AI Webhook Dispatch for a specific Lead
router.post('/admin/leads/:id/send-ai-webhook', requireAdmin, async (req, res) => {
  const currentDb = db.readDb();
  const lead = (currentDb.leads || []).find(l => l.id === req.params.id);
  if (!lead) {
    return res.status(404).json({ success: false, message: 'Lead não encontrado.' });
  }

  const payload = buildAiLeadPayload(lead, 'manual_ai_dispatch', currentDb);
  const outbound = (currentDb.webhooks && currentDb.webhooks.outboundWebhooks) || [];
  const activeHooks = outbound.filter(h => h && h.url);

  let hookResults = [];
  if (activeHooks.length > 0) {
    hookResults = await triggerOutboundWebhooks('manual_ai_dispatch', payload);
    lead.aiWebhookSentAt = new Date().toISOString();
    lead.aiWebhookEvent = 'manual_ai_dispatch';
    const allSuccessful = hookResults.every(r => r.success);

    if (!currentDb.webhooks.logs) currentDb.webhooks.logs = [];
    currentDb.webhooks.logs.unshift({
      id: `ai_${Date.now()}`,
      receivedAt: new Date().toISOString(),
      event: 'outbound:manual_ai_dispatch',
      sender: 'admin_manual',
      success: allSuccessful,
      results: hookResults,
      payload: {
        nome: payload.nome,
        phone: payload.phone,
        whatsapp: payload.whatsapp,
        tag_fluxo: payload.tag_fluxo,
        status: allSuccessful ? 'entregue' : 'erro_no_destino'
      }
    });
    if (currentDb.webhooks.logs.length > 50) currentDb.webhooks.logs.pop();
    db.writeDb(currentDb);
  }

  const failedHook = hookResults.find(r => !r.success);
  res.json({
    success: !failedHook,
    webhooksCount: activeHooks.length,
    results: hookResults,
    message: activeHooks.length > 0
      ? (failedHook
          ? `O webhook respondeu com erro HTTP ${failedHook.status}: ${typeof failedHook.response === 'object' ? JSON.stringify(failedHook.response) : failedHook.response || failedHook.error}`
          : `Dossiê entregue com sucesso para ${activeHooks.length} webhook(s) de IA! (HTTP 200 OK)`)
      : 'Nenhum webhook de saída cadastrado ainda. Confira abaixo o dossiê pronto para copiar.',
    payload
  });
});

// Pixels

// Endpoint público para frontend disparar eventos Meta CAPI (Server-Side)
router.post('/meta-conversions', async (req, res) => {
  try {
    const { eventName, eventSourceUrl, userData, customData, pixelId, quizId, quizSlug } = req.body;
    if (!eventName) {
      return res.status(400).json({ success: false, message: 'eventName é obrigatório' });
    }

    const clientIp = req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : (req.socket?.remoteAddress || '');
    const clientUserAgent = req.headers['user-agent'] || '';

    const enrichedUserData = {
      client_ip_address: clientIp,
      client_user_agent: clientUserAgent,
      ...(userData || {})
    };

    const qRef = (quizId || quizSlug) ? { quizId, quizSlug } : null;
    const result = await sendMetaConversionsApi(eventName, eventSourceUrl, enrichedUserData, customData, pixelId, qRef);
    return res.json({ success: true, metaResult: result });
  } catch (err) {
    console.error('Erro /api/meta-conversions:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Endpoint administrativo para testar o token da Meta CAPI
router.post('/test-meta-capi', requireAdmin, async (req, res) => {
  try {
    const { pixelId, accessToken, testEventCode } = req.body;
    const currentDb = db.readDb();
    const effectivePixelId = (pixelId && pixelId.trim()) || currentDb.pixels?.quizFacebookPixelId || currentDb.pixels?.facebookPixelId;
    const effectiveToken = (accessToken && accessToken.trim()) || currentDb.pixels?.metaAccessToken || currentDb.pixels?.facebookApiToken;
    const effectiveTestCode = (testEventCode !== undefined ? testEventCode.trim() : '') || currentDb.pixels?.metaTestEventCode || '';

    if (!effectivePixelId) {
      return res.status(400).json({ success: false, message: 'Meta Pixel ID não informado nem configurado.' });
    }
    if (!effectiveToken) {
      return res.status(400).json({ success: false, message: 'Token de Acesso da Meta (CAPI) não informado nem configurado.' });
    }

    const clientIp = req.headers['x-forwarded-for'] ? req.headers['x-forwarded-for'].split(',')[0].trim() : req.socket?.remoteAddress;
    const clientUserAgent = req.headers['user-agent'] || '';

    const payload = {
      data: [
        {
          event_name: 'TestEvent_AppMake',
          event_time: Math.floor(Date.now() / 1000),
          event_source_url: 'https://appmake.online/adm',
          action_source: 'website',
          user_data: {
            client_ip_address: clientIp,
            client_user_agent: clientUserAgent
          },
          custom_data: {
            teste: 'Verificação de conexão da API de Conversões da Meta no AppMake',
            status: 'sucesso'
          }
        }
      ]
    };

    if (effectiveTestCode) {
      payload.test_event_code = effectiveTestCode;
    }

    const metaUrl = 'https://graph.facebook.com/v19.0/' + encodeURIComponent(effectivePixelId) + '/events?access_token=' + encodeURIComponent(effectiveToken);
    const response = await fetch(metaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (response.ok) {
      return res.json({
        success: true,
        message: 'Conexão com a API de Conversões da Meta estabelecida com sucesso! Evento de teste aceito.',
        events_received: data.events_received || 1,
        fbtrace_id: data.fbtrace_id
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'A Meta retornou erro: ' + ((data.error && data.error.message) || JSON.stringify(data)),
        metaError: data.error
      });
    }
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Erro ao testar Meta CAPI: ' + err.message });
  }
});

router.get('/admin/pixels', requireAdmin, (req, res) => {
  const pageId = req.query.pageId;
  if (pageId) {
    const page = db.getPageById(pageId);
    if (page) return res.json(page.pixels || {});
  }
  const currentDb = db.readDb();
  res.json(currentDb.pixels || {});
});

router.post('/admin/pixels', requireAdmin, (req, res) => {
  const { pageId, ...pixelData } = req.body;
  const currentDb = db.readDb();
  if (!currentDb.pixels) currentDb.pixels = {};

  // Se quizFacebookPixelId foi enviado na aba global, guarda apenas nos pixels globais sem sobrescrever quizzes independentes!
  if (pixelData.quizFacebookPixelId !== undefined) {
    currentDb.pixels.quizFacebookPixelId = pixelData.quizFacebookPixelId;
  }

  // Sincroniza Eventos Globais da Página de Vendas
  if (pixelData.quizCtaEvent !== undefined) {
    currentDb.pixels.quizCtaEvent = pixelData.quizCtaEvent;
  }
  if (pixelData.salesCheckoutEvent !== undefined) {
    currentDb.pixels.salesCheckoutEvent = pixelData.salesCheckoutEvent;
  }
  if (pixelData.quizCaptureEvent !== undefined) {
    currentDb.pixels.quizCaptureEvent = pixelData.quizCaptureEvent;
  }

  // Sincroniza Token da API de Conversões da Meta (CAPI) da Página (sem sobrescrever o token próprio de cada Quiz!)
  if (pixelData.metaAccessToken !== undefined || pixelData.facebookApiToken !== undefined) {
    const token = (pixelData.metaAccessToken !== undefined ? pixelData.metaAccessToken : pixelData.facebookApiToken) || '';
    currentDb.pixels.metaAccessToken = token;
    currentDb.pixels.facebookApiToken = token;
  }
  if (pixelData.metaTestEventCode !== undefined) {
    currentDb.pixels.metaTestEventCode = pixelData.metaTestEventCode;
  }

  if (pageId && Array.isArray(currentDb.pages)) {
    const idx = currentDb.pages.findIndex(p => p.id === pageId);
    if (idx >= 0) {
      currentDb.pages[idx].pixels = { ...(currentDb.pages[idx].pixels || {}), ...pixelData };
      if (currentDb.pages[idx].isHome || currentDb.pages[idx].id === 'page_home' || idx === 0) {
        currentDb.pixels = { ...currentDb.pixels, ...currentDb.pages[idx].pixels };
      }
      db.writeDb(currentDb);
      return res.json({ success: true, message: 'Pixels salvos para esta página!', pixels: currentDb.pages[idx].pixels });
    }
  }

  currentDb.pixels = { ...currentDb.pixels, ...pixelData };
  if (Array.isArray(currentDb.pages) && currentDb.pages.length > 0) {
    const homePage = currentDb.pages.find(p => p.isHome) || currentDb.pages[0];
    homePage.pixels = { ...(homePage.pixels || {}), ...pixelData };
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Pixels e códigos de rastreamento salvos!', pixels: currentDb.pixels });
});

// Webhooks
router.get('/admin/webhooks', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  res.json({
    inboundUrl: `/api/webhooks/checkout`,
    inboundSecret: currentDb.webhooks.inboundSecret,
    outboundWebhooks: currentDb.webhooks.outboundWebhooks || [],
    aiTrackingConfig: getAiTrackingConfig(currentDb),
    logs: currentDb.webhooks.logs || []
  });
});

router.post('/admin/webhooks', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  if (!currentDb.webhooks) currentDb.webhooks = { inboundSecret: 'appmake_secret_2026', outboundWebhooks: [], logs: [] };
  currentDb.webhooks.outboundWebhooks = req.body.outboundWebhooks || [];
  if (req.body.inboundSecret) {
    currentDb.webhooks.inboundSecret = req.body.inboundSecret;
  }
  if (req.body.aiTrackingConfig && typeof req.body.aiTrackingConfig === 'object') {
    currentDb.webhooks.aiTrackingConfig = {
      ...getAiTrackingConfig(currentDb),
      ...req.body.aiTrackingConfig
    };
  }
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Configurações de webhooks e IA salvas com sucesso!' });
});

router.post('/admin/webhooks/test', requireAdmin, async (req, res) => {
  const { url } = req.body;
  if (!url) return res.status(400).json({ success: false, message: 'URL obrigatória.' });

  try {
    const currentDb = db.readDb();
    const sampleLead = {
      id: 'lead_teste_ia',
      sessionId: 'sess_teste_ia',
      name: 'Teste de Lead AppMake',
      whatsapp: '(11) 99999-9999',
      email: 'teste@appmake.online',
      pageSlug: 'quiz',
      lastStep: 'vsl_play',
      reachedSteps: ['quiz_open', 'lead_captured', 'quiz_q1', 'quiz_q2', 'quiz_q3', 'quiz_q4', 'quiz_simulator', 'quiz_result', 'sales_page_view', 'vsl_play'],
      reachedSalesPage: true,
      vslPlayed: true,
      vslMaxPercent: 55,
      vslMaxSeconds: 98,
      checkoutClicked: false,
      purchased: false,
      answers: [
        { step: 'q1', question: 'Você já vende pela internet?', selected: 'Já vendo, mas ainda pouco' },
        { step: 'q3', question: 'Qual é seu maior objetivo com o Fit App?', selected: 'Ter uma renda extra todo mês' }
      ],
      simulation: { students: 50, price: 47, churn: 5, newPerMonth: 18, monthlyRevenue: 2350, yearlyNetProfit: 27756 },
      estimatedEarnings: 'R$ 2.350/mês (50 alunos × R$ 47)'
    };
    const testPayload = buildAiLeadPayload(sampleLead, 'test_ping', currentDb);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-AppMake-Event': 'test_ping',
        'X-AppMake-Timestamp': new Date().toISOString()
      },
      body: JSON.stringify({
        event: 'test_ping',
        timestamp: new Date().toISOString(),
        ...testPayload,
        data: testPayload
      })
    });

    return res.json({
      success: true,
      message: `Webhook disparado! Status da resposta: ${response.status}`
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: `Falha ao testar webhook: ${err.message}` });
  }
});

router.delete('/admin/webhooks/logs', requireAdmin, (req, res) => {
  const currentDb = db.readDb();
  currentDb.webhooks.logs = [];
  db.writeDb(currentDb);
  res.json({ success: true, message: 'Logs de webhooks limpos.' });
});

// Inbound Webhook Receiver
router.post('/webhooks/checkout', (req, res) => {
  const currentDb = db.readDb();
  const payload = req.body;
  const headers = req.headers;

  const logEntry = {
    id: `hook_${Date.now()}`,
    receivedAt: new Date().toISOString(),
    event: payload.event || payload.status || 'unknown',
    sender: headers['user-agent'] || 'webhook_caller',
    payload: payload
  };

  if (!currentDb.webhooks.logs) currentDb.webhooks.logs = [];
  currentDb.webhooks.logs.unshift(logEntry);
  if (currentDb.webhooks.logs.length > 50) currentDb.webhooks.logs.pop();

  if (payload.status === 'paid' || payload.order_status === 'paid' || payload.event === 'order_approved') {
    const customer = payload.Customer || payload.customer || {};
    const cPhone = String(customer.mobile || customer.phone || '').replace(/\D/g, '');
    const cEmail = String(customer.email || '').trim().toLowerCase();
    if (!currentDb.leads) currentDb.leads = [];

    let existingLead = null;
    if (cPhone.length >= 8) {
      const tail = cPhone.slice(-8);
      existingLead = currentDb.leads.find(l => {
        const d = String(l.whatsapp || '').replace(/\D/g, '');
        return d.length >= 8 && d.slice(-8) === tail;
      });
    }
    if (!existingLead && cEmail) {
      existingLead = currentDb.leads.find(l => (l.email || '').trim().toLowerCase() === cEmail);
    }

    const now = new Date().toISOString();
    let targetLead = existingLead;
    if (existingLead) {
      existingLead.purchased = true;
      existingLead.estimatedEarnings = 'COMPRA APROVADA';
      existingLead.lastStep = 'purchase_approved';
      existingLead.lastStepLabel = 'Compra Aprovada';
      existingLead.maxStepRank = 13;
      if (!Array.isArray(existingLead.reachedSteps)) existingLead.reachedSteps = [];
      if (!existingLead.reachedSteps.includes('purchase_approved')) existingLead.reachedSteps.push('purchase_approved');
      if (!Array.isArray(existingLead.timeline)) existingLead.timeline = [];
      existingLead.timeline.push({ step: 'purchase_approved', label: 'Compra Aprovada', at: now, detail: 'Pagamento confirmado' });
      existingLead.updatedAt = now;
      if (abandonTimers.has(existingLead.id)) {
        clearTimeout(abandonTimers.get(existingLead.id));
        abandonTimers.delete(existingLead.id);
      }
    } else {
      targetLead = {
        id: `sale_${Date.now()}`,
        name: customer.full_name || customer.name || 'Cliente Venda',
        email: customer.email || '',
        whatsapp: customer.mobile || customer.phone || '',
        phoneNormalized: normalizePhone(customer.mobile || customer.phone || ''),
        estimatedEarnings: 'COMPRA APROVADA',
        source: 'checkout_webhook',
        purchased: true,
        lastStep: 'purchase_approved',
        lastStepLabel: 'Compra Aprovada',
        maxStepRank: 13,
        reachedSteps: ['purchase_approved'],
        timeline: [{ step: 'purchase_approved', label: 'Compra Aprovada', at: now, detail: 'Pagamento confirmado' }],
        createdAt: now,
        updatedAt: now
      };
      currentDb.leads.unshift(targetLead);
    }

    db.writeDb(currentDb);

    const aiCfg = getAiTrackingConfig(currentDb);
    if (aiCfg.enabled && aiCfg.sendOnPurchase && targetLead) {
      triggerOutboundWebhooks('purchase_approved', buildAiLeadPayload(targetLead, 'purchase_approved', currentDb));
    }
    return res.status(200).json({ received: true, timestamp: now });
  }

  db.writeDb(currentDb);
  res.status(200).json({ received: true, timestamp: new Date().toISOString() });
});

// Server Health & Diagnostics (RAM & Disk usage)
router.get('/admin/server-health', requireAdmin, (req, res) => {
  let diskSpace = null;
  try {
    if (typeof fs.statfsSync === 'function') {
      const stats = fs.statfsSync(path.join(__dirname, '../public/uploads'));
      diskSpace = {
        totalGB: (stats.blocks * stats.bsize / (1024 * 1024 * 1024)).toFixed(1),
        freeGB: (stats.bavail * stats.bsize / (1024 * 1024 * 1024)).toFixed(1),
        usedPercent: Math.round(((stats.blocks - stats.bavail) / stats.blocks) * 100)
      };
    }
  } catch(e) {}

  const mem = process.memoryUsage();
  res.json({
    uptime: Math.round(process.uptime()),
    nodeVersion: process.version,
    memoryMB: {
      rss: (mem.rss / 1024 / 1024).toFixed(1),
      heapTotal: (mem.heapTotal / 1024 / 1024).toFixed(1),
      heapUsed: (mem.heapUsed / 1024 / 1024).toFixed(1)
    },
    diskSpace,
    database: typeof db.getDbStatus === 'function' ? db.getDbStatus() : null
  });
});

// File Uploads
router.post('/upload', requireAdmin, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      console.error('Upload error in multer:', err);
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'Arquivo muito grande. O limite máximo é 500MB.' });
      }
      return res.status(400).json({ success: false, message: 'Erro ao processar arquivo: ' + (err.message || err) });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Nenhum arquivo enviado.' });
    }

    const isVideo = (req.file.mimetype && req.file.mimetype.startsWith('video/')) || /\.(mp4|webm|mov|mkv)$/i.test(req.file.originalname);
    const relativePath = isVideo
      ? `/uploads/videos/${req.file.filename}`
      : `/uploads/images/${req.file.filename}`;

    db.saveMediaToPg(relativePath, req.file.path).catch(() => {});

    return res.json({
      success: true,
      message: 'Arquivo enviado com sucesso!',
      url: relativePath,
      filename: req.file.filename,
      size: req.file.size,
      mimetype: req.file.mimetype
    });
  });
});

// Chunked Upload (bypasses reverse proxy 502/timeouts and body size limits)
const chunkStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    const tempDir = path.join(__dirname, '../public/uploads/temp_chunks');
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
    cb(null, tempDir);
  },
  filename: function (req, file, cb) {
    cb(null, `chunk_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`);
  }
});
const uploadChunk = multer({
  storage: chunkStorage,
  limits: { fileSize: 25 * 1024 * 1024 }
});

router.post('/upload/chunk', requireAdmin, (req, res) => {
  uploadChunk.single('chunk')(req, res, (err) => {
    if (err) {
      console.error('Error receiving chunk:', err);
      return res.status(400).json({ success: false, message: 'Erro no pedaço: ' + err.message });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Nenhum pedaço enviado.' });
    }

    const { fileId, chunkIndex, totalChunks, originalName } = req.body;
    const cIndex = parseInt(chunkIndex, 10);
    const tChunks = parseInt(totalChunks, 10);

    const safeFileId = (fileId || 'file').replace(/[^a-zA-Z0-9_-]/g, '');
    const fileChunksDir = path.join(__dirname, '../public/uploads/temp_chunks', safeFileId);
    if (!fs.existsSync(fileChunksDir)) fs.mkdirSync(fileChunksDir, { recursive: true });

    const targetChunkPath = path.join(fileChunksDir, `part_${cIndex}`);
    try {
      fs.renameSync(req.file.path, targetChunkPath);
    } catch(renErr) {
      fs.copyFileSync(req.file.path, targetChunkPath);
      try { fs.unlinkSync(req.file.path); } catch(uErr) {}
    }

    const savedParts = fs.readdirSync(fileChunksDir).filter(f => f.startsWith('part_'));
    if (savedParts.length === tChunks) {
      const isVideo = /\.(mp4|webm|mov|mkv)$/i.test(originalName || '');
      const folder = isVideo
        ? path.join(__dirname, '../public/uploads/videos')
        : path.join(__dirname, '../public/uploads/images');
      if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });

      const ext = path.extname(originalName || '').toLowerCase() || (isVideo ? '.mp4' : '.jpg');
      const finalFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      const finalFullPath = path.join(folder, finalFilename);

      const writeStream = fs.createWriteStream(finalFullPath);
      for (let i = 0; i < tChunks; i++) {
        const partFile = path.join(fileChunksDir, `part_${i}`);
        if (fs.existsSync(partFile)) {
          const chunkBuf = fs.readFileSync(partFile);
          writeStream.write(chunkBuf);
          fs.unlinkSync(partFile);
        }
      }
      writeStream.end();

      writeStream.on('finish', () => {
        try { fs.rmdirSync(fileChunksDir); } catch(e) {}
        const relativeUrl = isVideo ? `/uploads/videos/${finalFilename}` : `/uploads/images/${finalFilename}`;
        const stat = fs.statSync(finalFullPath);
        db.saveMediaToPg(relativeUrl, finalFullPath).catch(() => {});
        return res.json({
          success: true,
          assembled: true,
          url: relativeUrl,
          filename: finalFilename,
          size: stat.size,
          message: 'Arquivo completo enviado e montado com sucesso!'
        });
      });

      writeStream.on('error', (wErr) => {
        console.error('Error writing assembled file:', wErr);
        return res.status(500).json({ success: false, message: 'Erro ao montar arquivo no servidor.' });
      });
      return;
    }

    return res.json({
      success: true,
      assembled: false,
      chunkReceived: cIndex + 1,
      totalChunks: tChunks
    });
  });
});

// List uploaded files
router.get('/admin/media-files', requireAdmin, (req, res) => {
  const videoDir = path.join(__dirname, '../public/uploads/videos');
  const imgDir = path.join(__dirname, '../public/uploads/images');
  
  const files = [];
  if (fs.existsSync(videoDir)) {
    fs.readdirSync(videoDir).forEach(f => {
      if (/\.part\d+$|\.restoring$/i.test(f)) return;
      try {
        const stat = fs.statSync(path.join(videoDir, f));
        if (stat.isFile()) {
          files.push({ name: f, url: `/uploads/videos/${f}`, type: 'video', size: stat.size, mtime: stat.mtime });
        }
      } catch(e) {}
    });
  }
  if (fs.existsSync(imgDir)) {
    fs.readdirSync(imgDir).forEach(f => {
      if (/\.part\d+$|\.restoring$/i.test(f)) return;
      try {
        const stat = fs.statSync(path.join(imgDir, f));
        if (stat.isFile()) {
          files.push({ name: f, url: `/uploads/images/${f}`, type: 'image', size: stat.size, mtime: stat.mtime });
        }
      } catch(e) {}
    });
  }

  files.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));
  res.json(files);
});

// Delete uploaded file
router.delete('/admin/media-files', requireAdmin, (req, res) => {
  const fileUrl = req.body && req.body.url;
  if (!fileUrl || typeof fileUrl !== 'string') {
    return res.status(400).json({ success: false, message: 'URL do arquivo inválida.' });
  }

  // Security: only allow deleting from /uploads/
  if (!fileUrl.startsWith('/uploads/')) {
    return res.status(403).json({ success: false, message: 'Apenas arquivos da pasta de uploads podem ser excluídos.' });
  }

  const safeRelPath = fileUrl.replace(/^\/+/, '');
  const fullPath = path.join(__dirname, '../public', safeRelPath);

  // Prevent path traversal
  const uploadsRoot = path.join(__dirname, '../public/uploads');
  if (!fullPath.startsWith(uploadsRoot)) {
    return res.status(403).json({ success: false, message: 'Caminho de arquivo não permitido.' });
  }

  db.deleteMediaFromPg(fileUrl).catch(() => {});

  if (fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
      return res.json({ success: true, message: 'Arquivo excluído com sucesso do servidor!' });
    } catch (err) {
      console.error('Erro ao excluir arquivo:', err);
      return res.status(500).json({ success: false, message: 'Erro ao excluir o arquivo do disco.' });
    }
  } else {
    return res.json({ success: true, message: 'Arquivo excluído com sucesso!' });
  }
});

module.exports = router;
