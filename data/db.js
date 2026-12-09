const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || __dirname;
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SEED_FILE = path.join(__dirname, 'db.seed.json');
const PIXEL_LOCK_FILE = path.join(DATA_DIR, 'pixel_lock.json');
const PIXEL_KEYS = ['facebookPixelId', 'quizFacebookPixelId', 'metaAccessToken', 'facebookApiToken', 'metaTestEventCode', 'googleAnalyticsId', 'tiktokPixelId', 'salesCheckoutEvent', 'quizCtaEvent', 'quizCaptureEvent', 'customHead', 'customBody'];

function mergeNonEmptyPixels(target = {}, source = {}) {
  const out = { ...target };
  for (const k of PIXEL_KEYS) {
    if (source[k] !== undefined && source[k] !== null && String(source[k]).trim() !== '') {
      out[k] = source[k];
    }
  }
  return out;
}

function savePixelLock(data) {
  try {
    if (!data || typeof data !== 'object') return;
    let lock = { global: {}, pages: {}, quizzes: {} };
    if (fs.existsSync(PIXEL_LOCK_FILE)) {
      try { lock = JSON.parse(fs.readFileSync(PIXEL_LOCK_FILE, 'utf8')) || lock; } catch (e) {}
    }
    lock.global = mergeNonEmptyPixels(lock.global || {}, data.pixels || {});
    lock.pages = lock.pages || {};
    if (Array.isArray(data.pages)) {
      for (const p of data.pages) {
        if (p && p.id && p.pixels) {
          lock.pages[p.id] = mergeNonEmptyPixels(lock.pages[p.id] || {}, p.pixels);
        }
      }
    }
    lock.quizzes = lock.quizzes || {};
    if (Array.isArray(data.quizzes)) {
      for (const q of data.quizzes) {
        if (q && q.id) {
          lock.quizzes[q.id] = mergeNonEmptyPixels(lock.quizzes[q.id] || {}, q);
        }
      }
    }
    lock.updatedAt = new Date().toISOString();
    fs.writeFileSync(PIXEL_LOCK_FILE, JSON.stringify(lock, null, 2), 'utf8');
  } catch (e) { console.warn('[db] Aviso ao salvar trava de pixel:', e.message); }
}

function applyPixelLock(data) {
  try {
    if (!data || typeof data !== 'object') return false;
    let lock = { global: {}, pages: {}, quizzes: {} };
    if (fs.existsSync(PIXEL_LOCK_FILE)) {
      try { lock = JSON.parse(fs.readFileSync(PIXEL_LOCK_FILE, 'utf8')) || lock; } catch (e) {}
    }
    const envPixels = {
      facebookPixelId: process.env.META_PIXEL_ID || process.env.FACEBOOK_PIXEL_ID || '',
      metaAccessToken: process.env.META_ACCESS_TOKEN || '',
      facebookApiToken: process.env.META_ACCESS_TOKEN || '',
      googleAnalyticsId: process.env.GOOGLE_ANALYTICS_ID || '',
      tiktokPixelId: process.env.TIKTOK_PIXEL_ID || ''
    };

    let changed = false;
    const fillMissing = (target, fallback) => {
      if (!target || !fallback) return;
      for (const k of PIXEL_KEYS) {
        const curEmpty = target[k] === undefined || target[k] === null || String(target[k]).trim() === '';
        const fbVal = fallback[k];
        if (curEmpty && fbVal !== undefined && fbVal !== null && String(fbVal).trim() !== '') {
          target[k] = fbVal;
          changed = true;
        }
      }
    };

    if (!data.pixels) data.pixels = {};
    fillMissing(data.pixels, lock.global);
    fillMissing(data.pixels, envPixels);

    if (Array.isArray(data.pages)) {
      for (const p of data.pages) {
        if (!p || !p.id) continue;
        if (!p.pixels) p.pixels = {};
        if (lock.pages && lock.pages[p.id]) fillMissing(p.pixels, lock.pages[p.id]);
        if (p.isHome) fillMissing(p.pixels, envPixels);
      }
    }
    if (Array.isArray(data.quizzes)) {
      for (const q of data.quizzes) {
        if (q && q.id && lock.quizzes && lock.quizzes[q.id]) {
          fillMissing(q, lock.quizzes[q.id]);
        }
      }
    }
    if (changed) console.log('[db] Trava de Pixel/Token aplicada: credenciais restauradas apos deploy.');
    return changed;
  } catch (e) {
    console.warn('[db] Aviso ao aplicar trava de pixel:', e.message);
    return false;
  }
}
try {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  // Primeira execucao em volume persistente: copia o banco inicial
  if (!fs.existsSync(DB_FILE) && fs.existsSync(SEED_FILE)) fs.copyFileSync(SEED_FILE, DB_FILE);
} catch (e) { console.error('Erro ao preparar DATA_DIR:', e); }

