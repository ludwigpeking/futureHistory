// Builds one text-only slide (1920×1080) of what the engine behind the sheet holds: its technology tree, its ledger
// of roles with their figures at the start, and the event log of one played game. The game is not named.
// Usage: node pipeline/build-game-sheet.mjs <gameDirectory> <history.json> <output.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [gameDirectory, historyPath, outputPath] = process.argv.slice(2);
const techModule = await import(pathToFileURL(join(gameDirectory, 'engine', 'techData.js')).href);
const engine = await import(pathToFileURL(join(gameDirectory, 'engine', 'index.js')).href);
const worldModule = await import(pathToFileURL(join(gameDirectory, 'engine', 'world.js')).href);
const schemaModule = await import(pathToFileURL(join(gameDirectory, 'engine', 'schema.js')).href);
const loaderModule = await import(pathToFileURL(join(gameDirectory, 'tools', 'loadGameData.mjs')).href);
const gameData = loaderModule.loadGameData();
const history = JSON.parse(readFileSync(historyPath, 'utf8'));
// A recorded game is kept as the part before its fork and the part after it; the log is both.
const recordedParts = [history.shared, history.branches[0]].filter(Boolean);
const playedGame = { events: [], regimeChanges: [] };
for (const part of recordedParts) { playedGame.events = playedGame.events.concat(part.events || []); playedGame.regimeChanges = playedGame.regimeChanges.concat(part.regimeChanges || []); }

const LOG_LINES_PER_COLUMN = 47;
const START_YEAR = 2027;
const SEASON_NAMES = ['Winter', 'Spring', 'Summer', 'Autumn'];

