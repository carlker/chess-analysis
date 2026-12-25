(function () {
  'use strict';
  var C = ChessCore, R = Review, CL = R.CLASSES;
  var $ = function (id) { return document.getElementById(id); };
  var GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  var VS = '︎';
  var SAMPLE = '[Event "Paris Opera"]\n[Site "Paris FRA"]\n[Date "1858.11.02"]\n[White "Paul Morphy"]\n[Black "Duke Karl / Count Isouard"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
  var SOURCES = [
    'https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js',
    'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js',
    'https://unpkg.com/stockfish.js@10.0.2/stockfish.js'
  ];

  var S = {
    game: null, evals: [], cl: null, sum: null, ply: 0, flipped: false, mode: 'game',
    explore: null, retry: null, showBest: false, analyzing: false, progress: 0, depth: 14,
    persp: 'w', live: null, selected: null, token: 0, savedId: null, pendingPromo: null
  };
  function store(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  /* ---------------- Engine ---------------- */
  var Engine = {
    w: null, name: 'Loading engine…', ready: false, isFallback: false, handler: null, chain: Promise.resolve(), current: null, liveJob: null,
    start: function () {
      var self = this, i = 0;
      function next() {
        if (i >= SOURCES.length) return self.startFallback();
        var src = SOURCES[i++];
        var blob = new Blob(['importScripts("' + src + '");'], { type: 'application/javascript' });
        var w;
        try { w = new Worker(URL.createObjectURL(blob)); } catch (e) { return next(); }
        return self.handshake(w, 25000).then(function () { self.name = 'Stockfish 10'; }, function () { try { w.terminate(); } catch (e) { } return next(); });
      }
      setStatus('Loading Stockfish…', '');
      return next().then(function () { self.ready = true; setStatus(self.name + (self.isFallback ? ' (Stockfish unavailable)' : ' ready'), self.isFallback ? 'warn' : 'ok'); onEngineReady(); });
    },
    startFallback: function () {
      var self = this;
      var src = $('core-src').textContent + '\n' + $('fallback-src').textContent;
      var w = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' })));
      self.isFallback = true;
      return self.handshake(w, 10000).then(function () { self.name = 'Built-in engine'; });
    },
    handshake: function (w, timeout) {
      var self = this;
      return new Promise(function (res, rej) {
        var done = false;
        var t = setTimeout(function () { if (!done) { done = true; rej(new Error('timeout')); } }, timeout);
        w.onerror = function (e) { if (e && e.preventDefault) e.preventDefault(); if (!done) { done = true; clearTimeout(t); rej(new Error('worker error')); } };
        w.onmessage = function (e) {
          String(e.data).split('\n').forEach(function (line) {
            line = line.trim(); if (!line) return;
            if (!done) {
              if (line === 'uciok') { w.postMessage('setoption name Hash value 32'); w.postMessage('isready'); }
              else if (line === 'readyok') { done = true; clearTimeout(t); self.w = w; w.onmessage = function (ev) { String(ev.data).split('\n').forEach(function (l) { l = l.trim(); if (l && self.handler) self.handler(l); }); }; res(); }
              return;
            }
          });
        };
        w.postMessage('uci');
      });
    },
    send: function (c) { this.w.postMessage(c); },
    // queue a search; returns promise of {lines:[{depth,cp,mate,pv}]} (side-to-move perspective)
    analyze: function (fen, depth, multipv, onInfo, job) {
      var self = this;
      job = job || {};
      var p = self.chain.then(function () {
        if (job.cancelled) return null;
        return new Promise(function (res) {
          var best = {}, timer = null;
          function collect() { return { lines: Object.keys(best).sort(function (a, b) { return a - b; }).map(function (k) { return best[k]; }) }; }
          self.current = job;
          self.handler = function (line) {
            if (line.indexOf('info') === 0 && line.indexOf(' pv ') > 0 && line.indexOf('bound') < 0) {
              var t = line.split(' ');
              var g = function (k) { var i = t.indexOf(k); return i >= 0 ? t[i + 1] : null; };
              var mpv = +(g('multipv') || 1), si = t.indexOf('score');
              if (si < 0) return;
              var kind = t[si + 1], val = +t[si + 2];
              best[mpv] = { depth: +g('depth'), cp: kind === 'cp' ? val : null, mate: kind === 'mate' ? val : null, pv: t.slice(t.indexOf('pv') + 1) };
              if (onInfo && !job.cancelled) { clearTimeout(timer); timer = setTimeout(function () { onInfo(collect()); }, 60); }
            } else if (line.indexOf('bestmove') === 0) {
              clearTimeout(timer);
              self.handler = null; self.current = null;
              res(collect());
            }
          };
          self.send('setoption name MultiPV value ' + multipv);
          self.send('position fen ' + fen);
          self.send('go depth ' + (self.isFallback ? Math.min(depth, 5) : depth));
        });
      });
      self.chain = p.catch(function () { });
      return p;
    },
    stop: function () { if (this.current && this.w) this.send('stop'); },
    live: function (fen, cb) {
      if (!this.ready || S.analyzing) return;
      if (this.liveJob) { this.liveJob.cancelled = true; if (this.current === this.liveJob) this.stop(); }
      var job = { live: true };
      this.liveJob = job;
      var pos = new C.Position(fen);
      var term = R.terminalEval(pos);
      if (term) { cb(term, true); return; }
      this.analyze(fen, this.isFallback ? 5 : 18, 3, function (raw) { if (!job.cancelled) cb(R.normalize(pos, raw), false); }, job)
        .then(function (raw) { if (raw && !job.cancelled) cb(R.normalize(pos, raw), true); });
    },
    stopLive: function () { if (this.liveJob) { this.liveJob.cancelled = true; if (this.current === this.liveJob) this.stop(); this.liveJob = null; } }
  };
  function setStatus(t, cls) { var p = $('engine'); p.textContent = t; p.className = 'pill ' + (cls || ''); }
  function onEngineReady() {
    if (S.game && !S.evals.length && !S.analyzing) analyzeGame();
    requestLive();
    renderAll();
  }

  /* ---------------- Game loading & analysis ---------------- */
  function loadText(text, opts) {
    text = (text || '').trim();
    if (!text) throw new Error('Paste a PGN or FEN first.');
    var g;
    if (/^[rnbqkpRNBQKP1-8]+(\/[rnbqkpRNBQKP1-8]+){7}\s+[wb]/.test(text) && text.indexOf('[') < 0) {
      g = C.parsePGN('[SetUp "1"]\n[FEN "' + text + '"]\n*');
      g.headers.White = g.headers.White || 'White'; g.headers.Black = g.headers.Black || 'Black';
    } else {
      // take first game only
      var parts = text.split(/\n\s*\n(?=\[Event)/);
      g = C.parsePGN(parts[0]);
    }
    S.token++;
    if (S.analyzing) { Engine.stop(); S.analyzing = false; }
    Engine.stopLive();
    S.game = g; S.evals = []; S.cl = null; S.sum = null; S.mode = 'game'; S.explore = null; S.retry = null; S.selected = null;
    S.ply = 0; S.savedId = (opts && opts.id) || null;
    var me = (store('gr.me') || '').toLowerCase();
    S.persp = me && (g.headers.Black || '').toLowerCase() === me ? 'b' : 'w';
    S.flipped = S.persp === 'b';
    buildMoveList();
    if (opts && opts.evals) { S.evals = opts.evals; finishAnalysis(false); }
    else if (g.moves.length) { if (Engine.ready) analyzeGame(); }
    else { S.mode = 'game'; requestLive(); }
    switchTab(g.moves.length ? 'review' : 'moves');
    renderAll();
  }

  function analyzeGame() {
    var g = S.game; if (!g || !Engine.ready) return;
    var tok = ++S.token;
    Engine.stopLive();
    S.analyzing = true; S.progress = 0; S.evals = new Array(g.positions.length); S.cl = null; S.sum = null;
    Engine.send('ucinewgame');
    var depth = S.depth, i = 0, t0 = Date.now();
    function step() {
      if (tok !== S.token) return;
      if (i >= g.positions.length) { S.analyzing = false; finishAnalysis(true); return; }
      var pos = g.positions[i];
      var term = R.terminalEval(pos);
      if (term) { S.evals[i] = term; i++; S.progress = i / g.positions.length; renderProgress(t0); return step(); }
      Engine.analyze(pos.fen(), depth, 2).then(function (raw) {
        if (tok !== S.token) return;
        S.evals[i] = R.normalize(pos, raw || { lines: [] });
        i++; S.progress = i / g.positions.length; renderProgress(t0);
        renderEvalBar(); renderGraph();
        step();
      });
    }
    renderAll();
    step();
  }
  function finishAnalysis(save) {
    var g = S.game;
    S.cl = R.classify(g, S.evals);
    g._book = S.cl.book;
    S.sum = R.summarize(g, S.cl);
    S.analyzing = false;
    buildMoveList();
    if (save) saveRecent();
    renderAll();
    requestLive();
  }

  /* ---------------- Recent games ---------------- */
  function compactEvals(evals) {
    return evals.map(function (e) {
      if (!e) return null;
      return { cp: e.cp, mate: e.mate, wp: Math.round(e.wp * 100) / 100, terminal: e.terminal, winner: e.winner, lines: (e.lines || []).map(function (l) { return { uci: l.uci, san: l.san, cp: l.cp, mate: l.mate, wp: Math.round(l.wp * 100) / 100, pv: l.pv.slice(0, 8) }; }) };
    });
  }
  function pgnOf(g) {
    var h = g.headers, s = Object.keys(h).map(function (k) { return '[' + k + ' "' + String(h[k]).replace(/"/g, '\\"') + '"]'; }).join('\n') + '\n\n';
    var parts = [];
    g.moves.forEach(function (m, i) {
      var pos = g.positions[i];
      if (m.color === 'w') parts.push(pos.full + '.'); else if (i === 0) parts.push(pos.full + '...');
      parts.push(m.san);
      if (m.clock != null) parts.push('{[%clk ' + clk(m.clock) + ']}');
    });
    parts.push(g.result || '*');
    return s + parts.join(' ');
  }
  function clk(t) { var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return h + ':' + (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + (Math.round(s * 10) / 10); }
  function saveRecent() {
    var g = S.game, list = store('gr.recent') || [];
    var id = S.savedId || ('g' + Date.now());
    S.savedId = id;
    list = list.filter(function (x) { return x.id !== id; });
    list.unshift({ id: id, t: Date.now(), white: g.headers.White || 'White', black: g.headers.Black || 'Black', result: g.result, opening: S.cl.book.name, depth: S.depth, engine: Engine.name, accW: S.sum.w.accuracy, accB: S.sum.b.accuracy, pgn: pgnOf(g), evals: compactEvals(S.evals) });
    list = list.slice(0, 10);
    while (list.length && store('gr.recent', list) === undefined && false) list.pop();
    try { localStorage.setItem('gr.recent', JSON.stringify(list)); } catch (e) { try { localStorage.setItem('gr.recent', JSON.stringify(list.slice(0, 3))); } catch (e2) { } }
    renderRecent();
  }

  /* ---------------- Position helpers ---------------- */
  function curPos() {
    if (S.mode === 'retry' && S.retry) return S.retry.pos;
    if (S.mode === 'explore' && S.explore) return S.explore.positions[S.explore.idx];
    if (S.game) return S.game.positions[S.ply];
    return new C.Position();
  }
  function curLastMove() {
    if (S.mode === 'retry' && S.retry) return S.retry.last || null;
    if (S.mode === 'explore' && S.explore) return S.explore.idx > 0 ? S.explore.moves[S.explore.idx - 1] : (S.explore.base > 0 ? S.game.moves[S.explore.base - 1] : null);
    if (S.game && S.ply > 0) return S.game.moves[S.ply - 1];
    return null;
  }
  function curEval() {
    if (S.mode === 'explore' || S.mode === 'retry') return S.live;
    return S.evals[S.ply] || (S.ply === 0 || !S.analyzing ? S.live : null);
  }
  function infoAt(ply) { return S.cl && ply > 0 ? S.cl.moves[ply - 1] : null; }

  /* ---------------- Board ---------------- */
  var boardEl, sqEls = [], drag = null;
  function buildBoard() {
    boardEl = $('board');
    var g = document.createElement('div'); g.className = 'sqs'; g.id = 'sqs';
    for (var i = 0; i < 64; i++) { var d = document.createElement('div'); d.className = 'sq'; g.appendChild(d); sqEls.push(d); }
    boardEl.appendChild(g);
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 8 8'); svg.setAttribute('class', 'arrows'); svg.id = 'arrows';
    boardEl.appendChild(svg);
    boardEl.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', function () { endDrag(); });
  }
  // visual index (0 = top-left) -> square
  function visToSq(v) { var row = v >> 3, col = v & 7; return S.flipped ? row * 8 + (7 - col) : (7 - row) * 8 + col; }
  function sqToVis(s) { var r = s >> 3, f = s & 7; return S.flipped ? r * 8 + (7 - f) : (7 - r) * 8 + f; }
  function sqCenter(s) { var v = sqToVis(s); return { x: (v & 7) + 0.5, y: (v >> 3) + 0.5 }; }
  function sqFromPoint(x, y) {
    var r = boardEl.getBoundingClientRect();
    var col = Math.floor((x - r.left) / r.width * 8), row = Math.floor((y - r.top) / r.height * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return -1;
    return visToSq(row * 8 + col);
  }
  function iconHTML(cls, extra) {
    var c = CL[cls]; if (!c) return '';
    var inner = cls === 'book' ? '<svg viewBox="0 0 24 24" fill="#fff"><path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5zm-1 10.3C9.4 16 7.3 15.7 5 15.9V7c2.4-.1 4.4.3 6 1.3zm8-.9c-2.3-.2-4.4.1-6 .9V8.3c1.6-1 3.6-1.4 6-1.3z"/></svg>' : c.icon;
    return '<span class="ci ' + (extra || '') + '" style="background:' + c.color + '" title="' + c.label + '">' + inner + '</span>';
  }
  function renderBoard() {
    var pos = curPos(), last = curLastMove(), info = null;
    if (S.mode === 'game') info = infoAt(S.ply);
    if (S.mode === 'explore' && S.explore && S.explore.idx === 0) info = infoAt(S.explore.base);
    var legalTargets = {};
    if (S.selected != null) pos.moves().forEach(function (m) { if (m.from === S.selected) legalTargets[m.to] = m; });
    var tintColor = info && info.cls ? hexA(CL[info.cls].color, .5) : 'rgba(255,236,94,.42)';
    for (var v = 0; v < 64; v++) {
      var s = visToSq(v), el = sqEls[v], p = pos.board[s];
      var light = ((s >> 3) + (s & 7)) % 2 === 1;
      var html = '<div class="tint"' + (last && (last.from === s || last.to === s) ? ' style="background:' + tintColor + '"' : '') + '></div>';
      var row = v >> 3, col = v & 7;
      if (col === 0) html += '<span class="co r">' + ((s >> 3) + 1) + '</span>';
      if (row === 7) html += '<span class="co f">' + 'abcdefgh'[s & 7] + '</span>';
      if (p) html += '<span class="pc ' + C.colorOf(p) + '">' + GLYPH[p.toLowerCase()] + VS + '</span>';
      if (legalTargets[s]) html += p ? '<div class="ring"></div>' : '<div class="dot"></div>';
      if (info && info.cls && last && last.to === s) html += '<div class="badge" style="background:' + CL[info.cls].color + '">' + (info.cls === 'book' ? iconHTML('book').replace(/^<span[^>]*>|<\/span>$/g, '') : CL[info.cls].icon) + '</div>';
      el.className = 'sq ' + (light ? 'l' : 'd') + (S.selected === s ? ' sel' : '') + (drag && drag.from === s && drag.moved ? ' drag-src' : '');
      el.innerHTML = html;
    }
    renderArrows(info);
  }
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function arrowSVG(from, to, color) {
    var a = sqCenter(from), b = sqCenter(to), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    var ux = dx / len, uy = dy / len, hw = 0.22, hl = 0.36, w = 0.085;
    var ex = b.x - ux * hl, ey = b.y - uy * hl, sx = a.x + ux * 0.18, sy = a.y + uy * 0.18;
    var px = -uy, py = ux;
    var pts = [[sx + px * w, sy + py * w], [ex + px * w, ey + py * w], [ex + px * hw, ey + py * hw], [b.x, b.y], [ex - px * hw, ey - py * hw], [ex - px * w, ey - py * w], [sx - px * w, sy - py * w]];
    return '<polygon points="' + pts.map(function (p) { return p[0].toFixed(3) + ',' + p[1].toFixed(3); }).join(' ') + '" fill="' + color + '" opacity=".82"/>';
  }
  function renderArrows(info) {
    var html = '', ev;
    if (S.mode === 'game' && info && info.cls && ['best', 'book', 'forced', 'brilliant', 'great'].indexOf(info.cls) < 0 && !info.isBest) {
      var b = S.evals[S.ply - 1] && S.evals[S.ply - 1].lines[0];
      if (b) html += arrowSVG(C.sqIdx(b.uci.slice(0, 2)), C.sqIdx(b.uci.slice(2, 4)), '#81b64c');
    }
    if (S.mode === 'retry' && S.retry && S.retry.reveal) {
      var rb = S.evals[S.retry.ply - 1].lines[0];
      html += arrowSVG(C.sqIdx(rb.uci.slice(0, 2)), C.sqIdx(rb.uci.slice(2, 4)), '#81b64c');
    }
    if (S.showBest && S.mode !== 'retry') {
      ev = curEval();
      var l = ev && ev.lines && ev.lines[0];
      if (l) html += arrowSVG(C.sqIdx(l.uci.slice(0, 2)), C.sqIdx(l.uci.slice(2, 4)), '#4f8fd9');
    }
    $('arrows').innerHTML = html;
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    if (S.pendingPromo) return;
    var s = sqFromPoint(e.clientX, e.clientY); if (s < 0) return;
    var pos = curPos(), p = pos.board[s];
    if (S.selected != null && S.selected !== s) {
      var mv = pos.moves().filter(function (m) { return m.from === S.selected && m.to === s; });
      if (mv.length) { e.preventDefault(); S.selected = null; tryMove(mv); return; }
    }
    if (p && C.colorOf(p) === pos.turn && canMove()) {
      e.preventDefault();
      var wasSel = S.selected === s;
      S.selected = s;
      drag = { from: s, x: e.clientX, y: e.clientY, moved: false, wasSel: wasSel, piece: p };
      renderBoard();
    } else { S.selected = null; renderBoard(); }
  }
  function onMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      var g = document.createElement('span');
      g.className = 'ghost pc ' + C.colorOf(drag.piece);
      g.textContent = GLYPH[drag.piece.toLowerCase()] + VS;
      var w = boardEl.getBoundingClientRect().width;
      g.style.fontSize = (w / 8 * 0.86) + 'px';
      g.style.webkitTextStroke = drag.piece === drag.piece.toUpperCase() ? (w * 0.0035) + 'px #2b2926' : '';
      document.body.appendChild(g); drag.ghost = g;
      renderBoard();
    }
    drag.ghost.style.left = e.clientX + 'px'; drag.ghost.style.top = e.clientY + 'px';
  }
  function onUp(e) {
    if (!drag) return;
    var d = drag;
    if (d.moved) {
      var s = sqFromPoint(e.clientX, e.clientY);
      endDrag();
      var mv = curPos().moves().filter(function (m) { return m.from === d.from && m.to === s; });
      if (mv.length) { S.selected = null; tryMove(mv); return; }
      renderBoard();
    } else {
      endDrag();
      if (d.wasSel) { S.selected = null; renderBoard(); }
    }
  }
  function endDrag() { if (drag && drag.ghost) drag.ghost.remove(); drag = null; }
  function canMove() { return S.mode === 'retry' ? !(S.retry && (S.retry.busy || S.retry.solved)) : true; }
  function tryMove(list) {
    if (list.length > 1 && list[0].promotion) {
      var pos = curPos(), col = pos.turn;
      S.pendingPromo = list;
      var box = document.createElement('div'); box.className = 'promo'; box.id = 'promo';
      ['q', 'r', 'b', 'n'].forEach(function (t) {
        var b = document.createElement('button');
        b.innerHTML = '<span class="pc ' + col + '" style="font-size:12cqw">' + GLYPH[t] + VS + '</span>';
        b.onclick = function (ev) { ev.stopPropagation(); box.remove(); S.pendingPromo = null; userMove(list.filter(function (m) { return m.promotion === t; })[0]); };
        box.appendChild(b);
      });
      box.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); if (ev.target === box) { box.remove(); S.pendingPromo = null; renderBoard(); } });
      boardEl.appendChild(box);
      return;
    }
    userMove(list[0]);
  }
  function mkMove(pos, m) { return { san: pos.san(m), uci: m.uci, from: m.from, to: m.to, piece: m.piece, captured: m.captured, promotion: m.promotion, flags: m.flags, color: pos.turn }; }
  function userMove(m) {
    var pos = curPos();
    if (S.mode === 'retry') return retryMove(m);
    if (S.mode === 'game') {
      var gm = S.game && S.game.moves[S.ply];
      if (gm && gm.uci === m.uci) { S.ply++; afterNav(); return; }
      S.mode = 'explore';
      S.explore = { base: S.ply, positions: [pos], moves: [], idx: 0 };
    }
    var ex = S.explore;
    if (ex.idx < ex.moves.length && ex.moves[ex.idx].uci === m.uci) { ex.idx++; afterNav(); return; }
    ex.moves = ex.moves.slice(0, ex.idx); ex.positions = ex.positions.slice(0, ex.idx + 1);
    ex.moves.push(mkMove(ex.positions[ex.idx], m));
    ex.positions.push(ex.positions[ex.idx].after(m));
    ex.idx++;
    afterNav();
  }

  /* ---------------- Navigation ---------------- */
  function go(ply) {
    if (!S.game) return;
    if (S.mode === 'retry') exitRetry();
    if (S.mode === 'explore') { S.mode = 'game'; S.explore = null; }
    S.ply = Math.max(0, Math.min(S.game.moves.length, ply));
    afterNav();
  }
  function step(d) {
    if (S.mode === 'explore' && S.explore) {
      var ni = S.explore.idx + d;
      if (ni < 0) { go(S.explore.base - 1); return; }
      if (ni > S.explore.moves.length) return;
      S.explore.idx = ni; afterNav(); return;
    }
    if (S.mode === 'retry') return;
    go(S.ply + d);
  }
  function afterNav() {
    S.selected = null;
    S.live = null;
    renderAll();
    requestLive();
    var cur = document.querySelector('.mlist .m.cur');
    if (cur && $('p-moves').classList.contains('act')) {
      var box = $('p-moves'), r = cur.getBoundingClientRect(), br = box.getBoundingClientRect();
      if (r.top < br.top + 120 || r.bottom > br.bottom - 10) box.scrollTop += r.top - br.top - box.clientHeight / 2;
    }
  }
  var liveTimer = null;
  function requestLive() {
    clearTimeout(liveTimer);
    if (!Engine.ready || S.analyzing) return;
    if (S.mode === 'game' && S.evals[S.ply] && S.evals[S.ply].lines && S.evals[S.ply].lines.length >= 2 && !S.wantDeep) { Engine.stopLive(); return; }
    if (S.mode === 'retry') return;
    liveTimer = setTimeout(function () {
      var fen = curPos().fen();
      Engine.live(fen, function (ev) { if (curPos().fen() !== fen) return; S.live = ev; renderEvalBar(); renderCoach(); renderLines(); renderArrows(S.mode === 'game' ? infoAt(S.ply) : null); });
    }, 120);
  }

  /* ---------------- Retry ---------------- */
  function startRetry(ply) {
    var info = infoAt(ply); if (!info) return;
    Engine.stopLive();
    S.mode = 'retry'; S.explore = null;
    S.retry = { ply: ply, pos: S.game.positions[ply - 1].clone(), msg: 'Find a better move for ' + (info.color === 'w' ? 'White' : 'Black') + '.', state: 'ask', tries: 0 };
    S.ply = ply;
    switchTab('moves');
    renderAll();
  }
  function exitRetry() { S.mode = 'game'; S.retry = null; }
  function retryMove(m) {
    var R0 = S.retry, before = S.evals[R0.ply - 1], c = R0.pos.turn;
    var base = R0.pos;
    var mv = mkMove(base, m);
    R0.pos = base.after(m); R0.last = mv; R0.tries++;
    var bestWp = R.wpFor(before, c);
    var known = before.lines.filter(function (l) { return l.uci === m.uci; })[0];
    function verdict(wp) {
      var loss = Math.max(0, bestWp - wp);
      if (loss < 5) {
        R0.state = 'ok'; R0.solved = true;
        R0.msg = (m.uci === before.lines[0].uci ? 'Correct! ' + mv.san + ' is the best move.' : 'Good find! ' + mv.san + ' also works.');
      } else {
        R0.state = 'bad';
        R0.msg = mv.san + ' isn\'t it (' + (loss < 10 ? 'inaccuracy' : loss < 20 ? 'mistake' : 'blunder') + '). Try again!';
        setTimeout(function () { if (S.retry === R0 && !R0.solved) { R0.pos = base; R0.last = null; renderBoard(); } }, 1100);
      }
      R0.busy = false;
      renderAll();
    }
    if (known) return verdict(known.wp != null ? (c === 'w' ? known.wp : 100 - known.wp) : 0);
    var term = R.terminalEval(R0.pos);
    if (term) return verdict(c === 'w' ? term.wp : 100 - term.wp);
    if (!Engine.ready || S.analyzing) { R0.msg = 'Engine is busy — try the move again in a moment.'; R0.pos = base; R0.last = null; renderAll(); return; }
    R0.busy = true; R0.msg = 'Checking ' + mv.san + '…'; R0.state = 'ask';
    renderAll();
    var pos = R0.pos;
    Engine.analyze(pos.fen(), Math.min(S.depth, 13), 1).then(function (raw) {
      if (S.retry !== R0) return;
      var ev = R.normalize(pos, raw || { lines: [] });
      verdict(c === 'w' ? ev.wp : 100 - ev.wp);
    });
  }
  function revealRetry() {
    var R0 = S.retry; if (!R0) return;
    var before = S.evals[R0.ply - 1], b = before.lines[0];
    var base = S.game.positions[R0.ply - 1], m = C.uciToMove(base, b.uci);
    R0.pos = base.after(m); R0.last = mkMove(base, m); R0.solved = true; R0.state = 'ok'; R0.reveal = true;
    R0.msg = 'The best move was ' + b.san + '.';
    renderAll();
  }

  /* ---------------- Rendering ---------------- */
  function renderAll() {
    renderBoard(); renderPlayers(); renderEvalBar(); renderCoach(); renderLines(); renderGraph(); markMoveList(); renderReview(); renderControls();
  }
  function renderEvalBar() {
    var e = curEval(), bar = $('evalbar'), fill = bar.querySelector('.fill'), lbl = bar.querySelector('.lbl');
    var wp = e ? e.wp : 50;
    if (e && e.mate != null) wp = e.mate > 0 ? 100 : 0;
    var h = Math.max(4, Math.min(96, wp));
    if (e && e.terminal === 'checkmate') h = e.winner === 'w' ? 100 : 0;
    bar.classList.toggle('flip', S.flipped);
    fill.style.height = (S.flipped ? 100 - h : h) + '%';
    if (S.flipped) { fill.style.background = '#f4f2ee'; fill.style.top = 'auto'; fill.style.bottom = '0'; fill.style.height = h + '%'; bar.style.transform = 'rotate(180deg)'; lbl.style.transform = 'rotate(180deg)'; }
    else { bar.style.transform = ''; lbl.style.transform = ''; }
    var txt = e ? R.fmtEval(e).replace('+', '') : '';
    lbl.textContent = txt;
    var whiteAhead = wp >= 50;
    lbl.style.color = whiteAhead ? '#333' : '#eee';
    lbl.style.top = whiteAhead ? 'auto' : '4px'; lbl.style.bottom = whiteAhead ? '4px' : 'auto';
  }
  function capturedHTML(pos, c) {
    // pieces of the opponent that c has captured
    var start = { p: 8, n: 2, b: 2, r: 2, q: 1 }, cnt = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    var opp = c === 'w' ? 'b' : 'w';
    pos.board.forEach(function (p) { if (p && C.colorOf(p) === opp && p.toLowerCase() !== 'k') cnt[p.toLowerCase()]++; });
    var s = '';
    ['p', 'b', 'n', 'r', 'q'].forEach(function (t) { var miss = Math.max(0, start[t] - cnt[t]); for (var i = 0; i < miss; i++) s += GLYPH[t] + VS; });
    return s;
  }
  function renderPlayers() {
    var g = S.game, pos = curPos(), h = g ? g.headers : {};
    var mw = pos.material('w'), mb = pos.material('b');
    function bar(c) {
      var name = c === 'w' ? (h.White || 'White') : (h.Black || 'Black');
      var elo = c === 'w' ? h.WhiteElo : h.BlackElo;
      var clock = '';
      if (g && S.mode === 'game') {
        for (var i = S.ply; i >= 1; i--) { var m = g.moves[i - 1]; if (m.color === c && m.clock != null) { clock = R.fmtTime(m.clock); break; } }
      }
      var diff = c === 'w' ? mw - mb : mb - mw;
      return '<div class="av ' + c + '"></div><div class="nm">' + esc(name) + (elo ? ' <span class="rt">(' + esc(elo) + ')</span>' : '') + '</div><div class="cap">' + capturedHTML(pos, c) + '</div>' + (diff > 0 ? '<span class="adv">+' + diff + '</span>' : '') + '<div class="clk">' + clock + '</div>';
    }
    $('pTop').innerHTML = bar(S.flipped ? 'w' : 'b');
    $('pBot').innerHTML = bar(S.flipped ? 'b' : 'w');
  }
  function renderControls() {
    $('bBest').classList.toggle('on', S.showBest);
    var info = S.mode === 'game' ? infoAt(S.ply) : null;
    var canRetry = info && ['inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(info.cls) >= 0;
    $('bRetry').disabled = !canRetry;
    $('bNextErr').disabled = !S.cl;
  }
  function renderProgress(t0) {
    var el = $('progbox');
    if (!el) return;
    var n = S.game.positions.length, done = Math.round(S.progress * n);
    var spent = (Date.now() - t0) / 1000, eta = done > 1 ? spent / done * (n - done) : null;
    el.innerHTML = '<div class="row"><b>Analyzing game…</b><span class="muted small" style="margin-left:auto">' + done + ' / ' + n + ' positions' + (eta != null ? ' · ~' + R.fmtTime(eta) + ' left' : '') + '</span></div><div class="prog"><div style="width:' + (S.progress * 100).toFixed(1) + '%"></div></div><div class="muted small">' + esc(Engine.name) + ' · depth ' + (Engine.isFallback ? Math.min(S.depth, 5) : S.depth) + '. You can step through the moves while it works.</div>';
  }
  function linesHTML(ev, basePos, max) {
    if (!ev || !ev.lines || !ev.lines.length) return '';
    return ev.lines.slice(0, max).map(function (l, k) {
      var sans = C.pvToSan(basePos, l.pv, 10), s = '';
      sans.forEach(function (x, j) { if (x.color === 'w') s += x.num + '. '; else if (j === 0) s += x.num + '... '; s += x.san + ' '; });
      var e = { cp: l.cp, mate: l.mate };
      var whiteGood = l.mate != null ? l.mate > 0 : l.cp >= 0;
      return '<div class="ln" data-line="' + k + '"><span class="sc ' + (whiteGood ? 'w' : 'b') + '">' + R.fmtEval(e) + '</span><span class="mv">' + esc(s) + '</span></div>';
    }).join('');
  }
  function renderLines() {
    var el = $('lines'), ev = curEval(), pos = curPos();
    if (S.mode === 'retry') { el.innerHTML = ''; return; }
    var depth = ev && ev.lines && ev.lines[0] ? ev.lines[0].depth : null;
    var html = linesHTML(ev, pos, 3);
    el.innerHTML = html ? '<div class="muted small" style="margin-bottom:4px">Engine lines' + (depth ? ' · depth ' + depth : '') + '</div>' + html : (Engine.ready ? '' : '<div class="muted small">Engine loading…</div>');
    el.querySelectorAll('.ln').forEach(function (d) {
      d.onclick = function () { playLine(ev.lines[+d.dataset.line]); };
    });
  }
  function playLine(l) {
    var pos = curPos();
    if (S.mode === 'game') { S.mode = 'explore'; S.explore = { base: S.ply, positions: [pos], moves: [], idx: 0 }; }
    var ex = S.explore;
    ex.moves = ex.moves.slice(0, ex.idx); ex.positions = ex.positions.slice(0, ex.idx + 1);
    var p = pos;
    l.pv.slice(0, 10).forEach(function (u) { var m = C.uciToMove(p, u); if (!m) return; ex.moves.push(mkMove(p, m)); p = p.after(m); ex.positions.push(p); });
    ex.idx = Math.min(ex.idx + 1, ex.moves.length);
    afterNav();
  }
  function renderCoach() {
    var el = $('coach');
    var html = '';
    if (!S.game) { el.innerHTML = '<div class="muted">Import a game to start the review.</div>'; return; }
    if (S.mode === 'retry' && S.retry) {
      var R0 = S.retry, info = infoAt(R0.ply);
      var col = R0.state === 'ok' ? '#81b64c' : R0.state === 'bad' ? '#fa412d' : '#749bbf';
      html = '<div class="coach"><span class="ci" style="background:' + col + '">' + (R0.state === 'ok' ? '✔' : R0.state === 'bad' ? '✕' : '?') + '</span><div style="flex:1"><div class="ttl">Retry move ' + esc(R.moveLabel(info)) + '</div><p>' + esc(R0.msg) + '</p>' +
        '<div class="row" style="margin-top:10px">' + (!R0.solved ? '<button class="btn small" id="cReveal">Show solution</button>' : '') + '<button class="btn small" id="cExit">' + (R0.solved ? 'Continue review' : 'Exit retry') + '</button></div></div></div>';
      el.innerHTML = html;
      if ($('cReveal')) $('cReveal').onclick = revealRetry;
      $('cExit').onclick = function () { var p = R0.ply; exitRetry(); go(p); };
      return;
    }
    if (S.mode === 'explore' && S.explore) {
      var ex = S.explore, ev = S.live;
      var line = '';
      ex.moves.forEach(function (m, j) { var pos = ex.positions[j]; if (m.color === 'w') line += pos.full + '. '; else if (j === 0) line += pos.full + '... '; line += (j === ex.idx - 1 ? '<b>' + esc(m.san) + '</b>' : esc(m.san)) + ' '; });
      html = '<div class="coach"><span class="ci" style="background:#4f8fd9">⟲</span><div style="flex:1;min-width:0"><div class="ttl">Exploring a variation</div><p class="small">' + (line || '<span class="muted">Make a move on the board.</span>') + '</p>' +
        '<div class="row" style="margin-top:8px"><button class="btn small" id="cBack">← Back to game (move ' + Math.max(1, Math.ceil(ex.base / 2)) + ')</button></div></div><span class="ev">' + (ev ? R.fmtEval(ev) : '…') + '</span></div>';
      el.innerHTML = html;
      $('cBack').onclick = function () { var b = S.explore.base; S.mode = 'game'; S.explore = null; go(b); };
      return;
    }
    var info2 = infoAt(S.ply), e = S.evals[S.ply];
    if (S.ply === 0) {
      html = '<div class="coach"><span class="ci" style="background:#749bbf">♞</span><div><div class="ttl">' + (S.cl && S.cl.book.name ? esc(S.cl.book.name) : 'Starting position') + '</div><p class="muted">' + (S.analyzing ? 'Analysis is running — you can already step through the moves.' : S.cl ? 'Press ▶ or use the arrow keys to walk through the game. Click any move in the list, or the graph, to jump.' : 'Make a move on the board to explore.') + '</p></div>' + (e ? '<span class="ev">' + R.fmtEval(e) + '</span>' : '') + '</div>';
    } else if (info2 && info2.cls) {
      var ex2 = R.explain(S.game, S.evals, info2);
      html = '<div class="coach">' + iconHTML(info2.cls) + '<div style="flex:1;min-width:0"><div class="ttl" style="color:' + CL[info2.cls].color + '">' + esc(ex2.title) + '</div>' + ex2.lines.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') + '</div><span class="ev">' + R.fmtEval(e) + '</span></div>';
      var canRetry = ['inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(info2.cls) >= 0;
      html += '<div class="row" style="margin-top:10px">' + (canRetry ? '<button class="btn small primary" id="cRetry">↻ Retry</button>' : '') + (!info2.isBest && info2.bestSan && ['book', 'forced'].indexOf(info2.cls) < 0 ? '<button class="btn small" id="cShowBest">Show ' + esc(info2.bestSan) + '</button>' : '') + '<button class="btn small" id="cNext">Next ▶</button></div>';
    } else {
      var mv = S.game.moves[S.ply - 1];
      html = '<div class="coach"><span class="ci" style="background:#6b6864">' + (Math.ceil(S.ply / 2)) + '</span><div><div class="ttl">' + esc(R.moveLabel({ ply: S.ply, color: mv.color, san: mv.san })) + '</div><p class="muted">' + (S.analyzing ? 'Waiting for analysis…' : '') + '</p></div>' + (e ? '<span class="ev">' + R.fmtEval(e) + '</span>' : '') + '</div>';
    }
    el.innerHTML = html;
    if ($('cRetry')) $('cRetry').onclick = function () { startRetry(S.ply); };
    if ($('cNext')) $('cNext').onclick = function () { step(1); };
    if ($('cShowBest')) $('cShowBest').onclick = function () {
      var before = S.evals[S.ply - 1], base = S.game.positions[S.ply - 1];
      S.mode = 'explore'; S.explore = { base: S.ply - 1, positions: [base], moves: [], idx: 0 };
      playLine(before.lines[0]);
    };
  }
  function buildMoveList() {
    var el = $('mlist'); if (!el) return;
    if (!S.game) { el.innerHTML = ''; return; }
    var g = S.game, html = '';
    var startBlack = g.moves.length && g.moves[0].color === 'b';
    for (var i = 0; i < g.moves.length; i++) {
      var m = g.moves[i], info = S.cl ? S.cl.moves[i] : null;
      if (m.color === 'w' || i === 0) html += '<div class="n">' + g.positions[i].full + '.</div>';
      if (i === 0 && startBlack) html += '<div></div>';
      var ic = info && info.cls && ['best', 'excellent', 'good', 'forced'].indexOf(info.cls) < 0 ? iconHTML(info.cls) : '';
      html += '<div class="m" data-ply="' + (i + 1) + '">' + ic + '<span>' + esc(m.san) + '</span></div>';
    }
    if (!g.moves.length) html = '<div class="muted small" style="grid-column:1/-1;padding:6px">No moves — exploring a position.</div>';
    el.innerHTML = html;
    el.querySelectorAll('.m').forEach(function (d) { d.onclick = function () { go(+d.dataset.ply); }; });
  }
  function markMoveList() {
    document.querySelectorAll('.mlist .m').forEach(function (d) { d.classList.toggle('cur', S.mode === 'game' && +d.dataset.ply === S.ply); });
  }
  function renderGraph() {
    var el = $('graph');
    if (!S.game || !S.game.moves.length) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    var W = el.clientWidth || 360, H = el.clientHeight || 96, n = S.game.positions.length;
    var xs = function (i) { return n > 1 ? i / (n - 1) * W : 0; };
    var pts = [], last = 50;
    for (var i = 0; i < n; i++) { var e = S.evals[i]; if (e) last = e.wp; else if (S.analyzing && i > 0 && !S.evals[i]) break; pts.push([xs(i), H - Math.max(1, Math.min(99, last)) / 100 * H]); }
    var poly = pts.length ? 'M0,' + H + ' ' + pts.map(function (p) { return 'L' + p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + H + ' Z' : '';
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '"><path d="' + poly + '" fill="#f4f2ee"/><line x1="0" x2="' + W + '" y1="' + H / 2 + '" y2="' + H / 2 + '" stroke="#8a8680" stroke-width="1" stroke-dasharray="3 3" opacity=".6"/>';
    var cx = xs(S.mode === 'explore' && S.explore ? S.explore.base : S.ply);
    svg += '<line x1="' + cx + '" x2="' + cx + '" y1="0" y2="' + H + '" stroke="#81b64c" stroke-width="2"/>';
    if (S.cl) S.cl.moves.forEach(function (m) {
      if (['brilliant', 'great', 'blunder', 'mistake', 'miss'].indexOf(m.cls) < 0 || !pts[m.ply]) return;
      svg += '<circle cx="' + pts[m.ply][0] + '" cy="' + pts[m.ply][1] + '" r="4" fill="' + CL[m.cls].color + '" stroke="#222" stroke-width="1"/>';
    });
    el.innerHTML = svg + '</svg>';
  }
  function renderReview() {
    var el = $('p-review');
    if (!S.game) { el.innerHTML = '<div class="card"><b>No game loaded</b><p class="muted">Paste a PGN in the Import tab, or try the sample game.</p><button class="btn primary" id="rvImport">Import a game</button></div>'; $('rvImport').onclick = function () { switchTab('import'); }; return; }
    var g = S.game, h = g.headers, html = '';
    html += '<div class="card"><div class="vs"><div class="p"><div class="nm">♔ ' + esc(h.White || 'White') + '</div><div class="muted small">' + esc(h.WhiteElo || '') + '</div></div><div class="res">' + esc(g.result || '*') + '</div><div class="p" style="text-align:right"><div class="nm">' + esc(h.Black || 'Black') + ' ♚</div><div class="muted small">' + esc(h.BlackElo || '') + '</div></div></div>' +
      '<div class="muted small" style="margin-top:6px">' + esc([S.cl && S.cl.book.name, h.Event && h.Event !== '?' ? h.Event : '', h.Date && h.Date.indexOf('?') < 0 ? h.Date : '', h.TimeControl ? 'TC ' + h.TimeControl : ''].filter(Boolean).join(' · ')) + '</div></div>';
    if (S.analyzing || !S.cl) {
      html += '<div class="card" id="progbox">' + (Engine.ready ? '<b>Starting analysis…</b>' : '<b>Waiting for the engine to load…</b>') + '</div>';
      el.innerHTML = html;
      return;
    }
    var w = S.sum.w, b = S.sum.b;
    html += '<div class="acc"><div class="box w"><div class="lab">Accuracy</div><div class="big">' + fmtAcc(w.accuracy) + '</div></div><div class="box b"><div class="lab">Accuracy</div><div class="big">' + fmtAcc(b.accuracy) + '</div></div></div>';
    html += '<div class="acc" style="margin-top:8px"><div class="box w" style="padding:6px"><div class="lab">Est. game rating</div><b>' + (w.rating || '–') + '</b></div><div class="box b" style="padding:6px"><div class="lab">Est. game rating</div><b>' + (b.rating || '–') + '</b></div></div>';
    html += '<div class="row" style="margin:14px 0 4px"><button class="btn primary" id="rvStart" style="flex:1">▶ Start Review</button><button class="btn" id="rvCopy">Copy annotated PGN</button></div>';
    html += '<h3>Move classifications</h3><table class="cls">';
    R.ORDER.forEach(function (k) {
      var cw = w.counts[k], cb = b.counts[k];
      html += '<tr><td>' + iconHTML(k) + ' ' + CL[k].label + '</td><td class="c' + (cw ? '' : ' z') + '" data-k="' + k + '" data-c="w" style="color:' + (cw ? CL[k].color : '') + '">' + cw + '</td><td class="c' + (cb ? '' : ' z') + '" data-k="' + k + '" data-c="b" style="color:' + (cb ? CL[k].color : '') + '">' + cb + '</td></tr>';
    });
    html += '</table><div class="muted small" style="margin-top:4px">Tap a number to jump to those moves.</div>';
    html += '<h3>Game phases</h3><div class="phase"><div></div><div class="muted small" style="text-align:center">White</div><div class="muted small" style="text-align:center">Black</div>';
    ['opening', 'middlegame', 'endgame'].forEach(function (p) {
      html += '<div style="text-transform:capitalize">' + p + '</div>' + phaseCell(w.phases[p]) + phaseCell(b.phases[p]);
    });
    html += '</div>';
    if (S.sum.keyMoments.length) {
      html += '<h3>Key moments</h3><div class="chips">' + S.sum.keyMoments.map(function (m) { return '<button class="chip" data-ply="' + m.ply + '">' + iconHTML(m.cls) + esc(R.moveLabel(m)) + '</button>'; }).join('') + '</div>';
    }
    if (S.sum.turningPoint) html += '<p class="small muted" style="margin-top:8px">Turning point: <a href="#" data-ply="' + S.sum.turningPoint.ply + '" class="jump">' + esc(R.moveLabel(S.sum.turningPoint)) + '</a></p>';
    html += '<h3>Coach tips</h3><div class="row" style="margin-bottom:8px"><span class="small muted">Tips for</span><div class="seg"><button data-p="w" class="' + (S.persp === 'w' ? 'act' : '') + '">' + esc(h.White || 'White') + '</button><button data-p="b" class="' + (S.persp === 'b' ? 'act' : '') + '">' + esc(h.Black || 'Black') + '</button></div></div>';
    html += '<ul class="tips">' + R.tipsFor(S.persp, g, S.cl, S.sum).map(function (t) { return '<li class="' + t.kind + '"' + (t.ply ? ' data-ply="' + t.ply + '"' : '') + '>' + esc(t.text) + '</li>'; }).join('') + '</ul>';
    var usedDepth = Engine.isFallback ? Math.min(S.depth, 5) : S.depth;
    html += '<div class="muted small" style="margin-top:12px">Analyzed with ' + esc(Engine.name) + ' at depth ' + usedDepth + '. <a href="#" id="rvDeeper">Re-analyze</a> with the depth chosen in Import.</div>';
    el.innerHTML = html;
    $('rvStart').onclick = function () { switchTab('moves'); go(1); };
    $('rvCopy').onclick = function () { copyText(R.annotatedPGN(S.game, S.evals, S.cl)); };
    $('rvDeeper').onclick = function (ev) { ev.preventDefault(); analyzeGame(); };
    el.querySelectorAll('td.c').forEach(function (td) {
      td.onclick = function () {
        var k = td.dataset.k, c = td.dataset.c;
        var list = S.cl.moves.filter(function (m) { return m.cls === k && m.color === c; });
        if (!list.length) return;
        var nx = list.filter(function (m) { return m.ply > S.ply; })[0] || list[0];
        switchTab('moves'); go(nx.ply);
      };
    });
    el.querySelectorAll('[data-ply]').forEach(function (b2) { if (b2.tagName === 'TD') return; b2.onclick = function (ev) { ev.preventDefault(); switchTab('moves'); go(+b2.dataset.ply); }; });
    el.querySelectorAll('.seg button').forEach(function (b3) { b3.onclick = function () { S.persp = b3.dataset.p; renderReview(); }; });
  }
  function fmtAcc(a) { return a == null ? '–' : (Math.round(a * 10) / 10).toFixed(1); }
  function phaseCell(a) {
    if (a == null) return '<div class="v muted">–</div>';
    var k = a >= 90 ? 'best' : a >= 80 ? 'excellent' : a >= 70 ? 'good' : a >= 60 ? 'inaccuracy' : a >= 45 ? 'mistake' : 'blunder';
    return '<div class="v" title="' + CL[k].label + '">' + iconHTML(k) + ' ' + Math.round(a) + '</div>';
  }
  function copyText(t) {
    var done = function () { toast('Copied to clipboard'); };
    try { navigator.clipboard.writeText(t).then(done, function () { showText(t); }); } catch (e) { showText(t); }
  }
  function showText(t) {
    var m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="box"><b>Annotated PGN</b><p class="muted small">Select all and copy.</p><textarea style="min-height:260px" readonly></textarea><div class="row" style="margin-top:10px;justify-content:flex-end"><button class="btn">Close</button></div></div>';
    m.querySelector('textarea').value = t;
    m.querySelector('button').onclick = function () { m.remove(); };
    m.onclick = function (e) { if (e.target === m) m.remove(); };
    document.body.appendChild(m);
    var ta = m.querySelector('textarea'); ta.focus(); ta.select();
  }
  var toastT;
  function toast(t) {
    var el = $('toast'); el.textContent = t; el.classList.remove('hidden');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.add('hidden'); }, 1800);
  }
  function renderRecent() {
    var list = store('gr.recent') || [], el = $('recent');
    if (!list.length) { el.innerHTML = '<div class="muted small">Games you analyze are saved here (in this browser).</div>'; return; }
    el.innerHTML = list.map(function (x) {
      return '<div class="it" data-id="' + esc(x.id) + '"><div style="min-width:0"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(x.white) + ' vs ' + esc(x.black) + ' <span class="muted">' + esc(x.result) + '</span></div><div class="muted small">' + esc(x.opening || '') + ' · ' + fmtAcc(x.accW) + ' / ' + fmtAcc(x.accB) + ' · ' + new Date(x.t).toLocaleDateString() + '</div></div><button class="x" title="Remove" data-del="' + esc(x.id) + '">✕</button></div>';
    }).join('');
    el.querySelectorAll('.it').forEach(function (d) {
      d.onclick = function (e) {
        if (e.target.dataset.del) { var l2 = (store('gr.recent') || []).filter(function (x) { return x.id !== e.target.dataset.del; }); store('gr.recent', l2); renderRecent(); return; }
        var it = (store('gr.recent') || []).filter(function (x) { return x.id === d.dataset.id; })[0];
        if (!it) return;
        try { loadText(it.pgn, { id: it.id, evals: it.evals }); } catch (err) { showErr(err.message); }
      };
    });
  }
  function showErr(msg) { var b = $('impMsg'); b.className = 'banner err'; b.textContent = msg; b.classList.remove('hidden'); }
  function switchTab(t) {
    ['review', 'moves', 'import'].forEach(function (k) {
      $('t-' + k).classList.toggle('act', k === t);
      $('p-' + k).classList.toggle('act', k === t);
    });
    if (t === 'moves') setTimeout(function () { renderGraph(); afterScroll(); }, 0);
  }
  function afterScroll() { var cur = document.querySelector('.mlist .m.cur'); if (cur) cur.scrollIntoView({ block: 'nearest' }); }

  /* ---------------- Wire up ---------------- */
  function init() {
    buildBoard();
    $('t-review').onclick = function () { switchTab('review'); };
    $('t-moves').onclick = function () { switchTab('moves'); };
    $('t-import').onclick = function () { switchTab('import'); };
    $('bStart').onclick = function () { go(0); };
    $('bPrev').onclick = function () { step(-1); };
    $('bNext').onclick = function () { step(1); };
    $('bEnd').onclick = function () { if (S.mode === 'explore') { S.explore.idx = S.explore.moves.length; afterNav(); } else go(1e9); };
    $('bFlip').onclick = function () { S.flipped = !S.flipped; renderAll(); };
    $('bBest').onclick = function () { S.showBest = !S.showBest; if (S.showBest) requestLive(); renderAll(); };
    $('bRetry').onclick = function () { startRetry(S.ply); };
    $('bNextErr').onclick = function () {
      if (!S.cl) return;
      var bad = S.cl.moves.filter(function (m) { return ['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(m.cls) >= 0 && m.ply > S.ply; });
      switchTab('moves');
      go(bad.length ? bad[0].ply : (S.cl.moves.filter(function (m) { return ['brilliant', 'great', 'inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(m.cls) >= 0; })[0] || { ply: S.ply }).ply);
    };
    $('graph').addEventListener('click', function (e) {
      if (!S.game) return;
      var r = $('graph').getBoundingClientRect(), n = S.game.positions.length;
      switchTab('moves');
      go(Math.round((e.clientX - r.left) / r.width * (n - 1)));
    });
    $('depth').value = String(store('gr.depth') || 14);
    S.depth = +$('depth').value;
    $('depth').onchange = function () { S.depth = +$('depth').value; store('gr.depth', S.depth); };
    $('me').value = store('gr.me') || '';
    $('me').onchange = function () { store('gr.me', $('me').value.trim()); };
    $('bAnalyze').onclick = function () {
      $('impMsg').classList.add('hidden');
      try { loadText($('pgn').value); } catch (err) { showErr(err.message); }
    };
    $('bSample').onclick = function () { $('pgn').value = SAMPLE; $('bAnalyze').click(); };
    $('file').onchange = function () {
      var f = $('file').files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { $('pgn').value = rd.result; $('bAnalyze').click(); };
      rd.readAsText(f);
    };
    document.addEventListener('keydown', function (e) {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      if (e.key === 'ArrowLeft') { step(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { step(1); e.preventDefault(); }
      else if (e.key === 'Home') go(0);
      else if (e.key === 'End') go(1e9);
      else if (e.key === 'f') $('bFlip').click();
      else if (e.key === 'Escape' && S.mode !== 'game') { if (S.mode === 'retry') { var p = S.retry.ply; exitRetry(); go(p); } else { var b = S.explore.base; S.mode = 'game'; S.explore = null; go(b); } }
    });
    window.addEventListener('resize', function () { renderGraph(); });
    renderRecent();
    renderAll();
    Engine.start();
  }
  init();
})();