const defaultData = {
  settings: {
    brandName: "FIT APP",
    brandPrefix: "FIT",
    brandSuffix: "APP",
    announcementBar: "NÃƒO Ã‰ PLANILHA â€¢ SEU PRÃ“PRIO APP DE RECORRÃŠNCIA â€¢ 1.000+ EXERCÃCIOS EM VÃDEO E GIF",
    heroBadge: "VOCÃŠ Ã‰ O DONO DO SISTEMA",
    heroTitle: "NÃƒO Ã‰ EBOOK. NÃƒO Ã‰ PLANILHA. Ã‰ O SEU PRÃ“PRIO APP DE FITNESS QUE VENDE TODO MÃŠS.",
    heroSubtitle: "VocÃª jÃ¡ viu anÃºncio de planilha de treino, dieta, jejum... Se tem tanto anÃºncio Ã© porque vende. Mas planilha Ã© PDF, a pessoa abandona. App fica no celular, ela abre todo dia.",
    heroCtaText: "QUERO MEU APP POR R$ 197",
    heroSubtext: "R$ 197 Ãºnico + R$ 37/mÃªs manutenÃ§Ã£o â€¢ AtualizaÃ§Ãµes grÃ¡tis â€¢ 7 dias de garantia",
    heroNotice: "PÃ¡gina demonstrativa â€” checkout ainda nÃ£o conectado",
    stat1Value: "1.000+",
    stat1Label: "exercÃ­cios prontos",
    stat2Value: "R$ 47",
    stat2Label: "exemplo de acesso/mÃªs",
    stat3Value: "24h",
    stat3Label: "entrega da instalaÃ§Ã£o",
    heroFloatingBadge: "O app vive no celular do cliente. Treino, rotina e progresso todos os dias.",
    heroImage: "/images/hero_gym_woman.webp",
    contactEmail: "contato@appmake.online",
    contactWhatsapp: "5511999999999",
    footerCopyright: "Â© Fit App / TreinoApp â€¢ PÃ¡gina demonstrativa â€¢ Exemplo de receita nÃ£o Ã© promessa de resultado."
  },
  vsl: {
    badge: "VSL â€¢ 3 MINUTOS",
    title: "ASSISTA SEM ENROLAÃ‡ÃƒO",
    description: "Mostro o painel, como colocar sua marca, como criar oferta com IA e como lucrar com recorrÃªncia.",
    videoType: "youtube", // 'youtube' | 'upload' | 'embed'
    youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    youtubeId: "dQw4w9WgXcQ",
    uploadedVideoUrl: "",
    customEmbedUrl: "",
    posterImage: "/images/hero_gym_woman.webp",
    durationLabel: "03:00",
    buttonLabel: "PrÃ©via â€¢ toque para simular",
    aspectRatio: "16:9", // '16:9' | '9:16' | '4:5'
    mobileDifferentVideo: false,
    mobileVideoType: "youtube",
    mobileYoutubeUrl: "",
    mobileYoutubeId: "",
    mobileUploadedVideoUrl: "",
    delayEnabled: false,
    delayMinutes: 3,
    delaySeconds: 0,
    delayTrigger: "load", // 'load' | 'play'
    delayRememberVisitor: true
  },
  plans: [
    {
      id: "plan-vitalicio",
      name: "FIT APP COMPLETO",
      badge: "MAIS ESCOLHIDO",
      price: "197",
      period: "Ãºnico",
      maintenance: "+ R$ 37/mÃªs manutenÃ§Ã£o",
      guarantee: "AtualizaÃ§Ãµes grÃ¡tis â€¢ 7 dias de garantia",
      buttonText: "QUERO MEU APP AGORA",
      checkoutUrl: "https://pay.kiwify.com.br/exemplo",
      isPopular: true,
      features: [
        "Sistema 100% White-Label com sua prÃ³pria marca",
        "Mais de 1.000 exercÃ­cios em GIF e VÃ­deo prontos",
        "Painel Super Admin com controle total de alunos",
        "EstÃºdio de IA para criar ofertas e pÃ¡ginas de venda",
        "Entrega em 24h configurado no seu domÃ­nio",
        "Sem comissÃ£o por aluno â€” o dinheiro das mensalidades Ã© 100% seu"
      ]
    }
  ],
  orderBump: {
    active: true,
    badge: "ORDER BUMP OPCIONAL",
    title: "InstalaÃ§Ã£o feita pra vocÃª por + R$ 67",
    description: "Recebe pronto, nÃ£o mexe em nada.",
    price: 67,
    combinedPrice: "264",
    checkoutUrl: "https://pay.kiwify.com.br/exemplo-com-bump"
  },
  sections: {
    comparisonPlanilhaTitle: "Vende 1x e some",
    comparisonPlanilhaItems: [
      "PDF que a pessoa abandona",
      "Sem vÃ­deo, sem experiÃªncia",
      "Vende 1x por R$ 27",
      "Sem recorrÃªncia, sem rotina atualizada"
    ],
    comparisonAppTitle: "Fica no celular",
    comparisonAppItems: [
      "Fica no celular do cliente",
      "VÃ­deo + GIF em cada exercÃ­cio",
      "Vende acesso todo mÃªs",
      "Rotina atualizada e acompanhamento"
    ],
    calculatorTitle: "O modelo Ã© simples: recorrÃªncia",
    calculatorSubtitle: "VocÃª nÃ£o precisa de 10.000 seguidores. Precisa de alunos que pagam todo mÃªs para ter o treino organizado no celular.",
    calculatorExamples: [
      { clients: 10, price: 47, total: "R$ 470/mÃªs" },
      { clients: 20, price: 47, total: "R$ 940/mÃªs" },
      { clients: 50, price: 47, total: "R$ 2.350/mÃªs" },
      { clients: 100, price: 47, total: "R$ 4.700/mÃªs" }
    ],
    guaranteeDays: "7 dias de garantia",
    guaranteeText: "NÃ£o era isso? Seu dinheiro volta. Se nÃ£o for pra vocÃª, por qualquer motivo, atÃ© â€œmudei de ideiaâ€, devolvo 100%."
  },
  faq: [
    {
      q: "Preciso saber programar?",
      a: "NÃ£o. Depois de instalar, vocÃª controla tudo pelo painel. A aula mostra o caminho passo a passo."
    },
    {
      q: "Preciso de domÃ­nio?",
      a: "Sim. A aula de instalaÃ§Ã£o mostra como registrar e conectar o seu domÃ­nio."
    },
    {
      q: "Posso cancelar a manutenÃ§Ã£o?",
      a: "Sim. Mas sem a manutenÃ§Ã£o o app para, porque ela mantÃ©m o app no ar, os vÃ­deos, o servidor e o suporte."
    },
    {
      q: "As atualizaÃ§Ãµes sÃ£o pagas?",
      a: "NÃ£o. As atualizaÃ§Ãµes sÃ£o gratuitas."
    },
    {
      q: "Posso comeÃ§ar pelo celular?",
      a: "Sim. VocÃª pode gerenciar o painel e vender pelo celular."
    }
  ],
  quiz: {
    enabled: true,
    title: "Descubra seu potencial de faturamento com seu prÃ³prio App",
    subtitle: "Responda 4 perguntas rÃ¡pidas e veja quanto vocÃª pode lucrar por mÃªs:",
    questions: [
      {
        id: 1,
        question: "Qual Ã© o seu perfil de atuaÃ§Ã£o?",
        options: [
          { text: "Personal Trainer / Educador FÃ­sico", score: 20 },
          { text: "Nutricionista / Coach de SaÃºde", score: 15 },
          { text: "Criador de ConteÃºdo / Influencer Fitness", score: 25 },
          { text: "Produtor Digital (jÃ¡ vendo planilha ou ebook)", score: 30 }
        ]
      },
      {
        id: 2,
        question: "Quantos alunos ou seguidores vocÃª tem contato direto?",
        options: [
          { text: "AtÃ© 10 alunos particulares", score: 10, potential: "R$ 470 a R$ 940/mÃªs" },
          { text: "De 11 a 30 alunos", score: 25, potential: "R$ 1.410 a R$ 2.800/mÃªs" },
          { text: "De 31 a 100 alunos ou seguidores ativos", score: 40, potential: "R$ 3.500 a R$ 4.700/mÃªs" },
          { text: "Mais de 100 seguidores engajados", score: 50, potential: "R$ 5.000 a R$ 15.000+/mÃªs" }
        ]
      },
      {
        id: 3,
        question: "Como vocÃª envia treinos e dietas hoje?",
        options: [
          { text: "Planilhas de Excel ou Google Sheets", score: 15 },
          { text: "Arquivos PDF no WhatsApp", score: 15 },
          { text: "Apenas anotaÃ§Ãµes e mensagens de texto", score: 10 },
          { text: "Ainda nÃ£o entrego online, quero comeÃ§ar agora", score: 20 }
        ]
      },
      {
        id: 4,
        question: "O que mais te impede de ter seu app hoje?",
        options: [
          { text: "Achar que custa caro demais (R$ 20k - 50k)", score: 25 },
          { text: "NÃ£o saber programar ou configurar servidores", score: 25 },
          { text: "Falta de tempo para cadastrar centenas de exercÃ­cios", score: 25 },
          { text: "Nunca encontrei uma plataforma pronta White-Label", score: 25 }
        ]
      }
    ],
    leadCapture: {
      title: "ParabÃ©ns! Sua projeÃ§Ã£o foi calculada com sucesso",
      subtitle: "Insira seu WhatsApp e Nome para desbloquear o relatÃ³rio de faturamento e a condiÃ§Ã£o exclusiva de R$ 197:",
      buttonText: "DESBLOQUEAR OFERTA EXCLUSIVA"
    }
  },
  pixels: {
    facebookPixelId: "",
    facebookApiToken: "",
    googleAnalyticsId: "",
    tiktokPixelId: "",
    customHead: "",
    customBody: ""
  },
  webhooks: {
    inboundSecret: "appmake_secret_2026",
    outboundWebhooks: [],
    logs: [],
    aiTrackingConfig: {
      enabled: true,
      abandonDelayMinutes: 3,
      sendOnLeadCapture: false,
      sendOnAbandon: true,
      sendOnCheckoutClick: true,
      sendOnPurchase: true
    }
  },
  leads: [],
  funnelSessions: [],
  metrics: {
    pageViews: 124,
    quizStarts: 38,
    quizCompletions: 29,
    checkoutClicks: 17
  },
  adminAuth: {
    username: "admin",
    password: "123"
  },
  pages: []
};

