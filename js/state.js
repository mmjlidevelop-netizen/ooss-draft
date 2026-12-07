(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  var MAX_HISTORY = 80;
  var MAX_LAYERS = 5;
  var MAX_BOARD_TOTAL = 25;
  var MIN_BOARD_ORIG = 2;

  var PRESET_COLORS = [
    '#ef4444', // Red
    '#f97316', // Orange
    '#eab308', // Yellow
    '#22c55e', // Green
    '#06b6d4', // Cyan
    '#3b82f6', // Blue
    '#8b5cf6', // Purple
    '#ec4899', // Magenta
    '#ffffff', // White
    '#111827'  // Dark / Black
  ];

  var idSeq = 1;
  function uid(prefix) {
    return (prefix || 'id') + '_' + (idSeq++) + '_' + Math.random().toString(36).slice(2, 6);
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  var state = {
    docs: [],
    activeDocId: null,
    activeTool: 'select',
    activeColor: '#ef4444',
    snapEnabled: true,
    toolDefaults: {
      pen: { strokeWidth: 3 },
      line: { strokeWidth: 3, startArrow: false, endArrow: true },
      rect: { strokeWidth: 3, fillOpacity: 0 },
      ellipse: { strokeWidth: 3, fillOpacity: 0 },
      text: { fontSize: 22, halo: true },
      mirror: { size: 56, orientation: 0 },
      board: {
        origCols: 4,
        origRows: 4,
        pattern: 'diagonal',
        grayCount: 2,
        grayValues: [235, 58, 150, 22],
        fillOpacity: 0.35,
        gridColor: '#38bdf8',
        gridWidth: 1.5
      }
    }
  };

  function getActiveDoc() {
    for (var i = 0; i < state.docs.length; i++) {
      if (state.docs[i].id === state.activeDocId) return state.docs[i];
    }
    return null;
  }

  function getDocById(id) {
    for (var i = 0; i < state.docs.length; i++) {
      if (state.docs[i].id === id) return state.docs[i];
    }
    return null;
  }

  function makeSnapshot(doc) {
    return cloneData({
      layers: doc.layers,
      activeLayerId: doc.activeLayerId,
      objects: doc.objects,
      selectedId: doc.selectedId
    });
  }

  function createDoc(opts) {
    var layer1Id = uid('layer');
    var doc = {
      id: uid('doc'),
      name: opts.name || 'Image',
      isDefaultTrainingName: !!opts.isDefaultTrainingName,
      image: opts.image,
      imageDataUrl: opts.imageDataUrl,
      width: opts.width || (opts.image ? opts.image.naturalWidth : 800),
      height: opts.height || (opts.image ? opts.image.naturalHeight : 600),
      view: { zoom: 1, panX: 0, panY: 0, initialized: false },
      layers: [
        {
          id: layer1Id,
          name: CBD.i18n.t('layerDefaultName', { n: 1 }),
          isDefaultName: true,
          defaultIndex: 1,
          visible: true
        }
      ],
      activeLayerId: layer1Id,
      objects: [],
      selectedId: null,
      checkedCorners: [false, false, false, false],
      history: [],
      historyIndex: -1
    };
    pushHistory(doc);
    return doc;
  }

  function pushHistory(doc) {
    if (!doc) return;
    if (doc.historyIndex < doc.history.length - 1) {
      doc.history = doc.history.slice(0, doc.historyIndex + 1);
    }
    doc.history.push(makeSnapshot(doc));
    // Keep current state + up to MAX_HISTORY undo steps
    if (doc.history.length > MAX_HISTORY + 1) {
      doc.history.shift();
    }
    doc.historyIndex = doc.history.length - 1;
  }

  function canUndo(doc) {
    return !!(doc && doc.historyIndex > 0);
  }

  function canRedo(doc) {
    return !!(doc && doc.historyIndex < doc.history.length - 1);
  }

  function applySnapshot(doc, snap) {
    var copy = cloneData(snap);
    doc.layers = copy.layers;
    doc.activeLayerId = copy.activeLayerId;
    doc.objects = copy.objects;
    doc.selectedId = copy.selectedId;
    if (!getObjectById(doc, doc.selectedId)) {
      doc.selectedId = null;
    }
  }

  function undo(doc) {
    if (!canUndo(doc)) return false;
    doc.historyIndex--;
    applySnapshot(doc, doc.history[doc.historyIndex]);
    return true;
  }

  function redo(doc) {
    if (!canRedo(doc)) return false;
    doc.historyIndex++;
    applySnapshot(doc, doc.history[doc.historyIndex]);
    return true;
  }

  function getObjectById(doc, id) {
    if (!doc || !id) return null;
    for (var i = 0; i < doc.objects.length; i++) {
      if (doc.objects[i].id === id) return doc.objects[i];
    }
    return null;
  }

  function getSelectedObject(doc) {
    return getObjectById(doc, doc ? doc.selectedId : null);
  }

  function getLayerById(doc, id) {
    if (!doc || !id) return null;
    for (var i = 0; i < doc.layers.length; i++) {
      if (doc.layers[i].id === id) return doc.layers[i];
    }
    return null;
  }

  function getBoardsById(doc) {
    var map = {};
    if (!doc) return map;
    for (var i = 0; i < doc.objects.length; i++) {
      if (doc.objects[i].type === 'board') {
        map[doc.objects[i].id] = doc.objects[i];
      }
    }
    return map;
  }

  /**
   * Returns visible boards ordered topmost-first (for snapping & hit priority).
   */
  function getVisibleBoardsTopFirst(doc) {
    if (!doc) return [];
    var out = [];
    for (var li = doc.layers.length - 1; li >= 0; li--) {
      var layer = doc.layers[li];
      if (!layer.visible) continue;
      for (var oi = doc.objects.length - 1; oi >= 0; oi--) {
        var o = doc.objects[oi];
        if (o.layerId === layer.id && o.type === 'board') {
          out.push(o);
        }
      }
    }
    return out;
  }

  /**
   * Detach any objects snapped to a board that is about to be deleted,
   * baking their current image coordinates into pixel mode.
   */
  function detachReferencesToBoard(doc, boardId) {
    var boardsById = getBoardsById(doc);
    var board = boardsById[boardId];
    if (!board) return;
    for (var i = 0; i < doc.objects.length; i++) {
      var o = doc.objects[i];
      if (o.type === 'line') {
        if (o.p1.mode === 'board' && o.p1.boardId === boardId) {
          var p1 = CBD.geo.resolveAnchor(o.p1, boardsById);
          o.p1 = { mode: 'pixel', x: p1.x, y: p1.y };
        }
        if (o.p2.mode === 'board' && o.p2.boardId === boardId) {
          var p2 = CBD.geo.resolveAnchor(o.p2, boardsById);
          o.p2 = { mode: 'pixel', x: p2.x, y: p2.y };
        }
      } else if (o.type === 'text') {
        if (o.anchor.mode === 'board' && o.anchor.boardId === boardId) {
          var pt = CBD.geo.resolveAnchor(o.anchor, boardsById);
          o.anchor = { mode: 'pixel', x: pt.x, y: pt.y };
        }
      } else if (o.type === 'mirror') {
        if (o.mode === 'board' && o.boardId === boardId) {
          var mg = CBD.geo.getMirrorGeometry(o, boardsById);
          var cx = 0, cy = 0, size = o.size || 52;
          if (mg && mg.quad) {
            cx = (mg.quad[0].x + mg.quad[1].x + mg.quad[2].x + mg.quad[3].x) / 4;
            cy = (mg.quad[0].y + mg.quad[1].y + mg.quad[2].y + mg.quad[3].y) / 4;
            size = Math.max(20, Math.round(CBD.geo.dist(mg.quad[0].x, mg.quad[0].y, mg.quad[1].x, mg.quad[1].y)));
          }
          o.mode = 'pixel';
          o.boardId = null;
          o.x = cx;
          o.y = cy;
          o.size = size;
        }
      }
    }
  }

  function deleteObject(doc, objId) {
    if (!doc || !objId) return false;
    var obj = getObjectById(doc, objId);
    if (!obj) return false;
    if (obj.type === 'board') {
      detachReferencesToBoard(doc, obj.id);
    }
    doc.objects = doc.objects.filter(function (o) { return o.id !== objId; });
    if (doc.selectedId === objId) {
      doc.selectedId = null;
      doc.checkedCorners = [false, false, false, false];
    }
    pushHistory(doc);
    return true;
  }

  function addLayer(doc) {
    if (!doc || doc.layers.length >= MAX_LAYERS) return null;
    var nextNum = doc.layers.length + 1;
    // Find an unused layer number
    var used = {};
    doc.layers.forEach(function (l) { if (l.defaultIndex) used[l.defaultIndex] = true; });
    var n = 1;
    while (used[n]) n++;
    nextNum = n;
    var layer = {
      id: uid('layer'),
      name: CBD.i18n.t('layerDefaultName', { n: nextNum }),
      isDefaultName: true,
      defaultIndex: nextNum,
      visible: true
    };
    doc.layers.push(layer);
    doc.activeLayerId = layer.id;
    pushHistory(doc);
    return layer;
  }

  function deleteLayer(doc, layerId) {
    if (!doc || doc.layers.length <= 1) return false;
    var idx = -1;
    for (var i = 0; i < doc.layers.length; i++) {
      if (doc.layers[i].id === layerId) { idx = i; break; }
    }
    if (idx === -1) return false;

    // Detach any boards on this layer before removing them
    doc.objects.forEach(function (o) {
      if (o.layerId === layerId && o.type === 'board') {
        detachReferencesToBoard(doc, o.id);
      }
    });

    doc.objects = doc.objects.filter(function (o) { return o.layerId !== layerId; });
    doc.layers.splice(idx, 1);

    if (doc.activeLayerId === layerId) {
      doc.activeLayerId = doc.layers[Math.min(idx, doc.layers.length - 1)].id;
    }
    if (!getObjectById(doc, doc.selectedId)) {
      doc.selectedId = null;
    }
    pushHistory(doc);
    return true;
  }

  function moveLayer(doc, layerId, delta) {
    // delta: +1 moves visually UP (higher index in layers[]), -1 moves DOWN
    if (!doc) return false;
    var idx = -1;
    for (var i = 0; i < doc.layers.length; i++) {
      if (doc.layers[i].id === layerId) { idx = i; break; }
    }
    if (idx === -1) return false;
    var target = idx + delta;
    if (target < 0 || target >= doc.layers.length) return false;
    var tmp = doc.layers[idx];
    doc.layers[idx] = doc.layers[target];
    doc.layers[target] = tmp;
    pushHistory(doc);
    return true;
  }

  function toggleLayerVisibility(doc, layerId) {
    var layer = getLayerById(doc, layerId);
    if (!layer) return false;
    layer.visible = !layer.visible;
    if (!layer.visible && doc.selectedId) {
      var sel = getSelectedObject(doc);
      if (sel && sel.layerId === layerId) {
        doc.selectedId = null;
      }
    }
    pushHistory(doc);
    return true;
  }

  function renameLayer(doc, layerId, newName) {
    var layer = getLayerById(doc, layerId);
    if (!layer) return false;
    var trimmed = (newName || '').trim();
    if (!trimmed || trimmed === layer.name) return false;
    layer.name = trimmed;
    layer.isDefaultName = false;
    pushHistory(doc);
    return true;
  }

  /**
   * Enforce board grid constraints:
   * - origCols >= 2, origRows >= 2
   * - extLeft/Right/Top/Bottom >= 0
   * - extLeft + origCols + extRight <= 25
   * - extTop + origRows + extBottom <= 25
   */
  function normalizeBoardGrid(board) {
    board.origCols = CBD.geo.clamp(Math.round(board.origCols || 4), MIN_BOARD_ORIG, MAX_BOARD_TOTAL);
    board.origRows = CBD.geo.clamp(Math.round(board.origRows || 4), MIN_BOARD_ORIG, MAX_BOARD_TOTAL);
    board.extLeft = Math.max(0, Math.round(board.extLeft || 0));
    board.extRight = Math.max(0, Math.round(board.extRight || 0));
    board.extTop = Math.max(0, Math.round(board.extTop || 0));
    board.extBottom = Math.max(0, Math.round(board.extBottom || 0));

    var maxExtX = MAX_BOARD_TOTAL - board.origCols;
    if (board.extLeft + board.extRight > maxExtX) {
      var overflowX = board.extLeft + board.extRight - maxExtX;
      var subR = Math.min(board.extRight, overflowX);
      board.extRight -= subR;
      board.extLeft = Math.max(0, board.extLeft - (overflowX - subR));
    }

    var maxExtY = MAX_BOARD_TOTAL - board.origRows;
    if (board.extTop + board.extBottom > maxExtY) {
      var overflowY = board.extTop + board.extBottom - maxExtY;
      var subB = Math.min(board.extBottom, overflowY);
      board.extBottom -= subB;
      board.extTop = Math.max(0, board.extTop - (overflowY - subB));
    }
  }

  function refreshDefaultNamesForLang() {
    state.docs.forEach(function (doc) {
      if (doc.isDefaultTrainingName) {
        doc.name = CBD.i18n.t('trainingGround');
      }
      doc.layers.forEach(function (layer) {
        if (layer.isDefaultName && layer.defaultIndex) {
          layer.name = CBD.i18n.t('layerDefaultName', { n: layer.defaultIndex });
        }
      });
    });
  }

  CBD.state = state;
  CBD.store = {
    MAX_HISTORY: MAX_HISTORY,
    MAX_LAYERS: MAX_LAYERS,
    MAX_BOARD_TOTAL: MAX_BOARD_TOTAL,
    MIN_BOARD_ORIG: MIN_BOARD_ORIG,
    PRESET_COLORS: PRESET_COLORS,
    uid: uid,
    cloneData: cloneData,
    getActiveDoc: getActiveDoc,
    getDocById: getDocById,
    createDoc: createDoc,
    pushHistory: pushHistory,
    canUndo: canUndo,
    canRedo: canRedo,
    undo: undo,
    redo: redo,
    getObjectById: getObjectById,
    getSelectedObject: getSelectedObject,
    getLayerById: getLayerById,
    getBoardsById: getBoardsById,
    getVisibleBoardsTopFirst: getVisibleBoardsTopFirst,
    deleteObject: deleteObject,
    addLayer: addLayer,
    deleteLayer: deleteLayer,
    moveLayer: moveLayer,
    toggleLayerVisibility: toggleLayerVisibility,
    renameLayer: renameLayer,
    normalizeBoardGrid: normalizeBoardGrid,
    refreshDefaultNamesForLang: refreshDefaultNamesForLang
  };
})(window);
