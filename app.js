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
    var grainPattern = createSvgElement("pattern", { id: "grain", width: "220", height: "220", patternUnits: "userSpaceOnUse" }, definitions);
    createSvgElement("image", { href: paperGrainDataUrl(), width: "220", height: "220" }, grainPattern);
    [["arrow-ink", INK_COLOR], ["arrow-red", RED_COLOR]].forEach(function (markerSpec) {
      var marker = createSvgElement("marker", { id: markerSpec[0], viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "8", markerHeight: "8", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" }, definitions);
      createSvgElement("path", { d: "M0 1.2 L10 5 L0 8.8 Z", fill: markerSpec[1] }, marker);
    });
    var openMarker = createSvgElement("marker", { id: "arrow-open", viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "9", markerHeight: "9", orient: "auto-start-reverse", markerUnits: "userSpaceOnUse" }, definitions);
    createSvgElement("path", { d: "M0.5 0.8 L9.5 5 L0.5 9.2", fill: "none", stroke: INK_COLOR, "stroke-width": "1.4", "stroke-linejoin": "miter" }, openMarker);
    createSvgElement("rect", { x: -4000, y: -4000, width: WORLD_WIDTH + 8000, height: WORLD_HEIGHT + 8000, fill: PAPER_COLOR }, layers.paper);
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
    // The backing hugs the words only, so arrows are covered by text and nothing else.
    var textBoxes = Array.prototype.filter.call(group.querySelectorAll("text"), function (textElement) { return textElement !== group.newTag && textElement.textContent; })
      .map(function (textElement) { return textElement.getBBox(); });
    var textExtents = {
      left: Math.min.apply(null, textBoxes.map(function (box) { return box.x; })) - 5,
      top: Math.min.apply(null, textBoxes.map(function (box) { return box.y; })) - 2,
      right: Math.max.apply(null, textBoxes.map(function (box) { return box.x + box.width; })) + 5,
      bottom: Math.max.apply(null, textBoxes.map(function (box) { return box.y + box.height; })) + 2,
    };
    // Arrows end just above the paper backing, so their tips are never covered by the words.
    extents.inY = Math.min(extents.inY, textExtents.top - 3);
    extents.top = Math.min(extents.top, extents.inY);
    var backing = createSvgElement("g", {}, backingLayer);
    textBoxes.forEach(function (lineBox) {
      createSvgElement("rect", { x: lineBox.x - 3, y: lineBox.y + 1, width: lineBox.width + 6, height: Math.max(1, lineBox.height - 2), rx: "3", fill: PAPER_COLOR }, backing);
    });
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
  function segmentPoint(fromPoint, toPoint, fanOffset, parameter) {
    var handle = Math.max(20, (toPoint.y - fromPoint.y) * 0.45);
    var firstControl = { x: fromPoint.x + fanOffset, y: fromPoint.y + handle };
    var secondControl = { x: toPoint.x, y: toPoint.y - handle };
    var inverse = 1 - parameter;
    return {
      x: inverse * inverse * inverse * fromPoint.x + 3 * inverse * inverse * parameter * firstControl.x + 3 * inverse * parameter * parameter * secondControl.x + parameter * parameter * parameter * toPoint.x,
      y: inverse * inverse * inverse * fromPoint.y + 3 * inverse * inverse * parameter * firstControl.y + 3 * inverse * parameter * parameter * secondControl.y + parameter * parameter * parameter * toPoint.y,
    };
  }
  function firstCollision(waypoints, fanOffset, obstacles) {
    for (var segmentIndex = 0; segmentIndex < waypoints.length - 1; segmentIndex++) {
      var segmentFan = segmentIndex === 0 ? fanOffset : 0;
      for (var sampleIndex = 1; sampleIndex < 28; sampleIndex++) {
        var point = segmentPoint(waypoints[segmentIndex], waypoints[segmentIndex + 1], segmentFan, sampleIndex / 28);
        for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) {
          var box = obstacles[obstacleIndex];
          if (point.x > box.left - 7 && point.x < box.right + 7 && point.y > box.top - 7 && point.y < box.bottom + 7) return { segmentIndex: segmentIndex, box: box };
        }
      }
    }
    return null;
  }
  function collisionCount(waypoints, fanOffset, obstacles) {
    var hitIndexes = {};
    for (var segmentIndex = 0; segmentIndex < waypoints.length - 1; segmentIndex++) {
      for (var sampleIndex = 1; sampleIndex < 20; sampleIndex++) {
        var point = segmentPoint(waypoints[segmentIndex], waypoints[segmentIndex + 1], segmentIndex === 0 ? fanOffset : 0, sampleIndex / 20);
        for (var obstacleIndex = 0; obstacleIndex < obstacles.length; obstacleIndex++) {
          if (hitIndexes[obstacleIndex]) continue;
          var box = obstacles[obstacleIndex];
          if (point.x > box.left - 7 && point.x < box.right + 7 && point.y > box.top - 7 && point.y < box.bottom + 7) hitIndexes[obstacleIndex] = true;
        }
      }
    }
    return Object.keys(hitIndexes).length;
  }
  function routedPath(startPoint, endPoint, fanOffset, obstacles, tailPixels, arrivalDirection) {
    var waypoints = [startPoint, endPoint];
    for (var attempt = 0; attempt < 10; attempt++) {
      var collision = firstCollision(waypoints, fanOffset, obstacles);
      if (!collision) break;
      var fromPoint = waypoints[collision.segmentIndex];
      var toPoint = waypoints[collision.segmentIndex + 1];
      if (toPoint.y - fromPoint.y < 40) break;
      var detourY = Math.min(Math.max((collision.box.top + collision.box.bottom) / 2, fromPoint.y + 20), toPoint.y - 20);
      var leftOption = waypoints.slice(); leftOption.splice(collision.segmentIndex + 1, 0, { x: collision.box.left - 16, y: detourY });
      var rightOption = waypoints.slice(); rightOption.splice(collision.segmentIndex + 1, 0, { x: collision.box.right + 16, y: detourY });
      var middleX = (fromPoint.x + toPoint.x) / 2;
      var leftCost = collisionCount(leftOption, fanOffset, obstacles) * 1000 + Math.abs(collision.box.left - 16 - middleX);
      var rightCost = collisionCount(rightOption, fanOffset, obstacles) * 1000 + Math.abs(collision.box.right + 16 - middleX);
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
        var maximumSideways = Math.sin(MAXIMUM_TOP_ARRIVAL_DEGREES * Math.PI / 180);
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
  var ARROW_TAIL_PIXELS = 14;
  // An arrow from above enters a label through its top, arriving at most this far from straight down;
  // an arrow that comes mostly from the side, level, or from below enters the near side, arriving level.
  var MAXIMUM_TOP_ARRIVAL_DEGREES = 40;
  var TOP_ENTRY_MAXIMUM_SLOPE = 2.2;
  // Routes a set of edges between placed records: one exit point per source fanning apart, spread entry ports per target.
  function routeEdges(edgeList, recordOf, obstacleRecords) {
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
        var entersFromAbove = verticalGap > 12 && Math.abs(endX - startX) <= TOP_ENTRY_MAXIMUM_SLOPE * verticalGap;
        if (entersFromAbove) {
          // The curve arrives in its own direction (kept close to straight down) and a short straight piece in that
          // direction carries the head, so the head lines up with its line and points into the words.
          pathData = routedPath({ x: startX, y: startY }, { x: endX, y: endY }, fanByEdge[edge.id] || 0, obstacles, ARROW_TAIL_PIXELS);
        } else {
          // From the side: into the near side of the words, at their middle, arriving level.
          var targetTextBox = targetRecord.textBox;
          var entersFromLeft = startX < (targetTextBox.left + targetTextBox.right) / 2;
          var sideEndX = entersFromLeft ? targetTextBox.left - 4 : targetTextBox.right + 4;
          var sideEndY = (targetTextBox.top + targetTextBox.bottom) / 2 + (portIndex - (edgesIn.length - 1) / 2) * 5;
          pathData = routedPath({ x: startX, y: startY }, { x: sideEndX, y: sideEndY }, fanByEdge[edge.id] || 0, obstacles, ARROW_TAIL_PIXELS, { x: entersFromLeft ? 1 : -1, y: 0 });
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
      var element = createSvgElement("path", { d: routedEdge.pathData, fill: "none", stroke: INK_COLOR, "stroke-linecap": "round" }, isLineage ? layers.staticLineage : layers.staticEdges);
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

  function buildPrologueSpan() {
    var span = { isPrologue: true, start: 0, steps: [], appear: {}, cues: [] };
    span.steps.push({
      kind: "intro", start: 0, length: 1.4,
      camera: cameraOn(WORLD_WIDTH / 2, (headerTopPixels + PROLOGUE_BOTTOM_PIXELS) / 2, [], WHOLE_WIDTH_VIEW_PIXELS),
      caption: { kicker: "The real past · " + PROLOGUE_FIRST_YEAR + "–" + (FUTURE_START_YEAR - 1), headline: "What has already happened", body: "Real technologies, when and by whom they were first made, and the familiar events they made possible.", meta: "From " + FUTURE_START_YEAR + " every history is simulated by the game's engine." },
    });
    var localBeat = 1.4;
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
        span.cues.push({ beat: localBeat + 0.2, kind: "tech", position: record.x / WORLD_WIDTH });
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
      span.cues.push({ beat: localBeat + 0.45, kind: "event", position: record.x / WORLD_WIDTH });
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
        span.cues.push({ beat: span.appear[techId], kind: "tech", position: staticRecords[techId].x / WORLD_WIDTH });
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
  // take); in the Interventions mode the seat is the viewer's role. An ending's texts name that seat.
  function seatNameOf(iteration) { return iteration.playerSeat ? iteration.playerSeat.name : "the player"; }
  function endingTextsFor(iteration) {
    if (interventionMode) return interventionEnding(iteration.ending);
    var ending = story.endings[iteration.ending];
    if (iteration.ending !== "ousted" || !iteration.playerSeat) return ending;
    return { label: ending.label, finale: ending.finale, text: "The government of " + iteration.playerSeat.name + ", the player's seat in this history, is overthrown before history resolves." };
  }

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
        kicker: "History " + (history.index + 1) + " of " + story.iterations.length + " · player: " + seatNameOf(iteration),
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
          kicker: "History " + (iterationIndex + 1) + " of " + story.iterations.length + " · player: " + seatNameOf(iteration),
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
  function paintCoverLayer(context, history) {
    context.lineCap = "round";
    context.strokeStyle = INK_COLOR;
    history.layout.edges.forEach(function (routedEdge) {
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
      var element = createSvgElement("path", { d: routedEdge.pathData, fill: "none", stroke: isRed ? RED_COLOR : INK_COLOR, "stroke-linecap": "round" }, edgeGroup);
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
  var cursorLine = null;
  var cursorLabel = null;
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
    var keys = ["silicon_ascendancy", "corporate_dominion", "time", "panopticon_peace", "butlerian_accord", "great_collapse", "ousted"];
    var maximum = Math.max.apply(null, keys.map(function (key) { return counts[key] || 0; }).concat([1]));
    var html = '<div class="tally-title">Endings after ' + historyCount + " histor" + (historyCount === 1 ? "y" : "ies") + "</div>";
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
    element.setAttribute("marker-end", progress >= 0.98 ? (edgeRecord.isLineage ? "url(#arrow-open)" : edgeRecord.isRed ? "url(#arrow-red)" : "url(#arrow-ink)") : "");
  }
  // ── Upstreams of the node being told ──────────────────────────────────────
  // While a technology or event emerges, what it comes from is fully visible and glows faintly red:
  // its direct upstreams more clearly, the ones a step further back more faintly.
  var UPSTREAM_GLOW_STRENGTH_BY_DEPTH = { 1: 0.62, 2: 0.3 };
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
  var glowingGroups = [];
  function setGroupGlow(group, glowStrength) {
    var filterText = glowStrength > 0.01 ? "drop-shadow(0 0 2.6px rgba(196, 48, 38, " + glowStrength.toFixed(2) + ")) drop-shadow(0 0 7px rgba(196, 48, 38, " + (glowStrength * 0.45).toFixed(2) + "))" : "";
    if (group.style.filter !== filterText) group.style.filter = filterText;
  }

  // An upstream outside the view gets a temporary stand-in where its arrow enters the view,
  // at the upper end of the visible part of the arrow; it goes when the highlighting is over.
  var PROXY_MARGIN_PIXELS = 18;
  var PROXY_PATH_SAMPLE_COUNT = 80;
  var PROXY_SLIDE_STEP_PIXELS = 20;
  var PROXY_SEARCH_RADIUS_PIXELS = 260;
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
  function proxyPlacementOf(upstreamRecord, edgeRecord, targetRecord, view, obstacleBoxes) {
    var textExtents = upstreamRecord.textExtents;
    var lowestAllowedY = targetRecord.y + targetRecord.extents.top - 12;
    var firstFit = null;
    for (var sampleIndex = 0; sampleIndex <= PROXY_PATH_SAMPLE_COUNT; sampleIndex++) {
      var point = edgeRecord.element.getPointAtLength(edgeRecord.length * sampleIndex / PROXY_PATH_SAMPLE_COUNT);
      if (point.y > lowestAllowedY) break;
      var anchorY = point.y - 4 - textExtents.bottom;
      if (anchorY + textExtents.top < view.y + PROXY_MARGIN_PIXELS) continue;
      if (point.x < view.x + PROXY_MARGIN_PIXELS || point.x > view.x + view.width - PROXY_MARGIN_PIXELS) continue;
      // The words may slide sideways, as long as the arrow still leaves from under them.
      var slideLimitPixels = Math.max(0, Math.min(-textExtents.left, textExtents.right) - 14);
      for (var slideIndex = 0; slideIndex * PROXY_SLIDE_STEP_PIXELS <= 2 * slideLimitPixels; slideIndex++) {
        var slidePixels = (slideIndex % 2 === 0 ? 1 : -1) * Math.ceil(slideIndex / 2) * PROXY_SLIDE_STEP_PIXELS;
        var anchorX = point.x + slidePixels;
        if (anchorX + textExtents.left < view.x + PROXY_MARGIN_PIXELS || anchorX + textExtents.right > view.x + view.width - PROXY_MARGIN_PIXELS) {
          if (slideIndex === 0 && !firstFit) {
            var clampedX = Math.min(Math.max(point.x, view.x + PROXY_MARGIN_PIXELS - textExtents.left), view.x + view.width - PROXY_MARGIN_PIXELS - textExtents.right);
            firstFit = placementAt(clampedX, anchorY, point);
          }
          continue;
        }
        var placement = placementAt(anchorX, anchorY, point);
        if (!firstFit) firstFit = placement;
        if (!isCovering(placement.box)) return placement;
      }
    }
    if (!firstFit) return null;
    // Crowded all along the arrow: the nearest free spot to where the arrow enters the view,
    // joined to the arrow by a short dashed line.
    var entryPoint = firstFit.arrowPoint;
    var nearest = null;
    var nearestDistance = Infinity;
    for (var candidateY = view.y + PROXY_MARGIN_PIXELS - textExtents.top; candidateY <= entryPoint.y + PROXY_SEARCH_RADIUS_PIXELS; candidateY += 12) {
      for (var candidateX = entryPoint.x - PROXY_SEARCH_RADIUS_PIXELS * 1.6; candidateX <= entryPoint.x + PROXY_SEARCH_RADIUS_PIXELS * 1.6; candidateX += 20) {
        if (candidateX + textExtents.left < view.x + PROXY_MARGIN_PIXELS || candidateX + textExtents.right > view.x + view.width - PROXY_MARGIN_PIXELS) continue;
        if (candidateY + textExtents.bottom > lowestAllowedY) continue;
        var distance = Math.hypot(candidateX - entryPoint.x, (candidateY + textExtents.bottom - entryPoint.y) * 1.5);
        if (distance >= nearestDistance || distance > PROXY_SEARCH_RADIUS_PIXELS * 2) continue;
        var candidate = placementAt(candidateX, candidateY, entryPoint);
        if (isCovering(candidate.box)) continue;
        nearest = candidate;
        nearestDistance = distance;
      }
    }
    if (nearest) nearest.needsConnector = true;
    return nearest || firstFit;
    function placementAt(placementX, placementY, arrowPoint) {
      return { x: placementX, y: placementY, arrowPoint: { x: arrowPoint.x, y: arrowPoint.y }, box: { left: placementX + textExtents.left, right: placementX + textExtents.right, top: placementY + textExtents.top, bottom: placementY + textExtents.bottom } };
    }
    function isCovering(box) {
      return obstacleBoxes.some(function (obstacleBox) { return boxesOverlap(box, obstacleBox, 6); });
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
      group.backing = backing;
      proxy = activeProxies[proxyKey] = { group: group, box: placement.box, connector: null };
      if (placement.needsConnector) {
        var connectorStartX = Math.min(Math.max(placement.arrowPoint.x, placement.box.left + 10), placement.box.right - 10);
        var connectorStartY = placement.arrowPoint.y > placement.box.bottom ? placement.box.bottom + 2 : placement.box.top - 2;
        proxy.connector = createSvgElement("path", {
          d: "M" + connectorStartX.toFixed(1) + " " + connectorStartY.toFixed(1) + " L" + placement.arrowPoint.x.toFixed(1) + " " + placement.arrowPoint.y.toFixed(1),
          fill: "none", stroke: RED_COLOR, "stroke-width": "1.2", "stroke-dasharray": "3 4",
        }, layers.proxyEdges);
      }
      var transform = "translate(" + placement.x.toFixed(1) + " " + placement.y.toFixed(1) + ")";
      group.setAttribute("transform", transform);
      backing.setAttribute("transform", transform);
    }
    proxy.group.setAttribute("opacity", opacity.toFixed(3));
    proxy.group.backing.setAttribute("opacity", opacity.toFixed(3));
    if (proxy.connector) proxy.connector.setAttribute("opacity", (0.8 * opacity).toFixed(3));
    setGroupGlow(proxy.group, UPSTREAM_GLOW_STRENGTH_BY_DEPTH[1] * opacity);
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

  // The year stamp's place on the cursor line: at the right end of the view, or the nearest spot to its left where it
  // covers no words (the stamp's right edge is returned).
  var STAMP_HEIGHT_PIXELS = 22;
  function freeStampRightX(stampWidth, cursorY, camera, historyIndex) {
    var stampTop = cursorY - 9 - STAMP_HEIGHT_PIXELS + 4;
    var stampBottom = cursorY - 9 + 5;
    var drawnRecords = historyIndex >= 0 && drawnHistories[historyIndex] ? drawnHistories[historyIndex].records : {};
    var nearbyBoxes = Object.keys(staticRecords).map(function (nodeId) { return staticRecords[nodeId]; })
      .concat(Object.keys(drawnRecords).map(function (nodeId) { return drawnRecords[nodeId]; }))
      .filter(function (record) { return (record.textBox || record.textExtents) && record.group && record.group.style.display !== "none"; })
      .map(textBoxOf)
      .filter(function (box) { return box.bottom > stampTop && box.top < stampBottom; });
    var rightmostX = Math.min(WORLD_WIDTH - 80, camera.x + camera.width - 30);
    var leftmostX = camera.x + stampWidth + 40;
    for (var candidateRightX = rightmostX; candidateRightX >= leftmostX; candidateRightX -= 12) {
      var candidateLeftX = candidateRightX - stampWidth;
      var isFree = nearbyBoxes.every(function (box) { return box.right < candidateLeftX - 8 || box.left > candidateRightX + 8; });
      if (isFree) return candidateRightX;
    }
    return rightmostX;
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
        edgeRecord.element.setAttribute("marker-end", edgeRecord.isLineage ? "url(#arrow-open)" : "url(#arrow-ink)");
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

    // Upstreams of the node being told: visible, with a faint red glow that fades in as it emerges.
    var nowGlowing = [];
    var tellsNode = !overviewMode && step && (step.kind === "tech" || step.kind === "event" || step.kind === "ending") && step.relatedIds && step.relatedIds.length;
    if (tellsNode) {
      var upstreamDepths = upstreamDepthsOf(step, isPrologue ? prologueParentIdsById : parentIdsOfHistory(history));
      var glowFadeIn = Math.min(1, Math.max(0, (localBeat - step.start) / 0.35));
      Object.keys(upstreamDepths).forEach(function (nodeId) {
        var upstreamRecord = staticRecords[nodeId] || (history && drawnHistories[historyIndex] && drawnHistories[historyIndex].records[nodeId]);
        if (!upstreamRecord) return;
        var depth = upstreamDepths[nodeId];
        var minimumOpacity = depth === 1 ? 1 : 0.9;
        if (Number(upstreamRecord.group.getAttribute("opacity") || 0) < minimumOpacity || upstreamRecord.group.style.display === "none") setGroupOpacity(upstreamRecord.group, minimumOpacity);
        setGroupGlow(upstreamRecord.group, UPSTREAM_GLOW_STRENGTH_BY_DEPTH[depth] * glowFadeIn);
        nowGlowing.push(upstreamRecord.group);
        // A direct upstream outside the view the camera settles on gets a stand-in at the top of its arrow.
        if (depth !== 1) return;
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
        showProxy(proxyKey, upstreamRecord, placement, Math.min(glowFadeIn, cameraTravelFraction));
      });
    }
    removeUnwantedProxies();
    glowingGroups.forEach(function (group) { if (nowGlowing.indexOf(group) < 0) setGroupGlow(group, 0); });
    glowingGroups = nowGlowing;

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
    cursorLine.style.display = cursorY !== null ? "" : "none";
    cursorLabel.style.display = cursorY !== null ? "" : "none";
    if (cursorY !== null) {
      cursorLine.setAttribute("x1", 70); cursorLine.setAttribute("x2", WORLD_WIDTH - 70);
      cursorLine.setAttribute("y1", cursorY); cursorLine.setAttribute("y2", cursorY);
      cursorLabel.textContent = String(cursorYear);
      cursorLabel.setAttribute("y", (cursorY - 9).toFixed(1));
      cursorLabel.setAttribute("x", "0");
      var stampWidth = cursorLabel.getComputedTextLength();
      cursorLabel.setAttribute("x", freeStampRightX(stampWidth, cursorY, camera, historyIndex).toFixed(1));
    }

    if (overviewMode) {
      renderTally(endingCountsBefore[endingCountsBefore.length - 1], null, histories.length);
      setCaption("overview", { kicker: "Futures charted after Alfred H. Barr, Jr., 1936", headline: "The real past, " + histories.length + " futures", body: "At the top, what has already happened: real technologies and the events they made possible. From " + FUTURE_START_YEAR + ", " + histories.length + " futures played by the game's engine, each drawn at the years it happened. Here they are all overlaid as faint traces.", meta: "Press Play to watch the past, then each future unfold in turn." });
      document.getElementById("clock").textContent = "All " + histories.length + " histories";
    } else if (isPrologue) {
      renderTally({}, null, 0);
      setCaption("prologue:" + stepIndex, step.caption);
      document.getElementById("clock").textContent = cursorYear !== null ? String(cursorYear) : "The real past";
    } else if (interventionMode) {
      var role = intervention.role;
      renderTally(endingReached ? role.endingCounts : {}, endingReached ? history.iteration.ending : null, endingReached ? role.branchCount : 0);
      setCaption("intervention:" + intervention.chosenIndexes.join("") + ":" + stepIndex, step.caption);
      document.getElementById("clock").textContent = cursorYear !== null ? String(cursorYear) : role.roleName;
    } else {
      var liveCounts = Object.assign({}, endingCountsBefore[historyIndex]);
      if (endingReached) liveCounts[history.iteration.ending] = (liveCounts[history.iteration.ending] || 0) + 1;
      renderTally(liveCounts, endingReached ? history.iteration.ending : null, historyIndex + (endingReached ? 1 : 0));
      setCaption(historyIndex + ":" + stepIndex, step.caption);
      document.getElementById("clock").textContent = cursorYear !== null ? String(cursorYear) : "History " + (historyIndex + 1) + " / " + histories.length;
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
      if (cue.kind === "tech") window.HistorySound.technology(cue.position, delaySeconds);
      else if (cue.kind === "event") window.HistorySound.event(cue.position, { isNew: cue.isNew, isDivergence: cue.isDivergence }, delaySeconds);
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
    if (window.HistorySound) window.HistorySound.unlock();
    leaveOverview();
    isPlaying = true;
    lastFrameStamp = null;
    playButton.textContent = "Pause";
    requestAnimationFrame(frame);
  }
  function pause() { isPlaying = false; playButton.textContent = "Play"; }

  // ── The grand timeline ─────────────────────────────────────────────────────
  // The parts of the loop as buttons (or ← →), and one line for the whole loop: click or drag it to move.
  // In the Glimpses the parts are the real past, the one future told in full, the one told by its turning points,
  // and the landscape of broad sweeps; in the Interventions mode, the start and each turning point passed.
  var actsElement = document.getElementById("acts");
  var timelineBar = document.getElementById("timeline-bar");
  var timelineFill = document.getElementById("timeline-fill");
  var timelineThumb = document.getElementById("timeline-thumb");
  var acts = [];
  function glimpsesActs() {
    var parts = [{ name: "The real past", start: 0 }];
    if (histories[0]) parts.push({ name: "One future", start: histories[0].start });
    if (histories[1]) parts.push({ name: "Turning points", start: histories[1].start });
    if (histories[2]) parts.push({ name: "The landscape", start: histories[2].start });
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

  // Panels float over the sheet; one button (or H) shows or hides them all. The choice is remembered per viewer.
  var panelToggle = document.getElementById("ui-toggle");
  function setPanelsHidden(hidden) {
    document.body.classList.toggle("ui-hidden", hidden);
    panelToggle.textContent = hidden ? "Show panels" : "Hide panels";
    panelToggle.setAttribute("aria-expanded", hidden ? "false" : "true");
    try { localStorage.setItem("history-pathways-panels-hidden", hidden ? "1" : "0"); } catch (storageError) { /* storage unavailable: the choice lasts this visit only */ }
  }
  panelToggle.addEventListener("click", function () { setPanelsHidden(!document.body.classList.contains("ui-hidden")); });
  // Panels start hidden unless this viewer chose to show them last time.
  var storedPanelsChoice = null;
  try { storedPanelsChoice = localStorage.getItem("history-pathways-panels-hidden"); } catch (storageError) { /* default: panels hidden */ }
  setPanelsHidden(storedPanelsChoice !== "0");
  // ?panels=shown opens with the panels shown; ?panels=hidden forces them off.
  var panelsParameter = new URLSearchParams(location.search).get("panels");
  if (panelsParameter === "hidden" || panelsParameter === "shown") setPanelsHidden(panelsParameter === "hidden");
  window.addEventListener("resize", function () {
    stageAspect = stageElement.clientHeight / Math.max(1, stageElement.clientWidth);
    if (totalBeats) render(currentBeat);
    if (overviewMode && totalBeats) resetCover();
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
  document.addEventListener("keydown", function (keyEvent) {
    var plainKey = !keyEvent.ctrlKey && !keyEvent.metaKey && !keyEvent.altKey && keyEvent.target.tagName !== "INPUT";
    if (keyEvent.code === "Space" && keyEvent.target === document.body) { keyEvent.preventDefault(); if (isPlaying) pause(); else play(); }
    if (keyEvent.code === "KeyM" && plainKey) setSoundEnabled(!window.HistorySound.isEnabled());
    if (keyEvent.code === "KeyH" && plainKey) setPanelsHidden(!document.body.classList.contains("ui-hidden"));
    if ((keyEvent.code === "ArrowLeft" || keyEvent.code === "ArrowRight") && plainKey && choicePanel.hidden) jumpToAct(currentActIndex() + (keyEvent.code === "ArrowRight" ? 1 : -1));
  });

  // Hovering a name while paused explains it.
  function attachHover(group, node, mark) {
    group.style.cursor = "help";
    group.addEventListener("mouseenter", function () {
      if (isPlaying) return;
      var kindName = node.kind === "tech" ? "Technology" : node.kind === "ending" ? "Ending" : "Event";
      var isReal = !!prologueNodeById[node.id];
      var lineageText = "";
      if (node.kind === "tech") {
        var buildsOn = lineageEdges.concat(prologue.edges.filter(function (edge) { return edge.kind === "lineage"; })).filter(function (edge) { return edge.to === node.id; })
          .map(function (edge) { var parent = prologueNodeById[edge.from] || nodeById[edge.from]; return parent ? titleCase(plainLabel(parent)) : ""; }).filter(Boolean);
        if (buildsOn.length) lineageText = "Builds on " + buildsOn.join(", ") + ". ";
      }
      setCaption("hover:" + node.id, {
        kicker: (isReal ? "The real past · " : "") + kindName + (mark && mark.when ? " · " + mark.when : ""),
        headline: plainLabel(node), body: node.note || "",
        meta: lineageText + (isReal ? "" : (node.detail || "") + (node.uses ? " Part of " + node.uses + " of " + histories.length + " simulated histories." : "")),
      });
    });
    group.addEventListener("mouseleave", function () { lastCaptionKey = null; render(currentBeat); });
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
  var ROLE_TYPE_NAMES = { state: "States", corporation: "Companies", nsa: "Movements" };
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
  function optionTitle(option) { return option.label + (option.targetName ? " → " + option.targetName : ""); }

  function showChoicePanel(kicker, headline, body, meta, buttons, isCompact) {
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
    var firstButton = optionsElement.querySelector("button");
    if (firstButton) firstButton.focus({ preventScroll: true });
  }
  function hideChoicePanel() { choicePanel.hidden = true; }

  function enterInterventions(whenReady) {
    if (!interventionData) {
      pause();
      leaveOverview();
      showChoicePanel("Interventions", "Loading the branches…", "The histories your choices can lead to are loading.", "", []);
      loadInterventionData(function () {
        if (interventionData) enterInterventions(whenReady);
        else showChoicePanel("Interventions", "Not available", "The branching histories (interventions-data.js) could not be loaded.", "Build them with pipeline/run-interventions.mjs, then build-iterations.mjs.", [{ title: "Back to Glimpses", onChoose: backToGlimpses }]);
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
  function showRolePicker() {
    pause();
    var buttons = [];
    ["state", "corporation", "nsa"].forEach(function (roleType) {
      var rolesOfType = interventionData.roles.filter(function (role) { return role.roleType === roleType; });
      if (!rolesOfType.length) return;
      buttons.push({ group: ROLE_TYPE_NAMES[roleType] || roleType });
      rolesOfType.forEach(function (role) {
        buttons.push({ title: role.roleName, detail: role.branchCount + " paths · " + Object.keys(role.endingCounts).length + " endings", onChoose: function () { startIntervention(role, []); } });
      });
    });
    buttons.push({ group: "Or" });
    buttons.push({ title: "Back to Glimpses", detail: "the " + GLIMPSES_HISTORY_COUNT + " histories, one after another", onChoose: backToGlimpses });
    showChoicePanel("Interventions", "Choose a role",
      "Every role the game lets a player take: " + interventionData.roles.length + " countries, companies and movements. From the winter of " + FUTURE_START_YEAR + " the game's engine plays every actor; at " + interventionData.turningPointYears.join(", ") + " you choose what your role puts first, and history goes where the game takes it.",
      "Every option was played out in advance by the game's engine, so each choice leads to a real simulated outcome.", buttons, true);
  }
  // A role's branches (interventions/role-<id>.js) load when the role is first chosen; a packed copy carries them inline.
  function loadInterventionRole(roleSummary, whenLoaded) {
    var loadedRoles = window.interventionRoles || {};
    if (loadedRoles[roleSummary.roleId]) { whenLoaded(Object.assign({}, roleSummary, loadedRoles[roleSummary.roleId])); return; }
    showChoicePanel("Interventions", "Loading " + roleSummary.roleName + "…", "The " + roleSummary.branchCount + " paths open to this role are loading.", "", []);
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
    showChoicePanel("Interventions", roleSummary.roleName + " is not available", "Its branches (interventions/role-" + roleSummary.roleId + ".js) could not be loaded.", "", [{ title: "Another role", onChoose: showRolePicker }, { title: "Back to Glimpses", onChoose: backToGlimpses }]);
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
        role.roleName + ": what comes first " + (nextYear ? "until " + nextYear : "from now on") + "?",
        "AGI progress " + Math.round(situation.agiProgress) + " of 100 · AI risk " + Math.round(situation.aiRisk) + " · global tension " + Math.round(situation.globalTension) + (situation.regime ? " · your regime: " + ({ alib: "anarcho-liberal" }[situation.regime] || situation.regime) : "") + ".",
        "Three of the actions the game offers " + role.roleName + " now, from different fields. Your choice comes first whenever your role acts (once a year); the game plays the rest of your turn.",
        turningPoint.options.map(function (option, optionIndex) {
          return {
            title: optionTitle(option),
            detail: option.category.charAt(0).toUpperCase() + option.category.slice(1) + (option.description ? " · " + option.description : ""),
            onChoose: function () { chooseOption(optionIndex); },
          };
        }));
      return;
    }
    var ending = interventionEnding(node.ending);
    var choiceTexts = [];
    var walker = role.start;
    intervention.chosenIndexes.forEach(function (optionIndex) {
      var option = walker.turningPoint.options[optionIndex];
      choiceTexts.push(walker.turningPoint.year + ": " + optionTitle(option));
      walker = option;
    });
    var otherEndings = Object.keys(role.endingCounts).sort(function (first, second) { return role.endingCounts[second] - role.endingCounts[first]; })
      .map(function (endingKey) { return role.endingCounts[endingKey] + " " + titleCase(story.endings[endingKey].label); });
    showChoicePanel(
      seasonYearText(node.endYear) + " · the end of your history",
      titleCase(ending.label),
      ending.text + " Your finale: " + ending.finale + ".",
      (choiceTexts.length ? "Your priorities: " + choiceTexts.join("; ") + ". " : "") + "The " + role.branchCount + " paths open to " + role.roleName + " end in: " + otherEndings.join(", ") + ".",
      [
        { title: "Choose again", detail: role.roleName + ", from " + FUTURE_START_YEAR, isPrimary: true, onChoose: function () { beginIntervention(role, []); } },
        { title: "Another role", detail: interventionData.roles.length + " roles", onChoose: showRolePicker },
        { title: "Back to Glimpses", detail: "the " + GLIMPSES_HISTORY_COUNT + " histories", onChoose: backToGlimpses },
      ]);
  }
  function backToGlimpses() { location.href = location.pathname; }
  // In the Interventions mode the seat is the viewer's role, which may be a company or a movement.
  function interventionEnding(endingKey) {
    var ending = story.endings[endingKey];
    if (endingKey !== "ousted") return ending;
    var roleType = intervention.role.roleType;
    return {
      label: roleType === "state" ? ending.label : "Your Role Is Ousted",
      text: (roleType === "state" ? "Your government (" + intervention.role.roleName + ") is overthrown before history resolves." : intervention.role.roleName) + (roleType === "state" ? "" : roleType === "corporation" ? " is broken up or taken over before history resolves." : " is crushed or disbanded before history resolves."),
      finale: ending.finale,
    };
  }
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
    cursorLine = createSvgElement("line", { stroke: RED_COLOR, "stroke-width": "1.6", opacity: "0.55" }, layers.cursor);
    // Year labels sit above every node, on a paper halo, so text never hides them.
    cursorLabel = addText(layers.yearLabels, "", { "text-anchor": "end", "font-family": FONT_FAMILY, "font-size": "20", "font-weight": "600", fill: RED_COLOR, "letter-spacing": "1.5" });
    cursorLabel.setAttribute("stroke-width", "4");
    divergenceMark = createSvgElement("g", {}, layers.marks);
    createSvgElement("path", { d: "M-7 -6 L7 -6 L0 3 Z", fill: RED_COLOR }, divergenceMark);
    addText(divergenceMark, "HISTORY DIVERGES HERE", { x: 0, y: -12, "text-anchor": "middle", "font-family": FONT_FAMILY, "font-size": "13", "font-weight": "600", "letter-spacing": "2", fill: RED_COLOR });
    buildHistories();
    buildActs();
    updatePace();
    document.getElementById("masthead-text").textContent = "Futures played by THE LAST DAY OF AIs. The real past to " + (FUTURE_START_YEAR - 1) + ", then " + story.iterations.length + " simulated futures, each drawn at the years it happened, on one sheet after Alfred H. Barr, Jr.'s 1936 chart.";
    document.getElementById("footnote").textContent = "Above the red " + FUTURE_START_YEAR + " line is the real past: real technologies at the year they first appeared, with who made them, and real events. Below it, every history is a full game from the simulation's engine, one season a turn from the winter of " + FUTURE_START_YEAR + ", with every actor, the player's seat included, played by the game's own bot and no choices scripted. Each history's events sit at the season they happened in that history; when it ends, its path stays as a faint trace." + (HAS_STARTING_STRIP ? " The strip just below the line holds technologies the game gives actors at the start." : "") + " Each history starts from a new seed. The sequence loops.";
    var params = new URLSearchParams(location.search);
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
    resetCover();
    setTimeout(layOutInBackground, 50);
  }

  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  fontsReady.then(start);
})();