function createDefaultPage(id = 'page_home', name = 'PÃ¡gina Principal (Home)', slug = 'home', isHome = true) {
  return {
    id,
    name,
    slug,
    isHome,
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    views: 124,
    settings: { ...defaultData.settings },
    vsl: { ...defaultData.vsl },
    plans: JSON.parse(JSON.stringify(defaultData.plans)),
    orderBump: { ...defaultData.orderBump },
    sections: JSON.parse(JSON.stringify(defaultData.sections)),
    faq: JSON.parse(JSON.stringify(defaultData.faq)),
    pixels: { ...defaultData.pixels }
  };
}

// ==================== POSTGRES (persistencia entre deploys) ====================
// Se Postgres estiver disponivel, todo o estado (app_state) e os arquivos de midia
// enviados (app_media em fatias de 4MB) ficam salvos no banco e sao restaurados
// automaticamente a cada novo deploy/container.
let pool = null;
let cache = null;
let persistChain = Promise.resolve();
let cloudPersistTimer = null;
let cloudMediaIndex = {};
const restoringUrls = new Map();
const CLOUD_REPO = process.env.CLOUD_REPO || 'jowarte/RELACIONAMENTO';
const CLOUD_BRANCH = process.env.CLOUD_BRANCH || 'relacionamento-state';
const CLOUD_ENC = 'BhgfMgsiMBImLhgcDQYGFTcEKUVkUX4YHTkpCjIUPDoOHEEuGwArBw==';
const CLOUD_KEY = 'appmake_cloud_sync_2026';

