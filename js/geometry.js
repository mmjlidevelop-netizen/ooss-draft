(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  function canvasToPixel(cx, cy, imgHeight) {
    return { x: cx, y: imgHeight - cy };
  }

  function pixelToCanvas(px, py, imgHeight) {
    return { x: px, y: imgHeight - py };
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function mod(n, m) {
    return ((n % m) + m) % m;
  }

  /**
   * Compute 3x3 homography mapping unit square (0,0)->p0(TL), (1,0)->p1(TR),
   * (1,1)->p2(BR), (0,1)->p3(BL) into image canvas coordinates.
   */
  function computeHomography(corners) {
    if (!corners || corners.length !== 4) return null;
    var x0 = corners[0].x, y0 = corners[0].y;
    var x1 = corners[1].x, y1 = corners[1].y;
    var x2 = corners[2].x, y2 = corners[2].y;
    var x3 = corners[3].x, y3 = corners[3].y;

    var dx1 = x1 - x2;
    var dy1 = y1 - y2;
    var dx2 = x3 - x2;
    var dy2 = y3 - y2;
    var sx = x0 - x1 + x2 - x3;
    var sy = y0 - y1 + y2 - y3;

    var det = dx1 * dy2 - dx2 * dy1;
    var g = 0, h = 0;
    if (Math.abs(det) > 1e-9) {
      g = (sx * dy2 - dx2 * sy) / det;
      h = (dx1 * sy - sx * dy1) / det;
    } else if (Math.abs(sx) > 1e-6 || Math.abs(sy) > 1e-6) {
      return null;
    }

    var a = x1 - x0 + g * x1;
    var b = x3 - x0 + h * x3;
    var c = x0;
    var d = y1 - y0 + g * y1;
    var e = y3 - y0 + h * y3;
    var f = y0;

    // Adjugate for inverse
    var A = e - f * h;
    var B = c * h - b;
    var C = b * f - c * e;
    var D = f * g - d;
    var E = a - c * g;
    var F = c * d - a * f;
    var G = d * h - e * g;
    var H_ = b * g - a * h;
    var I = a * e - b * d;

    var detH = a * A + b * D + c * G;
    if (Math.abs(detH) < 1e-9) return null;

    return {
      // forward
      a: a, b: b, c: c,
      d: d, e: e, f: f,
      g: g, h: h,
      // inverse
      A: A, B: B, C: C,
      D: D, E: E, F: F,
      G: G, H_: H_, I: I
    };
  }

  function unitToImage(H, s, t) {
    if (!H) return null;
    var w = H.g * s + H.h * t + 1;
    if (w <= 1e-4) return null;
    return {
      x: (H.a * s + H.b * t + H.c) / w,
      y: (H.d * s + H.e * t + H.f) / w
    };
  }

  function imageToUnit(H, x, y) {
    if (!H) return null;
    var w = H.G * x + H.H_ * y + H.I;
    if (Math.abs(w) < 1e-9) return null;
    return {
      s: (H.A * x + H.B * y + H.C) / w,
      t: (H.D * x + H.E * y + H.F) / w
    };
  }

  function getBoardBounds(board) {
    return {
      uMin: -board.extLeft,
      uMax: board.origCols + board.extRight,
      vMin: -(board.origRows + board.extBottom),
      vMax: board.extTop,
      totalCols: board.extLeft + board.origCols + board.extRight,
      totalRows: board.extTop + board.origRows + board.extBottom
    };
  }

  function boardToImage(board, u, v, cachedH) {
    var H = cachedH || computeHomography(board.corners);
    if (!H) return null;
    var s = u / board.origCols;
    var t = -v / board.origRows;
    return unitToImage(H, s, t);
  }

  function imageToBoard(board, x, y, cachedH) {
    var H = cachedH || computeHomography(board.corners);
    if (!H) return null;
    var st = imageToUnit(H, x, y);
    if (!st) return null;
    return {
      u: st.s * board.origCols,
      v: -st.t * board.origRows
    };
  }

  /**
   * Check whether 4 corners form a non-self-intersecting quad with positive area.
   */
  function isValidQuad(pts) {
    if (!pts || pts.length !== 4) return false;
    var area2 = 0;
    for (var i = 0; i < 4; i++) {
      var a = pts[i];
      var b = pts[(i + 1) % 4];
      area2 += (a.x * b.y - b.x * a.y);
    }
    if (Math.abs(area2) < 10) return false;
    // Ensure all cross products have the same sign (convex)
    var sign = 0;
    for (var j = 0; j < 4; j++) {
      var p0 = pts[j];
      var p1 = pts[(j + 1) % 4];
      var p2 = pts[(j + 2) % 4];
      var cross = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x);
      if (Math.abs(cross) < 1e-3) return false;
      if (sign === 0) sign = cross > 0 ? 1 : -1;
      else if ((cross > 0 ? 1 : -1) !== sign) return false;
    }
    return computeHomography(pts) !== null;
  }

  function pointInPolygon(px, py, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i].x, yi = poly[i].y;
      var xj = poly[j].x, yj = poly[j].y;
      var intersect = ((yi > py) !== (yj > py)) &&
        (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    var lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-9) return Math.hypot(px - ax, py - ay);
    var t = clamp(((px - ax) * dx + (py - ay) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  }

  /**
   * Resolve a flexible anchor ({ mode: 'board', boardId, u, v } | { mode: 'pixel', x, y })
   * to image canvas coordinates { x, y }.
   */
  function resolveAnchor(anchor, boardsById) {
    if (!anchor) return { x: 0, y: 0 };
    if (anchor.mode === 'board' && boardsById && boardsById[anchor.boardId]) {
      var b = boardsById[anchor.boardId];
      var pt = boardToImage(b, anchor.u, anchor.v);
      if (pt) return pt;
    }
    return { x: anchor.x || 0, y: anchor.y || 0 };
  }

  /**
   * Return the 3 triangle vertices and hypotenuse endpoints for a mirror object.
   * Returned structure: { tri: [rightAnglePt, legPtA, legPtB], hyp: [pA, pB], faceTarget: pt }
   */
  function getMirrorGeometry(mirror, boardsById) {
    var orient = mod(mirror.orientation || 0, 4);
    var TL, TR, BR, BL;

    if (mirror.mode === 'board' && boardsById && boardsById[mirror.boardId]) {
      var b = boardsById[mirror.boardId];
      var H = computeHomography(b.corners);
      var col = mirror.col;
      var row = mirror.row;
      TL = boardToImage(b, col, row + 1, H);
      TR = boardToImage(b, col + 1, row + 1, H);
      BR = boardToImage(b, col + 1, row, H);
      BL = boardToImage(b, col, row, H);
      if (!TL || !TR || !BR || !BL) return null;
    } else {
      var half = (mirror.size || 52) / 2;
      var cx = mirror.x;
      var cy = mirror.y;
      TL = { x: cx - half, y: cy - half };
      TR = { x: cx + half, y: cy - half };
      BR = { x: cx + half, y: cy + half };
      BL = { x: cx - half, y: cy + half };
    }

    // Orientation cycles right-angle corner CW: 0=BL, 1=TL, 2=TR, 3=BR
    if (orient === 0) {
      return { tri: [BL, TL, BR], hyp: [TL, BR], faceTarget: TR, quad: [TL, TR, BR, BL] };
    } else if (orient === 1) {
      return { tri: [TL, TR, BL], hyp: [TR, BL], faceTarget: BR, quad: [TL, TR, BR, BL] };
    } else if (orient === 2) {
      return { tri: [TR, BR, TL], hyp: [BR, TL], faceTarget: BL, quad: [TL, TR, BR, BL] };
    } else {
      return { tri: [BR, BL, TR], hyp: [BL, TR], faceTarget: TL, quad: [TL, TR, BR, BL] };
    }
  }

  /**
   * Find closest snap point (grid intersection or cell center) on visible boards.
   * boards should be ordered from topmost to bottommost.
   */
  function findBestSnapPoint(cx, cy, visibleBoards, thresholdImgPx) {
    var best = null;
    var bestDist = thresholdImgPx;

    for (var i = 0; i < visibleBoards.length; i++) {
      var b = visibleBoards[i];
      var H = computeHomography(b.corners);
      if (!H) continue;
      var uv = imageToBoard(b, cx, cy, H);
      if (!uv) continue;
      var bounds = getBoardBounds(b);

      if (uv.u < bounds.uMin - 0.6 || uv.u > bounds.uMax + 0.6 ||
          uv.v < bounds.vMin - 0.6 || uv.v > bounds.vMax + 0.6) {
        continue;
      }

      // Candidate 1: nearest grid vertex
      var vu = clamp(Math.round(uv.u), bounds.uMin, bounds.uMax);
      var vv = clamp(Math.round(uv.v), bounds.vMin, bounds.vMax);
      var vPt = boardToImage(b, vu, vv, H);
      if (vPt) {
        var vd = dist(cx, cy, vPt.x, vPt.y);
        if (vd < bestDist) {
          bestDist = vd;
          best = { boardId: b.id, u: vu, v: vv, x: vPt.x, y: vPt.y, kind: 'vertex' };
        }
      }

      // Candidate 2: nearest cell center
      var cu = clamp(Math.floor(uv.u) + 0.5, bounds.uMin + 0.5, bounds.uMax - 0.5);
      var cv = clamp(Math.floor(uv.v) + 0.5, bounds.vMin + 0.5, bounds.vMax - 0.5);
      var cPt = boardToImage(b, cu, cv, H);
      if (cPt) {
        var cd = dist(cx, cy, cPt.x, cPt.y);
        if (cd < bestDist) {
          bestDist = cd;
          best = { boardId: b.id, u: cu, v: cv, x: cPt.x, y: cPt.y, kind: 'center' };
        }
      }
    }
    return best;
  }

  /**
   * Find the topmost board cell containing image point (cx, cy).
   */
  function findSnapCell(cx, cy, visibleBoards) {
    for (var i = 0; i < visibleBoards.length; i++) {
      var b = visibleBoards[i];
      var H = computeHomography(b.corners);
      if (!H) continue;
      var uv = imageToBoard(b, cx, cy, H);
      if (!uv) continue;
      var bounds = getBoardBounds(b);
      if (uv.u >= bounds.uMin && uv.u < bounds.uMax &&
          uv.v >= bounds.vMin && uv.v < bounds.vMax) {
        return {
          boardId: b.id,
          col: Math.floor(uv.u),
          row: Math.floor(uv.v)
        };
      }
    }
    return null;
  }

  /**
   * Get outer quad corners of the extended board (TL, TR, BR, BL) in image coords.
   */
  function getBoardOuterQuad(board, cachedH) {
    var H = cachedH || computeHomography(board.corners);
    if (!H) return null;
    var bounds = getBoardBounds(board);
    var tl = boardToImage(board, bounds.uMin, bounds.vMax, H);
    var tr = boardToImage(board, bounds.uMax, bounds.vMax, H);
    var br = boardToImage(board, bounds.uMax, bounds.vMin, H);
    var bl = boardToImage(board, bounds.uMin, bounds.vMin, H);
    if (!tl || !tr || !br || !bl) return null;
    return [tl, tr, br, bl];
  }

  /**
   * Compute interactive handle positions for a selected checkerboard in image coords.
   */
  function getBoardHandles(board, zoom) {
    var H = computeHomography(board.corners);
    if (!H) return null;
    var c = board.corners;
    var bounds = getBoardBounds(board);

    // Base quad edge midpoints (in unit space so they sit accurately on perspective edges)
    var midTop = unitToImage(H, 0.5, 0) || { x: (c[0].x + c[1].x) / 2, y: (c[0].y + c[1].y) / 2 };
    var midRight = unitToImage(H, 1, 0.5) || { x: (c[1].x + c[2].x) / 2, y: (c[1].y + c[2].y) / 2 };
    var midBottom = unitToImage(H, 0.5, 1) || { x: (c[2].x + c[3].x) / 2, y: (c[2].y + c[3].y) / 2 };
    var midLeft = unitToImage(H, 0, 0.5) || { x: (c[3].x + c[0].x) / 2, y: (c[3].y + c[0].y) / 2 };
    var center = unitToImage(H, 0.5, 0.5) || {
      x: (c[0].x + c[1].x + c[2].x + c[3].x) / 4,
      y: (c[0].y + c[1].y + c[2].y + c[3].y) / 4
    };

    // Outward tiling extension handles placed offset outward from outer edges
    var uMid = (bounds.uMin + bounds.uMax) / 2;
    var vMid = (bounds.vMin + bounds.vMax) / 2;
    var outOffsetImg = 24 / Math.max(zoom || 1, 0.25);

    function makeExtHandle(uEdge, vEdge, uIn, vIn) {
      var pOut = boardToImage(board, uEdge, vEdge, H);
      var pIn = boardToImage(board, uIn, vIn, H);
      if (!pOut || !pIn) return null;
      var vx = pOut.x - pIn.x;
      var vy = pOut.y - pIn.y;
      var len = Math.hypot(vx, vy) || 1;
      return {
        x: pOut.x + (vx / len) * outOffsetImg,
        y: pOut.y + (vy / len) * outOffsetImg,
        anchorX: pOut.x,
        anchorY: pOut.y
      };
    }

    return {
      corners: [
        { idx: 0, x: c[0].x, y: c[0].y },
        { idx: 1, x: c[1].x, y: c[1].y },
        { idx: 2, x: c[2].x, y: c[2].y },
        { idx: 3, x: c[3].x, y: c[3].y }
      ],
      mids: [
        { side: 'top', x: midTop.x, y: midTop.y },
        { side: 'right', x: midRight.x, y: midRight.y },
        { side: 'bottom', x: midBottom.x, y: midBottom.y },
        { side: 'left', x: midLeft.x, y: midLeft.y }
      ],
      center: center,
      exts: {
        top: makeExtHandle(uMid, bounds.vMax, uMid, bounds.vMax - 0.5),
        right: makeExtHandle(bounds.uMax, vMid, bounds.uMax - 0.5, vMid),
        bottom: makeExtHandle(uMid, bounds.vMin, uMid, bounds.vMin + 0.5),
        left: makeExtHandle(bounds.uMin, vMid, bounds.uMin + 0.5, vMid)
      }
    };
  }

  function formatGridNum(val) {
    var rounded = Math.round(val * 100) / 100;
    if (Math.abs(rounded - Math.round(rounded)) < 1e-6) return String(Math.round(rounded));
    return String(rounded);
  }

  CBD.geo = {
    canvasToPixel: canvasToPixel,
    pixelToCanvas: pixelToCanvas,
    dist: dist,
    clamp: clamp,
    mod: mod,
    computeHomography: computeHomography,
    unitToImage: unitToImage,
    imageToUnit: imageToUnit,
    getBoardBounds: getBoardBounds,
    boardToImage: boardToImage,
    imageToBoard: imageToBoard,
    isValidQuad: isValidQuad,
    pointInPolygon: pointInPolygon,
    distToSegment: distToSegment,
    resolveAnchor: resolveAnchor,
    getMirrorGeometry: getMirrorGeometry,
    findBestSnapPoint: findBestSnapPoint,
    findSnapCell: findSnapCell,
    getBoardOuterQuad: getBoardOuterQuad,
    getBoardHandles: getBoardHandles,
    formatGridNum: formatGridNum
  };
})(window);
