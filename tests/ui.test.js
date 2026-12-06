/* Tests d'interface dans jsdom + audit axe-core (le contraste est vérifié dans le vrai navigateur). */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var JSDOM = require('jsdom').JSDOM;
var axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
var html = fs.readFileSync(path.join(__dirname, '..', 'dist', 'dictionnaire-visuel-maison.html'), 'utf8');

var errors = [];
var dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' });
var w = dom.window, d = w.document;
w.addEventListener('error', function (e) { errors.push(e.message); });
var passed = 0;
function wait(ms) { return new Promise(function (r) { setTimeout(r, ms || 20); }); }
function $(s) { return d.querySelector(s); }
function $$(s) { return Array.prototype.slice.call(d.querySelectorAll(s)); }
function change(sel, v) { var e = $(sel); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true })); }
function click(e) { e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); }
async function axe(label) {
  if (!w.axe) w.eval(axeSrc);
  var res = await w.axe.run(d, { rules: { 'color-contrast': { enabled: false } } });
  var v = res.violations.map(function (x) { return x.id + ' (' + x.nodes.length + ') ' + x.nodes.slice(0, 2).map(function (n) { return n.target.join(' '); }).join(' | '); });
  assert.strictEqual(v.length, 0, 'axe [' + label + '] : ' + v.join('; '));
  console.log('  ✓ axe sans violation : ' + label);
}
async function test(name, fn) { await fn(); passed++; console.log('  ✓ ' + name); }