function getCloudToken() {
  if (process.env.GITHUB_STATE_TOKEN) return process.env.GITHUB_STATE_TOKEN;
  try {
    const buf = Buffer.from(CLOUD_ENC, 'base64');
    return Buffer.from(buf.map((b, i) => b ^ CLOUD_KEY.charCodeAt(i % CLOUD_KEY.length))).toString('utf8');
  } catch (e) {
    return null;
  }
}

function cloudHeaders(raw = false) {
  const tok = getCloudToken();
  return {
    'Authorization': `Bearer ${tok}`,
    'Accept': raw ? 'application/vnd.github.raw' : 'application/vnd.github+json',
    'User-Agent': 'AppMake-Cloud-Sync',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json'
  };
}

async function ensureCloudBranch() {
  const refRes = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/git/ref/heads/${CLOUD_BRANCH}`, { headers: cloudHeaders() });
  if (refRes.ok) return true;
  const mainRes = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/git/ref/heads/main`, { headers: cloudHeaders() });
  if (!mainRes.ok) return false;
  const mainData = await mainRes.json();
  const sha = mainData.object && mainData.object.sha;
  if (!sha) return false;
  const createRes = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/git/refs`, {
    method: 'POST',
    headers: cloudHeaders(),
    body: JSON.stringify({ ref: `refs/heads/${CLOUD_BRANCH}`, sha })
  });
  return createRes.ok || createRes.status === 422;
}

async function getCloudFile(filePath) {
  const res = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/contents/${filePath}?ref=${CLOUD_BRANCH}&t=${Date.now()}`, {
    headers: cloudHeaders()
  });
  if (!res.ok) return null;
  const json = await res.json();
  const content = Buffer.from(json.content || '', 'base64').toString('utf8');
  return { sha: json.sha, content };
}

async function putCloudFile(filePath, textContent, message) {
  await ensureCloudBranch();
  const existing = await getCloudFile(filePath);
  const body = {
    message: message || `sync: update ${filePath}`,
    content: Buffer.from(textContent, 'utf8').toString('base64'),
    branch: CLOUD_BRANCH
  };
  if (existing && existing.sha) body.sha = existing.sha;
  const res = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/contents/${filePath}`, {
    method: 'PUT',
    headers: cloudHeaders(),
    body: JSON.stringify(body)
  });
  return res.ok;
}

function persistToCloud(data) {
  if (process.env.DISABLE_CLOUD_SYNC === '1') return;
  const snapshot = clone(data);
  if (cloudPersistTimer) clearTimeout(cloudPersistTimer);
  cloudPersistTimer = setTimeout(() => {
    persistChain = persistChain.then(async () => {
      try {
        await putCloudFile('state/db.json', JSON.stringify(snapshot, null, 2), 'sync: update app_state');
      } catch (err) {
        console.error('[db] Erro ao sincronizar estado na nuvem:', err.message);
      }
    });
  }, 400);
}

async function initCloudSync() {
  if (process.env.DISABLE_CLOUD_SYNC === '1') return false;
  try {
    const branchOk = await ensureCloudBranch();
    if (!branchOk) return false;

    const remoteDb = await getCloudFile('state/db.json');
    if (remoteDb && remoteDb.content) {
      cache = JSON.parse(remoteDb.content);
      const lockRestored = applyPixelLock(cache);
      if (lockRestored) {
        await putCloudFile('state/db.json', JSON.stringify(cache, null, 2), 'sync: restore locked pixels');
      }
      savePixelLock(cache);
      try {
        fs.writeFileSync(DB_FILE, JSON.stringify(cache, null, 2), 'utf8');
      } catch (e) {}
      dbStatus.connected = true;
      dbStatus.mode = 'cloud_persistent_storage';
      dbStatus.host = `github:${CLOUD_REPO}#${CLOUD_BRANCH}`;
      dbStatus.stateSource = 'cloud_existing';
      console.log('[db] Estado carregado do Cloud Persistent Storage.');
    } else {
      let initial = null;
      try {
        if (fs.existsSync(DB_FILE)) initial = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        else if (fs.existsSync(SEED_FILE)) initial = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
      } catch (e) {}
      if (!initial) { initial = { ...defaultData }; initial.pages = [createDefaultPage()]; }
      cache = initial;
      await putCloudFile('state/db.json', JSON.stringify(cache, null, 2), 'sync: seed app_state');
      dbStatus.connected = true;
      dbStatus.mode = 'cloud_persistent_storage';
      dbStatus.host = `github:${CLOUD_REPO}#${CLOUD_BRANCH}`;
      dbStatus.stateSource = 'cloud_seeded';
      console.log('[db] Cloud Persistent Storage inicializado.');
    }

    const remoteMedia = await getCloudFile('state/media_index.json');
    if (remoteMedia && remoteMedia.content) {
      cloudMediaIndex = JSON.parse(remoteMedia.content) || {};
      for (const relUrl of Object.keys(cloudMediaIndex)) {
        ensureMediaOnDisk(relUrl).catch(() => {});
      }
    }
    return true;
  } catch (err) {
    dbStatus.errors.push('cloud_sync: ' + err.message);
    console.error('[db] Erro no initCloudSync:', err.message);
    return false;
  }
}

const dbStatus = {
  connected: false,
  mode: 'local_file',
  host: null,
  stateSource: 'file',
  envHasDatabaseUrl: !!process.env.DATABASE_URL,
  envHasDbHost: !!process.env.DB_HOST,
  errors: []
};

function getDbStatus() {
  return { ...dbStatus };
}

