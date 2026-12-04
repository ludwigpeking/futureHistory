// Branching histories for the Interventions mode. For every role in the three pools the viewer is assigned from
// (game-roles.mjs: the major states, the largest non-state organizations, the AI firms), one game is played
// by the game's own bot to the first turning point. There the role's options are read from the game itself: the actions
// available to that role at that moment, sorted into four leanings (humanity and security, development, power and
// wealth, idealism) and ranked by the bot's own estimate of their value per cost: the best of each leaning. Each option becomes the role's priority until the next turning point (performed first
// whenever the role acts, the bot plays the rest of the role's turn); the game is copied and played once per option,
// and so on at each turning point. After the last one each branch is played to its ending.
// Usage: node run-interventions.mjs <gameDirectory> <outputDirectory> [firstSeed]
//        (internally: node run-interventions.mjs <gameDirectory> <outputDirectory> --role <roleId> <seed>)
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { createRecorder, recordTurn } from './game-recorder.mjs';
import { interventionRolePools } from './game-roles.mjs';
import { turnsUntilLastSimulatedYear, keepWorldGoingWhenSeatFalls } from './game-settings.mjs';

// The years at which the viewer chooses, and how many options each choice offers.
export const TURNING_POINT_YEARS = [2028, 2031, 2035];
// The choice is a matter of conviction: what the role puts first. Four leanings, each with the actions of the game
// that express it. Wars, covert operations, violence and moves against a named rival stay with the bot.
export const OPTION_LEANS = [
  { lean: 'humanity', name: 'Humanity & security', actionIds: [
    'restrict_ai', 'ai_safety_treaty', 'raise_welfare', 'retraining_program', 'regulate_corporation', 'invest_education',
    'fund_social_program',
    'charity',
  ] },
  { lean: 'development', name: 'Development', actionIds: [
    'accelerate_ai', 'fund_research', 'automate_economy', 'invest_infrastructure',
    'research_sprint', 'build_datacenter', 'ai_companions',
    'acquire_tech',
  ] },
  { lean: 'power', name: 'Power & wealth', actionIds: [
    'expand_surveillance', 'restrict_internet', 'propaganda', 'crackdown', 'purge', 'seize_total_control', 'build_military', 'nationalize_corporation', 'ban_movement', 'cut_welfare',
    'expand_market', 'acquire_rival', 'lobby_government', 'private_army',
    'recruit',
  ] },
  { lean: 'idealism', name: 'Idealism', actionIds: [
    'political_reform', 'democratic_opening', 'controlled_thaw', 'open_internet', 'reduce_surveillance', 'national_address', 'preserve_culture',
    'open_source_release', 'media_campaign',
    'media_outreach', 'protest', 'lobby',
  ] },
];
function leanOfAction(actionId) {
  return OPTION_LEANS.find(function (side) { return side.actionIds.indexOf(actionId) >= 0; }) || null;
}
const PARALLEL_PROCESSES = 14;

const scriptPath = fileURLToPath(import.meta.url);
const [gameDirectory, outputDirectory, thirdArgument, fourthArgument, fifthArgument] = process.argv.slice(2);

if (thirdArgument === '--role') await runRole(fourthArgument, Number(fifthArgument));
else await runAllRoles(Number(thirdArgument || 3001));

// ── Parent: one process per role ───────────────────────────────────────────
async function runAllRoles(firstSeed) {
  mkdirSync(outputDirectory, { recursive: true });
  const pools = await interventionRolePools(gameDirectory);
  const roleIds = pools.state.concat(pools.nonstate, pools.bigtech);
  const startTime = Date.now();
  let nextRoleIndex = 0;
  function runNext() {
    if (nextRoleIndex >= roleIds.length) return Promise.resolve();
    const roleIndex = nextRoleIndex++;
    return new Promise(function (resolve, reject) {
      const child = spawn(process.execPath, [scriptPath, gameDirectory, outputDirectory, '--role', roleIds[roleIndex], String(firstSeed + roleIndex)], { stdio: ['ignore', 'inherit', 'inherit'] });
      child.on('exit', function (exitCode) { if (exitCode !== 0) reject(new Error(roleIds[roleIndex] + ' exited ' + exitCode)); else resolve(); });
    }).then(runNext);
  }
  const workers = [];
  for (let workerIndex = 0; workerIndex < Math.min(PARALLEL_PROCESSES, roleIds.length); workerIndex++) workers.push(runNext());
  await Promise.all(workers);
  writeFileSync(join(outputDirectory, 'roles.json'), JSON.stringify({ roleIds: roleIds, pools: pools, turningPointYears: TURNING_POINT_YEARS, firstSeed: firstSeed }));
  console.log(roleIds.length + ' roles in ' + Math.round((Date.now() - startTime) / 1000) + ' s');
}

