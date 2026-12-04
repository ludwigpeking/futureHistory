'use strict';
// Builds the portable single-file page from index.html, style.css, story-data.js and app.js, with the Interventions
// mode's branches (interventions-data.js and interventions/role-<id>.js, which the served page loads only when
// needed) inline before app.js, so the packed page needs no other file.
const filesystem = require('node:fs');
const path = require('node:path');

function inlineScript(source) {
  return '<script>\n' + source.replace(/<\/script/gi, '<\\/script') + '\n</script>';
}

const interventionsPath = path.join(__dirname, 'interventions-data.js');
const roleDirectory = path.join(__dirname, 'interventions');
function interventionScripts() {
  if (!filesystem.existsSync(interventionsPath)) return [];
  const roleFiles = filesystem.existsSync(roleDirectory)
    ? filesystem.readdirSync(roleDirectory).filter(function (name) { return /^role-.+\.js$/.test(name); }).sort()
    : [];
  return [inlineScript(filesystem.readFileSync(interventionsPath, 'utf8'))]
    .concat(roleFiles.map(function (name) { return inlineScript(filesystem.readFileSync(path.join(roleDirectory, name), 'utf8')); }));
}

let markup = filesystem.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
markup = markup.replace('<link rel="stylesheet" href="./style.css">', function () {
  return '<style>\n' + filesystem.readFileSync(path.join(__dirname, 'style.css'), 'utf8') + '\n</style>';
});
const coverPath = path.join(__dirname, 'cover.webp');
// The baked cover goes inline once (the preload hint is only for the served page).
markup = markup.replace('<link rel="preload" as="image" href="./cover.webp">\n', '');
if (filesystem.existsSync(coverPath)) {
  const coverDataUrl = 'data:image/webp;base64,' + filesystem.readFileSync(coverPath).toString('base64');
  markup = markup.split('./cover.webp').join(coverDataUrl);
}
markup = markup.replace(/<script src="\.\/([^"]+)"><\/script>/g, function (match, filename) {
  // Already among the Interventions scripts packed before app.js.
  if (filename === 'interventions-data.js' || filename.startsWith('interventions/')) return '';
  const inlined = inlineScript(filesystem.readFileSync(path.join(__dirname, filename), 'utf8'));
  if (filename !== 'app.js') return inlined;
  return interventionScripts().concat([inlined]).join('\n');
});
filesystem.writeFileSync(path.join(__dirname, 'Glimpses_of_This_Century.html'), markup);
console.log('Updated Glimpses_of_This_Century.html from the application sources.');