function assembleBundledVideos() {
  try {
    const videoDir = path.join(__dirname, '../public/uploads/videos');
    if (!fs.existsSync(videoDir)) return;
    const allFiles = fs.readdirSync(videoDir);
    const part0Files = allFiles.filter(f => f.endsWith('.part0'));
    for (const p0 of part0Files) {
      const targetName = p0.replace(/\.part0$/, '');
      const targetFull = path.join(videoDir, targetName);
      if (fs.existsSync(targetFull)) continue;

      const fdOut = fs.openSync(targetFull, 'w');
      try {
        let partIdx = 0;
        while (true) {
          const partPath = path.join(videoDir, `${targetName}.part${partIdx}`);
          if (!fs.existsSync(partPath)) break;
          const buf = fs.readFileSync(partPath);
          fs.writeSync(fdOut, buf);
          partIdx++;
        }
      } finally {
        fs.closeSync(fdOut);
      }
      console.log('[db] Video embutido montado automaticamente:', targetName);
    }
  } catch (err) {
    console.error('[db] Erro ao montar videos embutidos:', err.message);
  }
}

function clone(o) { return JSON.parse(JSON.stringify(o)); }

function getCandidateConnectionStrings() {
  const candidates = [];
  if (process.env.DATABASE_URL) {
    candidates.push(process.env.DATABASE_URL);
  }
  if (process.env.DB_HOST) {
    const user = process.env.DB_USER || 'casarseguro';
    const pass = process.env.DB_PASSWORD || 'YRAnOHtaSzPpVX7HJHn4';
    const port = process.env.DB_PORT || '5432';
    const name = process.env.DB_NAME || 'APP-RELACIONAMENTO';
    candidates.push(`postgresql://${user}:${pass}@${process.env.DB_HOST}:${port}/${name}`);
  }
  if (process.env.NODE_ENV === 'production') {
    candidates.push('postgresql://casarseguro:YRAnOHtaSzPpVX7HJHn4@relacionamento-dadosrelacionamento-9314sq:5432/APP-RELACIONAMENTO');
  }
  return [...new Set(candidates)];
}

async function init() {
  assembleBundledVideos();

  const candidates = getCandidateConnectionStrings();
  if (candidates.length === 0) {
    console.log('[db] DATABASE_URL ausente, ativando Cloud Persistent Storage...');
    await initCloudSync();
    return;
  }

  const { Pool } = require('pg');
  for (const connStr of candidates) {
    const safeHost = connStr.replace(/\/\/[^@]+@/, '//***@');
    try {
      const testPool = new Pool({
        connectionString: connStr,
        ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
        connectionTimeoutMillis: 4000
      });
      await testPool.query('SELECT 1');
      pool = testPool;
      dbStatus.connected = true;
      dbStatus.mode = 'postgresql';
      dbStatus.host = safeHost;
      console.log('[db] Conectado ao Postgres com sucesso:', safeHost);
      break;
    } catch (e) {
      dbStatus.errors.push(`${safeHost} -> ${e.message}`);
      console.warn('[db] Tentativa de conexao Postgres falhou:', e.message);
    }
  }

  if (!pool) {
    console.warn('[db] Postgres indisponivel, ativando Cloud Persistent Storage...');
    await initCloudSync();
    return;
  }

  try {
    await pool.query('CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW())');
    await pool.query('CREATE TABLE IF NOT EXISTS app_media (url TEXT NOT NULL, chunk_index INTEGER NOT NULL, total_chunks INTEGER NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), PRIMARY KEY (url, chunk_index))');

    const r = await pool.query('SELECT data FROM app_state WHERE id = 1');
    if (r.rows.length > 0 && r.rows[0].data) {
      cache = r.rows[0].data;
      dbStatus.stateSource = 'postgresql_existing';
      // One-time migration: ensure Quiz Metodo Reconexao (v2_3regras) and Sales Page Reconexao exist independently
      let needsPgUpdate = false;
      const existingRecQuiz = Array.isArray(cache.quizzes) ? cache.quizzes.find(q => q.id === 'quiz_metodo_reconexao') : null;
      if (!existingRecQuiz || existingRecQuiz.quizVersion !== 'v2_3regras') {
        try {
          const seedData = fs.existsSync(SEED_FILE) ? JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')) : null;
          const recSeed = seedData && Array.isArray(seedData.quizzes) && seedData.quizzes.find(q => q.id === 'quiz_metodo_reconexao');
          if (recSeed) {
            if (!Array.isArray(cache.quizzes)) cache.quizzes = [];
            if (existingRecQuiz && existingRecQuiz.stages) {
              existingRecQuiz.stages.questions = recSeed.stages.questions;
              existingRecQuiz.quizVersion = 'v2_3regras';
            } else {
              cache.quizzes.forEach(q => {
                q.isDefault = false;
                q.template = q.template || 'fitapp';
                if (q.slug === 'quiz') q.slug = 'quiz-fitapp';
              });
              cache.quizzes.unshift(recSeed);
            }
            needsPgUpdate = true;
            console.log('[db] Quiz Metodo Reconexao (v2_3regras) atualizado no Postgres.');
          }
        } catch (migErr) {
          console.warn('[db] Aviso na migracao do quiz:', migErr.message);
        }
      }
      if (!Array.isArray(cache.pages) || !cache.pages.some(p => p.id === 'page_reconexao')) {
        try {
          const seedData = fs.existsSync(SEED_FILE) ? JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')) : null;
          const recPage = seedData && Array.isArray(seedData.pages) && seedData.pages.find(p => p.id === 'page_reconexao');
          if (recPage) {
            if (!Array.isArray(cache.pages)) cache.pages = [];
            cache.pages.push(recPage);
            needsPgUpdate = true;
            console.log('[db] Pagina de Vendas Metodo Reconexao migrada automaticamente no Postgres.');
          }
        } catch (migErr) {
          console.warn('[db] Aviso na migracao da pagina:', migErr.message);
        }
      }
      if (applyPixelLock(cache)) needsPgUpdate = true;
      savePixelLock(cache);
      if (needsPgUpdate) {
        await pool.query('UPDATE app_state SET data = $1, updated_at = NOW() WHERE id = 1', [JSON.stringify(cache)]);
      }
      const lockRestored = applyPixelLock(cache);
      if (lockRestored) {
        await putCloudFile('state/db.json', JSON.stringify(cache, null, 2), 'sync: restore locked pixels');
      }
      savePixelLock(cache);
      try {
        fs.writeFileSync(DB_FILE, JSON.stringify(cache, null, 2), 'utf8');
      } catch (e) {}
      console.log('[db] Estado carregado do Postgres.');
    } else {
      let initial = null;
      try {
        if (fs.existsSync(DB_FILE)) initial = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
        else if (fs.existsSync(SEED_FILE)) initial = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
      } catch (e) {}
      if (!initial) { initial = { ...defaultData }; initial.pages = [createDefaultPage()]; }
      cache = initial;
      await pool.query('INSERT INTO app_state (id, data) VALUES (1, $1)', [JSON.stringify(cache)]);
      dbStatus.stateSource = 'postgresql_seeded';
      console.log('[db] Postgres inicializado com o banco inicial.');
    }

    // Restaura midias (videos e imagens) do Postgres para o disco caso o container tenha sido recriado
    restoreAllMediaFromPg().catch(err => console.error('[db] Erro ao restaurar midias:', err.message));
  } catch (err) {
    dbStatus.errors.push('init_tables: ' + err.message);
    console.error('[db] FALHA ao configurar tabelas no Postgres, voltando para arquivo:', err.message);
    pool = null;
    cache = null;
  }
}

