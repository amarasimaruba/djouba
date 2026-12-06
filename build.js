/* Construit dist/dictionnaire-visuel-maison.html : un seul fichier autonome, sans ressource externe. */
var fs = require('fs');
var path = require('path');
var checks = require('./src/checks.js');
var pkg = require('./package.json');

var dir = path.join(__dirname, 'src');
function read(f) { return fs.readFileSync(path.join(dir, f), 'utf8'); }
var sources = { 'core.js': read('core.js'), 'content.js': read('content.js'), 'pedagogie.js': read('pedagogie.js'), 'mindmap.js': read('mindmap.js'), 'app.js': read('app.js') };

var errors = checks.run(sources);
if (errors.length) {
  console.error('BUILD ÉCHOUÉ : ' + errors.length + ' erreur(s)');
  errors.forEach(function (e) { console.error(' - ' + e); });
  process.exit(1);
}

function assemble(target) {
  var config = 'var APP_CONFIG = ' + JSON.stringify({ version: pkg.version, module: 'maison', target: target }) + ';';
  var html = read('template.html');
  var parts = { CONFIG: config, CORE: sources['core.js'], CONTENT: sources['content.js'], PEDAGO: sources['pedagogie.js'], MAP: sources['mindmap.js'], APP: sources['app.js'] };
  Object.keys(parts).forEach(function (k) {
    if (html.indexOf('{{' + k + '}}') === -1) { console.error('Emplacement {{' + k + '}} absent du modèle'); process.exit(1); }
    html = html.split('{{' + k + '}}').join(function () { return parts[k]; }());
  });
  if (/\{\{[A-Z]+\}\}/.test(html)) { console.error('Emplacement non remplacé'); process.exit(1); }
  return html;
}
function write(rel, html) {
  var out = path.join(__dirname, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log('OK : ' + rel + ' (' + Math.round(html.length / 1024) + ' Ko)');
}

// 1. Fichier autonome hors ligne (à ouvrir d'un double-clic).
write('dist/dictionnaire-visuel-maison.html', assemble('file'));

// 2. Version pour une page claude.ai (tablette) : la plateforme ajoute elle-même doctype, head et body,
// et son cadre bloque téléchargements et fenêtres prompt/alert ; on garde titre, style et script.
var page = assemble('artifact')
  .replace(/^<!doctype html>\s*<html[^>]*>\s*<head>\s*/i, '')
  .replace(/<meta charset="utf-8">\s*/i, '')
  .replace(/<meta name="viewport"[^>]*>\s*/i, '')
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/i, '')
  .replace(/<title>[^<]*<\/title>/i, '<title>Dictionnaire visuel maison</title>')
  .replace(/<\/head>\s*<body>\s*/i, '')
  .replace(/<\/body>\s*<\/html>\s*$/i, '\n');
if (/<\/?(html|head|body)\b|Content-Security-Policy/i.test(page)) { console.error('Version en ligne : balises de document restantes'); process.exit(1); }
write('dist/en-ligne/dictionnaire-visuel-maison.html', page);
console.log('Contrôles passés.');
