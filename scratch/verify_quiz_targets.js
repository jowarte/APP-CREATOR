const fs = require('fs');

const html = fs.readFileSync('views/quiz.html', 'utf8');

// 1. Check helper injection point
const helperTarget = 'var _qq = _qst.questions || [];';
if (!html.includes(helperTarget)) {
  console.error('❌ Could not find helperTarget');
  process.exit(1);
}

// 2. Check each replacement target
const targets = [
  'let _initStep=(_urlStep&&["cover","capture","q1","q2","q3","q4","q5","q6","simulator","result"].includes(_urlStep)?_urlStep:"cover");let[e,t]=ae.useState(_initStep)',
  'p("button",{onClick:()=>t("capture"),className:"glow-btn mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#39FF6A] px-5 py-4 text-[18px] font-black text-black shadow-xl',
  'v("button",{disabled:!w,onClick:()=>t("q1"),className:"mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#39FF6A] px-5 py-4 text-base font-black text-black transition enabled:hover:bg-[#B9FF4B] enabled:active:scale-[.98] disabled:cursor-not-allowed disabled:bg-[#2B372B] disabled:text-[#7A8A7A]",children:(_qcover.captureButtonText||_qcover.buttonText||"COMEÇAR SIMULAÇÃO →")})',
  'v("button",{onClick:()=>t("cover"),className:"mt-4 self-center text-sm font-bold text-[#A9BBA9] hover:text-white",children:"← Voltar para a capa"})',
  'p("button",{onClick:()=>t(e==="q1"?"capture":e==="q2"?"q1":e==="q3"?"q2":"q3"),className:"mb-3 flex w-fit items-center gap-1 text-sm font-bold text-[#A9BBA9] hover:text-white"',
  'onClick:()=>Os(e,Q,e==="q1"?"q2":e==="q2"?"q3":e==="q3"?"q4":"simulator",e==="q2"?"Exatamente! É isso que faz a recorrência funcionar \\uD83D\\uDCB0":void 0)',
  'v("button",{onClick:()=>t("q4"),className:"rounded-2xl border border-[#2B372B] bg-[#151915] px-4 py-3.5 font-bold hover:border-[#39FF6A]",children:"← Voltar"})',
  'v("button",{onClick:()=>t("result"),className:"flex items-center justify-center gap-1 rounded-2xl bg-[#39FF6A] px-4 py-3.5 font-black text-black hover:bg-[#B9FF4B]",children:"VER MEU RESULTADO →"})'
];

targets.forEach((target, i) => {
  const found = html.includes(target);
  console.log(`Target ${i + 1}: ${found ? '✅ FOUND' : '❌ NOT FOUND'}`);
  if (!found) {
    // print partial match
    console.log('   Preview:', target.slice(0, 60));
  }
});