function escapeHtml(text) { return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
// Names in the game carry a flag or an icon in front; the sheet is text only.
function plainText(text) { return String(text).replace(/[^\p{L}\p{N}\s.,:&/()'’+-]/gu, '').replace(/\s+/g, ' ').trim(); }
function shareText(share) { return Math.round(100 * share) + '%'; }
function turnNumberOf(year) { return Math.round((year - START_YEAR) * engine.TURNS_PER_YEAR) + 1; }
function seasonYearText(year) { return SEASON_NAMES[Math.round((year % 1) * 4) % 4] + ' ' + Math.floor(year + 1e-6); }

// ── The technology tree, in the shape the game draws it: one row per tier, one column per lane, a box per
// technology, and an elbowed arrow from each technology to what builds on it. Sizes are the game's own. ──
const techById = {};
for (const tech of techModule.TECHS) techById[tech.id] = tech;
const TREE_BOX_WIDTH = 114;
const TREE_BOX_HEIGHT = 62;
const TREE_COLUMN_GAP = 12;
const TREE_TIER_GAP = 16;
const TREE_LABEL_FONT_PIXELS = 12.5;
const TREE_LABEL_LINE_PIXELS = 14;
const TREE_LABEL_CHARACTERS_PER_LINE = 17;
const tierCount = Math.max.apply(null, techModule.TECHS.map(function (tech) { return tech.tier; })) + 1;
const laneCount = Math.max.apply(null, techModule.TECHS.map(function (tech) { return tech.col; })) + 1;
const treeWidth = laneCount * TREE_BOX_WIDTH + (laneCount - 1) * TREE_COLUMN_GAP;
const treeHeight = tierCount * TREE_BOX_HEIGHT + (tierCount - 1) * TREE_TIER_GAP;
function boxLeft(tech) { return tech.col * (TREE_BOX_WIDTH + TREE_COLUMN_GAP); }
function boxTop(tech) { return tech.tier * (TREE_BOX_HEIGHT + TREE_TIER_GAP); }
function wrappedLabel(name) {
  const lines = [];
  let currentLine = '';
  name.split(' ').forEach(function (word) {
    const candidate = currentLine ? currentLine + ' ' + word : word;
    if (candidate.length <= TREE_LABEL_CHARACTERS_PER_LINE || !currentLine) currentLine = candidate;
    else { lines.push(currentLine); currentLine = word; }
  });
  if (currentLine) lines.push(currentLine);
  return lines;
}
// One technology is picked out, with everything that has to be reached before it: its parents, their parents, and so on.
const HIGHLIGHTED_TECH_ID = 'labor_displacement';
const highlightedTechIds = {};
(function collectPrerequisites(techId) {
  if (highlightedTechIds[techId] || !techById[techId]) return;
  highlightedTechIds[techId] = true;
  (techById[techId].pre || []).forEach(collectPrerequisites);
})(HIGHLIGHTED_TECH_ID);
let treeMarkup = '';
let highlightedLinkMarkup = '';
for (let tierNumber = 0; tierNumber < tierCount; tierNumber++) {
  const bandTop = tierNumber * (TREE_BOX_HEIGHT + TREE_TIER_GAP) - TREE_TIER_GAP / 2;
  treeMarkup += '<rect class="band' + (tierNumber % 2 ? ' odd' : '') + '" x="-14" y="' + bandTop + '" width="' + (treeWidth + 28) + '" height="' + (TREE_BOX_HEIGHT + TREE_TIER_GAP) + '"/>';
}
techModule.TECHS.forEach(function (tech) {
  (tech.pre || []).forEach(function (prerequisiteId) {
    const parent = techById[prerequisiteId];
    if (!parent) return;
    const fromX = boxLeft(parent) + TREE_BOX_WIDTH / 2;
    const fromY = boxTop(parent) + TREE_BOX_HEIGHT;
    const toX = boxLeft(tech) + TREE_BOX_WIDTH / 2;
    const toY = boxTop(tech);
    const elbowY = fromY + (toY - fromY) * 0.45;
    const route = Math.abs(fromX - toX) < 2 ? 'M' + fromX + ' ' + (fromY + 1) + 'L' + toX + ' ' + (toY - 1)
      : 'M' + fromX + ' ' + (fromY + 1) + 'L' + fromX + ' ' + elbowY.toFixed(1) + 'L' + toX + ' ' + elbowY.toFixed(1) + 'L' + toX + ' ' + (toY - 1);
    const isOnThePath = highlightedTechIds[parent.id] && highlightedTechIds[tech.id];
    const linkMarkup = '<path class="link' + (isOnThePath ? ' on' : '') + '" d="' + route + '"/><path class="arrowhead' + (isOnThePath ? ' on' : '') + '" d="M' + (toX - 3.5) + ' ' + (toY - 6) + 'L' + (toX + 3.5) + ' ' + (toY - 6) + 'L' + toX + ' ' + (toY + 0.5) + 'Z"/>';
    if (isOnThePath) highlightedLinkMarkup += linkMarkup; else treeMarkup += linkMarkup;
  });
});
// The highlighted arrows are drawn over the others.
treeMarkup += highlightedLinkMarkup;
techModule.TECHS.forEach(function (tech) {
  const labelLines = wrappedLabel(tech.name);
  const firstBaseline = boxTop(tech) + TREE_BOX_HEIGHT / 2 - (labelLines.length - 1) * TREE_LABEL_LINE_PIXELS / 2 + 4.5;
  const highlightClass = tech.id === HIGHLIGHTED_TECH_ID ? ' goal' : highlightedTechIds[tech.id] ? ' on' : ' off';
  treeMarkup += '<rect class="box' + highlightClass + '" x="' + boxLeft(tech) + '" y="' + boxTop(tech) + '" width="' + TREE_BOX_WIDTH + '" height="' + TREE_BOX_HEIGHT + '" rx="5"/>'
    + '<text class="' + highlightClass.trim() + '" x="' + (boxLeft(tech) + TREE_BOX_WIDTH / 2) + '" font-size="' + TREE_LABEL_FONT_PIXELS + '">' + labelLines.map(function (line, lineIndex) {
      return '<tspan x="' + (boxLeft(tech) + TREE_BOX_WIDTH / 2) + '" y="' + (firstBaseline + lineIndex * TREE_LABEL_LINE_PIXELS).toFixed(1) + '">' + escapeHtml(line) + '</tspan>';
    }).join('') + '</text>';
});
const treeSvg = '<svg class="tree" viewBox="-14 -8 ' + (treeWidth + 28) + ' ' + (treeHeight + 16) + '" preserveAspectRatio="xMidYMin meet">' + treeMarkup + '</svg>';

// ── The ledger: every role with its figures when the game starts ──
const world = engine.createGame(gameData, { playerId: history.protagonistId, seed: history.seed, autoResearch: true });
const countryRows = engine.listCountries(world).sort(function (first, second) { return second.gdp - first.gdp; }).map(function (country) {
  return '<tr><td>' + escapeHtml(plainText(country.name)) + '</td><td class="dim">' + escapeHtml(schemaModule.IDEOLOGY_LABELS[country.regime] || country.regime) + '</td>'
    + '<td class="number">' + Math.round(country.gdp).toLocaleString('en-US') + '</td><td class="number">' + shareText(country.aiAdoption) + '</td>'
    + '<td class="number">' + (100 * country.unemployment).toFixed(1) + '%</td><td class="number">' + Math.round(country.legitimacy) + '</td>'
    + '<td class="number">' + Math.round(country.unrest) + '</td><td class="number">' + Math.round(country.surveillance) + '</td></tr>';
}).join('');
const corporationRows = Object.values(world.corporations).map(function (corporation) { return { corporation: corporation, footprint: worldModule.corporationFootprint(world, corporation) }; })
  .sort(function (first, second) { return second.footprint - first.footprint; }).map(function (entry) {
    const marketCount = Object.keys(entry.corporation.shares).filter(function (countryId) { return entry.corporation.shares[countryId] >= 1 && !entry.corporation.bannedIn[countryId]; }).length;
    return '<tr><td>' + escapeHtml(plainText(entry.corporation.name)) + '</td><td class="dim">' + escapeHtml(plainText(entry.corporation.sector)) + '</td>'
      + '<td class="number">' + Math.round(entry.footprint).toLocaleString('en-US') + '</td><td class="number">' + marketCount + '</td>'
      + '<td class="number">' + entry.corporation.techs.length + '</td><td class="number">' + entry.corporation.privateArmy + '</td></tr>';
  }).join('');
const movementRows = Object.values(world.nonStateActors).map(function (movement) { return { movement: movement, followerMillions: worldModule.globalFollowers(world, movement.id) }; })
  .sort(function (first, second) { return second.followerMillions - first.followerMillions; }).map(function (entry) {
    return '<tr><td>' + escapeHtml(plainText(entry.movement.name)) + '</td><td class="dim">' + escapeHtml(plainText(entry.movement.kind)) + '</td>'
      + '<td class="number">' + Math.round(entry.followerMillions).toLocaleString('en-US') + 'M</td><td class="number">' + entry.movement.aiStance + '</td>'
      + '<td class="number">' + entry.movement.techs.length + '</td></tr>';
  }).join('');
const roleCount = engine.listCountries(world).length + Object.keys(world.corporations).length + Object.keys(world.nonStateActors).length;

// ── The log as the game's screen shows it at one moment. The game is replayed from its seed, the seat played by
// the game's own AI, and every season's lines are gathered by the game's own rules: the seat's actions, technologies
// it acquires, news of importance 3 (or 2 when it touches the seat), what others did to the seat, and the income
// line. The newest line is on top, as on the game's screen. ──
const CONSOLE_LINE_COUNT = 7;
function consoleText(text) { return String(text).replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\uFE0F\u200D]/gu, '').replace(/\s+/g, ' ').trim(); }
const seatId = history.protagonistId;
const replayWorld = engine.createGame(gameData, { playerId: seatId, seed: history.seed, autoResearch: true });
const consoleMessages = [];
function addMessage(text, type) { consoleMessages.push({ text: consoleText(text), type: type || '', turn: replayWorld.turn }); }
function seasonLabelOf(someWorld) { return engine.SEASON_NAMES[someWorld.season] + ' ' + someWorld.year; }
function touchesSeat(entry) {
  const seat = engine.getActor(replayWorld, seatId);
  return entry.targetId === seatId || entry.actorId === seatId || entry.targetId === 'world' || (seat.home && entry.targetId === seat.home);
}
addMessage('You are ' + engine.displayName(replayWorld, seatId) + '. The simulation begins — ' + seasonLabelOf(replayWorld) + '. Each turn is one season.', 'hi');
while (replayWorld.status === 'running') {
  const startTurn = replayWorld.turn;
  const techsBefore = new Set(engine.getActor(replayWorld, seatId).techs);
  if (engine.actsThisSeason(replayWorld, seatId)) engine.playTurnForActor(replayWorld, seatId, 'smart');
  replayWorld.log.filter(function (entry) { return entry.turn >= startTurn && entry.kind === 'action' && entry.actorId === seatId; })
    .forEach(function (entry) { addMessage(entry.text, entry.success === false ? 'crit' : 'hi'); });
  engine.endTurn(replayWorld, gameData);
  for (const techId of engine.getActor(replayWorld, seatId).techs) if (!techsBefore.has(techId)) addMessage('TECH ACQUIRED: ' + techById[techId].name, 'hi');
  replayWorld.log.filter(function (entry) { return entry.turn >= startTurn && entry.kind !== 'action' && entry.kind !== 'tech'; }).forEach(function (entry) {
    if (entry.importance >= 3 || (entry.importance >= 2 && touchesSeat(entry))) addMessage(entry.text, entry.importance >= 3 ? 'crit' : 'hi');
  });
  replayWorld.log.filter(function (entry) { return entry.turn >= startTurn && entry.kind === 'action' && entry.actorId !== seatId && entry.targetId === seatId; }).slice(-6)
    .forEach(function (entry) { addMessage(entry.text, 'crit'); });
  if (replayWorld.status === 'running') addMessage(seasonLabelOf(replayWorld) + ': +' + Math.round(engine.incomeOf(replayWorld, seatId).net) + ' PP income.', '');
}
// The moment: the stretch of the log, in the game's last third, with the most critical lines on screen at once.
let snapshotEnd = consoleMessages.length;
let mostCriticalLines = -1;
for (let endIndex = Math.floor(consoleMessages.length * 2 / 3); endIndex <= consoleMessages.length; endIndex++) {
  const criticalLines = consoleMessages.slice(endIndex - CONSOLE_LINE_COUNT, endIndex).filter(function (message) { return message.type === 'crit'; }).length;
  if (criticalLines > mostCriticalLines) { mostCriticalLines = criticalLines; snapshotEnd = endIndex; }
}
const snapshotMessages = consoleMessages.slice(snapshotEnd - CONSOLE_LINE_COUNT, snapshotEnd).reverse();
const snapshotTurn = snapshotMessages[0].turn;
const snapshotYear = START_YEAR + (snapshotTurn - 1) / engine.TURNS_PER_YEAR;
const consoleMarkup = snapshotMessages.map(function (message) {
  return '<div class="log-line ' + message.type + '"><span class="log-turn">T' + message.turn + '</span> ' + escapeHtml(message.text) + '</div>';
}).join('');

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The engine: technology tree, ledger, event log</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:ital,wght@0,400;0,500;0,600;1,400;1,600&family=Oswald:wght@500;600&display=swap">
<style>
  :root { --paper: #ffffff; --ink: #1b1a17; --ink-muted: #4a463d; --barr-red: #c42f26; --rule: rgba(27, 26, 23, 0.22); }
  html, body { margin: 0; height: 100%; background: #ffffff; }
  body { display: grid; place-items: center; overflow: hidden; }
  .slide { width: 1920px; height: 1080px; box-sizing: border-box; padding: 44px 56px 30px; background: var(--paper); color: var(--ink);
    font-family: "Jost", "Futura", "Century Gothic", sans-serif; font-size: 11.5px; line-height: 18px; font-weight: 500; letter-spacing: 0.02em;
    display: grid; grid-template-rows: auto 1fr auto; gap: 14px; transform-origin: center; }
  h1 { margin: 0; font-family: "Oswald", "Arial Narrow", sans-serif; font-weight: 600; font-size: 40px; line-height: 1; text-transform: uppercase; letter-spacing: 0.01em; }
  .lede { margin: 8px 0 0; font-size: 15px; line-height: 1.4; color: var(--ink-muted); }
  .columns { display: grid; grid-template-columns: minmax(0, 1086fr) minmax(0, 688fr); gap: 34px; min-height: 0; }
  .right { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 16px; }
  svg.tree { width: 100%; height: 100%; display: block; }
  .band { fill: rgba(27, 26, 23, 0.035); } .band.odd { fill: rgba(27, 26, 23, 0.08); }
  .link { fill: none; stroke: var(--ink-muted); stroke-width: 0.9; stroke-linejoin: round; opacity: 0.75; }
  .arrowhead { fill: var(--ink-muted); opacity: 0.85; }
  .box { fill: var(--paper); stroke: var(--ink); stroke-width: 1; }
  .link { opacity: 0.3; } .arrowhead { opacity: 0.3; }
  .link.on { stroke: var(--barr-red); stroke-width: 2.4; opacity: 1; } .arrowhead.on { fill: var(--barr-red); opacity: 1; }
  .box.off { stroke: rgba(27, 26, 23, 0.4); } svg.tree text.off { fill: rgba(27, 26, 23, 0.5); }
  .box.on { stroke: var(--barr-red); stroke-width: 2.2; } svg.tree text.on { font-weight: 600; }
  .box.goal { fill: var(--barr-red); stroke: var(--barr-red); stroke-width: 2.2; } svg.tree text.goal { fill: #ffffff; font-weight: 600; }
  svg.tree text { font-family: "Jost", "Futura", sans-serif; font-weight: 500; fill: var(--ink); text-anchor: middle; letter-spacing: 0.01em; }
  .console { background: var(--ink); color: var(--paper); border-radius: 4px; padding: 12px 16px; font-family: "Consolas", "SF Mono", "Menlo", ui-monospace, monospace; font-size: 12px; line-height: 19px; letter-spacing: 0; font-weight: 400; }
  .console .log-line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: rgba(255, 255, 255, 0.62); border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
  .console .log-line.hi { color: var(--paper); }
  .console .log-line.crit { color: #e2564b; }
  .console .log-turn { color: rgba(255, 255, 255, 0.4); display: inline-block; min-width: 30px; }
  .console .prompt { color: rgba(255, 255, 255, 0.4); margin-bottom: 4px; }
  .columns div { min-width: 0; overflow: hidden; }
  section { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: auto 1fr; gap: 8px; }
  h2 { margin: 0; padding-bottom: 6px; border-bottom: 1.5px solid var(--ink); font-family: "Oswald", "Arial Narrow", sans-serif; font-weight: 500; font-size: 21px; line-height: 1.1; text-transform: uppercase; color: var(--barr-red); }
  h2 small { font-family: "Jost", sans-serif; font-size: 11.5px; font-weight: 500; letter-spacing: 0.04em; text-transform: none; color: var(--ink-muted); margin-left: 10px; }
  .pair { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 22px; min-height: 0; }
  .ledger { display: grid; grid-template-columns: minmax(0, 392fr) minmax(0, 286fr); gap: 22px; min-height: 0; }
  .line { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  b { font-weight: 600; }
  .dim { color: var(--ink-muted); font-weight: 400; }
  .tier, th { color: var(--barr-red); font-size: 10px; letter-spacing: 0.14em; text-transform: uppercase; font-weight: 500; }
  .turn { color: var(--barr-red); display: inline-block; min-width: 26px; font-variant-numeric: tabular-nums; }
  .ending b { color: var(--barr-red); text-transform: uppercase; letter-spacing: 0.06em; }
  table { border-collapse: collapse; width: 100%; table-layout: fixed; }
  table.nations th:nth-child(1) { width: 24%; } table.nations th:nth-child(2) { width: 19%; } table.nations th:nth-child(3) { width: 12%; } table.nations th:nth-child(4) { width: 9%; } table.nations th:nth-child(5) { width: 11%; } table.nations th:nth-child(6) { width: 8%; } table.nations th:nth-child(7) { width: 9%; }
  table.corporations th:nth-child(1) { width: 28%; } table.corporations th:nth-child(2) { width: 22%; } table.corporations th:nth-child(3) { width: 17%; } table.corporations th:nth-child(4) { width: 10%; } table.corporations th:nth-child(5) { width: 11%; }
  table.movements th:nth-child(1) { width: 36%; } table.movements th:nth-child(2) { width: 20%; } table.movements th:nth-child(3) { width: 17%; } table.movements th:nth-child(4) { width: 15%; }
  th { text-align: left; padding: 0 0 0 0; white-space: nowrap; }
  td { padding: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; }
  td.dim { font-weight: 400; }
  .number, th.number { text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; padding-left: 4px; }
  th { font-size: 9px; letter-spacing: 0.06em; overflow: hidden; }
  th, td { box-sizing: border-box; }
  table + .tier-gap { height: 12px; }
  footer { font-size: 11px; color: var(--ink-muted); display: flex; justify-content: space-between; }
</style>
</head>
<body>
<div class="slide" id="slide">
  <header>
    <h1>What the engine holds</h1>
    <p class="lede">The futures are generated by an engine built for the purpose. In it, roles take actions, climb the tech tree and trigger events, and the figures change as they do. Randomness and temperature allow an essentially infinite number of futures, each held together by causal logic.</p>
  </header>
  <div class="columns">
    <section>
      <h2>The technology tree<small>an arrow runs to what builds on it · in red, everything that must come before ${escapeHtml(techById[HIGHLIGHTED_TECH_ID].name)}</small></h2>
      <div>${treeSvg}</div>
    </section>
    <div class="right">
      <section>
        <h2>The ledger<small>the roles as the game starts, ${START_YEAR}</small></h2>
        <div class="ledger">
          <div>
            <table class="nations"><thead><tr><th>Nation</th><th>Regime</th><th class="number">GDP $B</th><th class="number">AI</th><th class="number">Unemp.</th><th class="number">Legit.</th><th class="number">Unr.</th><th class="number">Surv.</th></tr></thead><tbody>${countryRows}</tbody></table>
          </div>
          <div>
            <table class="corporations"><thead><tr><th>Corporation</th><th>Sector</th><th class="number">Footpr. $B</th><th class="number">Mkts</th><th class="number">Techs</th><th class="number">Army</th></tr></thead><tbody>${corporationRows}</tbody></table>
            <div class="tier-gap"></div>
            <table class="movements"><thead><tr><th>Movement</th><th>Type</th><th class="number">Follow.</th><th class="number">Stance</th><th class="number">Techs</th></tr></thead><tbody>${movementRows}</tbody></table>
          </div>
        </div>
      </section>
      <section>
        <h2>The event log<small>as on the game's screen in ${seasonYearText(snapshotYear).toLowerCase()}, turn ${snapshotTurn} · newest first</small></h2>
        <div class="console"><div class="prompt">&gt; event log · ${escapeHtml(plainText(engine.displayName(replayWorld, seatId)))}</div>${consoleMarkup}</div>
      </section>
    </div>
  </div>
  <footer><span>T = turn; one turn is one season, T1 is winter ${START_YEAR}. PP = power points. Mkts = countries a corporation sells in. Stance = for (+) or against (−) AI. Footprint = market share × GDP over every country a corporation operates in. Legitimacy, unrest and surveillance run from 0 to 100.</span><span>Glimpses of This Century</span></footer>
</div>
<script>
  // The slide keeps its 1920×1080 drawing and is scaled to the window.
  function fitSlide() {
    var scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    document.getElementById("slide").style.transform = "scale(" + scale + ")";
  }
  window.addEventListener("resize", fitSlide);
  fitSlide();
</script>
</body>
</html>
`;
writeFileSync(outputPath, page);
console.log('wrote ' + outputPath + ': ' + techModule.TECHS.length + ' technologies, ' + roleCount + ' roles, console at turn ' + snapshotTurn + ' of ' + replayWorld.turn + ' (' + replayWorld.status + '), ' + consoleMessages.length + ' lines in all');
