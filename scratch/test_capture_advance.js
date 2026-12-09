// Test empty URL behavior
let steppedTo = null;
const setStepFn = (s) => { steppedTo = s; };

function simulateAdvance(altUrl, nextStep, nameVal, phoneVal) {
  steppedTo = null;
  const _qcover = { captureRedirectUrl: altUrl };
  const _qc = {};
  
  const alt = (_qcover.captureRedirectUrl || _qc.captureRedirectUrl || '').trim();
  if (alt) {
    const target = new URL(alt, 'https://appmake.online');
    if (nameVal) target.searchParams.set('name', nameVal);
    if (phoneVal) target.searchParams.set('phone', phoneVal.replace(/\D/g, ''));
    return { redirected: true, url: target.toString() };
  } else {
    setStepFn(nextStep);
    return { redirected: false, step: steppedTo };
  }
}

console.log('--- TEST 1: Empty URL (normal quiz flow) ---');
const r1 = simulateAdvance('', 'q1', 'Lucas', '11999999999');
console.log('Result 1:', r1);

console.log('\n--- TEST 2: Filled URL (https://checkout.cakto.com.br/123) ---');
const r2 = simulateAdvance('https://checkout.cakto.com.br/123', 'q1', 'Lucas Silva', '(11) 98888-7777');
console.log('Result 2:', r2);

console.log('\n--- TEST 3: Relative URL (/vsl) ---');
const r3 = simulateAdvance('/vsl', 'q1', 'Lucas Silva', '11988887777');
console.log('Result 3:', r3);

if (r1.redirected === false && r1.step === 'q1' && r2.redirected === true && r2.url.includes('phone=11988887777') && r3.redirected === true) {
  console.log('\n🎉 ALL LOGIC TESTS PASSED PERFECTLY!');
} else {
  console.error('❌ Test failure');
  process.exit(1);
}
