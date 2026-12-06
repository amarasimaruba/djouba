/* Interface : vues guidée / libre / carte mentale, planches fléchées,
 * activités avec 2 aides avant la solution, profils, réglages, sauvegardes. */
(function () {
  var C = CONTENT, K = CORE, M = MINDMAP, P = PEDAGO;
  var NS = 'http://www.w3.org/2000/svg';
  var S = K.defaultState();
  var store = K.memoryStore();
  var ui = { obj: C.objects[0].id, act: 'discover', freeOpen: false, selected: null, mapPath: [], mapPos: {}, mapInfo: null, mapFocus: null, notice: '', recall: false, resF: { kind: '', lic: '', level: '', lang: '', theme: '' } };
  var session = null;
  var svgCount = 0;
  var root, live;
  var CAN_DOWNLOAD = APP_CONFIG.target !== 'artifact';

  /* ---------- Outils ---------- */
  function t(key, vars) { return K.fmt(K.tr(C.ui[key], S.lang), vars); }
  function n(entry) { return K.tr(entry, S.lang); }
  function obj(id) { return C.objects.filter(function (o) { return o.id === id; })[0]; }
  function roomObjects(roomId) { return C.objects.filter(function (o) { return o.room === roomId; }); }
  function room(id) { return C.rooms.filter(function (r) { return r.id === id; })[0]; }
  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') e.textContent = v;
      else if (k === 'class') e.className = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (k === 'style') Object.keys(v).forEach(function (s) { if (s.slice(0, 2) === '--') e.style.setProperty(s, v[s]); else e.style[s] = v[s]; });
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function sv(tag, attrs, kids) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function select(id, label, options, value, onchange) {
    var s = el('select', { id: id, onchange: function (e) { onchange(e.target.value); } },
      options.map(function (o) {
        if (o.group) return el('optgroup', { label: o.group }, o.options.map(function (q) { return el('option', { value: q[0], text: q[1], selected: q[0] === value }); }));
        return el('option', { value: o[0], text: o[1], selected: o[0] === value });
      }));
    return el('div', { class: 'field' }, [el('label', { for: id, text: label }), s]);
  }
  function append(parent, child) { if (child) parent.appendChild(child); }
  function save() { return store.set('state', S).catch(function () { /* stockage indisponible */ }); }
  function say(msg) { live.textContent = ''; setTimeout(function () { live.textContent = msg; }, 30); }
  function prog(objId) { return K.objProgress(S, S.current, objId); }
  function actLabel(a) { return t({ discover: 'actDiscover', show: 'actShow', arrow: 'actArrow', check: 'actCheck', match: 'actMatch', write: 'actWrite', audit: 'actAudit', teach: 'actTeach' }[a]); }
  function levelOf(a) { return P.levels.filter(function (lv) { return lv.acts.indexOf(a) !== -1; })[0] || null; }
  function actOption(a) { var lv = levelOf(a); return lv ? t('level') + ' ' + lv.id + ' · ' + n(lv.name) + ' : ' + actLabel(a) : actLabel(a); }
  function today() { return K.dayKey(Date.now()); }
  function stepText(id) { return n(P.teachSteps.filter(function (x) { return x.id === id; })[0].text); }
  function feedbackText(id, o, item) {
    var opt = P.feedbackOptions.filter(function (x) { return x.id === id; })[0];
    var said = K.findPart(o, item.said), target = K.findPart(o, item.target);
    return K.fmt(n(opt.text), { a: n(said.name), b: n(target.name), def: n(said.def) });
  }
  /* ---------- Son : lecture à voix haute (dépend du navigateur et de l'appareil) ---------- */
  function synth() { return typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null; }
  function voiceList() { var sy = synth(); return sy ? (sy.getVoices() || []) : []; }
  function langPrefix() { return C.langs.filter(function (l) { return l.id === S.lang; })[0].speech.split('-')[0]; }
  function voicesFor(prefix) { return voiceList().filter(function (v) { return v.lang && v.lang.toLowerCase().replace('_', '-').indexOf(prefix) === 0; }); }
  function pickVoice() {
    var saved = S.settings.voice && S.settings.voice[S.lang];
    var chosen = saved ? voiceList().filter(function (v) { return v.voiceURI === saved; })[0] : null;
    return chosen || voicesFor(langPrefix())[0] || null;
  }
  // Chrome et Brave chargent la liste des voix après le démarrage : on l'attend (1,5 s au plus)
  function withVoices(cb) {
    var sy = synth();
    if (voiceList().length) return cb();
    var done = false;
    function go() { if (done) return; done = true; if (sy.removeEventListener) sy.removeEventListener('voiceschanged', go); cb(); }
    if (sy.addEventListener) sy.addEventListener('voiceschanged', go);
    setTimeout(go, 1500);
  }
  function soundNotice(msg) { ui.notice = msg; say(msg); render(); }
  function speak(text) {
    var sy = synth();
    if (!sy) return soundNotice(t('soundNone'));
    withVoices(function () {
      var voice = pickVoice();
      if (!voice) return soundNotice(t('soundNoVoiceLang'));
      var u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 0.85;
      sy.cancel(); sy.speak(u);
    });
  }
  function renderSound() {
    var kids = [el('h2', { text: t('soundTitle') })];
    if (!synth()) {
      kids.push(el('p', { class: 'soundmsg ko', id: 'soundstatus', text: t('soundNone') }));
      return el('div', { class: 'soundbox' }, kids);
    }
    var mine = voicesFor(langPrefix()), mineIds = mine.map(function (v) { return v.voiceURI; });
    var others = voiceList().filter(function (v) { return mineIds.indexOf(v.voiceURI) === -1; });
    function opt(v) { return [v.voiceURI, v.name + ' (' + v.lang + ')']; }
    var options = [[ '', t('soundAuto') ]];
    if (mine.length) options.push({ group: t('soundLangVoices'), options: mine.map(opt) });
    if (others.length) options.push({ group: t('soundOtherVoices'), options: others.map(opt) });
    var current = pickVoice();
    kids.push(el('p', { id: 'soundstatus', class: 'soundmsg ' + (current ? 'ok' : 'ko'), text: current ? t('soundOk', { name: current.name }) : t('soundNoVoiceLang') }));
    kids.push(el('div', { class: 'row' }, [
      select('voicesel', t('soundVoice'), options, (S.settings.voice && S.settings.voice[S.lang]) || '', function (v) {
        if (!S.settings.voice) S.settings.voice = {};
        if (v) S.settings.voice[S.lang] = v; else delete S.settings.voice[S.lang];
        save(); render();
      }),
      el('button', { type: 'button', class: 'btn', id: 'soundtest', text: '🔊 ' + t('soundTest'), onclick: function () { speak(t('soundSample')); } })
    ]));
    kids.push(el('p', { class: 'muted small', text: t('soundHelp') }));
    return el('div', { class: 'soundbox' }, kids);
  }

  /* ---------- Dessin d'un objet ---------- */
  function labelSize(text) { return Math.max(11, Math.min(17, Math.floor(17 * 13 / Math.max(13, text.length)))); }
  function drawObject(o, opt) {
    svgCount += 1;
    var W = C.viewBox[0], H = C.viewBox[1], mk = 'fl' + svgCount;
    var svg = sv('svg', {
      viewBox: opt.mini ? '130 20 200 310' : '0 0 ' + W + ' ' + H,
      class: 'plate' + (opt.mini ? ' mini' : ''),
      role: opt.interactive ? 'group' : 'img',
      'aria-label': n(o.name)
    });
    svg.appendChild(sv('defs', {}, [sv('marker', { id: mk, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' },
      [sv('path', { d: 'M0,0 L10,5 L0,10 z', class: 'arrowhead' })])]));
    function shapeNode(s, a) {
      if (s.t === 'rect') return sv('rect', Object.assign(a, { x: s.x, y: s.y, width: s.w, height: s.h, rx: s.rx || 0 }));
      if (s.t === 'circle') return sv('circle', Object.assign(a, { cx: s.cx, cy: s.cy, r: s.r }));
      if (s.t === 'ellipse') return sv('ellipse', Object.assign(a, { cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry }));
      if (s.t === 'poly') return sv('polygon', Object.assign(a, { points: s.pts.join(' ') }));
      return sv('polyline', Object.assign(a, { points: s.pts.join(' '), fill: 'none', 'stroke-linecap': 'round' }));
    }
    // décor (mur, sol, intérieur) : dessiné dessous, ni cliquable ni étiqueté
    (o.deco || []).forEach(function (d) {
      var g = sv('g', { class: 'deco', 'aria-hidden': 'true' });
      d.shapes.forEach(function (s) { g.appendChild(shapeNode(s, { fill: d.fill, stroke: d.stroke || '#9E9E9E', 'stroke-width': 1 })); });
      svg.appendChild(g);
    });
    o.parts.forEach(function (p, i) {
      var g = sv('g', { class: 'part' + (opt.highlight === p.id ? ' hl' : ''), 'data-part': p.id });
      p.shapes.forEach(function (s) {
        var a = { fill: p.fill || 'none', stroke: K.partEdge(p), 'stroke-width': p.sw || 1.5, 'stroke-linejoin': 'round' };
        var node = shapeNode(s, a);
        g.appendChild(node);
      });
      if (opt.onPart) {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', opt.partNames ? n(p.name) : t('partLabel', { n: i + 1 }));
        g.addEventListener('click', function () { opt.onPart(p.id); });
        g.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); opt.onPart(p.id); }
        });
      }
      svg.appendChild(g);
    });
    if (opt.mini) return svg;
    var layout = K.layoutLabels(o, C.viewBox);
    layout.forEach(function (lab) {
      var p = K.findPart(o, lab.id);
      var show = opt.labels === 'all' || (opt.labels === 'some' && opt.labelParts.indexOf(lab.id) !== -1);
      if (!show) return;
      var text = opt.mystery === lab.id ? '?' : n(p.name);
      var x1 = lab.side === 'left' ? lab.lx + 4 : lab.lx - 4;
      var g = sv('g', { class: 'label' + (opt.highlight === lab.id ? ' hl' : '') + (opt.mystery === lab.id ? ' mystery' : ''), 'data-part': lab.id });
      g.appendChild(sv('line', { x1: x1, y1: lab.ly - 5, x2: lab.ax, y2: lab.ay, class: 'leader', 'marker-end': 'url(#' + mk + ')' }));
      g.appendChild(sv('circle', { cx: lab.ax, cy: lab.ay, r: 2.5, class: 'dot' }));
      var fs = opt.mystery === lab.id ? 22 : labelSize(text);
      var label = sv('text', { x: lab.lx, y: lab.ly, 'text-anchor': lab.side === 'left' ? 'end' : 'start', 'font-size': fs, text: text });
      // très long mot : on resserre les lettres pour qu'il tienne dans la marge (116 unités)
      if (text.length * fs * 0.56 > 116) { label.setAttribute('textLength', 116); label.setAttribute('lengthAdjust', 'spacingAndGlyphs'); }
      g.appendChild(label);
      if (opt.onLabel) g.addEventListener('click', function () { opt.onLabel(lab.id); });
      svg.appendChild(g);
    });
    return svg;
  }

  /* ---------- Activités ---------- */
  function startSession(act) {
    ui.act = act;
    ui.notice = '';
    ui.selected = null;
    var o = obj(ui.obj), rand = K.rng(Date.now() & 0xFFFFFF);
    if (act === 'discover') {
      session = null;
      prog(o.id).seen = true;
      save();
      return;
    }
    session = { act: act, objId: o.id, idx: 0, firstTry: 0, att: K.createAttempt(), feedback: [], done: false, rand: rand };
    if (act === 'show') session.questions = K.buildShowQuestions(o, rand);
    if (act === 'arrow') session.questions = K.buildArrowQuestions(o, rand);
    if (act === 'check') { session.questions = [0]; session.check = K.buildCheckQuestion(C.objects, o.id, S.lang, rand); session.ticked = []; }
    if (act === 'match') { session.match = K.buildMatchQuestion(o, rand); session.questions = [0]; session.given = {}; }
    if (act === 'write') { session.questions = K.buildWriteQuestions(o, rand); session.typed = ''; }
    if (act === 'audit') { session.items = K.buildAuditQuestions(o, rand, 3); session.questions = [0, 1, 2]; }
    if (act === 'teach') {
      session.items = K.buildTeachQuestions(o, rand, P.teachSteps.map(function (x) { return x.id; }), P.feedbackOptions.map(function (x) { return x.id; }),
        P.feedbackOptions.filter(function (x) { return x.good; })[0].id);
      session.questions = [0, 1]; session.ranks = {}; session.picked = null;
    }
    session.pred = null;
    session.started = false;
    session.answer = null;
  }
  function currentItem() { return session.items[session.idx]; }
  function currentPartId() { return session.questions[session.idx]; }
  function feedbackFor(status, hints, solutionText) {
    if (status === 'correct') return [t('correct')];
    if (status === 'hint1') return [t('wrong1'), hints[0]];
    if (status === 'hint2') return [t('wrong2'), hints[1]];
    return [t('solutionIs'), solutionText];
  }
  function answer(ok) {
    var o = obj(session.objId);
    session.started = true;
    var res = K.submitAttempt(session.att, ok);
    var hints, sol;
    if (session.act === 'match') {
      var mr = session.matchRes;
      hints = [t('hintMatchCount', { n: mr.right, total: mr.total }), t('hintMatchWrong', { words: mr.wrong.map(function (id) { return n(K.findPart(o, id).name); }).join(', ') })];
      sol = session.match.rows.map(function (id) { var q = K.findPart(o, id); return n(q.name) + ' : ' + n(q.def); }).join(' ; ');
    } else if (session.act === 'write') {
      var wp = K.findPart(o, currentPartId());
      hints = [t('hintDef', { def: n(wp.def) }), t('hintLetter', { letter: K.firstLetter(n(wp.name), S.lang) }) + ' ' + t('hintLength', { n: K.answerKey(n(wp.name), S.lang).replace(/[^\p{L}\p{N}]/gu, '').length })];
      sol = n(wp.name);
    } else if (session.act === 'audit') {
      var au = currentItem();
      hints = [t('hintAudit1'), t('hintAudit2', { n: (au.wrong === 0 ? 1 : 0) + 1 })];
      sol = t('solutionAudit', { n: au.wrong + 1, word: n(K.findPart(o, au.donor).name) });
    } else if (session.act === 'teach') {
      var ti = currentItem();
      if (ti.kind === 'steps') {
        var tr2 = session.matchRes;
        hints = [t('hintTeach1', { n: tr2.right, total: tr2.total }), t('hintTeach2', { step: stepText(P.teachSteps[0].id) })];
        sol = P.teachSteps.map(function (st, i) { return (i + 1) + '. ' + n(st.text); }).join(' ');
      } else {
        hints = [t('hintTeachFb1'), t('hintTeachFb2')];
        sol = feedbackText(ti.good, o, ti);
      }
    } else if (session.act === 'check') {
      var opts = session.check.options;
      var intr = opts.filter(function (x) { return !x.good && session.ticked.indexOf(x.key) !== -1; })[0] || opts.filter(function (x) { return !x.good; })[0];
      hints = [t('hintCount', { n: session.check.answer.length }), t('hintIntruder', { word: n(intr.name), object: n(obj(intr.from).name) })];
      sol = opts.filter(function (x) { return x.good; }).map(function (x) { return n(x.name); }).join(', ');
    } else {
      var p = K.findPart(o, currentPartId());
      if (session.act === 'show') {
        hints = [t('hintSide', { side: t('side' + K.sideOf(o, p.id).replace(/^./, function (c) { return c.toUpperCase(); })) }), t('hintDef', { def: n(p.def) })];
      } else {
        hints = [t('hintDef', { def: n(p.def) }), t('hintLetter', { letter: K.firstLetter(n(p.name), S.lang) })];
      }
      sol = n(p.name);
    }
    session.status = res.status;
    session.feedback = feedbackFor(res.status, hints, sol);
    if (res.status === 'correct' && res.att.firstTry) session.firstTry += 1;
    say(session.feedback.join(' '));
    render();
  }
  function nextQuestion() {
    session.idx += 1;
    session.att = K.createAttempt();
    session.feedback = [];
    session.status = null;
    session.answer = null;
    session.typed = '';
    session.ranks = {};
    session.picked = null;
    if (session.idx >= session.questions.length) {
      session.done = true;
      var old = prog(session.objId)[session.act];
      var entry = { done: true, score: session.firstTry, total: session.questions.length, at: today() };
      if (typeof session.pred === 'number') entry.pred = session.pred;
      entry.review = K.nextReview(old && old.review, entry.score, entry.total, Date.now());
      prog(session.objId)[session.act] = entry;
      save();
      say(t('activityDone', { score: session.firstTry, total: session.questions.length }));
    }
    render();
  }

  /* ---------- Rendu des activités ---------- */
  function renderDiscover(o) {
    var box = el('div', { class: 'activity' });
    box.appendChild(el('div', { class: 'cbrow' }, [
      el('input', { type: 'checkbox', id: 'recall', checked: ui.recall, onchange: function (e) { ui.recall = e.target.checked; ui.selected = null; render(); } }),
      el('label', { for: 'recall', text: t('recallMode') })
    ]));
    box.appendChild(el('p', { class: 'hint', text: t(ui.recall ? 'recallHint' : 'discoverHint') }));
    function pick(id) { ui.selected = id; ui.notice = ''; render(); var b = document.getElementById('pl-' + id) || document.getElementById('recall'); if (b) b.focus(); }
    var plate = ui.recall
      ? (ui.selected ? { labels: 'some', labelParts: [ui.selected], highlight: ui.selected, onPart: pick } : { labels: 'none', onPart: pick })
      : { labels: 'all', highlight: ui.selected, onLabel: pick };
    box.appendChild(el('div', { class: 'platewrap' }, [drawObject(o, plate)]));
    // un clic sur le dessin sélectionne aussi la partie (sans ajouter d'arrêts de tabulation)
    if (!ui.recall) box.querySelectorAll('g.part').forEach(function (g) { g.addEventListener('click', function () { pick(g.getAttribute('data-part')); }); });
    var list = ui.recall ? null : el('div', { class: 'partlist', role: 'group', 'aria-label': t('partsList') },
      o.parts.map(function (p) {
        return el('button', { type: 'button', id: 'pl-' + p.id, class: 'chip' + (ui.selected === p.id ? ' on' : ''), 'aria-pressed': ui.selected === p.id ? 'true' : 'false', text: n(p.name), onclick: function () { pick(p.id); } });
      }));
    if (list) { box.appendChild(el('h3', { text: t('partsList') })); box.appendChild(list); }
    if (ui.selected) {
      var p = K.findPart(o, ui.selected);
      box.appendChild(el('div', { class: 'defcard', style: { borderColor: K.accentOnDark(o.color) } }, [
        el('p', { class: 'defword', text: n(p.name) }),
        el('p', { text: n(p.def) }),
        S.lang !== 'fr' ? el('p', { class: 'muted', text: 'FR : ' + p.name.fr }) : null,
        el('button', { type: 'button', class: 'btn', text: '🔊 ' + t('listen'), onclick: function () { speak(n(p.name) + '. ' + n(p.def)); } }),
        ui.notice ? el('p', { class: 'muted', text: ui.notice }) : null
      ]));
    }
    return box;
  }

  function feedbackBox() {
    if (!session.feedback.length) return null;
    var cls = session.status === 'correct' ? 'ok' : session.status === 'solution' ? 'sol' : 'ko';
    return el('div', { class: 'feedback ' + cls }, session.feedback.map(function (line, i) { return el('p', { class: i === 0 ? 'strong' : '', text: line }); }));
  }
  function counter() {
    return el('p', { class: 'muted', text: t('question', { n: session.idx + 1, total: session.questions.length }) });
  }
  function finished() { return K.canShowSolution(session.att); }

  function renderShow(o) {
    var box = el('div', { class: 'activity' }), p = K.findPart(o, currentPartId());
    box.appendChild(counter());
    box.appendChild(el('p', { class: 'prompt' }, [t('showPrompt') + ' ', el('strong', { text: n(p.name) })]));
    var opt = finished()
      ? { labels: 'some', labelParts: [p.id], highlight: p.id }
      : { labels: 'none', onPart: function (id) { answer(K.validate.single(id, p.id)); } };
    box.appendChild(el('div', { class: 'platewrap' }, [drawObject(o, opt)]));
    append(box, feedbackBox());
    if (finished()) box.appendChild(el('button', { type: 'button', id: 'nextq', class: 'btn primary', text: t('nextQuestion'), onclick: nextQuestion }));
    return box;
  }

  function renderArrow(o) {
    var box = el('div', { class: 'activity' }), p = K.findPart(o, currentPartId());
    box.appendChild(counter());
    box.appendChild(el('p', { class: 'prompt', text: t('arrowPrompt') }));
    box.appendChild(el('div', { class: 'platewrap' }, [drawObject(o, { labels: 'some', labelParts: [p.id], mystery: finished() ? null : p.id, highlight: finished() ? p.id : null })]));
    if (!finished()) {
      var names = K.shuffle(o.parts, K.rng(o.parts.length * 7 + session.idx + 1));
      var sel = select('arrowsel', t('arrowPrompt'), [['', t('choose')]].concat(names.map(function (q) { return [q.id, n(q.name)]; })), session.answer || '', function (v) { session.answer = v; });
      sel.querySelector('label').className = 'sr-only';
      box.appendChild(el('div', { class: 'row' }, [sel, el('button', { type: 'button', id: 'validate', class: 'btn primary', text: t('validate'), onclick: function () {
        if (!session.answer) { session.feedback = [t('noSelection')]; session.status = 'info'; say(t('noSelection')); render(); return; }
        answer(K.validate.single(session.answer, p.id));
      } })]));
    }
    append(box, feedbackBox());
    if (finished()) box.appendChild(el('button', { type: 'button', id: 'nextq', class: 'btn primary', text: t('nextQuestion'), onclick: nextQuestion }));
    return box;
  }

  function renderCheck(o) {
    var box = el('div', { class: 'activity' }), q = session.check, end = finished();
    var fs = el('fieldset', { class: 'qcm' }, [el('legend', { text: t('checkPrompt') + ' ' + n(o.name) })]);
    q.options.forEach(function (opt, i) {
      var id = 'cb' + i, checked = session.ticked.indexOf(opt.key) !== -1;
      var mark = end ? (opt.good ? ' ✓' : (checked ? ' ✗' : '')) : '';
      var input = el('input', { type: 'checkbox', id: id, checked: checked, disabled: end, onchange: function (e) {
        if (e.target.checked) session.ticked.push(opt.key);
        else session.ticked = session.ticked.filter(function (k) { return k !== opt.key; });
      } });
      fs.appendChild(el('div', { class: 'cbrow' + (end ? (opt.good ? ' good' : checked ? ' bad' : '') : '') }, [input, el('label', { for: id, text: n(opt.name) + mark })]));
    });
    box.appendChild(fs);
    if (!end) box.appendChild(el('button', { type: 'button', id: 'validate', class: 'btn primary', text: t('validate'), onclick: function () {
      if (!session.ticked.length) { session.feedback = [t('noSelection')]; session.status = 'info'; say(t('noSelection')); render(); return; }
      answer(K.validate.multi(session.ticked, q.answer));
    } }));
    append(box, feedbackBox());
    if (end) box.appendChild(el('button', { type: 'button', id: 'nextq', class: 'btn primary', text: t('nextQuestion'), onclick: nextQuestion }));
    return box;
  }


  /* ---------- Niveaux 3 à 6 ---------- */
  function nextButton(box) {
    if (finished()) box.appendChild(el('button', { type: 'button', id: 'nextq', class: 'btn primary', text: t('nextQuestion'), onclick: nextQuestion }));
  }
  function info(msg) { session.feedback = [msg]; session.status = 'info'; say(msg); render(); }

  /* Niveau 3 : assembler (un menu de définitions par mot) */
  function renderMatch(o) {
    var box = el('div', { class: 'activity' }), q = session.match, end = finished();
    box.appendChild(el('p', { class: 'prompt', text: t('matchPrompt') }));
    var opts = [['', t('choose')]].concat(q.options.map(function (id) { return [id, n(K.findPart(o, id).def)]; }));
    var rows = el('div', { class: 'matchrows' });
    q.rows.forEach(function (id, i) {
      var f = select('ms' + i, t('matchDefFor', { word: n(K.findPart(o, id).name) }), opts, session.given[id] || '', function (v) { session.given[id] = v; });
      if (end) f.querySelector('select').disabled = true;
      rows.appendChild(f);
    });
    box.appendChild(rows);
    if (!end) box.appendChild(el('button', { type: 'button', id: 'validate', class: 'btn primary', text: t('validate'), onclick: function () {
      if (q.rows.some(function (id) { return !session.given[id]; })) return info(t('matchIncomplete'));
      var expected = {}; q.rows.forEach(function (id) { expected[id] = id; });
      session.matchRes = K.matchResult(session.given, expected);
      answer(K.validate.match(session.given, expected));
    } }));
    append(box, feedbackBox());
    nextButton(box);
    return box;
  }

  /* Niveau 4 : écrire le mot, contrôle indulgent (accents, majuscules, article) */
  function renderWrite(o) {
    var box = el('div', { class: 'activity' }), p = K.findPart(o, currentPartId()), end = finished();
    box.appendChild(counter());
    box.appendChild(el('p', { class: 'prompt', text: t('writePrompt') }));
    box.appendChild(el('div', { class: 'platewrap' }, [drawObject(o, { labels: 'some', labelParts: [p.id], mystery: end ? null : p.id, highlight: end ? p.id : null })]));
    if (!end) {
      var submit = function (e) {
        e.preventDefault();
        if (!K.answerKey(session.typed, S.lang)) return info(t('writeEmpty'));
        answer(K.validate.typed(session.typed, n(p.name), S.lang));
      };
      box.appendChild(el('form', { class: 'row', onsubmit: submit }, [
        el('div', { class: 'field' }, [
          el('label', { for: 'writeinp', text: t('writeLabel') }),
          el('input', { type: 'text', id: 'writeinp', class: 'textin', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', value: session.typed, oninput: function (e) { session.typed = e.target.value; } })
        ]),
        el('button', { type: 'submit', id: 'validate', class: 'btn primary', text: t('validate') })
      ]));
      box.appendChild(el('p', { class: 'muted small', text: t('writeIndulgent') }));
    }
    append(box, feedbackBox());
    nextButton(box);
    return box;
  }

  /* Niveau 5 : auditer (une définition sur trois est fausse) */
  function renderAudit(o) {
    var box = el('div', { class: 'activity' }), item = currentItem(), end = finished();
    box.appendChild(counter());
    box.appendChild(el('p', { class: 'prompt', text: t('auditPrompt') }));
    var list = el('ul', { class: 'auditlist' });
    item.rows.forEach(function (r, i) {
      var cls = 'auditrow' + (end && i === item.wrong ? ' bad' : '');
      list.appendChild(el('li', { class: cls }, [el('strong', { text: t('auditLine', { n: i + 1 }) + ' · ' + n(K.findPart(o, r.part).name) + ' : ' }), n(K.findPart(o, r.defOf).def)]));
    });
    box.appendChild(list);
    if (!end) {
      var choices = [['', t('choose')]].concat(item.rows.map(function (r, i) { return [String(i), t('auditLine', { n: i + 1 })]; }));
      var sel = select('auditsel', t('auditChoose'), choices, session.answer === null ? '' : String(session.answer), function (v) { session.answer = v; });
      box.appendChild(el('div', { class: 'row' }, [sel, el('button', { type: 'button', id: 'validate', class: 'btn primary', text: t('validate'), onclick: function () {
        if (session.answer === null || session.answer === '') return info(t('noSelection'));
        answer(K.validate.single(String(session.answer), String(item.wrong)));
      } })]));
    }
    append(box, feedbackBox());
    nextButton(box);
    return box;
  }

  /* Niveau 6 : transmettre (ordonner les étapes, puis choisir le bon retour à un élève) */
  function renderTeach(o) {
    var box = el('div', { class: 'activity' }), item = currentItem(), end = finished();
    box.appendChild(counter());
    if (item.kind === 'steps') {
      box.appendChild(el('p', { class: 'prompt', text: t('teachStepsPrompt') }));
      var ranks = [['', t('choose')]].concat([1, 2, 3, 4].map(function (k) { return [String(k), String(k)]; }));
      var rows = el('div', { class: 'matchrows' });
      item.order.forEach(function (id, i) {
        var f = select('st' + i, stepText(id), ranks, session.ranks[id] || '', function (v) { session.ranks[id] = v; });
        if (end) f.querySelector('select').disabled = true;
        rows.appendChild(f);
      });
      box.appendChild(rows);
      if (!end) box.appendChild(el('button', { type: 'button', id: 'validate', class: 'btn primary', text: t('validate'), onclick: function () {
        if (item.order.some(function (id) { return !session.ranks[id]; })) return info(t('matchIncomplete'));
        session.matchRes = K.matchResult(session.ranks, item.expected);
        answer(session.matchRes.ok);
      } }));
    } else {
      var said = K.findPart(o, item.said), target = K.findPart(o, item.target);
      var fs = el('fieldset', { class: 'qcm' }, [el('legend', { text: t('teachFeedbackPrompt', { a: n(said.name), b: n(target.name) }) })]);
      item.options.forEach(function (id) {
        var rid = 'fb-' + id;
        fs.appendChild(el('div', { class: 'cbrow' + (end ? (id === item.good ? ' good' : session.picked === id ? ' bad' : '') : '') }, [
          el('input', { type: 'radio', name: 'fb', id: rid, checked: session.picked === id, disabled: end, onchange: function () { session.picked = id; } }),
          el('label', { for: rid, text: feedbackText(id, o, item) })
        ]));
      });
      box.appendChild(fs);
      if (!end) box.appendChild(el('button', { type: 'button', id: 'validate', class: 'btn primary', text: t('validate'), onclick: function () {
        if (!session.picked) return info(t('noSelection'));
        answer(session.picked === item.good);
      } }));
    }
    append(box, feedbackBox());
    nextButton(box);
    return box;
  }

  /* Bilan métacognitif : prévision comparée au résultat, manière de réussir, ce qui a aidé, prochaine révision */
  function renderBilan(entry) {
    var kids = [el('h3', { text: t('bilanTitle') })];
    if (typeof entry.pred === 'number') {
      kids.push(el('p', { class: 'strong', text: t({ exact: 'calibExact', over: 'calibOver', under: 'calibUnder' }[K.calibrationKind(entry.pred, entry.score)], { pred: entry.pred, score: entry.score }) }));
    }
    var hows = [['', t('bilanNone')], ['alone', t('howAlone')], ['helped', t('howHelped')], ['review', t('howReview')]];
    var helps = [['', t('bilanNone')]].concat(P.strategies.map(function (st) { return [st.id, n(st.label)]; }));
    kids.push(el('div', { class: 'row' }, [
      select('bilanhow', t('bilanHow'), hows, entry.bilan || '', function (v) { entry.bilan = v; save(); say(t('bilanSaved')); }),
      select('bilanhelp', t('bilanHelp'), helps, entry.help || '', function (v) { entry.help = v; save(); say(t('bilanSaved')); })
    ]));
    if (entry.review) kids.push(el('p', { class: 'muted', text: t('reviewNext', { date: entry.review.due }) }));
    return el('div', { class: 'panel bilan', style: { padding: '8px 12px 12px' } }, kids);
  }

  function renderDone(o) {
    var acts = C.activities, i = acts.indexOf(session.act);
    return el('div', { class: 'activity' }, [
      el('p', { class: 'feedback ok strong', text: t('activityDone', { score: session.firstTry, total: session.questions.length }) }),
      renderBilan(prog(session.objId)[session.act]),
      el('div', { class: 'misconception' }, [el('h3', { text: '⚠ ' + t('misconception') }), el('p', { text: n(o.misconception) })]),
      el('div', { class: 'row' }, [
        el('button', { type: 'button', class: 'btn', id: 'restart', text: t('restart'), onclick: function () { startSession(session.act); render(); } }),
        i < acts.length - 1 ? el('button', { type: 'button', class: 'btn primary', id: 'nextact', text: t('activityNext'), onclick: function () { startSession(acts[i + 1]); render(); } }) : null
      ])
    ]);
  }

  function renderStage() {
    var o = obj(ui.obj), fg = K.textOn(o.color);
    var stage = el('section', { class: 'stage', 'aria-labelledby': 'objtitle', style: { '--obj': o.color } });
    stage.appendChild(el('div', { class: 'objhead', style: { background: o.color, color: fg } }, [
      el('p', { class: 'roomtag', text: n(room(o.room).name) }),
      el('h2', { id: 'objtitle', text: n(o.name) }),
      el('p', { text: n(o.intro) })
    ]));
    stage.appendChild(el('p', { class: 'register' }, [
      el('strong', { text: t('register') + ' : ' }), t('registerObs') + '. ',
      el('strong', { text: t('limit') + ' : ' }), n(o.limit)
    ]));
    stage.appendChild(select('actsel', t('activity'), C.activities.map(function (a) { return [a, actOption(a)]; }), ui.act, function (v) { startSession(v); render(); }));
    var lv = levelOf(ui.act), rec = P.levels.filter(function (x) { return x.id === K.recommendedLevel(S, S.current, o.id, P.levels); })[0];
    stage.appendChild(el('p', { class: 'muted small levelinfo' }, [
      lv ? t('levelGoal', { goal: n(lv.goal) }) + ' ' : '',
      t('levelRecommended', { n: rec.id, name: n(rec.name) })
    ]));
    if (session && !session.done && ui.act !== 'discover' && !session.started) {
      var total = session.questions.length, opts = [['', t('predictNone')]];
      for (var k = 0; k <= total; k++) opts.push([String(k), String(k) + ' / ' + total]);
      stage.appendChild(select('predsel', t('predictLabel'), opts, typeof session.pred === 'number' ? String(session.pred) : '', function (v) { session.pred = v === '' ? null : parseInt(v, 10); }));
    }
    var body;
    if (ui.act === 'discover' || !session) body = renderDiscover(o);
    else if (session.done) body = renderDone(o);
    else if (session.act === 'show') body = renderShow(o);
    else if (session.act === 'arrow') body = renderArrow(o);
    else if (session.act === 'match') body = renderMatch(o);
    else if (session.act === 'write') body = renderWrite(o);
    else if (session.act === 'audit') body = renderAudit(o);
    else if (session.act === 'teach') body = renderTeach(o);
    else body = renderCheck(o);
    stage.appendChild(body);
    return stage;
  }

  function badges(objId) {
    var p = prog(objId);
    var nDone = K.GRADED.filter(function (a) { return p[a] && p[a].done; }).length;
    return [p.seen ? t('seen') : null, nDone ? nDone + ' / ' + K.GRADED.length + ' ' + t('done') : null].filter(Boolean).join(' · ');
  }

  function renderGuided() {
    var i = C.objects.map(function (o) { return o.id; }).indexOf(ui.obj);
    var nav = el('div', { class: 'row nav' }, [
      el('button', { type: 'button', class: 'btn', id: 'prevobj', text: '← ' + t('prev'), disabled: i === 0, onclick: function () { goObj(C.objects[i - 1].id); } }),
      select('objsel', t('object'), C.rooms.map(function (r) {
        return { group: n(r.name), options: roomObjects(r.id).map(function (o) { return [o.id, (C.objects.indexOf(o) + 1) + '. ' + n(o.name)]; }) };
      }), ui.obj, goObj),
      el('button', { type: 'button', class: 'btn', id: 'nextobj', text: t('next') + ' →', disabled: i === C.objects.length - 1, onclick: function () { goObj(C.objects[i + 1].id); } })
    ]);
    return el('div', {}, [nav, renderStage()]);
  }
  function goObj(id) { ui.obj = id; startSession('discover'); render(); }

  function renderFree() {
    if (ui.freeOpen) {
      return el('div', {}, [el('button', { type: 'button', class: 'btn', id: 'back', text: '← ' + t('backGallery'), onclick: function () { ui.freeOpen = false; render(); } }), renderStage()]);
    }
    return el('div', {}, C.rooms.map(function (r) {
      return el('section', { class: 'roomsec', 'aria-labelledby': 'room-' + r.id }, [
        el('h2', { id: 'room-' + r.id, class: 'roomtitle', style: { background: r.color, color: K.textOn(r.color) }, text: n(r.name) }),
        galleryList(roomObjects(r.id))
      ]);
    }));
  }
  function galleryList(list) {
    return el('ul', { class: 'gallery' }, list.map(function (o) {
      return el('li', {}, [el('button', { type: 'button', class: 'card', id: 'card-' + o.id, style: { borderColor: K.accentOnDark(o.color) }, onclick: function () { ui.obj = o.id; ui.freeOpen = true; startSession('discover'); render(); } }, [
        drawObject(o, { mini: true }),
        el('span', { class: 'cardname', style: { background: o.color, color: K.textOn(o.color) }, text: n(o.name) }),
        el('span', { class: 'muted small', text: badges(o.id) })
      ])]);
    }));
  }

  function renderMap() {
    var frame = el('div', { class: 'mapframe', id: 'mapframe' });
    setTimeout(function () {
      M.render(frame, {
        center: { label: t('mapCenter'), info: t('mapHint') },
        hint: t('mapHint'),
        closeLabel: t('close'),
        positions: ui.mapPos,
        path: ui.mapPath,
        openInfo: ui.mapInfo,
        onOpen: function (info) { ui.mapInfo = info; },
        onToggle: function (path, nodeId) {
          ui.mapPath = path;
          ui.mapFocus = nodeId;
          render();
        },
        tree: C.rooms.map(function (r) {
          var objs = roomObjects(r.id);
          return {
            id: r.id, label: n(r.name), color: r.color, textColor: K.textOn(r.color),
            info: t('mapRoomInfo', { n: objs.length }),
            children: objs.map(function (o) {
              var unlocked = prog(o.id).seen;
              var leafColor = M.mix(o.color, 0.72);
              return {
                id: o.id, label: n(o.name), color: o.color, textColor: K.textOn(o.color),
                info: n(o.intro) + ' ' + t('mapBranchInfo', { n: o.parts.length }),
                children: o.parts.map(function (p) {
                  return { id: p.id, label: unlocked ? n(p.name) : '?', title: unlocked ? n(p.name) : '?', color: leafColor, textColor: K.textOn(leafColor),
                    info: unlocked ? n(p.def) : t('mapLocked'), locked: !unlocked };
                })
              };
            })
          };
        })
      });
      if (ui.mapFocus) {
        var b = frame.querySelector('[data-node="' + ui.mapFocus + '"]');
        ui.mapFocus = null;
        if (b) b.focus();
      }
    }, 0);
    return frame;
  }

  /* ---------- Réglages, profils, sauvegardes ---------- */
  /* ---------- Mieux apprendre : révisions espacées, justesse des prévisions, conseil d'experts ---------- */
  function resById(id) { return P.resources.filter(function (r) { return r.id === id; })[0]; }
  function goReview(item) { S.view = 'guided'; ui.obj = item.obj; ui.selected = null; save(); startSession(item.act); render(); }
  function renderTips() {
    var box = el('section', { class: 'tips', 'aria-labelledby': 'tipstitle' });
    box.appendChild(el('h2', { id: 'tipstitle', text: t('tipsTitle') }));
    box.appendChild(el('p', { class: 'muted', text: t('tipsIntro') }));

    box.appendChild(el('h3', { text: t('reviewDueTitle') }));
    var due = K.dueReviews(S, S.current, today(), C.objects);
    if (!due.length) box.appendChild(el('p', { class: 'feedback info', id: 'reviewnone', text: t('reviewNone') }));
    else {
      var ul = el('ul', { class: 'duelist', id: 'duelist' });
      due.forEach(function (d) {
        ul.appendChild(el('li', { class: 'duerow' }, [
          el('span', { text: t('reviewItem', { object: n(obj(d.obj).name), activity: actLabel(d.act), date: d.due }) }),
          el('button', { type: 'button', class: 'btn', 'data-due': d.obj + '/' + d.act, text: t('reviewGo'), onclick: function () { goReview(d); } })
        ]));
      });
      box.appendChild(ul);
    }

    box.appendChild(el('h3', { text: t('calibTitle') }));
    var c = K.calibrationSummary(S, S.current, C.objects);
    box.appendChild(el('p', { id: 'calibsum', text: c.n ? t('calibSummary', { n: c.n, exact: c.exact, over: c.over, under: c.under }) : t('calibNone') }));

    box.appendChild(el('h3', { text: t('level') + ' 1 → 6' }));
    var ol = el('ol', { class: 'levellist' });
    P.levels.forEach(function (lv) {
      ol.appendChild(el('li', {}, [el('strong', { text: n(lv.name) + ' (' + n(lv.verb) + ') : ' }), n(lv.goal) + ' ', el('span', { class: 'muted', text: '[' + lv.acts.map(actLabel).join(', ') + ']' })]));
    });
    box.appendChild(ol);

    box.appendChild(el('h3', { text: t('expertsTitle') }));
    P.experts.forEach(function (e) {
      var kids = [
        el('summary', { text: n(e.name) }),
        el('p', {}, [el('strong', { text: t('expertPrinciple') + ' : ' }), n(e.principle)]),
        el('p', {}, [el('strong', { text: t('expertApp') + ' : ' }), n(e.app)]),
        el('p', { class: 'muted' }, [el('strong', { text: t('limit') + ' : ' }), n(e.limit)])
      ];
      if (e.res.length) {
        kids.push(el('p', { class: 'strong', text: t('expertMore') + ' :' }));
        kids.push(el('ul', {}, e.res.map(function (id) {
          var r = resById(id);
          return el('li', {}, [r.url ? el('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', text: r.title }) : r.title]);
        })));
      }
      box.appendChild(el('details', { class: 'panel expert', id: 'expert-' + e.id }, kids));
    });
    return box;
  }

  /* ---------- Ressources : bibliographie, webographie, vidéographie ---------- */
  var LIC_KEY = { ccbysa: 'licCcbysa', cc: 'licCc', free: 'licFree', paid: 'licPaid', check: 'licCheck' };
  var KIND_KEY = { bib: 'kindBib', web: 'kindWeb', video: 'kindVideo' };
  var TYPE_KEY = { article: 'typeArticle', book: 'typeBook', report: 'typeReport', pdf: 'typePdf', page: 'typePage', video: 'typeVideo' };
  function renderRes() {
    var f = ui.resF;
    function filter(id, label, key, options) {
      return select(id, label, [['', t('fAll')]].concat(options), f[key], function (v) { f[key] = v; render(); say(t('resCount', { n: K.filterResources(P.resources, f).length })); });
    }
    var box = el('section', { class: 'resources', 'aria-labelledby': 'restitle' });
    box.appendChild(el('h2', { id: 'restitle', text: t('resTitle') }));
    box.appendChild(el('p', { class: 'muted', text: t('resIntro') }));
    box.appendChild(el('div', { class: 'controls' }, [
      filter('fkind', t('fKind'), 'kind', Object.keys(KIND_KEY).map(function (k) { return [k, t(KIND_KEY[k])]; })),
      filter('flic', t('fLic'), 'lic', Object.keys(LIC_KEY).map(function (k) { return [k, t(LIC_KEY[k])]; })),
      filter('flevel', t('fLevel'), 'level', [1, 2, 3].map(function (k) { return [String(k), t('resLvl' + k)]; })),
      filter('flang', t('fLang'), 'lang', [['fr', t('langFr')], ['en', t('langEn')]]),
      filter('ftheme', t('fTheme'), 'theme', [['lexique', t('themeLexique')], ['apprendre', t('themeApprendre')]])
    ]));
    var list = K.filterResources(P.resources, f);
    box.appendChild(el('p', { class: 'muted', id: 'rescount', text: t('resCount', { n: list.length }) }));
    if (!list.length) box.appendChild(el('p', { class: 'feedback info', text: t('resNone') }));
    var ul = el('ul', { class: 'reslist' });
    list.forEach(function (r) {
      var badges = [t(KIND_KEY[r.kind]), t(TYPE_KEY[r.type]), t(r.lang === 'fr' ? 'langFr' : 'langEn'), t('resLvl' + r.level), t(r.theme === 'lexique' ? 'themeLexique' : 'themeApprendre')];
      ul.appendChild(el('li', { class: 'rescard', id: 'res-' + r.id }, [
        el('h3', { text: r.title, lang: r.lang }),
        el('p', { class: 'muted small', text: t('resBy', { by: r.by, year: r.year }) + (r.dur ? ' · ' + t('resDuration', { d: r.dur }) : '') }),
        el('p', { class: 'badges' }, badges.map(function (b) { return el('span', { class: 'badge', text: b }); }).concat([el('span', { class: 'badge lic-' + r.lic, text: t(LIC_KEY[r.lic]) })])),
        el('p', { text: n(r.note) }),
        el('p', { class: 'muted small', text: t(r.status === 'cited' ? 'resStatusCited' : 'resStatusSearch', { date: r.seen }) }),
        r.url
          ? el('div', { class: 'row' }, [el('a', { class: 'btn', href: r.url, target: '_blank', rel: 'noopener noreferrer', text: t('resOpen') + ' ↗' }), el('a', { class: 'btn', 'data-browser': 'brave', href: braveHref(r.url), rel: 'noopener noreferrer', text: t('resOpenBrave') + ' ↗' }), el('code', { class: 'url small', text: r.url })])
          : el('p', { class: 'muted small', text: t('resNoUrl') })
      ]));
    });
    box.appendChild(ul);
    box.appendChild(el('p', { class: 'muted small', text: t('resBraveHelp') }));
    box.appendChild(el('p', { class: 'warning', text: t('resLimit') }));
    return box;
  }

  // Android : l'adresse « intent » ouvre la page directement dans Brave.
  function braveHref(url) {
    var m = /^https:\/\/(.*)$/.exec(url);
    return 'intent://' + (m ? m[1] : url) + '#Intent;scheme=https;package=com.brave.browser;end';
  }

  function applySettings() {
    var h = document.documentElement;
    h.lang = S.lang;
    h.setAttribute('data-size', S.settings.size);
    h.classList.toggle('dys', S.settings.dyslexia);
    h.classList.toggle('hc', S.settings.contrast);
    h.classList.toggle('noanim', S.settings.noAnim);
    document.title = t('appTitle');
  }
  function toggle(id, key) {
    return el('div', { class: 'cbrow' }, [
      el('input', { type: 'checkbox', id: id, checked: S.settings[key], onchange: function (e) { S.settings[key] = e.target.checked; save(); render(); } }),
      el('label', { for: id, text: t(key === 'dyslexia' ? 'dyslexia' : key === 'contrast' ? 'contrast' : 'noAnim') })
    ]);
  }
  function download(name, data, type) {
    var blob = new Blob([data], { type: type });
    var a = el('a', { href: URL.createObjectURL(blob), download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function exportZip() {
    var zip = K.makeZip([
      { name: 'sauvegarde.json', data: JSON.stringify(S, null, 2) },
      { name: 'LISEZMOI.txt', data: 'Sauvegarde du dictionnaire visuel (la maison). Pour la restaurer : bouton « Restaurer (ZIP) ».\r\n' }
    ]);
    download('dictionnaire-visuel-sauvegarde.zip', zip, 'application/zip');
  }
  function importZip(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var files = K.readZip(new Uint8Array(reader.result));
        var f = files.filter(function (x) { return x.name === 'sauvegarde.json'; })[0];
        var st = f && K.sanitizeState(JSON.parse(K.fromUtf8(f.data)));
        if (!st) throw new Error('invalide');
        S = st; save(); ui.notice = ''; ui.dataMsg = t('importOk'); render(); say(t('importOk'));
      } catch (e) { ui.dataMsg = t('importFail'); say(t('importFail')); render(); }
    };
    reader.readAsArrayBuffer(file);
  }
  function exportCsv() {
    var rows = [['pseudo', 'piece', 'objet', 'niveau', 'activite', 'vu', 'termine', 'score_premier_coup', 'total', 'prevision', 'bilan', 'aide', 'date', 'prochaine_revision']];
    S.profiles.forEach(function (pr) {
      C.objects.forEach(function (o) {
        var p = (S.progress[pr.id] || {})[o.id] || {};
        K.GRADED.forEach(function (a) {
          var r = p[a] || {};
          rows.push([pr.pseudo || t('guest'), room(o.room).name.fr, o.name.fr, levelOf(a).id, a, p.seen ? 1 : 0, r.done ? 1 : 0, r.score === undefined ? '' : r.score, r.total === undefined ? '' : r.total,
            r.pred === undefined ? '' : r.pred, r.bilan || '', r.help || '', r.at || '', r.review ? r.review.due : '']);
        });
      });
    });
    download('dictionnaire-visuel-classe.csv', K.toCsv(rows), 'text/csv;charset=utf-8');
  }
  function renderProgress() {
    var head = el('tr', {}, [el('th', { scope: 'col', text: t('object') })].concat(C.activities.map(function (a) { return el('th', { scope: 'col', text: actLabel(a) }); })));
    var rows = [];
    C.rooms.forEach(function (r) {
      rows.push(el('tr', { class: 'roomrow' }, [el('th', { scope: 'colgroup', colspan: String(C.activities.length + 1), text: n(r.name) })]));
      roomObjects(r.id).forEach(function (o) { rows.push(progressRow(o)); });
    });
    return el('div', { class: 'tablewrap' }, [el('table', {}, [el('caption', { text: t('progress') }), el('thead', {}, [head]), el('tbody', {}, rows)])]);
  }
  function progressRow(o) {
      var p = prog(o.id);
      return el('tr', {}, [el('th', { scope: 'row', text: n(o.name) })].concat(C.activities.map(function (a) {
        if (a === 'discover') return el('td', { text: p.seen ? '✓ ' + t('seen') : '–' });
        return el('td', { text: p[a] && p[a].done ? '✓ ' + p[a].score + '/' + p[a].total : '–' });
      })));
  }

  function renderNewProfile() {
    function create(e) {
      e.preventDefault();
      var input = document.getElementById('pseudo');
      var pseudo = (input.value || '').trim().slice(0, 40);
      if (!pseudo) { ui.profileMsg = t('pseudoEmpty'); say(ui.profileMsg); render(); return; }
      var id = 'p' + Date.now();
      S.profiles.push({ id: id, pseudo: pseudo });
      S.current = id; ui.newProfile = false; ui.profileMsg = '';
      save(); startSession('discover'); render();
      var sel = document.getElementById('profsel'); if (sel) sel.focus();
    }
    return el('form', { class: 'panel newprofile', id: 'newprofile', onsubmit: create }, [
      el('label', { for: 'pseudo', text: t('pseudoPrompt') }),
      el('div', { class: 'row' }, [
        el('input', { type: 'text', id: 'pseudo', maxlength: '40', autocomplete: 'off' }),
        el('button', { type: 'submit', class: 'btn primary', id: 'pseudook', text: t('create') }),
        el('button', { type: 'button', class: 'btn', id: 'pseudocancel', text: t('cancel'), onclick: function () { ui.newProfile = false; render(); } })
      ]),
      ui.profileMsg ? el('p', { class: 'feedback info', text: ui.profileMsg }) : null
    ]);
  }

  function renderHeader() {
    var profOpts = S.profiles.map(function (p) { return [p.id, p.pseudo || t('guest')]; }).concat([['__new', t('newProfile')]]);
    var file = el('input', { type: 'file', id: 'importfile', accept: '.zip,application/zip', class: 'sr-only', onchange: function (e) { if (e.target.files[0]) importZip(e.target.files[0]); } });
    return el('header', {}, [
      el('h1', { text: t('appTitle') }),
      el('div', { class: 'controls' }, [
        select('langsel', t('language'), C.langs.map(function (l) { return [l.id, l.name + (l.auto ? ' [auto]' : '')]; }), S.lang, function (v) {
          S.lang = v; save();
          if (session && session.act === 'check' && !session.done) startSession('check');
          render();
        }),
        select('profsel', t('profile'), profOpts, S.current, function (v) {
          // pas de prompt() : il est bloqué dans certains cadres (page en ligne) ; champ dans la page
          if (v === '__new') { ui.newProfile = true; ui.profileMsg = ''; ui.focusPseudo = true; render(); return; }
          S.current = v; ui.newProfile = false;
          save(); startSession('discover'); render();
        }),
        select('viewsel', t('view'), [['guided', t('viewGuided')], ['free', t('viewFree')], ['map', t('viewMap')], ['tips', t('viewTips')], ['res', t('viewRes')]], S.view, function (v) { S.view = v; ui.freeOpen = false; save(); render(); })
      ]),
      ui.newProfile ? renderNewProfile() : null,
      el('details', { class: 'panel', id: 'settings', open: ui.settingsOpen }, [
        el('summary', { text: t('settings'), onclick: function () { ui.settingsOpen = !ui.settingsOpen; } }),
        select('sizesel', t('textSize'), [['normal', t('sizeNormal')], ['large', t('sizeLarge')], ['xlarge', t('sizeXLarge')]], S.settings.size, function (v) { S.settings.size = v; save(); render(); }),
        toggle('dys', 'dyslexia'), toggle('hc', 'contrast'), toggle('noanim', 'noAnim'),
        renderSound()
      ]),
      el('details', { class: 'panel', id: 'datapanel', open: ui.dataOpen }, [
        el('summary', { text: t('progress') + ' · ' + t('data'), onclick: function () { ui.dataOpen = !ui.dataOpen; } }),
        renderProgress(),
        ui.dataMsg ? el('p', { class: 'feedback info', role: 'status', text: ui.dataMsg }) : null,
        CAN_DOWNLOAD ? null : el('p', { class: 'muted', text: t('noDownload') }),
        el('div', { class: 'row' }, [
          CAN_DOWNLOAD ? el('button', { type: 'button', class: 'btn', id: 'expzip', text: t('exportZip'), onclick: exportZip }) : null,
          el('label', { for: 'importfile', class: 'btn', id: 'impzip', tabindex: '0', role: 'button', onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } } }, [t('importZip')]),
          file,
          CAN_DOWNLOAD ? el('button', { type: 'button', class: 'btn', id: 'expcsv', text: t('exportCsv'), onclick: exportCsv }) : null
        ]),
        el('p', { class: 'warning', text: t('csvWarning') })
      ]),
      S.lang !== 'fr' ? el('p', { class: 'autonotice', text: t('autoNotice') }) : null
    ]);
  }

  function render() {
    var focusId = document.activeElement && document.activeElement.id;
    applySettings();
    root.textContent = '';
    root.appendChild(renderHeader());
    var main = el('main', { id: 'main' });
    if (S.view === 'map') { main.appendChild(el('h2', { class: 'sr-only', text: t('viewMap') })); main.appendChild(renderMap()); }
    else if (S.view === 'tips') main.appendChild(renderTips());
    else if (S.view === 'res') main.appendChild(renderRes());
    else if (S.view === 'free') main.appendChild(renderFree());
    else main.appendChild(renderGuided());
    root.appendChild(main);
    root.appendChild(el('footer', { text: t('footer') + ' · v' + APP_CONFIG.version }));
    if (ui.focusPseudo) { ui.focusPseudo = false; focusId = 'pseudo'; }
    if (focusId) {
      var f = document.getElementById(focusId);
      if (f) f.focus();
      else if (session && session.feedback.length) { var nq = document.getElementById('nextq') || document.getElementById('validate'); if (nq) nq.focus(); }
    } else if (session && document.getElementById('nextq')) document.getElementById('nextq').focus();
  }

  function boot() {
    root = document.getElementById('app');
    if (synth() && synth().addEventListener) synth().addEventListener('voiceschanged', function () { if (ui.settingsOpen) render(); });
    live = document.getElementById('live');
    render();
    K.openStore('dictionnaire-visuel-maison').then(function (s) {
      store = s;
      return s.get('state');
    }).then(function (saved) {
      var st = K.sanitizeState(saved);
      if (st) S = st;
      startSession('discover');
      render();
    }).catch(function () { startSession('discover'); render(); });
  }

  window.APP = { boot: boot, state: function () { return S; }, ui: ui, startSession: function (a) { startSession(a); render(); }, session: function () { return session; } };
  // version web : le service worker garde l'appli sur l'appareil (sans lui, la page marche quand même)
  if (APP_CONFIG.target === 'web' && typeof navigator !== 'undefined' && navigator.serviceWorker) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* hors HTTPS : pas d'installation */ }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