// ── Child: one role's tree of branches ─────────────────────────────────────
async function runRole(roleId, seed) {
  const loaderModule = await import(pathToFileURL(join(gameDirectory, 'tools', 'loadGameData.mjs')).href);
  const engine = await import(pathToFileURL(join(gameDirectory, 'engine', 'index.js')).href);
  const gameData = loaderModule.loadGameData();
  const eventById = {};
  for (const gameEvent of gameData.events) eventById[gameEvent.id] = gameEvent;

  function plainName(world, actorId) { return engine.displayName(world, actorId).replace(/^[^\p{L}\p{N}]+/u, '').trim(); }

  // The role's options now: its best move of each leaning. A leaning with nothing open is left out.
  function optionsAt(world) {
    const evaluationWorld = JSON.parse(JSON.stringify(world));
    const bestByAction = {};
    for (const option of engine.listAvailableActions(evaluationWorld, roleId)) {
      if (!leanOfAction(option.action.id)) continue;
      const utility = engine.estimateOptionValue(evaluationWorld, roleId, option) / Math.max(1, option.cost);
      const current = bestByAction[option.action.id];
      if (!current || utility > current.utility) bestByAction[option.action.id] = { action: option.action, targetId: option.targetId, cost: option.cost, utility: utility };
    }
    const ranked = Object.values(bestByAction).sort(function (first, second) { return second.utility - first.utility; });
    function optionOf(candidate) {
      const isSelf = !candidate.targetId || candidate.targetId === roleId;
      const side = leanOfAction(candidate.action.id);
      return {
        actionId: candidate.action.id, label: candidate.action.label, lean: side.lean, category: side.name, gameCategory: candidate.action.category,
        targetId: isSelf ? null : candidate.targetId, targetName: isSelf ? null : plainName(world, candidate.targetId), cost: candidate.cost,
      };
    }
    const options = [];
    for (const side of OPTION_LEANS) {
      const bestOfLean = ranked.find(function (candidate) { return leanOfAction(candidate.action.id).lean === side.lean; });
      if (bestOfLean) options.push(optionOf(bestOfLean));
    }
    // Staying the course (the bot plays the role as it would) is offered only when fewer than two leanings are open.
    if (options.length < 2) options.push({ actionId: null, label: 'Stay the Course', lean: 'steady', category: 'As you are', targetId: null, targetName: null, cost: 0 });
    return options;
  }

  // When the role acts: its chosen priority first (at the chosen target, or the best one still open), then the bot.
  function playPriorityTurn(world, priority) {
    const actor = engine.getActor(world, roleId);
    const performed = [];
    const candidates = engine.listAvailableActions(world, roleId).filter(function (option) { return option.action.id === priority.actionId && option.cost <= actor.powerPoints; });
    let choice = candidates.find(function (option) { return (option.targetId || null) === (priority.targetId || null) || (!priority.targetId && option.targetId === roleId); });
    if (!choice && candidates.length) {
      choice = candidates.map(function (option) { return { option: option, utility: engine.estimateOptionValue(world, roleId, option) }; })
        .sort(function (first, second) { return second.utility - first.utility; })[0].option;
    }
    if (choice) {
      const result = engine.performAction(world, roleId, choice.action.id, choice.targetId);
      if (result.ok) performed.push({ actionId: choice.action.id, targetId: choice.targetId === roleId ? null : choice.targetId || null, priority: true });
    }
    if (world.status === 'running') {
      for (const entry of engine.playTurnForActor(world, roleId, 'smart')) performed.push({ actionId: entry.actionId, targetId: entry.targetId === roleId ? null : entry.targetId || null });
    }
    return performed;
  }

  function runSegment(world, recorder, priority, stopYear) {
    while (world.status === 'running' && world.year < stopYear) {
      const yearOfTurn = engine.calendarDate(world);
      let performed = [];
      if (engine.actsThisSeason(world, roleId)) performed = priority && priority.actionId ? playPriorityTurn(world, priority) : engine.playTurnForActor(world, roleId, 'smart');
      engine.endTurn(world, gameData);
      keepWorldGoingWhenSeatFalls(world);
      recordTurn(engine, eventById, world, recorder, yearOfTurn, performed.map(function (entry) { return { actionId: entry.actionId, targetId: entry.targetId || null, priority: entry.priority || undefined }; }));
    }
  }
  function segmentOf(recorder) {
    return { events: recorder.events, regimeChanges: recorder.regimeChanges, globals: recorder.globals, decisions: recorder.decisions };
  }
  function freshSegmentRecorder(recorder) {
    const copy = JSON.parse(JSON.stringify(recorder));
    copy.events = []; copy.decisions = []; copy.regimeChanges = []; copy.globals = [];
    return copy;
  }
  function leafFields(world, recorder) {
    return {
      ending: world.ending || world.endReason || 'time',
      endYear: recorder.globals.length ? recorder.globals[recorder.globals.length - 1].year : engine.calendarDate(world),
      firstTech: recorder.firstTech,
    };
  }

  // Plays from a turning point: one branch per option, recursively; a branch whose game has ended is a leaf.
  let branchCount = 0;
  function branchFrom(world, recorder, turningPointIndex) {
    const node = { year: TURNING_POINT_YEARS[turningPointIndex], situation: situationOf(world), options: [] };
    const options = optionsAt(world);
    const worldSnapshot = JSON.stringify(world);
    const recorderSnapshot = JSON.stringify(recorder);
    for (const option of options) {
      const branchWorld = JSON.parse(worldSnapshot);
      const branchRecorder = freshSegmentRecorder(JSON.parse(recorderSnapshot));
      const isLast = turningPointIndex === TURNING_POINT_YEARS.length - 1;
      runSegment(branchWorld, branchRecorder, option, isLast ? 9999 : TURNING_POINT_YEARS[turningPointIndex + 1]);
      const child = { segment: segmentOf(branchRecorder) };
      if (isLast || branchWorld.status !== 'running') Object.assign(child, leafFields(branchWorld, branchRecorder));
      else child.next = branchFrom(branchWorld, branchRecorder, turningPointIndex + 1);
      branchCount++;
      node.options.push(Object.assign(option, { result: child }));
    }
    return node;
  }
  // What the role's world looks like at a turning point, for the viewer's choice.
  function situationOf(world) {
    const actor = engine.getActor(world, roleId);
    return {
      date: engine.calendarDate(world),
      agiProgress: +world.globals.agiProgress.toFixed(1), aiRisk: +world.globals.aiRisk.toFixed(1), globalTension: +world.globals.globalTension.toFixed(1),
      regime: actor.regime || null,
    };
  }

  const startTime = Date.now();
  // Played until one of the five futures (game-settings.mjs).
  const world = engine.createGame(gameData, { playerId: roleId, seed: seed, autoResearch: true, maxTurns: turnsUntilLastSimulatedYear(engine) });
  keepWorldGoingWhenSeatFalls(world);
  const roleName = plainName(world, roleId);
  const roleType = engine.actorTypeOf(world, roleId);
  const rootRecorder = createRecorder(engine, world);
  runSegment(world, rootRecorder, null, TURNING_POINT_YEARS[0]);
  const tree = { segment: segmentOf(rootRecorder) };
  if (world.status !== 'running') Object.assign(tree, leafFields(world, rootRecorder));
  else tree.next = branchFrom(world, freshSegmentRecorder(rootRecorder), 0);
  writeFileSync(join(outputDirectory, 'role-' + roleId + '.json'), JSON.stringify({ roleId: roleId, roleName: roleName, roleType: roleType, seed: seed, turningPointYears: TURNING_POINT_YEARS, tree: tree }));
  console.log(roleId + ' (' + roleName + '): ' + branchCount + ' branches in ' + Math.round((Date.now() - startTime) / 1000) + ' s');
}