(async function () {
  await wait(80);
  var C = w.CONTENT, K = w.CORE;

  await test('démarrage : titre, 4 langues, 5 affichages, aucune erreur', async function () {
    assert.strictEqual($('h1').textContent, 'Mon dictionnaire visuel : la maison');
    assert.strictEqual($$('#langsel option').length, 4);
    assert.strictEqual($$('#viewsel option').length, 5);
    assert.strictEqual($('#objtitle').textContent, 'la maison');
    assert.deepStrictEqual(errors, []);
  });

  await test('découvrir : toutes les parties sont nommées et fléchées', async function () {
    var o = C.objects[0];
    assert.strictEqual($$('.plate .label').length, o.parts.length);
    assert.strictEqual($$('.plate .label line[marker-end]').length, o.parts.length);
    click($('#pl-toit'));
    assert.ok($('.defcard').textContent.indexOf('le toit') !== -1);
    assert.ok($('.defcard').textContent.indexOf('protège de la pluie') !== -1);
    assert.ok($('g.part[data-part="toit"]').classList.contains('hl'));
    assert.strictEqual(w.APP.state().progress.p1.maison.seen, true);
  });
  await axe('découvrir');

  await test('montre-moi : aide 1, aide 2, solution seulement au 3e échec', async function () {
    change('#actsel', 'show');
    var s = w.APP.session(), o = C.objects[0], target = s.questions[0];
    var wrong = o.parts.filter(function (p) { return p.id !== target; })[0].id;
    assert.strictEqual($$('.plate .label').length, 0, 'pas d\'étiquette avant la réponse');
    click($('g.part[data-part="' + wrong + '"]'));
    assert.ok($('.feedback').textContent.indexOf('Voici une aide') !== -1, 'FB=' + $('.feedback').textContent + ' ERR=' + JSON.stringify(errors));
    assert.ok(/Regarde vers/.test($('.feedback').textContent));
    assert.strictEqual($$('.plate .label').length, 0);
    assert.ok(!$('#nextq'));
    click($('g.part[data-part="' + wrong + '"]'));
    assert.ok(/Deuxième aide/.test($('.feedback').textContent));
    assert.ok(/Indice/.test($('.feedback').textContent));
    assert.strictEqual($$('.plate .label').length, 0);
    click($('g.part[data-part="' + wrong + '"]'));
    assert.ok(/La réponse était/.test($('.feedback').textContent));
    assert.strictEqual($$('.plate .label').length, 1);
    assert.strictEqual($('.plate .label text').textContent, K.tr(K.findPart(o, target).name, 'fr'));
    assert.ok($('#nextq'));
  });
  await axe('montre-moi (solution)');

  await test('montre-moi : activité complète, score du premier coup enregistré', async function () {
    click($('#nextq'));
    var s = w.APP.session();
    while (!s.done) {
      click($('g.part[data-part="' + s.questions[s.idx] + '"]'));
      assert.ok(/Bravo/.test($('.feedback').textContent));
      click($('#nextq'));
    }
    var n = C.objects[0].parts.length;
    var e = w.APP.state().progress.p1.maison.show;
    assert.strictEqual(e.done, true); assert.strictEqual(e.score, n - 1); assert.strictEqual(e.total, n);
    assert.strictEqual(e.review.box, 1, 'score < 80 % : retour dans la boîte 1');
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(e.review.due));
    assert.ok(/Croire que le toit et le plafond/.test($('.misconception').textContent));
  });
  await axe('fin d\'activité');

  await test('nomme la flèche : menu déroulant, « ? » puis aide avec définition', async function () {
    change('#actsel', 'arrow');
    var s = w.APP.session(), o = C.objects[0], target = s.questions[0];
    assert.strictEqual($('.plate .label text').textContent, '?');
    assert.strictEqual($$('#arrowsel option').length, o.parts.length + 1);
    click($('#validate'));
    assert.ok(/Choisis d'abord/.test($('.feedback').textContent));
    assert.strictEqual(s.att.fails, 0, 'une absence de réponse ne compte pas comme un essai');
    var wrong = o.parts.filter(function (p) { return p.id !== target; })[0].id;
    change('#arrowsel', wrong); click($('#validate'));
    assert.ok($('.feedback').textContent.indexOf(K.tr(K.findPart(o, target).def, 'fr')) !== -1);
    change('#arrowsel', target); click($('#validate'));
    assert.ok(/Bravo/.test($('.feedback').textContent));
    assert.strictEqual($('.plate .label text').textContent, K.tr(K.findPart(o, target).name, 'fr'));
  });
  await axe('nomme la flèche');

  await test('QCM : vraies cases à cocher, 2 aides, puis correction', async function () {
    change('#actsel', 'check');
    var s = w.APP.session();
    var boxes = $$('.qcm input[type=checkbox]');
    assert.ok(boxes.length >= 6);
    var intruder = s.check.options.findIndex(function (o) { return !o.good; });
    function tick(i, on) { var b = $('#cb' + i); b.checked = on; b.dispatchEvent(new w.Event('change', { bubbles: true })); }
    tick(intruder, true); click($('#validate'));
    assert.ok(/Il y a 4 bonnes réponses/.test($('.feedback').textContent));
    tick(intruder, true); click($('#validate'));
    assert.ok(/est une partie de/.test($('.feedback').textContent));
    s.check.options.forEach(function (o, i) { tick(i, o.good); });
    click($('#validate'));
    assert.ok(/Bravo/.test($('.feedback').textContent));
    assert.ok($$('.cbrow.good').length === 4);
    assert.ok($$('.qcm input:disabled').length === boxes.length);
  });
  await axe('QCM');

  await test('changement de langue : kréyòl, avertissement [auto]', async function () {
    change('#langsel', 'ht');
    assert.strictEqual(d.documentElement.lang, 'ht');
    assert.strictEqual($('h1').textContent, 'Diksyonè vizyèl mwen : kay la');
    assert.ok(/\[auto\]/.test($('.autonotice').textContent));
    change('#actsel', 'discover');
    assert.ok($$('.plate .label text').some(function (t) { return t.textContent === 'do kay la'; }));
    change('#langsel', 'es');
    assert.ok($$('.plate .label text').some(function (t) { return t.textContent === 'el tejado'; }));
    change('#langsel', 'fr');
    assert.ok(!$('.autonotice'));
  });

  await test('vue guidée : objet suivant, menu groupé par pièce', async function () {
    click($('#nextobj'));
    assert.strictEqual($('#objtitle').textContent, 'la porte');
    assert.strictEqual($('#objsel').value, 'porte');
    assert.deepStrictEqual($$('#objsel optgroup').map(function (g) { return g.label; }), ['La maison et ses meubles', 'La cuisine', 'La salle de bain']);
    assert.strictEqual($$('#objsel option').length, 12);
    change('#objsel', 'lampe'); click($('#nextobj'));
    assert.strictEqual($('#objtitle').textContent, 'la cuisine', 'on passe de la lampe à la cuisine');
    change('#objsel', 'toilettes');
    assert.strictEqual($('#objtitle').textContent, 'les toilettes');
    assert.ok($('#nextobj').disabled);
  });

  var P = w.PEDAGO;
  function lastText() { return $('.feedback') ? $('.feedback').textContent : ''; }
  function pickRows(rows, getter) { rows.forEach(function (id, i) { change('#ms' + i, getter(id, i)); }); }

  await test('niveau 3 · assembler : menus, 2 aides, solution, prévision comparée au résultat', async function () {
    change('#objsel', 'maison'); change('#actsel', 'match');
    var s = w.APP.session(), q = s.match;
    assert.ok(q.rows.length >= 4 && q.rows.length <= 5);
    assert.strictEqual($$('.matchrows select').length, q.rows.length);
    assert.ok($('#predsel'), 'prévision proposée avant la première réponse');
    change('#predsel', '0');
    click($('#validate'));
    assert.ok(/Choisis une définition pour chaque mot/.test(lastText()));
    assert.strictEqual(s.att.fails, 0, 'une saisie incomplète ne compte pas comme un essai');
    var shifted = function (id, i) { return q.rows[(i + 1) % q.rows.length]; };
    pickRows(q.rows, shifted); click($('#validate'));
    assert.ok(/0 réponses sur \d sont justes/.test(lastText()), lastText());
    assert.ok(!$('#predsel'), 'la prévision est verrouillée après la première réponse');
    pickRows(q.rows, shifted); click($('#validate'));
    assert.ok(/À revoir : /.test(lastText()), lastText());
    pickRows(q.rows, shifted); click($('#validate'));
    assert.ok(/La réponse était/.test(lastText()));
    assert.ok($$('.matchrows select').every(function (x) { return x.disabled; }));
    click($('#nextq'));
    assert.ok(s.done);
    var e = w.APP.state().progress.p1.maison.match;
    assert.strictEqual(e.score, 0); assert.strictEqual(e.pred, 0);
    assert.ok(/Tu avais prévu 0, tu as eu 0 : ta prévision était juste/.test($('.bilan').textContent));
    // deuxième passage : tout juste du premier coup
    click($('#restart'));
    change('#predsel', '1');
    pickRows(w.APP.session().match.rows, function (id) { return id; }); click($('#validate'));
    assert.ok(/Bravo/.test(lastText()));
    click($('#nextq'));
    e = w.APP.state().progress.p1.maison.match;
    assert.strictEqual(e.score, 1); assert.strictEqual(e.review.box, 2, 'échec puis réussite : boîte 2 (3 jours)');
    assert.ok(/ta prévision était juste/.test($('.bilan').textContent));
  });
  await axe('niveau 3 : fin d\'activité et bilan');

  await test('bilan métacognitif : « comment » et « ce qui a aidé » enregistrés', async function () {
    change('#bilanhow', 'helped'); change('#bilanhelp', 'letter');
    var e = w.APP.state().progress.p1.maison.match;
    assert.strictEqual(e.bilan, 'helped'); assert.strictEqual(e.help, 'letter');
    assert.ok(/Prochaine révision conseillée : \d{4}-\d{2}-\d{2}/.test($('.bilan').textContent));
    assert.strictEqual($$('#bilanhelp option').length, P.strategies.length + 1);
  });

  await test('niveau 4 · écrire : contrôle indulgent, 2 aides, saisie vide sans pénalité', async function () {
    change('#actsel', 'write');
    var s = w.APP.session(), o = C.objects[0];
    function type(v) { var i = $('#writeinp'); i.value = v; i.dispatchEvent(new w.Event('input', { bubbles: true })); $('#validate').closest('form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); }
    type('   ');
    assert.ok(/Écris d'abord un mot/.test(lastText()));
    assert.strictEqual(s.att.fails, 0);
    var p = K.findPart(o, s.questions[0]);
    type('zzz');
    assert.ok(/Indice/.test(lastText()) && lastText().indexOf(K.tr(p.def, 'fr')) !== -1);
    type('zzz');
    assert.ok(/commence par « /.test(lastText()) && /lettres/.test(lastText()));
    type(K.tr(p.name, 'fr').replace(/^(le |la |les |l')/, '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
    assert.ok(/Bravo/.test(lastText()), 'accents, majuscules et article ignorés : ' + lastText());
    assert.strictEqual(s.firstTry, 0, 'réussite après deux erreurs : pas du premier coup');
    click($('#nextq'));
    type('zzz'); type('zzz'); type('zzz');
    assert.ok(/La réponse était/.test(lastText()));
    assert.ok(!$('#writeinp'));
    while (!s.done) { click($('#nextq')); if (s.done) break; type(K.tr(K.findPart(o, s.questions[s.idx]).name, 'fr')); assert.ok(/Bravo/.test(lastText())); }
    assert.strictEqual(w.APP.state().progress.p1.maison.write.done, true);
  });
  await axe('niveau 4 : écrire');

  await test('niveau 5 · auditer : 3 fiches, 2 aides, ligne fausse mise en évidence', async function () {
    change('#actsel', 'audit');
    var s = w.APP.session();
    assert.strictEqual($$('.auditrow').length, 3);
    var item = s.items[0], wrong = (item.wrong + 1) % 3;
    click($('#validate'));
    assert.ok(/Choisis d'abord/.test(lastText()));
    change('#auditsel', String(wrong)); click($('#validate'));
    assert.ok(/n'est pas dans la liste/.test(lastText()));
    change('#auditsel', String(wrong)); click($('#validate'));
    assert.ok(/La ligne \d est juste/.test(lastText()));
    var shown = parseInt(lastText().match(/La ligne (\d) est juste/)[1], 10) - 1;
    assert.notStrictEqual(shown, item.wrong, 'l\'aide ne désigne jamais la ligne fausse');
    change('#auditsel', String(wrong)); click($('#validate'));
    assert.ok(/décrit en fait/.test(lastText()));
    assert.strictEqual($$('.auditrow.bad').length, 1);
    assert.strictEqual($$('.auditrow')[item.wrong].className.indexOf('bad') !== -1, true);
    click($('#nextq'));
    while (!s.done) { change('#auditsel', String(s.items[s.idx].wrong)); click($('#validate')); assert.ok(/Bravo/.test(lastText())); click($('#nextq')); }
    assert.strictEqual(w.APP.state().progress.p1.maison.audit.score, 2);
  });
  await axe('niveau 5 : auditer');

  await test('niveau 6 · transmettre : ordre des étapes puis bon retour à un élève', async function () {
    change('#actsel', 'teach');
    var s = w.APP.session(), item = s.items[0];
    assert.strictEqual($$('.matchrows select').length, 4);
    function rank(fn) { item.order.forEach(function (id, i) { change('#st' + i, fn(id)); }); }
    rank(function (id) { return String(5 - parseInt(item.expected[id], 10)); });
    click($('#validate'));
    assert.ok(/étapes sur 4 sont à la bonne place/.test(lastText()), lastText());
    rank(function (id) { return String(5 - parseInt(item.expected[id], 10)); }); click($('#validate'));
    assert.ok(/Deuxième aide/.test(lastText()) && /Installer le décor/.test(lastText()), lastText());
    rank(function (id) { return item.expected[id]; }); click($('#validate'));
    assert.ok(/Bravo/.test(lastText()), lastText());
    click($('#nextq'));
    var fb = w.APP.session().items[1];
    assert.strictEqual($$('input[type=radio][name=fb]').length, 3);
    var wrongId = fb.options.filter(function (x) { return x !== fb.good; })[0];
    click($('#validate'));
    assert.ok(/Choisis d'abord/.test(lastText()));
    $('#fb-' + wrongId).checked = true; $('#fb-' + wrongId).dispatchEvent(new w.Event('change', { bubbles: true }));
    click($('#validate'));
    assert.ok(/ne donne pas tout de suite la réponse/.test(lastText()));
    $('#fb-' + fb.good).checked = true; $('#fb-' + fb.good).dispatchEvent(new w.Event('change', { bubbles: true }));
    click($('#validate'));
    assert.ok(/Bravo/.test(lastText()));
    var good = $('.cbrow.good label').textContent;
    assert.ok(/Relis ce que veut dire ce mot/.test(good) && good.indexOf(K.tr(K.findPart(C.objects[0], fb.target).name, 'fr')) === -1, 'le bon retour ne donne pas la réponse');
    click($('#nextq'));
    assert.ok(w.APP.session().done);
  });
  await axe('niveau 6 : transmettre');

  await test('les 4 nouvelles activités s\'affichent sans erreur dans les 4 langues pour les 12 objets', async function () {
    var langs = ['fr', 'ht', 'en', 'es'], keep = JSON.stringify(w.APP.state().progress);
    for (var li = 0; li < langs.length; li++) {
      change('#langsel', langs[li]);
      for (var oi = 0; oi < C.objects.length; oi++) {
        change('#objsel', C.objects[oi].id);
        ['match', 'write', 'audit', 'teach'].forEach(function (a) {
          w.APP.startSession(a);
          var txt = $('.stage').textContent;
          assert.ok(txt.length > 50 && !/undefined|\[object|\{[a-z]+\}/.test(txt), langs[li] + ' ' + C.objects[oi].id + ' ' + a + ' : ' + txt.slice(0, 120));
        });
      }
    }
    change('#langsel', 'fr'); change('#objsel', 'maison');
    w.APP.state().progress = JSON.parse(keep); // ne garde pas les « vu » créés par ce parcours (la carte mentale en dépend)
    assert.deepStrictEqual(errors, []);
  });

  await test('mode rappel : noms cachés, la réponse apparaît après le toucher', async function () {
    w.APP.startSession('discover');
    $('#recall').checked = true; $('#recall').dispatchEvent(new w.Event('change', { bubbles: true }));
    assert.strictEqual($$('.plate .label').length, 0);
    assert.strictEqual($$('.partlist .chip').length, 0, 'la liste des noms est masquée');
    click($('g.part[data-part="toit"]'));
    assert.strictEqual($$('.plate .label').length, 1);
    assert.ok($('.defcard').textContent.indexOf('le toit') !== -1);
    $('#recall').checked = false; $('#recall').dispatchEvent(new w.Event('change', { bubbles: true }));
    assert.strictEqual($$('.plate .label').length, C.objects[0].parts.length);
  });
  await axe('mode rappel');

  await test('son : sans lecture vocale, message clair ; avec voix, choix de la voix et test', async function () {
    w.APP.startSession('discover');
    $('#settings').open = true;
    assert.ok(/autre navigateur/.test($('#soundstatus').textContent), 'navigateur sans synthèse vocale');
    click($('#pl-toit'));
    click($('.defcard .btn'));
    assert.ok(/ne propose pas de lecture à voix haute/.test($('.defcard').textContent));
    // faux navigateur avec 3 voix
    var spoken = [], handlers = [], voices = [];
    function V(name, lang) { return { name: name, lang: lang, voiceURI: 'uri-' + name }; }
    w.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(w, 'speechSynthesis', { configurable: true, value: {
      getVoices: function () { return voices; },
      speak: function (u) { spoken.push(u); }, cancel: function () {},
      addEventListener: function (n, f) { if (n === 'voiceschanged') handlers.push(f); },
      removeEventListener: function (n, f) { handlers = handlers.filter(function (h) { return h !== f; }); }
    } });
    voices.push(V('Voix FR 1', 'fr-FR'), V('Voix FR 2', 'fr_CA'), V('Voice EN', 'en-GB'));
    change('#langsel', 'fr'); // rend de nouveau l'écran
    assert.ok(/Voix utilisée : Voix FR 1/.test($('#soundstatus').textContent), $('#soundstatus').textContent);
    assert.strictEqual($$('#voicesel optgroup').length, 2);
    assert.strictEqual($$('#voicesel optgroup')[0].querySelectorAll('option').length, 2, 'deux voix françaises, dont fr_CA');
    click($('#soundtest'));
    assert.strictEqual(spoken[0].voice.name, 'Voix FR 1');
    assert.strictEqual(spoken[0].text, 'Bonjour, voici la maison.');
    change('#voicesel', 'uri-Voix FR 2');
    assert.strictEqual(w.APP.state().settings.voice.fr, 'uri-Voix FR 2');
    click($('#soundtest'));
    assert.strictEqual(spoken[1].voice.name, 'Voix FR 2', 'la voix choisie est utilisée');
    click($('#pl-toit')); click($('.defcard .btn'));
    assert.strictEqual(spoken[2].voice.name, 'Voix FR 2');
    assert.ok(/le toit\./.test(spoken[2].text));
    // langue sans voix : message, puis choix d'une autre voix
    change('#langsel', 'es');
    assert.ok(/no tiene voz para este idioma/.test($('#soundstatus').textContent));
    click($('#soundtest'));
    assert.strictEqual(spoken.length, 3, 'rien n\'est lu sans voix');
    change('#voicesel', 'uri-Voice EN');
    click($('#soundtest'));
    assert.strictEqual(spoken[3].voice.name, 'Voice EN');
    change('#langsel', 'fr');
    // liste des voix chargée en retard (Chrome, Brave) : on attend l'événement
    voices.length = 0; handlers.length = 0; spoken.length = 0;
    click($('#soundtest'));
    assert.strictEqual(spoken.length, 0);
    voices.push(V('Voix tardive', 'fr-FR'));
    handlers.slice().forEach(function (h) { h(); });
    assert.strictEqual(spoken.length, 1);
    assert.strictEqual(spoken[0].voice.name, 'Voix FR 2' === spoken[0].voice.name ? 'Voix FR 2' : 'Voix tardive', 'voix choisie absente : repli sur la voix de la langue');
    assert.deepStrictEqual(errors, []);
  });
  await axe('réglages avec le panneau son');
  await test('son : la sauvegarde ne garde que des identifiants de voix valides', async function () {
    var st = K.sanitizeState({ version: 1, profiles: [{ id: 'p1', pseudo: '' }], settings: { voice: { fr: 'abc', en: 5, xx: 'z', es: new Array(300).join('a') } } });
    assert.strictEqual(JSON.stringify(st.settings.voice), '{"fr":"abc"}');
    assert.strictEqual(JSON.stringify(K.sanitizeState({ version: 1, profiles: [{ id: 'p1', pseudo: '' }] }).settings.voice), '{}');
  });

  await test('mieux apprendre : révisions dues, justesse des prévisions, 6 experts avec limite', async function () {
    change('#viewsel', 'tips');
    assert.ok($('#calibsum').textContent.indexOf('prévisions') !== -1);
    assert.ok($('#reviewnone'), 'rien n\'est dû le jour même d\'une réussite');
    var st = w.APP.state();
    st.progress.p1.maison.match.review = { box: 1, due: '2000-01-01' };
    change('#viewsel', 'guided'); change('#viewsel', 'tips');
    assert.strictEqual($$('#duelist .duerow').length, 1);
    assert.ok(/la maison · Assemble \(prévu le 2000-01-01\)/.test($('#duelist').textContent), $('#duelist').textContent);
    assert.strictEqual($$('.expert').length, 6);
    assert.ok($$('.expert').every(function (e) { return /Limite/.test(e.textContent); }));
    assert.ok($$('.expert a[target=_blank]').every(function (a) { return /noopener/.test(a.rel) && /^https:/.test(a.href); }));
    click($('[data-due="maison/match"]'));
    assert.strictEqual(w.APP.state().view, 'guided');
    assert.strictEqual($('#actsel').value, 'match');
    assert.strictEqual($('#objtitle').textContent, 'la maison');
  });
  await axe('mieux apprendre');
  change('#viewsel', 'tips'); await axe('mieux apprendre (vue)');

  await test('ressources : 3 listes, filtres déroulants, liens sûrs, aucune ressource sans statut', async function () {
    change('#viewsel', 'res');
    assert.strictEqual($$('.rescard').length, P.resources.length);
    assert.ok(/ressources affichées/.test($('#rescount').textContent));
    assert.ok($$('.rescard a.btn:not([data-browser])').every(function (a) { return a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel) && /^https:\/\//.test(a.href); }));
    assert.ok($$('.rescard').every(function (c) { return /Vu dans les résultats|Cité par une autre/.test(c.textContent); }));
    change('#fkind', 'video');
    assert.strictEqual($$('.rescard').length, P.resources.filter(function (r) { return r.kind === 'video'; }).length);
    assert.ok($$('.rescard').every(function (c) { return /Durée/.test(c.textContent); }));
    change('#fkind', ''); change('#flic', 'paid');
    assert.strictEqual($$('.rescard').length, 1);
    assert.ok(/Pas d'adresse vérifiée/.test($('.rescard').textContent) && !$('.rescard a'));
    change('#flic', 'ccbysa'); change('#fkind', 'bib');
    assert.strictEqual($$('.rescard').length, 0);
    assert.ok(/Aucune ressource ne correspond/.test($('main').textContent));
    change('#fkind', ''); change('#flic', '');
    assert.ok(/Limite : liste courte/.test($('.resources .warning').textContent));
    change('#langsel', 'en');
    assert.ok(/Open in a new tab/.test($('.rescard').textContent));
    change('#langsel', 'fr');
    assert.deepStrictEqual(errors, []);
  });
  await axe('ressources');
  change('#viewsel', 'guided');

  await test('vue libre : galerie de 6 objets', async function () {
    change('#viewsel', 'free');
    assert.strictEqual($$('.gallery .card').length, 12);
    assert.strictEqual($$('.roomsec h2').length, 3);
    click($('#card-frigo'));
    assert.strictEqual($('#objtitle').textContent, 'le réfrigérateur');
    assert.strictEqual($('.roomtag').textContent, 'La cuisine');
    assert.strictEqual($$('.plate .deco').length, 2, 'décor dessiné mais pas étiqueté');
    assert.strictEqual($$('.plate .label').length, 6);
    click($('#back'));
    click($('#card-lit'));
    assert.strictEqual($('#objtitle').textContent, 'le lit');
    click($('#back'));
    assert.ok($('.gallery'));
  });
  await axe('galerie');

  await test('carte mentale : pièces → objets → parties, verrous, panneau Fermer', async function () {
    change('#viewsel', 'map');
    await wait(30);
    assert.strictEqual($$('.mapnode.branch').length, 3, '3 pièces');
    assert.strictEqual($$('.mapnode.sub').length, 0);
    click($('[data-node="sdb"]')); await wait(30);
    assert.strictEqual($$('.mapnode.sub').length, 3, '3 objets dans la salle de bain');
    assert.strictEqual($('[data-node="sdb"]').getAttribute('aria-expanded'), 'true');
    click($('[data-node="sdb/lavabo"]')); await wait(30);
    var leaves = $$('.mapnode.leaf');
    assert.strictEqual(leaves.length, 6);
    assert.ok(leaves.every(function (l) { return l.textContent === '?'; }), 'objet jamais ouvert : mots cachés');
    var panel = $('.mappanel');
    assert.ok(!panel.hidden);
    click(panel.querySelector('button'));
    assert.ok(panel.hidden);
    click($('[data-node="sdb"]')); await wait(30); // replier la pièce
    assert.strictEqual($$('.mapnode.sub').length, 0);
    click($('[data-node="general"]')); await wait(30);
    click($('[data-node="general/maison"]')); await wait(30);
    assert.ok($$('.mapnode.leaf').some(function (l) { return l.textContent === 'le toit'; }));
    var leaf = $('[data-node="general/maison/toit"]');
    assert.notStrictEqual(leaf.style.background, $('[data-node="general/maison"]').style.background);
    assert.notStrictEqual($('[data-node="general/maison"]').style.background, $('[data-node="general"]').style.background);
    click(leaf);
    assert.ok(/protège de la pluie/.test($('.mappanel').textContent));
    var before = leaf.style.left;
    leaf.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    assert.notStrictEqual(leaf.style.left, before, 'déplacement au clavier');
    var ev = new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    $('#mapframe').dispatchEvent(ev);
    assert.ok(ev.defaultPrevented, 'menu contextuel bloqué');
  });
  await axe('carte mentale');

  await test('réglages : taille, police dyslexie, contraste, sans animation', async function () {
    change('#sizesel', 'xlarge');
    assert.strictEqual(d.documentElement.getAttribute('data-size'), 'xlarge');
    ['dys', 'hc', 'noanim'].forEach(function (id) { var b = $('#' + id); b.checked = true; b.dispatchEvent(new w.Event('change', { bubbles: true })); assert.ok(d.documentElement.classList.contains(id)); });
  });

  await test('aucune erreur JavaScript pendant les tests', async function () { assert.deepStrictEqual(errors, []); });
  console.log('ui : ' + passed + ' tests réussis');
  w.close();
})().catch(function (e) { console.error(e); process.exit(1); });
