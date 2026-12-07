(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  var canvas = null;
  var stageWrap = null;
  var textEditor = null;

  var uiState = {
    boardPlacement: [],     // array of {x,y} while placing a 4-corner board
    cursorImg: null,        // current cursor in image coordinates
    cursorScreen: null,     // current cursor in canvas CSS coordinates
    hoverSnap: null,        // { boardId, u, v, x, y, kind }
    mirrorPreview: null,    // preview mirror object when M tool active
    draftObject: null,      // in-progress pen/line/rect/ellipse
    draggingSnappable: false,
    editingTextId: null,
    editingTextAnchor: null,
    editingTextIsNew: false
  };

  var spacePressed = false;
  var altUsedAsModifier = false;
  var interaction = null; // active pointer drag state
  var lastClickCycle = { x: -999, y: -999, hitsKey: '', idx: 0 };
  var pastedCounter = 1;

  function t(key, vars) {
    return CBD.i18n.t(key, vars);
  }

  function isTextInputFocused() {
    var el = document.activeElement;
    if (!el) return false;
    if (el.isContentEditable) return true;
    var tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      var type = (el.type || 'text').toLowerCase();
      return type !== 'checkbox' && type !== 'radio' && type !== 'range' && type !== 'color' && type !== 'button' && type !== 'submit';
    }
    return false;
  }

  /* ================= Coordinate Transforms ================= */
  function getCanvasCssPoint(e) {
    var rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function screenToImage(doc, sx, sy) {
    return {
      x: (sx - doc.view.panX) / doc.view.zoom,
      y: (sy - doc.view.panY) / doc.view.zoom
    };
  }

  function imageToScreen(doc, ix, iy) {
    return {
      x: ix * doc.view.zoom + doc.view.panX,
      y: iy * doc.view.zoom + doc.view.panY
    };
  }

  /* ================= Viewport Zoom & Fit ================= */
  function fitToWindow(doc) {
    doc = doc || CBD.store.getActiveDoc();
    if (!doc || !stageWrap) return;
    var padX = 48;
    var padY = 64;
    var availW = Math.max(100, stageWrap.clientWidth - padX);
    var availH = Math.max(100, stageWrap.clientHeight - padY);
    var scale = Math.min(availW / doc.width, availH / doc.height);
    scale = CBD.geo.clamp(scale, 0.1, 4);
    doc.view.zoom = scale;
    doc.view.panX = (stageWrap.clientWidth - doc.width * scale) / 2;
    doc.view.panY = (stageWrap.clientHeight - doc.height * scale - 24) / 2;
    doc.view.initialized = true;
    renderAll(false);
  }

  function zoomAtScreenPoint(doc, factor, sx, sy) {
    if (!doc) return;
    var oldZoom = doc.view.zoom;
    var newZoom = CBD.geo.clamp(oldZoom * factor, 0.1, 16);
    var ratio = newZoom / oldZoom;
    doc.view.panX = sx - (sx - doc.view.panX) * ratio;
    doc.view.panY = sy - (sy - doc.view.panY) * ratio;
    doc.view.zoom = newZoom;
    renderAll(false);
  }

  /* ================= Rendering & UI Sync ================= */
  function updateBanner() {
    if (CBD.state.activeTool === 'board') {
      var step = uiState.boardPlacement.length + 1;
      if (step >= 1 && step <= 4) {
        CBD.ui.setStageBanner(t('boardPlaceStep' + step));
        return;
      }
    }
    if (uiState.draggingSnappable) {
      CBD.ui.setStageBanner(t('dragSnapTip'));
      return;
    }
    CBD.ui.setStageBanner('');
  }

  function updateCursorStyle() {
    if (!canvas) return;
    if (spacePressed || CBD.state.activeTool === 'pan') {
      canvas.style.cursor = (interaction && interaction.kind === 'pan') ? 'grabbing' : 'grab';
    } else if (CBD.state.activeTool === 'select') {
      canvas.style.cursor = 'default';
    } else if (CBD.state.activeTool === 'text') {
      canvas.style.cursor = 'text';
    } else {
      canvas.style.cursor = 'crosshair';
    }
  }

  function renderCanvasOnly() {
    var doc = CBD.store.getActiveDoc();
    CBD.renderer.renderViewport(canvas, doc, uiState);
    updateBanner();
    updateCursorStyle();
  }

  function renderAll(rebuildInspector) {
    var doc = CBD.store.getActiveDoc();
    if (doc && !doc.view.initialized) {
      fitToWindow(doc);
      return;
    }
    CBD.ui.renderTabs();
    CBD.ui.renderSharedPalette();
    CBD.ui.renderLayers();
    if (rebuildInspector !== false) {
      CBD.ui.renderInspector();
    }
    CBD.ui.updateToolbarAndButtons();
    renderCanvasOnly();
  }

  /* ================= Document Loading ================= */
  function loadTrainingGround() {
    var tg = CBD.trainingGround.generate();
    var img = new Image();
    img.onload = function () {
      var doc = CBD.store.createDoc({
        name: t('trainingGround'),
        isDefaultTrainingName: true,
        image: img,
        imageDataUrl: tg.dataUrl,
        width: tg.width,
        height: tg.height
      });
      CBD.state.docs.push(doc);
      CBD.state.activeDocId = doc.id;
      fitToWindow(doc);
      renderAll(true);
    };
    img.src = tg.dataUrl;
  }

  function addImageFromDataUrl(name, dataUrl, onDone) {
    var img = new Image();
    img.onload = function () {
      var doc = CBD.store.createDoc({
        name: name,
        isDefaultTrainingName: false,
        image: img,
        imageDataUrl: dataUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height
      });
      CBD.state.docs.push(doc);
      CBD.state.activeDocId = doc.id;
      fitToWindow(doc);
      renderAll(true);
      if (onDone) onDone(doc);
    };
    img.src = dataUrl;
  }

  function handleUploadFiles(files) {
    var imgFiles = files.filter(function (f) { return f && f.type && f.type.indexOf('image/') === 0; });
    if (imgFiles.length === 0) return;
    var loaded = 0;
    imgFiles.forEach(function (file) {
      var reader = new FileReader();
      reader.onload = function (ev) {
        var baseName = (file.name || '').replace(/\.[^.]+$/, '') || ('Screenshot ' + (pastedCounter++));
        addImageFromDataUrl(baseName, ev.target.result, function () {
          loaded++;
          if (loaded === imgFiles.length) {
            CBD.ui.notifyUploadAdded(loaded);
          }
        });
      };
      reader.readAsDataURL(file);
    });
  }

  function handleWindowPaste(e) {
    // Only allow image paste while the Upload modal is open!
    if (!CBD.ui.isUploadModalOpen()) return;
    var cd = e.clipboardData || window.clipboardData;
    if (!cd) return;

    var blobs = [];
    if (cd.items) {
      for (var i = 0; i < cd.items.length; i++) {
        if (cd.items[i].type && cd.items[i].type.indexOf('image/') === 0) {
          var blob = cd.items[i].getAsFile();
          if (blob) blobs.push(blob);
        }
      }
    } else if (cd.files) {
      for (var j = 0; j < cd.files.length; j++) {
        if (cd.files[j].type && cd.files[j].type.indexOf('image/') === 0) {
          blobs.push(cd.files[j]);
        }
      }
    }

    if (blobs.length === 0) {
      CBD.ui.showToast(t('uploadClipboardEmpty'));
      return;
    }

    e.preventDefault();
    var loaded = 0;
    blobs.forEach(function (blob) {
      var reader = new FileReader();
      reader.onload = function (ev) {
        var prefix = CBD.i18n.getLang() === 'en' ? 'Screenshot ' : '截圖 ';
        var name = prefix + (pastedCounter++);
        addImageFromDataUrl(name, ev.target.result, function () {
          loaded++;
          if (loaded === blobs.length) {
            CBD.ui.notifyUploadAdded(loaded);
          }
        });
      };
      reader.readAsDataURL(blob);
    });
  }

  /* ================= Active Layer Guard ================= */
  function ensureActiveLayerVisible(doc) {
    if (!doc) return null;
    var layer = CBD.store.getLayerById(doc, doc.activeLayerId);
    if (!layer || !layer.visible) {
      CBD.ui.showToast(t('layerHiddenWarn'));
      return null;
    }
    return layer;
  }

  /* ================= Hit Testing ================= */
  function hitTestSelectedHandles(doc, sx, sy) {
    var sel = CBD.store.getSelectedObject(doc);
    if (!sel) return null;
    var layer = CBD.store.getLayerById(doc, sel.layerId);
    if (!layer || !layer.visible) return null;

    var boardsById = CBD.store.getBoardsById(doc);

    if (sel.type === 'board') {
      var handles = CBD.geo.getBoardHandles(sel, doc.view.zoom);
      if (!handles) return null;

      // Corners (highest priority)
      for (var ci = 0; ci < 4; ci++) {
        var cs = imageToScreen(doc, handles.corners[ci].x, handles.corners[ci].y);
        if (CBD.geo.dist(sx, sy, cs.x, cs.y) <= 14) {
          return { type: 'board-corner', idx: ci };
        }
      }

      // Edge midpoints
      for (var mi = 0; mi < 4; mi++) {
        var ms = imageToScreen(doc, handles.mids[mi].x, handles.mids[mi].y);
        if (CBD.geo.dist(sx, sy, ms.x, ms.y) <= 12) {
          return { type: 'board-mid', side: handles.mids[mi].side };
        }
      }

      // Center handle
      var cnts = imageToScreen(doc, handles.center.x, handles.center.y);
      if (CBD.geo.dist(sx, sy, cnts.x, cnts.y) <= 13) {
        return { type: 'board-center' };
      }

      // Outward tiling extension handles
      var sides = ['top', 'right', 'bottom', 'left'];
      for (var si = 0; si < sides.length; si++) {
        var eh = handles.exts[sides[si]];
        if (!eh) continue;
        var es = imageToScreen(doc, eh.x, eh.y);
        if (CBD.geo.dist(sx, sy, es.x, es.y) <= 14) {
          return { type: 'board-ext', side: sides[si] };
        }
      }
    } else if (sel.type === 'line') {
      var p1s = imageToScreen(doc, CBD.geo.resolveAnchor(sel.p1, boardsById).x, CBD.geo.resolveAnchor(sel.p1, boardsById).y);
      var p2s = imageToScreen(doc, CBD.geo.resolveAnchor(sel.p2, boardsById).x, CBD.geo.resolveAnchor(sel.p2, boardsById).y);
      if (CBD.geo.dist(sx, sy, p1s.x, p1s.y) <= 12) return { type: 'line-end', end: 'p1' };
      if (CBD.geo.dist(sx, sy, p2s.x, p2s.y) <= 12) return { type: 'line-end', end: 'p2' };
    }

    return null;
  }

  function isPointHittingObject(doc, obj, imgPt, hitTolImg, boardsById) {
    if (obj.type === 'board') {
      var uv = CBD.geo.imageToBoard(obj, imgPt.x, imgPt.y);
      if (!uv) return false;
      var bnd = CBD.geo.getBoardBounds(obj);
      return uv.u >= bnd.uMin && uv.u <= bnd.uMax && uv.v >= bnd.vMin && uv.v <= bnd.vMax;
    }

    if (obj.type === 'line') {
      var p1 = CBD.geo.resolveAnchor(obj.p1, boardsById);
      var p2 = CBD.geo.resolveAnchor(obj.p2, boardsById);
      var d = CBD.geo.distToSegment(imgPt.x, imgPt.y, p1.x, p1.y, p2.x, p2.y);
      return d <= hitTolImg + (obj.strokeWidth || 3) * 0.6;
    }

    if (obj.type === 'pen') {
      if (!obj.points || obj.points.length === 0) return false;
      var tol = hitTolImg + (obj.strokeWidth || 3) * 0.6;
      if (obj.points.length === 1) {
        return CBD.geo.dist(imgPt.x, imgPt.y, obj.points[0].x, obj.points[0].y) <= tol;
      }
      for (var i = 0; i < obj.points.length - 1; i++) {
        if (CBD.geo.distToSegment(imgPt.x, imgPt.y, obj.points[i].x, obj.points[i].y, obj.points[i + 1].x, obj.points[i + 1].y) <= tol) {
          return true;
        }
      }
      return false;
    }

    if (obj.type === 'rect') {
      var minX = Math.min(obj.x1, obj.x2), maxX = Math.max(obj.x1, obj.x2);
      var minY = Math.min(obj.y1, obj.y2), maxY = Math.max(obj.y1, obj.y2);
      var rTol = hitTolImg + (obj.strokeWidth || 3) * 0.6;
      if (obj.fillOpacity > 0.05) {
        return imgPt.x >= minX - rTol && imgPt.x <= maxX + rTol && imgPt.y >= minY - rTol && imgPt.y <= maxY + rTol;
      }
      var onTop = CBD.geo.distToSegment(imgPt.x, imgPt.y, minX, minY, maxX, minY) <= rTol;
      var onBot = CBD.geo.distToSegment(imgPt.x, imgPt.y, minX, maxY, maxX, maxY) <= rTol;
      var onLeft = CBD.geo.distToSegment(imgPt.x, imgPt.y, minX, minY, minX, maxY) <= rTol;
      var onRight = CBD.geo.distToSegment(imgPt.x, imgPt.y, maxX, minY, maxX, maxY) <= rTol;
      return onTop || onBot || onLeft || onRight;
    }

    if (obj.type === 'ellipse') {
      var cx = (obj.x1 + obj.x2) / 2, cy = (obj.y1 + obj.y2) / 2;
      var rx = Math.max(1, Math.abs(obj.x2 - obj.x1) / 2);
      var ry = Math.max(1, Math.abs(obj.y2 - obj.y1) / 2);
      var eTol = hitTolImg + (obj.strokeWidth || 3) * 0.6;
      var normOut = Math.hypot((imgPt.x - cx) / (rx + eTol), (imgPt.y - cy) / (ry + eTol));
      if (obj.fillOpacity > 0.05) return normOut <= 1;
      var innerRx = Math.max(0.5, rx - eTol);
      var innerRy = Math.max(0.5, ry - eTol);
      var normIn = (rx > eTol && ry > eTol) ? Math.hypot((imgPt.x - cx) / innerRx, (imgPt.y - cy) / innerRy) : 2;
      return normOut <= 1 && normIn >= 1;
    }

    if (obj.type === 'text') {
      var pos = CBD.geo.resolveAnchor(obj.anchor, boardsById);
      var ctx = canvas.getContext('2d');
      var box = CBD.renderer.measureTextBox(ctx, obj);
      var pad = hitTolImg * 0.6;
      return imgPt.x >= pos.x - pad && imgPt.x <= pos.x + box.width + pad &&
             imgPt.y >= pos.y - pad && imgPt.y <= pos.y + box.height + pad;
    }

    if (obj.type === 'mirror') {
      var mg = CBD.geo.getMirrorGeometry(obj, boardsById);
      if (!mg) return false;
      if (CBD.geo.pointInPolygon(imgPt.x, imgPt.y, mg.tri)) return true;
      for (var m = 0; m < 3; m++) {
        var a = mg.tri[m], b = mg.tri[(m + 1) % 3];
        if (CBD.geo.distToSegment(imgPt.x, imgPt.y, a.x, a.y, b.x, b.y) <= hitTolImg) return true;
      }
      return false;
    }

    return false;
  }

  /**
   * Returns ALL hit objects at imgPt ordered from topmost to bottommost (visible layers only).
   */
  function hitTestAll(doc, imgPt, filterType) {
    if (!doc) return [];
    var hitTolImg = 9 / Math.max(doc.view.zoom, 0.2);
    var boardsById = CBD.store.getBoardsById(doc);
    var hits = [];

    for (var li = doc.layers.length - 1; li >= 0; li--) {
      var layer = doc.layers[li];
      if (!layer.visible) continue;

      // Annotations on this layer (topmost first)
      for (var oi = doc.objects.length - 1; oi >= 0; oi--) {
        var o = doc.objects[oi];
        if (o.layerId !== layer.id || o.type === 'board') continue;
        if (filterType && o.type !== filterType) continue;
        if (isPointHittingObject(doc, o, imgPt, hitTolImg, boardsById)) {
          hits.push(o);
        }
      }

      // Boards on this layer (topmost first)
      if (!filterType || filterType === 'board') {
        for (var bi = doc.objects.length - 1; bi >= 0; bi--) {
          var bo = doc.objects[bi];
          if (bo.layerId !== layer.id || bo.type !== 'board') continue;
          if (isPointHittingObject(doc, bo, imgPt, hitTolImg, boardsById)) {
            hits.push(bo);
          }
        }
      }
    }
    return hits;
  }

  /* ================= Snap Resolution Helpers ================= */
  function makeAnchorAtPoint(doc, imgPt) {
    if (CBD.state.snapEnabled) {
      var boards = CBD.store.getVisibleBoardsTopFirst(doc);
      var thresh = 14 / Math.max(doc.view.zoom, 0.25);
      var snap = CBD.geo.findBestSnapPoint(imgPt.x, imgPt.y, boards, thresh);
      if (snap) {
        uiState.hoverSnap = snap;
        return { mode: 'board', boardId: snap.boardId, u: snap.u, v: snap.v, x: snap.x, y: snap.y };
      }
    }
    uiState.hoverSnap = null;
    return { mode: 'pixel', x: imgPt.x, y: imgPt.y };
  }

  function updateHoverPreview(doc, imgPt) {
    uiState.hoverSnap = null;
    uiState.mirrorPreview = null;
    if (!doc || !imgPt) return;

    var tool = CBD.state.activeTool;
    if (CBD.state.snapEnabled && (tool === 'line' || tool === 'text')) {
      var boards = CBD.store.getVisibleBoardsTopFirst(doc);
      var thresh = 14 / Math.max(doc.view.zoom, 0.25);
      uiState.hoverSnap = CBD.geo.findBestSnapPoint(imgPt.x, imgPt.y, boards, thresh);
    } else if (tool === 'mirror') {
      var boardsM = CBD.store.getVisibleBoardsTopFirst(doc);
      var cell = CBD.state.snapEnabled ? CBD.geo.findSnapCell(imgPt.x, imgPt.y, boardsM) : null;
      if (cell) {
        uiState.mirrorPreview = {
          mode: 'board',
          boardId: cell.boardId,
          col: cell.col,
          row: cell.row,
          orientation: CBD.state.toolDefaults.mirror.orientation,
          color: CBD.state.activeColor
        };
      } else {
        uiState.mirrorPreview = {
          mode: 'pixel',
          x: imgPt.x,
          y: imgPt.y,
          size: CBD.state.toolDefaults.mirror.size,
          orientation: CBD.state.toolDefaults.mirror.orientation,
          color: CBD.state.activeColor
        };
      }
    }
  }

  /* ================= Inline Text Editor ================= */
  function openInlineTextEditor(doc, textObj, isNew) {
    var boardsById = CBD.store.getBoardsById(doc);
    var pos = CBD.geo.resolveAnchor(textObj.anchor, boardsById);
    var sp = imageToScreen(doc, pos.x, pos.y);

    uiState.editingTextId = textObj.id;
    uiState.editingTextIsNew = !!isNew;

    textEditor.value = textObj.text || '';
    textEditor.style.left = Math.round(sp.x) + 'px';
    textEditor.style.top = Math.round(sp.y) + 'px';
    textEditor.style.fontSize = Math.max(12, Math.round((textObj.fontSize || 22) * doc.view.zoom)) + 'px';
    textEditor.style.color = textObj.color || CBD.state.activeColor;
    textEditor.classList.remove('hidden');
    autoResizeTextEditor();
    textEditor.focus();
    textEditor.select();
    renderCanvasOnly();
  }

  function autoResizeTextEditor() {
    textEditor.style.height = 'auto';
    textEditor.style.width = 'auto';
    var lines = (textEditor.value || ' ').split('\n');
    var maxChars = 4;
    lines.forEach(function (l) { if (l.length > maxChars) maxChars = l.length; });
    textEditor.style.minWidth = Math.max(90, maxChars * 14 + 28) + 'px';
    textEditor.style.height = Math.max(32, textEditor.scrollHeight + 4) + 'px';
  }

  function commitInlineTextEditor(cancel) {
    if (!uiState.editingTextId) return;
    var doc = CBD.store.getActiveDoc();
    var editId = uiState.editingTextId;
    var isNew = uiState.editingTextIsNew;
    var val = textEditor.value;

    uiState.editingTextId = null;
    uiState.editingTextIsNew = false;
    textEditor.classList.add('hidden');

    if (!doc) return;
    var obj = CBD.store.getObjectById(doc, editId);
    if (!obj) return;

    if (cancel) {
      if (isNew && !obj.text) {
        doc.objects = doc.objects.filter(function (o) { return o.id !== editId; });
        if (doc.selectedId === editId) doc.selectedId = null;
      }
      renderAll(true);
      return;
    }

    var trimmed = val.replace(/\s+$/, '');
    if (!trimmed) {
      doc.objects = doc.objects.filter(function (o) { return o.id !== editId; });
      if (doc.selectedId === editId) doc.selectedId = null;
      if (!isNew) CBD.store.pushHistory(doc);
    } else {
      var changed = isNew || obj.text !== trimmed;
      obj.text = trimmed;
      doc.selectedId = obj.id;
      if (changed) CBD.store.pushHistory(doc);
    }
    renderAll(true);
  }

  /* ================= Tool Selection ================= */
  function selectTool(toolName) {
    if (uiState.editingTextId) commitInlineTextEditor(false);
    CBD.state.activeTool = toolName;
    if (toolName !== 'board') {
      uiState.boardPlacement = [];
    }
    uiState.draftObject = null;
    uiState.mirrorPreview = null;
    uiState.hoverSnap = null;
    renderAll(true);
  }

  function toggleSnap(silent) {
    CBD.state.snapEnabled = !CBD.state.snapEnabled;
    CBD.ui.updateToolbarAndButtons();
    // Re-evaluate active drag immediately when Alt is tapped during drag!
    var doc = CBD.store.getActiveDoc();
    if (doc && uiState.cursorImg) {
      if (interaction) {
        applyActiveDragAtPoint(doc, uiState.cursorImg, uiState.cursorScreen);
      } else {
        updateHoverPreview(doc, uiState.cursorImg);
      }
    }
    if (!silent) {
      CBD.ui.showToast(CBD.state.snapEnabled ? t('snapOn') : t('snapOff'), 1200);
    }
    renderCanvasOnly();
  }

  /* ================= Pointer Event Handlers ================= */
  function applyActiveDragAtPoint(doc, imgPt, scrPt) {
    if (!interaction) return;
    var dx = imgPt.x - interaction.startImg.x;
    var dy = imgPt.y - interaction.startImg.y;

    if (interaction.kind === 'pan') {
      doc.view.panX = interaction.origPanX + (scrPt.x - interaction.startScr.x);
      doc.view.panY = interaction.origPanY + (scrPt.y - interaction.startScr.y);
      return;
    }

    if (interaction.kind === 'board-corner') {
      var b = interaction.obj;
      var nextCorners = b.corners.map(function (c) { return { x: c.x, y: c.y }; });
      nextCorners[interaction.idx] = { x: interaction.origCorners[interaction.idx].x + dx, y: interaction.origCorners[interaction.idx].y + dy };
      if (CBD.geo.isValidQuad(nextCorners)) {
        b.corners = nextCorners;
        interaction.moved = true;
      }
      return;
    }

    if (interaction.kind === 'board-mid') {
      var bm = interaction.obj;
      var pairs = { top: [0, 1], right: [1, 2], bottom: [2, 3], left: [3, 0] };
      var idxs = pairs[interaction.side];
      var nc = interaction.origCorners.map(function (c) { return { x: c.x, y: c.y }; });
      nc[idxs[0]].x += dx; nc[idxs[0]].y += dy;
      nc[idxs[1]].x += dx; nc[idxs[1]].y += dy;
      if (CBD.geo.isValidQuad(nc)) {
        bm.corners = nc;
        interaction.moved = true;
      }
      return;
    }

    if (interaction.kind === 'board-move') {
      var bt = interaction.obj;
      bt.corners = interaction.origCorners.map(function (c) {
        return { x: c.x + dx, y: c.y + dy };
      });
      interaction.moved = true;
      return;
    }

    if (interaction.kind === 'board-ext') {
      var be = interaction.obj;
      var uv = CBD.geo.imageToBoard(be, imgPt.x, imgPt.y, interaction.H);
      if (!uv || !interaction.startUv) return;
      var du = uv.u - interaction.startUv.u;
      var dv = uv.v - interaction.startUv.v;
      var side = interaction.side;
      var maxExtX = CBD.store.MAX_BOARD_TOTAL - be.origCols;
      var maxExtY = CBD.store.MAX_BOARD_TOTAL - be.origRows;
      var prev = be.extLeft + ',' + be.extRight + ',' + be.extTop + ',' + be.extBottom;

      if (side === 'left') {
        be.extLeft = CBD.geo.clamp(interaction.origExt.left + Math.round(-du), 0, maxExtX - be.extRight);
      } else if (side === 'right') {
        be.extRight = CBD.geo.clamp(interaction.origExt.right + Math.round(du), 0, maxExtX - be.extLeft);
      } else if (side === 'top') {
        be.extTop = CBD.geo.clamp(interaction.origExt.top + Math.round(dv), 0, maxExtY - be.extBottom);
      } else if (side === 'bottom') {
        be.extBottom = CBD.geo.clamp(interaction.origExt.bottom + Math.round(-dv), 0, maxExtY - be.extTop);
      }
      var after = be.extLeft + ',' + be.extRight + ',' + be.extTop + ',' + be.extBottom;
      if (prev !== after) interaction.moved = true;
      return;
    }

    if (interaction.kind === 'line-end') {
      var line = interaction.obj;
      line[interaction.end] = makeAnchorAtPoint(doc, imgPt);
      interaction.moved = true;
      return;
    }

    if (interaction.kind === 'move-object') {
      var obj = interaction.obj;
      if (Math.hypot(scrPt.x - interaction.startScr.x, scrPt.y - interaction.startScr.y) > 3) {
        interaction.moved = true;
      }
      if (!interaction.moved) return;

      if (obj.type === 'rect' || obj.type === 'ellipse') {
        obj.x1 = interaction.orig.x1 + dx;
        obj.y1 = interaction.orig.y1 + dy;
        obj.x2 = interaction.orig.x2 + dx;
        obj.y2 = interaction.orig.y2 + dy;
      } else if (obj.type === 'pen') {
        obj.points = interaction.orig.points.map(function (p) { return { x: p.x + dx, y: p.y + dy }; });
      } else if (obj.type === 'line') {
        var np1 = { x: interaction.origP1.x + dx, y: interaction.origP1.y + dy };
        var np2 = { x: interaction.origP2.x + dx, y: interaction.origP2.y + dy };
        obj.p1 = makeAnchorAtPoint(doc, np1);
        obj.p2 = makeAnchorAtPoint(doc, np2);
      } else if (obj.type === 'text') {
        var nt = { x: interaction.origPos.x + dx, y: interaction.origPos.y + dy };
        obj.anchor = makeAnchorAtPoint(doc, nt);
      } else if (obj.type === 'mirror') {
        var nm = { x: interaction.origCenter.x + dx, y: interaction.origCenter.y + dy };
        var boards = CBD.store.getVisibleBoardsTopFirst(doc);
        var cell = CBD.state.snapEnabled ? CBD.geo.findSnapCell(nm.x, nm.y, boards) : null;
        if (cell) {
          obj.mode = 'board';
          obj.boardId = cell.boardId;
          obj.col = cell.col;
          obj.row = cell.row;
        } else {
          obj.mode = 'pixel';
          obj.boardId = null;
          obj.x = nm.x;
          obj.y = nm.y;
        }
      }
      return;
    }

    if (interaction.kind === 'draw-pen') {
      var pts = uiState.draftObject.points;
      var last = pts[pts.length - 1];
      if (!last || CBD.geo.dist(last.x, last.y, imgPt.x, imgPt.y) >= 2 / Math.max(doc.view.zoom, 0.5)) {
        pts.push({ x: imgPt.x, y: imgPt.y });
      }
      interaction.moved = true;
      return;
    }

    if (interaction.kind === 'draw-line') {
      uiState.draftObject.p2 = makeAnchorAtPoint(doc, imgPt);
      interaction.moved = true;
      return;
    }

    if (interaction.kind === 'draw-rect' || interaction.kind === 'draw-ellipse') {
      uiState.draftObject.x2 = imgPt.x;
      uiState.draftObject.y2 = imgPt.y;
      interaction.moved = true;
    }
  }

  function onPointerDown(e) {
    if (e.button === 2) return; // handled in contextmenu
    var doc = CBD.store.getActiveDoc();
    if (!doc) return;

    if (uiState.editingTextId) {
      commitInlineTextEditor(false);
    } else if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) {
      document.activeElement.blur();
    }

    var scrPt = getCanvasCssPoint(e);
    var imgPt = screenToImage(doc, scrPt.x, scrPt.y);
    uiState.cursorScreen = scrPt;
    uiState.cursorImg = imgPt;

    // Middle mouse button or Space or Pan tool -> Pan viewport
    if (e.button === 1 || spacePressed || CBD.state.activeTool === 'pan') {
      e.preventDefault();
      interaction = {
        kind: 'pan',
        startScr: scrPt,
        startImg: imgPt,
        origPanX: doc.view.panX,
        origPanY: doc.view.panY,
        moved: false
      };
      canvas.setPointerCapture(e.pointerId);
      updateCursorStyle();
      return;
    }

    if (e.button !== 0) return;
    var tool = CBD.state.activeTool;

    /* ---- Tool: Checkerboard (B) ---- */
    if (tool === 'board') {
      var bLayer = ensureActiveLayerVisible(doc);
      if (!bLayer) return;
      uiState.boardPlacement.push({ x: imgPt.x, y: imgPt.y });
      if (uiState.boardPlacement.length === 4) {
        var pts = uiState.boardPlacement.slice();
        uiState.boardPlacement = [];
        if (!CBD.geo.isValidQuad(pts)) {
          CBD.ui.showToast(t('boardInvalidQuad'));
          renderCanvasOnly();
          return;
        }
        var defs = CBD.state.toolDefaults.board;
        var board = {
          id: CBD.store.uid('board'),
          type: 'board',
          layerId: bLayer.id,
          corners: pts,
          origCols: defs.origCols,
          origRows: defs.origRows,
          extLeft: 0,
          extRight: 0,
          extTop: 0,
          extBottom: 0,
          pattern: defs.pattern,
          grayCount: defs.grayCount,
          grayValues: defs.grayValues.slice(),
          fillOpacity: defs.fillOpacity,
          gridColor: defs.gridColor,
          gridWidth: defs.gridWidth
        };
        CBD.store.normalizeBoardGrid(board);
        doc.objects.push(board);
        doc.selectedId = board.id;
        doc.checkedCorners = [false, false, false, false];
        CBD.store.pushHistory(doc);
        // Switch back to Select tool so the user can immediately adjust corners/tiling!
        CBD.state.activeTool = 'select';
        renderAll(true);
      } else {
        renderCanvasOnly();
      }
      return;
    }

    /* ---- Tool: Select (V) ---- */
    if (tool === 'select') {
      // 1. Check handles of currently selected object first
      var handle = hitTestSelectedHandles(doc, scrPt.x, scrPt.y);
      var sel = CBD.store.getSelectedObject(doc);
      if (handle && sel) {
        canvas.setPointerCapture(e.pointerId);
        if (handle.type === 'board-corner') {
          interaction = {
            kind: 'board-corner',
            obj: sel,
            idx: handle.idx,
            startScr: scrPt,
            startImg: imgPt,
            origCorners: sel.corners.map(function (c) { return { x: c.x, y: c.y }; }),
            moved: false
          };
        } else if (handle.type === 'board-mid') {
          interaction = {
            kind: 'board-mid',
            obj: sel,
            side: handle.side,
            startScr: scrPt,
            startImg: imgPt,
            origCorners: sel.corners.map(function (c) { return { x: c.x, y: c.y }; }),
            moved: false
          };
        } else if (handle.type === 'board-center') {
          interaction = {
            kind: 'board-move',
            obj: sel,
            startScr: scrPt,
            startImg: imgPt,
            origCorners: sel.corners.map(function (c) { return { x: c.x, y: c.y }; }),
            moved: false
          };
        } else if (handle.type === 'board-ext') {
          var extH = CBD.geo.computeHomography(sel.corners);
          interaction = {
            kind: 'board-ext',
            obj: sel,
            side: handle.side,
            H: extH,
            startUv: CBD.geo.imageToBoard(sel, imgPt.x, imgPt.y, extH),
            origExt: { left: sel.extLeft, right: sel.extRight, top: sel.extTop, bottom: sel.extBottom },
            startScr: scrPt,
            startImg: imgPt,
            moved: false
          };
        } else if (handle.type === 'line-end') {
          uiState.draggingSnappable = true;
          interaction = {
            kind: 'line-end',
            obj: sel,
            end: handle.end,
            startScr: scrPt,
            startImg: imgPt,
            moved: false
          };
        }
        renderCanvasOnly();
        return;
      }

      // 2. Hit test all objects at point (for selection + overlapping click cycle)
      var hits = hitTestAll(doc, imgPt);
      if (hits.length === 0) {
        doc.selectedId = null;
        doc.checkedCorners = [false, false, false, false];
        lastClickCycle.hitsKey = '';
        renderAll(true);
        return;
      }

      var hitsKey = hits.map(function (h) { return h.id; }).join('|');
      var sameSpot = CBD.geo.dist(scrPt.x, scrPt.y, lastClickCycle.x, lastClickCycle.y) <= 6 &&
                     lastClickCycle.hitsKey === hitsKey;

      var targetObj;
      var shouldCycleOnStationaryUp = false;

      if (sameSpot && hits.length > 1) {
        // Keep current selection ready to drag if user drags; cycle to next on stationary click!
        var curIdx = hits.findIndex(function (h) { return h.id === doc.selectedId; });
        targetObj = curIdx >= 0 ? hits[curIdx] : hits[0];
        shouldCycleOnStationaryUp = true;
      } else {
        targetObj = hits[0];
        lastClickCycle = { x: scrPt.x, y: scrPt.y, hitsKey: hitsKey, idx: 0 };
      }

      if (doc.selectedId !== targetObj.id) {
        doc.selectedId = targetObj.id;
        if (targetObj.type !== 'board') {
          doc.checkedCorners = [false, false, false, false];
        }
      }

      // Prepare drag interaction for targetObj
      canvas.setPointerCapture(e.pointerId);
      var boardsById = CBD.store.getBoardsById(doc);
      if (targetObj.type === 'board') {
        interaction = {
          kind: 'board-move',
          obj: targetObj,
          startScr: scrPt,
          startImg: imgPt,
          origCorners: targetObj.corners.map(function (c) { return { x: c.x, y: c.y }; }),
          moved: false,
          cycleHits: shouldCycleOnStationaryUp ? hits : null
        };
      } else {
        var origPos = null, origP1 = null, origP2 = null, origCenter = null;
        if (targetObj.type === 'line') {
          origP1 = CBD.geo.resolveAnchor(targetObj.p1, boardsById);
          origP2 = CBD.geo.resolveAnchor(targetObj.p2, boardsById);
          uiState.draggingSnappable = true;
        } else if (targetObj.type === 'text') {
          origPos = CBD.geo.resolveAnchor(targetObj.anchor, boardsById);
          uiState.draggingSnappable = true;
        } else if (targetObj.type === 'mirror') {
          var mg = CBD.geo.getMirrorGeometry(targetObj, boardsById);
          if (mg && mg.quad) {
            origCenter = {
              x: (mg.quad[0].x + mg.quad[1].x + mg.quad[2].x + mg.quad[3].x) / 4,
              y: (mg.quad[0].y + mg.quad[1].y + mg.quad[2].y + mg.quad[3].y) / 4
            };
          } else {
            origCenter = { x: imgPt.x, y: imgPt.y };
          }
          uiState.draggingSnappable = true;
        }
        interaction = {
          kind: 'move-object',
          obj: targetObj,
          orig: CBD.store.cloneData(targetObj),
          origPos: origPos,
          origP1: origP1,
          origP2: origP2,
          origCenter: origCenter,
          startScr: scrPt,
          startImg: imgPt,
          moved: false,
          cycleHits: shouldCycleOnStationaryUp ? hits : null
        };
      }

      renderAll(true);
      return;
    }

    /* ---- Drawing Tools Require Visible Active Layer ---- */
    var activeLayer = ensureActiveLayerVisible(doc);
    if (!activeLayer) return;

    if (tool === 'pen') {
      canvas.setPointerCapture(e.pointerId);
      uiState.draftObject = {
        id: CBD.store.uid('pen'),
        type: 'pen',
        layerId: activeLayer.id,
        points: [{ x: imgPt.x, y: imgPt.y }],
        color: CBD.state.activeColor,
        strokeWidth: CBD.state.toolDefaults.pen.strokeWidth
      };
      interaction = { kind: 'draw-pen', startScr: scrPt, startImg: imgPt, moved: true };
      renderCanvasOnly();
      return;
    }

    if (tool === 'line') {
      canvas.setPointerCapture(e.pointerId);
      var startAnchor = makeAnchorAtPoint(doc, imgPt);
      uiState.draggingSnappable = true;
      uiState.draftObject = {
        id: CBD.store.uid('line'),
        type: 'line',
        layerId: activeLayer.id,
        p1: startAnchor,
        p2: CBD.store.cloneData(startAnchor),
        startArrow: CBD.state.toolDefaults.line.startArrow,
        endArrow: CBD.state.toolDefaults.line.endArrow,
        color: CBD.state.activeColor,
        strokeWidth: CBD.state.toolDefaults.line.strokeWidth
      };
      interaction = { kind: 'draw-line', startScr: scrPt, startImg: imgPt, moved: false };
      renderCanvasOnly();
      return;
    }

    if (tool === 'rect' || tool === 'ellipse') {
      canvas.setPointerCapture(e.pointerId);
      var shapeDef = CBD.state.toolDefaults[tool];
      uiState.draftObject = {
        id: CBD.store.uid(tool),
        type: tool,
        layerId: activeLayer.id,
        x1: imgPt.x,
        y1: imgPt.y,
        x2: imgPt.x,
        y2: imgPt.y,
        color: CBD.state.activeColor,
        strokeWidth: shapeDef.strokeWidth,
        fillOpacity: shapeDef.fillOpacity
      };
      interaction = { kind: 'draw-' + tool, startScr: scrPt, startImg: imgPt, moved: false };
      renderCanvasOnly();
      return;
    }

    if (tool === 'text') {
      var tAnchor = makeAnchorAtPoint(doc, imgPt);
      var textObj = {
        id: CBD.store.uid('text'),
        type: 'text',
        layerId: activeLayer.id,
        anchor: tAnchor,
        text: '',
        fontSize: CBD.state.toolDefaults.text.fontSize,
        color: CBD.state.activeColor,
        halo: CBD.state.toolDefaults.text.halo
      };
      doc.objects.push(textObj);
      doc.selectedId = textObj.id;
      openInlineTextEditor(doc, textObj, true);
      return;
    }

    if (tool === 'mirror') {
      var boards = CBD.store.getVisibleBoardsTopFirst(doc);
      var cell = CBD.state.snapEnabled ? CBD.geo.findSnapCell(imgPt.x, imgPt.y, boards) : null;
      var mirrorObj;
      if (cell) {
        mirrorObj = {
          id: CBD.store.uid('mirror'),
          type: 'mirror',
          layerId: activeLayer.id,
          mode: 'board',
          boardId: cell.boardId,
          col: cell.col,
          row: cell.row,
          x: imgPt.x,
          y: imgPt.y,
          size: CBD.state.toolDefaults.mirror.size,
          orientation: CBD.state.toolDefaults.mirror.orientation,
          color: CBD.state.activeColor
        };
      } else {
        mirrorObj = {
          id: CBD.store.uid('mirror'),
          type: 'mirror',
          layerId: activeLayer.id,
          mode: 'pixel',
          boardId: null,
          col: 0,
          row: 0,
          x: imgPt.x,
          y: imgPt.y,
          size: CBD.state.toolDefaults.mirror.size,
          orientation: CBD.state.toolDefaults.mirror.orientation,
          color: CBD.state.activeColor
        };
      }
      doc.objects.push(mirrorObj);
      doc.selectedId = mirrorObj.id;
      CBD.store.pushHistory(doc);
      renderAll(true);
    }
  }

  function onPointerMove(e) {
    var doc = CBD.store.getActiveDoc();
    if (!doc) return;
    var scrPt = getCanvasCssPoint(e);
    var imgPt = screenToImage(doc, scrPt.x, scrPt.y);
    uiState.cursorScreen = scrPt;
    uiState.cursorImg = imgPt;
    CBD.ui.updateCursorStatus(imgPt, doc);

    if (interaction) {
      applyActiveDragAtPoint(doc, imgPt, scrPt);
      renderCanvasOnly();
      // Live update inspector coordinates while dragging board corners or line endpoints
      if (interaction.kind === 'board-corner' || interaction.kind === 'board-mid' ||
          interaction.kind === 'board-move' || interaction.kind === 'board-ext' ||
          interaction.kind === 'line-end' ||
          (interaction.kind === 'move-object' && interaction.moved && (interaction.obj.type === 'line' || interaction.obj.type === 'text' || interaction.obj.type === 'mirror'))) {
        CBD.ui.renderInspector();
      }
      return;
    }

    updateHoverPreview(doc, imgPt);
    renderCanvasOnly();
  }

  function onPointerUp(e) {
    var doc = CBD.store.getActiveDoc();
    if (!interaction || !doc) {
      interaction = null;
      uiState.draggingSnappable = false;
      return;
    }

    var scrPt = getCanvasCssPoint(e);
    var cur = interaction;
    interaction = null;
    uiState.draggingSnappable = false;
    uiState.hoverSnap = null;

    var dragDist = CBD.geo.dist(scrPt.x, scrPt.y, cur.startScr.x, cur.startScr.y);

    if (cur.kind === 'pan') {
      renderAll(false);
      return;
    }

    // Overlapping click cycling on stationary click!
    if (cur.cycleHits && dragDist <= 4) {
      var hits = cur.cycleHits;
      var curIdx = hits.findIndex(function (h) { return h.id === doc.selectedId; });
      var nextIdx = (curIdx + 1) % hits.length;
      doc.selectedId = hits[nextIdx].id;
      if (hits[nextIdx].type !== 'board') {
        doc.checkedCorners = [false, false, false, false];
      }
      lastClickCycle.idx = nextIdx;
      renderAll(true);
      return;
    }

    if (cur.kind === 'draw-pen' || cur.kind === 'draw-line' || cur.kind === 'draw-rect' || cur.kind === 'draw-ellipse') {
      var draft = uiState.draftObject;
      uiState.draftObject = null;
      if (draft) {
        var valid = true;
        if (cur.kind === 'draw-line') {
          var boardsById = CBD.store.getBoardsById(doc);
          var a = CBD.geo.resolveAnchor(draft.p1, boardsById);
          var b = CBD.geo.resolveAnchor(draft.p2, boardsById);
          valid = CBD.geo.dist(a.x, a.y, b.x, b.y) >= 4 / Math.max(doc.view.zoom, 0.5);
        } else if (cur.kind === 'draw-rect' || cur.kind === 'draw-ellipse') {
          valid = Math.abs(draft.x2 - draft.x1) >= 3 || Math.abs(draft.y2 - draft.y1) >= 3;
        }
        if (valid) {
          doc.objects.push(draft);
          doc.selectedId = draft.id;
          CBD.store.pushHistory(doc);
        }
      }
      renderAll(true);
      return;
    }

    if (cur.moved) {
      CBD.store.pushHistory(doc);
      renderAll(true);
    } else {
      renderCanvasOnly();
    }
  }

  function onDoubleClick(e) {
    var doc = CBD.store.getActiveDoc();
    if (!doc) return;
    if (CBD.state.activeTool !== 'select' && CBD.state.activeTool !== 'text') return;
    var scrPt = getCanvasCssPoint(e);
    var imgPt = screenToImage(doc, scrPt.x, scrPt.y);
    var textHits = hitTestAll(doc, imgPt, 'text');
    if (textHits.length > 0) {
      doc.selectedId = textHits[0].id;
      openInlineTextEditor(doc, textHits[0], false);
    }
  }

  function onContextMenu(e) {
    e.preventDefault();
    var doc = CBD.store.getActiveDoc();
    if (!doc) return;
    // Right-clicking an existing mirror in Select (V) or Mirror (M) tool rotates it 90° clockwise!
    if (CBD.state.activeTool === 'select' || CBD.state.activeTool === 'mirror') {
      var scrPt = getCanvasCssPoint(e);
      var imgPt = screenToImage(doc, scrPt.x, scrPt.y);
      var mirrorHits = hitTestAll(doc, imgPt, 'mirror');
      if (mirrorHits.length > 0) {
        var m = mirrorHits[0];
        m.orientation = ((m.orientation || 0) + 1) % 4;
        CBD.state.toolDefaults.mirror.orientation = m.orientation;
        doc.selectedId = m.id;
        CBD.store.pushHistory(doc);
        renderAll(true);
      }
    }
  }

  function onWheel(e) {
    var doc = CBD.store.getActiveDoc();
    if (!doc) return;
    e.preventDefault();
    var scrPt = getCanvasCssPoint(e);
    var factor = e.deltaY < 0 ? 1.12 : (1 / 1.12);
    zoomAtScreenPoint(doc, factor, scrPt.x, scrPt.y);
  }

  /* ================= Export Composite PNG ================= */
  function exportCurrentPng() {
    var doc = CBD.store.getActiveDoc();
    if (!doc) {
      CBD.ui.showToast(t('exportNoImage'));
      return;
    }
    if (uiState.editingTextId) commitInlineTextEditor(false);
    var dataUrl = CBD.renderer.exportCompositePng(doc);
    if (!dataUrl) return;
    var safeName = (doc.name || 'draft').replace(/[\\/:*?"<>|]/g, '_');
    var filename = safeName + '-draft.png';
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    CBD.ui.showToast(t('exportSuccess', { filename: filename }));
  }

  /* ================= Keyboard Shortcuts ================= */
  function onKeyDown(e) {
    // Allow modal Esc closing even when focused inside modal
    if (e.key === 'Escape') {
      if (CBD.ui.isConfirmModalOpen()) {
        CBD.ui.closeConfirm();
        return;
      }
      if (CBD.ui.isUploadModalOpen()) {
        CBD.ui.closeUploadModal();
        return;
      }
      if (uiState.editingTextId) {
        commitInlineTextEditor(true);
        return;
      }
    }

    if (CBD.ui.isUploadModalOpen() || CBD.ui.isConfirmModalOpen()) return;
    if (isTextInputFocused()) return;

    var doc = CBD.store.getActiveDoc();
    var ctrl = e.ctrlKey || e.metaKey;

    // Ctrl+0: Fit image to window
    if (ctrl && (e.code === 'Digit0' || e.code === 'Numpad0')) {
      e.preventDefault();
      fitToWindow(doc);
      return;
    }

    // Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z: Undo / Redo
    if (ctrl && e.code === 'KeyZ' && !e.shiftKey) {
      e.preventDefault();
      if (doc && CBD.store.undo(doc)) renderAll(true);
      return;
    }
    if (ctrl && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) {
      e.preventDefault();
      if (doc && CBD.store.redo(doc)) renderAll(true);
      return;
    }

    // Alt key handling: toggle snap immediately when dragging; otherwise detect tap on keyup
    if (e.key === 'Alt') {
      e.preventDefault();
      if (!e.repeat) {
        altUsedAsModifier = false;
        if (interaction && uiState.draggingSnappable) {
          altUsedAsModifier = true; // already handled on keydown
          toggleSnap(false);
        }
      }
      return;
    }
    if (e.altKey) {
      altUsedAsModifier = true;
    }

    // Spacebar: Temporary Pan
    if (e.code === 'Space') {
      e.preventDefault();
      if (!spacePressed) {
        spacePressed = true;
        updateCursorStyle();
      }
      return;
    }

    // Escape: Cancel board placement, active draft, or clear selection
    if (e.key === 'Escape') {
      if (uiState.boardPlacement.length > 0) {
        uiState.boardPlacement = [];
        renderCanvasOnly();
        return;
      }
      if (uiState.draftObject) {
        uiState.draftObject = null;
        interaction = null;
        uiState.draggingSnappable = false;
        renderCanvasOnly();
        return;
      }
      if (doc && doc.selectedId) {
        doc.selectedId = null;
        doc.checkedCorners = [false, false, false, false];
        renderAll(true);
      }
      return;
    }

    // Backspace during board placement: undo last placed corner!
    if (e.key === 'Backspace' && CBD.state.activeTool === 'board' && uiState.boardPlacement.length > 0) {
      e.preventDefault();
      uiState.boardPlacement.pop();
      renderCanvasOnly();
      return;
    }

    // Delete / Backspace: delete selected object
    if ((e.key === 'Delete' || e.key === 'Backspace') && doc && doc.selectedId) {
      e.preventDefault();
      CBD.store.deleteObject(doc, doc.selectedId);
      renderAll(true);
      return;
    }

    var sel = CBD.store.getSelectedObject(doc);

    // Number keys 1-4 (including Numpad 1-4): toggle board corners when a board is selected
    if (!ctrl && sel && sel.type === 'board') {
      var cornerMap = {
        Digit1: 0, Numpad1: 0,
        Digit2: 1, Numpad2: 1,
        Digit3: 2, Numpad3: 2,
        Digit4: 3, Numpad4: 3
      };
      if (Object.prototype.hasOwnProperty.call(cornerMap, e.code)) {
        e.preventDefault();
        var ci = cornerMap[e.code];
        doc.checkedCorners[ci] = !doc.checkedCorners[ci];
        renderAll(true);
        return;
      }

      // WASD nudging for checked corners: default 10px, Alt 1px, Shift 100px
      var hasChecked = doc.checkedCorners.some(Boolean);
      if (hasChecked && (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD')) {
        e.preventDefault();
        var step = e.altKey ? 1 : (e.shiftKey ? 100 : 10);
        var dx = 0, dy = 0;
        if (e.code === 'KeyW') dy = -step; // +Y in bottom-left pixel coords = upward on canvas
        else if (e.code === 'KeyS') dy = step;
        else if (e.code === 'KeyA') dx = -step;
        else if (e.code === 'KeyD') dx = step;

        var nextCorners = sel.corners.map(function (c, i) {
          return doc.checkedCorners[i] ? { x: c.x + dx, y: c.y + dy } : { x: c.x, y: c.y };
        });
        if (CBD.geo.isValidQuad(nextCorners)) {
          sel.corners = nextCorners;
          CBD.store.pushHistory(doc);
          renderAll(true);
        }
        return;
      }
    }

    // Tool Hotkeys (no modifiers)
    if (!ctrl && !e.altKey) {
      var toolMap = {
        KeyV: 'select',
        KeyB: 'board',
        KeyH: 'pan',
        KeyP: 'pen',
        KeyL: 'line',
        KeyR: 'rect',
        KeyC: 'ellipse',
        KeyT: 'text',
        KeyM: 'mirror'
      };
      if (Object.prototype.hasOwnProperty.call(toolMap, e.code)) {
        e.preventDefault();
        selectTool(toolMap[e.code]);
      }
    }
  }

  function onKeyUp(e) {
    if (e.code === 'Space') {
      spacePressed = false;
      updateCursorStyle();
    } else if (e.key === 'Alt') {
      if (!altUsedAsModifier && !isTextInputFocused() && !CBD.ui.isUploadModalOpen() && !CBD.ui.isConfirmModalOpen()) {
        e.preventDefault();
        toggleSnap(false);
      }
      altUsedAsModifier = false;
    }
  }

  /* ================= Bootstrapping ================= */
  function init() {
    canvas = document.getElementById('main-canvas');
    stageWrap = document.getElementById('stage-wrap');
    textEditor = document.getElementById('inline-text-editor');

    // Apply initial language from HTML page default
    CBD.i18n.applyDomTranslations();

    // Wire UI hooks
    CBD.ui.setHooks({
      onStateChanged: function (rebuildInspector) {
        renderAll(rebuildInspector);
      },
      onDocSwitched: function (doc) {
        if (uiState.editingTextId) commitInlineTextEditor(false);
        uiState.boardPlacement = [];
        uiState.draftObject = null;
        if (doc && !doc.view.initialized) fitToWindow(doc);
        renderAll(true);
      },
      onUploadFiles: handleUploadFiles,
      onLoadTrainingGround: loadTrainingGround,
      onSelectTool: selectTool
    });
    CBD.ui.initStaticBindings();

    // Language change listener
    CBD.i18n.onChange(function () {
      CBD.store.refreshDefaultNamesForLang();
      renderAll(true);
    });

    // Top bar undo/redo/export & status bar zoom/snap buttons
    document.getElementById('btn-undo').addEventListener('click', function () {
      var doc = CBD.store.getActiveDoc();
      if (doc && CBD.store.undo(doc)) renderAll(true);
    });
    document.getElementById('btn-redo').addEventListener('click', function () {
      var doc = CBD.store.getActiveDoc();
      if (doc && CBD.store.redo(doc)) renderAll(true);
    });
    document.getElementById('btn-export').addEventListener('click', exportCurrentPng);
    document.getElementById('btn-snap-toggle').addEventListener('click', function () { toggleSnap(true); });
    document.getElementById('status-snap').addEventListener('click', function () { toggleSnap(true); });

    document.getElementById('btn-zoom-in').addEventListener('click', function () {
      var doc = CBD.store.getActiveDoc();
      if (doc) zoomAtScreenPoint(doc, 1.25, stageWrap.clientWidth / 2, stageWrap.clientHeight / 2);
    });
    document.getElementById('btn-zoom-out').addEventListener('click', function () {
      var doc = CBD.store.getActiveDoc();
      if (doc) zoomAtScreenPoint(doc, 1 / 1.25, stageWrap.clientWidth / 2, stageWrap.clientHeight / 2);
    });
    document.getElementById('btn-zoom-fit').addEventListener('click', function () {
      fitToWindow();
    });

    // Inline text editor bindings
    textEditor.addEventListener('input', autoResizeTextEditor);
    textEditor.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        commitInlineTextEditor(true);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        commitInlineTextEditor(false);
      }
    });
    textEditor.addEventListener('blur', function () {
      commitInlineTextEditor(false);
    });

    // Canvas events
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Global events
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('paste', handleWindowPaste);
    window.addEventListener('resize', function () {
      renderCanvasOnly();
    });

    // Load built-in Training Ground on startup
    loadTrainingGround();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
