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

// 1 bis. Version web (hébergement statique, installable sur la tablette, fonctionne ensuite sans Internet).
// Même page, avec manifeste, icône et service worker ; la CSP autorise seulement les fichiers du même site.
var webDir = path.join(__dirname, 'src', 'web');
var webHtml = assemble('web')
  .replace(/<meta http-equiv="Content-Security-Policy" content="[^"]*">/, '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src \'self\' data: blob:; manifest-src \'self\'; worker-src \'self\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">')
  .replace('</head>', '<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon.svg" type="image/svg+xml">\n<link rel="apple-touch-icon" href="icon-192.png">\n<meta name="theme-color" content="#121418">\n</head>');
if (webHtml.indexOf('manifest-src') === -1 || webHtml.indexOf('rel="manifest"') === -1) { console.error('Version web : CSP ou manifeste non insérés'); process.exit(1); }
write('dist/web/index.html', webHtml);
fs.writeFileSync(path.join(__dirname, 'dist/web/sw.js'), fs.readFileSync(path.join(webDir, 'sw.js'), 'utf8').replace('__VERSION__', pkg.version));
['manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'].forEach(function (f) { fs.copyFileSync(path.join(webDir, f), path.join(__dirname, 'dist/web', f)); });
console.log('OK : dist/web/ (index.html, manifeste, service worker, icônes)');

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
