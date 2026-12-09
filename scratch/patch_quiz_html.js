const fs = require('fs');

let html = fs.readFileSync('views/quiz.html', 'utf8');

// 1. Inject helpers after _qq declaration
const helperTarget = 'var _qq = _qst.questions || [];';
const helperAddition = `var _qq = _qst.questions || [];
var _flowBlocks = (_qc.flowOrder && Array.isArray(_qc.flowOrder) && _qc.flowOrder.length >= 3)
  ? _qc.flowOrder
  : ((_qst && _qst.flowOrder) || ['cover', 'simulator', 'capture', 'questions', 'result']);
function _buildStepsList(blocks, numQ) {
  var list = [];
  var clean = (blocks || []).slice();
  if (!clean.includes('cover')) clean.unshift('cover');
  if (!clean.includes('result')) clean.push('result');
  clean.forEach(function(b) {
    if (b === 'questions') {
      for (var i = 1; i <= (numQ || 4); i++) list.push('q' + i);
    } else {
      list.push(b);
    }
  });
  return list;
}
var _allQuizSteps = _buildStepsList(_flowBlocks, (_qq && _qq.length) || 4);
function _getNextQuizStep(cur) {
  var idx = _allQuizSteps.indexOf(cur);
  if (idx !== -1 && idx < _allQuizSteps.length - 1) return _allQuizSteps[idx + 1];
  return 'result';
}
function _getPrevQuizStep(cur) {
  var idx = _allQuizSteps.indexOf(cur);
  if (idx > 0) return _allQuizSteps[idx - 1];
  return 'cover';
}`;

html = html.replace(helperTarget, helperAddition);

// 2. Replacements
const replacements = [
  {
    target: 'let _initStep=(_urlStep&&["cover","capture","q1","q2","q3","q4","q5","q6","simulator","result"].includes(_urlStep)?_urlStep:"cover");let[e,t]=ae.useState(_initStep)',
    replacement: 'let _initStep=(_urlStep&&_allQuizSteps.includes(_urlStep)?_urlStep:"cover");let[e,t]=ae.useState(_initStep)'
  },
  {
    target: 'p("button",{onClick:()=>t("capture"),className:"glow-btn mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#39FF6A] px-5 py-4 text-[18px] font-black text-black shadow-xl',
    replacement: 'p("button",{onClick:()=>t(_getNextQuizStep("cover")),className:"glow-btn mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#39FF6A] px-5 py-4 text-[18px] font-black text-black shadow-xl'
  },
  {
    target: 'v("button",{disabled:!w,onClick:()=>t("q1"),className:"mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#39FF6A] px-5 py-4 text-base font-black text-black transition enabled:hover:bg-[#B9FF4B] enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:bg-[#2B372B] disabled:text-[#7A8A7A]",children:(_qcover.captureButtonText||_qcover.buttonText||"COMEÇAR SIMULAÇÃO →")})',
    replacement: 'v("button",{disabled:!w,onClick:()=>t(_getNextQuizStep("capture")),className:"mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#39FF6A] px-5 py-4 text-base font-black text-black transition enabled:hover:bg-[#B9FF4B] enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:bg-[#2B372B] disabled:text-[#7A8A7A]",children:(_qcover.captureButtonText||_qcover.buttonText||(_getNextQuizStep("capture")==="simulator"?"COMEÇAR SIMULAÇÃO →":"CONTINUAR →"))})'
  },
  {
    target: 'v("button",{onClick:()=>t("cover"),className:"mt-4 self-center text-sm font-bold text-[#A9BBA9] hover:text-white",children:"← Voltar para a capa"})',
    replacement: 'v("button",{onClick:()=>t(_getPrevQuizStep("capture")),className:"mt-4 self-center text-sm font-bold text-[#A9BBA9] hover:text-white",children:(_getPrevQuizStep("capture")==="cover"?"← Voltar para a capa":"← Voltar")})'
  },
  {
    target: 'p("button",{onClick:()=>t(e==="q1"?"capture":e==="q2"?"q1":e==="q3"?"q2":"q3"),className:"mb-3 flex w-fit items-center gap-1 text-sm font-bold text-[#A9BBA9] hover:text-white"',
    replacement: 'p("button",{onClick:()=>t(_getPrevQuizStep(e)),className:"mb-3 flex w-fit items-center gap-1 text-sm font-bold text-[#A9BBA9] hover:text-white"'
  },
  {
    target: 'onClick:()=>Os(e,Q,e==="q1"?"q2":e==="q2"?"q3":e==="q3"?"q4":"simulator",e==="q2"?"Exatamente! É isso que faz a recorrência funcionar \\uD83D\\uDCB0":void 0)',
    replacement: 'onClick:()=>Os(e,Q,_getNextQuizStep(e),e==="q2"?"Exatamente! É isso que faz a recorrência funcionar \\uD83D\\uDCB0":void 0)'
  },
  {
    target: 'v("button",{onClick:()=>t("q4"),className:"rounded-2xl border border-[#2B372B] bg-[#151915] px-4 py-3.5 font-bold hover:border-[#39FF6A]",children:"← Voltar"})',
    replacement: 'v("button",{onClick:()=>t(_getPrevQuizStep("simulator")),className:"rounded-2xl border border-[#2B372B] bg-[#151915] px-4 py-3.5 font-bold hover:border-[#39FF6A]",children:(_getPrevQuizStep("simulator")==="cover"?"← Voltar para a capa":"← Voltar")})'
  },
  {
    target: 'v("button",{onClick:()=>t("result"),className:"flex items-center justify-center gap-1 rounded-2xl bg-[#39FF6A] px-4 py-3.5 font-black text-black hover:bg-[#B9FF4B]",children:"VER MEU RESULTADO →"})',
    replacement: 'v("button",{onClick:()=>t(_getNextQuizStep("simulator")),className:"flex items-center justify-center gap-1 rounded-2xl bg-[#39FF6A] px-4 py-3.5 font-black text-black hover:bg-[#B9FF4B]",children:(_getNextQuizStep("simulator")==="capture"?"AVANÇAR PARA O CADASTRO →":(_qsim.ctaText||"VER MEU RESULTADO →"))})'
  }
];

replacements.forEach((rep, idx) => {
  if (!html.includes(rep.target)) {
    console.error(`❌ Replacement ${idx + 1} target not found!`);
    process.exit(1);
  }
  html = html.replace(rep.target, rep.replacement);
  console.log(`✅ Replaced ${idx + 1}`);
});

fs.writeFileSync('views/quiz.html', html, 'utf8');
console.log('🎉 views/quiz.html successfully patched and saved!');
