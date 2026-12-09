const fs = require('fs');

const adminHtml = fs.readFileSync('views/admin.html', 'utf8');

// Check lines 950-1040
const pipelineTarget = '<!-- PIPELINE VISUAL DO FUNIL (TIMELINE HORIZONTAL COM STATUS) -->';
console.log('pipelineTarget found:', adminHtml.includes(pipelineTarget));

const renderFuncTarget = 'function populateFunnelStagesUI(quiz) {';
console.log('renderFuncTarget found:', adminHtml.includes(renderFuncTarget));
