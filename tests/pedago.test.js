/* Tests du noyau pédagogique : niveaux 3 à 6, révision espacée, étalonnage, ressources, contrôles du build. */
var assert = require('assert');
var K = require('../src/core.js');
var C = require('../src/content.js');
var P = require('../src/pedagogie.js');
var passed = 0;
function test(name, fn) { fn(); passed++; console.log('  ✓ ' + name); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }

test('le contrôle pédagogique ne signale rien sur le contenu livré', function () {
  assert.deepStrictEqual(K.lintPedago(P, C), []);
});
test('6 niveaux, chaque activité notée appartient à un seul niveau', function () {
  assert.strictEqual(P.levels.length, 6);
  var acts = [].concat.apply([], P.levels.map(function (l) { return l.acts; }));
  assert.deepStrictEqual(acts.slice().sort(), K.GRADED.slice().sort());
  assert.deepStrictEqual(C.activities.slice(1).sort(), K.GRADED.slice().sort());
});
test('écrire : comparaison indulgente (accents, majuscules, article, espaces)', function () {
  assert.strictEqual(K.validate.typed('  POIGNEE ', 'la poignée', 'fr'), true);
  assert.strictEqual(K.validate.typed('la poignee', 'la poignée', 'fr'), true);
  assert.strictEqual(K.validate.typed('l’évier', 'l\'évier', 'fr'), true);
  assert.strictEqual(K.validate.typed('serrure', 'la poignée', 'fr'), false);
  assert.strictEqual(K.validate.typed('', 'la poignée', 'fr'), false);
  assert.strictEqual(K.validate.typed('rezevwa', 'rezèvwa a', 'ht'), true);
  assert.strictEqual(K.validate.typed('the lid', 'the lid', 'en'), true);
  assert.strictEqual(K.validate.typed('colchon', 'el colchón', 'es'), true);
});
test('écrire : chaque nom de chaque langue est accepté, aucun autre nom de l\'objet ne l\'est', function () {
  C.objects.forEach(function (o) {
    K.LANG_IDS.forEach(function (l) {
      o.parts.forEach(function (p) {
        assert.ok(K.validate.typed(K.tr(p.name, l), K.tr(p.name, l), l), o.id + '.' + p.id + ' ' + l);
        o.parts.forEach(function (q) {
          if (q.id !== p.id) assert.ok(!K.validate.typed(K.tr(q.name, l), K.tr(p.name, l), l), o.id + ' ' + l + ' : ' + K.tr(q.name, l) + ' accepté pour ' + K.tr(p.name, l));
        });
      });
    });
  });
});
test('assembler : comptage des lignes justes et fausses', function () {
  var r = K.matchResult({ a: 'a', b: 'x', c: '' }, { a: 'a', b: 'b', c: 'c' });
  assert.strictEqual(r.right, 1); assert.strictEqual(r.total, 3); assert.deepStrictEqual(r.wrong, ['b', 'c']); assert.strictEqual(r.ok, false);
  assert.strictEqual(K.matchResult({ a: 'a' }, { a: 'a' }).ok, true);
});
test('assembler : 4 à 5 lignes, options = lignes, pour tous les objets', function () {
  C.objects.forEach(function (o) {
    for (var s = 1; s < 20; s++) {
      var q = K.buildMatchQuestion(o, K.rng(s));
      assert.ok(q.rows.length >= 4 && q.rows.length <= 5, o.id);
      assert.deepStrictEqual(q.options.slice().sort(), q.rows.slice().sort());
      var ids = o.parts.map(function (p) { return p.id; });
      q.rows.forEach(function (id) { assert.ok(ids.indexOf(id) !== -1); });
    }
  });
});
test('auditer : une seule ligne fausse, définition donnée absente des 3 lignes, graines multiples', function () {
  C.objects.forEach(function (o) {
    for (var s = 1; s < 40; s++) {
      K.buildAuditQuestions(o, K.rng(s), 3).forEach(function (q) {
        assert.strictEqual(q.rows.length, 3);
        var wrongs = q.rows.filter(function (r) { return r.defOf !== r.part; });
        assert.strictEqual(wrongs.length, 1, o.id);
        assert.strictEqual(q.rows[q.wrong].defOf, q.donor);
        assert.ok(q.rows.every(function (r) { return r.part !== q.donor; }), 'la définition fausse ne doit pas déjà figurer sur une autre ligne');
        assert.strictEqual(new Set(q.rows.map(function (r) { return r.part; })).size, 3);
      });
    }
  });
});
test('transmettre : 2 questions, ordre des étapes et bon retour uniques', function () {
  var o = C.objects[0], stepIds = P.teachSteps.map(function (x) { return x.id; }), optIds = P.feedbackOptions.map(function (x) { return x.id; });
  for (var s = 1; s < 30; s++) {
    var qs = K.buildTeachQuestions(o, K.rng(s), stepIds, optIds, 'f1');
    assert.strictEqual(qs.length, 2);
    assert.deepStrictEqual(qs[0].order.slice().sort(), stepIds.slice().sort());
    assert.ok(K.validate.match(qs[0].expected, qs[0].expected));
    assert.deepStrictEqual(qs[0].expected, { s1: '1', s2: '2', s3: '3', s4: '4' });
    assert.notStrictEqual(qs[1].said, qs[1].target);
    assert.deepStrictEqual(qs[1].options.slice().sort(), optIds.slice().sort());
  }
});
test('transmettre : le bon retour cite le mot dit et ne donne pas la réponse', function () {
  var good = P.feedbackOptions.filter(function (o) { return o.good; })[0];
  K.LANG_IDS.forEach(function (l) {
    assert.ok(/\{a\}/.test(good.text[l]) && /\{def\}/.test(good.text[l]), l);
    assert.ok(!/\{b\}/.test(good.text[l]), 'le bon retour ne doit pas contenir la réponse (' + l + ')');
  });
  assert.ok(P.feedbackOptions.filter(function (o) { return !o.good; }).some(function (o) { return /\{b\}/.test(o.text.fr); }), 'un mauvais retour donne la réponse sans aide');
});
test('révision espacée : boîtes 1, 3, 7, 14, 30 jours, retour en boîte 1 après un échec', function () {
  var t0 = Date.UTC(2026, 11, 6);
  var r = K.nextReview(null, 5, 5, t0);
  assert.deepStrictEqual(r, { box: 1, due: '2026-12-07' });
  r = K.nextReview(r, 5, 5, t0); assert.deepStrictEqual(r, { box: 2, due: '2026-12-09' });
  r = K.nextReview(r, 4, 5, t0); assert.deepStrictEqual(r, { box: 3, due: '2026-12-13' });
  r = K.nextReview(r, 5, 5, t0); assert.deepStrictEqual(r, { box: 4, due: '2026-12-20' });
  r = K.nextReview(r, 5, 5, t0); assert.deepStrictEqual(r, { box: 5, due: '2027-01-05' });
  r = K.nextReview(r, 5, 5, t0); assert.strictEqual(r.box, 5, 'plafonné à la dernière boîte');
  r = K.nextReview(r, 3, 5, t0); assert.deepStrictEqual(r, { box: 1, due: '2026-12-07' }, 'score < 80 %');
  assert.strictEqual(K.nextReview(null, 0, 0, t0).box, 1, 'activité vide');
});
test('révisions dues : seulement celles dont la date est passée, triées', function () {
  var st = K.defaultState();
  K.objProgress(st, 'p1', 'maison').show = { done: true, score: 5, total: 6, review: { box: 2, due: '2026-12-05' } };
  K.objProgress(st, 'p1', 'maison').teach = { done: true, score: 2, total: 2, review: { box: 1, due: '2026-12-06' } };
  K.objProgress(st, 'p1', 'porte').check = { done: true, score: 1, total: 1, review: { box: 1, due: '2026-12-07' } };
  var due = K.dueReviews(st, 'p1', '2026-12-06', C.objects);
  assert.deepStrictEqual(due.map(function (d) { return d.obj + '/' + d.act; }), ['maison/show', 'maison/teach']);
  assert.deepStrictEqual(K.dueReviews(st, 'inconnu', '2026-12-06', C.objects), []);
});
test('étalonnage : prévision juste, trop optimiste, trop prudente', function () {
  assert.strictEqual(K.calibrationKind(4, 4), 'exact');
  assert.strictEqual(K.calibrationKind(5, 3), 'over');
  assert.strictEqual(K.calibrationKind(1, 3), 'under');
  var st = K.defaultState();
  K.objProgress(st, 'p1', 'maison').show = { done: true, score: 3, total: 5, pred: 5 };
  K.objProgress(st, 'p1', 'maison').arrow = { done: true, score: 3, total: 5, pred: 3 };
  K.objProgress(st, 'p1', 'maison').check = { done: true, score: 1, total: 1 };
  assert.deepStrictEqual(K.calibrationSummary(st, 'p1', C.objects), { n: 2, exact: 1, over: 1, under: 0 });
});
test('niveau conseillé : le premier niveau non terminé', function () {
  var st = K.defaultState();
  assert.strictEqual(K.recommendedLevel(st, 'p1', 'maison', P.levels), 1);
  var po = K.objProgress(st, 'p1', 'maison');
  po.show = { done: true }; assert.strictEqual(K.recommendedLevel(st, 'p1', 'maison', P.levels), 1, 'le niveau 1 compte 2 activités');
  po.arrow = { done: true }; assert.strictEqual(K.recommendedLevel(st, 'p1', 'maison', P.levels), 2);
  po.check = { done: true }; po.match = { done: true }; po.write = { done: true }; po.audit = { done: true };
  assert.strictEqual(K.recommendedLevel(st, 'p1', 'maison', P.levels), 6);
  po.teach = { done: true }; assert.strictEqual(K.recommendedLevel(st, 'p1', 'maison', P.levels), 6, 'tout fini : on reste au dernier niveau');
});
test('ressources : filtres par type, licence, niveau, langue, thème', function () {
  assert.strictEqual(K.filterResources(P.resources, {}).length, P.resources.length);
  ['bib', 'web', 'video'].forEach(function (k) {
    var l = K.filterResources(P.resources, { kind: k });
    assert.ok(l.length >= 3 && l.every(function (r) { return r.kind === k; }), k);
  });
  assert.ok(K.filterResources(P.resources, { lic: 'ccbysa' }).every(function (r) { return /wikt/.test(r.id); }));
  assert.ok(K.filterResources(P.resources, { level: '1', theme: 'lexique', lang: 'fr' }).length >= 2);
  assert.strictEqual(K.filterResources(P.resources, { kind: 'bib', lic: 'ccbysa' }).length, 0);
});
test('ressources : https seulement, adresses uniques, aucune adresse inventée sans statut', function () {
  var urls = P.resources.filter(function (r) { return r.url; }).map(function (r) { return r.url; });
  assert.strictEqual(new Set(urls).size, urls.length);
  assert.ok(urls.every(function (u) { return /^https:\/\//.test(u); }));
  P.resources.filter(function (r) { return !r.url; }).forEach(function (r) { assert.strictEqual(r.status, 'cited', r.id); });
  assert.ok(P.resources.some(function (r) { return r.lic === 'paid'; }), 'une référence payante est classée à part');
});
test('mutations : le contrôle pédagogique détecte les défauts', function () {
  function errs(fn) { var m = clone(P); fn(m); return K.lintPedago(m, C); }
  assert.ok(errs(function (m) { delete m.experts[0].limit.ht; }).some(function (e) { return /Traduction manquante \[ht\]/.test(e); }), 'traduction manquante');
  assert.ok(errs(function (m) { m.resources[0].url = 'http://exemple.org/x'; }).some(function (e) { return /non https/.test(e); }), 'adresse http');
  assert.ok(errs(function (m) { m.resources[1].url = m.resources[0].url; }).some(function (e) { return /en double/.test(e); }), 'adresse en double');
  assert.ok(errs(function (m) { m.resources[0].lic = 'libre'; }).some(function (e) { return /Licence inconnue/.test(e); }), 'licence inconnue');
  assert.ok(errs(function (m) { m.resources[2].status = 'search'; }).some(function (e) { return /sans adresse/.test(e); }), 'ressource sans adresse mais « vue »');
  assert.ok(errs(function (m) { m.levels[2].acts = []; }).some(function (e) { return /Activité sans niveau/.test(e); }), 'activité sans niveau');
  assert.ok(errs(function (m) { m.feedbackOptions[1].good = true; }).some(function (e) { return /exactement 1 bon retour/.test(e); }), 'deux bons retours');
  assert.ok(errs(function (m) { m.experts[0].res.push('inconnu'); }).some(function (e) { return /ressource inconnue/.test(e); }), 'expert vers ressource inconnue');
  assert.ok(errs(function (m) { m.feedbackOptions[0].text.en = 'You said it.'; }).some(function (e) { return /Variables différentes/.test(e); }), 'variables différentes');
  assert.ok(errs(function (m) { m.resources = m.resources.filter(function (r) { return r.kind !== 'video'; }); }).some(function (e) { return /Vidéographie trop courte/.test(e); }), 'vidéographie vide');
});
console.log('pédagogie : ' + passed + ' tests réussis');
