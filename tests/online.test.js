/* Version en ligne (page claude.ai pour la tablette) et création de profil sans prompt(). */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var JSDOM = require('jsdom').JSDOM;
var body = fs.readFileSync(path.join(__dirname, '..', 'dist', 'en-ligne', 'dictionnaire-visuel-maison.html'), 'utf8');
// la plateforme ajoute le squelette du document : on l'imite
var html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' + body + '</body></html>';
var errors = [];
var dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' });
var w = dom.window, d = w.document;
w.addEventListener('error', function (e) { errors.push(e.message); });
w.prompt = function () { throw new Error('prompt() appelé'); };
w.alert = function () { throw new Error('alert() appelé'); };
function $(s) { return d.querySelector(s); }
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
var passed = 0;
function ok(name) { passed++; console.log('  ✓ ' + name); }

(async function () {
  await wait(80);
  assert.strictEqual(d.title, 'Mon dictionnaire visuel : la maison');
  assert.ok(!/Content-Security-Policy/.test(body));
  assert.ok($('#objtitle'));
  ok('la page démarre dans le squelette de la plateforme');

  $('#datapanel').open = true;
  assert.ok(!$('#expzip') && !$('#expcsv'), 'boutons de téléchargement masqués');
  assert.ok($('#impzip'), 'restauration toujours disponible');
  assert.ok(/téléchargements sont bloqués/.test($('#datapanel').textContent));
  ok('téléchargements masqués avec une explication, restauration gardée');

  var sel = $('#profsel');
  sel.value = '__new'; sel.dispatchEvent(new w.Event('change', { bubbles: true }));
  assert.ok($('#newprofile'), 'formulaire de profil affiché');
  $('#newprofile').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(/pseudonyme/.test($('#newprofile').textContent), 'pseudo vide refusé');
  $('#pseudo').value = 'Tablette CM1';
  $('#newprofile').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  assert.ok(!$('#newprofile'));
  assert.strictEqual($('#profsel').selectedOptions[0].textContent, 'Tablette CM1');
  assert.strictEqual(w.APP.state().profiles.length, 2);
  ok('nouveau profil créé par un champ dans la page (sans prompt)');

  assert.deepStrictEqual(errors, []);
  console.log('en ligne : ' + passed + ' tests réussis');
  w.close();
})().catch(function (e) { console.error(e); process.exit(1); });
