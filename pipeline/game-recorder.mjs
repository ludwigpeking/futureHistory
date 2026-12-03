// Records a game as it is played, one season at a time: the first holder of every technology, the events fired
// (with the technologies that drove them), the protagonist's decisions, regime changes and the world measures.
// Shared by fork-run.mjs (the histories) and run-interventions.mjs (the branching histories of the Interventions mode).

export function allActors(world) {
  return Object.values(world.countries).concat(Object.values(world.corporations), Object.values(world.nonStateActors));
}

export function createRecorder(engine, world) {
  const firstTech = {};
  // Technologies held when the game starts are dated to the year before it.
  for (const actor of allActors(world)) for (const techId of actor.techs) if (!firstTech[techId]) firstTech[techId] = { year: engine.START_YEAR - 1, holder: actor.id };
  return { firstTech: firstTech, events: [], decisions: [], regimeChanges: [], globals: [], seenEventCount: world.stats.eventsFired.length, seenRegimeCount: world.stats.regimeChanges.length };
}

export function recordTurn(engine, eventById, world, recorder, yearOfTurn, performed) {
  if (performed && performed.length) recorder.decisions.push({ year: yearOfTurn, actions: performed });
  const techsAnywhere = new Set();
  for (const actor of allActors(world)) for (const techId of actor.techs) {
    techsAnywhere.add(techId);
    if (!recorder.firstTech[techId]) recorder.firstTech[techId] = { year: yearOfTurn, holder: actor.id };
  }
  for (const fired of world.stats.eventsFired.slice(recorder.seenEventCount)) {
    const gameEvent = eventById[fired.eventId];
    let present;
    if (fired.targetId === 'world') present = techsAnywhere;
    else if (world.countries[fired.targetId]) present = new Set(engine.presentTechsOf(world, fired.targetId));
    else present = new Set(engine.getActor(world, fired.targetId).techs);
    const activeDrivers = gameEvent.drivers.filter(function (driver) { return present.has(driver.tech); })
      .sort(function (first, second) { return second.probability - first.probability; })
      .map(function (driver) { return { tech: driver.tech, probability: driver.probability }; });
    recorder.events.push({ year: yearOfTurn, eventId: fired.eventId, targetId: fired.targetId, scope: gameEvent.scope, category: gameEvent.category, drivers: activeDrivers });
  }
  recorder.seenEventCount = world.stats.eventsFired.length;
  for (const change of world.stats.regimeChanges.slice(recorder.seenRegimeCount)) recorder.regimeChanges.push({ year: yearOfTurn, countryId: change.countryId, from: change.from, to: change.to, cause: change.cause });
  recorder.seenRegimeCount = world.stats.regimeChanges.length;
  recorder.globals.push({ year: yearOfTurn, agiProgress: +world.globals.agiProgress.toFixed(1), aiRisk: +world.globals.aiRisk.toFixed(1), globalTension: +world.globals.globalTension.toFixed(1) });
}
