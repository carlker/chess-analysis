var ChessCore = (function () {
  'use strict';
  var FILES = 'abcdefgh';
  var START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  var VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  var NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  function sqName(s) { return FILES[s & 7] + ((s >> 3) + 1); }
  function sqIdx(n) { return (n.charCodeAt(1) - 49) * 8 + (n.charCodeAt(0) - 97); }
  function colorOf(p) { return p === p.toUpperCase() ? 'w' : 'b'; }
  function typeOf(p) { return p.toLowerCase(); }

  var KN = [], KG = [], RAYS = [];
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]; // 0-3 rook, 4-7 bishop
  (function init() {
    var no = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
    for (var s = 0; s < 64; s++) {
      var f = s & 7, r = s >> 3, a = [], b = [], rays = [];
      no.forEach(function (o) { var nf = f + o[0], nr = r + o[1]; if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) a.push(nr * 8 + nf); });
      DIRS.forEach(function (o) {
        var nf = f + o[0], nr = r + o[1];
        if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) b.push(nr * 8 + nf);
        var ray = []; nf = f + o[0]; nr = r + o[1];
        while (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) { ray.push(nr * 8 + nf); nf += o[0]; nr += o[1]; }
        rays.push(ray);
      });
      KN.push(a); KG.push(b); RAYS.push(rays);
    }
  })();

  function Position(fen) { this.load(fen || START); }
  Position.prototype.load = function (fen) {
    var parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error('Invalid FEN');
    var rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('Invalid FEN');
    var b = new Array(64).fill('');
    for (var i = 0; i < 8; i++) {
      var r = 7 - i, f = 0;
      for (var j = 0; j < rows[i].length; j++) {
        var c = rows[i][j];
        if (/[1-8]/.test(c)) f += +c;
        else if (/[prnbqkPRNBQK]/.test(c)) { if (f > 7) throw new Error('Invalid FEN'); b[r * 8 + f] = c; f++; }
        else throw new Error('Invalid FEN');
      }
      if (f !== 8) throw new Error('Invalid FEN');
    }
    this.board = b;
    this.turn = parts[1] === 'b' ? 'b' : 'w';
    this.castling = parts[2] === '-' ? '' : parts[2].replace(/[^KQkq]/g, '');
    this.ep = parts[3] && parts[3] !== '-' ? sqIdx(parts[3]) : -1;
    this.half = parseInt(parts[4] || '0', 10) || 0;
    this.full = parseInt(parts[5] || '1', 10) || 1;
    if (this.kingSq('w') < 0 || this.kingSq('b') < 0) throw new Error('Invalid FEN: missing king');
    this._legal = null;
  };
  Position.prototype.fen = function () {
    var s = '';
    for (var r = 7; r >= 0; r--) {
      var e = 0;
      for (var f = 0; f < 8; f++) {
        var p = this.board[r * 8 + f];
        if (!p) e++; else { if (e) { s += e; e = 0; } s += p; }
      }
      if (e) s += e;
      if (r) s += '/';
    }
    var cs = '';
    ['K', 'Q', 'k', 'q'].forEach(function (c) { if (this.castling.indexOf(c) >= 0) cs += c; }, this);
    return s + ' ' + this.turn + ' ' + (cs || '-') + ' ' + (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
  };
  Position.prototype.clone = function () {
    var p = Object.create(Position.prototype);
    p.board = this.board.slice(); p.turn = this.turn; p.castling = this.castling;
    p.ep = this.ep; p.half = this.half; p.full = this.full; p._legal = null;
    return p;
  };
  Position.prototype.kingSq = function (c) {
    var k = c === 'w' ? 'K' : 'k';
    return this.board.indexOf(k);
  };
  Position.prototype.attackers = function (sq, by, firstOnly) {
    var b = this.board, out = [], f = sq & 7, i, s, p;
    var up = by === 'w';
    var pawn = up ? 'P' : 'p', knight = up ? 'N' : 'n', king = up ? 'K' : 'k';
    var bish = up ? 'B' : 'b', rook = up ? 'R' : 'r', queen = up ? 'Q' : 'q';
    // pawns
    if (up) {
      if (f > 0 && sq - 9 >= 0 && b[sq - 9] === pawn) { out.push(sq - 9); if (firstOnly) return out; }
      if (f < 7 && sq - 7 >= 0 && b[sq - 7] === pawn) { out.push(sq - 7); if (firstOnly) return out; }
    } else {
      if (f > 0 && sq + 7 < 64 && b[sq + 7] === pawn) { out.push(sq + 7); if (firstOnly) return out; }
      if (f < 7 && sq + 9 < 64 && b[sq + 9] === pawn) { out.push(sq + 9); if (firstOnly) return out; }
    }
    var kn = KN[sq];
    for (i = 0; i < kn.length; i++) if (b[kn[i]] === knight) { out.push(kn[i]); if (firstOnly) return out; }
    var kg = KG[sq];
    for (i = 0; i < kg.length; i++) if (b[kg[i]] === king) { out.push(kg[i]); if (firstOnly) return out; }
    var rays = RAYS[sq];
    for (var d = 0; d < 8; d++) {
      var ray = rays[d], slider = d < 4 ? rook : bish;
      for (i = 0; i < ray.length; i++) {
        s = ray[i]; p = b[s];
        if (p) { if (p === slider || p === queen) { out.push(s); if (firstOnly) return out; } break; }
      }
    }
    return out;
  };
  Position.prototype.isAttacked = function (sq, by) { return this.attackers(sq, by, true).length > 0; };
  Position.prototype.inCheck = function (c) {
    c = c || this.turn;
    return this.isAttacked(this.kingSq(c), c === 'w' ? 'b' : 'w');
  };
  Position.prototype.pseudoMoves = function () {
    var b = this.board, us = this.turn, them = us === 'w' ? 'b' : 'w', moves = [];
    var self = this;
    function add(from, to, piece, flags, promo) {
      var cap = b[to];
      if (flags.indexOf('e') >= 0) cap = us === 'w' ? 'p' : 'P';
      if (cap) flags += 'c';
      moves.push({ from: from, to: to, piece: piece, captured: cap, promotion: promo || '', flags: flags });
    }
    for (var s = 0; s < 64; s++) {
      var p = b[s];
      if (!p || colorOf(p) !== us) continue;
      var t = typeOf(p), i, to;
      if (t === 'p') {
        var dir = us === 'w' ? 8 : -8, startR = us === 'w' ? 1 : 6, lastR = us === 'w' ? 7 : 0;
        var f = s & 7, r = s >> 3;
        to = s + dir;
        var pushPromo = function (from, to2, flags) {
          if ((to2 >> 3) === lastR) ['q', 'r', 'b', 'n'].forEach(function (pr) { add(from, to2, p, flags, pr); });
          else add(from, to2, p, flags);
        };
        if (to >= 0 && to < 64 && !b[to]) {
          pushPromo(s, to, '');
          if (r === startR && !b[to + dir]) add(s, to + dir, p, 'b');
        }
        [-1, 1].forEach(function (df) {
          var nf = f + df; if (nf < 0 || nf > 7) return;
          var t2 = s + dir + df;
          if (t2 < 0 || t2 > 63) return;
          if (b[t2] && colorOf(b[t2]) === them) pushPromo(s, t2, '');
          else if (t2 === self.ep && !b[t2]) add(s, t2, p, 'e');
        });
      } else if (t === 'n' || t === 'k') {
        var tbl = t === 'n' ? KN[s] : KG[s];
        for (i = 0; i < tbl.length; i++) {
          to = tbl[i];
          if (!b[to] || colorOf(b[to]) === them) add(s, to, p, '');
        }
        if (t === 'k') {
          var cr = this.castling;
          if (us === 'w' && s === 4) {
            if (cr.indexOf('K') >= 0 && b[7] === 'R' && !b[5] && !b[6] && !this.isAttacked(4, 'b') && !this.isAttacked(5, 'b') && !this.isAttacked(6, 'b')) add(4, 6, p, 'k');
            if (cr.indexOf('Q') >= 0 && b[0] === 'R' && !b[3] && !b[2] && !b[1] && !this.isAttacked(4, 'b') && !this.isAttacked(3, 'b') && !this.isAttacked(2, 'b')) add(4, 2, p, 'q');
          } else if (us === 'b' && s === 60) {
            if (cr.indexOf('k') >= 0 && b[63] === 'r' && !b[61] && !b[62] && !this.isAttacked(60, 'w') && !this.isAttacked(61, 'w') && !this.isAttacked(62, 'w')) add(60, 62, p, 'k');
            if (cr.indexOf('q') >= 0 && b[56] === 'r' && !b[59] && !b[58] && !b[57] && !this.isAttacked(60, 'w') && !this.isAttacked(59, 'w') && !this.isAttacked(58, 'w')) add(60, 58, p, 'q');
          }
        }
      } else {
        var d0 = t === 'r' ? 0 : t === 'b' ? 4 : 0, d1 = t === 'r' ? 4 : 8;
        for (var d = d0; d < d1; d++) {
          var ray = RAYS[s][d];
          for (i = 0; i < ray.length; i++) {
            to = ray[i];
            if (!b[to]) add(s, to, p, '');
            else { if (colorOf(b[to]) === them) add(s, to, p, ''); break; }
          }
        }
      }
    }
    return moves;
  };
  Position.prototype._apply = function (m) {
    var b = this.board, us = this.turn;
    b[m.to] = m.promotion ? (us === 'w' ? m.promotion.toUpperCase() : m.promotion) : m.piece;
    b[m.from] = '';
    if (m.flags.indexOf('e') >= 0) b[us === 'w' ? m.to - 8 : m.to + 8] = '';
    if (m.flags.indexOf('k') >= 0) { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = ''; }
    if (m.flags.indexOf('q') >= 0) { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = ''; }
    var cr = this.castling;
    if (cr) {
      if (m.piece === 'K') cr = cr.replace(/[KQ]/g, '');
      if (m.piece === 'k') cr = cr.replace(/[kq]/g, '');
      [[0, 'Q'], [7, 'K'], [56, 'q'], [63, 'k']].forEach(function (x) { if (m.from === x[0] || m.to === x[0]) cr = cr.replace(x[1], ''); });
      this.castling = cr;
    }
    this.ep = m.flags.indexOf('b') >= 0 ? (m.from + m.to) / 2 : -1;
    this.half = (typeOf(m.piece) === 'p' || m.captured) ? 0 : this.half + 1;
    if (us === 'b') this.full++;
    this.turn = us === 'w' ? 'b' : 'w';
    this._legal = null;
  };
  Position.prototype.moves = function () {
    if (this._legal) return this._legal;
    var us = this.turn, them = us === 'w' ? 'b' : 'w', out = [];
    var ps = this.pseudoMoves();
    for (var i = 0; i < ps.length; i++) {
      var c = this.clone(); c._apply(ps[i]);
      if (!c.isAttacked(c.kingSq(us), them)) { ps[i].uci = sqName(ps[i].from) + sqName(ps[i].to) + ps[i].promotion; out.push(ps[i]); }
    }
    this._legal = out;
    return out;
  };
  Position.prototype.play = function (m) { this._apply(m); return this; };
  Position.prototype.after = function (m) { var c = this.clone(); c._apply(m); return c; };
  Position.prototype.isCheckmate = function () { return this.moves().length === 0 && this.inCheck(); };
  Position.prototype.isStalemate = function () { return this.moves().length === 0 && !this.inCheck(); };
  Position.prototype.insufficient = function () {
    var minors = 0, other = 0;
    for (var s = 0; s < 64; s++) {
      var p = this.board[s]; if (!p) continue;
      var t = typeOf(p);
      if (t === 'k') continue;
      if (t === 'n' || t === 'b') minors++; else other++;
    }
    return other === 0 && minors <= 1;
  };
  Position.prototype.san = function (m) {
    var s;
    if (m.flags.indexOf('k') >= 0) s = 'O-O';
    else if (m.flags.indexOf('q') >= 0) s = 'O-O-O';
    else {
      var t = typeOf(m.piece);
      if (t === 'p') {
        s = m.captured ? FILES[m.from & 7] + 'x' : '';
        s += sqName(m.to);
        if (m.promotion) s += '=' + m.promotion.toUpperCase();
      } else {
        s = t.toUpperCase();
        var others = this.moves().filter(function (o) { return o.piece === m.piece && o.to === m.to && o.from !== m.from; });
        if (others.length) {
          var sameFile = others.some(function (o) { return (o.from & 7) === (m.from & 7); });
          var sameRank = others.some(function (o) { return (o.from >> 3) === (m.from >> 3); });
          if (!sameFile) s += FILES[m.from & 7];
          else if (!sameRank) s += (m.from >> 3) + 1;
          else s += sqName(m.from);
        }
        if (m.captured) s += 'x';
        s += sqName(m.to);
      }
    }
    var a = this.after(m);
    if (a.inCheck()) s += a.moves().length ? '+' : '#';
    return s;
  };
  Position.prototype.findMove = function (str) {
    if (!str) return null;
    var legal = this.moves();
    var clean = str.replace(/[+#!?]+$/g, '').replace(/[+#]/g, '').replace(/0/g, 'O').trim();
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(str)) {
      var u = legal.filter(function (m) { return m.uci === str; });
      if (u.length) return u[0];
    }
    if (clean === 'O-O' || clean === 'O-O-O') {
      var fl = clean === 'O-O' ? 'k' : 'q';
      return legal.filter(function (m) { return m.flags.indexOf(fl) >= 0; })[0] || null;
    }
    var mm = clean.match(/^([NBRQK])?([a-h])?([1-8])?[x:-]?([a-h][1-8])(?:=?([NBRQnbrq]))?(?:e\.?p\.?)?$/);
    if (!mm) return null;
    var pt = (mm[1] || 'p').toLowerCase(), ff = mm[2], fr = mm[3], to = sqIdx(mm[4]), pr = (mm[5] || '').toLowerCase();
    var c = legal.filter(function (m) {
      if (typeOf(m.piece) !== pt || m.to !== to) return false;
      if (ff && FILES[m.from & 7] !== ff) return false;
      if (fr && String((m.from >> 3) + 1) !== fr) return false;
      if (m.promotion !== (pt === 'p' && ((to >> 3) === 7 || (to >> 3) === 0) ? (pr || 'q') : '')) return false;
      return true;
    });
    // "b" can be a bishop or the b-file; bxc3 vs Bxc3 handled by case. Accept lowercase piece letters as fallback.
    return c.length === 1 ? c[0] : null;
  };
  Position.prototype.material = function (c) {
    var t = 0;
    for (var s = 0; s < 64; s++) {
      var p = this.board[s];
      if (p && colorOf(p) === c) t += VAL[typeOf(p)];
    }
    return t;
  };
  Position.prototype.nonPawnMaterial = function () {
    var t = 0;
    for (var s = 0; s < 64; s++) { var p = this.board[s]; if (p) { var k = typeOf(p); if (k !== 'p' && k !== 'k') t += VAL[k]; } }
    return t;
  };
  // biggest value (>=3) of c's pieces that are attacked and either undefended or attacked by a cheaper piece
  Position.prototype.hanging = function (c) {
    var them = c === 'w' ? 'b' : 'w', best = 0, bestSq = -1;
    for (var s = 0; s < 64; s++) {
      var p = this.board[s];
      if (!p || colorOf(p) !== c) continue;
      var v = VAL[typeOf(p)];
      if (v < 3) continue;
      var att = this.attackers(s, them);
      if (!att.length) continue;
      var self = this;
      var minAtt = Math.min.apply(null, att.map(function (a) { var t = typeOf(self.board[a]); return t === 'k' ? 100 : VAL[t]; }));
      var defended = this.attackers(s, c).length > 0;
      var kingOnly = minAtt === 100;
      if (kingOnly && defended) continue;
      if (!defended || minAtt < v) { if (v > best) { best = v; bestSq = s; } }
    }
    return { value: best, sq: bestSq };
  };

  function parsePGN(text) {
    text = text.replace(/\r/g, '').replace(/^﻿/, '');
    var headers = {}, hre = /\[\s*(\w+)\s+"((?:[^"\\]|\\.)*)"\s*\]/g, m;
    while ((m = hre.exec(text))) headers[m[1]] = m[2].replace(/\\"/g, '"');
    var body = text.replace(/\[\s*\w+\s+"(?:[^"\\]|\\.)*"\s*\]/g, ' ');
    var tokens = [], i = 0, depth = 0;
    while (i < body.length) {
      var ch = body[i];
      if (ch === '{') {
        var j = body.indexOf('}', i); if (j < 0) j = body.length;
        if (depth === 0) tokens.push({ comment: body.slice(i + 1, j) });
        i = j + 1; continue;
      }
      if (ch === ';') { var k = body.indexOf('\n', i); i = k < 0 ? body.length : k + 1; continue; }
      if (ch === '(') { depth++; i++; continue; }
      if (ch === ')') { depth = Math.max(0, depth - 1); i++; continue; }
      if (/\s/.test(ch)) { i++; continue; }
      var st = i;
      while (i < body.length && !/[\s{}();]/.test(body[i])) i++;
      if (depth === 0) tokens.push({ t: body.slice(st, i) });
    }
    var startFen = headers.FEN && (headers.SetUp === '1' || headers.FEN) ? headers.FEN : START;
    var pos = new Position(startFen);
    var positions = [pos.clone()], moves = [], result = headers.Result || '*';
    for (var n = 0; n < tokens.length; n++) {
      var tk = tokens[n];
      if (tk.comment !== undefined) {
        if (moves.length) {
          var clk = tk.comment.match(/\[%clk\s+([\d:.]+)\]/);
          if (clk) moves[moves.length - 1].clock = parseClock(clk[1]);
        }
        continue;
      }
      var s = tk.t.replace(/^\d+\.+/, '');
      if (!s) continue;
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(s)) { result = s; continue; }
      if (/^\$\d+$/.test(s) || /^[!?]+$/.test(s)) continue;
      if (/^\d+$/.test(s)) continue;
      var mv = pos.findMove(s);
      if (!mv) throw new Error('Illegal or unreadable move "' + s + '" at move ' + pos.full + (pos.turn === 'w' ? '.' : '...'));
      var san = pos.san(mv);
      var color = pos.turn;
      pos.play(mv);
      moves.push({ san: san, uci: mv.uci, from: mv.from, to: mv.to, piece: mv.piece, captured: mv.captured, promotion: mv.promotion, flags: mv.flags, color: color });
      positions.push(pos.clone());
    }
    return { headers: headers, moves: moves, positions: positions, result: result, startFen: startFen };
  }
  function parseClock(s) {
    var p = s.split(':').map(parseFloat), t = 0;
    for (var i = 0; i < p.length; i++) t = t * 60 + p[i];
    return t;
  }
  function uciToMove(pos, uci) {
    var l = pos.moves();
    for (var i = 0; i < l.length; i++) if (l[i].uci === uci) return l[i];
    return null;
  }
  function pvToSan(fen, pv, max) {
    var pos = typeof fen === 'string' ? new Position(fen) : fen.clone(), out = [];
    for (var i = 0; i < pv.length && i < (max || 99); i++) {
      var m = uciToMove(pos, pv[i]);
      if (!m) break;
      out.push({ san: pos.san(m), color: pos.turn, num: pos.full });
      pos.play(m);
    }
    return out;
  }
  function perft(pos, d) {
    if (d === 0) return 1;
    var ms = pos.moves(), n = 0;
    if (d === 1) return ms.length;
    for (var i = 0; i < ms.length; i++) n += perft(pos.after(ms[i]), d - 1);
    return n;
  }
  return { Position: Position, START: START, VAL: VAL, NAMES: NAMES, sqName: sqName, sqIdx: sqIdx, colorOf: colorOf, typeOf: typeOf, parsePGN: parsePGN, uciToMove: uciToMove, pvToSan: pvToSan, perft: perft };
})();
if (typeof module !== 'undefined') module.exports = ChessCore;