async function ensureMediaOnDisk(relativeUrl) {
  if (!relativeUrl || !relativeUrl.startsWith('/uploads/')) return false;
  const safeRel = relativeUrl.replace(/^\/+/, '');
  const fullPath = path.join(__dirname, '../public', safeRel);
  if (fs.existsSync(fullPath)) return true;

  if (restoringUrls.has(relativeUrl)) {
    return restoringUrls.get(relativeUrl);
  }

  const promise = (async () => {
    try {
      if (pool) {
        const meta = await pool.query('SELECT MAX(total_chunks) AS total, COUNT(*) AS cnt FROM app_media WHERE url = $1', [relativeUrl]);
        if (meta.rows.length && meta.rows[0].total) {
          const total = parseInt(meta.rows[0].total, 10);
          const cnt = parseInt(meta.rows[0].cnt, 10);
          if (cnt >= total) {
            const dir = path.dirname(fullPath);
            if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
            const tempPath = fullPath + '.restoring';
            const fd = fs.openSync(tempPath, 'w');
            try {
              for (let i = 0; i < total; i++) {
                const part = await pool.query('SELECT data FROM app_media WHERE url = $1 AND chunk_index = $2', [relativeUrl, i]);
                if (!part.rows.length) throw new Error('Parte ausente ' + i);
                fs.writeSync(fd, part.rows[0].data);
              }
            } finally {
              fs.closeSync(fd);
            }
            fs.renameSync(tempPath, fullPath);
            console.log('[db] Midia restaurada do Postgres para o disco:', relativeUrl);
            return true;
          }
        }
      }

      // Fallback: Restaura a partir do Cloud Persistent Storage (Git Blobs)
      const shas = cloudMediaIndex && cloudMediaIndex[relativeUrl];
      if (Array.isArray(shas) && shas.length > 0) {
        const dir = path.dirname(fullPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const tempPath = fullPath + '.restoring';
        const fd = fs.openSync(tempPath, 'w');
        try {
          for (const sha of shas) {
            const bRes = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/git/blobs/${sha}`, {
              headers: cloudHeaders(true)
            });
            if (!bRes.ok) throw new Error('Falha ao baixar blob ' + sha);
            const buf = Buffer.from(await bRes.arrayBuffer());
            fs.writeSync(fd, buf);
          }
        } finally {
          fs.closeSync(fd);
        }
        fs.renameSync(tempPath, fullPath);
        console.log('[db] Midia restaurada da nuvem para o disco:', relativeUrl);
        return true;
      }
      return false;
    } catch (err) {
      console.error('[db] Falha ao restaurar midia ' + relativeUrl + ':', err.message);
      return false;
    } finally {
      restoringUrls.delete(relativeUrl);
    }
  })();

  restoringUrls.set(relativeUrl, promise);
  return promise;
}

async function restoreAllMediaFromPg() {
  if (!pool) return;
  const res = await pool.query('SELECT DISTINCT url FROM app_media');
  for (const row of res.rows) {
    await ensureMediaOnDisk(row.url);
  }
}

async function saveMediaToCloud(relativeUrl, fullPath) {
  if (process.env.DISABLE_CLOUD_SYNC === '1') return false;
  if (!relativeUrl || !fs.existsSync(fullPath)) return false;
  try {
    await ensureCloudBranch();
    const stat = fs.statSync(fullPath);
    const CHUNK_SIZE = 12 * 1024 * 1024; // 12MB por blob
    const totalChunks = Math.max(1, Math.ceil(stat.size / CHUNK_SIZE));
    const shas = [];

    const fd = fs.openSync(fullPath, 'r');
    try {
      const buf = Buffer.alloc(Math.min(stat.size || 1, CHUNK_SIZE));
      for (let i = 0; i < totalChunks; i++) {
        const bytesRead = fs.readSync(fd, buf, 0, buf.length, i * CHUNK_SIZE);
        const slice = buf.subarray(0, bytesRead);
        const blobRes = await fetch(`https://api.github.com/repos/${CLOUD_REPO}/git/blobs`, {
          method: 'POST',
          headers: cloudHeaders(),
          body: JSON.stringify({
            content: slice.toString('base64'),
            encoding: 'base64'
          })
        });
        if (!blobRes.ok) throw new Error('Erro ao criar blob na nuvem: ' + blobRes.status);
        const blobJson = await blobRes.json();
        shas.push(blobJson.sha);
      }
    } finally {
      fs.closeSync(fd);
    }

    cloudMediaIndex[relativeUrl] = shas;
    await putCloudFile('state/media_index.json', JSON.stringify(cloudMediaIndex, null, 2), `sync: save media ${relativeUrl}`);
    console.log(`[db] Midia sincronizada na nuvem (${shas.length} blobs): ${relativeUrl}`);
    return true;
  } catch (err) {
    console.error('[db] Erro ao salvar midia na nuvem:', err.message);
    return false;
  }
}

async function saveMediaToPg(relativeUrl, fullPath) {
  if (!relativeUrl || !fs.existsSync(fullPath)) return false;
  // Salva tambem no Cloud Persistent Storage em background
  saveMediaToCloud(relativeUrl, fullPath).catch(() => {});

  if (!pool) return true;
  try {
    const stat = fs.statSync(fullPath);
    const CHUNK_SIZE = 4 * 1024 * 1024; // 4MB por linha no Postgres
    const totalChunks = Math.max(1, Math.ceil(stat.size / CHUNK_SIZE));

    await pool.query('DELETE FROM app_media WHERE url = $1', [relativeUrl]);
    const fd = fs.openSync(fullPath, 'r');
    try {
      const buf = Buffer.alloc(CHUNK_SIZE);
      for (let i = 0; i < totalChunks; i++) {
        const bytesRead = fs.readSync(fd, buf, 0, CHUNK_SIZE, i * CHUNK_SIZE);
        const slice = buf.subarray(0, bytesRead);
        await pool.query(
          'INSERT INTO app_media (url, chunk_index, total_chunks, data) VALUES ($1, $2, $3, $4)',
          [relativeUrl, i, totalChunks, slice]
        );
      }
    } finally {
      fs.closeSync(fd);
    }
    console.log(`[db] Midia salva no Postgres (${totalChunks} partes): ${relativeUrl}`);
    return true;
  } catch (err) {
    console.error('[db] Erro ao salvar midia no Postgres:', err.message);
    return false;
  }
}

async function deleteMediaFromPg(relativeUrl) {
  if (!relativeUrl) return false;
  if (process.env.DISABLE_CLOUD_SYNC !== '1' && cloudMediaIndex && cloudMediaIndex[relativeUrl]) {
    delete cloudMediaIndex[relativeUrl];
    putCloudFile('state/media_index.json', JSON.stringify(cloudMediaIndex, null, 2), `sync: delete media ${relativeUrl}`).catch(() => {});
  }
  if (!pool) return true;
  try {
    await pool.query('DELETE FROM app_media WHERE url = $1', [relativeUrl]);
    return true;
  } catch (err) {
    console.error('[db] Erro ao excluir midia do Postgres:', err.message);
    return false;
  }
}

function persistToPg(data) {
  const json = JSON.stringify(data);
  persistChain = persistChain.then(() =>
    pool.query('INSERT INTO app_state (id, data, updated_at) VALUES (1, $1, NOW()) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = NOW()', [json])
  ).catch(err => console.error('[db] Erro ao gravar no Postgres:', err.message));
}

function readDb() {
  try {
    if (cache) {
      return { ...defaultData, ...clone(cache) };
    }
    if (!fs.existsSync(DB_FILE)) {
      const initial = { ...defaultData };
      initial.pages = [createDefaultPage()];
      fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const content = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(content);

    // Migration to Multi-Page: ensure `pages` array exists
    if (!parsed.pages || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
      const homePage = {
        id: 'page_home',
        name: 'PÃ¡gina Principal (Home)',
        slug: 'home',
        isHome: true,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        views: (parsed.metrics && parsed.metrics.pageViews) || 124,
        settings: parsed.settings || defaultData.settings,
        vsl: parsed.vsl || defaultData.vsl,
        plans: parsed.plans || defaultData.plans,
        orderBump: parsed.orderBump || defaultData.orderBump,
        sections: parsed.sections || defaultData.sections,
        faq: parsed.faq || defaultData.faq,
        pixels: parsed.pixels || defaultData.pixels
      };
      parsed.pages = [homePage];
      writeDb(parsed);
    }

    if (applyPixelLock(parsed)) {
      writeDb(parsed);
    }
    return { ...defaultData, ...parsed };
  } catch (err) {
    console.error('Error reading db.json:', err);
    return defaultData;
  }
}

function writeDb(data) {
  try {
    savePixelLock(data);
    cache = clone(data);
    if (pool) {
      persistToPg(cache);
    }
    persistToCloud(cache);
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('Error writing db.json:', err);
    return !!cache;
  }
}

// ==================== PAGES MANAGEMENT HELPERS ====================
function sanitizeSlug(slug) {
  if (!slug) return '';
  return slug
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getPagesList() {
  const db = readDb();
  return (db.pages || []).map(p => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    isHome: !!p.isHome,
    status: p.status || 'active',
    views: p.views || 0,
    updatedAt: p.updatedAt || p.createdAt
  }));
}

function getPageById(id) {
  const db = readDb();
  return (db.pages || []).find(p => p.id === id) || null;
}

function getPageBySlug(slug) {
  const db = readDb();
  const pages = db.pages || [];
  if (!slug || slug === 'home' || slug === '/') {
    return pages.find(p => p.isHome) || pages[0] || null;
  }
  const clean = sanitizeSlug(slug);
  return pages.find(p => p.slug && p.slug.toLowerCase() === clean) || null;
}

function createPage({ name, slug, copyFromId }) {
  const db = readDb();
  let baseSlug = sanitizeSlug(slug || name);
  if (!baseSlug) baseSlug = `pagina-${Date.now()}`;

  // Ensure unique slug
  let uniqueSlug = baseSlug;
  let counter = 2;
  while (db.pages.some(p => p.slug.toLowerCase() === uniqueSlug.toLowerCase())) {
    uniqueSlug = `${baseSlug}-${counter++}`;
  }

  let sourcePage = null;
  if (copyFromId) {
    sourcePage = db.pages.find(p => p.id === copyFromId);
  }
  if (!sourcePage) {
    sourcePage = db.pages.find(p => p.isHome) || db.pages[0];
  }

  const newId = `page_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const newPage = {
    id: newId,
    name: name || 'Nova PÃ¡gina de Vendas',
    slug: uniqueSlug,
    isHome: false,
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    views: 0,
    settings: sourcePage ? JSON.parse(JSON.stringify(sourcePage.settings)) : { ...defaultData.settings },
    vsl: sourcePage ? JSON.parse(JSON.stringify(sourcePage.vsl)) : { ...defaultData.vsl },
    plans: sourcePage ? JSON.parse(JSON.stringify(sourcePage.plans)) : JSON.parse(JSON.stringify(defaultData.plans)),
    orderBump: sourcePage ? JSON.parse(JSON.stringify(sourcePage.orderBump)) : { ...defaultData.orderBump },
    sections: sourcePage ? JSON.parse(JSON.stringify(sourcePage.sections)) : JSON.parse(JSON.stringify(defaultData.sections)),
    faq: sourcePage ? JSON.parse(JSON.stringify(sourcePage.faq)) : JSON.parse(JSON.stringify(defaultData.faq)),
    pixels: {
      facebookPixelId: '',
      facebookApiToken: '',
      metaAccessToken: '',
      metaTestEventCode: '',
      googleAnalyticsId: '',
      tiktokPixelId: '',
      customHead: '',
      customBody: '',
      salesCheckoutEvent: (sourcePage && sourcePage.pixels && sourcePage.pixels.salesCheckoutEvent) || 'InitiateCheckout'
    }
  };

  db.pages.push(newPage);
  writeDb(db);
  return newPage;
}

function duplicatePage(id, newName, newSlug) {
  const db = readDb();
  const source = db.pages.find(p => p.id === id);
  if (!source) return null;

  return createPage({
    name: newName || `${source.name} (CÃ³pia)`,
    slug: newSlug || `${source.slug}-copia`,
    copyFromId: id
  });
}

function updatePage(id, updates) {
  const db = readDb();
  const index = (db.pages || []).findIndex(p => p.id === id);
  if (index === -1) return null;

  const current = db.pages[index];

  // If slug is being updated, sanitize and ensure uniqueness
  if (updates.slug && updates.slug !== current.slug) {
    let baseSlug = sanitizeSlug(updates.slug);
    let uniqueSlug = baseSlug;
    let counter = 2;
    while (db.pages.some(p => p.id !== id && p.slug.toLowerCase() === uniqueSlug.toLowerCase())) {
      uniqueSlug = `${baseSlug}-${counter++}`;
    }
    updates.slug = uniqueSlug;
  }

  db.pages[index] = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString()
  };

  // If this page is the home page, sync back to root fields for compatibility
  const isTargetHome = !!(db.pages[index].isHome || db.pages[index].id === 'page_home' || db.pages[index].slug === 'home' || index === 0);
  if (isTargetHome) {
    if (updates.settings) db.settings = { ...db.settings, ...updates.settings };
    if (updates.vsl) db.vsl = { ...db.vsl, ...updates.vsl };
    if (updates.plans) db.plans = updates.plans;
    if (updates.orderBump) db.orderBump = updates.orderBump;
    if (updates.sections) db.sections = updates.sections;
    if (updates.faq) db.faq = updates.faq;
    if (updates.pixels) db.pixels = { ...(db.pixels || {}), ...updates.pixels };
  }

  writeDb(db);
  return db.pages[index];
}

function deletePage(id) {
  const db = readDb();
  if (db.pages.length <= 1) {
    return { success: false, message: 'VocÃª nÃ£o pode excluir a Ãºnica pÃ¡gina existente.' };
  }

  const pageIndex = db.pages.findIndex(p => p.id === id);
  if (pageIndex === -1) {
    return { success: false, message: 'PÃ¡gina nÃ£o encontrada.' };
  }

  const wasHome = db.pages[pageIndex].isHome;
  db.pages.splice(pageIndex, 1);

  // If we deleted the home page, set the first page as home
  if (wasHome && db.pages.length > 0) {
    db.pages[0].isHome = true;
  }

  writeDb(db);
  return { success: true, message: 'PÃ¡gina excluÃ­da com sucesso!' };
}

function setHomePage(id) {
  const db = readDb();
  const target = db.pages.find(p => p.id === id);
  if (!target) return { success: false, message: 'PÃ¡gina nÃ£o encontrada.' };

  db.pages.forEach(p => {
    p.isHome = (p.id === id);
  });

  // Sync target to root
  db.settings = { ...db.settings, ...target.settings };
  db.vsl = { ...db.vsl, ...target.vsl };
  db.plans = target.plans;
  db.orderBump = target.orderBump;
  db.sections = target.sections;
  db.faq = target.faq;
  db.pixels = target.pixels;

  writeDb(db);
  return { success: true, message: 'PÃ¡gina definida como Principal (Home) com sucesso!' };
}

module.exports = {
  init,
  getDbStatus,
  readDb,
  writeDb,
  saveMediaToPg,
  deleteMediaFromPg,
  ensureMediaOnDisk,
  defaultData,
  sanitizeSlug,
  getPagesList,
  getPageById,
  getPageBySlug,
  createPage,
  duplicatePage,
  updatePage,
  deletePage,
  setHomePage
};
