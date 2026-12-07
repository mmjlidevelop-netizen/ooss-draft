(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  function hexToRgba(hex, alpha) {
    if (!hex || hex[0] !== '#') return 'rgba(255,255,255,' + alpha + ')';
    var h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16) || 0;
    var g = parseInt(h.slice(2, 4), 16) || 0;
    var b = parseInt(h.slice(4, 6), 16) || 0;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function grayToRgba(val, alpha) {
    var g = CBD.geo.clamp(Math.round(val), 0, 255);
    return 'rgba(' + g + ',' + g + ',' + g + ',' + alpha + ')';
  }

  /**
   * Draw a perspective checkerboard (filled cells + perspective grid lines).
   */
  function drawBoard(ctx, board, isExport, isSelected, zoom) {
    var H = CBD.geo.computeHomography(board.corners);
    if (!H) return;
    var bounds = CBD.geo.getBoardBounds(board);
    var grayCount = CBD.geo.clamp(board.grayCount || 2, 2, 4);
    var grays = board.grayValues || [235, 58, 150, 22];
    var alpha = CBD.geo.clamp(board.fillOpacity != null ? board.fillOpacity : 0.35, 0, 1);

    // 1. Fill cells
    if (alpha > 0.001) {
      for (var row = bounds.vMin; row < bounds.vMax; row++) {
        for (var col = bounds.uMin; col < bounds.uMax; col++) {
          var tl = CBD.geo.boardToImage(board, col, row + 1, H);
          var tr = CBD.geo.boardToImage(board, col + 1, row + 1, H);
          var br = CBD.geo.boardToImage(board, col + 1, row, H);
          var bl = CBD.geo.boardToImage(board, col, row, H);
          if (!tl || !tr || !br || !bl) continue;

          var idx;
          if (board.pattern === 'vertical') {
            idx = CBD.geo.mod(col, grayCount);
          } else if (board.pattern === 'horizontal') {
            idx = CBD.geo.mod(row, grayCount);
          } else {
            idx = CBD.geo.mod(col + row, grayCount);
          }

          ctx.fillStyle = grayToRgba(grays[idx], alpha);
          ctx.beginPath();
          ctx.moveTo(tl.x, tl.y);
          ctx.lineTo(tr.x, tr.y);
          ctx.lineTo(br.x, br.y);
          ctx.lineTo(bl.x, bl.y);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 2. Draw grid lines
    var lw = board.gridWidth != null ? board.gridWidth : 1.5;
    if (lw > 0) {
      ctx.save();
      ctx.strokeStyle = board.gridColor || '#38bdf8';
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();

      // Vertical lines (constant u)
      for (var u = bounds.uMin; u <= bounds.uMax; u++) {
        var startedV = false;
        for (var rv = bounds.vMin; rv <= bounds.vMax; rv++) {
          var pv = CBD.geo.boardToImage(board, u, rv, H);
          if (!pv) { startedV = false; continue; }
          if (!startedV) { ctx.moveTo(pv.x, pv.y); startedV = true; }
          else { ctx.lineTo(pv.x, pv.y); }
        }
      }

      // Horizontal lines (constant v)
      for (var v = bounds.vMin; v <= bounds.vMax; v++) {
        var startedH = false;
        for (var cu = bounds.uMin; cu <= bounds.uMax; cu++) {
          var ph = CBD.geo.boardToImage(board, cu, v, H);
          if (!ph) { startedH = false; continue; }
          if (!startedH) { ctx.moveTo(ph.x, ph.y); startedH = true; }
          else { ctx.lineTo(ph.x, ph.y); }
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    // 3. Highlight original base rectangle border when editing (never in export)
    if (!isExport && isSelected) {
      var c = board.corners;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.4 / Math.max(zoom, 0.25);
      ctx.setLineDash([6 / Math.max(zoom, 0.25), 4 / Math.max(zoom, 0.25)]);
      ctx.beginPath();
      ctx.moveTo(c[0].x, c[0].y);
      ctx.lineTo(c[1].x, c[1].y);
      ctx.lineTo(c[2].x, c[2].y);
      ctx.lineTo(c[3].x, c[3].y);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawArrowhead(ctx, tipX, tipY, fromX, fromY, strokeWidth, color) {
    var angle = Math.atan2(tipY - fromY, tipX - fromX);
    var headLen = Math.max(12, strokeWidth * 4.2);
    var spread = Math.PI / 6.5;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - headLen * Math.cos(angle - spread), tipY - headLen * Math.sin(angle - spread));
    ctx.lineTo(tipX - headLen * Math.cos(angle + spread), tipY - headLen * Math.sin(angle + spread));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawLine(ctx, line, boardsById) {
    var p1 = CBD.geo.resolveAnchor(line.p1, boardsById);
    var p2 = CBD.geo.resolveAnchor(line.p2, boardsById);
    var dx = p2.x - p1.x;
    var dy = p2.y - p1.y;
    var len = Math.hypot(dx, dy);

    var lw = line.strokeWidth || 3;
    var color = line.color || '#ef4444';

    // Shorten shaft slightly where arrowheads sit so line cap doesn't poke past tip
    var trimStart = line.startArrow && len > 16 ? Math.max(8, lw * 2.5) : 0;
    var trimEnd = line.endArrow && len > 16 ? Math.max(8, lw * 2.5) : 0;
    var ux = len > 1e-4 ? dx / len : 0;
    var uy = len > 1e-4 ? dy / len : 0;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p1.x + ux * trimStart, p1.y + uy * trimStart);
    ctx.lineTo(p2.x - ux * trimEnd, p2.y - uy * trimEnd);
    ctx.stroke();
    ctx.restore();

    if (len > 4) {
      if (line.startArrow) drawArrowhead(ctx, p1.x, p1.y, p2.x, p2.y, lw, color);
      if (line.endArrow) drawArrowhead(ctx, p2.x, p2.y, p1.x, p1.y, lw, color);
    }
  }

  function drawPen(ctx, pen) {
    if (!pen.points || pen.points.length === 0) return;
    ctx.save();
    ctx.strokeStyle = pen.color || '#ef4444';
    ctx.lineWidth = pen.strokeWidth || 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (pen.points.length === 1) {
      ctx.fillStyle = pen.color || '#ef4444';
      ctx.beginPath();
      ctx.arc(pen.points[0].x, pen.points[0].y, (pen.strokeWidth || 3) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(pen.points[0].x, pen.points[0].y);
      for (var i = 1; i < pen.points.length; i++) {
        ctx.lineTo(pen.points[i].x, pen.points[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRect(ctx, rect) {
    var x = Math.min(rect.x1, rect.x2);
    var y = Math.min(rect.y1, rect.y2);
    var w = Math.abs(rect.x2 - rect.x1);
    var h = Math.abs(rect.y2 - rect.y1);
    var color = rect.color || '#ef4444';
    ctx.save();
    if (rect.fillOpacity > 0.001) {
      ctx.fillStyle = hexToRgba(color, rect.fillOpacity);
      ctx.fillRect(x, y, w, h);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = rect.strokeWidth || 3;
    ctx.lineJoin = 'miter';
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  function drawEllipse(ctx, ell) {
    var cx = (ell.x1 + ell.x2) / 2;
    var cy = (ell.y1 + ell.y2) / 2;
    var rx = Math.abs(ell.x2 - ell.x1) / 2;
    var ry = Math.abs(ell.y2 - ell.y1) / 2;
    if (rx < 0.5 && ry < 0.5) return;
    var color = ell.color || '#ef4444';
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
    if (ell.fillOpacity > 0.001) {
      ctx.fillStyle = hexToRgba(color, ell.fillOpacity);
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = ell.strokeWidth || 3;
    ctx.stroke();
    ctx.restore();
  }

  function measureTextBox(ctx, textObj) {
    var fontSize = textObj.fontSize || 22;
    ctx.save();
    ctx.font = '600 ' + fontSize + 'px "Segoe UI", "Microsoft JhengHei", "PingFang TC", sans-serif';
    var lines = (textObj.text || '').split('\n');
    var maxW = 0;
    for (var i = 0; i < lines.length; i++) {
      var w = ctx.measureText(lines[i] || ' ').width;
      if (w > maxW) maxW = w;
    }
    ctx.restore();
    var lineH = fontSize * 1.25;
    return { width: Math.max(16, maxW), height: Math.max(lineH, lines.length * lineH), lineH: lineH, lines: lines };
  }

  function drawText(ctx, textObj, boardsById, hideId) {
    if (hideId && textObj.id === hideId) return;
    var pos = CBD.geo.resolveAnchor(textObj.anchor, boardsById);
    var fontSize = textObj.fontSize || 22;
    var color = textObj.color || '#ef4444';
    var lines = (textObj.text || '').split('\n');
    var lineH = fontSize * 1.25;

    ctx.save();
    ctx.font = '600 ' + fontSize + 'px "Segoe UI", "Microsoft JhengHei", "PingFang TC", sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    for (var i = 0; i < lines.length; i++) {
      var ly = pos.y + i * lineH;
      if (textObj.halo !== false) {
        ctx.lineWidth = Math.max(3, fontSize * 0.16);
        ctx.lineJoin = 'round';
        ctx.strokeStyle = (color.toLowerCase() === '#111827' || color.toLowerCase() === '#000000')
          ? 'rgba(255,255,255,0.85)'
          : 'rgba(15,23,42,0.85)';
        ctx.strokeText(lines[i], pos.x, ly);
      }
      ctx.fillStyle = color;
      ctx.fillText(lines[i], pos.x, ly);
    }
    ctx.restore();
  }

  function drawMirror(ctx, mirror, boardsById, isGhost) {
    var mg = CBD.geo.getMirrorGeometry(mirror, boardsById);
    if (!mg) return;
    var tri = mg.tri; // [rightAngle, pA, pB]
    var hyp = mg.hyp; // [pA, pB]
    var color = mirror.color || '#06b6d4';

    ctx.save();
    if (isGhost) ctx.globalAlpha = 0.65;

    // Triangle body (backing block)
    ctx.beginPath();
    ctx.moveTo(tri[0].x, tri[0].y);
    ctx.lineTo(tri[1].x, tri[1].y);
    ctx.lineTo(tri[2].x, tri[2].y);
    ctx.closePath();
    ctx.fillStyle = hexToRgba(color, 0.36);
    ctx.fill();

    // Non-reflective legs (darker muted border)
    ctx.strokeStyle = hexToRgba(color, 0.85);
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tri[1].x, tri[1].y);
    ctx.lineTo(tri[0].x, tri[0].y);
    ctx.lineTo(tri[2].x, tri[2].y);
    ctx.stroke();

    // Reflective hypotenuse face (bright mirror bar + sheen!)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hyp[0].x, hyp[0].y);
    ctx.lineTo(hyp[1].x, hyp[1].y);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hyp[0].x, hyp[0].y);
    ctx.lineTo(hyp[1].x, hyp[1].y);
    ctx.stroke();

    // Small reflective shine chevron/tick on the mirror surface side
    var midX = (hyp[0].x + hyp[1].x) / 2;
    var midY = (hyp[0].y + hyp[1].y) / 2;
    var nx = mg.faceTarget.x - midX;
    var ny = mg.faceTarget.y - midY;
    var nLen = Math.hypot(nx, ny) || 1;
    var tx = (hyp[1].x - hyp[0].x);
    var ty = (hyp[1].y - hyp[0].y);
    var tLen = Math.hypot(tx, ty) || 1;
    var tickOffset = Math.min(7, nLen * 0.22);
    var sheenHalf = Math.min(tLen * 0.22, 16);

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(midX + (nx / nLen) * tickOffset - (tx / tLen) * sheenHalf, midY + (ny / nLen) * tickOffset - (ty / tLen) * sheenHalf);
    ctx.lineTo(midX + (nx / nLen) * tickOffset + (tx / tLen) * sheenHalf, midY + (ny / nLen) * tickOffset + (ty / tLen) * sheenHalf);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Draw all visible layers & objects onto ctx (in image coordinates).
   * Used by both live viewport rendering and clean PNG export.
   */
  function drawDocumentContent(ctx, doc, opts) {
    opts = opts || {};
    var isExport = !!opts.isExport;
    var zoom = opts.zoom || 1;
    var boardsById = CBD.store.getBoardsById(doc);

    // Draw base screenshot image
    if (doc.image) {
      ctx.drawImage(doc.image, 0, 0, doc.width, doc.height);
    }

    // Draw layer by layer (bottom -> top)
    for (var li = 0; li < doc.layers.length; li++) {
      var layer = doc.layers[li];
      if (!layer.visible) continue;

      // Pass 1 on layer: Checkerboards (so annotations on the same layer stay clearly visible on top)
      for (var bi = 0; bi < doc.objects.length; bi++) {
        var bo = doc.objects[bi];
        if (bo.layerId === layer.id && bo.type === 'board') {
          drawBoard(ctx, bo, isExport, !isExport && doc.selectedId === bo.id, zoom);
        }
      }

      // Pass 2 on layer: Annotations in creation order
      for (var oi = 0; oi < doc.objects.length; oi++) {
        var o = doc.objects[oi];
        if (o.layerId !== layer.id || o.type === 'board') continue;
        if (o.type === 'pen') drawPen(ctx, o);
        else if (o.type === 'line') drawLine(ctx, o, boardsById);
        else if (o.type === 'rect') drawRect(ctx, o);
        else if (o.type === 'ellipse') drawEllipse(ctx, o);
        else if (o.type === 'text') drawText(ctx, o, boardsById, opts.editingTextId);
        else if (o.type === 'mirror') drawMirror(ctx, o, boardsById, false);
      }
    }
  }

  /**
   * Draw interactive overlays (handles, snap markers, placement previews) in SCREEN coordinates
   * so handle sizes stay crisp at every zoom level.
   */
  function drawEditorOverlays(ctx, doc, uiState) {
    var z = doc.view.zoom;
    var px = doc.view.panX;
    var py = doc.view.panY;
    var boardsById = CBD.store.getBoardsById(doc);

    function toScreen(pt) {
      return { x: pt.x * z + px, y: pt.y * z + py };
    }

    // 1. Subtle snap points overlay when snap is enabled and user is using Line/Text/Mirror or dragging a snappable handle
    var showSnapPoints = CBD.state.snapEnabled && (
      CBD.state.activeTool === 'line' ||
      CBD.state.activeTool === 'text' ||
      uiState.draggingSnappable
    );
    if (showSnapPoints && uiState.hoverSnap) {
      var sp = toScreen(uiState.hoverSnap);
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = uiState.hoverSnap.kind === 'center' ? '#f59e0b' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Mirror placement hover preview (in image space transformed to screen)
    if (CBD.state.activeTool === 'mirror' && uiState.mirrorPreview) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(z, z);
      drawMirror(ctx, uiState.mirrorPreview, boardsById, true);
      ctx.restore();
    }

    // 3. In-progress drawing preview (pen, line, rect, ellipse)
    if (uiState.draftObject) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(z, z);
      var d = uiState.draftObject;
      if (d.type === 'pen') drawPen(ctx, d);
      else if (d.type === 'line') drawLine(ctx, d, boardsById);
      else if (d.type === 'rect') drawRect(ctx, d);
      else if (d.type === 'ellipse') drawEllipse(ctx, d);
      ctx.restore();
    }

    // 4. Checkerboard 4-corner placement preview
    if (CBD.state.activeTool === 'board' && uiState.boardPlacement && uiState.boardPlacement.length > 0) {
      var pts = uiState.boardPlacement;
      var sPts = pts.map(toScreen);
      var cursorS = uiState.cursorImg ? toScreen(uiState.cursorImg) : null;

      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sPts[0].x, sPts[0].y);
      for (var i = 1; i < sPts.length; i++) ctx.lineTo(sPts[i].x, sPts[i].y);
      if (cursorS) ctx.lineTo(cursorS.x, cursorS.y);
      if (sPts.length >= 2) {
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();

      // Draw placed corner pins (1, 2, 3...)
      for (var k = 0; k < sPts.length; k++) {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(sPts[k].x, sPts[k].y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(k + 1), sPts[k].x, sPts[k].y + 0.5);
      }
      ctx.restore();
    }

    // 5. Selection handles for selected object
    var sel = CBD.store.getSelectedObject(doc);
    if (!sel) return;
    var selLayer = CBD.store.getLayerById(doc, sel.layerId);
    if (!selLayer || !selLayer.visible) return;

    if (sel.type === 'board') {
      var handles = CBD.geo.getBoardHandles(sel, z);
      if (!handles) return;

      ctx.save();
      // Outward tiling extension handles (top, right, bottom, left)
      ['top', 'right', 'bottom', 'left'].forEach(function (side) {
        var eh = handles.exts[side];
        if (!eh) return;
        var sp = toScreen(eh);
        var ap = toScreen({ x: eh.anchorX, y: eh.anchorY });

        ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ap.x, ap.y);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();

        ctx.fillStyle = '#065f46';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(sp.x - 9, sp.y - 9, 18, 18, 4) : ctx.rect(sp.x - 9, sp.y - 9, 18, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ecfdf5';
        ctx.font = '700 12px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(side === 'left' || side === 'right' ? '↔' : '↕', sp.x, sp.y + 0.5);
      });

      // Base edge midpoint handles (diamonds)
      handles.mids.forEach(function (m) {
        var mp = toScreen(m);
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mp.x, mp.y - 6.5);
        ctx.lineTo(mp.x + 6.5, mp.y);
        ctx.lineTo(mp.x, mp.y + 6.5);
        ctx.lineTo(mp.x - 6.5, mp.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Center move handle
      var cp = toScreen(handles.center);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cp.x - 4.5, cp.y); ctx.lineTo(cp.x + 4.5, cp.y);
      ctx.moveTo(cp.x, cp.y - 4.5); ctx.lineTo(cp.x, cp.y + 4.5);
      ctx.stroke();

      // 4 numbered corner handles (amber if checked via 1-4!)
      handles.corners.forEach(function (ch) {
        var sp = toScreen(ch);
        var checked = !!(doc.checkedCorners && doc.checkedCorners[ch.idx]);
        ctx.fillStyle = checked ? '#f59e0b' : '#0f172a';
        ctx.strokeStyle = checked ? '#fef3c7' : '#38bdf8';
        ctx.lineWidth = checked ? 2.5 : 2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = checked ? '#0f172a' : '#f8fafc';
        ctx.font = '700 11px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(ch.idx + 1), sp.x, sp.y + 0.5);
      });
      ctx.restore();
    } else if (sel.type === 'line') {
      var lp1 = toScreen(CBD.geo.resolveAnchor(sel.p1, boardsById));
      var lp2 = toScreen(CBD.geo.resolveAnchor(sel.p2, boardsById));
      ctx.save();
      [
        { pt: lp1, anchor: sel.p1 },
        { pt: lp2, anchor: sel.p2 }
      ].forEach(function (ep) {
        var snapped = ep.anchor.mode === 'board';
        ctx.fillStyle = snapped ? '#0284c7' : '#1e293b';
        ctx.strokeStyle = snapped ? '#e0f2fe' : '#f8fafc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ep.pt.x, ep.pt.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    } else if (sel.type === 'rect' || sel.type === 'ellipse') {
      var s1 = toScreen({ x: Math.min(sel.x1, sel.x2), y: Math.min(sel.y1, sel.y2) });
      var s2 = toScreen({ x: Math.max(sel.x1, sel.x2), y: Math.max(sel.y1, sel.y2) });
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(s1.x - 4, s1.y - 4, (s2.x - s1.x) + 8, (s2.y - s1.y) + 8);
      ctx.restore();
    } else if (sel.type === 'pen' && sel.points && sel.points.length) {
      var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      sel.points.forEach(function (pt) {
        if (pt.x < minX) minX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y > maxY) maxY = pt.y;
      });
      var ps1 = toScreen({ x: minX, y: minY });
      var ps2 = toScreen({ x: maxX, y: maxY });
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(ps1.x - 6, ps1.y - 6, (ps2.x - ps1.x) + 12, (ps2.y - ps1.y) + 12);
      ctx.restore();
    } else if (sel.type === 'text') {
      if (uiState.editingTextId !== sel.id) {
        var tPos = CBD.geo.resolveAnchor(sel.anchor, boardsById);
        var box = measureTextBox(ctx, sel);
        var ts1 = toScreen(tPos);
        var ts2 = toScreen({ x: tPos.x + box.width, y: tPos.y + box.height });
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(ts1.x - 5, ts1.y - 4, (ts2.x - ts1.x) + 10, (ts2.y - ts1.y) + 8);
        // Anchor badge
        ctx.setLineDash([]);
        ctx.fillStyle = sel.anchor.mode === 'board' ? '#0284c7' : '#334155';
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(ts1.x, ts1.y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (sel.type === 'mirror') {
      var mg = CBD.geo.getMirrorGeometry(sel, boardsById);
      if (mg) {
        var sTri = mg.tri.map(toScreen);
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(sTri[0].x, sTri[0].y);
        ctx.lineTo(sTri[1].x, sTri[1].y);
        ctx.lineTo(sTri[2].x, sTri[2].y);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  /**
   * Main live canvas render routine.
   */
  function renderViewport(canvas, doc, uiState) {
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth;
    var cssH = canvas.clientHeight;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    if (!doc) {
      ctx.restore();
      return;
    }

    // Drop shadow behind image frame
    var imgX = doc.view.panX;
    var imgY = doc.view.panY;
    var imgW = doc.width * doc.view.zoom;
    var imgH = doc.height * doc.view.zoom;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(imgX, imgY, imgW, imgH);
    ctx.restore();

    // Draw image + layers in image coordinate space
    ctx.save();
    ctx.translate(imgX, imgY);
    ctx.scale(doc.view.zoom, doc.view.zoom);
    drawDocumentContent(ctx, doc, {
      isExport: false,
      zoom: doc.view.zoom,
      editingTextId: uiState.editingTextId
    });
    ctx.restore();

    // Subtle crisp border around image
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(imgX - 0.5, imgY - 0.5, imgW + 1, imgH + 1);

    // Draw screen-space interactive handles & overlays
    drawEditorOverlays(ctx, doc, uiState);

    ctx.restore();
  }

  /**
   * Export composite PNG at original image resolution, excluding all handles,
   * snap indicators, selection overlays, and hidden layers.
   */
  function exportCompositePng(doc) {
    if (!doc) return null;
    var off = document.createElement('canvas');
    off.width = doc.width;
    off.height = doc.height;
    var ctx = off.getContext('2d');
    drawDocumentContent(ctx, doc, { isExport: true, zoom: 1 });
    return off.toDataURL('image/png');
  }

  CBD.renderer = {
    renderViewport: renderViewport,
    exportCompositePng: exportCompositePng,
    measureTextBox: measureTextBox,
    hexToRgba: hexToRgba
  };
})(window);
