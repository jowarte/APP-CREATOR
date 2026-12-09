const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const apiRoutes = require('./routes/api');
const db = require('./data/db');

const app = express();
const PORT = process.env.PORT || 3040;

// Trust reverse proxy (Dokploy / Traefik / Nginx)
app.set('trust proxy', 1);

// Aguarda o banco (Postgres) estar pronto antes de atender requisicoes
const dbReady = db.init().catch(e => console.error('[db] init erro:', e)).then(() => ensureMiniAppPage());

// Garante que a pagina "Mini App em 5 Minutos" exista na lista de paginas do painel (/adm)
function ensureMiniAppPage() {
  try {
    const data = db.readDb();
    if (!Array.isArray(data.pages)) data.pages = [];
    const defaultMiniVsl = {
      badge: 'VSL • 5 MINUTOS',
      title: 'Veja como montar sua loja em 5 minutos',
      description: 'Eu te mostrando o passo a passo, do zero, sem enrolação.',
      videoType: 'youtube',
      youtubeUrl: '',
      youtubeId: '',
      uploadedVideoUrl: '',
      customEmbedUrl: '',
      posterImage: '/images/miniapp_hero_criando.jpg',
      durationLabel: '05:00',
      buttonLabel: 'Prévia • toque para reproduzir',
      aspectRatio: '16:9',
      videoFitting: 'cover',
      hideProgressBar: true,
      mobileDifferentVideo: false,
      mobileVideoType: 'youtube',
      mobileYoutubeUrl: '',
      mobileYoutubeId: '',
      mobileUploadedVideoUrl: '',
      delayEnabled: false,
      delayMinutes: 3,
      delaySeconds: 0,
      delayTrigger: 'load',
      delayRememberVisitor: true
    };
    const existing = data.pages.find(p => p.id === 'page_miniapp');
    if (existing) {
      if (!existing.vsl) {
        existing.vsl = defaultMiniVsl;
        db.writeDb(data);
        console.log('[db] Config VSL padrao adicionada na pagina Mini App.');
      }
      return;
    }
    data.pages.forEach(p => { p.isHome = false; });
    data.pages.push({
      id: 'page_miniapp',
      name: 'Mini App em 5 Minutos — Página de Vendas',
      slug: 'mini-app',
      template: 'miniapp',
      isHome: true,
      status: 'active',
      views: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      vsl: defaultMiniVsl,
      pixels: { facebookPixelId: '', googleAnalyticsId: '', tiktokPixelId: '', salesCheckoutEvent: 'InitiateCheckout', customHead: '', customBody: '' }
    });
    db.writeDb(data);
    console.log('[db] Pagina Mini App adicionada e definida como principal.');
  } catch (e) { console.error('[db] ensureMiniAppPage erro:', e); }
}
app.use((req, res, next) => { dbReady.then(() => next()); });

// Middleware
app.use(cors());
app.use(cookieParser());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Restaura sob demanda qualquer midia de /uploads/ do Postgres caso o container tenha acabado de subir
app.use('/uploads', async (req, res, next) => {
  try {
    await db.ensureMediaOnDisk('/uploads' + req.path);
  } catch (e) {}
  next();
});

// Static assets
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api', apiRoutes);

