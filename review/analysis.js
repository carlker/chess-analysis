var Review = (function () {
  'use strict';
  var C = ChessCore;
  var CLASSES = {
    brilliant: { label: 'Brilliant', color: '#26c2a3', icon: '!!', nag: '!!' },
    great: { label: 'Great', color: '#749bbf', icon: '!', nag: '!' },
    best: { label: 'Best', color: '#81b64c', icon: '★', nag: '' },
    excellent: { label: 'Excellent', color: '#96bc4b', icon: '✔', nag: '' },
    good: { label: 'Good', color: '#97af8b', icon: '✓', nag: '' },
    book: { label: 'Book', color: '#a88b6a', icon: '📖', nag: '' },
    forced: { label: 'Forced', color: '#97a1ab', icon: '→', nag: '' },
    inaccuracy: { label: 'Inaccuracy', color: '#f0c15c', icon: '?!', nag: '?!' },
    mistake: { label: 'Mistake', color: '#e6912c', icon: '?', nag: '?' },
    miss: { label: 'Miss', color: '#ff7769', icon: '✕', nag: '?' },
    blunder: { label: 'Blunder', color: '#fa412d', icon: '??', nag: '??' }
  };
  var ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];

  var OPENINGS = [
    ["King's Pawn Opening", 'e4'], ["Queen's Pawn Opening", 'd4'], ['English Opening', 'c4'], ['Réti Opening', 'Nf3'],
    ["Bird's Opening", 'f4'], ['Nimzo-Larsen Attack', 'b3'], ["King's Fianchetto Opening", 'g3'], ['Van Geet Opening', 'Nc3'],
    ['Grob Opening', 'g4'], ['Polish Opening', 'b4'], ["Van 't Kruijs Opening", 'e3'], ['Mieses Opening', 'd3'],
    ['Saragossa Opening', 'c3'], ['Sodium Attack', 'Na3'], ['Amar Opening', 'Nh3'], ['Clemenz Opening', 'h3'],
    ['Ware Opening', 'a4'], ["Anderssen's Opening", 'a3'], ['Desprez Opening', 'h4'], ['Barnes Opening', 'f3'],
    ["King's Pawn Game", 'e4 e5'], ["King's Knight Opening", 'e4 e5 Nf3'], ["King's Knight Opening: Normal Variation", 'e4 e5 Nf3 Nc6'],
    ['Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5'], ['Ruy Lopez: Morphy Defense', 'e4 e5 Nf3 Nc6 Bb5 a6'],
    ['Ruy Lopez: Morphy Defense', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6'], ['Ruy Lopez: Closed', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7'],
    ['Ruy Lopez: Closed', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O'],
    ['Ruy Lopez: Open', 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4'], ['Ruy Lopez: Berlin Defense', 'e4 e5 Nf3 Nc6 Bb5 Nf6'],
    ['Ruy Lopez: Berlin Defense', 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4'], ['Ruy Lopez: Exchange Variation', 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6'],
    ['Ruy Lopez: Steinitz Defense', 'e4 e5 Nf3 Nc6 Bb5 d6'], ['Ruy Lopez: Classical Defense', 'e4 e5 Nf3 Nc6 Bb5 Bc5'],
    ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4'], ['Italian Game: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
    ['Italian Game: Giuoco Pianissimo', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3'], ['Italian Game: Giuoco Pianissimo', 'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6'],
    ['Italian Game: Classical', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3'], ['Italian Game: Classical', 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4'],
    ['Italian Game: Evans Gambit', 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4'], ['Italian Game: Two Knights Defense', 'e4 e5 Nf3 Nc6 Bc4 Nf6'],
    ['Italian Game: Two Knights Defense', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3'], ['Italian Game: Two Knights, Knight Attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5'],
    ['Italian Game: Two Knights, Main Line', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5'],
    ['Italian Game: Fried Liver Attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7'],
    ['Italian Game: Traxler Counterattack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5'], ['Italian Game: Hungarian Defense', 'e4 e5 Nf3 Nc6 Bc4 Be7'],
    ['Italian Game: Two Knights, Modern Attack', 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4'],
    ['Scotch Game', 'e4 e5 Nf3 Nc6 d4'], ['Scotch Game', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4'], ['Scotch Game: Classical', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5'],
    ['Scotch Game: Schmidt Variation', 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6'], ['Scotch Gambit', 'e4 e5 Nf3 Nc6 d4 exd4 Bc4'],
    ['Three Knights Opening', 'e4 e5 Nf3 Nc6 Nc3'], ['Four Knights Game', 'e4 e5 Nf3 Nc6 Nc3 Nf6'],
    ['Four Knights Game: Spanish', 'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5'], ['Four Knights Game: Scotch', 'e4 e5 Nf3 Nc6 Nc3 Nf6 d4'],
    ['Ponziani Opening', 'e4 e5 Nf3 Nc6 c3'], ['Petrov Defense', 'e4 e5 Nf3 Nf6'], ['Petrov Defense', 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4'],
    ['Philidor Defense', 'e4 e5 Nf3 d6'], ['Philidor Defense', 'e4 e5 Nf3 d6 d4'], ['Latvian Gambit', 'e4 e5 Nf3 f5'],
    ['Elephant Gambit', 'e4 e5 Nf3 d5'], ['Damiano Defense', 'e4 e5 Nf3 f6'], ["King's Knight Opening: Busch-Gass Gambit", 'e4 e5 Nf3 Bc5'],
    ["King's Gambit", 'e4 e5 f4'], ["King's Gambit Accepted", 'e4 e5 f4 exf4'], ["King's Gambit Accepted", 'e4 e5 f4 exf4 Nf3'],
    ["King's Gambit Declined: Falkbeer Countergambit", 'e4 e5 f4 d5'], ["King's Gambit Declined: Classical", 'e4 e5 f4 Bc5'],
    ['Vienna Game', 'e4 e5 Nc3'], ['Vienna Game', 'e4 e5 Nc3 Nf6'], ['Vienna Gambit', 'e4 e5 Nc3 Nf6 f4'], ['Vienna Game: Max Lange Defense', 'e4 e5 Nc3 Nc6'],
    ["Bishop's Opening", 'e4 e5 Bc4'], ["Bishop's Opening: Berlin Defense", 'e4 e5 Bc4 Nf6'], ['Center Game', 'e4 e5 d4'], ['Center Game', 'e4 e5 d4 exd4 Qxd4'],
    ['Danish Gambit', 'e4 e5 d4 exd4 c3'], ['Wayward Queen Attack', 'e4 e5 Qh5'], ['Wayward Queen Attack', 'e4 e5 Qh5 Nc6 Bc4'],
    ['Napoleon Attack', 'e4 e5 Qf3'], ['Portuguese Opening', 'e4 e5 Bb5'], ["King's Pawn Game: Alapin", 'e4 e5 Ne2'],
    ['Sicilian Defense', 'e4 c5'], ['Sicilian Defense', 'e4 c5 Nf3'], ['Sicilian Defense', 'e4 c5 Nf3 d6'], ['Sicilian Defense: Open', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4'],
    ['Sicilian Defense: Open', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3'],
    ['Sicilian Defense: Najdorf Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6'], ['Sicilian Defense: Dragon Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6'],
    ['Sicilian Defense: Classical Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6'], ['Sicilian Defense: Scheveningen Variation', 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6'],
    ['Sicilian Defense: Old Sicilian', 'e4 c5 Nf3 Nc6'], ['Sicilian Defense: Open', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4'],
    ['Sicilian Defense: Sveshnikov Variation', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5'], ['Sicilian Defense: Accelerated Dragon', 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6'],
    ['Sicilian Defense: Rossolimo Variation', 'e4 c5 Nf3 Nc6 Bb5'], ['Sicilian Defense: French Variation', 'e4 c5 Nf3 e6'],
    ['Sicilian Defense: Taimanov Variation', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6'], ['Sicilian Defense: Kan Variation', 'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6'],
    ['Sicilian Defense: Moscow Variation', 'e4 c5 Nf3 d6 Bb5+'], ['Sicilian Defense: Alapin Variation', 'e4 c5 c3'],
    ['Sicilian Defense: Alapin Variation', 'e4 c5 c3 Nf6'], ['Sicilian Defense: Alapin Variation', 'e4 c5 c3 d5'], ['Sicilian Defense: Closed', 'e4 c5 Nc3'],
    ['Sicilian Defense: Closed', 'e4 c5 Nc3 Nc6'], ['Sicilian Defense: Grand Prix Attack', 'e4 c5 Nc3 Nc6 f4'], ['Sicilian Defense: Grand Prix Attack', 'e4 c5 f4'],
    ['Sicilian Defense: Smith-Morra Gambit', 'e4 c5 d4 cxd4 c3'], ['Sicilian Defense: Bowdler Attack', 'e4 c5 Bc4'],
    ['French Defense', 'e4 e6'], ['French Defense', 'e4 e6 d4 d5'], ['French Defense: Advance Variation', 'e4 e6 d4 d5 e5'],
    ['French Defense: Advance Variation', 'e4 e6 d4 d5 e5 c5 c3'], ['French Defense: Exchange Variation', 'e4 e6 d4 d5 exd5 exd5'],
    ['French Defense: Tarrasch Variation', 'e4 e6 d4 d5 Nd2'], ['French Defense: Winawer Variation', 'e4 e6 d4 d5 Nc3 Bb4'],
    ['French Defense: Classical Variation', 'e4 e6 d4 d5 Nc3 Nf6'], ['French Defense: Rubinstein Variation', 'e4 e6 d4 d5 Nc3 dxe4'],
    ['French Defense: Knight Variation', 'e4 e6 Nf3'], ['French Defense: Normal Variation', 'e4 e6 d3'],
    ['Caro-Kann Defense', 'e4 c6'], ['Caro-Kann Defense', 'e4 c6 d4 d5'], ['Caro-Kann Defense: Advance Variation', 'e4 c6 d4 d5 e5'],
    ['Caro-Kann Defense: Advance Variation', 'e4 c6 d4 d5 e5 Bf5'], ['Caro-Kann Defense: Exchange Variation', 'e4 c6 d4 d5 exd5 cxd5'],
    ['Caro-Kann Defense: Panov Attack', 'e4 c6 d4 d5 exd5 cxd5 c4'], ['Caro-Kann Defense: Classical Variation', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5'],
    ['Caro-Kann Defense: Main Line', 'e4 c6 d4 d5 Nc3 dxe4 Nxe4'], ['Caro-Kann Defense: Two Knights Attack', 'e4 c6 Nc3 d5 Nf3'],
    ['Pirc Defense', 'e4 d6'], ['Pirc Defense', 'e4 d6 d4 Nf6'], ['Pirc Defense', 'e4 d6 d4 Nf6 Nc3 g6'], ['Modern Defense', 'e4 g6'],
    ['Modern Defense', 'e4 g6 d4 Bg7'], ['Scandinavian Defense', 'e4 d5'], ['Scandinavian Defense', 'e4 d5 exd5 Qxd5'],
    ['Scandinavian Defense: Main Line', 'e4 d5 exd5 Qxd5 Nc3 Qa5'], ['Scandinavian Defense: Valencian Variation', 'e4 d5 exd5 Qxd5 Nc3 Qd8'],
    ['Scandinavian Defense: Gubinsky-Melts Defense', 'e4 d5 exd5 Qxd5 Nc3 Qd6'], ['Scandinavian Defense: Modern Variation', 'e4 d5 exd5 Nf6'],
    ["Alekhine's Defense", 'e4 Nf6'], ["Alekhine's Defense", 'e4 Nf6 e5 Nd5'], ["Owen's Defense", 'e4 b6'], ['Nimzowitsch Defense', 'e4 Nc6'],
    ['St. George Defense', 'e4 a6'], ['Borg Defense', 'e4 g5'], ['Englund Gambit', 'd4 e5'],
    ["Queen's Pawn Game", 'd4 d5'], ["Queen's Pawn Game", 'd4 d5 Nf3'], ["Queen's Pawn Game", 'd4 d5 Nf3 Nf6'],
    ["Queen's Gambit", 'd4 d5 c4'], ["Queen's Gambit Declined", 'd4 d5 c4 e6'], ["Queen's Gambit Declined", 'd4 d5 c4 e6 Nc3 Nf6'],
    ["Queen's Gambit Declined: Orthodox Defense", 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7'], ["Queen's Gambit Declined: Exchange Variation", 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5'],
    ["Queen's Gambit Declined: Ragozin", 'd4 d5 c4 e6 Nc3 Nf6 Nf3 Bb4'], ["Queen's Gambit Accepted", 'd4 d5 c4 dxc4'],
    ["Queen's Gambit Accepted", 'd4 d5 c4 dxc4 Nf3 Nf6 e3'], ['Slav Defense', 'd4 d5 c4 c6'], ['Slav Defense', 'd4 d5 c4 c6 Nf3 Nf6 Nc3'],
    ['Slav Defense: Exchange Variation', 'd4 d5 c4 c6 cxd5 cxd5'], ['Semi-Slav Defense', 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6'],
    ['Semi-Slav Defense', 'd4 d5 c4 e6 Nc3 c6'], ['Albin Countergambit', 'd4 d5 c4 e5'], ['Chigorin Defense', 'd4 d5 c4 Nc6'],
    ['Baltic Defense', 'd4 d5 c4 Bf5'], ['London System', 'd4 d5 Bf4'], ['London System', 'd4 Nf6 Bf4'], ['London System', 'd4 d5 Nf3 Nf6 Bf4'],
    ['London System', 'd4 Nf6 Nf3 g6 Bf4'], ['London System', 'd4 d5 Bf4 Nf6 e3'], ['London System', 'd4 Nf6 Nf3 e6 Bf4'], ['Jobava London System', 'd4 d5 Nc3 Nf6 Bf4'],
    ['Colle System', 'd4 d5 Nf3 Nf6 e3'], ['Torre Attack', 'd4 Nf6 Nf3 e6 Bg5'], ['Trompowsky Attack', 'd4 Nf6 Bg5'], ['Richter-Veresov Attack', 'd4 Nf6 Nc3 d5 Bg5'],
    ['Blackmar-Diemer Gambit', 'd4 d5 e4'], ['Blackmar-Diemer Gambit', 'd4 d5 e4 dxe4 Nc3'], ['Indian Defense', 'd4 Nf6'], ['Indian Defense', 'd4 Nf6 c4'], ['Indian Defense', 'd4 Nf6 Nf3'],
    ["King's Indian Defense", 'd4 Nf6 c4 g6'], ["King's Indian Defense", 'd4 Nf6 c4 g6 Nc3 Bg7'], ["King's Indian Defense: Normal Variation", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6'],
    ["King's Indian Defense: Classical Variation", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5'], ["King's Indian Defense: Sämisch Variation", 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3'],
    ['Grünfeld Defense', 'd4 Nf6 c4 g6 Nc3 d5'], ['Grünfeld Defense: Exchange Variation', 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3'],
    ['Nimzo-Indian Defense', 'd4 Nf6 c4 e6 Nc3 Bb4'], ['Nimzo-Indian Defense: Rubinstein', 'd4 Nf6 c4 e6 Nc3 Bb4 e3'], ['Nimzo-Indian Defense: Classical', 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2'],
    ["Queen's Indian Defense", 'd4 Nf6 c4 e6 Nf3 b6'], ['Bogo-Indian Defense', 'd4 Nf6 c4 e6 Nf3 Bb4+'], ['Catalan Opening', 'd4 Nf6 c4 e6 g3'],
    ['Catalan Opening', 'd4 Nf6 c4 e6 g3 d5 Bg2'], ['Benoni Defense', 'd4 Nf6 c4 c5 d5'], ['Benoni Defense: Modern', 'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6'],
    ['Benko Gambit', 'd4 Nf6 c4 c5 d5 b5'], ['Budapest Gambit', 'd4 Nf6 c4 e5'], ['Old Indian Defense', 'd4 Nf6 c4 d6'],
    ['Dutch Defense', 'd4 f5'], ['Dutch Defense: Leningrad Variation', 'd4 f5 g3 Nf6 Bg2 g6'], ['Dutch Defense: Stonewall', 'd4 f5 c4 Nf6 g3 e6 Bg2 d5'],
    ['Dutch Defense: Staunton Gambit', 'd4 f5 e4'], ['Modern Defense', 'd4 g6'], ["Queen's Pawn Game: Zukertort", 'd4 Nf6 Nf3 e6'],
    ['English Opening: Symmetrical', 'c4 c5'], ['English Opening: Reversed Sicilian', 'c4 e5'], ['English Opening: Reversed Sicilian', 'c4 e5 Nc3'],
    ['English Opening: Anglo-Indian', 'c4 Nf6'], ['English Opening: Anglo-Indian', 'c4 Nf6 Nc3'], ['English Opening: Agincourt', 'c4 e6'], ['English Opening: Caro-Kann Defensive System', 'c4 c6'],
    ['Réti Opening', 'Nf3 d5'], ['Réti Opening', 'Nf3 d5 c4'], ["Réti Opening: King's Indian Attack", 'Nf3 d5 g3'], ['Zukertort Opening', 'Nf3 Nf6'],
    ["King's Indian Attack", 'e4 e6 d3 d5 Nd2'], ["King's Indian Attack", 'Nf3 Nf6 g3'], ["Bird's Opening: From's Gambit", 'f4 e5'], ["Bird's Opening: Dutch Variation", 'f4 d5']
  ];

  function winPct(cp) { cp = Math.max(-1000, Math.min(1000, cp)); return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1); }
  function score(e) { return e.mate != null ? (e.mate > 0 ? 100000 - e.mate * 10 : -100000 - e.mate * 10) : e.cp; }
  function wpFor(e, c) { return c === 'w' ? e.wp : 100 - e.wp; }
  function fmtEval(e) {
    if (!e) return '';
    if (e.terminal === 'checkmate') return e.winner === 'w' ? '1-0' : '0-1';
    if (e.terminal) return '½-½';
    if (e.mate != null) return (e.mate > 0 ? '' : '-') + 'M' + Math.abs(e.mate);
    var v = e.cp / 100;
    return (v > 0 ? '+' : '') + v.toFixed(Math.abs(v) >= 10 ? 0 : 1);
  }
  function terminalEval(pos) {
    if (pos.isCheckmate()) { var w = pos.turn === 'w' ? 'b' : 'w'; return { terminal: 'checkmate', winner: w, wp: w === 'w' ? 100 : 0, cp: w === 'w' ? 10000 : -10000, mate: null, lines: [] }; }
    if (pos.isStalemate()) return { terminal: 'stalemate', wp: 50, cp: 0, mate: null, lines: [] };
    if (pos.insufficient()) return { terminal: 'insufficient', wp: 50, cp: 0, mate: null, lines: [] };
    return null;
  }
  // raw lines are from side-to-move perspective (UCI); convert to white perspective
  function normalize(pos, raw) {
    var sign = pos.turn === 'w' ? 1 : -1;
    var lines = (raw.lines || []).filter(Boolean).map(function (l) {
      var e = { uci: l.pv[0], pv: l.pv.slice(0, 12), depth: l.depth };
      if (l.mate != null) { e.mate = l.mate * sign; e.cp = null; e.wp = e.mate > 0 ? 100 : 0; if (l.mate === 0) { e.wp = sign > 0 ? 0 : 100; } }
      else { e.cp = l.cp * sign; e.mate = null; e.wp = winPct(e.cp); }
      var m = C.uciToMove(pos, e.uci);
      e.san = m ? pos.san(m) : e.uci;
      return e;
    });
    if (!lines.length) return terminalEval(pos) || { cp: 0, mate: null, wp: 50, lines: [] };
    return { cp: lines[0].cp, mate: lines[0].mate, wp: lines[0].wp, lines: lines, depth: lines[0].depth };
  }

  function bookInfo(sans) {
    var bookPly = 0, name = '', nameLen = 0;
    OPENINGS.forEach(function (o) {
      var mv = o[1].split(' ');
      var k = 0;
      while (k < mv.length && k < sans.length && mv[k] === sans[k]) k++;
      if (k === mv.length && mv.length >= nameLen) { name = o[0]; nameLen = mv.length; }
      if (k === Math.min(mv.length, sans.length) && k > bookPly) bookPly = k;
      else if (k > bookPly && k === mv.length) bookPly = k;
    });
    // a move counts as book only if every move up to it lies on some line
    var ply = 0;
    for (var i = 1; i <= sans.length; i++) {
      var ok = OPENINGS.some(function (o) {
        var mv = o[1].split(' ');
        if (mv.length < i) return false;
        for (var j = 0; j < i; j++) if (mv[j] !== sans[j]) return false;
        return true;
      });
      if (ok) ply = i; else break;
    }
    return { bookPly: ply, name: name };
  }

  function pieceName(p) { return C.NAMES[p.toLowerCase()]; }
  function article(word) { return /^[aeiou]/i.test(word) ? 'an' : 'a'; }

  // material balance (c minus opponent) along a line
  function matBal(pos, c) { return pos.material(c) - pos.material(c === 'w' ? 'b' : 'w'); }
  function lineBalance(pos, c, ucis, maxPly) {
    var p = pos.clone(), res = [matBal(p, c)];
    for (var i = 0; i < ucis.length && i < maxPly; i++) {
      var m = C.uciToMove(p, ucis[i]); if (!m) break;
      p.play(m); res.push(matBal(p, c));
    }
    return res;
  }

  function isSacrifice(before, move, after, afterEval) {
    var c = move.color;
    var capVal = move.captured ? C.VAL[move.captured.toLowerCase()] : 0;
    var hb = before.hanging(c).value, ha = after.hanging(c);
    var a = ha.value >= 3 && ha.value > hb && ha.value - capVal >= 2;
    var b = false;
    if (afterEval && afterEval.lines && afterEval.lines[0]) {
      var base = matBal(before, c);
      var bal = lineBalance(after, c, afterEval.lines[0].pv, 5); // index 0 = after our move, 1 = after their reply ...
      var checkpoints = [];
      if (bal.length > 2) checkpoints.push(bal[2]);
      if (bal.length > 4) checkpoints.push(bal[4]);
      if (!checkpoints.length && bal.length > 1) checkpoints.push(bal[1]);
      if (checkpoints.length) b = Math.max.apply(null, checkpoints) <= base - 2 && hb < 3;
    }
    return a || b;
  }

  function timeControl(h) {
    var tc = (h.TimeControl || '').split('+');
    var base = parseFloat(tc[0]), inc = parseFloat(tc[1] || '0');
    return { base: isFinite(base) ? base : null, inc: isFinite(inc) ? inc : 0 };
  }

  function classify(game, evals) {
    var moves = game.moves, pos = game.positions, out = [];
    var sans = moves.map(function (m) { return m.san; });
    var book = bookInfo(sans);
    var tc = timeControl(game.headers);
    for (var i = 1; i <= moves.length; i++) {
      var mv = moves[i - 1], c = mv.color, before = evals[i - 1], after = evals[i];
      var info = { ply: i, color: c, san: mv.san, uci: mv.uci, reasons: {} };
      var npm = pos[i - 1].nonPawnMaterial();
      info.phase = npm <= 26 ? 'endgame' : (i <= Math.max(book.bookPly, 16) ? 'opening' : 'middlegame');
      // time
      if (mv.clock != null) {
        var prev = i > 2 ? moves[i - 3].clock : null;
        if (prev == null && i <= 2) prev = tc.base;
        if (prev != null) info.time = Math.max(0, prev - mv.clock + tc.inc);
        info.clock = mv.clock;
      }
      if (!before || !after) { out.push(info); continue; }
      var wb = wpFor(before, c), wa = wpFor(after, c);
      var loss = Math.max(0, wb - wa);
      info.wpBefore = wb; info.wpAfter = wa; info.loss = loss;
      info.acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
      var best = before.lines && before.lines[0], second = before.lines && before.lines[1];
      info.bestUci = best ? best.uci : null; info.bestSan = best ? best.san : null;
      var isBest = !!best && best.uci === mv.uci;
      if (!isBest && best && loss < 0.3) {
        var sb = score(best), sa = score(after); if (c === 'b') { sb = -sb; sa = -sa; }
        isBest = Math.abs(sb - sa) <= 8;
      }
      info.isBest = isBest;
      var legalCount = pos[i - 1].moves().length;
      var prevInfo = out[i - 2];
      var cls;
      if (legalCount === 1) cls = 'forced';
      else if (i <= book.bookPly && loss < 5) cls = 'book';
      else if (isBest || loss < 1) cls = 'best';
      else if (loss < 2) cls = 'excellent';
      else if (loss < 5) cls = 'good';
      else if (loss < 10) cls = 'inaccuracy';
      else if (loss < 20) cls = 'mistake';
      else cls = 'blunder';

      // missed mate
      if (best && best.mate != null && (c === 'w' ? best.mate > 0 : best.mate < 0)) {
        var keeps = after.terminal === 'checkmate' || (after.mate != null && (c === 'w' ? after.mate > 0 : after.mate < 0));
        if (!keeps) { info.reasons.missedMate = Math.abs(best.mate); if (cls !== 'blunder' && cls !== 'mistake') cls = wa < 90 ? 'mistake' : 'miss'; }
      }
      // miss: failed to punish opponent's error
      if (prevInfo && (prevInfo.cls === 'mistake' || prevInfo.cls === 'blunder') && loss >= 8 && ['inaccuracy', 'mistake', 'blunder'].indexOf(cls) >= 0) {
        var wpBeforeTheirError = 100 - prevInfo.wpBefore; // our perspective before their mistake
        if (wa >= wpBeforeTheirError - 6) cls = 'miss';
      }
      if (cls === 'best' && legalCount > 1) {
        var posB = pos[i - 1], posA = pos[i];
        if (wa >= 45 && wb < 97 && isSacrifice(posB, mv, posA, after)) cls = 'brilliant';
        else if (second) {
          var gap = wpFor(best, c) - wpFor(second, c);
          var prevMv = moves[i - 2];
          var recapture = prevMv && prevMv.captured && mv.captured && prevMv.to === mv.to;
          var simpleCapture = mv.captured && C.VAL[mv.captured.toLowerCase()] >= 3 && posB.hanging(c === 'w' ? 'b' : 'w').sq === mv.to;
          if (gap >= 15 && !recapture && !simpleCapture && wa >= 20) cls = 'great';
        }
      }
      info.cls = cls;
      // reasons for errors
      var ob = after.lines && after.lines[0];
      if (after.mate != null && (c === 'w' ? after.mate < 0 : after.mate > 0) && !(before.mate != null && (c === 'w' ? before.mate < 0 : before.mate > 0))) info.reasons.allowsMate = Math.abs(after.mate);
      if (ob && ['inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(cls) >= 0) {
        var bal = lineBalance(pos[i], c, ob.pv, 4), base = matBal(pos[i], c);
        var firstMv = C.uciToMove(pos[i], ob.uci);
        if (firstMv && firstMv.captured && C.VAL[firstMv.captured.toLowerCase()] >= 3) {
          var worst = bal.length > 2 ? Math.max(bal[2], bal[bal.length - 1]) : bal[bal.length - 1];
          if (worst <= base - 2) info.reasons.hangs = { piece: pieceName(firstMv.captured), sq: C.sqName(firstMv.to), reply: ob.san };
        }
        if (best) {
          var bm = C.uciToMove(pos[i - 1], best.uci);
          if (bm && bm.captured && C.VAL[bm.captured.toLowerCase()] >= 3) {
            var bb = lineBalance(pos[i - 1], c, best.pv, 4), b0 = bb[0];
            var gain = Math.min.apply(null, bb.slice(1, 4).length ? [bb[Math.min(bb.length - 1, 3)]] : [b0]);
            if (gain >= b0 + 2) info.reasons.missedWin = { piece: pieceName(bm.captured), san: best.san };
          }
        }
      }
      out.push(info);
    }
    return { moves: out, book: book };
  }

  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : 0; }
  function harmonic(a) { return a.length ? a.length / a.reduce(function (x, y) { return x + 1 / Math.max(y, 1); }, 0) : 0; }
  function gameAccuracy(accs) { if (!accs.length) return null; return (mean(accs) + harmonic(accs)) / 2; }
  function estRating(acc) {
    if (acc == null) return null;
    var pts = [[0, 100], [40, 400], [55, 700], [65, 1000], [72, 1300], [78, 1600], [83, 1900], [87, 2200], [91, 2500], [94, 2750], [97, 3000], [100, 3200]];
    for (var i = 1; i < pts.length; i++) if (acc <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return Math.round((a[1] + (acc - a[0]) / (b[0] - a[0]) * (b[1] - a[1])) / 50) * 50; }
    return 3200;
  }
  function fmtTime(s) {
    if (s == null) return '';
    if (s < 60) return (s < 10 ? s.toFixed(1) : Math.round(s)) + 's';
    var m = Math.floor(s / 60), r = Math.round(s % 60); if (r === 60) { m++; r = 0; }
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function summarize(game, cl) {
    var res = { w: null, b: null };
    ['w', 'b'].forEach(function (c) {
      var mine = cl.moves.filter(function (m) { return m.color === c && m.cls; });
      var counts = {}; ORDER.concat(['forced']).forEach(function (k) { counts[k] = 0; });
      mine.forEach(function (m) { counts[m.cls]++; });
      var accs = mine.map(function (m) { return m.acc; });
      var acc = gameAccuracy(accs);
      var phases = {};
      ['opening', 'middlegame', 'endgame'].forEach(function (ph) {
        var a = mine.filter(function (m) { return m.phase === ph; }).map(function (m) { return m.acc; });
        phases[ph] = a.length ? gameAccuracy(a) : null;
      });
      res[c] = { counts: counts, accuracy: acc, rating: estRating(acc), phases: phases, moves: mine };
    });
    res.keyMoments = cl.moves.filter(function (m) { return ['brilliant', 'great', 'blunder', 'mistake', 'miss'].indexOf(m.cls) >= 0; });
    // turning point: biggest swing
    var tp = null;
    cl.moves.forEach(function (m) { if (m.loss != null && (!tp || m.loss > tp.loss)) tp = m; });
    res.turningPoint = tp && tp.loss >= 10 ? tp : null;
    return res;
  }

  function tipsFor(c, game, cl, sum) {
    var s = sum[c], tips = [], mine = s.moves;
    var colorName = c === 'w' ? 'White' : 'Black';
    var hung = mine.filter(function (m) { return m.reasons.hangs; });
    var allowedMate = mine.filter(function (m) { return m.reasons.allowsMate; });
    var missedMate = mine.filter(function (m) { return m.reasons.missedMate; });
    var missedWin = mine.filter(function (m) { return m.reasons.missedWin; });
    var errs = mine.filter(function (m) { return ['mistake', 'blunder', 'miss'].indexOf(m.cls) >= 0; });
    if (s.accuracy != null && s.accuracy >= 90 && !errs.length) tips.push({ kind: 'good', text: 'Very clean game — no mistakes or blunders. Keep playing like this!' });
    if (s.counts.brilliant) tips.push({ kind: 'good', text: 'You found ' + s.counts.brilliant + ' brilliant move' + (s.counts.brilliant > 1 ? 's' : '') + ' — sacrifices that actually work. Great calculation.' });
    if (s.counts.great) tips.push({ kind: 'good', text: 'You found ' + s.counts.great + ' great move' + (s.counts.great > 1 ? 's' : '') + ' (the only good move in a critical position).' });
    if (hung.length) tips.push({ kind: 'bad', text: 'You left material hanging ' + hung.length + ' time' + (hung.length > 1 ? 's' : '') + ' (e.g. move ' + moveLabel(hung[0]) + '). Before every move, do a blunder check: which of my pieces are attacked, and are they defended enough?', ply: hung[0].ply });
    if (allowedMate.length) tips.push({ kind: 'bad', text: 'You allowed a forced mate on move ' + moveLabel(allowedMate[0]) + '. Always ask what checks your opponent has after your move.', ply: allowedMate[0].ply });
    if (missedMate.length) tips.push({ kind: 'bad', text: 'You missed a forced mate on move ' + moveLabel(missedMate[0]) + ' (' + missedMate[0].bestSan + '). When the enemy king is exposed, look at every check first.', ply: missedMate[0].ply });
    if (missedWin.length) tips.push({ kind: 'bad', text: 'You missed winning material ' + missedWin.length + ' time' + (missedWin.length > 1 ? 's' : '') + ' (e.g. ' + missedWin[0].reasons.missedWin.san + ' on move ' + moveLabel(missedWin[0]) + '). Scan for captures, checks and threats every move.', ply: missedWin[0].ply });
    if (s.counts.miss) tips.push({ kind: 'bad', text: 'You missed ' + s.counts.miss + ' chance' + (s.counts.miss > 1 ? 's' : '') + ' to punish your opponent\'s mistakes. When your opponent makes an unexpected move, slow down — it might be a mistake you can exploit.' });
    var ph = s.phases, worst = null;
    ['opening', 'middlegame', 'endgame'].forEach(function (k) { if (ph[k] != null && (worst === null || ph[k] < ph[worst])) worst = k; });
    if (worst && ph[worst] < 75) {
      var adv = { opening: 'Work on your opening: learn the main ideas and first moves of the ' + (cl.book.name || 'openings you play') + ', and focus on development, center control and king safety.', middlegame: 'Most of your accuracy was lost in the middlegame. Practice tactics puzzles daily and make a plan based on pawn structure and piece activity.', endgame: 'Your endgame cost you points. Study basic endgames (king activity, passed pawns, rook endgames) — they win a lot of games.' };
      tips.push({ kind: 'bad', text: adv[worst] + ' (' + worst + ' accuracy: ' + Math.round(ph[worst]) + '%)' });
    }
    var fast = errs.filter(function (m) { return m.time != null && m.time < 5; });
    if (fast.length) tips.push({ kind: 'bad', text: fast.length + ' of your mistakes were played in under 5 seconds. Take a moment in sharp positions — especially when pieces are hanging or kings are exposed.', ply: fast[0].ply });
    var lowClock = errs.filter(function (m) { return m.clock != null && m.clock < 30; });
    if (lowClock.length) tips.push({ kind: 'bad', text: 'Time trouble: ' + lowClock.length + ' error' + (lowClock.length > 1 ? 's' : '') + ' came with under 30 seconds on your clock. Spend less time in the opening and simple positions.' });
    var bigThink = mine.filter(function (m) { return m.time != null && m.time > 90; });
    if (bigThink.length && errs.some(function (m) { return m.clock != null && m.clock < 60; })) tips.push({ kind: 'bad', text: 'You spent over 90 seconds on ' + bigThink.length + ' move' + (bigThink.length > 1 ? 's' : '') + ' and later ran short on time. Budget your clock.' });
    if (!tips.length) tips.push({ kind: 'good', text: 'Solid game for ' + colorName + '. Review the inaccuracies to squeeze out a few more points.' });
    return tips;
  }
  function moveLabel(m) { var n = Math.ceil(m.ply / 2); return n + (m.color === 'w' ? '. ' : '... ') + m.san; }

  function explain(game, evals, info) {
    if (!info || !info.cls) return { title: info ? info.san : '', lines: [] };
    var k = info.cls, L = [], c = info.color, san = info.san;
    var titles = {
      brilliant: san + ' is brilliant', great: san + ' is a great move', best: san + ' is best', excellent: san + ' is excellent', good: san + ' is good',
      book: san + ' is a book move', forced: san + ' is forced', inaccuracy: san + ' is an inaccuracy', mistake: san + ' is a mistake', miss: san + ' is a miss', blunder: san + ' is a blunder'
    };
    var after = evals[info.ply], before = evals[info.ply - 1];
    var second = before && before.lines && before.lines[1];
    if (after && after.terminal === 'checkmate') L.push('Checkmate! Game over.');
    switch (k) {
      case 'brilliant': L.push('A sacrifice that works! You give up material, but the engine confirms this is the strongest move.'); break;
      case 'great': L.push('The only move that keeps your position on track' + (second ? ' — the next best option, ' + second.san + ', is clearly worse.' : '.')); break;
      case 'best':
        if (!(after && after.terminal)) {
          if (after && after.mate != null && (c === 'w' ? after.mate > 0 : after.mate < 0)) L.push('Finds a forced mate in ' + Math.abs(after.mate) + '.');
          else L.push('The engine\'s top choice in this position.');
        }
        break;
      case 'excellent': L.push('Very close to the engine\'s top choice' + (info.bestSan ? ' (' + info.bestSan + ').' : '.')); break;
      case 'good': L.push('A decent move, but ' + info.bestSan + ' was stronger.'); break;
      case 'book': L.push('A known opening move' + (game._book && game._book.name ? ' in the ' + game._book.name : '') + '.'); break;
      case 'forced': L.push('The only legal move in the position.'); break;
      case 'inaccuracy': L.push('Not the most precise — you let some of your advantage slip.'); break;
      case 'mistake': L.push('This gives your opponent a real chance.'); break;
      case 'miss': L.push('Your opponent made a mistake, but this move fails to punish it.'); break;
      case 'blunder': L.push('A serious error that changes the evaluation dramatically.'); break;
    }
    var r = info.reasons;
    if (r.allowsMate) L.push('It allows mate in ' + r.allowsMate + ' (' + (after.lines[0] ? after.lines[0].san : '') + ').');
    else if (r.hangs) L.push('It hangs your ' + r.hangs.piece + ' on ' + r.hangs.sq + ' — ' + r.hangs.reply + ' wins material.');
    if (r.missedMate) L.push('You had a forced mate in ' + r.missedMate + ' starting with ' + info.bestSan + '.');
    else if (r.missedWin) L.push(r.missedWin.san + ' would have won ' + article(r.missedWin.piece) + ' ' + r.missedWin.piece + '.');
    else if (['inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(k) >= 0 && info.bestSan) L.push('Best was ' + info.bestSan + '.');
    if (info.time != null) L.push('Time spent: ' + fmtTime(info.time) + (info.clock != null ? ' · ' + fmtTime(info.clock) + ' left' : '') + '.');
    return { title: titles[k], lines: L };
  }

  function annotatedPGN(game, evals, cl) {
    var h = Object.assign({}, game.headers);
    h.Annotator = 'Game Review';
    var out = Object.keys(h).map(function (k) { return '[' + k + ' "' + String(h[k]).replace(/"/g, '\\"') + '"]'; }).join('\n') + '\n\n';
    var parts = [];
    game.moves.forEach(function (m, idx) {
      var info = cl.moves[idx], pos = game.positions[idx];
      if (m.color === 'w') parts.push(pos.full + '.'); else if (idx === 0) parts.push(pos.full + '...');
      var nag = info && info.cls ? CLASSES[info.cls].nag : '';
      parts.push(m.san + nag);
      var e = evals[idx + 1], com = [];
      if (e && !e.terminal) com.push('[%eval ' + (e.mate != null ? '#' + e.mate : (e.cp / 100).toFixed(2)) + ']');
      if (info && info.cls) {
        com.push(CLASSES[info.cls].label + '.');
        if (['inaccuracy', 'mistake', 'blunder', 'miss'].indexOf(info.cls) >= 0 && info.bestSan) com.push('Best was ' + info.bestSan + '.');
      }
      if (com.length) parts.push('{' + com.join(' ') + '}');
      if (m.color === 'w' && com.length && idx + 1 < game.moves.length) parts.push(pos.full + '...');
    });
    parts.push(game.result || '*');
    var lines = [], line = '';
    parts.forEach(function (p) { if ((line + ' ' + p).length > 90) { lines.push(line); line = p; } else line = line ? line + ' ' + p : p; });
    lines.push(line);
    return out + lines.join('\n') + '\n';
  }

  return { CLASSES: CLASSES, ORDER: ORDER, winPct: winPct, wpFor: wpFor, fmtEval: fmtEval, fmtTime: fmtTime, normalize: normalize, terminalEval: terminalEval, classify: classify, summarize: summarize, tipsFor: tipsFor, explain: explain, annotatedPGN: annotatedPGN, bookInfo: bookInfo, estRating: estRating, moveLabel: moveLabel };
})();
if (typeof module !== 'undefined') module.exports = Review;
