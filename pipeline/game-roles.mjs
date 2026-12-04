// Every role a player can take in the game, in the order the game's own role picker lists them (main.js):
// the major powers, then every other country, then the companies, then the movements.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

// The Interventions mode assigns the viewer, at random, an important role of the kind they pick. By the game's own data
// at the start: a state is one of the major powers; a non-state actor one of the four movements with the largest
// following (followerEconomy); big tech one of the companies the game classes as AI firms (sector names AI or AGI).
export const INTERVENTION_POOL_NAMES = { state: 'State', nonstate: 'Non-state', bigtech: 'Corporate' };
const NON_STATE_POOL_SIZE = 4;
export async function interventionRolePools(gameDirectory) {
  const loaderModule = await import(pathToFileURL(join(gameDirectory, 'tools', 'loadGameData.mjs')).href);
  const engine = await import(pathToFileURL(join(gameDirectory, 'engine', 'index.js')).href);
  const worldModule = await import(pathToFileURL(join(gameDirectory, 'engine', 'world.js')).href);
  const gameData = loaderModule.loadGameData();
  const world = engine.createGame(gameData, { seed: 1 });
  return {
    state: gameData.countries.filter(function (country) { return country.type === 'major'; }).map(function (country) { return country.id; }),
    nonstate: Object.values(world.nonStateActors)
      .sort(function (first, second) { return worldModule.followerEconomy(world, second) - worldModule.followerEconomy(world, first); })
      .slice(0, NON_STATE_POOL_SIZE).map(function (nonStateActor) { return nonStateActor.id; }),
    bigtech: gameData.corporations.filter(function (corporation) { return /\bAI\b|AGI/.test(corporation.sector || ''); }).map(function (corporation) { return corporation.id; }),
  };
}

export async function playableRoles(gameDirectory) {
  const loaderModule = await import(pathToFileURL(join(gameDirectory, 'tools', 'loadGameData.mjs')).href);
  const gameData = loaderModule.loadGameData();
  const majorCountries = gameData.countries.filter(function (country) { return country.type === 'major'; });
  const otherCountries = gameData.countries.filter(function (country) { return country.type !== 'major'; });
  return majorCountries.concat(otherCountries).map(function (country) { return { id: country.id, name: country.name, type: 'state' }; })
    .concat(gameData.corporations.map(function (corporation) { return { id: corporation.id, name: corporation.name, type: 'corporation' }; }))
    .concat(gameData.nonStateActors.map(function (nonStateActor) { return { id: nonStateActor.id, name: nonStateActor.name, type: 'nsa' }; }));
}
