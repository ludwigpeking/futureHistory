// Every role a player can take in the game, in the order the game's own role picker lists them (main.js):
// the major powers, then every other country, then the companies, then the movements.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

export async function playableRoles(gameDirectory) {
  const loaderModule = await import(pathToFileURL(join(gameDirectory, 'tools', 'loadGameData.mjs')).href);
  const gameData = loaderModule.loadGameData();
  const majorCountries = gameData.countries.filter(function (country) { return country.type === 'major'; });
  const otherCountries = gameData.countries.filter(function (country) { return country.type !== 'major'; });
  return majorCountries.concat(otherCountries).map(function (country) { return { id: country.id, name: country.name, type: 'state' }; })
    .concat(gameData.corporations.map(function (corporation) { return { id: corporation.id, name: corporation.name, type: 'corporation' }; }))
    .concat(gameData.nonStateActors.map(function (nonStateActor) { return { id: nonStateActor.id, name: nonStateActor.name, type: 'nsa' }; }));
}