// Page Routes
function serveSalesPage(req, res, slug = 'home') {
  try {
    const currentDb = db.readDb();
    let targetPage = null;
    if (slug && slug !== 'home') {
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

    const publicConfig = {
      pageInfo: targetPage ? { id: targetPage.id, name: targetPage.name, slug: targetPage.slug } : { id: 'p_home', slug: 'home' },
      settings,
      vsl,
      plans,
      orderBump,
      sections,
      faq,
      pixels,
      quiz: currentDb.quiz
    };

    if (targetPage && targetPage.template === 'miniapp') {
      let miniHtml = fs.readFileSync(path.join(__dirname, 'views', 'sales-miniapp.html'), 'utf8');
      const miniInjection = `<script id="sales-page-ssr-config">window.__INITIAL_CONFIG__ = ${JSON.stringify(publicConfig)};</script>\n`;
      miniHtml = miniHtml.replace(/<head>/i, '<head>\n' + miniInjection);
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(miniHtml);
    }

    const isReconexaoPage = !!(targetPage && (targetPage.template === 'reconexao' || targetPage.slug === 'reconexao' || targetPage.id === 'page_reconexao'));
    const viewFile = isReconexaoPage ? 'sales-reconexao.html' : 'index.html';
    let html = fs.readFileSync(path.join(__dirname, 'views', viewFile), 'utf8');
    const injection = `<script id="sales-page-ssr-config">window.__INITIAL_CONFIG__ = ${JSON.stringify(publicConfig)};</script>\n`;
    html = html.replace(/<head>/i, '<head>\n' + injection);

    // SSR Pre-render VSL aspect ratio and frame
    const aspect = (vsl && vsl.aspectRatio) || '4:5';
    const fitting = (vsl && vsl.videoFitting === 'cover') ? 'object-cover' : 'object-contain';
    const defaultVslClass = isReconexaoPage
      ? 'class="relative aspect-[9/16] w-full max-w-[310px] sm:max-w-[340px] mx-auto rounded-[36px] overflow-hidden border-4 border-[#E85D5A]/45 bg-[#1a0f0e] shadow-[0_20px_50px_rgba(232,93,90,0.22)] group cursor-pointer transition-all duration-300"'
      : 'class="relative aspect-[9/16] w-full max-w-[310px] sm:max-w-[340px] mx-auto rounded-[36px] overflow-hidden border-4 border-[#2dff8a]/50 bg-black shadow-[0_0_50px_rgba(45,255,138,0.25)] group cursor-pointer transition-all duration-300"';

    if (aspect === '4:5') {
      const class45 = isReconexaoPage
        ? 'class="relative aspect-[4/5] w-full max-w-[380px] sm:max-w-[430px] mx-auto rounded-[28px] overflow-hidden border-2 border-[#E85D5A]/45 bg-[#1a0f0e] shadow-[0_20px_50px_rgba(232,93,90,0.22)] group cursor-pointer transition-all duration-300"'
        : 'class="relative aspect-[4/5] w-full max-w-[380px] sm:max-w-[430px] mx-auto rounded-[28px] overflow-hidden border-2 border-[#2dff8a]/40 bg-black shadow-[0_0_40px_rgba(45,255,138,0.2)] group cursor-pointer transition-all duration-300"';
      html = html.replace(defaultVslClass, class45);
      html = html.replace('id="vslPhoneNotch"', 'id="vslPhoneNotch" class="hidden"');
      html = html.replace('id="vslPhoneHomeBar"', 'id="vslPhoneHomeBar" class="hidden"');
    } else if (aspect === '16:9') {
      const class169 = isReconexaoPage
        ? 'class="relative aspect-video w-full max-w-4xl mx-auto rounded-2xl overflow-hidden border border-[var(--line)] bg-[#1a0f0e] shadow-2xl group cursor-pointer transition-all duration-300"'
        : 'class="relative aspect-video w-full max-w-4xl mx-auto rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl group cursor-pointer transition-all duration-300"';
      html = html.replace(defaultVslClass, class169);
      html = html.replace('id="vslPhoneNotch"', 'id="vslPhoneNotch" class="hidden"');
      html = html.replace('id="vslPhoneHomeBar"', 'id="vslPhoneHomeBar" class="hidden"');
    }

    if (vsl && vsl.posterImage) {
      const customPosterHtml = `<img id="dynVslPoster" src="${vsl.posterImage}" class="h-full w-full ${fitting} bg-black opacity-90 group-hover:scale-105 transition duration-500">`;
      html = html.replace('<img id="dynVslPoster" src="/images/hero_gym_woman.webp" class="h-full w-full object-cover bg-black opacity-90 group-hover:scale-105 transition duration-500">', customPosterHtml);
    } else if (vsl && vsl.videoType === 'upload' && vsl.uploadedVideoUrl) {
      const videoPosterHtml = `<video src="${vsl.uploadedVideoUrl}#t=0.001" preload="metadata" muted playsinline class="h-full w-full ${fitting} bg-black opacity-85 pointer-events-none group-hover:scale-105 transition duration-500"></video>`;
      html = html.replace('<img id="dynVslPoster" src="/images/hero_gym_woman.webp" class="h-full w-full object-cover bg-black opacity-90 group-hover:scale-105 transition duration-500">', videoPosterHtml);
    }

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    console.error('Error in serveSalesPage:', err);
    res.sendFile(path.join(__dirname, 'views', 'index.html'));
  }
}

// Página principal: Mini App em 5 Minutos (página anterior continua em /p/home)
app.get('/', (req, res) => {
  serveSalesPage(req, res, 'home');
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

app.get('/adm', (req, res) => {
  const token = req.cookies && req.cookies.admin_token;
  if (token !== 'appmake_session_authenticated') {
    return res.redirect('/login');
  }
  res.sendFile(path.join(__dirname, 'views', 'admin.html'));
});

// App Reconecção Unificado (com Jogos + Jornada 7/21 Dias, sem botão de Admin)
app.get(['/app', '/reconexao-app'], (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'app-reconexao.html'));
});

// Dedicated /quiz route (Quiz-Fit-App-Revenda gamificado com injeção dinâmica de etapas)
function serveQuiz(req, res, slug, options = {}) {
  try {
    const currentDb = db.readDb();
    let quiz = null;
    if (slug && slug !== 'quiz') {
      quiz = (currentDb.quizzes || []).find(q => q.slug.toLowerCase() === slug.toLowerCase());
    }
    if (!quiz) {
      quiz = (currentDb.quizzes || []).find(q => q.isDefault) || (currentDb.quizzes && currentDb.quizzes[0]) || {};
    }

    const isFitAppQuiz = (quiz.template === 'fitapp' || quiz.id === 'quiz_revenda_fitapp');
    const defaultFlow = isFitAppQuiz
      ? ['cover', 'simulator', 'capture', 'questions', 'result']
      : ['cover', 'questions', 'simulator', 'capture', 'result'];

    const quizConf = {
      id: quiz.id,
      name: quiz.name,
      slug: quiz.slug,
      template: isFitAppQuiz ? 'fitapp' : 'reconexao',
      isStandaloneSimulator: !!options.isStandaloneSimulator,
      title: quiz.title,
      subtitle: quiz.subtitle,
      redirectUrl: (quiz.stages && quiz.stages.result && quiz.stages.result.redirectUrl !== undefined) ? quiz.stages.result.redirectUrl : (quiz.redirectUrl !== undefined ? quiz.redirectUrl : '/'),
      captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl !== undefined) ? quiz.stages.cover.captureRedirectUrl : (quiz.captureRedirectUrl || ''),
      captureTitle: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureTitle) || (isFitAppQuiz ? 'Pra eu te mostrar seu resultado personalizado...' : 'Onde eu te mando sua análise completa?'),
      captureBadge: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureBadge) || (isFitAppQuiz ? 'Passo 1 de 2' : 'QUASE LÁ • SEU PADRÃO JÁ ESTÁ QUASE PRONTO'),
      capturePixelEvent: (quiz.stages && quiz.stages.cover && quiz.stages.cover.capturePixelEvent) || quiz.capturePixelEvent || 'Lead',
      captureCustomEventName: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureCustomEventName) || quiz.captureCustomEventName || '',
      ctaText: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaText) || quiz.ctaText || (isFitAppQuiz ? 'VER COMO FUNCIONA →' : ''),
      ctaSubText: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaSubText !== undefined) ? quiz.stages.result.ctaSubText : (isFitAppQuiz ? 'VER APRESENTAÇÃO EM VÍDEO' : ''),
      ctaEvent: (quiz.stages && quiz.stages.result && quiz.stages.result.ctaEvent) || quiz.ctaEvent || 'ViewContent',
      flowOrder: quiz.flowOrder || (quiz.stages && quiz.stages.flowOrder) || defaultFlow,
      facebookPixelId: quiz.facebookPixelId !== undefined ? quiz.facebookPixelId : '',
      hasMetaCapi: !!(quiz.metaAccessToken),
      googleAnalyticsId: quiz.googleAnalyticsId !== undefined ? quiz.googleAnalyticsId : '',
      tiktokPixelId: quiz.tiktokPixelId !== undefined ? quiz.tiktokPixelId : '',
      customHead: quiz.customHead || '',
      stages: quiz.stages || null
    };

    const viewFile = isFitAppQuiz ? 'quiz.html' : 'quiz-reconexao.html';
    let html = fs.readFileSync(path.join(__dirname, 'views', viewFile), 'utf8');
    const injection = `<script id="quiz-ssr-config">window.__QUIZ_CONFIG__ = ${JSON.stringify(quizConf)};</script>\n`;
    html = html.replace('</head>', injection + '</head>');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (err) {
    console.error('Error in serveQuiz:', err);
    res.sendFile(path.join(__dirname, 'views', 'quiz-reconexao.html'));
  }
}

