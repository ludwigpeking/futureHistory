// Builds glossary.md: every technology, event, forecast, milestone and ending in the chart, in English and Chinese.
// Descriptions are in glossary-terms.cjs; re-run after story-data.js is rebuilt to refresh the years and counts.
// Usage: node pipeline/build-glossary.cjs
const fs = require('fs');
const path = require('path');
const projectDirectory = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const terms = require('./glossary-terms.cjs');
global.window = {};
require(path.join(projectDirectory, 'story-data.js'));
const story = global.window.storyData;
const prologue = JSON.parse(fs.readFileSync(path.join(projectDirectory, 'pipeline/real-prologue.json'), 'utf8'));
const historyCount = story.iterations.length;

const yearsById = {};
story.iterations.forEach(function (iteration) {
  const seenInHistory = {};
  iteration.steps.forEach(function (step) {
    if (step.year === null || step.year === undefined || seenInHistory[step.nodeId]) return;
    seenInHistory[step.nodeId] = true;
    (yearsById[step.nodeId] = yearsById[step.nodeId] || []).push(step.year);
  });
});
function medianYearOf(nodeId) {
  const years = (yearsById[nodeId] || []).slice().sort(function (first, second) { return first - second; });
  return years.length ? years[Math.floor(years.length / 2)] : null;
}
function historyShareOf(nodeId) { return (yearsById[nodeId] || []).length; }
function plainLabel(label) {
  return label.replace(/\n/g, ' ').replace(/- /g, '-').toLowerCase().replace(/(^|[\s(\-&])([a-z])/g, function (whole, before, letter) { return before + letter.toUpperCase(); })
    .replace(/\bAi\b/g, 'AI').replace(/\bAgi\b/g, 'AGI').replace(/\bLlm\b/g, 'LLM').replace(/\bRlhf\b/g, 'RLHF').replace(/\bMl\b/g, 'ML').replace(/\bBci\b/g, 'BCI').replace(/\bOoda\b/g, 'OODA').replace(/\bUbi\b/g, 'UBI').replace(/\bR&d\b/g, 'R&D').replace(/\bDaga\b/g, 'DAGA').replace(/\bGen\.$/, 'Generation')
    .replace(/\bOpenai\b/g, 'OpenAI').replace(/\bDeepmind\b/g, 'DeepMind').replace(/\bAutogpt\b/g, 'AutoGPT').replace(/\bFlywire\b/g, 'FlyWire').replace(/\bTsmc\b/g, 'TSMC').replace(/\bUc\b/g, 'UC').replace(/\bIbm\b/g, 'IBM').replace(/\bMckinsey\b/g, 'McKinsey')
    .replace(/\b(Of|The|And|In|At|On|For|As|A|To)\b/g, function (word, match, offset) { return offset === 0 ? word : word.toLowerCase(); });
}
function escapeCell(text) { return String(text).replace(/\|/g, '\\|'); }
const missing = [];
function rowOf(nodeId, englishName, yearText) {
  const term = terms[nodeId];
  if (!term) { missing.push(nodeId); return ''; }
  return '| ' + escapeCell(englishName) + ' | ' + term[0] + ' | ' + yearText + ' | ' + escapeCell(term[1]) + ' | ' + escapeCell(term[2]) + ' |\n';
}
const tableHead = '| Term | 术语 | Year 年份 | English | 中文 |\n| --- | --- | --- | --- | --- |\n';
const realTechIds = {};
prologue.techs.forEach(function (tech) { realTechIds[tech.id] = true; });
const nodeById = {};
story.nodes.forEach(function (node) { nodeById[node.id] = node; });
function simulatedYearText(nodeId) {
  const medianYear = medianYearOf(nodeId);
  if (medianYear === null) return '—';
  return '~' + Math.floor(medianYear) + ' (' + historyShareOf(nodeId) + '/' + historyCount + ')';
}
function sortedByMedianYear(nodes) {
  return nodes.slice().sort(function (first, second) { return (medianYearOf(first.id) || 9999) - (medianYearOf(second.id) || 9999); });
}

let output = '# Glimpses of This Century — Terms · 术语表\n\n';
output += 'Every technology, event, forecast, milestone and ending on the chart, in English and Chinese. '
  + 'For the real past the year is when it happened; for the simulated future it is the median year across the ' + historyCount + ' histories, with how many histories it appears in.\n\n';
output += '图表中出现的所有技术、事件、预测、里程碑和结局的中英文说明。真实历史部分的年份是实际发生的年份；模拟未来部分的年份是 ' + historyCount + ' 段历史中的中位年份，括号内为出现该项的历史数。\n\n';
output += 'Generated from `story-data.js`; descriptions written for this list. 由 `story-data.js` 生成，说明文字为本表专门撰写。\n\n';

output += '## 1. Real technologies, 2015–2025 · 真实技术\n\n' + tableHead;
prologue.techs.slice().sort(function (first, second) { return first.year - second.year; }).forEach(function (tech) {
  output += rowOf(tech.id, plainLabel(tech.label), tech.year + ' · ' + plainLabel(tech.actor));
});
output += '\n## 2. Real events, 2016–2025 · 真实事件\n\n' + tableHead;
prologue.events.slice().sort(function (first, second) { return first.year - second.year; }).forEach(function (prologueEvent) {
  output += rowOf(prologueEvent.id, prologueEvent.label.replace(/\n/g, ' '), String(Math.floor(prologueEvent.year)));
});
output += '\n## 3. Simulated technologies · 模拟技术\n\nTechnologies the game\'s actors research after 2027. 2027 年之后游戏中各方研发的技术。\n\n' + tableHead;
sortedByMedianYear(story.nodes.filter(function (node) { return node.kind === 'tech' && !realTechIds[node.id]; })).forEach(function (node) {
  output += rowOf(node.id, plainLabel(node.label), simulatedYearText(node.id));
});
output += '\n## 4. Milestones · 里程碑\n\nThresholds of the game\'s world measures (0–100). 游戏世界指标（0–100）越过的门槛。\n\n' + tableHead;
sortedByMedianYear(story.nodes.filter(function (node) { return node.category === 'milestone'; })).forEach(function (node) {
  output += rowOf(node.id, node.label.replace(/\n/g, ' '), simulatedYearText(node.id));
});
output += '\n## 5. Published forecasts · 已发表的预测\n\nReal predictions, shown in a history when its conditions are met; the year is the forecast year. 真实的公开预测，在某段历史满足条件时出现；年份为原预测年份。\n\n'
  + '| Term | 术语 | Forecast 预测年份 | Source 来源 | English | 中文 |\n| --- | --- | --- | --- | --- | --- |\n';
const forecasts = JSON.parse(fs.readFileSync(path.join(projectDirectory, 'pipeline/forecasts.json'), 'utf8')).forecasts;
forecasts.slice().sort(function (first, second) { return first.year - second.year; }).forEach(function (forecast) {
  const term = terms[forecast.id];
  if (!term) { missing.push(forecast.id); return; }
  output += '| ' + escapeCell(forecast.label.replace(/\n/g, ' ')) + ' | ' + term[0] + ' | ' + forecast.year + ' (' + historyShareOf(forecast.id) + '/' + historyCount + ') | ' + plainLabel(forecast.source) + ' | ' + escapeCell(term[1]) + ' | ' + escapeCell(term[2]) + ' |\n';
});
output += '\n## 6. Simulated events · 模拟事件\n\nEvents fired by the game\'s engine, each caused by a technology. 由游戏引擎触发、各由某项技术引发的事件。\n\n' + tableHead;
sortedByMedianYear(story.nodes.filter(function (node) { return node.kind === 'event' && node.category === 'game'; })).forEach(function (node) {
  output += rowOf(node.id, node.label.replace(/\n/g, ' '), simulatedYearText(node.id));
});

// Regime changes are formulaic: explain the kinds instead of listing each.
const politicalNodes = story.nodes.filter(function (node) { return node.category === 'politics'; });
const kindCounts = {};
const kindExamples = {};
politicalNodes.forEach(function (node) {
  const kind = node.id.split('_')[2];
  kindCounts[kind] = (kindCounts[kind] || 0) + 1;
  kindExamples[kind] = kindExamples[kind] || node.label.replace(/\n/g, ' ');
});
const politicalKinds = {
  revolution: ['革命', 'Mass unrest overthrows the government and changes the regime.', '大规模动荡推翻政府，政体随之改变。'],
  coup: ['政变', 'The army or an inner circle seizes power.', '军队或权力核心夺取政权。'],
  uprising: ['起义', 'An armed or popular uprising ends the old regime.', '武装或民众起义终结旧政权。'],
  color: ['颜色革命', 'Peaceful mass protest, often supported from abroad, brings in democracy.', '常有外部支持的和平大规模抗议带来民主。'],
  negotiated: ['协商转型', 'Rulers and opposition agree a peaceful transition.', '统治者与反对派协商实现和平过渡。'],
  election: ['选举转型', 'An election brings to power a party that changes the regime.', '选举使一个改变政体的政党上台。'],
  selfcoup: ['自我政变', 'The ruler suspends the constitution to stay in power.', '执政者中止宪法以继续掌权。'],
  imposed: ['强加极权', 'The rulers impose total control on the country.', '统治者对全国强加全面控制。'],
  takeover: ['企业接管', 'A company\'s private army seizes a failing state and rules it as a company town (authoritarian rule).', '企业以私人武装夺取一个失败国家，把它当作公司城统治（威权统治）。'],
  opening: ['民主开放', 'An authoritarian government opens the way to democracy.', '威权政府主动开放，走向民主。'],
  other: ['其他', 'Another route to a new regime, such as rule hardening step by step.', '其他途径的政体变化，例如统治逐步收紧。'],
};
output += '\n## 7. Regime changes · 政权更迭\n\n' + politicalNodes.length + ' regime changes from the game\'s politics, named "<Kind> in <Country>" (e.g. "' + kindExamples.revolution + '"). The chart shows the more notable ones, at most one every three years.\n\n'
  + '游戏政治系统中的 ' + politicalNodes.length + ' 次政权更迭，命名为“<类型> in <国家>”。图表只显示较重要的，最多每三年一次。\n\n'
  + '| Kind | 类型 | Count 数量 | English | 中文 |\n| --- | --- | --- | --- | --- |\n';
Object.keys(kindCounts).sort(function (first, second) { return kindCounts[second] - kindCounts[first]; }).forEach(function (kind) {
  const description = politicalKinds[kind];
  if (!description) { missing.push('politics kind ' + kind); return; }
  output += '| ' + (kind === 'selfcoup' ? 'Self-coup' : kind.charAt(0).toUpperCase() + kind.slice(1)) + ' | ' + description[0] + ' | ' + kindCounts[kind] + ' | ' + description[1] + ' | ' + description[2] + ' |\n';
});
output += '\nRegimes 政体: **democracy** 民主; **authoritarian** 威权; **totalitarian** 极权; **anarcho-liberal** 无政府自由主义 (minimal state, market rule 最小国家、市场主导).\n';

output += '\n## 8. Endings · 结局\n\nHow a history ends; the tally is across the ' + historyCount + ' histories. 一段历史的结局；数量为 ' + historyCount + ' 段历史中的统计。\n\n'
  + '| Term | 术语 | Histories 历史数 | English | 中文 |\n| --- | --- | --- | --- | --- |\n';
const endingCounts = {};
story.iterations.forEach(function (iteration) { endingCounts['ending_' + iteration.ending] = (endingCounts['ending_' + iteration.ending] || 0) + 1; });
story.nodes.filter(function (node) { return node.kind === 'ending'; }).sort(function (first, second) { return (endingCounts[second.id] || 0) - (endingCounts[first.id] || 0); }).forEach(function (node) {
  output += rowOf(node.id, plainLabel(node.label), String(endingCounts[node.id] || 0));
});

const coveredIds = {};
story.nodes.forEach(function (node) { if (node.category !== 'politics' && !terms[node.id]) missing.push(node.id); coveredIds[node.id] = true; });
prologue.events.forEach(function (prologueEvent) { coveredIds[prologueEvent.id] = true; });
prologue.techs.forEach(function (tech) { coveredIds[tech.id] = true; });
forecasts.forEach(function (forecast) { coveredIds[forecast.id] = true; });
const unusedTerms = Object.keys(terms).filter(function (termId) { return !coveredIds[termId]; });
fs.writeFileSync(path.join(projectDirectory, 'glossary.md'), output);
console.log('missing: ' + JSON.stringify(Array.from(new Set(missing))));
console.log('unused: ' + JSON.stringify(unusedTerms));
console.log('rows: ' + (output.match(/^\| (?!---|Term|Kind)/gm) || []).length);
