const fs = require('fs');

console.log('=== 1. Updating views/admin.html ===');
let adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// A. Insert Title & Badge inputs in Capture Form section
const captureSectionAnchor = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-font text-[#2dff8a]"></i> Texto do Botão do Formulário
                  </label>`;

const captureTitleInputs = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="md:col-span-2">
                  <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-heading text-[#2dff8a]"></i> Título do Formulário de Captura (Headline)
                  </label>
                  <input type="text" id="captureTitle" placeholder="Ex: Pra eu te mostrar seu resultado personalizado..." class="w-full px-4 py-2.5 bg-black/50 border border-white/10 rounded-xl text-white text-xs font-bold focus:border-[#2dff8a]">
                  <p class="text-[11px] text-gray-400 mt-1">Título principal exibido no topo da tela do formulário de captura.</p>
                </div>

                <div class="md:col-span-2">
                  <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-tag text-[#2dff8a]"></i> Selo / Etiqueta Superior do Formulário
                  </label>
                  <input type="text" id="captureBadge" placeholder="Ex: Passo 1 de 2 ou Acesso Exclusivo" class="w-full px-4 py-2 bg-black/50 border border-white/10 rounded-xl text-white text-xs focus:border-[#2dff8a]">
                  <p class="text-[11px] text-gray-400 mt-1">Etiqueta exibida acima do título (Ex: Passo 1 de 2).</p>
                </div>

                <div>
                  <label class="block text-xs font-bold uppercase text-white mb-1 flex items-center gap-1.5">
                    <i class="fa-solid fa-font text-[#2dff8a]"></i> Texto do Botão do Formulário
                  </label>`;

if (adminHtml.includes(captureSectionAnchor) && !adminHtml.includes('id="captureTitle"')) {
  adminHtml = adminHtml.replace(captureSectionAnchor, captureTitleInputs);
  console.log('✅ Added captureTitle and captureBadge inputs to admin.html');
} else {
  console.log('⚠️ Could not find captureSectionAnchor or already added in admin.html');
}

// B. Populate in renderQuizStages
const populateTarget = `document.getElementById('captureButtonText').value = cov.captureButtonText || cov.buttonText || 'COMEÇAR SIMULAÇÃO →';`;
const populateCode = `document.getElementById('captureTitle').value = cov.captureTitle || 'Pra eu te mostrar seu resultado personalizado...';
      if (document.getElementById('captureBadge')) {
        document.getElementById('captureBadge').value = cov.captureBadge || 'Passo 1 de 2';
      }
      document.getElementById('captureButtonText').value = cov.captureButtonText || cov.buttonText || 'COMEÇAR SIMULAÇÃO →';`;

if (adminHtml.includes(populateTarget) && !adminHtml.includes("document.getElementById('captureTitle').value")) {
  adminHtml = adminHtml.replace(populateTarget, populateCode);
  console.log('✅ Added captureTitle and captureBadge population in admin.html');
} else {
  console.log('⚠️ Could not find populateTarget or already added');
}

// C. Save in saveQuizStages
const saveTarget = `buttonText: document.getElementById('captureButtonText').value.trim() || 'COMEÇAR SIMULAÇÃO →',`;
const saveCode = `captureTitle: document.getElementById('captureTitle') ? document.getElementById('captureTitle').value.trim() : 'Pra eu te mostrar seu resultado personalizado...',
        captureBadge: document.getElementById('captureBadge') ? document.getElementById('captureBadge').value.trim() : 'Passo 1 de 2',
        buttonText: document.getElementById('captureButtonText').value.trim() || 'COMEÇAR SIMULAÇÃO →',`;

if (adminHtml.includes(saveTarget) && !adminHtml.includes("captureTitle: document.getElementById('captureTitle')")) {
  adminHtml = adminHtml.replace(saveTarget, saveCode);
  console.log('✅ Added captureTitle and captureBadge to saveQuizStages in admin.html');
} else {
  console.log('⚠️ Could not find saveTarget or already added');
}

fs.writeFileSync('views/admin.html', adminHtml, 'utf8');


console.log('=== 2. Updating views/quiz.html ===');
let quizHtml = fs.readFileSync('views/quiz.html', 'utf8');

const oldCaptureHeader = `v("p",{className:"text-xs font-bold uppercase tracking-widest text-[#39FF6A]",children:"Passo 1 de 2"}),v("h2",{className:"font-display text-[clamp(1.75rem,7vw,2.5rem)] font-extrabold leading-[1.02]",children:"Pra eu te mostrar seu resultado personalizado..."})`;
const newCaptureHeader = `v("p",{className:"text-xs font-bold uppercase tracking-widest text-[#39FF6A]",children:(_qcover.captureBadge || "Passo 1 de 2")}),v("h2",{className:"font-display text-[clamp(1.75rem,7vw,2.5rem)] font-extrabold leading-[1.02]",children:_renderCoverTitle(_qcover.captureTitle || "Pra eu te mostrar seu resultado personalizado...")})`;

if (quizHtml.includes(oldCaptureHeader)) {
  quizHtml = quizHtml.replace(oldCaptureHeader, newCaptureHeader);
  console.log('✅ Updated capture screen header in quiz.html to use dynamic title and badge');
} else {
  console.log('⚠️ Could not find oldCaptureHeader in quiz.html');
}

fs.writeFileSync('views/quiz.html', quizHtml, 'utf8');


console.log('=== 3. Updating server.js ===');
let serverJs = fs.readFileSync('server.js', 'utf8');

const srvAnchor = `captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',`;
const srvNewProps = `captureRedirectUrl: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureRedirectUrl) || quiz.captureRedirectUrl || '',
      captureTitle: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureTitle) || 'Pra eu te mostrar seu resultado personalizado...',
      captureBadge: (quiz.stages && quiz.stages.cover && quiz.stages.cover.captureBadge) || 'Passo 1 de 2',`;

if (serverJs.includes(srvAnchor) && !serverJs.includes('captureTitle:')) {
  serverJs = serverJs.replace(srvAnchor, srvNewProps);
  console.log('✅ Added captureTitle and captureBadge to server.js quizConf');
}

fs.writeFileSync('server.js', serverJs, 'utf8');


console.log('=== 4. Updating data/db.json and data/db.seed.json ===');
['data/db.json', 'data/db.seed.json'].forEach(f => {
  if (fs.existsSync(f)) {
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (d.quizzes && d.quizzes[0]) {
      if (!d.quizzes[0].stages) d.quizzes[0].stages = {};
      if (!d.quizzes[0].stages.cover) d.quizzes[0].stages.cover = {};
      d.quizzes[0].stages.cover.captureTitle = d.quizzes[0].stages.cover.captureTitle || 'Pra eu te mostrar seu resultado personalizado...';
      d.quizzes[0].stages.cover.captureBadge = d.quizzes[0].stages.cover.captureBadge || 'Passo 1 de 2';
      fs.writeFileSync(f, JSON.stringify(d, null, 2), 'utf8');
      console.log('✅ Initialized captureTitle and captureBadge in ' + f);
    }
  }
});

console.log('🎉 Update script complete!');
