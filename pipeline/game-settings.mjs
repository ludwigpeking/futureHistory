// How the pipeline plays the game, shared by every runner (batch-play, fork-run, run-interventions).
// Every history must end in one of the five futures: Silicon Ascendancy, Corporate Dominion, the Panopticon Peace,
// the Butlerian Accord or the Great Collapse. So:
// - the clock does not run out: games may run to 2125 (the game's own population projections reach that year),
//   instead of stopping in 2085 with no ending;
// - the player's seat is not a finale: when the seat's government falls, the world plays on (the fall stays a regime
//   change in the record) instead of the game ending there. The game ends a player's game on a regime change only while
//   it remembers the seat's original regime (world.player.ideology); the runners clear it after creating the game and
//   after every turn.
export const LAST_SIMULATED_YEAR = 2125;

export function turnsUntilLastSimulatedYear(engine) {
  return (LAST_SIMULATED_YEAR - engine.START_YEAR) * engine.TURNS_PER_YEAR;
}

export function keepWorldGoingWhenSeatFalls(world) {
  if (world.player) world.player.ideology = null;
}
