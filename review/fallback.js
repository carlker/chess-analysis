// Small built-in engine used only if Stockfish cannot be loaded. Speaks a tiny subset of UCI.
var FallbackEngine = (function () {
  var C = ChessCore, VALS = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  var PST = {
    p: [0,0,0,0,0,0,0,0, 5,10,10,-20,-20,10,10,5, 5,-5,-10,0,0,-10,-5,5, 0,0,0,20,20,0,0,0, 5,5,10,25,25,10,5,5, 10,10,20,30,30,20,10,10, 50,50,50,50,50,50,50,50, 0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,5,5,0,-20,-40, -30,5,10,15,15,10,5,-30, -30,0,15,20,20,15,0,-30, -30,5,15,20,20,15,5,-30, -30,0,10,15,15,10,0,-30, -40,-20,0,0,0,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,5,0,0,0,0,5,-10, -10,10,10,10,10,10,10,-10, -10,0,10,10,10,10,0,-10, -10,5,5,10,10,5,5,-10, -10,0,5,10,10,5,0,-10, -10,0,0,0,0,0,0,-10, -20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,5,5,0,0,0, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 5,10,10,10,10,10,10,5, 0,0,0,0,0,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,5,0,0,0,0,-10, -10,5,5,5,5,5,0,-10, 0,0,5,5,5,5,0,-5, -5,0,5,5,5,5,0,-5, -10,0,5,5,5,5,0,-10, -10,0,0,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
    k: [20,30,10,0,0,10,30,20, 20,20,0,0,0,0,20,20, -10,-20,-20,-20,-20,-20,-20,-10, -20,-30,-30,-40,-40,-30,-30,-20, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30],
    ke: [-50,-30,-30,-30,-30,-30,-30,-50, -30,-30,0,0,0,0,-30,-30, -30,-10,20,30,30,20,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,30,40,40,30,-10,-30, -30,-10,20,30,30,20,-10,-30, -30,-20,-10,0,0,-10,-20,-30, -50,-40,-30,-20,-20,-30,-40,-50]
  };
  var MATE = 100000, nodes = 0, deadline = 0, stopped = false;
  function evaluate(pos) {
    var s = 0, b = pos.board, endgame = pos.nonPawnMaterial() <= 26;
    for (var i = 0; i < 64; i++) {
      var p = b[i]; if (!p) continue;
      var t = p.toLowerCase(), w = p !== t;
      var idx = w ? i : (7 - (i >> 3)) * 8 + (i & 7);
      var v = VALS[t] + (t === 'k' ? PST[endgame ? 'ke' : 'k'][idx] : PST[t][idx]);
      s += w ? v : -v;
    }
    return pos.turn === 'w' ? s : -s;
  }
  function order(ms) {
    return ms.sort(function (a, b) {
      var sa = (a.captured ? 10 * VALS[a.captured.toLowerCase()] - VALS[a.piece.toLowerCase()] / 10 : 0) + (a.promotion ? 800 : 0);
      var sb = (b.captured ? 10 * VALS[b.captured.toLowerCase()] - VALS[b.piece.toLowerCase()] / 10 : 0) + (b.promotion ? 800 : 0);
      return sb - sa;
    });
  }
  function quiesce(pos, alpha, beta, qd) {
    nodes++;
    var stand = evaluate(pos);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (qd > 6) return alpha;
    var ms = order(pos.moves().filter(function (m) { return m.captured || m.promotion; }));
    for (var i = 0; i < ms.length; i++) {
      var sc = -quiesce(pos.after(ms[i]), -beta, -alpha, qd + 1);
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }
  function negamax(pos, depth, alpha, beta, ply, pv) {
    if ((nodes & 1023) === 0 && Date.now() > deadline) stopped = true;
    if (stopped) return 0;
    var ms = pos.moves();
    if (!ms.length) { pv.length = 0; return pos.inCheck() ? -MATE + ply : 0; }
    if (pos.half >= 100) return 0;
    if (depth <= 0) { pv.length = 0; return quiesce(pos, alpha, beta, 0); }
    nodes++;
    ms = order(ms.slice());
    var child = [];
    for (var i = 0; i < ms.length; i++) {
      var sc = -negamax(pos.after(ms[i]), depth - 1, -beta, -alpha, ply + 1, child);
      if (stopped) return 0;
      if (sc >= beta) return beta;
      if (sc > alpha) { alpha = sc; pv.length = 0; pv.push(ms[i].uci); for (var k = 0; k < child.length; k++) pv.push(child[k]); }
    }
    return alpha;
  }
  function search(fen, maxDepth, multipv, timeMs, emit) {
    var pos = new C.Position(fen), root = pos.moves().slice();
    if (!root.length) { emit('info depth 0 score ' + (pos.inCheck() ? 'mate 0' : 'cp 0')); emit('bestmove (none)'); return; }
    deadline = Date.now() + timeMs; stopped = false; nodes = 0;
    var scores = root.map(function () { return { s: -Infinity, pv: [] }; });
    var lastGood = null;
    for (var d = 1; d <= maxDepth; d++) {
      var res = [];
      for (var i = 0; i < root.length; i++) {
        var floor = res.length >= multipv ? res.map(function (r) { return r.s; }).sort(function (a, b) { return b - a; })[multipv - 1] : -MATE - 1;
        var pv = [];
        var sc = -negamax(pos.after(root[i]), d - 1, -MATE - 1, -floor, 1, pv);
        if (stopped) break;
        res.push({ m: root[i], s: sc, pv: [root[i].uci].concat(pv) });
      }
      if (stopped && d > 1) break;
      res.sort(function (a, b) { return b.s - a.s; });
      lastGood = { d: d, res: res };
      root = res.map(function (r) { return r.m; }).concat(root.filter(function (m) { return !res.some(function (r) { return r.m === m; }); }));
      for (var k = 0; k < Math.min(multipv, res.length); k++) {
        var s = res[k].s, scs;
        if (Math.abs(s) > MATE - 1000) { var plies = MATE - Math.abs(s); scs = 'mate ' + (s > 0 ? Math.ceil(plies / 2) : -Math.ceil(plies / 2)); }
        else scs = 'cp ' + s;
        emit('info depth ' + d + ' multipv ' + (k + 1) + ' score ' + scs + ' nodes ' + nodes + ' pv ' + res[k].pv.join(' '));
      }
      if (stopped || Date.now() > deadline) break;
    }
    emit('bestmove ' + (lastGood ? lastGood.res[0].m.uci : root[0].uci));
  }
  var state = { fen: C.START, multipv: 1 };
  function handle(cmd, emit) {
    cmd = String(cmd).trim();
    if (cmd === 'uci') { emit('id name Built-in engine'); emit('uciok'); }
    else if (cmd === 'isready') emit('readyok');
    else if (cmd.indexOf('setoption name MultiPV value') === 0) state.multipv = parseInt(cmd.split(' ').pop(), 10) || 1;
    else if (cmd.indexOf('position fen ') === 0) state.fen = cmd.slice(13);
    else if (cmd === 'position startpos') state.fen = C.START;
    else if (cmd.indexOf('go') === 0) {
      var m = cmd.match(/depth (\d+)/), d = m ? Math.min(+m[1], 5) : 4;
      search(state.fen, d, state.multipv, 2500, emit);
    }
  }
  return { handle: handle, search: search };
})();
if (typeof module !== 'undefined') module.exports = FallbackEngine;
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = function (e) { FallbackEngine.handle(e.data, function (l) { self.postMessage(l); }); };
}
