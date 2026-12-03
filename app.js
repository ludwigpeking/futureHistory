// Glimpses of This Century: futures played by THE LAST DAY OF AIs, drawn after Alfred H. Barr, Jr.'s 1936 chart.
// A real prologue (2015–2026) is shared by every history; from 2027 the futures are simulated by the game's engine.
// Each history is laid out at the years it actually happened, so its path always runs down the sheet in time order;
// earlier histories stay behind as faint traces. Reads window.storyData (story-data.js).
(function () {
  "use strict";

  var SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  var WORLD_WIDTH = 3000;
  var FIELD_LEFT = 110;
  var FIELD_RIGHT = 2890;
  var PAPER_COLOR = "#d9d2c2";
  var INK_COLOR = "#1b1a17";
  var RED_COLOR = "#c42f26";
  var SUB_COLOR = "#3d3a33";
  // Linework (arrows, arcs, heads) is dark grey like the words; the node being told and its arrows are black.
  var LINE_GREY_COLOR = "#55514a";
  var LINE_STRONG_COLOR = "#000000";
  var FONT_FAMILY = "Jost, Futura, 'Century Gothic', sans-serif";
  var TECH_LINE_PIXELS = 18;
  var EVENT_LINE_PIXELS = 19;
  var TECH_ABOVE_EVENT_PIXELS = 76;
  var TECH_ABOVE_TECH_PIXELS = 110;
  var MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  var story = window.storyData;
  var prologue = story.prologue;
  // The futures play in a new order on every load. ?order=fixed keeps the stored order; ?order=<number> gives a
  // repeatable shuffle (for screenshots and checks).
  (function shuffleFutures() {
    var requestedOrder = new URLSearchParams(location.search).get("order");
    if (requestedOrder === "fixed") return;
    var shuffleState = requestedOrder !== null && !isNaN(Number(requestedOrder)) ? (Number(requestedOrder) >>> 0) || 1 : null;
    function randomFraction() {
      if (shuffleState === null) return Math.random();
      shuffleState = (shuffleState * 1103515245 + 12345) & 0x7fffffff;
      return shuffleState / 0x80000000;
    }
    var shuffled = story.iterations.slice();
    for (var index = shuffled.length - 1; index > 0; index--) {
      var swapIndex = Math.floor(randomFraction() * (index + 1));
      var held = shuffled[index]; shuffled[index] = shuffled[swapIndex]; shuffled[swapIndex] = held;
    }
    story.iterations = shuffled;
  })();
  var GLIMPSES_HISTORY_COUNT = story.iterations.length;
  var stageElement = document.getElementById("stage");
  var nodeById = {};
  story.nodes.forEach(function (node) { nodeById[node.id] = node; });
  function baseId(nodeId) { return nodeId.split("@")[0]; }
  function unionNode(nodeId) { return nodeById[baseId(nodeId)]; }
  function edgeKindOf(fromId, toId) {
    if (fromId.indexOf("tech_") === 0 && toId.indexOf("tech_") === 0) return "lineage";
    return "activates";
  }
  var prologueNodeById = {};
  prologue.techs.forEach(function (tech) { prologueNodeById[tech.id] = tech; });
  prologue.events.forEach(function (prologueEvent) { prologueNodeById[prologueEvent.id] = prologueEvent; });
  var lineageEdges = story.edges.filter(function (edge) { return edge.kind === "lineage"; });

  // ── How dark an event is, for its sound ────────────────────────────────────
  // Read from its name and description: each distinct word root found adds its weight (darkness runs 0 to 1).
  // Catastrophes (war, mass death, collapse, extinction, plague, weapons of mass destruction) are mourned.
  var CATASTROPHE_PATTERN = /\b(wars?|at war|nuclear (war|strike|attack|exchange)|bioweapons?|pandemics?|plagues?|extinction|genocide|massacres?|famine|catastroph\w*|apocalyp\w*|annihilat\w*|slaughter\w*|atrocit\w*|killed|deaths|dies|die-off|terror attacks?|mass casualt\w*)\b/;
  var DARK_WORD_WEIGHTS = {
    terror: 0.6, coup: 0.6, purge: 0.6, totalitarian: 0.6, warlord: 0.6, treacherous: 0.6, rogue: 0.5, weapon: 0.5, bomb: 0.5,
    attack: 0.4, crisis: 0.4, riot: 0.4, revolt: 0.4, uprising: 0.4, revolution: 0.35, crackdown: 0.45, sabotage: 0.4, surveillance: 0.35,
    authoritarian: 0.4, dictator: 0.45, censor: 0.35, disinformation: 0.35, propaganda: 0.3, deepfake: 0.3, manipulat: 0.3, decepti: 0.35,
    misalign: 0.4, escape: 0.3, unemploy: 0.35, displace: 0.3, layoff: 0.3, obsolesc: 0.4, obsolete: 0.4, recession: 0.35, crash: 0.35,
    panic: 0.35, fear: 0.3, blackout: 0.35, outage: 0.3, shortage: 0.3, scandal: 0.3, breach: 0.3, exodus: 0.3, refugee: 0.35, despair: 0.4,
    suicide: 0.5, violence: 0.45, unrest: 0.3, cult: 0.3, extremis: 0.4, detention: 0.4, oligarch: 0.3, panopticon: 0.35, sanction: 0.25,
    embargo: 0.25, hack: 0.25, cyber: 0.2, lost: 0.25, empty: 0.2, decline: 0.25, fail: 0.25, "fall ": 0.2, "falls ": 0.2, "ban ": 0.15,
    "banned ": 0.2, capture: 0.2, redlining: 0.3, dependence: 0.15, schism: 0.25, "risk ": 0.15, threat: 0.25, danger: 0.25, chaos: 0.4,
    grief: 0.4, insurgen: 0.5, "cult ": 0.3, "cults ": 0.3, collaps: 0.5,
    // Words that make a technology dark.
    warfare: 0.6, "kill": 0.5, offens: 0.4, military: 0.3, "social credit": 0.5, "predictive polic": 0.45, persuasi: 0.3, addict: 0.35,
    irrelevant: 0.4, replac: 0.2, swarm: 0.3, "autonomous weapon": 0.6, "control ": 0.2, epistemicide: 0.6, pathogen: 0.6, toxin: 0.5,
  };
  // How good an event reads: cures, breakthroughs, peace, prosperity, better lives (each distinct root adds its weight).
  var GOOD_WORD_WEIGHTS = {
    cure: 0.6, heal: 0.5, breakthrough: 0.5, abundan: 0.6, prosper: 0.6, flourish: 0.6, "peace ": 0.5, treaty: 0.5, accord: 0.4,
    renaissance: 0.6, golden: 0.4, longevity: 0.5, "solve": 0.4, liberat: 0.5, freedom: 0.4, "democratic opening": 0.5, dividend: 0.4,
    "basic income": 0.5, rescue: 0.4, "saved": 0.4, "saves": 0.4, restor: 0.3, harmony: 0.5, cooperat: 0.4, discover: 0.3, nobel: 0.5,
    "prize": 0.3, "clean energy": 0.4, fusion: 0.4, thriv: 0.5, "hope": 0.4, "joy": 0.4, celebrat: 0.4, eradicat: 0.5, "safety summit": 0.3,
    "lifted": 0.3, "out of poverty": 0.5, "better lives": 0.6, wellbeing: 0.5, "well-being": 0.5, reconcil: 0.5, "truce": 0.5, ceasefire: 0.5,
  };
  // How urgent an event reads: something under way now that cannot wait (each distinct root adds its weight, 0 to 1).
  var URGENT_WORD_WEIGHTS = {
    emergency: 0.6, alert: 0.4, alarm: 0.5, imminent: 0.5, ultimatum: 0.6, deadline: 0.4, countdown: 0.6, "breaking": 0.4, sudden: 0.4,
    escalat: 0.5, "edge": 0.35, standoff: 0.45, "shock": 0.4, "race ": 0.3, "races ": 0.3, "rush": 0.3, scramble: 0.4, "attack": 0.45,
    "strike": 0.35, "strikes": 0.35, breach: 0.4, "hack": 0.35, outage: 0.4, blackout: 0.45, "fired first": 0.7, "fires": 0.3, launch: 0.25,
    mobiliz: 0.5, invasion: 0.6, invade: 0.6, coup: 0.5, uprising: 0.45, riot: 0.4, "crisis": 0.4, panic: 0.5, "spiral": 0.35,
    overnight: 0.4, "within hours": 0.6, "within days": 0.4, "now ": 0.15, "first ": 0.1, crash: 0.4, "flash": 0.4, "escape": 0.4,
  };
  // ── Ratings: what each node means for humanity, judged one by one (ratings.js) ──
  // impact −2 (a great good) to 3 (a catastrophe), urgency 0 to 2. Regime changes follow one rule (see ratings.js).
  var nodeRatings = window.nodeRatings || {};
  var REGIME_CHANGE_IMPACT = { democracy: -1, alib: 1, authoritarian: 2, totalitarian: 3 };
  var REGIME_CHANGE_URGENCY = { coup: 2, selfcoup: 2, uprising: 1, revolution: 1, color: 1, takeover: 1 };
  // How far one step of impact moves the sheet's mood (good news lightens, a catastrophe darkens most).
  // How dark each impact sounds (0 to 1): harmful is already clearly dark.
  var DARKNESS_BY_IMPACT = [0, 0.5, 0.8, 1];
  function ratingOf(nodeId) {
    var plainId = baseId(nodeId);
    if (nodeRatings[plainId]) return { impact: nodeRatings[plainId][0], urgency: nodeRatings[plainId][1] };
    var regimeChange = /^politics_[A-Za-z]+_([a-z]+)_([a-z]+)$/.exec(plainId);
    if (regimeChange) {
      var impact = regimeChange[1] === "takeover" ? 3 : REGIME_CHANGE_IMPACT[regimeChange[2]];
      if (impact === undefined) return null;
      return { impact: impact, urgency: REGIME_CHANGE_URGENCY[regimeChange[1]] || 0, isRegimeChange: true };
    }
    return null;
  }
  function darknessOf(node) {
    if (!node) return { darkness: 0, isCatastrophe: false };
    if (node.soundTone) return node.soundTone;
    var isTechnology = node.kind === "tech" || String(node.id).indexOf("tech_") === 0;
    var rating = ratingOf(node.id);
    if (rating) {
      node.soundTone = {
        impact: rating.impact, darkness: DARKNESS_BY_IMPACT[Math.max(0, rating.impact)], isCatastrophe: rating.impact >= 3 && !isTechnology && node.kind !== "ending" && !rating.isRegimeChange,
        urgency: isTechnology ? 0 : rating.urgency / 2,
      };
      return node.soundTone;
    }
    // Unrated (a node the ratings have not reached yet): read from its words.
    var text = " " + (plainLabelText(node.label) + " " + (node.note || "")).toLowerCase().replace(/[^a-z\- ]+/g, " ") + " ";
    // A root matches at the start of a word; a key ending in a space matches the whole word only.
    function hasRoot(root) { return text.indexOf(" " + root) >= 0; }
    var isCatastrophe = CATASTROPHE_PATTERN.test(text);
    var darkness = isCatastrophe ? 1 : 0;
    Object.keys(DARK_WORD_WEIGHTS).forEach(function (root) { if (hasRoot(root)) darkness += DARK_WORD_WEIGHTS[root]; });
    var urgency = 0;
    Object.keys(URGENT_WORD_WEIGHTS).forEach(function (root) { if (hasRoot(root)) urgency += URGENT_WORD_WEIGHTS[root]; });
    var goodness = 0;
    Object.keys(GOOD_WORD_WEIGHTS).forEach(function (root) { if (hasRoot(root)) goodness += GOOD_WORD_WEIGHTS[root]; });
    node.soundTone = {
      darkness: Math.min(1, darkness), isCatastrophe: isCatastrophe && node.kind !== "tech", urgency: node.kind === "tech" ? 0 : Math.min(1, urgency),
      // Good minus bad, for the sheet's mood (a catastrophe weighs most).
      valence: Math.min(1, goodness) - Math.min(1, darkness) - (isCatastrophe ? CATASTROPHE_EXTRA_WEIGHT : 0),
    };
    return node.soundTone;
  }
  var CATASTROPHE_EXTRA_WEIGHT = 0.6;

  // ── The sheet's colour: how livable the world is ──────────────────────────
  // Livability, 0 (unlivable) to 1, for humanity as a whole. Its base is the game's own world each season (AI risk and
  // global tension, weighed lightly, so a tense, risky world turns dusky, not black). Events only nudge it, each by its
  // rating, and the nudge lasts; a catastrophe also dips it for a while. Once a history ends, its future sets the tone:
  // only the Great Collapse is nearly black. The real past, which has no such measures, sits at a steady base.
  // Worked out from the beat, so scrubbing and pausing agree with playing.
  var NEUTRAL_LIVABILITY = 0.75;
  var REAL_PAST_LIVABILITY = 0.78;
  var AI_RISK_WEIGHT = 0.3;
  var GLOBAL_TENSION_WEIGHT = 0.3;
  var LASTING_SHIFT_BY_IMPACT = { "-2": 0.05, "-1": 0.025, "0": 0, "1": -0.008, "2": -0.02, "3": -0.06 };
  // How long an event's nudge lasts, and a catastrophe's dip, in the history's own years (a fast sweep passes them fast).
  var LASTING_SHIFT_MEMORY_YEARS = 6;
  var MAXIMUM_LASTING_SHIFT = 0.12;
  var CATASTROPHE_DIP = 0.15;
  var CATASTROPHE_DIP_MEMORY_YEARS = 2;
  var MAXIMUM_CATASTROPHE_DIP = 0.2;
  var NUDGE_ONSET_YEARS = 0.5;
  var ENDING_LIVABILITY = { butlerian_accord: 0.86, corporate_dominion: 0.5, silicon_ascendancy: 0.4, panopticon_peace: 0.36, great_collapse: 0.04 };
  var ENDING_SETTLE_BEATS = 1.5;
  var LIGHT_SHEET_COLOR = "#f4f0e6";
  var DARK_SHEET_COLOR = "#141210";
  // Darkening starts slowly: a troubled world is dusky; only a near-unlivable one goes dark.
  var DARKENING_CURVE_EXPONENT = 2.2;
  // The sheet turns to light ink below this luminance and back above the second (a margin, so it never flickers).
  var DARK_SHEET_ENTER_LUMINANCE = 0.2;
  var DARK_SHEET_LEAVE_LUMINANCE = 0.26;
  var lastSheetColor = null;
  var sheetIsDark = false;
  function livabilityEntriesOf(span) {
    if (span.livabilityEntries) return span.livabilityEntries;
    span.livabilityEntries = { events: [], ending: null };
    span.steps.forEach(function (step) {
      if (step.kind !== "event" && step.kind !== "ending") return;
      var node = prologueNodeById[step.nodeId] || unionNode(step.nodeId);
      if (!node) return;
      if (step.kind === "ending") { span.livabilityEntries.ending = { appearAt: span.appear[step.nodeId], livability: ENDING_LIVABILITY[node.endingKey] }; return; }
      var rating = ratingOf(step.nodeId);
      if (!rating || typeof step.year !== "number") return;
      span.livabilityEntries.events.push({ year: step.year, impact: rating.impact, isCatastrophe: darknessOf(node).isCatastrophe });
    });
    return span.livabilityEntries;
  }
  function worldLivabilityAt(world, year) {
    if (!world || !world.length || year === null) return NEUTRAL_LIVABILITY;
    var sampleIndex = 0;
    while (sampleIndex < world.length - 1 && world[sampleIndex + 1][0] <= year) sampleIndex++;
    var sample = world[sampleIndex];
    var nextSample = world[Math.min(world.length - 1, sampleIndex + 1)];
    var share = nextSample[0] > sample[0] ? Math.min(1, Math.max(0, (year - sample[0]) / (nextSample[0] - sample[0]))) : 0;
    var aiRisk = sample[1] + (nextSample[1] - sample[1]) * share;
    var globalTension = sample[2] + (nextSample[2] - sample[2]) * share;
    return 1 - AI_RISK_WEIGHT * aiRisk / 100 - GLOBAL_TENSION_WEIGHT * globalTension / 100;
  }
  function livabilityAt(span, localBeat, year) {
    var iteration = span.iteration || null;
    var livability = span.isPrologue ? REAL_PAST_LIVABILITY : worldLivabilityAt(iteration && iteration.world, year);
    var entries = livabilityEntriesOf(span);
    var lastingShift = 0;
    var catastropheDip = 0;
    entries.events.forEach(function (entry) {
      if (year === null) return;
      var ageYears = year - entry.year;
      if (ageYears < 0) return;
      var onset = Math.min(1, ageYears / NUDGE_ONSET_YEARS);
      lastingShift += onset * (LASTING_SHIFT_BY_IMPACT[String(entry.impact)] || 0) * Math.exp(-ageYears / LASTING_SHIFT_MEMORY_YEARS);
      if (entry.isCatastrophe) catastropheDip += onset * CATASTROPHE_DIP * Math.exp(-ageYears / CATASTROPHE_DIP_MEMORY_YEARS);
    });
    // Many small harms add up, but never past a bound: the world measures carry the long trend.
    livability += MAXIMUM_LASTING_SHIFT * Math.tanh(lastingShift / MAXIMUM_LASTING_SHIFT);
    // Catastrophes close together deepen the dip, up to a bound.
    livability -= MAXIMUM_CATASTROPHE_DIP * Math.tanh(catastropheDip / MAXIMUM_CATASTROPHE_DIP);
    if (entries.ending && entries.ending.livability !== undefined && localBeat >= entries.ending.appearAt) {
      var settled = Math.min(1, (localBeat - entries.ending.appearAt) / ENDING_SETTLE_BEATS);
      livability += (entries.ending.livability - livability) * settled;
    }
    return Math.min(1, Math.max(0, livability));
  }
  function hexToRgb(hexColor) { return [1, 3, 5].map(function (offset) { return parseInt(hexColor.slice(offset, offset + 2), 16); }); }
  function mixColors(fromHex, toHex, share) {
    var fromRgb = hexToRgb(fromHex);
    var toRgb = hexToRgb(toHex);
    return fromRgb.map(function (channel, channelIndex) { return Math.round(channel + (toRgb[channelIndex] - channel) * share); });
  }
  function relativeLuminance(rgb) {
    var linear = rgb.map(function (channel) { var unit = channel / 255; return unit <= 0.03928 ? unit / 12.92 : Math.pow((unit + 0.055) / 1.055, 2.4); });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }
  // Above the neutral level the paper lightens toward cream; below it, it darkens, slowly at first.
  function updateSheetMood(span, localBeat, year) {
    var livability = span ? livabilityAt(span, localBeat, year) : NEUTRAL_LIVABILITY;
    var sheetRgb = livability >= NEUTRAL_LIVABILITY
      ? mixColors(PAPER_COLOR, LIGHT_SHEET_COLOR, (livability - NEUTRAL_LIVABILITY) / (1 - NEUTRAL_LIVABILITY))
      : mixColors(PAPER_COLOR, DARK_SHEET_COLOR, Math.pow((NEUTRAL_LIVABILITY - livability) / NEUTRAL_LIVABILITY, DARKENING_CURVE_EXPONENT));
    var sheetColor = "rgb(" + sheetRgb.join(", ") + ")";
    if (sheetColor === lastSheetColor) return;
    lastSheetColor = sheetColor;
    document.documentElement.style.setProperty("--sheet", sheetColor);
    var luminance = relativeLuminance(sheetRgb);
    if (!sheetIsDark && luminance < DARK_SHEET_ENTER_LUMINANCE) sheetIsDark = true;
    else if (sheetIsDark && luminance > DARK_SHEET_LEAVE_LUMINANCE) sheetIsDark = false;
    document.body.classList.toggle("sheet-dark", sheetIsDark);
  }
  function plainLabelText(label) { return String(label || "").replace(/\n/g, " "); }

  // ── Time scale: the real past is spread wider (many events a year), then a strip for the game's starting
  //    conditions, then the simulated future from 2027 at its own scale. ─────────────────────────────────
  var PROLOGUE_FIRST_YEAR = 2015;
  var FUTURE_START_YEAR = prologue.futureStartYear;
  var PROLOGUE_PIXELS_PER_YEAR = 95;
  var FUTURE_PIXELS_PER_YEAR = 72;
  var TOP_PIXELS = 330;
  var PROLOGUE_BOTTOM_PIXELS = TOP_PIXELS + (FUTURE_START_YEAR - PROLOGUE_FIRST_YEAR) * PROLOGUE_PIXELS_PER_YEAR;
  // The strip holds technologies the game gives actors at the start that are not part of the real past,
  // stacked by how they build on each other within a history.
  // They are the same in every history, so they are drawn once, revealed at the end of the real past.
  var heldStepById = {};
  var heldEdges = [];
  var heldEdgeSeen = {};
  story.iterations.forEach(function (iteration) {
    (iteration.startingTechs || []).forEach(function (step) {
      if (!heldStepById[step.nodeId]) heldStepById[step.nodeId] = step;
      (step.edges || []).forEach(function (edgeId) {
        if (heldEdgeSeen[edgeId]) return;
        heldEdgeSeen[edgeId] = true;
        var parts = edgeId.split(">");
        heldEdges.push({ id: edgeId, from: parts[0], to: parts[1], kind: "lineage" });
      });
    });
  });
  var heldDepthMemo = {};
  function heldChainDepth(techId) {
    if (heldDepthMemo[techId] !== undefined) return heldDepthMemo[techId];
    heldDepthMemo[techId] = 0;
    var deepest = 0;
    heldEdges.forEach(function (edge) { if (edge.from === techId && heldStepById[edge.to]) deepest = Math.max(deepest, 1 + heldChainDepth(edge.to)); });
    heldDepthMemo[techId] = deepest;
    return deepest;
  }
  var deepestStartingChain = 0;
  Object.keys(heldStepById).forEach(function (techId) { deepestStartingChain = Math.max(deepestStartingChain, heldChainDepth(techId)); });
  // The strip for technologies the game hands out at the start; when every one of them is in the real past, it is not drawn.
  var HAS_STARTING_STRIP = Object.keys(heldStepById).length > 0;
  var STARTING_BAND_PIXELS = HAS_STARTING_STRIP ? 110 + deepestStartingChain * TECH_ABOVE_TECH_PIXELS + 40 : 60;
  var FUTURE_TOP_PIXELS = PROLOGUE_BOTTOM_PIXELS + STARTING_BAND_PIXELS;
  // A crowded future year gets a taller row: its height follows the number of nodes a busy history (the 90th
  // percentile) places in it, and is never less than FUTURE_PIXELS_PER_YEAR.
  var ROW_PIXELS_PER_CROWDED_NODE = 14;
  var CROWDED_HISTORY_SHARE = 0.9;
  var nodeCountsByYear = {};
  story.iterations.forEach(function (iteration) {
    var nodeCountByYear = {};
    iteration.steps.forEach(function (step) {
      if (step.year === null || step.year === undefined || step.year < FUTURE_START_YEAR) return;
      var wholeYear = Math.floor(step.year + 1e-6);
      nodeCountByYear[wholeYear] = (nodeCountByYear[wholeYear] || 0) + 1;
    });
    Object.keys(nodeCountByYear).forEach(function (wholeYear) {
      (nodeCountsByYear[wholeYear] = nodeCountsByYear[wholeYear] || []).push(nodeCountByYear[wholeYear]);
    });
  });
  function futureRowPixelsOf(wholeYear) {
    var nodeCounts = nodeCountsByYear[wholeYear];
    if (!nodeCounts) return FUTURE_PIXELS_PER_YEAR;
    var sortedCounts = nodeCounts.slice().sort(function (first, second) { return first - second; });
    var busyHistoryCount = sortedCounts[Math.min(sortedCounts.length - 1, Math.floor(sortedCounts.length * CROWDED_HISTORY_SHARE))];
    return Math.max(FUTURE_PIXELS_PER_YEAR, busyHistoryCount * ROW_PIXELS_PER_CROWDED_NODE);
  }
  var futureRowTopPixelsByYear = {};
  var futureRowPixelsByYear = {};
  (function () {
    var rowTopPixels = 0;
    for (var wholeYear = FUTURE_START_YEAR; wholeYear <= FUTURE_START_YEAR + 120; wholeYear++) {
      futureRowTopPixelsByYear[wholeYear] = rowTopPixels;
      futureRowPixelsByYear[wholeYear] = futureRowPixelsOf(wholeYear);
      rowTopPixels += futureRowPixelsByYear[wholeYear];
    }
  })();
  function yearToPixels(year) {
    if (year < FUTURE_START_YEAR) return TOP_PIXELS + (year - PROLOGUE_FIRST_YEAR) * PROLOGUE_PIXELS_PER_YEAR;
    var wholeYear = Math.floor(year + 1e-9);
    return FUTURE_TOP_PIXELS + futureRowTopPixelsByYear[wholeYear] + (year - wholeYear) * futureRowPixelsByYear[wholeYear];
  }
  function pixelsToYear(pixelY) {
    if (pixelY < FUTURE_TOP_PIXELS) return PROLOGUE_FIRST_YEAR + (pixelY - TOP_PIXELS) / PROLOGUE_PIXELS_PER_YEAR;
    var wholeYear = FUTURE_START_YEAR;
    while (futureRowTopPixelsByYear[wholeYear + 1] !== undefined && FUTURE_TOP_PIXELS + futureRowTopPixelsByYear[wholeYear + 1] <= pixelY) wholeYear++;
    return wholeYear + (pixelY - FUTURE_TOP_PIXELS - futureRowTopPixelsByYear[wholeYear]) / futureRowPixelsByYear[wholeYear];
  }
  // The sheet runs to the five-year mark after the latest history ends, then the row of endings.
  var LAST_HISTORY_YEAR = story.iterations.reduce(function (latest, iteration) { return Math.max(latest, iteration.endYear); }, FUTURE_START_YEAR);
  var LAST_SHEET_YEAR = Math.ceil((LAST_HISTORY_YEAR + 0.01) / 5) * 5;
  var ENDING_ROW_PIXELS = yearToPixels(LAST_SHEET_YEAR + 4);
  // The sheet ends a little below the row of endings; the title is on the cover, not on the sheet.
  var WORLD_HEIGHT = ENDING_ROW_PIXELS + 160;
  function embeddedX(node) { return 150 + node.embedX * (WORLD_WIDTH - 300); }
  // The game plays one season a turn: a simulated date such as 2031.25 is the spring of 2031.
  var SEASON_NAMES = ["Winter", "Spring", "Summer", "Autumn"];
  function wholeYearOf(fractionalYear) { return Math.floor(fractionalYear + 0.000001); }
  function seasonYearText(fractionalYear) {
    var wholeYear = wholeYearOf(fractionalYear);
    return SEASON_NAMES[Math.min(3, Math.round((fractionalYear - wholeYear) * 4))] + " " + wholeYear;
  }
  function monthYearText(fractionalYear) {
    var wholeYear = Math.floor(fractionalYear);
    var monthIndex = Math.min(11, Math.floor((fractionalYear - wholeYear) * 12 + 0.0001));
    return MONTH_NAMES[monthIndex] + " " + wholeYear;
  }

  function createSvgElement(tagName, attributes, parentElement) {
    var element = document.createElementNS(SVG_NAMESPACE, tagName);
    Object.keys(attributes || {}).forEach(function (attributeName) { element.setAttribute(attributeName, attributes[attributeName]); });
    if (parentElement) parentElement.appendChild(element);
    return element;
  }
  function addText(parentElement, content, attributes) {
    var textElement = createSvgElement("text", attributes, parentElement);
    textElement.textContent = content;
    return textElement;
  }
  function titleCase(text) { return text.toLowerCase().replace(/(^|\s)\S/g, function (letter) { return letter.toUpperCase(); }); }
  function plainLabel(node) { return node.label.replace("\n", " "); }

  // ── Paper, axes, band ────────────────────────────────────────────────────
  function paperGrainDataUrl() {
    var tileCanvas = document.createElement("canvas");
    tileCanvas.width = 220; tileCanvas.height = 220;
    var context = tileCanvas.getContext("2d");
    var imageData = context.createImageData(220, 220);
    var seedValue = 12345;
    for (var pixelIndex = 0; pixelIndex < imageData.data.length; pixelIndex += 4) {
      seedValue = (seedValue * 1103515245 + 12345) & 0x7fffffff;
      var shade = seedValue % 255;
      imageData.data[pixelIndex] = 90; imageData.data[pixelIndex + 1] = 76; imageData.data[pixelIndex + 2] = 52;
      imageData.data[pixelIndex + 3] = shade < 120 ? Math.round(shade / 9) : 0;
    }
    context.putImageData(imageData, 0, 0);
    return tileCanvas.toDataURL("image/png");
  }
  function drawPaper(layers) {
    var definitions = createSvgElement("defs", {}, stageElement);
    // A soft edge for the inquiry card's paper (its units are the card's own, so the edge looks the same at any zoom).
    var featherFilter = createSvgElement("filter", { id: "inquiry-feather", x: "-30%", y: "-30%", width: "160%", height: "160%" }, definitions);
    createSvgElement("feGaussianBlur", { stdDeviation: "7" }, featherFilter);
    var grainPattern = createSvgElement("pattern", { id: "grain", width: "220", height: "220", patternUnits: "userSpaceOnUse" }, definitions);
    createSvgElement("image", { href: paperGrainDataUrl(), width: "220", height: "220" }, grainPattern);
    [["arrow-ink", LINE_GREY_COLOR], ["arrow-ink-strong", LINE_STRONG_COLOR], ["arrow-red", RED_COLOR]].forEach(function (markerSpec) {
      var marker = createSvgElement("marker", { id: markerSpec[0], viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" }, definitions);
      createSvgElement("path", { d: "M0 1.2 L10 5 L0 8.8 Z", fill: markerSpec[1] }, marker);
    });
    [["arrow-open", LINE_GREY_COLOR], ["arrow-open-strong", LINE_STRONG_COLOR]].forEach(function (markerSpec) {
      var openMarker = createSvgElement("marker", { id: markerSpec[0], viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "9", markerHeight: "9", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" }, definitions);
      createSvgElement("path", { d: "M0.5 0.8 L9.5 5 L0.5 9.2", fill: "none", stroke: markerSpec[1], "stroke-width": "1.4", "stroke-linejoin": "miter" }, openMarker);
    });
    createSvgElement("rect", { "class": "sheet-fill", x: -4000, y: -4000, width: WORLD_WIDTH + 8000, height: WORLD_HEIGHT + 8000, fill: PAPER_COLOR }, layers.paper);
    createSvgElement("rect", { x: -4000, y: -4000, width: WORLD_WIDTH + 8000, height: WORLD_HEIGHT + 8000, fill: "url(#grain)" }, layers.paper);
  }
  var headerTopPixels = TOP_PIXELS - 150;
  function drawAxes(layers) {
    var axisFont = { "text-anchor": "middle", "font-family": FONT_FAMILY, "font-weight": "500", "font-size": "19", fill: "#b8463b" };
    function yearLabel(year, text) {
      addText(layers.yearLabels, text || String(year), Object.assign({ x: 36, y: yearToPixels(year) + 6 }, axisFont));
      addText(layers.yearLabels, text || String(year), Object.assign({ x: WORLD_WIDTH - 36, y: yearToPixels(year) + 6 }, axisFont));
    }
    for (var prologueYear = PROLOGUE_FIRST_YEAR; prologueYear < FUTURE_START_YEAR; prologueYear += 1) yearLabel(prologueYear);
    yearLabel(FUTURE_START_YEAR);
    for (var futureYear = 2030; futureYear <= LAST_SHEET_YEAR; futureYear += 5) yearLabel(futureYear);
    var sectionFont = { "font-family": FONT_FAMILY, "font-size": "15", "font-weight": "600", "letter-spacing": "3", fill: RED_COLOR };
    addText(layers.yearLabels, "THE REAL PAST", Object.assign({ x: 90, y: headerTopPixels + 50 }, sectionFont));
    // The 2027 line: where the real past ends and the simulated futures begin.
    createSvgElement("line", { x1: 70, y1: PROLOGUE_BOTTOM_PIXELS - 20, x2: WORLD_WIDTH - 70, y2: PROLOGUE_BOTTOM_PIXELS - 20, stroke: RED_COLOR, "stroke-width": "1.6" }, layers.axes);
    addText(layers.yearLabels, FUTURE_START_YEAR + " · THE SIMULATED FUTURES BEGIN", Object.assign({ x: 90, y: PROLOGUE_BOTTOM_PIXELS - 32 }, sectionFont));
    if (HAS_STARTING_STRIP) addText(layers.yearLabels, "THE GAME'S STARTING CONDITIONS: TECHNOLOGIES HELD AT THE START", Object.assign({ x: 90, y: PROLOGUE_BOTTOM_PIXELS + 8 }, sectionFont, { "font-size": "12", "font-weight": "500", fill: "#8a5a50" }));
    createSvgElement("line", { x1: 70, y1: ENDING_ROW_PIXELS - 60, x2: WORLD_WIDTH - 70, y2: ENDING_ROW_PIXELS - 60, stroke: INK_COLOR, "stroke-width": "1", "stroke-dasharray": "1 6" }, layers.axes);
    addText(layers.yearLabels, "ENDINGS SO FAR", Object.assign({ x: 90, y: ENDING_ROW_PIXELS - 72 }, sectionFont));
  }


  // ── Node drawings, measured so brackets never touch their text ───────────
  // The actor is a red mark inside the node: who reached a technology first, or where an event fired.
  // Size of the year-and-place line under every node; the centre year uses the same size.
  var MARK_FONT_SIZE = "11.5";
  function buildMarkText(group, baselineY, whenText, actorText) {
    var textElement = createSvgElement("text", { x: 0, y: baselineY, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": MARK_FONT_SIZE, fill: SUB_COLOR, "letter-spacing": "0.3" }, group);
    // The year in the mark has its own span, so the cursor's year can take its place while the node is being told.
    var yearMatches = String(whenText).match(/\d{4}/g);
    var yearText = yearMatches ? yearMatches[yearMatches.length - 1] : "";
    var yearIndex = yearText ? String(whenText).lastIndexOf(yearText) : -1;
    var beforeYearSpan = createSvgElement("tspan", {}, textElement);
    var yearSpan = createSvgElement("tspan", {}, textElement);
    var afterYearSpan = createSvgElement("tspan", {}, textElement);
    var actorSpan = createSvgElement("tspan", { fill: RED_COLOR, "font-weight": "600", "letter-spacing": "1" }, textElement);
    beforeYearSpan.textContent = yearIndex >= 0 ? whenText.slice(0, yearIndex) : whenText;
    yearSpan.textContent = yearText;
    afterYearSpan.textContent = (yearIndex >= 0 ? whenText.slice(yearIndex + yearText.length) : "") + (actorText ? " · " : "");
    actorSpan.textContent = actorText || "";
    if (yearText) group.markYear = { textElement: textElement, span: yearSpan, firstCharacterIndex: beforeYearSpan.textContent.length, characterCount: yearText.length };
    return textElement;
  }
  // Draws one node with its mark into nodeLayer (its paper backing into backingLayer); returns the drawing and its extents.
  function buildNodeDrawing(node, mark, nodeLayer, backingLayer) {
    var group = createSvgElement("g", { "class": "node", "data-id": node.id }, nodeLayer);
    var extents;
    var labelLines = node.label.split("\n");
    if (node.kind === "tech") {
      var widestLabel = 0;
      labelLines.forEach(function (lineText, lineIndex) {
        var lineElement = addText(group, lineText, { x: 0, y: lineIndex * TECH_LINE_PIXELS, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "16", "font-weight": "400", "letter-spacing": "0.8", fill: INK_COLOR });
        widestLabel = Math.max(widestLabel, lineElement.getComputedTextLength());
      });
      var lastBaseline = (labelLines.length - 1) * TECH_LINE_PIXELS;
      var rimY = lastBaseline + 6;
      var markElement = buildMarkText(group, rimY + 14, mark.when, mark.actor);
      var halfMark = markElement.getComputedTextLength() / 2;
      var bowlHalfWidth = Math.max(widestLabel / 2 + 10, halfMark * 1.55 + 8);
      var markRatio = halfMark / bowlHalfWidth;
      var bowlDepth = Math.max(20, 16.5 / (1 - markRatio * markRatio));
      var bowl = createSvgElement("path", { d: "M" + (-bowlHalfWidth) + " " + rimY + " Q0 " + (rimY + 2 * bowlDepth) + " " + bowlHalfWidth + " " + rimY, fill: "none", stroke: INK_COLOR, "stroke-width": "1.5" });
      group.insertBefore(bowl, group.firstChild);
      extents = { left: -bowlHalfWidth, right: bowlHalfWidth, top: -15, bottom: rimY + bowlDepth, inY: -16, outY: rimY + bowlDepth };
    } else if (node.kind === "ending") {
      var widestEnding = 0;
      labelLines.forEach(function (lineText, lineIndex) {
        var endingLine = addText(group, lineText, { x: 0, y: lineIndex * 21, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "19", "font-weight": "600", "letter-spacing": "1", fill: INK_COLOR });
        widestEnding = Math.max(widestEnding, endingLine.getComputedTextLength());
      });
      var endingLast = (labelLines.length - 1) * 21;
      var finaleElement = addText(group, node.finale, { x: 0, y: endingLast + 19, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "12", fill: RED_COLOR, "letter-spacing": "0.6" });
      group.tallyElement = addText(group, "", { x: 0, y: endingLast + 40, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "13", "font-weight": "600", fill: INK_COLOR, "letter-spacing": "1" });
      var halfEnding = Math.max(widestEnding, finaleElement.getComputedTextLength(), 120) / 2;
      extents = { left: -halfEnding, right: halfEnding, top: -17, bottom: endingLast + 46, inY: -18, outY: endingLast + 46 };
    } else {
      var widestEvent = 0;
      labelLines.forEach(function (lineText, lineIndex) {
        var eventStyle = { x: 0, y: lineIndex * EVENT_LINE_PIXELS, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "17", "font-weight": "600", fill: INK_COLOR };
        if (node.category === "forecast") eventStyle["font-style"] = "italic";
        if (node.category === "milestone") { eventStyle["font-size"] = "15"; eventStyle["letter-spacing"] = "2.2"; eventStyle["font-weight"] = "600"; }
        var eventLine = addText(group, node.category === "milestone" ? lineText.toUpperCase() : lineText, eventStyle);
        widestEvent = Math.max(widestEvent, eventLine.getComputedTextLength());
      });
      var eventLast = (labelLines.length - 1) * EVENT_LINE_PIXELS;
      var eventMark = buildMarkText(group, eventLast + 17, mark.when, mark.actor);
      var halfEvent = Math.max(widestEvent, eventMark.getComputedTextLength()) / 2;
      // The left side keeps room for the NEW tag, so it never runs into a neighbour.
      extents = { left: -halfEvent - 42, right: halfEvent, top: -15, bottom: eventLast + 20, inY: -16, outY: eventLast + 21 };
      group.newTag = addText(group, "NEW", { x: -halfEvent - 8, y: 0, "text-anchor": "end", "font-family": FONT_FAMILY, "font-size": "11", "font-weight": "600", "letter-spacing": "1.5", fill: RED_COLOR });
      group.newTag.style.display = "none";
    }
    // The extent of the words alone (arrows aim at it and route around it).
    var textBoxes = Array.prototype.filter.call(group.querySelectorAll("text"), function (textElement) { return textElement !== group.newTag && textElement.textContent; })
      .map(function (textElement) { return textElement.getBBox(); });
    var textExtents = {
      left: Math.min.apply(null, textBoxes.map(function (box) { return box.x; })) - 5,
      top: Math.min.apply(null, textBoxes.map(function (box) { return box.y; })) - 2,
      right: Math.max.apply(null, textBoxes.map(function (box) { return box.x + box.width; })) + 5,
      bottom: Math.max.apply(null, textBoxes.map(function (box) { return box.y + box.height; })) + 2,
    };
    // Arrows end just above the words, so their tips never touch the letters.
    extents.inY = Math.min(extents.inY, textExtents.top - 3);
    extents.top = Math.min(extents.top, extents.inY);
    // No backing boxes: the words sit straight on the sheet. Arrows steer around words where they can; where one
    // cannot, it shows passing behind the word. The (empty) backing group keeps the node's layers in step.
    var backing = createSvgElement("g", {}, backingLayer);
    group.backing = backing;
    return { group: group, extents: extents, textExtents: textExtents };
  }
  function positionDrawing(record) {
    var transform = "translate(" + record.x.toFixed(1) + " " + record.y.toFixed(1) + ")";
    record.group.setAttribute("transform", transform);
    record.group.backing.setAttribute("transform", transform);
  }
  // The lowest anchor a node dated `date` may take and still be drawn inside its own calendar year.
  function lowestYInYearOf(date) {
    return yearToPixels(Math.floor(date + 1e-6) + 1) - 1;
  }
  function highestYInYearOf(date) {
    return yearToPixels(Math.floor(date + 1e-6));
  }
  function boxesOf(record) {
    record.box = { left: record.x + record.extents.left, right: record.x + record.extents.right, top: record.y + record.extents.top, bottom: record.y + record.extents.bottom };
    record.textBox = { left: record.x + record.textExtents.left, right: record.x + record.textExtents.right, top: record.y + record.textExtents.top, bottom: record.y + record.textExtents.bottom };
  }

  // Sizes depend only on the label and the mark, so they are measured once per combination.
  var measureLayer = null;
  var measuredSizes = {};
  // Centre of the year inside a node's mark, relative to the node's anchor; null when the mark has no year.
  function measuredYearCentre(group) {
    var markYear = group.markYear;
    if (!markYear) return null;
    try {
      var firstCharacterStart = markYear.textElement.getStartPositionOfChar(markYear.firstCharacterIndex);
      var lastCharacterEnd = markYear.textElement.getEndPositionOfChar(markYear.firstCharacterIndex + markYear.characterCount - 1);
      return { x: (firstCharacterStart.x + lastCharacterEnd.x) / 2, y: firstCharacterStart.y };
    } catch (measureError) { return null; }
  }
  function measuredSize(node, mark) {
    var sizeKey = node.id + "|" + mark.when + "|" + mark.actor;
    if (!measuredSizes[sizeKey]) {
      var drawing = buildNodeDrawing(node, mark, measureLayer, measureLayer);
      measuredSizes[sizeKey] = { extents: drawing.extents, textExtents: drawing.textExtents, yearCentre: measuredYearCentre(drawing.group) };
      measureLayer.removeChild(drawing.group);
      measureLayer.removeChild(drawing.group.backing);
    }
    return measuredSizes[sizeKey];
  }

  // ── Placement: keep the year, move sideways first ───────────────────────
  function overlapsAny(box, placedBoxes) {
    for (var boxIndex = 0; boxIndex < placedBoxes.length; boxIndex++) {
      var other = placedBoxes[boxIndex];
      if (box.left - 14 < other.right && other.left - 14 < box.right && box.top - 10 < other.bottom && other.top - 10 < box.bottom) return true;
    }
    return false;
  }
  function placeNode(record, placedBoxes, preferredX, preferredY, lowestYInOwnYear, highestYInOwnYear) {
    var extents = record.extents;
    var minimumX = FIELD_LEFT - extents.left;
    var maximumX = FIELD_RIGHT - extents.right;
    var startX = Math.min(Math.max(preferredX, minimumX), maximumX);
    if (lowestYInOwnYear !== undefined) {
      var widestSideSteps = Math.ceil(2 * (maximumX - minimumX) / 22) + 2;
      // Candidate heights: from its own date down to the end of its year, then up to the start of its year.
      var yearCandidateYs = [];
      for (var downY = preferredY; downY <= lowestYInOwnYear; downY += 6) yearCandidateYs.push(downY);
      for (var upY = preferredY - 6; highestYInOwnYear !== undefined && upY >= highestYInOwnYear; upY -= 6) yearCandidateYs.push(upY);
      for (var yearCandidateIndex = 0; yearCandidateIndex < yearCandidateYs.length; yearCandidateIndex++) {
        var yearCandidateY = yearCandidateYs[yearCandidateIndex];
        for (var yearSideStep = 0; yearSideStep < widestSideSteps; yearSideStep++) {
          var yearCandidateX = startX + (yearSideStep % 2 === 0 ? 1 : -1) * Math.ceil(yearSideStep / 2) * 22;
          if (yearCandidateX < minimumX - 0.5 || yearCandidateX > maximumX + 0.5) continue;
          var yearBox = { left: yearCandidateX + extents.left, right: yearCandidateX + extents.right, top: yearCandidateY + extents.top, bottom: yearCandidateY + extents.bottom };
          if (!overlapsAny(yearBox, placedBoxes)) { placedBoxes.push(yearBox); record.x = yearCandidateX; record.y = yearCandidateY; boxesOf(record); return; }
        }
      }
    }
    for (var downStep = 0; downStep < 80; downStep++) {
      var candidateY = preferredY + downStep * 8;
      for (var sideStep = 0; sideStep < 70; sideStep++) {
        var candidateX = startX + (sideStep % 2 === 0 ? 1 : -1) * Math.ceil(sideStep / 2) * 22;
        if (candidateX < minimumX - 0.5 || candidateX > maximumX + 0.5) continue;
        var box = { left: candidateX + extents.left, right: candidateX + extents.right, top: candidateY + extents.top, bottom: candidateY + extents.bottom };
        if (!overlapsAny(box, placedBoxes)) { placedBoxes.push(box); record.x = candidateX; record.y = candidateY; boxesOf(record); return; }
      }
    }
    record.x = startX; record.y = preferredY;
    boxesOf(record);
    placedBoxes.push(record.box);
  }

  // ── Routing: a chain of vertical-tangent splines through detour points beside any words in the way ──
  // ── Arrows as a tree ───────────────────────────────────────────────────────
  // Every arrow runs only vertically and horizontally, with rounded corners, so arrows cross each other only at right
  // angles. A source drops one trunk straight down (its arrows of one kind share it); each arrow branches off in a
  // horizontal run in a free lane and drops straight into the top of its target, or comes into the near side of the
  // target's words when the target sits level with its source. Several candidate routes are scored: crossing words
  // (the target's own included, before it arrives) costs most, running along another source's arrow costs much, and
  // among clean routes the one with fewer bends, a shorter length and its branch nearest the target wins. Long arrows
  // also try a staircase that steps down around each word in the way, drifting toward the target.
  var CORNER_RADIUS_PIXELS = 14;
  var WORD_CLEARANCE_PIXELS = 5;
  var LANE_STEP_PIXELS = 6;
  var MINIMUM_RUN_PIXELS = 12;
  var MINIMUM_DROP_PIXELS = 8;
  var WORD_CROSSING_COST = 1000;
  var SHARED_RUN_COST = 300;
  var BEND_COST = 18;
  var LENGTH_COST_PER_PIXEL = 0.02;
  var STAIRCASE_STEP_LIMIT = 16;
  // Branch lanes are tried near the source and near the target only (the long middle is left to the trunk).
  var LANE_REACH_PIXELS = 66;
  var SIDE_COLUMN_STEP_PIXELS = 12;
  // Arrows of the two kinds leave a source side by side, so a solid tech-tree trunk and a dotted one never coincide.
  var TRUNK_OFFSET_BY_KIND = { lineage: -3, activates: 3 };

  function segmentCrossesBox(firstPoint, secondPoint, box) {
    var left = Math.min(firstPoint.x, secondPoint.x);
    var right = Math.max(firstPoint.x, secondPoint.x);
    var top = Math.min(firstPoint.y, secondPoint.y);
    var bottom = Math.max(firstPoint.y, secondPoint.y);
    if (right < box.left - WORD_CLEARANCE_PIXELS || left > box.right + WORD_CLEARANCE_PIXELS) return false;
    return !(bottom < box.top - WORD_CLEARANCE_PIXELS || top > box.bottom + WORD_CLEARANCE_PIXELS);
  }
  function wordsCrossedBySegment(firstPoint, secondPoint, obstacles) {
    var crossed = 0;
    for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) if (segmentCrossesBox(firstPoint, secondPoint, obstacles[obstacleIndex])) crossed++;
    return crossed;
  }
  // Runs already laid by other sources' arrows that a new segment would lie along. Placed runs are kept in buckets by
  // direction and position (RUN_BUCKET_PIXELS wide), so only runs on nearly the same line are compared.
  var RUN_BUCKET_PIXELS = 3;
  function emptyPlacedRuns() { return { vertical: {}, horizontal: {} }; }
  function sharedRunCount(firstPoint, secondPoint, placedRuns, sourceId) {
    var isVertical = Math.abs(firstPoint.x - secondPoint.x) < 0.5;
    var coordinate = isVertical ? firstPoint.x : firstPoint.y;
    var low = isVertical ? Math.min(firstPoint.y, secondPoint.y) : Math.min(firstPoint.x, secondPoint.x);
    var high = isVertical ? Math.max(firstPoint.y, secondPoint.y) : Math.max(firstPoint.x, secondPoint.x);
    var buckets = isVertical ? placedRuns.vertical : placedRuns.horizontal;
    var bucketIndex = Math.round(coordinate / RUN_BUCKET_PIXELS);
    var shared = 0;
    for (var neighbourIndex = bucketIndex - 1; neighbourIndex <= bucketIndex + 1; neighbourIndex++) {
      var bucket = buckets[neighbourIndex];
      if (!bucket) continue;
      for (var runIndex = 0; runIndex < bucket.length; runIndex++) {
        var run = bucket[runIndex];
        if (run.sourceId === sourceId || Math.abs(run.coordinate - coordinate) > 3) continue;
        if (Math.min(high, run.high) - Math.max(low, run.low) > 6) shared++;
      }
    }
    return shared;
  }
  function withoutRedundantPoints(points) {
    var kept = [points[0]];
    for (var pointIndex = 1; pointIndex < points.length; pointIndex++) {
      var point = points[pointIndex];
      var last = kept[kept.length - 1];
      if (Math.abs(point.x - last.x) < 0.5 && Math.abs(point.y - last.y) < 0.5) continue;
      if (kept.length >= 2) {
        var beforeLast = kept[kept.length - 2];
        var sameVertical = Math.abs(beforeLast.x - last.x) < 0.5 && Math.abs(last.x - point.x) < 0.5;
        var sameHorizontal = Math.abs(beforeLast.y - last.y) < 0.5 && Math.abs(last.y - point.y) < 0.5;
        if (sameVertical || sameHorizontal) { kept[kept.length - 1] = point; continue; }
      }
      kept.push(point);
    }
    return kept;
  }
  // A route is usable only if it keeps moving forward along each run (no doubling back) and arrives the right way:
  // downward into a top entry, inward into a side entry.
  function routeIsUsable(points, entry) {
    var last = points[points.length - 1];
    var beforeLast = points[points.length - 2];
    if (!beforeLast) return false;
    if (entry.side === "top" && !(beforeLast.y < last.y - 0.5 && Math.abs(beforeLast.x - last.x) < 0.5)) return false;
    if (entry.side === "left" && !(beforeLast.x < last.x - 0.5 && Math.abs(beforeLast.y - last.y) < 0.5)) return false;
    if (entry.side === "right" && !(beforeLast.x > last.x + 0.5 && Math.abs(beforeLast.y - last.y) < 0.5)) return false;
    for (var pointIndex = 1; pointIndex < points.length - 1; pointIndex++) {
      var incomingX = Math.sign(points[pointIndex].x - points[pointIndex - 1].x);
      var incomingY = Math.sign(points[pointIndex].y - points[pointIndex - 1].y);
      var outgoingX = Math.sign(points[pointIndex + 1].x - points[pointIndex].x);
      var outgoingY = Math.sign(points[pointIndex + 1].y - points[pointIndex].y);
      if (incomingX && incomingX === -outgoingX) return false;
      if (incomingY && incomingY === -outgoingY) return false;
    }
    return true;
  }
  function routeCost(points, obstacles, targetBox, placedRuns, sourceId, preferredLaneY) {
    var cost = 0;
    var length = 0;
    for (var segmentIndex = 0; segmentIndex < points.length - 1; segmentIndex++) {
      var first = points[segmentIndex];
      var second = points[segmentIndex + 1];
      cost += WORD_CROSSING_COST * wordsCrossedBySegment(first, second, obstacles);
      // The target's own words count too, except on the last run, which ends at them.
      if (segmentIndex < points.length - 2 && segmentCrossesBox(first, second, targetBox)) cost += WORD_CROSSING_COST;
      cost += SHARED_RUN_COST * sharedRunCount(first, second, placedRuns, sourceId);
      length += Math.abs(second.x - first.x) + Math.abs(second.y - first.y);
    }
    cost += BEND_COST * (points.length - 2) + LENGTH_COST_PER_PIXEL * length;
    if (preferredLaneY !== undefined && points.length > 3) cost += 0.3 * Math.abs(points[1].y - preferredLaneY);
    return cost;
  }
  function rangeOfSteps(from, to, step) {
    var values = [];
    if (to < from) return values;
    for (var value = from; value <= to + 0.01; value += step) values.push(value);
    if (values[values.length - 1] < to - 0.01) values.push(to);
    return values;
  }
  // From the exit down to a lane at goalY, stepping sideways round each word in the way (to the side nearer goalX,
  // or the other side if that run is blocked), so the route drifts toward the target as it descends.
  function staircaseDown(exitPoint, goalY, goalX, obstacles) {
    var points = [exitPoint];
    var currentX = exitPoint.x;
    var currentY = exitPoint.y;
    for (var stepCount = 0; stepCount < STAIRCASE_STEP_LIMIT; stepCount++) {
      var blocker = null;
      for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) {
        var box = obstacles[obstacleIndex];
        if (currentX < box.left - WORD_CLEARANCE_PIXELS || currentX > box.right + WORD_CLEARANCE_PIXELS) continue;
        if (box.top - WORD_CLEARANCE_PIXELS <= currentY || box.top - WORD_CLEARANCE_PIXELS >= goalY) continue;
        if (!blocker || box.top < blocker.top) blocker = box;
      }
      if (!blocker) break;
      var laneY = Math.max(currentY + MINIMUM_DROP_PIXELS, blocker.top - WORD_CLEARANCE_PIXELS - 7);
      var leftX = blocker.left - WORD_CLEARANCE_PIXELS - 9;
      var rightX = blocker.right + WORD_CLEARANCE_PIXELS + 9;
      var sideOptions = Math.abs(leftX - goalX) <= Math.abs(rightX - goalX) ? [leftX, rightX] : [rightX, leftX];
      var chosenX = sideOptions[0];
      for (var optionIndex = 0; optionIndex < sideOptions.length; optionIndex++) {
        if (!wordsCrossedBySegment({ x: currentX, y: laneY }, { x: sideOptions[optionIndex], y: laneY }, obstacles)) { chosenX = sideOptions[optionIndex]; break; }
      }
      points.push({ x: currentX, y: laneY }, { x: chosenX, y: laneY });
      currentX = chosenX;
      currentY = laneY;
    }
    points.push({ x: currentX, y: Math.max(goalY, currentY) });
    return points;
  }
  // Across toward goalX along a lane, stepping up or down to a neighbouring free lane (within minY..maxY) just before
  // each word in the way, so a long run threads between the rows instead of through them.
  function walkAcross(startPoint, goalX, minY, maxY, obstacles) {
    var points = [startPoint];
    var currentX = startPoint.x;
    var currentY = startPoint.y;
    var direction = Math.sign(goalX - currentX);
    for (var stepCount = 0; stepCount < STAIRCASE_STEP_LIMIT && direction !== 0; stepCount++) {
      var nearestEdgeX = null;
      for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) {
        var box = obstacles[obstacleIndex];
        if (currentY < box.top - WORD_CLEARANCE_PIXELS || currentY > box.bottom + WORD_CLEARANCE_PIXELS) continue;
        var edgeX = direction > 0 ? box.left - WORD_CLEARANCE_PIXELS : box.right + WORD_CLEARANCE_PIXELS;
        var isAhead = direction > 0 ? edgeX > currentX && edgeX < goalX : edgeX < currentX && edgeX > goalX;
        if (isAhead && (nearestEdgeX === null || Math.abs(edgeX - currentX) < Math.abs(nearestEdgeX - currentX))) nearestEdgeX = edgeX;
      }
      if (nearestEdgeX === null) break;
      var stopX = nearestEdgeX - direction * 8;
      if ((stopX - currentX) * direction < 0) stopX = currentX;
      var nextY = null;
      for (var offset = LANE_STEP_PIXELS; offset <= 90 && nextY === null; offset += LANE_STEP_PIXELS) {
        [currentY - offset, currentY + offset].forEach(function (candidateY) {
          if (nextY !== null || candidateY < minY || candidateY > maxY) return;
          if (wordsCrossedBySegment({ x: stopX, y: currentY }, { x: stopX, y: candidateY }, obstacles)) return;
          // The new lane must get past the word that stopped the run.
          if (wordsCrossedBySegment({ x: stopX, y: candidateY }, { x: nearestEdgeX + direction * 30, y: candidateY }, obstacles)) return;
          nextY = candidateY;
        });
      }
      if (nextY === null) break;
      points.push({ x: stopX, y: currentY }, { x: stopX, y: nextY });
      currentX = stopX;
      currentY = nextY;
    }
    points.push({ x: goalX, y: currentY });
    return points;
  }
  // The best axis-aligned route from an exit below a source to an entry at the top or side of a target.
  function treeRoute(exitPoint, entry, obstacles, targetBox, placedRuns, sourceId) {
    var candidates = [];
    var preferredLaneY;
    if (entry.side === "top") {
      preferredLaneY = entry.y - 22;
      // Straight down when the trunk already falls on the target.
      if (exitPoint.x >= targetBox.left + 4 && exitPoint.x <= targetBox.right - 4) candidates.push([exitPoint, { x: exitPoint.x, y: entry.y }]);
      var nearSourceLanes = rangeOfSteps(exitPoint.y + MINIMUM_RUN_PIXELS, Math.min(exitPoint.y + LANE_REACH_PIXELS, entry.y - MINIMUM_RUN_PIXELS), LANE_STEP_PIXELS);
      var nearTargetLanes = rangeOfSteps(Math.max(entry.y - LANE_REACH_PIXELS, exitPoint.y + LANE_REACH_PIXELS + LANE_STEP_PIXELS), entry.y - MINIMUM_RUN_PIXELS, LANE_STEP_PIXELS);
      nearSourceLanes.concat(nearTargetLanes).forEach(function (laneY) {
        candidates.push([exitPoint, { x: exitPoint.x, y: laneY }, { x: entry.x, y: laneY }, { x: entry.x, y: entry.y }]);
      });
      // Threaded routes: down to a lane, across between the rows, and down into the target.
      if (entry.y - exitPoint.y >= 2 * MINIMUM_RUN_PIXELS) {
        var threadMinimumY = exitPoint.y + MINIMUM_RUN_PIXELS;
        var threadMaximumY = entry.y - MINIMUM_RUN_PIXELS;
        [threadMinimumY, threadMinimumY + 18, (threadMinimumY + threadMaximumY) / 2, threadMaximumY - 24, threadMaximumY].forEach(function (startLaneY) {
          if (startLaneY < threadMinimumY || startLaneY > threadMaximumY) return;
          var walked = walkAcross({ x: exitPoint.x, y: startLaneY }, entry.x, threadMinimumY, threadMaximumY, obstacles);
          var walkEnd = walked[walked.length - 1];
          candidates.push([exitPoint].concat(walked, [{ x: entry.x, y: entry.y }]));
          if (walkEnd.y < threadMaximumY) candidates.push([exitPoint].concat(walked, [{ x: entry.x, y: entry.y }]));
        });
      }
      // Stepped routes: down around the words to a depth near the target, drifting toward the target's column or
      // keeping near the source's, then into the target along the best free lane below that depth.
      if (entry.y - exitPoint.y >= 2 * MINIMUM_RUN_PIXELS) {
        [entry.y - LANE_REACH_PIXELS, entry.y - 36, entry.y - MINIMUM_RUN_PIXELS].forEach(function (depthY) {
          if (depthY <= exitPoint.y + MINIMUM_DROP_PIXELS) return;
          [entry.x, exitPoint.x].forEach(function (driftX) {
            var staircase = staircaseDown(exitPoint, depthY, driftX, obstacles);
            var end = staircase[staircase.length - 1];
            rangeOfSteps(end.y, entry.y - MINIMUM_RUN_PIXELS, LANE_STEP_PIXELS).forEach(function (finalLaneY) {
              candidates.push(staircase.concat([{ x: end.x, y: finalLaneY }, { x: entry.x, y: finalLaneY }, { x: entry.x, y: entry.y }]));
            });
          });
        });
      }
    } else {
      // Into the side: down to a lane, across to a column just outside the target's words, to their middle, and in.
      var outward = entry.side === "left" ? -1 : 1;
      var columns = rangeOfSteps(14, 110, SIDE_COLUMN_STEP_PIXELS).map(function (distance) { return entry.x + outward * distance; });
      var lanes = rangeOfSteps(Math.max(exitPoint.y + MINIMUM_DROP_PIXELS, entry.y - LANE_REACH_PIXELS), Math.max(exitPoint.y + MINIMUM_DROP_PIXELS, entry.y) + LANE_REACH_PIXELS, LANE_STEP_PIXELS);
      if ((outward < 0 ? exitPoint.x < entry.x : exitPoint.x > entry.x) && entry.y > exitPoint.y + MINIMUM_DROP_PIXELS) {
        candidates.push([exitPoint, { x: exitPoint.x, y: entry.y }, { x: entry.x, y: entry.y }]);
      }
      lanes.forEach(function (laneY) {
        columns.forEach(function (columnX) {
          candidates.push([exitPoint, { x: exitPoint.x, y: laneY }, { x: columnX, y: laneY }, { x: columnX, y: entry.y }, { x: entry.x, y: entry.y }]);
        });
      });
      if (entry.y - exitPoint.y >= 2 * MINIMUM_RUN_PIXELS) {
        var outsideX = entry.x + outward * 18;
        var staircase = staircaseDown(exitPoint, entry.y - 18, outsideX, obstacles);
        var end = staircase[staircase.length - 1];
        candidates.push(staircase.concat([{ x: outsideX, y: end.y }, { x: outsideX, y: entry.y }, { x: entry.x, y: entry.y }]));
      }
    }
    var best = null;
    var bestCost = Infinity;
    candidates.forEach(function (rawPoints) {
      var points = withoutRedundantPoints(rawPoints);
      if (!routeIsUsable(points, entry)) return;
      var cost = routeCost(points, obstacles, targetBox, placedRuns, sourceId, preferredLaneY);
      if (cost < bestCost) { bestCost = cost; best = points; }
    });
    return best;
  }
  // SVG path data for an axis-aligned polyline with rounded corners; the last run is straight, so the head lines up.
  function roundedPathData(points) {
    var pathData = "M" + points[0].x.toFixed(1) + " " + points[0].y.toFixed(1);
    for (var pointIndex = 1; pointIndex < points.length - 1; pointIndex++) {
      var before = points[pointIndex - 1];
      var corner = points[pointIndex];
      var after = points[pointIndex + 1];
      var incomingLength = Math.abs(corner.x - before.x) + Math.abs(corner.y - before.y);
      var outgoingLength = Math.abs(after.x - corner.x) + Math.abs(after.y - corner.y);
      var radius = Math.min(CORNER_RADIUS_PIXELS, incomingLength / 2, outgoingLength / 2);
      var incomingX = Math.sign(corner.x - before.x);
      var incomingY = Math.sign(corner.y - before.y);
      var outgoingX = Math.sign(after.x - corner.x);
      var outgoingY = Math.sign(after.y - corner.y);
      pathData += " L" + (corner.x - incomingX * radius).toFixed(1) + " " + (corner.y - incomingY * radius).toFixed(1);
      pathData += " Q" + corner.x.toFixed(1) + " " + corner.y.toFixed(1) + " " + (corner.x + outgoingX * radius).toFixed(1) + " " + (corner.y + outgoingY * radius).toFixed(1);
    }
    var last = points[points.length - 1];
    pathData += " L" + last.x.toFixed(1) + " " + last.y.toFixed(1);
    return pathData;
  }
  function recordRuns(points, placedRuns, sourceId) {
    for (var segmentIndex = 0; segmentIndex < points.length - 1; segmentIndex++) {
      var first = points[segmentIndex];
      var second = points[segmentIndex + 1];
      var isVertical = Math.abs(first.x - second.x) < 0.5;
      var coordinate = isVertical ? first.x : first.y;
      var buckets = isVertical ? placedRuns.vertical : placedRuns.horizontal;
      var bucketIndex = Math.round(coordinate / RUN_BUCKET_PIXELS);
      (buckets[bucketIndex] = buckets[bucketIndex] || []).push({
        sourceId: sourceId, coordinate: coordinate,
        low: isVertical ? Math.min(first.y, second.y) : Math.min(first.x, second.x),
        high: isVertical ? Math.max(first.y, second.y) : Math.max(first.x, second.x),
      });
    }
  }
  // Routes a set of edges between placed records: one trunk per source and kind, spread entry ports per target.
  // A target is entered at its top when it lies below the source's exit, or from the near side of its words when not
  // (or when no route into the top works).
  function routeEdges(edgeList, recordOf, obstacleRecords) {
    var incomingByTarget = {};
    edgeList.forEach(function (edge) { (incomingByTarget[edge.to] = incomingByTarget[edge.to] || []).push(edge); });
    var placedRuns = emptyPlacedRuns();
    var routed = [];
    var orderedTargets = Object.keys(incomingByTarget).sort(function (firstId, secondId) { return recordOf(firstId).y - recordOf(secondId).y; });
    orderedTargets.forEach(function (targetId) {
      var targetRecord = recordOf(targetId);
      var targetTextBox = targetRecord.textBox;
      var edgesIn = incomingByTarget[targetId].slice().sort(function (first, second) { return recordOf(first.from).x - recordOf(second.from).x; });
      var portSpacing = Math.min(14, (targetRecord.box.right - targetRecord.box.left) / (edgesIn.length + 1));
      edgesIn.forEach(function (edge, portIndex) {
        var sourceRecord = recordOf(edge.from);
        var exitPoint = { x: sourceRecord.x + (TRUNK_OFFSET_BY_KIND[edge.kind] || 0), y: sourceRecord.y + sourceRecord.extents.outY };
        var portX = targetRecord.x + (portIndex - (edgesIn.length - 1) / 2) * portSpacing;
        // A trunk that falls on the target's words enters where it falls.
        if (exitPoint.x >= targetTextBox.left + 4 && exitPoint.x <= targetTextBox.right - 4) portX = exitPoint.x;
        var topEntry = { side: "top", x: portX, y: targetRecord.y + targetRecord.extents.inY - 1 };
        var entersFromLeft = exitPoint.x < (targetTextBox.left + targetTextBox.right) / 2;
        var sideEntry = {
          side: entersFromLeft ? "left" : "right",
          x: entersFromLeft ? targetTextBox.left - 4 : targetTextBox.right + 4,
          y: (targetTextBox.top + targetTextBox.bottom) / 2 + (portIndex - (edgesIn.length - 1) / 2) * 5,
        };
        var corridorLeft = Math.min(exitPoint.x, topEntry.x, sideEntry.x) - 380;
        var corridorRight = Math.max(exitPoint.x, topEntry.x, sideEntry.x) + 380;
        var corridorTop = Math.min(exitPoint.y, topEntry.y, sideEntry.y) - 20;
        var corridorBottom = Math.max(exitPoint.y, topEntry.y, sideEntry.y) + 80;
        var obstacles = [];
        obstacleRecords.forEach(function (record) {
          if (record === sourceRecord || record === targetRecord || !record.textBox) return;
          var box = record.textBox;
          if (box.right < corridorLeft || box.left > corridorRight || box.bottom < corridorTop || box.top > corridorBottom) return;
          obstacles.push(box);
        });
        var points = null;
        var topCost = Infinity;
        if (topEntry.y - exitPoint.y >= MINIMUM_DROP_PIXELS) {
          points = treeRoute(exitPoint, topEntry, obstacles, targetTextBox, placedRuns, edge.from);
          if (points) topCost = routeCost(points, obstacles, targetTextBox, placedRuns, edge.from);
        }
        if (topCost >= WORD_CROSSING_COST) {
          var sidePoints = treeRoute(exitPoint, sideEntry, obstacles, targetTextBox, placedRuns, edge.from);
          if (sidePoints && routeCost(sidePoints, obstacles, targetTextBox, placedRuns, edge.from) < topCost) points = sidePoints;
        }
        if (!points) points = [exitPoint, { x: exitPoint.x, y: topEntry.y }, { x: topEntry.x, y: topEntry.y }];
        recordRuns(points, placedRuns, edge.from);
        routed.push({ id: edge.id, from: edge.from, to: edge.to, kind: edge.kind, pathData: roundedPathData(points), points: points });
      });
    });
    return routed;
  }

  // ── Freestyle arrows, for the cover only ─────────────────────────────────
  // The earlier curved routing (spline chains that detour round words), kept for the cover's baked texture, whose
  // looser linework reads better as a background than the chart's right-angled trees.
  function freestyleSegmentPoint(fromPoint, toPoint, fanOffset, parameter) {
    var handle = Math.max(20, (toPoint.y - fromPoint.y) * 0.45);
    var firstControl = { x: fromPoint.x + fanOffset, y: fromPoint.y + handle };
    var secondControl = { x: toPoint.x, y: toPoint.y - handle };
    var inverse = 1 - parameter;
    return {
      x: inverse * inverse * inverse * fromPoint.x + 3 * inverse * inverse * parameter * firstControl.x + 3 * inverse * parameter * parameter * secondControl.x + parameter * parameter * parameter * toPoint.x,
      y: inverse * inverse * inverse * fromPoint.y + 3 * inverse * inverse * parameter * firstControl.y + 3 * inverse * parameter * parameter * secondControl.y + parameter * parameter * parameter * toPoint.y,
    };
  }
  function freestyleFirstCollision(waypoints, fanOffset, obstacles) {
    for (var segmentIndex = 0; segmentIndex < waypoints.length - 1; segmentIndex++) {
      var segmentFan = segmentIndex === 0 ? fanOffset : 0;
      for (var sampleIndex = 1; sampleIndex < 28; sampleIndex++) {
        var point = freestyleSegmentPoint(waypoints[segmentIndex], waypoints[segmentIndex + 1], segmentFan, sampleIndex / 28);
        for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) {
          var box = obstacles[obstacleIndex];
          if (point.x > box.left - 7 && point.x < box.right + 7 && point.y > box.top - 7 && point.y < box.bottom + 7) return { segmentIndex: segmentIndex, box: box };
        }
      }
    }
    return null;
  }
  function freestyleCollisionCount(waypoints, fanOffset, obstacles) {
    var hitIndexes = {};
    for (var segmentIndex = 0; segmentIndex < waypoints.length - 1; segmentIndex++) {
      for (var sampleIndex = 1; sampleIndex < 20; sampleIndex++) {
        var point = freestyleSegmentPoint(waypoints[segmentIndex], waypoints[segmentIndex + 1], segmentIndex === 0 ? fanOffset : 0, sampleIndex / 20);
        for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) {
          if (hitIndexes[obstacleIndex]) continue;
          var box = obstacles[obstacleIndex];
          if (point.x > box.left - 7 && point.x < box.right + 7 && point.y > box.top - 7 && point.y < box.bottom + 7) hitIndexes[obstacleIndex] = true;
        }
      }
    }
    return Object.keys(hitIndexes).length;
  }
  function freestyleRoutedPath(startPoint, endPoint, fanOffset, obstacles, tailPixels, arrivalDirection) {
    var waypoints = [startPoint, endPoint];
    for (var attempt = 0; attempt < 10; attempt++) {
      var collision = freestyleFirstCollision(waypoints, fanOffset, obstacles);
      if (!collision) break;
      var fromPoint = waypoints[collision.segmentIndex];
      var toPoint = waypoints[collision.segmentIndex + 1];
      if (toPoint.y - fromPoint.y < 40) break;
      var detourY = Math.min(Math.max((collision.box.top + collision.box.bottom) / 2, fromPoint.y + 20), toPoint.y - 20);
      var leftOption = waypoints.slice(); leftOption.splice(collision.segmentIndex + 1, 0, { x: collision.box.left - 16, y: detourY });
      var rightOption = waypoints.slice(); rightOption.splice(collision.segmentIndex + 1, 0, { x: collision.box.right + 16, y: detourY });
      var middleX = (fromPoint.x + toPoint.x) / 2;
      var leftCost = freestyleCollisionCount(leftOption, fanOffset, obstacles) * 1000 + Math.abs(collision.box.left - 16 - middleX);
      var rightCost = freestyleCollisionCount(rightOption, fanOffset, obstacles) * 1000 + Math.abs(collision.box.right + 16 - middleX);
      waypoints = leftCost <= rightCost ? leftOption : rightOption;
    }
    var pathData = "M" + waypoints[0].x.toFixed(1) + " " + waypoints[0].y.toFixed(1);
    for (var segmentIndex = 0; segmentIndex < waypoints.length - 1; segmentIndex++) {
      var segmentStart = waypoints[segmentIndex];
      var segmentEnd = waypoints[segmentIndex + 1];
      var handle = Math.max(20, (segmentEnd.y - segmentStart.y) * 0.45);
      var segmentFan = segmentIndex === 0 ? fanOffset : 0;
      var firstControlText = (segmentStart.x + segmentFan).toFixed(1) + " " + (segmentStart.y + handle).toFixed(1);
      if (segmentIndex < waypoints.length - 2) {
        pathData += " C" + firstControlText + " " + segmentEnd.x.toFixed(1) + " " + (segmentEnd.y - handle).toFixed(1) + " " + segmentEnd.x.toFixed(1) + " " + segmentEnd.y.toFixed(1);
        continue;
      }
      // The last piece: no forced vertical arrival; it comes in along the line from the previous waypoint.
      var chordX = segmentEnd.x - segmentStart.x;
      var chordY = segmentEnd.y - segmentStart.y;
      var chordLength = Math.max(1, Math.hypot(chordX, chordY));
      var directionX = chordX / chordLength;
      var directionY = chordY / chordLength;
      if (arrivalDirection) {
        directionX = arrivalDirection.x;
        directionY = arrivalDirection.y;
      } else {
        var maximumSideways = Math.sin(FREESTYLE_MAXIMUM_TOP_ARRIVAL_DEGREES * Math.PI / 180);
        if (directionY <= 0 || Math.abs(directionX) > maximumSideways) {
          directionX = (directionX < 0 ? -1 : 1) * Math.min(Math.abs(directionX), maximumSideways);
          directionY = Math.sqrt(1 - directionX * directionX);
        }
      }
      var tailLength = Math.min(tailPixels || 0, chordLength * 0.6);
      var curveEndX = segmentEnd.x - directionX * tailLength;
      var curveEndY = segmentEnd.y - directionY * tailLength;
      var arrivalHandle = Math.max(16, chordLength * 0.3);
      pathData += " C" + firstControlText + " " + (curveEndX - directionX * arrivalHandle).toFixed(1) + " " + (curveEndY - directionY * arrivalHandle).toFixed(1) + " " + curveEndX.toFixed(1) + " " + curveEndY.toFixed(1);
      if (tailLength > 0) pathData += " L" + segmentEnd.x.toFixed(1) + " " + segmentEnd.y.toFixed(1);
    }
    return pathData;
  }
  var FREESTYLE_ARROW_TAIL_PIXELS = 14;
  // An arrow from above enters a label through its top, arriving at most this far from straight down;
  // an arrow that comes mostly from the side, level, or from below enters the near side, arriving level.
  var FREESTYLE_MAXIMUM_TOP_ARRIVAL_DEGREES = 40;
  var FREESTYLE_TOP_ENTRY_MAXIMUM_SLOPE = 2.2;
  // Routes a set of edges between placed records: one exit point per source fanning apart, spread entry ports per target.
  function routeEdgesFreestyle(edgeList, recordOf, obstacleRecords) {
    var outgoingBySource = {};
    var incomingByTarget = {};
    edgeList.forEach(function (edge) {
      (outgoingBySource[edge.from] = outgoingBySource[edge.from] || []).push(edge);
      (incomingByTarget[edge.to] = incomingByTarget[edge.to] || []).push(edge);
    });
    var fanByEdge = {};
    Object.keys(outgoingBySource).forEach(function (sourceId) {
      var sortedOut = outgoingBySource[sourceId].slice().sort(function (first, second) { return recordOf(first.to).x - recordOf(second.to).x; });
      sortedOut.forEach(function (edge, rankIndex) { fanByEdge[edge.id] = sortedOut.length > 1 ? (rankIndex - (sortedOut.length - 1) / 2) * Math.min(14, 60 / sortedOut.length) : 0; });
    });
    var routed = [];
    Object.keys(incomingByTarget).forEach(function (targetId) {
      var targetRecord = recordOf(targetId);
      var edgesIn = incomingByTarget[targetId].slice().sort(function (first, second) { return recordOf(first.from).x - recordOf(second.from).x; });
      var portSpacing = Math.min(14, (targetRecord.box.right - targetRecord.box.left) / (edgesIn.length + 1));
      edgesIn.forEach(function (edge, portIndex) {
        var sourceRecord = recordOf(edge.from);
        var startX = sourceRecord.x;
        var startY = sourceRecord.y + sourceRecord.extents.outY;
        var endX = targetRecord.x + (portIndex - (edgesIn.length - 1) / 2) * portSpacing;
        var endY = targetRecord.y + targetRecord.extents.inY - 1;
        var corridorLeft = Math.min(startX, endX) - 420;
        var corridorRight = Math.max(startX, endX) + 420;
        var corridorTop = Math.min(startY, endY) - 20;
        var corridorBottom = Math.max(startY, endY) + 20;
        var obstacles = [];
        obstacleRecords.forEach(function (record) {
          if (record === sourceRecord || record === targetRecord) return;
          var box = record.textBox;
          if (box.right < corridorLeft || box.left > corridorRight || box.bottom < corridorTop || box.top > corridorBottom) return;
          obstacles.push(box);
        });
        var pathData;
        var verticalGap = endY - startY;
        var entersFromAbove = verticalGap > 12 && Math.abs(endX - startX) <= FREESTYLE_TOP_ENTRY_MAXIMUM_SLOPE * verticalGap;
        if (entersFromAbove) {
          // The curve arrives in its own direction (kept close to straight down) and a short straight piece in that
          // direction carries the head, so the head lines up with its line and points into the words.
          pathData = freestyleRoutedPath({ x: startX, y: startY }, { x: endX, y: endY }, fanByEdge[edge.id] || 0, obstacles, FREESTYLE_ARROW_TAIL_PIXELS);
        } else {
          // From the side: into the near side of the words, at their middle, arriving level.
          var targetTextBox = targetRecord.textBox;
          var entersFromLeft = startX < (targetTextBox.left + targetTextBox.right) / 2;
          var sideEndX = entersFromLeft ? targetTextBox.left - 4 : targetTextBox.right + 4;
          var sideEndY = (targetTextBox.top + targetTextBox.bottom) / 2 + (portIndex - (edgesIn.length - 1) / 2) * 5;
          pathData = freestyleRoutedPath({ x: startX, y: startY }, { x: sideEndX, y: sideEndY }, fanByEdge[edge.id] || 0, obstacles, FREESTYLE_ARROW_TAIL_PIXELS, { x: entersFromLeft ? 1 : -1, y: 0 });
        }
        routed.push({ id: edge.id, from: edge.from, to: edge.to, kind: edge.kind, pathData: pathData });
      });
    });
    return routed;
  }


  // ── The static sheet: the real past and the endings ──────────────────────
  var layers = {};
  var staticRecords = {};
  var staticEdgeRecords = [];
  function staticNodes() {
    return Object.keys(staticRecords).map(function (nodeId) { return staticRecords[nodeId]; });
  }
  function layoutStaticSheet() {
    var placedBoxes = [];
    function addStatic(node, mark) {
      var drawing = buildNodeDrawing(node, mark, layers.staticNodes, layers.staticBackings);
      var record = { node: node, mark: mark, group: drawing.group, extents: drawing.extents, textExtents: drawing.textExtents, isStatic: true, yearCentre: measuredYearCentre(drawing.group) };
      staticRecords[node.id] = record;
      return record;
    }
    story.nodes.filter(function (node) { return node.kind === "ending"; }).sort(function (first, second) { return first.order - second.order; }).forEach(function (node) {
      var record = addStatic(node, {});
      placeNode(record, placedBoxes, embeddedX(node), ENDING_ROW_PIXELS);
    });
    // Prologue x: technologies keep the embedding where the game uses them; the others sit between their neighbours.
    var prologueX = {};
    prologue.techs.forEach(function (tech) { if (tech.embedX !== null) prologueX[tech.id] = tech.embedX; });
    for (var round = 0; round < 6; round++) {
      prologue.techs.forEach(function (tech) {
        if (tech.embedX !== null) return;
        var neighbourPositions = prologue.edges.filter(function (edge) { return edge.kind === "lineage" && (edge.from === tech.id || edge.to === tech.id); })
          .map(function (edge) { return prologueX[edge.from === tech.id ? edge.to : edge.from]; }).filter(function (value) { return value !== undefined; });
        prologueX[tech.id] = neighbourPositions.length ? neighbourPositions.reduce(function (sum, value) { return sum + value; }, 0) / neighbourPositions.length : 0.5;
      });
    }
    var prologueEvents = prologue.events.slice().sort(function (first, second) { return first.year - second.year; });
    // Every technology sits in its own year, never lifted into an earlier one to stand above what it leads to.
    var preferredTechY = {};
    prologue.techs.forEach(function (tech) { preferredTechY[tech.id] = yearToPixels(tech.year); });
    var highestTechY = Math.min.apply(null, Object.keys(preferredTechY).map(function (techId) { return preferredTechY[techId]; }));
    headerTopPixels = Math.min(TOP_PIXELS - 150, highestTechY - 90);
    prologueEvents.forEach(function (prologueEvent) {
      var record = addStatic(prologueEvent, { when: monthYearText(prologueEvent.year), actor: prologueEvent.place });
      placeNode(record, placedBoxes, embeddedX({ embedX: prologueX[prologueEvent.techId] }), yearToPixels(prologueEvent.year), lowestYInYearOf(prologueEvent.year), highestYInYearOf(prologueEvent.year));
    });
    prologue.techs.slice().sort(function (first, second) { return preferredTechY[first.id] - preferredTechY[second.id]; }).forEach(function (tech) {
      var record = addStatic(tech, { when: String(tech.year), actor: tech.actor });
      var eventXs = prologue.events.filter(function (prologueEvent) { return prologueEvent.techId === tech.id; }).map(function (prologueEvent) { return staticRecords[prologueEvent.id].x; });
      var preferredX = eventXs.length ? eventXs.reduce(function (sum, value) { return sum + value; }, 0) / eventXs.length : embeddedX({ embedX: prologueX[tech.id] });
      placeNode(record, placedBoxes, preferredX, preferredTechY[tech.id], lowestYInYearOf(tech.year), highestYInYearOf(tech.year));
    });
    Object.keys(heldStepById).sort(function (first, second) { return heldChainDepth(second) - heldChainDepth(first); }).forEach(function (techId) {
      var heldStep = heldStepById[techId];
      var record = addStatic(unionNode(techId), (heldStep.marks || [])[0] || { when: "held at the start", actor: "" });
      placeNode(record, placedBoxes, embeddedX(unionNode(techId)), FUTURE_TOP_PIXELS - 70 - heldChainDepth(techId) * TECH_ABOVE_TECH_PIXELS);
    });
    staticNodes().forEach(positionDrawing);
    staticPlacedBoxes = placedBoxes.slice();
    var staticEdgeList = prologue.edges.concat(heldEdges.filter(function (edge) { return staticRecords[edge.from] && staticRecords[edge.to]; }));
    var routed = routeEdges(staticEdgeList, function (nodeId) { return staticRecords[nodeId]; }, staticNodes());
    routed.forEach(function (routedEdge) {
      var isLineage = routedEdge.kind === "lineage";
      var element = createSvgElement("path", { d: routedEdge.pathData, fill: "none", stroke: LINE_GREY_COLOR, "stroke-linecap": "round" }, isLineage ? layers.staticLineage : layers.staticEdges);
      staticEdgeRecords.push({ edge: routedEdge, element: element, length: element.getTotalLength(), isLineage: isLineage });
    });
  }
  var staticPlacedBoxes = [];

  // ── One history laid out at its own years ────────────────────────────────
  // pinnedRecords (Interventions mode): nodes already on screen keep their places when the history grows.
  function layoutHistory(iteration, pinnedRecords) {
    var markByNode = {};
    var allSteps = iteration.steps;
    allSteps.forEach(function (step) { (step.marks || []).forEach(function (mark) { if (!markByNode[mark.nodeId]) markByNode[mark.nodeId] = mark; }); });
    var liveRecords = {};
    var eventYears = {};
    var historyEdges = [];
    var seenEdges = {};
    allSteps.forEach(function (step) {
      if (step.kind === "event" || step.kind === "ending") eventYears[step.nodeId] = step.year;
      (step.edges || []).forEach(function (edgeId) {
        if (seenEdges[edgeId]) return;
        seenEdges[edgeId] = true;
        var parts = edgeId.split(">");
        historyEdges.push({ id: edgeId, from: parts[0], to: parts[1], kind: edgeKindOf(parts[0], parts[1]) });
      });
    });
    function liveRecordFor(nodeId) {
      if (staticRecords[nodeId]) return null;
      if (liveRecords[nodeId]) return liveRecords[nodeId];
      var node = unionNode(nodeId);
      var mark = markByNode[nodeId] || { when: "", actor: "" };
      var size = measuredSize(node, mark);
      liveRecords[nodeId] = { node: node, mark: mark, extents: size.extents, textExtents: size.textExtents, yearCentre: size.yearCentre };
      return liveRecords[nodeId];
    }
    Object.keys(eventYears).forEach(liveRecordFor);
    allSteps.forEach(function (step) { if (step.kind === "tech") liveRecordFor(step.nodeId); });
    historyEdges.forEach(function (edge) { liveRecordFor(edge.from); liveRecordFor(edge.to); });
    function recordOf(nodeId) { return staticRecords[nodeId] || liveRecords[nodeId]; }

    var placedBoxes = staticPlacedBoxes.slice();
    var isPinned = {};
    if (pinnedRecords) Object.keys(liveRecords).forEach(function (nodeId) {
      var earlierRecord = pinnedRecords[nodeId];
      if (!earlierRecord) return;
      liveRecords[nodeId].x = earlierRecord.x;
      liveRecords[nodeId].y = earlierRecord.y;
      boxesOf(liveRecords[nodeId]);
      placedBoxes.push(liveRecords[nodeId].box);
      isPinned[nodeId] = true;
    });
    // Events exactly at their year (they move sideways, never up or down, to make room).
    Object.keys(eventYears).sort(function (first, second) { return eventYears[first] - eventYears[second]; }).forEach(function (eventId) {
      if (isPinned[eventId]) return;
      placeNode(liveRecords[eventId], placedBoxes, embeddedX(unionNode(eventId)), yearToPixels(eventYears[eventId]), liveRecords[eventId].node.kind === "ending" ? undefined : lowestYInYearOf(eventYears[eventId]), liveRecords[eventId].node.kind === "ending" ? undefined : highestYInYearOf(eventYears[eventId]));
    });
    // Technologies: at the season they were reached, never lifted into an earlier year. Only technologies held at the
    // start (which have no date) are stacked above the first event they activate and above what they lead to.
    var liveTechIds = Object.keys(liveRecords).filter(function (nodeId) { return liveRecords[nodeId].node.kind === "tech"; });
    var preferredY = {};
    var startingDepth = {};
    function heldAtStart(techId) { return liveRecords[techId].mark.year === null || liveRecords[techId].mark.year === undefined; }
    function depthBelow(techId) {
      if (startingDepth[techId] !== undefined) return startingDepth[techId];
      startingDepth[techId] = 0;
      var deepest = 0;
      historyEdges.forEach(function (edge) { if (edge.kind === "lineage" && edge.from === techId && liveRecords[edge.to] && heldAtStart(edge.to)) deepest = Math.max(deepest, 1 + depthBelow(edge.to)); });
      startingDepth[techId] = deepest;
      return deepest;
    }
    liveTechIds.forEach(function (techId) {
      var targetYs = historyEdges.filter(function (edge) { return edge.from === techId && edge.kind === "activates"; }).map(function (edge) {
        var target = recordOf(edge.to);
        return target.y !== undefined ? target.y : ENDING_ROW_PIXELS;
      });
      var ceiling = targetYs.length ? Math.min.apply(null, targetYs) - TECH_ABOVE_EVENT_PIXELS : ENDING_ROW_PIXELS - TECH_ABOVE_EVENT_PIXELS;
      if (heldAtStart(techId)) preferredY[techId] = Math.min(ceiling, FUTURE_TOP_PIXELS - 70 - depthBelow(techId) * TECH_ABOVE_TECH_PIXELS);
      else preferredY[techId] = yearToPixels(liveRecords[techId].mark.year);
    });
    for (var constraintRound = 0; constraintRound < 5; constraintRound++) {
      historyEdges.forEach(function (edge) {
        if (edge.kind === "lineage" && preferredY[edge.from] !== undefined && preferredY[edge.to] !== undefined && heldAtStart(edge.from)) {
          preferredY[edge.from] = Math.min(preferredY[edge.from], preferredY[edge.to] - TECH_ABOVE_TECH_PIXELS);
        }
      });
    }
    liveTechIds.forEach(function (techId) { preferredY[techId] = Math.max(preferredY[techId], PROLOGUE_BOTTOM_PIXELS + 30); });
    liveTechIds.sort(function (first, second) { return preferredY[first] - preferredY[second]; }).forEach(function (techId) {
      if (isPinned[techId]) return;
      var targetXs = historyEdges.filter(function (edge) { return edge.from === techId && edge.kind === "activates" && liveRecords[edge.to]; }).map(function (edge) { return liveRecords[edge.to].x; });
      var preferredX = targetXs.length ? targetXs.reduce(function (sum, value) { return sum + value; }, 0) / targetXs.length : embeddedX(unionNode(techId));
      placeNode(liveRecords[techId], placedBoxes, preferredX, preferredY[techId], heldAtStart(techId) ? undefined : lowestYInYearOf(liveRecords[techId].mark.year), heldAtStart(techId) ? undefined : highestYInYearOf(liveRecords[techId].mark.year));
    });
    var obstacleRecords = staticNodes().concat(Object.keys(liveRecords).map(function (nodeId) { return liveRecords[nodeId]; }));
    var routed = routeEdges(historyEdges, recordOf, obstacleRecords);
    return { records: liveRecords, edges: routed };
  }

  // ── Histories: the prologue, then each simulated history with its cues ───
  var prologueSpan = null;
  var histories = [];
  var totalBeats = 0;
  var stageAspect = 0.6;
  var endingCountsBefore = [];

  // Views of the whole sheet show it edge to edge with a margin, so the year labels on both sides are never cut.
  var WHOLE_WIDTH_VIEW_PIXELS = WORLD_WIDTH + 100;
  function cameraOn(focusX, focusY, relatedRecords, minimumWidth) {
    var halfWidthNeeded = 0;
    var halfHeightNeeded = 0;
    relatedRecords.forEach(function (record) {
      if (!record || !record.box) return;
      if (Math.abs(record.x - focusX) > 800 || Math.abs(record.y - focusY) > 420) return;
      halfWidthNeeded = Math.max(halfWidthNeeded, Math.abs(record.box.left - focusX), Math.abs(record.box.right - focusX));
      halfHeightNeeded = Math.max(halfHeightNeeded, Math.abs(record.box.top - focusY), Math.abs(record.box.bottom - focusY));
    });
    var width = Math.max(minimumWidth, 2 * halfWidthNeeded + 220, (2 * halfHeightNeeded + 200) / stageAspect);
    width = Math.min(width, minimumWidth > 2000 ? Math.max(3300, minimumWidth) : 1800);
    return { x: focusX - width / 2, y: focusY - width * stageAspect / 2, width: width, height: width * stageAspect };
  }

  // The opening before the first technology: short, so the sheet is never empty for long after Enter (the panels,
  // with the intro caption, are hidden while playing).
  var PROLOGUE_INTRO_BEATS = 0.25;
  function buildPrologueSpan() {
    var span = { isPrologue: true, start: 0, steps: [], appear: {}, cues: [] };
    span.steps.push({
      kind: "intro", start: 0, length: PROLOGUE_INTRO_BEATS,
      camera: cameraOn(WORLD_WIDTH / 2, (headerTopPixels + PROLOGUE_BOTTOM_PIXELS) / 2, [], WHOLE_WIDTH_VIEW_PIXELS),
      caption: { kicker: "The real past · " + PROLOGUE_FIRST_YEAR + "–" + (FUTURE_START_YEAR - 1), headline: "What has already happened", body: "Real technologies, when and by whom they were first made, and the familiar events they made possible.", meta: "From " + FUTURE_START_YEAR + " every history is simulated by the game's engine." },
    });
    var localBeat = PROLOGUE_INTRO_BEATS;
    // The real past plays in time order, one item at a time, as the futures do: each technology at its year
    // (after the ones it builds on), each event at its month. In a year, technologies come before events.
    var lineageParents = {};
    prologue.edges.forEach(function (edge) { if (edge.kind === "lineage") (lineageParents[edge.to] = lineageParents[edge.to] || []).push(edge.from); });
    function lineageDepth(techId) {
      return (lineageParents[techId] || []).reduce(function (deepest, parentId) { return Math.max(deepest, 1 + lineageDepth(parentId)); }, 0);
    }
    var items = prologue.techs.filter(function (tech) { return staticRecords[tech.id]; }).map(function (tech) { return { kind: "tech", node: tech, year: tech.year, rank: 0, depth: lineageDepth(tech.id) }; })
      .concat(prologue.events.map(function (prologueEvent) { return { kind: "event", node: prologueEvent, year: prologueEvent.year, rank: 1, depth: 0 }; }));
    items.sort(function (first, second) {
      return Math.floor(first.year) - Math.floor(second.year) || first.rank - second.rank || first.year - second.year || first.depth - second.depth || staticRecords[first.node.id].x - staticRecords[second.node.id].x;
    });
    items.forEach(function (item) {
      var record = staticRecords[item.node.id];
      if (item.kind === "tech") {
        var tech = item.node;
        var parentIds = lineageParents[tech.id] || [];
        var cameraTarget = cameraOn(record.x + (record.yearCentre ? record.yearCentre.x : 0), record.y + (record.yearCentre ? record.yearCentre.y : 0),
          parentIds.map(function (parentId) { return staticRecords[parentId]; }).concat([record]), 1250);
        span.appear[tech.id] = localBeat + 0.2;
        span.cues.push({ beat: localBeat + 0.2, kind: "tech", nodeId: tech.id, position: record.x / WORLD_WIDTH });
        var parentNames = parentIds.map(function (parentId) { return titleCase(plainLabel(prologueNodeById[parentId])); });
        span.steps.push({
          kind: "tech", nodeId: tech.id, year: tech.year, start: localBeat, length: TECH_STEP_BEATS, camera: cameraTarget, relatedIds: parentIds.slice(),
          caption: { kicker: tech.year + " · The real past · technology", headline: plainLabel(tech), body: tech.note, meta: "First made by " + titleCase(tech.actor) + "." + (parentNames.length ? " Builds on " + parentNames.join(", ") + "." : "") },
        });
        localBeat += TECH_STEP_BEATS;
        return;
      }
      var prologueEvent = item.node;
      var causeTech = prologueNodeById[prologueEvent.techId];
      span.appear[prologueEvent.id] = localBeat + 0.45;
      span.cues.push({ beat: localBeat + 0.45, kind: "event", nodeId: prologueEvent.id, position: record.x / WORLD_WIDTH });
      span.steps.push({
        kind: "event", nodeId: prologueEvent.id, year: Math.floor(prologueEvent.year), start: localBeat, length: EVENT_STEP_BEATS, relatedIds: [causeTech.id],
        camera: cameraOn(record.x + (record.yearCentre ? record.yearCentre.x : 0), record.y + (record.yearCentre ? record.yearCentre.y : 0), [record, staticRecords[causeTech.id]], 1250),
        caption: { kicker: monthYearText(prologueEvent.year) + " · The real past", headline: plainLabel(prologueEvent), body: prologueEvent.note, meta: "Made possible by " + titleCase(plainLabel(causeTech)) + ", first made by " + titleCase(causeTech.actor) + " in " + causeTech.year + "." },
      });
      localBeat += EVENT_STEP_BEATS;
    });
    var heldIds = Object.keys(heldStepById).filter(function (techId) { return staticRecords[techId]; })
      .sort(function (first, second) { return heldChainDepth(second) - heldChainDepth(first) || staticRecords[first].x - staticRecords[second].x; });
    if (heldIds.length) {
      var heldRecords = heldIds.map(function (techId) { return staticRecords[techId]; });
      var revealBeats = 2.6;
      heldIds.forEach(function (techId, heldIndex) {
        span.appear[techId] = localBeat + 0.2 + revealBeats * heldIndex / heldIds.length;
        span.cues.push({ beat: span.appear[techId], kind: "tech", nodeId: techId, position: staticRecords[techId].x / WORLD_WIDTH });
      });
      span.steps.push({
        kind: "intro", start: localBeat, length: revealBeats + 0.6,
        camera: cameraOn(WORLD_WIDTH / 2, PROLOGUE_BOTTOM_PIXELS + STARTING_BAND_PIXELS / 2, heldRecords, WHOLE_WIDTH_VIEW_PIXELS),
        caption: { kicker: "The game's starting conditions", headline: "Technologies held at the start", body: "When the game begins, these technologies are already in the world. Every simulated history starts from them.", meta: "From " + FUTURE_START_YEAR + " each history is a full game played by the game's own engine." },
      });
      localBeat += revealBeats + 0.6;
    }
    span.length = localBeat;
    return span;
  }

  // ── Player seats ──────────────────────────────────────────────────────────
  // Each Glimpses history has its own player seat (the histories rotate through every role the game lets a player
  // take); in the Interventions mode the seat is the viewer's role. Every history ends in one of the five futures.
  function seatNameOf(iteration) { return iteration.playerSeat ? iteration.playerSeat.name : "the player"; }
  function endingTextsFor(iteration) { return story.endings[iteration.ending]; }

  // ── Pace across the histories ─────────────────────────────────────────────
  // History 1 plays every step. History 2 plays only its turning points, faster. From history 3 each future is one
  // broad sweep down the sheet (its words faint, its arrows drawing in as the camera passes) that rushes into its
  // ending; each sweep is shorter than the last, down to a floor.
  var TURNING_POINT_STEP_BEATS = 0.9;
  var TURNING_POINT_ENDING_BEATS = 1.8;
  var BROAD_FIRST_SWEEP_BEATS = 5;
  var BROAD_SHORTEST_SWEEP_BEATS = 0.9;
  var BROAD_FIRST_ENDING_BEATS = 1.6;
  var BROAD_SHORTEST_ENDING_BEATS = 0.8;
  var BROAD_SHRINK_FACTOR = 0.85;
  // Within a sweep: the camera leaves the last ending in the first tenth, then the drawing front runs down the sheet,
  // slowly through the crowded early years and faster toward the end.
  var BROAD_DEPARTURE_SHARE = 0.1;
  var BROAD_FRONT_SHARE = 0.85;
  var BROAD_LABEL_OPACITY = 0.6;
  var BROAD_MINIMUM_CUE_SPACING_BEATS = 0.2;

  function buildBroadHistory(history, previous) {
    var iteration = history.iteration;
    var broadIndex = history.index - 2;
    var sweepBeats = Math.max(BROAD_SHORTEST_SWEEP_BEATS, BROAD_FIRST_SWEEP_BEATS * Math.pow(BROAD_SHRINK_FACTOR, broadIndex));
    var endingBeats = Math.max(BROAD_SHORTEST_ENDING_BEATS, BROAD_FIRST_ENDING_BEATS * Math.pow(BROAD_SHRINK_FACTOR, broadIndex));
    var endingStep = iteration.steps.filter(function (step) { return step.kind === "ending"; })[0];
    var eventCount = 0;
    var techCount = 0;
    iteration.steps.forEach(function (step) {
      if (step.kind === "event") { eventCount++; history.eventIds.push(baseId(step.nodeId)); }
      if (step.kind === "tech") techCount++;
    });
    history.steps = [{
      kind: "sweep", start: 0, length: sweepBeats, camera: null, cameraEnd: null, relatedIds: [],
      caption: {
        kicker: "History " + (history.index + 1) + " · player: " + seatNameOf(iteration),
        headline: "History " + (history.index + 1) + ", in one sweep",
        body: "Its " + techCount + " technologies and " + eventCount + " events from " + FUTURE_START_YEAR + " to " + wholeYearOf(iteration.endYear) + ", drawn in as the camera runs down the sheet to its ending.",
        meta: "Each later history passes faster; its path stays behind as a faint trace.",
      },
    }];
    var endingNode = (staticRecords[endingStep.nodeId] || { node: unionNode(endingStep.nodeId) }).node;
    var endingSources = (endingStep.edges || []).map(function (edgeId) { return edgeId.split(">")[0]; });
    history.steps.push({
      kind: "ending", nodeId: endingStep.nodeId, year: endingStep.year, start: sweepBeats, length: endingBeats, relatedIds: endingSources, camera: null,
      caption: {
        kicker: seasonYearText(endingStep.year) + " · The end of history " + (history.index + 1),
        headline: titleCase(endingTextsFor(iteration).label),
        body: endingTextsFor(iteration).text,
        meta: (previous ? "Ending: " + titleCase(story.endings[previous.iteration.ending].label) + " → " + titleCase(story.endings[iteration.ending].label) + ". " : "") + "Your finale: " + endingNode.finale + ".",
      },
    });
    history.appear[endingStep.nodeId] = sweepBeats + 0.5;
    (endingStep.edges || []).forEach(function (edgeId) { history.edgeAppear[edgeId] = sweepBeats + 0.3; });
    history.cues.push({ beat: history.start + sweepBeats + 0.5, kind: "ending", endingKey: endingNode.endingKey });
    history.length = sweepBeats + endingBeats;
  }

  // Where the camera is during a sweep, from the share of the step that has passed.
  function sweepFrontY(sweepStep, sweepShare) {
    var frontShare = Math.min(1, Math.max(0, (sweepShare - BROAD_DEPARTURE_SHARE) / BROAD_FRONT_SHARE));
    return sweepStep.frontTopY + (sweepStep.frontBottomY - sweepStep.frontTopY) * frontShare * frontShare;
  }
  function sweepCameraAt(sweepStep, fromCamera, sweepShare) {
    var frontY = sweepFrontY(sweepStep, sweepShare);
    var centreY = Math.min(sweepStep.cameraEnd.y + sweepStep.cameraEnd.height / 2, Math.max(sweepStep.camera.y + sweepStep.camera.height / 2, frontY - 0.2 * sweepStep.camera.height));
    var sweeping = { x: sweepStep.camera.x, width: sweepStep.camera.width, height: sweepStep.camera.height, y: centreY - sweepStep.camera.height / 2 };
    var departure = easeInOut(Math.min(1, sweepShare / BROAD_DEPARTURE_SHARE));
    var camera = {};
    ["x", "y", "width", "height"].forEach(function (keyName) { camera[keyName] = fromCamera[keyName] + (sweeping[keyName] - fromCamera[keyName]) * departure; });
    return camera;
  }
  // Once a broad history is laid out: its sweep cameras, and when each of its nodes and arrows appears (as the front passes).
  function timeBroadHistory(history, recordOf) {
    var sweepStep = history.steps[0];
    var endingStep = history.steps[1];
    var endingRecord = recordOf(endingStep.nodeId);
    var topCamera = cameraOn(WORLD_WIDTH / 2, FUTURE_TOP_PIXELS, [], WHOLE_WIDTH_VIEW_PIXELS);
    topCamera.y = FUTURE_TOP_PIXELS - 80;
    var endCamera = { x: topCamera.x, width: topCamera.width, height: topCamera.height, y: Math.max(topCamera.y, endingRecord.y - 0.7 * topCamera.height) };
    sweepStep.camera = topCamera;
    sweepStep.cameraEnd = endCamera;
    sweepStep.frontTopY = FUTURE_TOP_PIXELS;
    sweepStep.frontBottomY = Math.max(FUTURE_TOP_PIXELS + 1, endingRecord.y);
    function appearBeatAt(pixelY) {
      var depthShare = Math.min(1, Math.max(0, (pixelY - sweepStep.frontTopY) / (sweepStep.frontBottomY - sweepStep.frontTopY)));
      return sweepStep.length * (BROAD_DEPARTURE_SHARE + BROAD_FRONT_SHARE * Math.sqrt(depthShare));
    }
    var previousEventIds = history.index > 0 ? histories[history.index - 1].eventIds : [];
    var lastCueBeat = -Infinity;
    var records = history.layout.records;
    Object.keys(records)
      .filter(function (nodeId) { return records[nodeId].node.kind !== "ending" && !staticRecords[nodeId]; })
      .sort(function (firstId, secondId) { return records[firstId].y - records[secondId].y; })
      .forEach(function (nodeId) {
        var record = records[nodeId];
        history.appear[nodeId] = appearBeatAt(record.y);
        var appearBeat = history.start + history.appear[nodeId];
        if (appearBeat - lastCueBeat < BROAD_MINIMUM_CUE_SPACING_BEATS) return;
        lastCueBeat = appearBeat;
        if (record.node.kind === "event") history.cues.push({ beat: appearBeat, kind: "event", nodeId: nodeId, isNew: previousEventIds.indexOf(baseId(nodeId)) < 0, isDivergence: false });
        else history.cues.push({ beat: appearBeat, kind: "tech", nodeId: nodeId });
      });
    history.layout.edges.forEach(function (routedEdge) {
      if (history.edgeAppear[routedEdge.id] !== undefined) return;
      var targetAppear = history.appear[routedEdge.to];
      if (targetAppear !== undefined) history.edgeAppear[routedEdge.id] = Math.max(0, targetAppear - 0.05);
    });
    history.cues.sort(function (first, second) { return first.beat - second.beat; });
  }

  function buildHistories() {
    stageAspect = stageElement.clientHeight / Math.max(1, stageElement.clientWidth);
    prologueSpan = buildPrologueSpan();
    var runningEndings = {};
    var beat = prologueSpan.length;
    var previous = null;
    story.iterations.forEach(function (iteration, iterationIndex) {
      endingCountsBefore.push(Object.assign({}, runningEndings));
      var history = { iteration: iteration, index: iterationIndex, start: beat, steps: [], appear: {}, edgeAppear: {}, eventIds: [], layout: null, cues: [] };
      function recordOf(nodeId) { return staticRecords[nodeId] || { node: unionNode(nodeId) }; }
      var shown = {};
      var previousEventIds = previous ? previous.eventIds : [];
      history.steps.push({
        kind: "intro", start: 0, length: 1.2,
        camera: cameraOn(WORLD_WIDTH / 2, FUTURE_TOP_PIXELS + 160, [], WHOLE_WIDTH_VIEW_PIXELS),
        caption: {
          kicker: "History " + (iterationIndex + 1) + " · player: " + seatNameOf(iteration),
          headline: "A new future",
          body: "From " + FUTURE_START_YEAR + " the world unfolds differently: a new seed for the game's engine (" + iteration.seed + "), with the player's seat held by " + seatNameOf(iteration) + ". Every actor, the player's seat included, is played by the game's own bot.",
          meta: previous ? "The last history ended in " + titleCase(story.endings[previous.iteration.ending].label) + "; its path stays behind as a faint trace." : "Every history leaves a trace on the sheet.",
        },
      });
      var localBeat = 1.2;
      var divergenceMarked = false;
      // The first history plays in full; the second only its turning points, faster; the rest as broad sweeps.
      // In the Interventions mode the one history is the viewer's, played in full at a brisker pace.
      history.tier = interventionMode ? "intervention" : iterationIndex === 0 ? "full" : iterationIndex === 1 ? "turning-points" : "broad";
      var historyTitle = interventionMode ? intervention.role.roleName + "'s history" : "History " + (iterationIndex + 1);
      if (interventionMode) {
        history.steps[0].caption = {
          kicker: "Interventions · " + intervention.role.roleName,
          headline: "Your role: " + intervention.role.roleName,
          body: "From the winter of " + FUTURE_START_YEAR + " the game's engine plays every actor, yours included. At " + interventionData.turningPointYears.join(", ") + " you choose what your role puts first.",
          meta: "At each turning point you choose among actions the game offers your role at that moment.",
        };
      }
      if (history.tier === "broad") {
        buildBroadHistory(history, previous);
        runningEndings[iteration.ending] = (runningEndings[iteration.ending] || 0) + 1;
        beat += history.length;
        histories.push(history);
        previous = history;
        return;
      }
      if (history.tier === "turning-points") {
        history.steps[0].caption.headline = "Faster: only the turning points";
        history.steps[0].caption.body = "This future plays faster and shows only its turning points: world milestones, events felt by the whole world, changes of regime, where it parts from the last history, and its ending, each with the technology behind it.";
      }
      var previousEventIdsForTurningPoints = previous ? previous.eventIds : [];
      var sharedSoFar = true;
      iteration.steps.forEach(function (step) {
        // Every event counts for the comparison with the next history, shown or not.
        if (step.kind === "event") history.eventIds.push(baseId(step.nodeId));
        if (history.tier === "turning-points") {
          var stepNode = unionNode(step.nodeId);
          var isFirstNewEvent = step.kind === "event" && sharedSoFar && previousEventIdsForTurningPoints.indexOf(baseId(step.nodeId)) < 0;
          if (isFirstNewEvent) sharedSoFar = false;
          var isTurningPoint = step.kind === "ending" || isFirstNewEvent || (step.kind === "event" && stepNode && (stepNode.category === "milestone" || stepNode.category === "politics" || (stepNode.category === "game" && step.place === "the world")));
          if (!isTurningPoint) return;
        }
        var stepLength = history.tier === "turning-points"
          ? (step.kind === "ending" ? TURNING_POINT_ENDING_BEATS : TURNING_POINT_STEP_BEATS)
          : history.tier === "intervention" && step.kind !== "ending"
          ? (step.kind === "tech" ? INTERVENTION_TECH_STEP_BEATS : INTERVENTION_EVENT_STEP_BEATS)
          : step.kind === "ending" ? 2.4 : step.kind === "tech" ? TECH_STEP_BEATS : EVENT_STEP_BEATS;
        var stepEdges = step.edges || [];
        var newSources = [];
        stepEdges.forEach(function (edgeId) {
          var sourceId = edgeId.split(">")[0];
          if (!shown[sourceId] && !staticRecords[sourceId] && newSources.indexOf(sourceId) < 0) newSources.push(sourceId);
        });
        newSources.forEach(function (sourceId, sourceIndex) {
          shown[sourceId] = true;
          history.appear[sourceId] = localBeat + 0.4 * sourceIndex / Math.max(1, newSources.length);
          history.cues.push({ beat: history.start + history.appear[sourceId], kind: "tech", nodeId: sourceId });
        });
        shown[step.nodeId] = true;
        history.appear[step.nodeId] = localBeat + (step.kind === "tech" ? 0.2 : 0.45);
        stepEdges.forEach(function (edgeId) { history.edgeAppear[edgeId] = localBeat + (step.kind === "tech" ? 0.05 : 0.3); });
        var isNew = step.kind === "event" && previous && previousEventIds.indexOf(baseId(step.nodeId)) < 0;
        var isDivergence = isNew && !divergenceMarked;
        if (isDivergence) divergenceMarked = true;
        var record = recordOf(step.nodeId);
        if (step.kind === "event") history.cues.push({ beat: history.start + localBeat + 0.45, kind: "event", nodeId: step.nodeId, isNew: isNew, isDivergence: isDivergence });
        if (step.kind === "tech") history.cues.push({ beat: history.start + localBeat + 0.2, kind: "tech", nodeId: step.nodeId });
        if (step.kind === "ending") history.cues.push({ beat: history.start + localBeat + 0.5, kind: "ending", endingKey: record.node.endingKey });
        var caption;
        var categoryWord = { politics: " · politics", milestone: " · world milestone", forecast: " · forecast" }[record.node.category] || "";
        if (step.kind === "tech") {
          var parentNames = stepEdges.map(function (edgeId) { var parent = prologueNodeById[edgeId.split(">")[0]] || unionNode(edgeId.split(">")[0]); return parent ? titleCase(plainLabel(parent)) : ""; }).filter(Boolean);
          caption = {
            kicker: seasonYearText(step.year) + " · " + historyTitle + " · technology reached",
            headline: plainLabel(record.node), body: record.node.note,
            meta: (step.holder ? "First reached by " + titleCase(step.holder) + ". " : "") + (parentNames.length ? "Builds on " + parentNames.join(", ") + "." : ""),
          };
        } else if (step.kind === "event") {
          caption = {
            kicker: seasonYearText(step.year) + " · " + historyTitle + (history.tier === "turning-points" ? " · turning point" : "") + categoryWord + (isDivergence ? " · history diverges here" : isNew ? " · new in this history" : ""),
            headline: plainLabel(record.node), body: record.node.note, meta: "Fired in " + step.place + ". " + step.activation,
          };
        } else {
          var currentIds = history.eventIds;
          var addedCount = currentIds.filter(function (eventId) { return previousEventIds.indexOf(eventId) < 0; }).length;
          var goneNames = previousEventIds.filter(function (eventId) { return currentIds.indexOf(eventId) < 0; }).map(function (eventId) { return plainLabel(nodeById[eventId]); });
          if (goneNames.length > 8) goneNames = goneNames.slice(0, 8).concat(["and " + (goneNames.length - 8) + " more"]);
          caption = {
            kicker: seasonYearText(step.year) + " · The end of " + (interventionMode ? historyTitle : "history " + (iterationIndex + 1)),
            headline: titleCase(endingTextsFor(iteration).label),
            body: endingTextsFor(iteration).text,
            meta: previous ? addedCount + " new events since the last history" + (goneNames.length ? "; gone: " + goneNames.join(", ") : "") + ". Ending: " + titleCase(story.endings[previous.iteration.ending].label) + " → " + titleCase(story.endings[iteration.ending].label) + ". Your finale: " + record.node.finale + "." : "Your finale: " + record.node.finale + ".",
          };
        }
        history.steps.push({
          kind: step.kind, nodeId: step.nodeId, year: step.year, start: localBeat, length: stepLength, isNew: isNew, isDivergence: isDivergence,
          camera: null, relatedIds: stepEdges.map(function (edgeId) { return edgeId.split(">")[0]; }),
          caption: caption,
        });
        localBeat += stepLength;
      });
      history.cues.sort(function (first, second) { return first.beat - second.beat; });
      runningEndings[iteration.ending] = (runningEndings[iteration.ending] || 0) + 1;
      history.length = localBeat;
      beat += localBeat;
      histories.push(history);
      previous = history;
    });
    endingCountsBefore.push(Object.assign({}, runningEndings));
    totalBeats = beat;
  }

  // A history is laid out when it is first needed (and in the background); then its cameras, cue pitches and trace exist.
  function ensureLayout(history) {
    if (history.layout) return history;
    var layout = layoutHistory(history.iteration, interventionMode ? interventionPinnedRecords : null);
    history.layout = layout;
    function recordOf(nodeId) { return staticRecords[nodeId] || layout.records[nodeId]; }
    history.steps.forEach(function (step) {
      if (step.kind === "intro" || step.kind === "sweep") return;
      var record = recordOf(step.nodeId);
      var relatedRecords = step.relatedIds.map(recordOf);
      var focusX = record.yearCentre ? record.x + record.yearCentre.x : record.x;
      var focusY = record.yearCentre ? record.y + record.yearCentre.y : record.y;
      step.camera = cameraOn(focusX, focusY, relatedRecords.concat([record]), step.kind === "ending" ? 1500 : step.kind === "tech" ? 1450 : 1250);
    });
    history.cues.forEach(function (cue) { if (cue.nodeId && recordOf(cue.nodeId)) cue.position = recordOf(cue.nodeId).x / WORLD_WIDTH; });
    history.steps.forEach(function (step) { if (step.kind === "ending") history.cues.forEach(function (cue) { if (cue.kind === "ending") cue.endingKey = recordOf(step.nodeId).node.endingKey; }); });
    if (history.tier === "broad") {
      timeBroadHistory(history, recordOf);
      history.cues.forEach(function (cue) { if (cue.nodeId && recordOf(cue.nodeId)) cue.position = recordOf(cue.nodeId).x / WORLD_WIDTH; });
    }
    buildTrace(history);
    return history;
  }
  var backgroundLayoutIndex = 0;
  function layOutInBackground() {
    var deadline = performance.now() + (overviewMode ? 120 : 30);
    while (backgroundLayoutIndex < histories.length && performance.now() < deadline) ensureLayout(histories[backgroundLayoutIndex++]);
    if (backgroundLayoutIndex < histories.length) setTimeout(layOutInBackground, 0);
    lastTraceCount = -1;
    if (totalBeats && !isPlaying) render(currentBeat);
  }

  // Each history's path, once it is over, stays as a faint trace: its arrows and a dot where each event fell.
  var traceElements = [];
  function buildTrace(history) {
    (function () {
      var inkPath = "";
      var redPath = "";
      history.layout.edges.forEach(function (routedEdge) { inkPath += routedEdge.pathData + " "; });
      var dotPath = "";
      var endPath = "";
      Object.keys(history.layout.records).forEach(function (nodeId) {
        var record = history.layout.records[nodeId];
        if (record.node.kind === "ending") endPath += "M" + (record.x - 4).toFixed(1) + " " + (record.y - 30).toFixed(1) + " h8 v8 h-8 Z ";
        if (record.node.kind !== "event") return;
        dotPath += "M" + (record.x - 2.6).toFixed(1) + " " + (record.y - 5).toFixed(1) + " a2.6 2.6 0 1 0 5.2 0 a2.6 2.6 0 1 0 -5.2 0 ";
      });
      var group = createSvgElement("g", { "class": "trace" }, layers.traces);
      createSvgElement("path", { d: inkPath, fill: "none", stroke: INK_COLOR, "stroke-width": "0.6", opacity: "0.028" }, group);
      if (redPath) createSvgElement("path", { d: redPath, fill: "none", stroke: RED_COLOR, "stroke-width": "0.8", "stroke-dasharray": "6 5", opacity: "0.04" }, group);
      createSvgElement("path", { d: dotPath, fill: INK_COLOR, opacity: "0.09" }, group);
      createSvgElement("path", { d: endPath, fill: RED_COLOR, opacity: "0.35" }, group);
      group.style.display = "none";
      traceElements[history.index] = group;
    })();
  }

  // ── The cover: every history's arrows laid over one another ────────────────
  // Each history is painted at low ink on a canvas behind the title, one layer at a time as the histories are laid
  // out, so the cover darkens where futures share their paths. The view fills the screen from the 2027 line down.
  // All the layers land within COVER_TOTAL_MILLISECONDS of the page opening, a few per tick when the schedule runs ahead.
  var COVER_TOTAL_MILLISECONDS = 3000;
  var COVER_TICK_MILLISECONDS = 16;
  var COVER_LINEAGE_ALPHA = 0.075;
  var COVER_EVENT_ARROW_ALPHA = 0.1;
  var COVER_EVENT_DOT_ALPHA = 0.12;
  var COVER_ENDING_ALPHA = 0.45;
  var COVER_TOP_MARGIN_PIXELS = 60;
  var coverCanvas = document.getElementById("cover-linework");
  var coverPaintedCount = 0;
  var coverLayerScheduled = false;
  var coverStartTime = null;
  function coverContext() {
    var cssWidth = coverCanvas.clientWidth;
    var cssHeight = coverCanvas.clientHeight;
    if (!cssWidth || !cssHeight) return null;
    var pixelRatio = window.devicePixelRatio || 1;
    var regionTop = FUTURE_TOP_PIXELS - COVER_TOP_MARGIN_PIXELS;
    var regionHeight = ENDING_ROW_PIXELS + COVER_TOP_MARGIN_PIXELS - regionTop;
    var scale = Math.max(cssWidth / WORLD_WIDTH, cssHeight / regionHeight);
    var context = coverCanvas.getContext("2d");
    context.setTransform(pixelRatio * scale, 0, 0, pixelRatio * scale, pixelRatio * (cssWidth - WORLD_WIDTH * scale) / 2, -pixelRatio * scale * regionTop);
    return context;
  }
  // routedEdges: the arrows to paint (the history's own, or the freestyle ones the bake uses).
  function paintCoverLayer(context, history, routedEdges) {
    context.lineCap = "round";
    context.strokeStyle = INK_COLOR;
    (routedEdges || history.layout.edges).forEach(function (routedEdge) {
      var isLineage = routedEdge.kind === "lineage";
      context.setLineDash(isLineage ? [] : [0.01, EVENT_ARROW_DOT_SPACING_PIXELS]);
      context.lineWidth = isLineage ? 1.6 : EVENT_ARROW_DOT_DIAMETER_PIXELS;
      context.globalAlpha = isLineage ? COVER_LINEAGE_ALPHA : COVER_EVENT_ARROW_ALPHA;
      context.stroke(new Path2D(routedEdge.pathData));
    });
    context.setLineDash([]);
    Object.keys(history.layout.records).forEach(function (nodeId) {
      var record = history.layout.records[nodeId];
      if (record.node.kind === "event") {
        context.globalAlpha = COVER_EVENT_DOT_ALPHA;
        context.fillStyle = INK_COLOR;
        context.beginPath();
        context.arc(record.x, record.y - 5, 2.6, 0, 2 * Math.PI);
        context.fill();
      } else if (record.node.kind === "ending") {
        context.globalAlpha = COVER_ENDING_ALPHA;
        context.fillStyle = RED_COLOR;
        context.fillRect(record.x - 4, record.y - 30, 8, 8);
      }
    });
    context.globalAlpha = 1;
  }
  // The baked cover (cover.webp, from pipeline/bake-cover.cjs) shows at once and fades in over the same three
  // seconds, without waiting for the histories to be laid out. Without it, the layers are painted live as below.
  var coverImage = document.getElementById("cover-image");
  var coverIsBaked = false;
  function startCover() {
    function useLivePainting() { coverImage.hidden = true; resetCover(); }
    if (coverImage.complete) {
      if (coverImage.naturalWidth) showBakedCover(); else useLivePainting();
      return;
    }
    coverImage.addEventListener("load", showBakedCover);
    coverImage.addEventListener("error", useLivePainting);
  }
  function showBakedCover() {
    coverIsBaked = true;
    coverImage.classList.add("is-shown");
  }
  // ?bake=cover: lays out every history, paints all the layers onto one canvas the width of BAKED_COVER_WIDTH_PIXELS
  // and leaves it as a WebP data URL in a textarea, for pipeline/bake-cover.cjs to save.
  var BAKED_COVER_WIDTH_PIXELS = 2400;
  var BAKED_COVER_QUALITY = 0.82;
  function bakeCover() {
    histories.forEach(ensureLayout);
    var regionTop = FUTURE_TOP_PIXELS - COVER_TOP_MARGIN_PIXELS;
    var regionHeight = ENDING_ROW_PIXELS + COVER_TOP_MARGIN_PIXELS - regionTop;
    var scale = BAKED_COVER_WIDTH_PIXELS / WORLD_WIDTH;
    var bakeCanvas = document.createElement("canvas");
    bakeCanvas.width = BAKED_COVER_WIDTH_PIXELS;
    bakeCanvas.height = Math.round(regionHeight * scale);
    var context = bakeCanvas.getContext("2d");
    // Opaque, on the paper colour the cover sits on: an image without transparency is a fraction of the size.
    context.fillStyle = PAPER_COLOR;
    context.fillRect(0, 0, bakeCanvas.width, bakeCanvas.height);
    context.setTransform(scale, 0, 0, scale, 0, -scale * regionTop);
    // The cover's texture uses the freestyle curved arrows: looser linework than the chart's right-angled trees.
    histories.forEach(function (history) {
      var records = history.layout.records;
      var freestyleRoutes = routeEdgesFreestyle(
        history.layout.edges.map(function (routedEdge) { return { id: routedEdge.id, from: routedEdge.from, to: routedEdge.to, kind: routedEdge.kind }; }),
        function (nodeId) { return staticRecords[nodeId] || records[nodeId]; },
        staticNodes().concat(Object.keys(records).map(function (nodeId) { return records[nodeId]; })));
      paintCoverLayer(context, history, freestyleRoutes);
    });
    var output = document.createElement("textarea");
    output.id = "baked-cover";
    output.textContent = bakeCanvas.toDataURL("image/webp", BAKED_COVER_QUALITY);
    document.body.appendChild(output);
  }
  // Starts the cover again (at load and on resize): the layers already painted come back at once, the rest follow.
  function resetCover() {
    var pixelRatio = window.devicePixelRatio || 1;
    coverCanvas.width = Math.round(coverCanvas.clientWidth * pixelRatio);
    coverCanvas.height = Math.round(coverCanvas.clientHeight * pixelRatio);
    var context = coverContext();
    if (!context) return;
    for (var historyIndex = 0; historyIndex < coverPaintedCount; historyIndex++) paintCoverLayer(context, histories[historyIndex]);
    requestCoverFrame();
  }
  // One layer per interval, as soon as its history is laid out.
  function requestCoverFrame() {
    if (coverLayerScheduled || !overviewMode || coverPaintedCount >= histories.length) return;
    coverLayerScheduled = true;
    setTimeout(paintDueCoverLayers, COVER_TICK_MILLISECONDS);
  }
  function paintDueCoverLayers() {
    coverLayerScheduled = false;
    if (!overviewMode) return;
    if (coverStartTime === null) coverStartTime = performance.now();
    var elapsedShare = (performance.now() - coverStartTime) / COVER_TOTAL_MILLISECONDS;
    var dueCount = Math.min(histories.length, Math.ceil(elapsedShare * histories.length));
    var context = coverContext();
    while (context && coverPaintedCount < dueCount && histories[coverPaintedCount].layout) {
      paintCoverLayer(context, histories[coverPaintedCount]);
      coverPaintedCount++;
    }
    requestCoverFrame();
  }

  // The live history and the one before it (fading out) are drawn; others exist only as traces.
  var drawnHistories = {};
  function drawHistory(history) {
    if (drawnHistories[history.index]) return drawnHistories[history.index];
    var nodeGroup = createSvgElement("g", { "class": "history-nodes" }, layers.liveNodes);
    var backingGroup = createSvgElement("g", { "class": "history-backings" }, layers.liveBackings);
    var edgeGroup = createSvgElement("g", { "class": "history-edges" }, layers.liveEdges);
    var drawn = { nodeGroup: nodeGroup, backingGroup: backingGroup, edgeGroup: edgeGroup, records: {}, edges: [] };
    Object.keys(history.layout.records).forEach(function (nodeId) {
      var layoutRecord = history.layout.records[nodeId];
      var drawing = buildNodeDrawing(layoutRecord.node, layoutRecord.mark, nodeGroup, backingGroup);
      var record = { node: layoutRecord.node, mark: layoutRecord.mark, group: drawing.group, x: layoutRecord.x, y: layoutRecord.y, extents: layoutRecord.extents, textExtents: drawing.textExtents, yearCentre: layoutRecord.yearCentre };
      positionDrawing(record);
      attachHover(record.group, record.node, record.mark);
      drawn.records[nodeId] = record;
    });
    history.layout.edges.forEach(function (routedEdge) {
      var isRed = false;
      var element = createSvgElement("path", { d: routedEdge.pathData, fill: "none", stroke: isRed ? RED_COLOR : LINE_GREY_COLOR, "stroke-linecap": "round" }, edgeGroup);
      if (isRed) element.setAttribute("stroke-dasharray", "8 6");
      drawn.edges.push({ edge: routedEdge, element: element, length: element.getTotalLength(), isRed: isRed, isLineage: routedEdge.kind === "lineage" });
    });
    drawnHistories[history.index] = drawn;
    return drawn;
  }
  function keepDrawn(indexesToKeep) {
    Object.keys(drawnHistories).forEach(function (indexText) {
      if (indexesToKeep.indexOf(Number(indexText)) >= 0) return;
      var drawn = drawnHistories[indexText];
      [drawn.nodeGroup, drawn.backingGroup, drawn.edgeGroup].forEach(function (element) { element.parentNode.removeChild(element); });
      delete drawnHistories[indexText];
    });
  }

  // ── Rendering one moment ──────────────────────────────────────────────────
  var eventsPerSecond = 0.5;
  // How long a technology or event step lasts, in beats (at the default pace, 0.5 beats a second, one beat is
  // two seconds): until the camera has stopped and the node has faded in, then a still moment for reading.
  // The camera travels for at most 0.55 beats; a technology is fully drawn 0.43 beats into its step, an event 0.68.
  var READING_HOLD_BEATS = 0.5;
  var TECH_STEP_BEATS = Math.max(0.55, 0.43) + READING_HOLD_BEATS;
  var EVENT_STEP_BEATS = Math.max(0.55, 0.68) + READING_HOLD_BEATS;
  var overviewMode = true;
  var divergenceMark = null;
  // The cursor: a red line fixed across the screen at the year stamp, which sits at its right end (index.html, style.css).
  var cursorLine = document.getElementById("cursor-line");
  // The year stamp: a fixed element at the right side of the screen, beside where the cursor line settles.
  var yearStamp = document.getElementById("year-stamp");
  var lastCaptionKey = null;
  var lastTraceCount = -1;
  // QA: ?view=x,y,width fixes the overview camera on one region of the sheet.
  var requestedView = (function () {
    var viewText = new URLSearchParams(location.search).get("view");
    if (!viewText) return null;
    var viewNumbers = viewText.split(",").map(Number);
    return { x: viewNumbers[0], y: viewNumbers[1], width: viewNumbers[2], height: viewNumbers[2] * 0.6 };
  })();
  function easeInOut(progress) { return progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2; }
  function spanAt(beatPosition) {
    if (beatPosition < prologueSpan.length) return prologueSpan;
    var low = 0;
    var high = histories.length - 1;
    while (low < high) {
      var middle = Math.ceil((low + high) / 2);
      if (histories[middle].start <= beatPosition) low = middle; else high = middle - 1;
    }
    return histories[low];
  }
  function stepIndexAt(span, localBeat) {
    var found = 0;
    span.steps.forEach(function (step, stepIndex) { if (step.start <= localBeat) found = stepIndex; });
    return found;
  }
  function overviewCamera() {
    var width = Math.max(WORLD_WIDTH + 200, (WORLD_HEIGHT - headerTopPixels + 200) / stageAspect);
    return { x: WORLD_WIDTH / 2 - width / 2, y: headerTopPixels - 60, width: width, height: width * stageAspect };
  }
  function setCaption(key, caption) {
    if (key === lastCaptionKey) return;
    lastCaptionKey = key;
    document.getElementById("caption-kicker").textContent = caption.kicker;
    document.getElementById("caption-headline").textContent = caption.headline;
    document.getElementById("caption-body").textContent = caption.body;
    document.getElementById("caption-meta").textContent = caption.meta;
  }
  function renderTally(counts, currentEnding, historyCount) {
    var tallyElement = document.getElementById("tally");
    // The five futures, the only finales.
    var keys = ["silicon_ascendancy", "corporate_dominion", "panopticon_peace", "butlerian_accord", "great_collapse"];
    var maximum = Math.max.apply(null, keys.map(function (key) { return counts[key] || 0; }).concat([1]));
    var html = '<div class="tally-title">' + (overviewMode ? "Endings" : "Endings so far") + "</div>";
    keys.forEach(function (key) {
      var count = counts[key] || 0;
      html += '<div class="tally-row' + (key === currentEnding ? " current" : "") + '"><div>' + titleCase(story.endings[key].label) + '<div class="bar" style="width:' + Math.round(100 * count / maximum) + '%"></div></div><div>' + count + "</div></div>";
    });
    tallyElement.innerHTML = html;
  }
  // Two kinds of arrow: technology → technology ("builds on") is a fine solid line with an open head;
  // technology → event or ending ("made possible") is a line of round dots with a filled head.
  var EVENT_ARROW_DOT_DIAMETER_PIXELS = 2.6;
  var EVENT_ARROW_DOT_SPACING_PIXELS = 6.5;
  var EVENT_ARROW_DOT_PATTERN = "0.01 " + EVENT_ARROW_DOT_SPACING_PIXELS;
  function partialDotPattern(drawnLength, totalLength) {
    var dotCount = Math.max(1, Math.ceil(drawnLength / EVENT_ARROW_DOT_SPACING_PIXELS));
    var pattern = [];
    for (var dotIndex = 0; dotIndex < dotCount; dotIndex++) pattern.push("0.01", String(EVENT_ARROW_DOT_SPACING_PIXELS));
    pattern.push("0", (totalLength + EVENT_ARROW_DOT_SPACING_PIXELS).toFixed(1));
    return pattern.join(" ");
  }
  function drawOn(edgeRecord, appearAt, localBeat, drawBeats, fadeOpacity) {
    var element = edgeRecord.element;
    var progress = appearAt === undefined ? 0 : Math.min(1, Math.max(0, (localBeat - appearAt) / drawBeats));
    if (progress <= 0 || fadeOpacity <= 0.001) { element.style.display = "none"; return; }
    element.style.display = "";
    element.setAttribute("opacity", (0.92 * fadeOpacity).toFixed(3));
    element.setAttribute("stroke-width", edgeRecord.isLineage ? "1.4" : String(EVENT_ARROW_DOT_DIAMETER_PIXELS));
    if (edgeRecord.isRed) return;
    if (edgeRecord.isLineage) {
      element.setAttribute("stroke-dasharray", edgeRecord.length.toFixed(1) + " " + edgeRecord.length.toFixed(1));
      element.setAttribute("stroke-dashoffset", ((1 - progress) * edgeRecord.length).toFixed(1));
    } else {
      element.removeAttribute("stroke-dashoffset");
      element.setAttribute("stroke-dasharray", progress >= 1 ? EVENT_ARROW_DOT_PATTERN : partialDotPattern(edgeRecord.length * progress, edgeRecord.length));
    }
    element.setAttribute("marker-end", progress >= 0.98 ? arrowheadOf(edgeRecord) : "");
  }
  // ── Upstreams of the node being told ──────────────────────────────────────
  // While a technology or event emerges, it and what it directly comes from turn to black lettering (style.css,
  // .is-highlighted), with no glow; the ones a step further back are fully visible, in ink.
  var UPSTREAM_DEPTH_LIMIT = 2;
  var prologueParentIdsById = {};
  prologue.edges.forEach(function (edge) { (prologueParentIdsById[edge.to] = prologueParentIdsById[edge.to] || []).push(edge.from); });
  function parentIdsOfHistory(history) {
    if (history.parentIdsById) return history.parentIdsById;
    var parentIdsById = {};
    Object.keys(prologueParentIdsById).forEach(function (nodeId) { parentIdsById[nodeId] = prologueParentIdsById[nodeId].slice(); });
    history.steps.forEach(function (historyStep) {
      if (!historyStep.relatedIds || !historyStep.relatedIds.length) return;
      parentIdsById[historyStep.nodeId] = (parentIdsById[historyStep.nodeId] || []).concat(historyStep.relatedIds);
    });
    history.parentIdsById = parentIdsById;
    return parentIdsById;
  }
  function upstreamDepthsOf(step, parentIdsById) {
    var depthById = {};
    var frontier = (step.relatedIds || []).slice();
    for (var depth = 1; depth <= UPSTREAM_DEPTH_LIMIT && frontier.length; depth++) {
      var nextFrontier = [];
      frontier.forEach(function (nodeId) {
        if (depthById[nodeId] !== undefined || nodeId === step.nodeId) return;
        depthById[nodeId] = depth;
        (parentIdsById[nodeId] || []).forEach(function (parentId) { nextFrontier.push(parentId); });
      });
      frontier = nextFrontier;
    }
    return depthById;
  }
  var highlightedGroups = [];
  var highlightedEdgeRecords = [];
  function arrowheadOf(edgeRecord) {
    if (edgeRecord.isRed) return "url(#arrow-red)";
    var strength = edgeRecord.isHighlighted ? "-strong" : "";
    return edgeRecord.isLineage ? "url(#arrow-open" + strength + ")" : "url(#arrow-ink" + strength + ")";
  }
  function setEdgeHighlight(edgeRecord, isHighlighted) {
    if (edgeRecord.isHighlighted === isHighlighted) return;
    edgeRecord.isHighlighted = isHighlighted;
    if (!edgeRecord.isRed) edgeRecord.element.setAttribute("stroke", isHighlighted ? LINE_STRONG_COLOR : LINE_GREY_COLOR);
    if (edgeRecord.element.getAttribute("marker-end")) edgeRecord.element.setAttribute("marker-end", arrowheadOf(edgeRecord));
  }
  function setGroupHighlight(group, isHighlighted) {
    group.classList.toggle("is-highlighted", isHighlighted);
  }

  // An upstream outside the view gets a temporary stand-in where its arrow enters the view,
  // at the upper end of the visible part of the arrow; it goes when the highlighting is over.
  var PROXY_MARGIN_PIXELS = 18;
  // The wash behind a stand-in: the sheet's own paper, and how far it reaches past the drawing.
  var PROXY_WASH_COLOR = PAPER_COLOR;
  var PROXY_WASH_PADDING_PIXELS = 10;
  // Steps along the arrow when looking for a place; the gap between a stand-in's foot and its arrow; the shortest
  // arrow worth showing below it; the spacing of the points the clear arrow is redrawn from.
  var PROXY_PATH_STEP_PIXELS = 8;
  var PROXY_ARROW_GAP_PIXELS = 2;
  var PROXY_MINIMUM_ARROW_PIXELS = 40;
  // How much further from the origin a stand-in may sit to avoid covering words.
  var PROXY_CLEAR_SPOT_ALLOWANCE_PIXELS = 120;
  var activeProxies = {};
  function isInsideView(box, view) {
    return box.left >= view.x && box.right <= view.x + view.width && box.top >= view.y && box.bottom <= view.y + view.height;
  }
  function edgeRecordBetween(fromId, toId, historyIndex) {
    var candidates = staticEdgeRecords.concat(historyIndex >= 0 && drawnHistories[historyIndex] ? drawnHistories[historyIndex].edges : []);
    for (var candidateIndex = 0; candidateIndex < candidates.length; candidateIndex++) {
      if (candidates[candidateIndex].edge.from === fromId && candidates[candidateIndex].edge.to === toId) return candidates[candidateIndex];
    }
    return null;
  }
  function textBoxOf(record) {
    return { left: record.x + record.textExtents.left, right: record.x + record.textExtents.right, top: record.y + record.textExtents.top, bottom: record.y + record.textExtents.bottom };
  }
  function boxesOverlap(firstBox, secondBox, paddingPixels) {
    return firstBox.left - paddingPixels < secondBox.right && firstBox.right + paddingPixels > secondBox.left && firstBox.top - paddingPixels < secondBox.bottom && firstBox.bottom + paddingPixels > secondBox.top;
  }
  // Words already on screen that a stand-in must not cover: visible nodes, the node being told, other stand-ins,
  // and the buttons in the top right corner.
  function proxyObstacleBoxes(view, targetRecord, historyIndex) {
    var obstacleBoxes = [textBoxOf(targetRecord)];
    var candidateRecords = staticNodes().concat(historyIndex >= 0 && drawnHistories[historyIndex] ? Object.keys(drawnHistories[historyIndex].records).map(function (nodeId) { return drawnHistories[historyIndex].records[nodeId]; }) : []);
    var viewBox = { left: view.x, right: view.x + view.width, top: view.y, bottom: view.y + view.height };
    candidateRecords.forEach(function (record) {
      if (!record.textExtents || record.group.style.display === "none") return;
      var box = textBoxOf(record);
      if (boxesOverlap(box, viewBox, 0)) obstacleBoxes.push(box);
    });
    Object.keys(activeProxies).forEach(function (proxyKey) { obstacleBoxes.push(activeProxies[proxyKey].box); });
    var worldPixelsPerScreenPixel = view.width / Math.max(1, stageElement.clientWidth);
    obstacleBoxes.push({ left: view.x + view.width - 270 * worldPixelsPerScreenPixel, right: view.x + view.width, top: view.y, bottom: view.y + 62 * worldPixelsPerScreenPixel });
    return obstacleBoxes;
  }
  // Where the stand-in sits: its words just above the first point of the arrow, from its upper end, at which
  // they fit inside the view without covering other words (failing that, the first point where they fit at all).
  // Where a stand-in goes: on its arrow, centred on it, its foot (where arrows leave a node) just above the arrow, so
  // the arrow runs straight on from it to the emerging node; at the point of the line in view nearest to where the
  // upstream really is (its paper patch keeps it legible if it covers words).
  function proxyPlacementOf(upstreamRecord, edgeRecord, targetRecord, view, obstacleBoxes) {
    var extents = upstreamRecord.extents;
    var textExtents = upstreamRecord.textExtents;
    var isTechnology = upstreamRecord.node.kind === "tech";
    var drawingLeft = isTechnology ? Math.min(extents.left, textExtents.left) : textExtents.left;
    var drawingRight = isTechnology ? Math.max(extents.right, textExtents.right) : textExtents.right;
    var drawingTop = Math.min(extents.top, textExtents.top);
    var drawingFoot = Math.max(extents.outY || extents.bottom, textExtents.bottom);
    var lowestAllowedY = targetRecord.y + targetRecord.extents.top - 12;
    var candidates = [];
    for (var lengthAlong = 0; lengthAlong <= edgeRecord.length - PROXY_MINIMUM_ARROW_PIXELS; lengthAlong += PROXY_PATH_STEP_PIXELS) {
      var point = edgeRecord.element.getPointAtLength(lengthAlong);
      if (point.y > lowestAllowedY) break;
      var anchorY = point.y - drawingFoot - PROXY_ARROW_GAP_PIXELS;
      var box = { left: point.x + drawingLeft, right: point.x + drawingRight, top: anchorY + drawingTop, bottom: anchorY + drawingFoot };
      if (box.top < view.y + PROXY_MARGIN_PIXELS || box.left < view.x + PROXY_MARGIN_PIXELS || box.right > view.x + view.width - PROXY_MARGIN_PIXELS) continue;
      candidates.push({ x: point.x, y: anchorY, arrowLength: lengthAlong, arrowPoint: { x: point.x, y: point.y }, box: box });
    }
    if (!candidates.length) return null;
    // As close as the view allows to where the upstream really is (its foot, where its arrow starts): the nearest point
    // on the line. A spot a little further along that covers no words is taken instead, if there is one.
    var originX = upstreamRecord.x;
    var originY = upstreamRecord.y + drawingFoot;
    candidates.forEach(function (candidate) { candidate.distanceToOrigin = Math.hypot(candidate.arrowPoint.x - originX, candidate.arrowPoint.y - originY); });
    var nearestDistance = Math.min.apply(null, candidates.map(function (candidate) { return candidate.distanceToOrigin; }));
    var byDistance = candidates.slice().sort(function (first, second) { return first.distanceToOrigin - second.distanceToOrigin; });
    var chosen = byDistance.filter(function (candidate) { return candidate.distanceToOrigin <= nearestDistance + PROXY_CLEAR_SPOT_ALLOWANCE_PIXELS && !isCovering(candidate.box); })[0]
      || byDistance[0];
    return chosen;
    function isCovering(candidateBox) {
      return obstacleBoxes.some(function (obstacleBox) { return boxesOverlap(candidateBox, obstacleBox, 6); });
    }
  }
  function showProxy(proxyKey, upstreamRecord, placement, opacity) {
    var proxy = activeProxies[proxyKey];
    if (!proxy) {
      if (!placement) return;
      var group = upstreamRecord.group.cloneNode(true);
      var backing = upstreamRecord.group.backing.cloneNode(true);
      group.style.display = "";
      backing.style.display = "";
      group.removeAttribute("class");
      Array.prototype.forEach.call(group.querySelectorAll("text"), function (textElement) { if (textElement.textContent === "NEW") textElement.style.display = "none"; });
      layers.proxyNodes.appendChild(group);
      layers.proxyBackings.appendChild(backing);
      // A stand-in is superimposed (it is not in its own place): its words sit on an opaque patch of the sheet's paper
      // (no blur, so it holds still as the camera moves), which hides the linework beneath. The patch ends at the
      // stand-in's foot, so its own arrow runs on from there unbroken.
      var washExtents = upstreamRecord.extents;
      var washFoot = Math.max(washExtents.outY || washExtents.bottom, upstreamRecord.textExtents.bottom);
      createSvgElement("rect", {
        x: (washExtents.left - PROXY_WASH_PADDING_PIXELS).toFixed(1), y: (washExtents.top - PROXY_WASH_PADDING_PIXELS).toFixed(1),
        width: (washExtents.right - washExtents.left + 2 * PROXY_WASH_PADDING_PIXELS).toFixed(1),
        height: (washFoot - washExtents.top + PROXY_WASH_PADDING_PIXELS).toFixed(1),
        "class": "sheet-fill", fill: PROXY_WASH_COLOR,
      }, backing);
      group.backing = backing;
      proxy = activeProxies[proxyKey] = { group: group, box: placement.box, connector: null };
      var transform = "translate(" + placement.x.toFixed(1) + " " + placement.y.toFixed(1) + ")";
      group.setAttribute("transform", transform);
      backing.setAttribute("transform", transform);
    }
    // Fully opaque from the moment it appears: a stand-in that faded in would flicker over the lines beneath.
    proxy.group.setAttribute("opacity", "1");
    proxy.group.backing.setAttribute("opacity", "1");
    setGroupHighlight(proxy.group, true);
    proxy.isWanted = true;
  }
  function removeUnwantedProxies() {
    Object.keys(activeProxies).forEach(function (proxyKey) {
      var proxy = activeProxies[proxyKey];
      if (proxy.isWanted) { proxy.isWanted = false; return; }
      proxy.group.parentNode.removeChild(proxy.group);
      proxy.group.backing.parentNode.removeChild(proxy.group.backing);
      if (proxy.connector) proxy.connector.parentNode.removeChild(proxy.connector);
      delete activeProxies[proxyKey];
    });
  }

  function setGroupOpacity(group, opacity) {
    var display = opacity <= 0.001 ? "none" : "";
    group.style.display = display;
    group.backing.style.display = display;
    group.setAttribute("opacity", opacity.toFixed(3));
    group.backing.setAttribute("opacity", opacity.toFixed(3));
  }

  function render(beatPosition) {
    var span = spanAt(beatPosition);
    var localBeat = beatPosition - span.start;
    var stepIndex = stepIndexAt(span, localBeat);
    var step = span.steps[stepIndex];
    var fadeBeats = Math.max(0.05, 0.45 * eventsPerSecond);
    var drawBeats = Math.max(0.08, 0.7 * eventsPerSecond);
    var isPrologue = !!span.isPrologue;
    var history = isPrologue ? null : ensureLayout(span);
    var historyIndex = isPrologue ? -1 : history.index;
    var endingReached = !isPrologue && step.kind === "ending" && localBeat >= step.start + 0.5;

    // Camera, always matching the window's shape.
    var camera;
    var cameraTravelFraction = 1;
    var previousStepOnScreen = null;
    if (overviewMode) camera = requestedView || overviewCamera();
    else if (step.kind === "sweep") {
      var departingSpan = historyIndex > 0 ? ensureLayout(histories[historyIndex - 1]) : prologueSpan;
      var departingCamera = departingSpan.steps[departingSpan.steps.length - 1].camera || step.camera;
      camera = sweepCameraAt(step, departingCamera, Math.min(1, Math.max(0, (localBeat - step.start) / step.length)));
    } else {
      var previousSpan = historyIndex > 0 ? ensureLayout(histories[historyIndex - 1]) : historyIndex === 0 ? prologueSpan : null;
      var stepBefore = stepIndex > 0 ? span.steps[stepIndex - 1] : null;
      // After a sweep the camera starts from where the sweep ended.
      var fromCamera = stepIndex === 0 ? (previousSpan ? previousSpan.steps[previousSpan.steps.length - 1].camera : step.camera) : stepBefore.kind === "sweep" ? stepBefore.cameraEnd : stepBefore.camera;
      var travelBeats = Math.min(step.length * 0.6, 1.1 * eventsPerSecond);
      var progress = easeInOut(Math.min(1, Math.max(0, (localBeat - step.start) / Math.max(0.01, travelBeats))));
      cameraTravelFraction = progress;
      previousStepOnScreen = stepIndex > 0 ? span.steps[stepIndex - 1] : null;
      camera = {};
      ["x", "y", "width", "height"].forEach(function (keyName) { camera[keyName] = fromCamera[keyName] + (step.camera[keyName] - fromCamera[keyName]) * progress; });
    }
    var windowAspect = stageElement.clientHeight / Math.max(1, stageElement.clientWidth);
    var centreY = camera.y + camera.height / 2;
    camera = { x: camera.x, width: camera.width, height: camera.width * windowAspect, y: centreY - camera.width * windowAspect / 2 };
    // While paused the viewer may have zoomed (about the view's centre) and dragged the sheet aside.
    if (!isPlaying) {
      var zoomedWidth = camera.width * inspectionZoomFactor;
      var zoomedHeight = zoomedWidth * windowAspect;
      camera = {
        x: camera.x + (camera.width - zoomedWidth) / 2 + panOffset.x,
        y: camera.y + (camera.height - zoomedHeight) / 2 + panOffset.y,
        width: zoomedWidth, height: zoomedHeight,
      };
    }
    lastCameraWidth = camera.width;
    stageElement.setAttribute("viewBox", camera.x.toFixed(1) + " " + camera.y.toFixed(1) + " " + camera.width.toFixed(1) + " " + camera.height.toFixed(1));

    // The real past: revealed during the prologue, then always on the sheet.
    var liveSourceIds = {};
    if (history) history.layout.edges.forEach(function (routedEdge) { if (staticRecords[routedEdge.from] && history.edgeAppear[routedEdge.id] !== undefined && localBeat >= history.edgeAppear[routedEdge.id]) liveSourceIds[routedEdge.from] = true; });
    Object.keys(staticRecords).forEach(function (nodeId) {
      var record = staticRecords[nodeId];
      var kind = record.node.kind;
      var opacity;
      if (kind === "ending") {
        opacity = isPrologue && !overviewMode ? 0.25 : 0.42;
        if (history && history.appear[nodeId] !== undefined && localBeat >= history.appear[nodeId]) opacity = Math.max(opacity, Math.min(1, (localBeat - history.appear[nodeId]) / fadeBeats));
        if (kind === "ending" && endingReached && history.iteration.ending === record.node.endingKey) opacity = 1;
      } else if (isPrologue && !overviewMode) {
        var appearAt = prologueSpan.appear[nodeId];
        opacity = appearAt !== undefined && localBeat >= appearAt ? Math.min(1, (localBeat - appearAt) / fadeBeats) : 0;
      } else {
        opacity = liveSourceIds[nodeId] ? 1 : 0.8;
      }
      setGroupOpacity(record.group, opacity);
      if (record.group.tallyElement) {
        var counts = overviewMode ? endingCountsBefore[endingCountsBefore.length - 1] : isPrologue ? {} : endingCountsBefore[historyIndex];
        var endingCount = (counts[record.node.endingKey] || 0) + (!overviewMode && endingReached && history.iteration.ending === record.node.endingKey ? 1 : 0);
        record.group.tallyElement.textContent = endingCount ? "× " + endingCount : "";
      }
    });
    staticEdgeRecords.forEach(function (edgeRecord) {
      if (isPrologue && !overviewMode) drawOn(edgeRecord, prologueSpan.appear[edgeRecord.edge.to] === undefined ? undefined : prologueSpan.appear[edgeRecord.edge.to] - 0.15, localBeat, drawBeats, 1);
      else {
        edgeRecord.element.style.display = "";
        edgeRecord.element.setAttribute("opacity", "0.55");
        edgeRecord.element.setAttribute("stroke-width", edgeRecord.isLineage ? "0.9" : "2");
        edgeRecord.element.removeAttribute("stroke-dashoffset");
        if (edgeRecord.isLineage) edgeRecord.element.removeAttribute("stroke-dasharray");
        else edgeRecord.element.setAttribute("stroke-dasharray", EVENT_ARROW_DOT_PATTERN);
        edgeRecord.element.setAttribute("marker-end", arrowheadOf(edgeRecord));
      }
    });

    // Traces of every history that has already been played.
    var traceCount = overviewMode ? histories.length : Math.max(0, historyIndex);
    if (traceCount !== lastTraceCount) {
      traceElements.forEach(function (traceElement, traceIndex) { if (traceElement) traceElement.style.display = traceIndex < traceCount ? "" : "none"; });
      lastTraceCount = traceCount;
    }

    // The live history in full ink; the one before fades out while the next begins.
    var keep = [];
    // A broad sweep draws and fades faster, in step with its shorter length.
    var broadSweepBeats = history && history.tier === "broad" ? history.steps[0].length : null;
    var liveFadeBeats = broadSweepBeats ? Math.min(fadeBeats, 0.12 * broadSweepBeats) : fadeBeats;
    var liveDrawBeats = broadSweepBeats ? Math.min(drawBeats, 0.12 * broadSweepBeats) : drawBeats;
    if (!overviewMode && history) {
      keep.push(historyIndex);
      var liveDrawn = drawHistory(history);
      Object.keys(liveDrawn.records).forEach(function (nodeId) {
        var record = liveDrawn.records[nodeId];
        var appearAt = history.appear[nodeId];
        var fullOpacity = history.tier === "broad" && record.node.kind !== "ending" ? BROAD_LABEL_OPACITY : 1;
        setGroupOpacity(record.group, appearAt !== undefined && localBeat >= appearAt ? fullOpacity * Math.min(1, (localBeat - appearAt) / liveFadeBeats) : 0);
        if (record.group.newTag) {
          var thisStep = null;
          history.steps.forEach(function (candidate) { if (candidate.nodeId === nodeId) thisStep = candidate; });
          record.group.newTag.style.display = thisStep && thisStep.isNew && appearAt !== undefined && localBeat >= appearAt ? "" : "none";
        }
      });
      liveDrawn.edges.forEach(function (edgeRecord) { drawOn(edgeRecord, history.edgeAppear[edgeRecord.edge.id], localBeat, liveDrawBeats, 1); });
      if (historyIndex > 0 && localBeat < 1.2) {
        keep.push(historyIndex - 1);
        var fadingHistory = histories[historyIndex - 1];
        var fadingDrawn = drawHistory(fadingHistory);
        var fadeOpacity = Math.max(0, 1 - localBeat / 1.0);
        Object.keys(fadingDrawn.records).forEach(function (nodeId) {
          setGroupOpacity(fadingDrawn.records[nodeId].group, fadeOpacity);
          if (fadingDrawn.records[nodeId].group.newTag) fadingDrawn.records[nodeId].group.newTag.style.display = "none";
        });
        fadingDrawn.edges.forEach(function (edgeRecord) { drawOn(edgeRecord, -1, 1, 1, fadeOpacity); });
      }
    }
    keepDrawn(keep);

    // The node being told and its direct upstreams in black lettering; the upstreams a step further back fully visible.
    var nowHighlighted = [];
    var inquiredRecord = inquiredRecordNow(historyIndex);
    var isTellingNode = !inquiredRecord && !overviewMode && step && (step.kind === "tech" || step.kind === "event" || step.kind === "ending");
    if (isTellingNode) {
      var toldRecord = staticRecords[step.nodeId] || (history && drawnHistories[historyIndex] && drawnHistories[historyIndex].records[step.nodeId]);
      var toldAppearAt = isPrologue ? prologueSpan.appear[step.nodeId] : history.appear[step.nodeId];
      if (toldRecord && (toldAppearAt === undefined || localBeat >= toldAppearAt)) {
        setGroupHighlight(toldRecord.group, true);
        nowHighlighted.push(toldRecord.group);
      }
    }
    var tellsNode = !inquiredRecord && !overviewMode && step && (step.kind === "tech" || step.kind === "event" || step.kind === "ending") && step.relatedIds && step.relatedIds.length;
    if (tellsNode) {
      var upstreamDepths = upstreamDepthsOf(step, isPrologue ? prologueParentIdsById : parentIdsOfHistory(history));
      var standInFadeIn = Math.min(1, Math.max(0, (localBeat - step.start) / 0.35));
      Object.keys(upstreamDepths).forEach(function (nodeId) {
        var upstreamRecord = staticRecords[nodeId] || (history && drawnHistories[historyIndex] && drawnHistories[historyIndex].records[nodeId]);
        if (!upstreamRecord) return;
        var depth = upstreamDepths[nodeId];
        var minimumOpacity = depth === 1 ? 1 : 0.9;
        if (Number(upstreamRecord.group.getAttribute("opacity") || 0) < minimumOpacity || upstreamRecord.group.style.display === "none") setGroupOpacity(upstreamRecord.group, minimumOpacity);
        // A direct upstream turns black; outside the view the camera settles on it gets a stand-in at the top of its arrow.
        if (depth !== 1) return;
        setGroupHighlight(upstreamRecord.group, true);
        nowHighlighted.push(upstreamRecord.group);
        var settledView = { x: step.camera.x, width: step.camera.width, height: step.camera.width * windowAspect };
        settledView.y = step.camera.y + step.camera.height / 2 - settledView.height / 2;
        if (isInsideView(textBoxOf(upstreamRecord), settledView)) return;
        var proxyKey = nodeId + ">" + step.nodeId;
        // Placed once, when it first appears, and kept still for the rest of the step.
        var placement = null;
        if (!activeProxies[proxyKey]) {
          var targetRecord = staticRecords[step.nodeId] || (history && drawnHistories[historyIndex] && drawnHistories[historyIndex].records[step.nodeId]);
          var edgeRecord = targetRecord && edgeRecordBetween(nodeId, step.nodeId, historyIndex);
          if (!edgeRecord || edgeRecord.element.style.display === "none") return;
          placement = proxyPlacementOf(upstreamRecord, edgeRecord, targetRecord, settledView, proxyObstacleBoxes(settledView, targetRecord, historyIndex));
        }
        showProxy(proxyKey, upstreamRecord, placement, Math.min(standInFadeIn, cameraTravelFraction));
      });
    }
    // The inquired node and everything upstream of it that is on the sheet: black, with the arrows between them.
    var inquiryNodeIds = inquiredRecord ? upstreamIdsOfInquiry(inquiredRecord.node.id, history, historyIndex) : {};
    Object.keys(inquiryNodeIds).forEach(function (nodeId) {
      var inquiryRecord = recordOfNode(nodeId, historyIndex);
      // Faint words (a fast sweep's) come up to full strength while they are part of the inquiry.
      if (Number(inquiryRecord.group.getAttribute("opacity") || 1) < 1) setGroupOpacity(inquiryRecord.group, 1);
      setGroupHighlight(inquiryRecord.group, true);
      nowHighlighted.push(inquiryRecord.group);
    });
    removeUnwantedProxies();
    highlightedGroups.forEach(function (group) { if (nowHighlighted.indexOf(group) < 0) setGroupHighlight(group, false); });
    highlightedGroups = nowHighlighted;
    // The arrows into the node being told are black with it.
    var nowHighlightedEdges = [];
    if (isTellingNode) {
      var candidateEdges = staticEdgeRecords.concat(history && drawnHistories[historyIndex] ? drawnHistories[historyIndex].edges : []);
      candidateEdges.forEach(function (edgeRecord) {
        if (edgeRecord.edge.to !== step.nodeId) return;
        setEdgeHighlight(edgeRecord, true);
        nowHighlightedEdges.push(edgeRecord);
      });
    }
    if (inquiredRecord) {
      staticEdgeRecords.concat(historyIndex >= 0 && drawnHistories[historyIndex] ? drawnHistories[historyIndex].edges : []).forEach(function (edgeRecord) {
        if (!inquiryNodeIds[edgeRecord.edge.to] || !inquiryNodeIds[edgeRecord.edge.from] || edgeRecord.element.style.display === "none") return;
        setEdgeHighlight(edgeRecord, true);
        nowHighlightedEdges.push(edgeRecord);
      });
    }
    highlightedEdgeRecords.forEach(function (edgeRecord) { if (nowHighlightedEdges.indexOf(edgeRecord) < 0) setEdgeHighlight(edgeRecord, false); });
    highlightedEdgeRecords = nowHighlightedEdges;
    placeInquiryCard(inquiredRecord);

    // The divergence mark sits above the first event this history did not share with the last one.
    var divergenceStep = null;
    if (!overviewMode && history) history.steps.forEach(function (candidate) { if (candidate.isDivergence) divergenceStep = candidate; });
    var showDivergence = divergenceStep && history.appear[divergenceStep.nodeId] <= localBeat;
    divergenceMark.style.display = showDivergence ? "" : "none";
    if (showDivergence) {
      var divergenceRecord = drawnHistories[historyIndex].records[divergenceStep.nodeId];
      divergenceMark.setAttribute("transform", "translate(" + divergenceRecord.x.toFixed(1) + " " + (divergenceRecord.y + divergenceRecord.extents.top - 12).toFixed(1) + ")");
    }

    // The cursor runs along the year being told; on this sheet that is exactly where the event sits. During a broad
    // sweep it runs with the drawing front. The year stands large in red at the right end of the line, inside the view.
    var cursorY = null;
    var cursorYear = null;
    if (!overviewMode && (step.kind === "event" || step.kind === "tech" || step.kind === "ending")) {
      var cursorRecord = staticRecords[step.nodeId] || drawnHistories[historyIndex].records[step.nodeId];
      cursorY = cursorRecord.y - 26;
      cursorYear = wholeYearOf(step.year);
    } else if (!overviewMode && step.kind === "sweep" && step.frontTopY !== undefined) {
      cursorY = sweepFrontY(step, Math.min(1, Math.max(0, (localBeat - step.start) / step.length)));
      cursorYear = wholeYearOf(pixelsToYear(cursorY));
    }
    cursorLine.hidden = cursorY === null;
    updateSheetMood(overviewMode ? null : isPrologue ? prologueSpan : history, localBeat, cursorY !== null ? pixelsToYear(cursorY) : null);
    var stampText = cursorY !== null ? String(cursorYear) : "";
    if (yearStamp.textContent !== stampText) yearStamp.textContent = stampText;

    if (overviewMode) {
      renderTally(endingCountsBefore[endingCountsBefore.length - 1], null, histories.length);
      setStepCaption("overview", { kicker: "Futures charted after Alfred H. Barr, Jr., 1936", headline: "The real past and its futures", body: "At the top, what has already happened: real technologies and the events they made possible. From " + FUTURE_START_YEAR + ", futures played by the game's engine, each drawn at the years it happened. Here they are all overlaid as faint traces.", meta: "Press Play to watch the past, then each future unfold in turn." });
      document.getElementById("clock").textContent = "All histories";
    } else if (isPrologue) {
      renderTally({}, null, 0);
      setStepCaption("prologue:" + stepIndex, step.caption);
      document.getElementById("clock").textContent = cursorYear !== null ? String(cursorYear) : "The real past";
    } else if (interventionMode) {
      var role = intervention.role;
      renderTally(endingReached ? role.endingCounts : {}, endingReached ? history.iteration.ending : null, endingReached ? role.branchCount : 0);
      setStepCaption("intervention:" + intervention.chosenIndexes.join("") + ":" + stepIndex, step.caption);
      document.getElementById("clock").textContent = cursorYear !== null ? String(cursorYear) : role.roleName;
    } else {
      var liveCounts = Object.assign({}, endingCountsBefore[historyIndex]);
      if (endingReached) liveCounts[history.iteration.ending] = (liveCounts[history.iteration.ending] || 0) + 1;
      renderTally(liveCounts, endingReached ? history.iteration.ending : null, historyIndex + (endingReached ? 1 : 0));
      setStepCaption(historyIndex + ":" + stepIndex, step.caption);
      document.getElementById("clock").textContent = cursorYear !== null ? String(cursorYear) : "History " + (historyIndex + 1);
    }
  }

  // ── Playback: loops forever ───────────────────────────────────────────────
  var currentBeat = 0;
  var isPlaying = false;
  var lastFrameStamp = null;
  var playButton = document.getElementById("play-button");
  var overlay = document.getElementById("play-overlay");
  var paceInput = document.getElementById("pace");
  var paceOutput = document.getElementById("pace-value");

  function setBeat(beatPosition) {
    if (interventionMode) {
      var startBeat = playbackStartBeat();
      currentBeat = Math.min(totalBeats, Math.max(startBeat, beatPosition));
    } else {
      currentBeat = ((beatPosition % totalBeats) + totalBeats) % totalBeats;
    }
    updateTimeline();
    render(currentBeat);
  }
  // Sounds play only while the sequence plays forward, for the cues crossed since the last frame.
  function spansBetween(fromBeat, toBeat) {
    var all = [prologueSpan].concat(histories);
    return all.filter(function (span) { return span.start + span.length > fromBeat && span.start <= toBeat; });
  }
  function cuesBetween(fromBeat, toBeat) {
    var crossed = [];
    spansBetween(fromBeat, toBeat).forEach(function (span) {
      span.cues.forEach(function (cue) { if (cue.beat > fromBeat && cue.beat <= toBeat) crossed.push(cue); });
    });
    return crossed;
  }
  function playCues(fromBeat, toBeat) {
    if (!window.HistorySound || !window.HistorySound.isEnabled()) return;
    var crossed = toBeat >= fromBeat ? cuesBetween(fromBeat, toBeat) : cuesBetween(fromBeat, totalBeats).concat(cuesBetween(-1, toBeat));
    crossed.slice(-6).forEach(function (cue) {
      if (cue.position === undefined && cue.kind !== "ending") return;
      var delaySeconds = Math.max(0, (cue.beat - fromBeat) / Math.max(0.05, eventsPerSecond)) * 0.25;
      var tone = darknessOf(cue.nodeId ? prologueNodeById[cue.nodeId] || unionNode(cue.nodeId) : null);
      if (cue.kind === "tech") window.HistorySound.technology(cue.position, delaySeconds, { darkness: tone.darkness, impact: tone.impact });
      else if (cue.kind === "event") {
        window.HistorySound.event(cue.position, { isNew: cue.isNew, isDivergence: cue.isDivergence, darkness: tone.darkness, isCatastrophe: tone.isCatastrophe, urgency: tone.urgency, impact: tone.impact }, delaySeconds);
      }
      else if (cue.kind === "ending") window.HistorySound.ending(cue.endingKey, delaySeconds);
    });
  }
  function frame(stamp) {
    if (!isPlaying) return;
    if (lastFrameStamp !== null) {
      var beatBefore = currentBeat;
      setBeat(currentBeat + eventsPerSecond * Math.min(0.25, (stamp - lastFrameStamp) / 1000));
      playCues(beatBefore, currentBeat);
      // Interventions: at the end of what is built so far, stop for the viewer's choice.
      if (interventionMode && currentBeat >= totalBeats - 1e-6) { pause(); showInterventionStop(); return; }
    }
    lastFrameStamp = stamp;
    requestAnimationFrame(frame);
  }
  function leaveOverview() { if (overviewMode) { overviewMode = false; overlay.hidden = true; } }
  function play() {
    if (interventionMode && (!intervention || !choicePanel.hidden)) return;
    endInspection();
    if (window.HistorySound) window.HistorySound.unlock();
    leaveOverview();
    isPlaying = true;
    lastFrameStamp = null;
    playButton.textContent = "Pause";
    requestAnimationFrame(frame);
  }
  function pause() { isPlaying = false; playButton.textContent = "Play"; }

  // ── Looking around (Glimpses) ──────────────────────────────────────────────
  // A click on the sheet pauses and shows the panels; while paused the sheet can be dragged to pan, zoomed (mouse
  // wheel, touchpad pinch, two fingers), and hovering (or tapping) a technology or event reads it in the caption. One
  // more click on the sheet resumes: the pan and zoom are dropped and the panels go. A drag is never taken for a click.
  var panOffset = { x: 0, y: 0 };
  // The camera's width while looking around, as a multiple of the playing camera's width (below 1 is closer).
  var inspectionZoomFactor = 1;
  var MINIMUM_INSPECTION_ZOOM_FACTOR = 0.15;
  var MAXIMUM_INSPECTION_ZOOM_FACTOR = 6;
  // How strongly one pixel of wheel travel zooms: a mouse wheel's notch is about 100 pixels, a pinch a few.
  var WHEEL_ZOOM_PER_PIXEL = 0.0015;
  var PINCH_WHEEL_ZOOM_PER_PIXEL = 0.01;
  var activePointers = {};
  var pinchState = null;
  var lastCameraWidth = WORLD_WIDTH;
  var isInspecting = false;
  var dragStart = null;
  var didDrag = false;
  var DRAG_THRESHOLD_PIXELS = 5;
  function startInspection() {
    pause();
    isInspecting = true;
    setPanelsHidden(false);
    document.body.classList.add("inspecting");
    inquireUnderPointer();
  }
  function endInspection() {
    panOffset = { x: 0, y: 0 };
    inspectionZoomFactor = 1;
    inquiredNodeId = null;
    if (!isInspecting) return;
    isInspecting = false;
    document.body.classList.remove("inspecting");
    setPanelsHidden(true);
  }
  function canLookAround() { return !overviewMode && !interventionMode; }
  // Zooms by zoomChange (below 1 is closer), keeping the sheet's point under the given screen point where it is.
  function zoomInspectionAt(clientX, clientY, zoomChange) {
    var newZoomFactor = Math.min(MAXIMUM_INSPECTION_ZOOM_FACTOR, Math.max(MINIMUM_INSPECTION_ZOOM_FACTOR, inspectionZoomFactor * zoomChange));
    if (newZoomFactor === inspectionZoomFactor) return;
    var stageBox = stageElement.getBoundingClientRect();
    var fractionAcross = (clientX - stageBox.left) / Math.max(1, stageBox.width);
    var fractionDown = (clientY - stageBox.top) / Math.max(1, stageBox.height);
    var windowAspect = stageBox.height / Math.max(1, stageBox.width);
    var oldWidth = lastCameraWidth;
    var newWidth = oldWidth * newZoomFactor / inspectionZoomFactor;
    panOffset = {
      x: panOffset.x + (fractionAcross - 0.5) * (oldWidth - newWidth),
      y: panOffset.y + (fractionDown - 0.5) * (oldWidth - newWidth) * windowAspect,
    };
    inspectionZoomFactor = newZoomFactor;
    render(currentBeat);
  }
  function canZoomOrPan() { return isInspecting && !isPlaying && canLookAround(); }
  // A touchpad pinch arrives as a wheel event with the control key held; a mouse wheel as plain vertical travel.
  stageElement.addEventListener("wheel", function (wheelEvent) {
    if (!canZoomOrPan()) return;
    wheelEvent.preventDefault();
    var travelPixels = wheelEvent.deltaY * (wheelEvent.deltaMode === 1 ? 33 : wheelEvent.deltaMode === 2 ? stageElement.clientHeight : 1);
    // A sideways two-finger swipe on a touchpad pans rather than zooms.
    if (!wheelEvent.ctrlKey && Math.abs(wheelEvent.deltaX) > Math.abs(wheelEvent.deltaY)) {
      var worldPerScreenPixel = lastCameraWidth / Math.max(1, stageElement.clientWidth);
      panOffset = { x: panOffset.x + wheelEvent.deltaX * worldPerScreenPixel, y: panOffset.y };
      render(currentBeat);
      return;
    }
    var zoomPerPixel = wheelEvent.ctrlKey ? PINCH_WHEEL_ZOOM_PER_PIXEL : WHEEL_ZOOM_PER_PIXEL;
    zoomInspectionAt(wheelEvent.clientX, wheelEvent.clientY, Math.exp(travelPixels * zoomPerPixel));
  }, { passive: false });
  // Two fingers on a touch screen: their spread zooms, their midpoint pans.
  function pinchMeasure() {
    var pointerIds = Object.keys(activePointers);
    var firstPointer = activePointers[pointerIds[0]];
    var secondPointer = activePointers[pointerIds[1]];
    return {
      spreadPixels: Math.max(1, Math.hypot(firstPointer.x - secondPointer.x, firstPointer.y - secondPointer.y)),
      middleX: (firstPointer.x + secondPointer.x) / 2,
      middleY: (firstPointer.y + secondPointer.y) / 2,
    };
  }
  function forgetPointer(pointerEvent) {
    delete activePointers[pointerEvent.pointerId];
    var remainingIds = Object.keys(activePointers);
    if (remainingIds.length < 2) pinchState = null;
    // When one finger of a pinch lifts, the other carries on as a drag from where it is.
    if (remainingIds.length === 1) {
      var remainingPointer = activePointers[remainingIds[0]];
      dragStart = { x: remainingPointer.x, y: remainingPointer.y, panX: panOffset.x, panY: panOffset.y };
    }
  }
  stageElement.addEventListener("pointerdown", function (pointerEvent) {
    lastPointerPosition = { x: pointerEvent.clientX, y: pointerEvent.clientY };
    activePointers[pointerEvent.pointerId] = { x: pointerEvent.clientX, y: pointerEvent.clientY };
    if (Object.keys(activePointers).length === 2 && canZoomOrPan()) {
      pinchState = pinchMeasure();
      didDrag = true;
    }
    dragStart = { x: pointerEvent.clientX, y: pointerEvent.clientY, panX: panOffset.x, panY: panOffset.y };
    if (Object.keys(activePointers).length === 1) didDrag = false;
    // A press on the sheet must not begin a text selection that a drag would then sweep across the page.
    if (pointerEvent.button === 0) pointerEvent.preventDefault();
  });
  stageElement.addEventListener("pointermove", function (pointerEvent) {
    lastPointerPosition = { x: pointerEvent.clientX, y: pointerEvent.clientY };
    if (activePointers[pointerEvent.pointerId]) activePointers[pointerEvent.pointerId] = { x: pointerEvent.clientX, y: pointerEvent.clientY };
    if (pinchState && canZoomOrPan()) {
      var currentPinch = pinchMeasure();
      var worldPerPixel = lastCameraWidth / Math.max(1, stageElement.clientWidth);
      panOffset = {
        x: panOffset.x - (currentPinch.middleX - pinchState.middleX) * worldPerPixel,
        y: panOffset.y - (currentPinch.middleY - pinchState.middleY) * worldPerPixel,
      };
      zoomInspectionAt(currentPinch.middleX, currentPinch.middleY, pinchState.spreadPixels / currentPinch.spreadPixels);
      pinchState = currentPinch;
      render(currentBeat);
      return;
    }
    if (!dragStart || isPlaying || !canLookAround()) return;
    var movedX = pointerEvent.clientX - dragStart.x;
    var movedY = pointerEvent.clientY - dragStart.y;
    if (!didDrag && Math.hypot(movedX, movedY) < DRAG_THRESHOLD_PIXELS) return;
    if (!didDrag) {
      didDrag = true;
      var selection = window.getSelection ? window.getSelection() : null;
      if (selection) selection.removeAllRanges();
      try { stageElement.setPointerCapture(pointerEvent.pointerId); } catch (captureError) { /* the drag still pans without capture */ }
      document.body.classList.add("panning");
    }
    var worldPerScreenPixel = lastCameraWidth / Math.max(1, stageElement.clientWidth);
    panOffset = { x: dragStart.panX - movedX * worldPerScreenPixel, y: dragStart.panY - movedY * worldPerScreenPixel };
    render(currentBeat);
  });
  function endDrag(pointerEvent) {
    forgetPointer(pointerEvent);
    if (Object.keys(activePointers).length === 0) dragStart = null;
    document.body.classList.remove("panning");
  }
  stageElement.addEventListener("pointerup", endDrag);
  stageElement.addEventListener("pointercancel", endDrag);
  stageElement.addEventListener("click", function () {
    if (didDrag) { didDrag = false; return; }
    if (!canLookAround()) return;
    if (isPlaying) startInspection();
    else play();
  });

  // ── The grand timeline ─────────────────────────────────────────────────────
  // The parts of the loop as buttons (or ← →), and one line for the whole loop: click or drag it to move.
  // In the Glimpses the parts are the real past, the one future told in full, the one told by its turning points,
  // and the many courses that rush into the five futures; in the Interventions mode, the start and each turning point passed.
  var actsElement = document.getElementById("acts");
  var timelineBar = document.getElementById("timeline-bar");
  var timelineFill = document.getElementById("timeline-fill");
  var timelineThumb = document.getElementById("timeline-thumb");
  var acts = [];
  function glimpsesActs() {
    var parts = [{ name: "The real past", start: 0 }];
    if (histories[0]) parts.push({ name: "One future", start: histories[0].start });
    if (histories[1]) parts.push({ name: "Turning points", start: histories[1].start });
    if (histories[2]) parts.push({ name: "Five futures", start: histories[2].start });
    return parts;
  }
  function interventionActs() {
    var history = histories[0];
    var parts = [{ name: "From " + FUTURE_START_YEAR, start: history.start }];
    var node = intervention.role.start;
    intervention.chosenIndexes.forEach(function (optionIndex) {
      var turningPointYear = node.turningPoint.year;
      var firstStep = history.steps.filter(function (step) { return step.year !== undefined && step.year !== null && step.year >= turningPointYear; })[0];
      if (firstStep) parts.push({ name: String(turningPointYear), start: history.start + firstStep.start });
      node = node.turningPoint.options[optionIndex];
    });
    return parts;
  }
  function timelineShareOf(beatPosition) {
    var startBeat = playbackStartBeat();
    return Math.min(1, Math.max(0, (beatPosition - startBeat) / Math.max(0.001, totalBeats - startBeat)));
  }
  function buildActs() {
    acts = interventionMode && intervention ? interventionActs() : glimpsesActs();
    while (actsElement.lastChild) actsElement.removeChild(actsElement.lastChild);
    Array.prototype.forEach.call(timelineBar.querySelectorAll(".timeline-tick"), function (tick) { tick.parentNode.removeChild(tick); });
    acts.forEach(function (act, actIndex) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = actIndex + " · " + act.name;
      button.addEventListener("click", function () { jumpToAct(actIndex); });
      act.button = button;
      actsElement.appendChild(button);
      if (actIndex === 0) return;
      var tick = document.createElement("div");
      tick.className = "timeline-tick";
      tick.style.left = (100 * timelineShareOf(act.start)).toFixed(2) + "%";
      timelineBar.insertBefore(tick, timelineThumb);
    });
    updateTimeline();
  }
  function currentActIndex() {
    var found = 0;
    acts.forEach(function (act, actIndex) { if (act.start <= currentBeat + 1e-6) found = actIndex; });
    return found;
  }
  function updateTimeline() {
    var percentText = (100 * timelineShareOf(currentBeat)).toFixed(2) + "%";
    if (timelineFill.style.width !== percentText) { timelineFill.style.width = percentText; timelineThumb.style.left = percentText; }
    timelineBar.setAttribute("aria-valuenow", String(Math.round(parseFloat(percentText))));
    var activeIndex = overviewMode ? -1 : currentActIndex();
    acts.forEach(function (act, actIndex) { if (act.button) act.button.classList.toggle("current", actIndex === activeIndex); });
  }
  function jumpToAct(actIndex) {
    if (!acts.length) return;
    var targetIndex = (actIndex + acts.length) % acts.length;
    leaveOverview();
    if (interventionMode) hideChoicePanel();
    setBeat(acts[targetIndex].start + 0.001);
  }
  // Moving along the line: in the Interventions mode within what is built so far, stopping for the choice at its end.
  function seekToShare(share) {
    leaveOverview();
    pause();
    if (interventionMode) {
      if (!intervention) return;
      hideChoicePanel();
      setBeat(playbackStartBeat() + (totalBeats - playbackStartBeat()) * share);
      if (currentBeat >= totalBeats - 1e-6) showInterventionStop();
      return;
    }
    setBeat(totalBeats * Math.min(0.9999, share));
  }
  function shareAtPointer(pointerEvent) {
    var barBox = timelineBar.getBoundingClientRect();
    return Math.min(1, Math.max(0, (pointerEvent.clientX - barBox.left) / Math.max(1, barBox.width)));
  }
  var isDraggingTimeline = false;
  timelineBar.addEventListener("pointerdown", function (pointerEvent) {
    isDraggingTimeline = true;
    timelineBar.setPointerCapture(pointerEvent.pointerId);
    seekToShare(shareAtPointer(pointerEvent));
  });
  timelineBar.addEventListener("pointermove", function (pointerEvent) { if (isDraggingTimeline) seekToShare(shareAtPointer(pointerEvent)); });
  timelineBar.addEventListener("pointerup", function () { isDraggingTimeline = false; });
  timelineBar.addEventListener("pointercancel", function () { isDraggingTimeline = false; });
  timelineBar.addEventListener("keydown", function (keyEvent) {
    if (keyEvent.code !== "ArrowLeft" && keyEvent.code !== "ArrowRight") return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    seekToShare(timelineShareOf(currentBeat) + (keyEvent.code === "ArrowRight" ? 0.01 : -0.01));
  });

  // The panels (title, tally, caption, timeline) are not shown on the cover or while the histories play; they appear
  // while the viewer looks around (a click on the sheet, or Space, pauses) and go again when play resumes.
  // ?panels=shown keeps them shown, for screenshots and checks.
  var panelsAlwaysShown = new URLSearchParams(location.search).get("panels") === "shown";
  function setPanelsHidden(hidden) {
    document.body.classList.toggle("ui-hidden", hidden && !panelsAlwaysShown);
  }
  setPanelsHidden(true);
  window.addEventListener("resize", function () {
    stageAspect = stageElement.clientHeight / Math.max(1, stageElement.clientWidth);
    if (totalBeats) render(currentBeat);
    if (overviewMode && totalBeats && !coverIsBaked) resetCover();
  });

  // Sound on or off, beside the panel button so it stays reachable while the panels are hidden (or the M key).
  var soundToggle = document.getElementById("sound-toggle");
  function setSoundEnabled(isEnabled) {
    if (!window.HistorySound) return;
    window.HistorySound.setEnabled(isEnabled);
    soundToggle.textContent = isEnabled ? "Sound on" : "Sound off";
    soundToggle.setAttribute("aria-pressed", isEnabled ? "true" : "false");
  }
  if (window.HistorySound) setSoundEnabled(window.HistorySound.isEnabled()); else soundToggle.hidden = true;
  soundToggle.addEventListener("click", function () { setSoundEnabled(!window.HistorySound.isEnabled()); });

  function updatePace() {
    eventsPerSecond = Number(paceInput.value);
    paceOutput.textContent = eventsPerSecond.toFixed(1) + " events/s";
  }

  playButton.addEventListener("click", function () { if (isPlaying) pause(); else play(); });
  // The big Play button also takes the page full screen; it must be requested inside the click.
  function enterFullScreen() {
    var pageElement = document.documentElement;
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    var request = pageElement.requestFullscreen || pageElement.webkitRequestFullscreen;
    if (!request) return;
    try {
      var pending = request.call(pageElement);
      if (pending && pending.catch) pending.catch(function () { /* declined: the histories play in the window */ });
    } catch (fullScreenError) { /* unsupported: the histories play in the window */ }
  }
  document.getElementById("play-big").addEventListener("click", function () { enterFullScreen(); setBeat(0); play(); });
  // The corner button: in the Glimpses it opens the Interventions mode at any moment; there it reopens the role picker.
  document.getElementById("intervene-button").addEventListener("click", function () {
    if (interventionMode && interventionData) { pause(); showRolePicker(); return; }
    enterFullScreen();
    enterInterventions();
  });
  paceInput.addEventListener("input", updatePace);
  // Space plays and pauses wherever the focus is: caught before any focused button or slider sees it (a button would
  // otherwise be pressed by it). Only a field for typing keeps its spaces.
  function isTypingField(element) {
    if (!element) return false;
    if (element.isContentEditable || element.tagName === "TEXTAREA") return true;
    return element.tagName === "INPUT" && ["range", "checkbox", "radio", "button", "submit"].indexOf(element.type) < 0;
  }
  window.addEventListener("keydown", function (keyEvent) {
    if (keyEvent.code !== "Space" || keyEvent.ctrlKey || keyEvent.metaKey || keyEvent.altKey || isTypingField(keyEvent.target)) return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
    if (keyEvent.repeat) return;
    if (isPlaying && canLookAround()) startInspection();
    else if (isPlaying) pause();
    else play();
  }, true);
  window.addEventListener("keyup", function (keyEvent) {
    if (keyEvent.code !== "Space" || isTypingField(keyEvent.target)) return;
    keyEvent.preventDefault();
    keyEvent.stopPropagation();
  }, true);
  document.addEventListener("keydown", function (keyEvent) {
    var plainKey = !keyEvent.ctrlKey && !keyEvent.metaKey && !keyEvent.altKey && keyEvent.target.tagName !== "INPUT";
    if (keyEvent.code === "KeyM" && plainKey) setSoundEnabled(!window.HistorySound.isEnabled());
    if ((keyEvent.code === "ArrowLeft" || keyEvent.code === "ArrowRight") && plainKey && choicePanel.hidden) jumpToAct(currentActIndex() + (keyEvent.code === "ArrowRight" ? 1 : -1));
  });

  // Hovering a name while paused explains it.
  // ── Inquiry: what a technology or event is ─────────────────────────────────
  // While looking around, hovering over (or tapping) a node turns it, on the sheet, into a card with its description,
  // and everything upstream of it that is on the sheet turns black with the arrows between. Elsewhere (the overview)
  // a hover reads the node in the caption only.
  var inquiredNodeId = null;
  var inquiryCard = null;
  // A node is inquired once the pointer has rested on it this long (a tap inquires at once).
  var HOVER_DWELL_MILLISECONDS = 300;
  var hoverDwellTimer = null;
  var lastPointerPosition = null;
  function scheduleInquiry(group) {
    if (hoverDwellTimer) clearTimeout(hoverDwellTimer);
    hoverDwellTimer = setTimeout(function () {
      hoverDwellTimer = null;
      if (isPlaying || (dragStart && didDrag)) return;
      group.describeNode();
    }, HOVER_DWELL_MILLISECONDS);
  }
  function cancelScheduledInquiry() {
    if (hoverDwellTimer) clearTimeout(hoverDwellTimer);
    hoverDwellTimer = null;
  }
  // The node under the pointer, if any, is inquired after the dwell (the pointer may already rest there when play pauses).
  function inquireUnderPointer() {
    if (!lastPointerPosition) return;
    var element = document.elementFromPoint(lastPointerPosition.x, lastPointerPosition.y);
    while (element && element !== stageElement && !element.describeNode) element = element.parentNode;
    if (element && element.describeNode) scheduleInquiry(element);
  }
  var INQUIRY_CARD_WIDTH_PIXELS = 300;
  var INQUIRY_CARD_PADDING_PIXELS = 16;
  // How long the card takes to fade out (its fade in is in style.css).
  var INQUIRY_FADE_MILLISECONDS = 260;
  // How common a node is across the histories, in words.
  function shareInWords(share) {
    if (share >= 0.75) return "Appears in most histories.";
    if (share >= 0.4) return "Appears in many histories.";
    if (share >= 0.15) return "Appears in some histories.";
    return "Appears in a few histories.";
  }
  function inquiryTextOf(node, mark) {
    var kindName = node.kind === "tech" ? "Technology" : node.kind === "ending" ? "Ending" : "Event";
    var isReal = !!prologueNodeById[node.id];
    var lineageText = "";
    if (node.kind === "tech") {
      var buildsOn = lineageEdges.concat(prologue.edges.filter(function (edge) { return edge.kind === "lineage"; })).filter(function (edge) { return edge.to === node.id; })
        .map(function (edge) { var parent = prologueNodeById[edge.from] || nodeById[edge.from]; return parent ? titleCase(plainLabel(parent)) : ""; }).filter(Boolean);
      if (buildsOn.length) lineageText = "Builds on " + buildsOn.join(", ") + ". ";
    }
    return {
      kicker: (isReal ? "The real past · " : "") + kindName + (mark && mark.when ? " · " + mark.when : "") + (mark && mark.actor ? " · " + mark.actor : ""),
      headline: plainLabel(node), body: node.note || "",
      meta: lineageText + (isReal ? "" : (node.detail || "") + (node.uses ? " " + shareInWords(node.uses / Math.max(1, GLIMPSES_HISTORY_COUNT)) : "")),
    };
  }
  function setStepCaption(key, caption) {
    if (inquiredNodeId && !isPlaying && !overviewMode) return;
    setCaption(key, caption);
  }
  function recordOfNode(nodeId, historyIndex) {
    var record = staticRecords[nodeId] || (historyIndex >= 0 && drawnHistories[historyIndex] && drawnHistories[historyIndex].records[nodeId]) || null;
    if (record) return record;
    // A node of another history still on the sheet (the one fading out as the next begins).
    Object.keys(drawnHistories).forEach(function (drawnIndex) {
      var candidate = drawnHistories[drawnIndex] && drawnHistories[drawnIndex].records[nodeId];
      if (!record && candidate && isRecordShown(candidate)) record = candidate;
    });
    return record;
  }
  function isRecordShown(record) {
    return record.group.style.display !== "none" && Number(record.group.getAttribute("opacity") || 1) > 0.05;
  }
  function inquiredRecordNow(historyIndex) {
    // Whenever play is paused (however it was paused), in either mode; not on the cover.
    if (!inquiredNodeId || isPlaying || overviewMode) return null;
    var record = recordOfNode(inquiredNodeId, historyIndex);
    return record && isRecordShown(record) ? record : null;
  }
  // The node and all its ancestors on the sheet, as a set of ids; the walk stops at ancestors not drawn yet.
  function upstreamIdsOfInquiry(nodeId, history, historyIndex) {
    // Parents as drawn: the arrows on the sheet now (the real past's and the live history's).
    var parentIdsById = {};
    staticEdgeRecords.concat(historyIndex >= 0 && drawnHistories[historyIndex] ? drawnHistories[historyIndex].edges : []).forEach(function (edgeRecord) {
      if (edgeRecord.isRed || edgeRecord.element.style.display === 'none') return;
      (parentIdsById[edgeRecord.edge.to] = parentIdsById[edgeRecord.edge.to] || []).push(edgeRecord.edge.from);
    });
    var foundIds = {};
    foundIds[nodeId] = true;
    var frontier = [nodeId];
    while (frontier.length) {
      var nextFrontier = [];
      frontier.forEach(function (childId) {
        (parentIdsById[childId] || []).forEach(function (parentId) {
          if (foundIds[parentId]) return;
          var parentRecord = recordOfNode(parentId, historyIndex);
          if (!parentRecord || !isRecordShown(parentRecord)) return;
          foundIds[parentId] = true;
          nextFrontier.push(parentId);
        });
      });
      frontier = nextFrontier;
    }
    return foundIds;
  }
  // Writes text as centred lines no wider than the card; returns the baseline after the last line.
  function addWrappedText(parentElement, text, attributes, firstBaselineY, lineHeightPixels) {
    var words = String(text).split(/\s+/).filter(Boolean);
    var baselineY = firstBaselineY;
    var lineElement = null;
    var lineWords = [];
    words.forEach(function (word) {
      if (!lineElement) lineElement = addText(parentElement, "", Object.assign({ x: 0, y: baselineY, "text-anchor": "middle" }, attributes));
      lineWords.push(word);
      lineElement.textContent = lineWords.join(" ");
      if (lineWords.length > 1 && lineElement.getComputedTextLength() > INQUIRY_CARD_WIDTH_PIXELS) {
        lineWords.pop();
        lineElement.textContent = lineWords.join(" ");
        baselineY += lineHeightPixels;
        lineWords = [word];
        lineElement = addText(parentElement, word, Object.assign({ x: 0, y: baselineY, "text-anchor": "middle" }, attributes));
      }
    });
    return lineElement ? baselineY + lineHeightPixels : firstBaselineY;
  }
  // The card is drawn in screen pixels and scaled to the camera, so it reads the same at any zoom.
  function buildInquiryCard(record) {
    var group = createSvgElement("g", { "class": "inquiry-card" }, stageElement);
    var backing = createSvgElement("rect", { "class": "sheet-fill", fill: PAPER_COLOR, "fill-opacity": "0.96", filter: "url(#inquiry-feather)" }, group);
    var content = createSvgElement("g", {}, group);
    var text = inquiryTextOf(record.node, record.mark);
    var baselineY = 12;
    baselineY = addWrappedText(content, text.kicker.toUpperCase(), { "font-family": FONT_FAMILY, "font-size": "10.5", "font-weight": "600", "letter-spacing": "1.5", fill: RED_COLOR }, baselineY, 15) + 9;
    baselineY = addWrappedText(content, text.headline, { "font-family": FONT_FAMILY, "font-size": "19", "font-weight": "600", "letter-spacing": "0.4", fill: LINE_STRONG_COLOR }, baselineY, 23) + 2;
    if (text.body) baselineY = addWrappedText(content, text.body, { "font-family": FONT_FAMILY, "font-size": "13.5", "font-weight": "400", fill: "#1f1d1a" }, baselineY, 19.5) + 4;
    if (text.meta) addWrappedText(content, text.meta, { "font-family": FONT_FAMILY, "font-size": "11.5", "font-weight": "400", fill: LINE_GREY_COLOR }, baselineY, 16);
    var contentBox = content.getBBox();
    backing.setAttribute("x", (contentBox.x - INQUIRY_CARD_PADDING_PIXELS).toFixed(1));
    backing.setAttribute("y", (contentBox.y - INQUIRY_CARD_PADDING_PIXELS).toFixed(1));
    backing.setAttribute("width", (contentBox.width + 2 * INQUIRY_CARD_PADDING_PIXELS).toFixed(1));
    backing.setAttribute("height", (contentBox.height + 2 * INQUIRY_CARD_PADDING_PIXELS).toFixed(1));
    // The pointer resting on the card keeps the inquiry; a tap on it does not resume play.
    group.addEventListener("mouseleave", function (leaveEvent) {
      if (group.classList.contains("is-leaving")) return;
      if (leaveEvent.relatedTarget && record.group.contains(leaveEvent.relatedTarget)) return;
      clearInquiry();
    });
    group.addEventListener("click", function (clickEvent) { if (!isPlaying && !didDrag) clickEvent.stopPropagation(); });
    return { nodeId: record.node.id, group: group };
  }
  function placeInquiryCard(record) {
    if (inquiryCard && (!record || inquiryCard.nodeId !== record.node.id)) {
      // The card fades out (style.css) and is removed once it has gone.
      var leavingGroup = inquiryCard.group;
      leavingGroup.classList.add("is-leaving");
      setTimeout(function () { if (leavingGroup.parentNode) leavingGroup.parentNode.removeChild(leavingGroup); }, INQUIRY_FADE_MILLISECONDS);
      inquiryCard = null;
    }
    if (!record) return;
    if (!inquiryCard) inquiryCard = buildInquiryCard(record);
    var worldPerScreenPixel = lastCameraWidth / Math.max(1, stageElement.clientWidth);
    var cardTopY = record.y + record.textExtents.top;
    inquiryCard.group.setAttribute("transform", "translate(" + record.x.toFixed(1) + " " + cardTopY.toFixed(1) + ") scale(" + worldPerScreenPixel.toFixed(4) + ")");
  }
  function clearInquiry() {
    if (!inquiredNodeId) return;
    inquiredNodeId = null;
    lastCaptionKey = null;
    render(currentBeat);
  }
  function attachHover(group, node, mark) {
    group.style.cursor = "help";
    group.addEventListener("click", function (clickEvent) {
      if (isPlaying || didDrag) return;
      clickEvent.stopPropagation();
      describeNode();
    });
    group.describeNode = describeNode;
    group.addEventListener("mouseenter", function () { if (!isPlaying) scheduleInquiry(group); });
    // A pointer that entered while playing and moves within the node once paused.
    group.addEventListener("mousemove", function () {
      if (!isPlaying && !hoverDwellTimer && inquiredNodeId !== node.id) scheduleInquiry(group);
    });
    function describeNode() {
      if (!overviewMode) {
        inquiredNodeId = node.id;
        render(currentBeat);
      }
      setCaption("hover:" + node.id, inquiryTextOf(node, mark));
    }
    group.addEventListener("mouseleave", function (leaveEvent) {
      cancelScheduledInquiry();
      if (isPlaying) return;
      if (inquiryCard && leaveEvent.relatedTarget && inquiryCard.group.contains(leaveEvent.relatedTarget)) return;
      if (inquiredNodeId) { clearInquiry(); return; }
      lastCaptionKey = null;
      render(currentBeat);
    });
  }

  // ── Interventions: choose a role, then its priority at each turning point ──
  // The branches were played in advance by the game's engine (pipeline/run-interventions.mjs): for each role, one
  // game to the first turning point, then one copy per option the game offered, and so on, each to its ending. Here
  // the viewer's choices pick one path; the history grows by one period per choice and keeps what is already drawn.
  // The branches (several MB) load only when the Interventions mode is first opened; a packed copy may carry them inline.
  var interventionData = window.interventionData || null;
  function loadInterventionData(whenLoaded) {
    if (interventionData) { whenLoaded(); return; }
    var scriptElement = document.createElement("script");
    scriptElement.src = "./interventions-data.js";
    scriptElement.onload = function () { interventionData = window.interventionData || null; whenLoaded(); };
    scriptElement.onerror = function () { whenLoaded(); };
    document.body.appendChild(scriptElement);
  }
  var interventionMode = false;
  var intervention = null;
  var interventionPinnedRecords = null;
  var interventionNodesMerged = false;
  var INTERVENTION_TECH_STEP_BEATS = 0.8;
  var INTERVENTION_EVENT_STEP_BEATS = 1.0;
  var choicePanel = document.getElementById("choice-panel");
  var interventionMarks = null;

  function mergeInterventionNodes() {
    if (interventionNodesMerged) return;
    interventionNodesMerged = true;
    interventionData.nodes.forEach(function (node) { if (!nodeById[node.id]) { nodeById[node.id] = node; story.nodes.push(node); } });
    interventionData.edges.forEach(function (edge) { if (edge.kind === "lineage") lineageEdges.push(edge); });
  }
  function currentInterventionNode() {
    var node = intervention.role.start;
    intervention.chosenIndexes.forEach(function (optionIndex) { node = node.turningPoint.options[optionIndex]; });
    return node;
  }
  function assembledIteration() {
    var node = intervention.role.start;
    var steps = node.steps.slice();
    intervention.chosenIndexes.forEach(function (optionIndex) { node = node.turningPoint.options[optionIndex]; steps = steps.concat(node.steps); });
    return { seed: intervention.role.seed, ending: node.ending, endYear: node.endYear, startingTechs: intervention.role.startingTechs, steps: steps };
  }
  // Rebuilds the one history from the choices so far; what was already placed stays where it was.
  function rebuildIntervention() {
    var earlierHistory = histories.length === 1 && histories[0].tier === "intervention" ? histories[0] : null;
    interventionPinnedRecords = earlierHistory && earlierHistory.layout ? earlierHistory.layout.records : null;
    keepDrawn([]);
    traceElements.forEach(function (traceElement) { if (traceElement && traceElement.parentNode) traceElement.parentNode.removeChild(traceElement); });
    traceElements = [];
    histories = [];
    endingCountsBefore = [];
    story.iterations = [assembledIteration()];
    buildHistories();
    ensureLayout(histories[0]);
    backgroundLayoutIndex = histories.length;
    lastTraceCount = -1;
    drawInterventionMarks();
    buildActs();
  }
  // A red rule at each turning point already passed, naming the viewer's choice. The rule runs under the words; the
  // label sits above them at the first place near the left end of the rule (just above it, or just below)
  // where it covers no other label; failing that, at the left end above the rule.
  var interventionRules = null;
  var LABEL_SEARCH_SPAN_PIXELS = 1000;
  var LABEL_HEIGHT_PIXELS = 19;
  function freeLabelPlace(labelWidth, ruleY) {
    var occupiedBoxes = Object.keys(staticRecords).map(function (nodeId) { return staticRecords[nodeId].box; })
      .concat(Object.keys(histories[0].layout.records).map(function (nodeId) { return histories[0].layout.records[nodeId].box; }))
      .filter(Boolean);
    var rowTops = [ruleY - LABEL_HEIGHT_PIXELS - 2, ruleY + 3];
    for (var candidateX = FIELD_LEFT - 20; candidateX <= FIELD_LEFT - 20 + LABEL_SEARCH_SPAN_PIXELS; candidateX += 20) {
      for (var rowIndex = 0; rowIndex < rowTops.length; rowIndex++) {
        var rowTop = rowTops[rowIndex];
        var isFree = occupiedBoxes.every(function (box) {
          return box.bottom < rowTop - 5 || box.top > rowTop + LABEL_HEIGHT_PIXELS + 5 || box.right < candidateX - 8 || box.left > candidateX + labelWidth + 8;
        });
        if (isFree) return { x: candidateX, top: rowTop };
      }
    }
    return { x: FIELD_LEFT - 20, top: rowTops[0] };
  }
  function drawInterventionMarks() {
    if (!interventionRules) interventionRules = createSvgElement("g", { "class": "intervention-rules" }, layers.cursor);
    if (!interventionMarks) interventionMarks = createSvgElement("g", { "class": "intervention-marks" }, layers.marks);
    [interventionRules, interventionMarks].forEach(function (group) { while (group.lastChild) group.removeChild(group.lastChild); });
    var node = intervention.role.start;
    intervention.chosenIndexes.forEach(function (optionIndex) {
      var turningPoint = node.turningPoint;
      var option = turningPoint.options[optionIndex];
      var ruleY = yearToPixels(turningPoint.year) - 4;
      createSvgElement("line", { x1: FIELD_LEFT - 30, x2: FIELD_RIGHT + 30, y1: ruleY, y2: ruleY, stroke: RED_COLOR, "stroke-width": "1.2", "stroke-dasharray": "10 6", opacity: "0.7" }, interventionRules);
      var labelGroup = createSvgElement("g", {}, interventionMarks);
      var labelText = addText(labelGroup, (turningPoint.year + " · you chose: " + optionTitle(option)).toUpperCase(), { x: 0, y: 0, "font-family": FONT_FAMILY, "font-size": "13", "font-weight": "600", "letter-spacing": "1.4", fill: RED_COLOR });
      var labelWidth = labelText.getComputedTextLength();
      var labelPlace = freeLabelPlace(labelWidth + 10, ruleY);
      labelText.setAttribute("x", (labelPlace.x + 5).toFixed(1));
      labelText.setAttribute("y", (labelPlace.top + 14).toFixed(1));
      node = option;
    });
  }
  // An option's name: toward humanity and security on the left, toward development on the right.
  function optionTitle(option) {
    var name = option.label + (option.targetName ? " · " + option.targetName : "");
    if (option.lean === "humanity") return "← " + name;
    if (option.lean === "development") return name + " →";
    return name;
  }

  function showChoicePanel(kicker, headline, body, meta, buttons, isCompact, isCentred) {
    choicePanel.classList.toggle("is-centred", Boolean(isCentred));
    // Choosing who to be happens apart from the world: a paper backdrop covers the whole sheet. A turning point's choice
    // (isCentred "turn") stands in the middle over a lighter veil, the history still faintly behind it.
    document.body.classList.toggle("choosing-apart", isCentred === true);
    document.body.classList.toggle("choosing-turn", isCentred === "turn");
    document.getElementById("choice-kicker").textContent = kicker;
    document.getElementById("choice-headline").textContent = headline;
    document.getElementById("choice-body").textContent = body;
    document.getElementById("choice-meta").textContent = meta;
    var optionsElement = document.getElementById("choice-options");
    optionsElement.classList.toggle("compact", Boolean(isCompact));
    while (optionsElement.lastChild) optionsElement.removeChild(optionsElement.lastChild);
    buttons.forEach(function (entry) {
      if (entry.group) {
        var groupElement = document.createElement("div");
        groupElement.className = "choice-group";
        groupElement.textContent = entry.group;
        optionsElement.appendChild(groupElement);
        return;
      }
      var button = document.createElement("button");
      button.type = "button";
      if (entry.isPrimary) button.className = "primary";
      // A way out (back to the Glimpses) is quiet: light, not underlined.
      if (entry.isQuiet) button.className = "quiet";
      var titleElement = document.createElement("strong");
      titleElement.textContent = entry.title;
      button.appendChild(titleElement);
      if (entry.detail) {
        var detailElement = document.createElement("small");
        detailElement.textContent = entry.detail;
        button.appendChild(detailElement);
      }
      button.addEventListener("click", entry.onChoose);
      optionsElement.appendChild(button);
    });
    choicePanel.hidden = false;
    document.body.classList.add("choosing");
    // Focus goes to the panel, so the keyboard reaches its options without a ring drawn before anyone tabs.
    choicePanel.focus({ preventScroll: true });
  }
  function hideChoicePanel() {
    choicePanel.hidden = true;
    document.body.classList.remove("choosing", "choosing-apart", "choosing-turn");
  }

  function enterInterventions(whenReady) {
    if (!interventionData) {
      pause();
      leaveOverview();
      showChoicePanel("Interventions", "Loading…", "", "", [], false, true);
      loadInterventionData(function () {
        if (interventionData) enterInterventions(whenReady);
        else showChoicePanel("Interventions", "Not available", "The branching histories (interventions-data.js) could not be loaded.", "Build them with pipeline/run-interventions.mjs, then build-iterations.mjs.", [{ title: "Back to Glimpses", onChoose: backToGlimpses }], false, true);
      });
      return;
    }
    pause();
    leaveOverview();
    interventionMode = true;
    document.body.classList.add("interventions");
    document.getElementById("intervene-button").firstChild.textContent = "Roles";
    document.getElementById("intervene-detail").textContent = "choose another role";
    mergeInterventionNodes();
    showRolePicker();
    if (whenReady) whenReady();
  }
  // The viewer picks a kind of role (a state, a non-state organization, big tech) and is assigned one of its important
  // roles at random (the pools are set in pipeline/game-roles.mjs from the game's own data).
  var POOL_DESCRIPTIONS = { state: "a major power", nonstate: "a faith or movement", bigtech: "an AI company" };
  function rolesOfPool(pool) {
    return pool.roleIds.map(function (roleId) { return interventionData.roles.filter(function (role) { return role.roleId === roleId; })[0]; }).filter(Boolean);
  }
  function showRolePicker() {
    pause();
    var buttons = interventionData.pools.filter(function (pool) { return rolesOfPool(pool).length; }).map(function (pool) {
      return {
        title: pool.name,
        detail: POOL_DESCRIPTIONS[pool.key] || "an important role",
        onChoose: function () { assignRole(pool); },
      };
    });
    buttons.push({ title: "Back to Glimpses", detail: "watch the histories", isQuiet: true, onChoose: backToGlimpses });
    showChoicePanel("Interventions", "Who will you be?", "Pick a side. You get one of its roles at random.", "", buttons, false, true);
  }
  function assignRole(pool) {
    var poolRoles = rolesOfPool(pool);
    var assignedRole = poolRoles[Math.floor(Math.random() * poolRoles.length)];
    var turningPointYears = interventionData.turningPointYears;
    showChoicePanel("Interventions · " + pool.name, "You are " + assignedRole.roleName,
      "In " + turningPointYears.slice(0, -1).join(", ") + " and " + turningPointYears[turningPointYears.length - 1] + ", choose which way to lean.", "",
      [
        { title: "Begin", isPrimary: true, onChoose: function () { startIntervention(assignedRole, []); } },
        { title: "Draw again", onChoose: function () { assignRole(pool); } },
        { title: "Another side", onChoose: showRolePicker },
      ], false, true);
  }
  // A role's branches (interventions/role-<id>.js) load when the role is first chosen; a packed copy carries them inline.
  function loadInterventionRole(roleSummary, whenLoaded) {
    var loadedRoles = window.interventionRoles || {};
    if (loadedRoles[roleSummary.roleId]) { whenLoaded(Object.assign({}, roleSummary, loadedRoles[roleSummary.roleId])); return; }
    showChoicePanel("Interventions", "Loading " + roleSummary.roleName + "…", "", "", [], false, true);
    var scriptElement = document.createElement("script");
    scriptElement.src = "./interventions/role-" + roleSummary.roleId + ".js";
    scriptElement.onload = function () {
      var branches = (window.interventionRoles || {})[roleSummary.roleId];
      if (branches) whenLoaded(Object.assign({}, roleSummary, branches));
      else showRoleUnavailable(roleSummary);
    };
    scriptElement.onerror = function () { showRoleUnavailable(roleSummary); };
    document.body.appendChild(scriptElement);
  }
  function showRoleUnavailable(roleSummary) {
    showChoicePanel("Interventions", roleSummary.roleName + " is not available", "Its branches (interventions/role-" + roleSummary.roleId + ".js) could not be loaded.", "", [{ title: "Another role", onChoose: showRolePicker }, { title: "Back to Glimpses", onChoose: backToGlimpses }], false, true);
  }
  function startIntervention(roleSummary, chosenIndexes, whenStarted) {
    loadInterventionRole(roleSummary, function (role) {
      beginIntervention(role, chosenIndexes);
      if (whenStarted) whenStarted();
    });
  }
  function beginIntervention(role, chosenIndexes) {
    hideChoicePanel();
    intervention = { role: role, chosenIndexes: chosenIndexes.slice() };
    histories = [];
    rebuildIntervention();
    setBeat(histories[0].start + 0.001);
    play();
  }
  function chooseOption(optionIndex) {
    hideChoicePanel();
    var resumeBeat = currentBeat;
    intervention.chosenIndexes.push(optionIndex);
    rebuildIntervention();
    setBeat(resumeBeat);
    play();
  }
  // At the end of what is built so far: the next turning point's options, or the ending.
  function showInterventionStop() {
    var node = currentInterventionNode();
    var role = intervention.role;
    if (node.turningPoint) {
      var turningPoint = node.turningPoint;
      var turningPointNumber = intervention.chosenIndexes.length + 1;
      var nextYear = interventionData.turningPointYears[turningPointNumber];
      var situation = turningPoint.situation;
      showChoicePanel(
        "Winter " + turningPoint.year + " · turning point " + turningPointNumber + " of " + interventionData.turningPointYears.length,
        role.roleName + ": which way " + (nextYear ? "until " + nextYear : "from now on") + "?",
        "AGI " + Math.round(situation.agiProgress) + " of 100 · AI risk " + Math.round(situation.aiRisk) + " · tension " + Math.round(situation.globalTension) + ".",
        "← Humanity & security · Development →",
        turningPoint.options.map(function (option, optionIndex) {
          return {
            title: optionTitle(option),
            detail: option.description || option.category,
            onChoose: function () { chooseOption(optionIndex); },
          };
        }), false, "turn");
      return;
    }
    var ending = story.endings[node.ending];
    var choiceTexts = [];
    var walker = role.start;
    intervention.chosenIndexes.forEach(function (optionIndex) {
      var option = walker.turningPoint.options[optionIndex];
      choiceTexts.push(walker.turningPoint.year + ": " + optionTitle(option));
      walker = option;
    });
    var otherEndings = Object.keys(role.endingCounts).sort(function (first, second) { return role.endingCounts[second] - role.endingCounts[first]; })
      .map(function (endingKey) { return titleCase(story.endings[endingKey].label); });
    showChoicePanel(
      seasonYearText(node.endYear) + " · the end of your history",
      titleCase(ending.label),
      ending.text + " Your finale: " + ending.finale + ".",
      (choiceTexts.length ? "You chose: " + choiceTexts.join(" · ") + ". " : "") + "Other paths end in " + otherEndings.join(", ") + ".",
      [
        { title: "Choose again", isPrimary: true, onChoose: function () { beginIntervention(role, []); } },
        { title: "Another side", onChoose: showRolePicker },
        { title: "Back to Glimpses", isQuiet: true, onChoose: backToGlimpses },
      ], false, true);
  }
  function backToGlimpses() { location.href = location.pathname; }
  function playbackStartBeat() { return interventionMode && histories.length ? histories[0].start : 0; }

  function start() {
    while (stageElement.lastChild && stageElement.lastChild.nodeName !== "title") stageElement.removeChild(stageElement.lastChild);
    // Arrows normally pass under the words (each label has a paper backing); with ?arrows=over they are drawn on top.
    // Stand-ins for off-screen upstreams stay above the arrows either way, since an arrow starts under its stand-in.
    var arrowLayerNames = ["staticLineage", "staticEdges", "liveEdges"];
    var nodeLayerNames = ["staticBackings", "liveBackings", "staticNodes", "liveNodes"];
    var arrowsOverWords = new URLSearchParams(location.search).get("arrows") === "over";
    ["paper", "axes", "traces", "cursor"].concat(arrowsOverWords ? nodeLayerNames.concat(arrowLayerNames) : arrowLayerNames.concat(nodeLayerNames)).concat(["proxyEdges", "proxyBackings", "proxyNodes", "marks", "yearLabels", "measure"]).forEach(function (layerName) {
      layers[layerName] = createSvgElement("g", { "class": "layer-" + layerName }, stageElement);
    });
    layers.measure.setAttribute("opacity", "0");
    measureLayer = layers.measure;
    drawPaper(layers);
    layoutStaticSheet();
    drawAxes(layers);
    Object.keys(staticRecords).forEach(function (nodeId) { attachHover(staticRecords[nodeId].group, staticRecords[nodeId].node, staticRecords[nodeId].mark); });
    divergenceMark = createSvgElement("g", {}, layers.marks);
    createSvgElement("path", { d: "M-7 -6 L7 -6 L0 3 Z", fill: RED_COLOR }, divergenceMark);
    addText(divergenceMark, "HISTORY DIVERGES HERE", { x: 0, y: -12, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "13", "font-weight": "600", "letter-spacing": "2", fill: RED_COLOR });
    buildHistories();
    buildActs();
    updatePace();
    document.getElementById("masthead-text").textContent = "Futures played by THE LAST DAY OF AIs. The real past to " + (FUTURE_START_YEAR - 1) + ", then simulated futures, each drawn at the years it happened, on one sheet after Alfred H. Barr, Jr.'s 1936 chart.";
    document.getElementById("footnote").textContent = "Above the red " + FUTURE_START_YEAR + " line is the real past: real technologies at the year they first appeared, with who made them, and real events. Below it, every history is a full game from the simulation's engine, one season a turn from the winter of " + FUTURE_START_YEAR + ", with every actor, the player's seat included, played by the game's own bot and no choices scripted. Each history's events sit at the season they happened in that history; when it ends, its path stays as a faint trace." + (HAS_STARTING_STRIP ? " The strip just below the line holds technologies the game gives actors at the start." : "") + " Each history starts from a new seed. The sequence loops.";
    var params = new URLSearchParams(location.search);
    if (params.get("bake") === "cover") { bakeCover(); return; }
    if (params.get("mode") === "interventions") {
      setBeat(0);
      enterInterventions(function () {
        var requestedRole = interventionData.roles.filter(function (role) { return role.roleId === params.get("role"); })[0];
        if (!requestedRole) return;
        startIntervention(requestedRole, (params.get("path") || "").split("").filter(Boolean).map(function (digit) { return Number(digit) - 1; }), function () {
          pause();
          var requestedShare = params.get("at") === null ? 0 : Number(params.get("at"));
          setBeat(playbackStartBeat() + (totalBeats - playbackStartBeat()) * requestedShare);
          if (currentBeat >= totalBeats - 1e-6) showInterventionStop();
        });
      });
      return;
    }
    var requestedPosition = params.get("at");
    if (requestedPosition !== null) { leaveOverview(); setBeat(Number(requestedPosition) * totalBeats); }
    else setBeat(0);
    // ?inquire=<node id> (with ?at=) opens looking around with that node inquired, for screenshots and checks.
    if (requestedPosition !== null && params.get("inquire")) { startInspection(); inquiredNodeId = params.get("inquire"); render(currentBeat); }
    startCover();
    setTimeout(layOutInBackground, 50);
  }

  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  fontsReady.then(start);
})();