// Rota direta para o Simulador Independente
app.get('/simulador', (req, res) => {
  req.query.step = 'simulator';
  serveQuiz(req, res, 'quiz', { isStandaloneSimulator: true });
});

app.get('/quiz', (req, res) => serveQuiz(req, res, 'quiz'));
app.get('/quiz/:slug', (req, res) => serveQuiz(req, res, req.params.slug));

// Prefix route for specific pages: /p/:slug
app.get('/p/:slug', (req, res) => {
  serveSalesPage(req, res, req.params.slug);
});

// Dynamic slug route for custom pages (e.g. /black-friday or /personal)
app.get('/:slug', (req, res, next) => {
  const { slug } = req.params;
  const reserved = ['api', 'adm', 'login', 'quiz', 'app', 'reconexao-app', 'p', 'uploads', 'images', 'css', 'js', 'favicon.ico'];
  if (reserved.includes(slug.toLowerCase())) {
    return next();
  }

  const page = db.getPageBySlug(slug);
  if (page) {
    return serveSalesPage(req, res, slug);
  }

  next();
});

// 404 handler - fallback to home
app.use((req, res) => {
  res.redirect('/');
});

// Process error handling (Prevent unexpected container crashes)
process.on('uncaughtException', (err) => {
  console.error('[SERVER CRITICAL] Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[SERVER CRITICAL] Unhandled Rejection:', reason);
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 AppMake Server rodando com sucesso na porta ${PORT}`);
  console.log(`🌐 Página de Vendas:  http://localhost:${PORT}/`);
  console.log(`🔒 Painel /adm:       http://localhost:${PORT}/adm`);
  console.log(`🔑 Login Admin:       admin / 123`);
  console.log(`====================================================`);
});

// Configure server timeouts for large video file uploads (up to 30 minutes)
server.timeout = 30 * 60 * 1000;
server.keepAliveTimeout = 120 * 1000;
server.headersTimeout = 30 * 60 * 1000;
server.requestTimeout = 30 * 60 * 1000;
