/* Version web installable : fichiers, manifeste, puis vrai test Chromium (serveur local, service worker, hors connexion). */
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var http = require('http');
var dir = path.join(__dirname, '..', 'dist', 'web');
var passed = 0;
function ok(n) { passed++; console.log('  ✓ ' + n); }

var manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.webmanifest'), 'utf8'));
var sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
var html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
assert.strictEqual(manifest.display, 'standalone');
assert.strictEqual(manifest.start_url, './index.html');
['192x192', '512x512'].forEach(function (sz) { assert.ok(manifest.icons.some(function (i) { return i.sizes === sz && i.type === 'image/png'; }), sz); });
manifest.icons.forEach(function (i) { assert.ok(fs.existsSync(path.join(dir, i.src)), i.src); });
var files = eval(sw.match(/var FILES = (\[[^\]]*\])/)[1]);
files.filter(function (f) { return f !== './'; }).forEach(function (f) { assert.ok(fs.existsSync(path.join(dir, f)), 'sw.js : ' + f + ' absent'); });
assert.ok(!/__VERSION__/.test(sw));
ok('manifeste valide, icônes présentes, liste du service worker complète');

assert.ok(/manifest-src 'self'/.test(html) && /connect-src 'none'/.test(html) && /worker-src 'self'/.test(html));
assert.ok(/"target":"web"/.test(html));
assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html.replace(/https:\/\/[^\s'"<)]+/g, '')), 'aucune adresse hors fiches de ressources');
assert.ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(html), 'page sans appel réseau');
ok('CSP stricte (fichiers du même site seulement), aucune requête réseau dans la page');

var mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
var server = http.createServer(function (req, res) {
  var f = path.join(dir, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (f.indexOf(dir) !== 0 || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});
server.listen(0, '127.0.0.1', async function () {
  var port = server.address().port, base = 'http://localhost:' + port + '/';
  var browser, code = 0;
  try {
    var chromium = require('playwright').chromium;
    browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
    var ctx = await browser.newContext();
    var page = await ctx.newPage();
    var errors = [];
    page.on('pageerror', function (e) { errors.push(e.message); });
    page.on('console', function (m) { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(base);
    await page.waitForSelector('#objtitle');
    await page.evaluate(function () { return navigator.serviceWorker.ready; });
    var cached = await page.evaluate(function () { return caches.keys().then(function (k) { return caches.open(k[0]).then(function (c) { return c.keys(); }); }).then(function (r) { return r.map(function (x) { return new URL(x.url).pathname; }); }); });
    ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'].forEach(function (u) { assert.ok(cached.indexOf(u) !== -1, 'pas en cache : ' + u + ' (' + cached.join(',') + ')'); });
    var mf = await (await page.request.get(base + 'manifest.webmanifest')).json(); // la CSP de la page interdit tout fetch : on passe par le test
    assert.strictEqual(mf.short_name, 'Dico maison');
    ok('Chromium : service worker actif, fichiers gardés sur l\'appareil, manifeste servi');
    // hors connexion : on recharge, la page doit s'ouvrir depuis le cache
    await page.reload(); await page.waitForSelector('#objtitle');   // le service worker contrôle maintenant la page
    await ctx.setOffline(true);
    await page.reload();
    await page.waitForSelector('#objtitle', { timeout: 5000 });
    assert.strictEqual(await page.textContent('#objtitle'), 'la maison');
    await page.selectOption('#actsel', 'match');
    assert.ok(await page.$('#ms0'), 'les activités marchent hors connexion');
    await ctx.setOffline(false);
    assert.deepStrictEqual(errors, [], errors.join('\n'));
    ok('Chromium : la page se recharge et fonctionne sans connexion');
    console.log('web : ' + passed + ' tests réussis');
  } catch (e) { console.error(e.message || e); code = 1; }
  if (browser) await browser.close();
  server.close();
  process.exit(code);
});
