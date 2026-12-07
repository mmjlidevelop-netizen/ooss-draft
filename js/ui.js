(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  var confirmCallback = null;
  var toastTimer = null;
  var uploadAddedInSession = 0;

  // Callbacks wired by app.js
  var hooks = {
    onStateChanged: function () {},
    onDocSwitched: function () {},
    onUploadFiles: function () {},
    onLoadTrainingGround: function () {},
    onSelectTool: function () {}
  };

  function setHooks(h) {
    Object.keys(h).forEach(function (k) { hooks[k] = h[k]; });
  }

  function t(key, vars) {
    return CBD.i18n.t(key, vars);
  }

  function showToast(msg, duration) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, duration || 2400);
  }

  /* ================= Confirm Modal ================= */
  function showConfirm(title, message, okLabel, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    document.getElementById('btn-confirm-ok').textContent = okLabel || t('deleteLabel');
    confirmCallback = onConfirm;
    document.getElementById('confirm-modal').classList.remove('hidden');
  }

  function closeConfirm() {
    confirmCallback = null;
    document.getElementById('confirm-modal').classList.add('hidden');
  }

  function isConfirmModalOpen() {
    return !document.getElementById('confirm-modal').classList.contains('hidden');
  }

  /* ================= Upload Modal ================= */
  function isUploadModalOpen() {
    return !document.getElementById('upload-modal').classList.contains('hidden');
  }

  function openUploadModal() {
    uploadAddedInSession = 0;
    var fb = document.getElementById('upload-feedback');
    fb.classList.add('hidden');
    fb.textContent = '';
    document.getElementById('upload-modal').classList.remove('hidden');
    var dz = document.getElementById('upload-dropzone');
    if (dz) dz.focus();
  }

  function closeUploadModal() {
    document.getElementById('upload-modal').classList.add('hidden');
  }

  function notifyUploadAdded(count) {
    uploadAddedInSession += count;
    var stay = document.getElementById('chk-upload-stay').checked;
    if (stay) {
      var fb = document.getElementById('upload-feedback');
      fb.textContent = t('uploadAddedCount', { count: uploadAddedInSession });
      fb.classList.remove('hidden');
    } else {
      closeUploadModal();
    }
  }

  /* ================= Tab Hover Preview ================= */
  function showTabPreview(doc, anchorEl) {
    if (!doc || !doc.imageDataUrl) return;
    var pop = document.getElementById('tab-preview-popover');
    var img = document.getElementById('tab-preview-img');
    var meta = document.getElementById('tab-preview-meta');
    img.src = doc.imageDataUrl;
    meta.textContent = doc.name + '  (' + doc.width + ' × ' + doc.height + ')';
    pop.classList.remove('hidden');

    var rect = anchorEl.getBoundingClientRect();
    var left = Math.max(8, Math.min(rect.left, window.innerWidth - 236));
    pop.style.left = left + 'px';
    pop.style.top = (rect.bottom + 8) + 'px';
  }

  function hideTabPreview() {
    document.getElementById('tab-preview-popover').classList.add('hidden');
  }

  /* ================= Tabs Bar ================= */
  var draggedTabId = null;

  function renderTabs() {
    var bar = document.getElementById('tabs-bar');
    if (!bar) return;
    bar.innerHTML = '';

    CBD.state.docs.forEach(function (doc) {
      var tab = document.createElement('div');
      tab.className = 'tab-item' + (doc.id === CBD.state.activeDocId ? ' active' : '');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('draggable', 'true');
      tab.setAttribute('title', t('tabTooltip'));
      tab.dataset.docId = doc.id;

      var label = document.createElement('span');
      label.className = 'tab-name';
      label.textContent = doc.name;
      tab.appendChild(label);

      // Single click: switch tab
      tab.addEventListener('click', function () {
        if (tab.classList.contains('renaming')) return;
        if (CBD.state.activeDocId !== doc.id) {
          CBD.state.activeDocId = doc.id;
          hooks.onDocSwitched(doc);
        }
      });

      // Double click: inline rename
      tab.addEventListener('dblclick', function (e) {
        e.stopPropagation();
        hideTabPreview();
        if (tab.classList.contains('renaming')) return;
        tab.classList.add('renaming');
        tab.setAttribute('draggable', 'false');

        var input = document.createElement('input');
        input.type = 'text';
        input.className = 'tab-rename-input';
        input.value = doc.name;
        label.style.display = 'none';
        tab.appendChild(input);
        input.focus();
        input.select();

        var done = false;
        function finish(commit) {
          if (done) return;
          done = true;
          if (commit) {
            var val = input.value.trim();
            if (val && val !== doc.name) {
              doc.name = val;
              doc.isDefaultTrainingName = false;
            }
          }
          renderTabs();
        }

        input.addEventListener('keydown', function (ke) {
          ke.stopPropagation();
          if (ke.key === 'Enter') finish(true);
          else if (ke.key === 'Escape') finish(false);
        });
        input.addEventListener('blur', function () { finish(true); });
      });

      // Right click: confirm delete
      tab.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        hideTabPreview();
        showConfirm(
          t('confirmDeleteTabTitle'),
          t('confirmDeleteTabMsg', { name: doc.name }),
          t('deleteLabel'),
          function () {
            var idx = CBD.state.docs.findIndex(function (d) { return d.id === doc.id; });
            if (idx === -1) return;
            CBD.state.docs.splice(idx, 1);
            if (CBD.state.activeDocId === doc.id) {
              var nextDoc = CBD.state.docs[Math.min(idx, CBD.state.docs.length - 1)] || null;
              CBD.state.activeDocId = nextDoc ? nextDoc.id : null;
              hooks.onDocSwitched(nextDoc);
            } else {
              renderTabs();
            }
          }
        );
      });

      // Hover thumbnail preview
      tab.addEventListener('mouseenter', function () {
        if (!draggedTabId && !tab.classList.contains('renaming')) {
          showTabPreview(doc, tab);
        }
      });
      tab.addEventListener('mouseleave', hideTabPreview);

      // Drag to reorder
      tab.addEventListener('dragstart', function (e) {
        draggedTabId = doc.id;
        hideTabPreview();
        tab.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', doc.id);
      });
      tab.addEventListener('dragover', function (e) {
        e.preventDefault();
        if (!draggedTabId || draggedTabId === doc.id) return;
        e.dataTransfer.dropEffect = 'move';
        tab.classList.add('drag-over');
      });
      tab.addEventListener('dragleave', function () {
        tab.classList.remove('drag-over');
      });
      tab.addEventListener('drop', function (e) {
        e.preventDefault();
        tab.classList.remove('drag-over');
        if (!draggedTabId || draggedTabId === doc.id) return;
        var fromIdx = CBD.state.docs.findIndex(function (d) { return d.id === draggedTabId; });
        var toIdx = CBD.state.docs.findIndex(function (d) { return d.id === doc.id; });
        if (fromIdx === -1 || toIdx === -1) return;
        var moved = CBD.state.docs.splice(fromIdx, 1)[0];
        CBD.state.docs.splice(toIdx, 0, moved);
        renderTabs();
      });
      tab.addEventListener('dragend', function () {
        draggedTabId = null;
        tab.classList.remove('dragging');
        var all = bar.querySelectorAll('.drag-over');
        for (var i = 0; i < all.length; i++) all[i].classList.remove('drag-over');
      });

      bar.appendChild(tab);
    });
  }

  /* ================= Shared Color Palette ================= */
  function renderSharedPalette() {
    var wrap = document.getElementById('shared-palette');
    var hexLabel = document.getElementById('active-color-hex');
    if (!wrap) return;
    wrap.innerHTML = '';

    var activeCol = CBD.state.activeColor;
    if (hexLabel) hexLabel.textContent = activeCol.toLowerCase();

    CBD.store.PRESET_COLORS.forEach(function (hex) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-swatch' + (activeCol.toLowerCase() === hex.toLowerCase() ? ' active' : '');
      btn.style.backgroundColor = hex;
      btn.title = hex;
      btn.addEventListener('click', function () {
        applySharedColor(hex);
      });
      wrap.appendChild(btn);
    });

    // Custom color picker swatch
    var customWrap = document.createElement('label');
    customWrap.className = 'color-swatch custom-color-swatch';
    customWrap.title = t('customColor');
    var isPreset = CBD.store.PRESET_COLORS.some(function (c) { return c.toLowerCase() === activeCol.toLowerCase(); });
    if (!isPreset) {
      customWrap.classList.add('active');
      customWrap.style.background = activeCol;
    }
    var picker = document.createElement('input');
    picker.type = 'color';
    picker.value = activeCol;
    picker.addEventListener('input', function () {
      applySharedColor(picker.value, true);
    });
    picker.addEventListener('change', function () {
      applySharedColor(picker.value, false);
    });
    customWrap.appendChild(picker);
    wrap.appendChild(customWrap);
  }

  function applySharedColor(hex, skipHistory) {
    CBD.state.activeColor = hex;
    var doc = CBD.store.getActiveDoc();
    var sel = CBD.store.getSelectedObject(doc);
    if (sel && sel.type !== 'board') {
      sel.color = hex;
      if (!skipHistory) CBD.store.pushHistory(doc);
    }
    renderSharedPalette();
    hooks.onStateChanged(false);
  }

  /* ================= Layers Panel ================= */
  function renderLayers() {
    var list = document.getElementById('layers-list');
    var countEl = document.getElementById('layers-count');
    var addBtn = document.getElementById('btn-add-layer');
    var doc = CBD.store.getActiveDoc();
    if (!list) return;
    list.innerHTML = '';

    if (!doc) {
      if (countEl) countEl.textContent = '(0/5)';
      if (addBtn) addBtn.disabled = true;
      return;
    }

    if (countEl) countEl.textContent = '(' + doc.layers.length + '/' + CBD.store.MAX_LAYERS + ')';
    if (addBtn) addBtn.disabled = doc.layers.length >= CBD.store.MAX_LAYERS;

    // Display top-to-bottom (doc.layers[last] is on top)
    for (var i = doc.layers.length - 1; i >= 0; i--) {
      (function (layer, index) {
        var row = document.createElement('div');
        row.className = 'layer-row' +
          (layer.id === doc.activeLayerId ? ' active' : '') +
          (!layer.visible ? ' hidden-layer' : '');

        // Visibility button
        var visBtn = document.createElement('button');
        visBtn.type = 'button';
        visBtn.className = 'layer-icon-btn' + (layer.visible ? '' : ' muted');
        visBtn.title = t('layerToggleVis');
        visBtn.innerHTML = layer.visible
          ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>'
          : '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
        visBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          CBD.store.toggleLayerVisibility(doc, layer.id);
          hooks.onStateChanged(true);
        });
        row.appendChild(visBtn);

        // Layer name + item count
        var objCount = doc.objects.filter(function (o) { return o.layerId === layer.id; }).length;
        var nameSpan = document.createElement('span');
        nameSpan.className = 'layer-name';
        nameSpan.textContent = layer.name;
        nameSpan.title = layer.name;
        nameSpan.addEventListener('dblclick', function (e) {
          e.stopPropagation();
          var inp = document.createElement('input');
          inp.type = 'text';
          inp.className = 'layer-rename-input';
          inp.value = layer.name;
          nameSpan.replaceWith(inp);
          inp.focus();
          inp.select();
          var finished = false;
          function commit(save) {
            if (finished) return;
            finished = true;
            if (save) CBD.store.renameLayer(doc, layer.id, inp.value);
            hooks.onStateChanged(true);
          }
          inp.addEventListener('keydown', function (ke) {
            ke.stopPropagation();
            if (ke.key === 'Enter') commit(true);
            else if (ke.key === 'Escape') commit(false);
          });
          inp.addEventListener('blur', function () { commit(true); });
        });
        row.appendChild(nameSpan);

        var badge = document.createElement('span');
        badge.className = 'layer-badge';
        badge.textContent = String(objCount);
        badge.title = t('objectCount', { count: objCount });
        row.appendChild(badge);

        // Move up button
        var upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'layer-icon-btn';
        upBtn.title = t('layerMoveUp');
        upBtn.disabled = index === doc.layers.length - 1;
        upBtn.innerHTML = '▲';
        upBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          CBD.store.moveLayer(doc, layer.id, +1);
          hooks.onStateChanged(true);
        });
        row.appendChild(upBtn);

        // Move down button
        var downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'layer-icon-btn';
        downBtn.title = t('layerMoveDown');
        downBtn.disabled = index === 0;
        downBtn.innerHTML = '▼';
        downBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          CBD.store.moveLayer(doc, layer.id, -1);
          hooks.onStateChanged(true);
        });
        row.appendChild(downBtn);

        // Delete button (disabled on last remaining layer)
        var delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'layer-icon-btn danger';
        delBtn.title = doc.layers.length <= 1 ? t('cannotDeleteLastLayer') : t('layerDelete');
        delBtn.disabled = doc.layers.length <= 1;
        delBtn.innerHTML = '&times;';
        delBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          if (doc.layers.length <= 1) {
            showToast(t('cannotDeleteLastLayer'));
            return;
          }
          showConfirm(
            t('confirmDeleteLayerTitle'),
            t('confirmDeleteLayerMsg', { name: layer.name }),
            t('deleteLabel'),
            function () {
              CBD.store.deleteLayer(doc, layer.id);
              hooks.onStateChanged(true);
            }
          );
        });
        row.appendChild(delBtn);

        row.addEventListener('click', function () {
          if (doc.activeLayerId !== layer.id) {
            doc.activeLayerId = layer.id;
            renderLayers();
          }
        });

        list.appendChild(row);
      })(doc.layers[i], i);
    }
  }

  /* ================= Dynamic Right Inspector ================= */
  function makeSliderRow(labelText, value, min, max, step, suffix, onInput, onChange) {
    var row = document.createElement('div');
    row.className = 'prop-group';
    var top = document.createElement('div');
    top.className = 'prop-row-between';
    var lbl = document.createElement('span');
    lbl.className = 'prop-label';
    lbl.textContent = labelText;
    var valSpan = document.createElement('span');
    valSpan.className = 'mono-val';
    valSpan.textContent = String(value) + (suffix || '');
    top.appendChild(lbl);
    top.appendChild(valSpan);
    row.appendChild(top);

    var inp = document.createElement('input');
    inp.type = 'range';
    inp.className = 'prop-range';
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    inp.value = String(value);
    inp.addEventListener('input', function () {
      var v = parseFloat(inp.value);
      valSpan.textContent = String(v) + (suffix || '');
      if (onInput) onInput(v);
    });
    inp.addEventListener('change', function () {
      var v = parseFloat(inp.value);
      if (onChange) onChange(v);
    });
    row.appendChild(inp);
    return row;
  }

  function makeStepper(labelText, value, min, max, onChange) {
    var box = document.createElement('div');
    box.className = 'stepper-field';
    var lbl = document.createElement('span');
    lbl.className = 'stepper-label';
    lbl.textContent = labelText;
    box.appendChild(lbl);

    var ctrl = document.createElement('div');
    ctrl.className = 'stepper-ctrl';

    var btnMinus = document.createElement('button');
    btnMinus.type = 'button';
    btnMinus.className = 'step-btn';
    btnMinus.textContent = '−';
    btnMinus.disabled = value <= min;
    btnMinus.addEventListener('click', function () {
      if (value > min) onChange(value - 1);
    });

    var inp = document.createElement('input');
    inp.type = 'number';
    inp.className = 'step-input';
    inp.min = String(min);
    inp.max = String(max);
    inp.value = String(value);
    inp.addEventListener('change', function () {
      var v = parseInt(inp.value, 10);
      if (isNaN(v)) v = value;
      v = CBD.geo.clamp(v, min, max);
      onChange(v);
    });

    var btnPlus = document.createElement('button');
    btnPlus.type = 'button';
    btnPlus.className = 'step-btn';
    btnPlus.textContent = '+';
    btnPlus.disabled = value >= max;
    btnPlus.addEventListener('click', function () {
      if (value < max) onChange(value + 1);
    });

    ctrl.appendChild(btnMinus);
    ctrl.appendChild(inp);
    ctrl.appendChild(btnPlus);
    box.appendChild(ctrl);
    return box;
  }

  function renderBoardInspector(container, doc, board, isDefaultMode) {
    var title = document.createElement('div');
    title.className = 'inspector-heading';
    title.textContent = t('boardSectionTitle');
    container.appendChild(title);

    function commit(rebuildInspector) {
      if (!isDefaultMode && doc) {
        CBD.store.normalizeBoardGrid(board);
        CBD.store.pushHistory(doc);
      }
      hooks.onStateChanged(rebuildInspector !== false);
    }

    function liveUpdate() {
      hooks.onStateChanged(false);
    }

    // 1. Original Rectangle Grid Size (min 2)
    var origGroup = document.createElement('div');
    origGroup.className = 'prop-group';
    var origLbl = document.createElement('div');
    origLbl.className = 'prop-label';
    origLbl.textContent = t('boardOrigSize');
    origGroup.appendChild(origLbl);

    var origGrid = document.createElement('div');
    origGrid.className = 'two-col';
    var maxOrigC = isDefaultMode ? 25 : (25 - (board.extLeft + board.extRight));
    var maxOrigR = isDefaultMode ? 25 : (25 - (board.extTop + board.extBottom));
    origGrid.appendChild(makeStepper(t('colsLabel'), board.origCols, 2, Math.max(2, maxOrigC), function (v) {
      board.origCols = v;
      commit(true);
    }));
    origGrid.appendChild(makeStepper(t('rowsLabel'), board.origRows, 2, Math.max(2, maxOrigR), function (v) {
      board.origRows = v;
      commit(true);
    }));
    origGroup.appendChild(origGrid);
    container.appendChild(origGroup);

    // 2. Outward Tiling Extensions (only on an existing board)
    if (!isDefaultMode) {
      var bounds = CBD.geo.getBoardBounds(board);
      var extGroup = document.createElement('div');
      extGroup.className = 'prop-group';
      var extHdr = document.createElement('div');
      extHdr.className = 'prop-row-between';
      var extLbl = document.createElement('span');
      extLbl.className = 'prop-label';
      extLbl.textContent = t('boardExtendTitle');
      extHdr.appendChild(extLbl);
      extGroup.appendChild(extHdr);

      var extGrid = document.createElement('div');
      extGrid.className = 'two-col';
      var remX = 25 - bounds.totalCols;
      var remY = 25 - bounds.totalRows;

      extGrid.appendChild(makeStepper(t('extLeft'), board.extLeft, 0, board.extLeft + remX, function (v) {
        board.extLeft = v;
        commit(true);
      }));
      extGrid.appendChild(makeStepper(t('extRight'), board.extRight, 0, board.extRight + remX, function (v) {
        board.extRight = v;
        commit(true);
      }));
      extGrid.appendChild(makeStepper(t('extTop'), board.extTop, 0, board.extTop + remY, function (v) {
        board.extTop = v;
        commit(true);
      }));
      extGrid.appendChild(makeStepper(t('extBottom'), board.extBottom, 0, board.extBottom + remY, function (v) {
        board.extBottom = v;
        commit(true);
      }));
      extGroup.appendChild(extGrid);

      var totalMeta = document.createElement('div');
      totalMeta.className = 'prop-subnote';
      totalMeta.textContent = t('totalGridSize', { cols: bounds.totalCols, rows: bounds.totalRows }) + ' · ' + t('boardCoordNote');
      extGroup.appendChild(totalMeta);
      container.appendChild(extGroup);
    }

    // 3. Pattern Selector (Diagonal / Vertical / Horizontal)
    var patGroup = document.createElement('div');
    patGroup.className = 'prop-group';
    var patLbl = document.createElement('div');
    patLbl.className = 'prop-label';
    patLbl.textContent = t('boardPattern');
    patGroup.appendChild(patLbl);

    var patBtns = document.createElement('div');
    patBtns.className = 'seg-control';
    [
      { id: 'diagonal', key: 'patternDiagonal' },
      { id: 'vertical', key: 'patternVertical' },
      { id: 'horizontal', key: 'patternHorizontal' }
    ].forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn' + (board.pattern === item.id ? ' active' : '');
      b.textContent = t(item.key);
      b.addEventListener('click', function () {
        board.pattern = item.id;
        commit(true);
      });
      patBtns.appendChild(b);
    });
    patGroup.appendChild(patBtns);
    container.appendChild(patGroup);

    // 4. Grayscale Tone Count (2, 3, 4) + Individual Grayscale Sliders
    var grayGroup = document.createElement('div');
    grayGroup.className = 'prop-group';
    var grayLbl = document.createElement('div');
    grayLbl.className = 'prop-label';
    grayLbl.textContent = t('boardGrayCount');
    grayGroup.appendChild(grayLbl);

    var graySeg = document.createElement('div');
    graySeg.className = 'seg-control';
    [2, 3, 4].forEach(function (cnt) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'seg-btn' + (board.grayCount === cnt ? ' active' : '');
      b.textContent = String(cnt);
      b.addEventListener('click', function () {
        board.grayCount = cnt;
        commit(true);
      });
      graySeg.appendChild(b);
    });
    grayGroup.appendChild(graySeg);

    var shadesWrap = document.createElement('div');
    shadesWrap.className = 'gray-shades-list';
    for (var gi = 0; gi < board.grayCount; gi++) {
      (function (idx) {
        var row = document.createElement('div');
        row.className = 'gray-shade-row';
        var sw = document.createElement('span');
        sw.className = 'gray-swatch';
        var val = board.grayValues[idx];
        sw.style.backgroundColor = 'rgb(' + val + ',' + val + ',' + val + ')';
        var sl = document.createElement('input');
        sl.type = 'range';
        sl.className = 'prop-range';
        sl.min = '0';
        sl.max = '255';
        sl.step = '1';
        sl.value = String(val);
        var num = document.createElement('span');
        num.className = 'mono-val gray-val-num';
        num.textContent = String(val);
        sl.addEventListener('input', function () {
          var v = parseInt(sl.value, 10);
          board.grayValues[idx] = v;
          sw.style.backgroundColor = 'rgb(' + v + ',' + v + ',' + v + ')';
          num.textContent = String(v);
          liveUpdate();
        });
        sl.addEventListener('change', function () {
          commit(false);
        });
        row.appendChild(sw);
        row.appendChild(sl);
        row.appendChild(num);
        shadesWrap.appendChild(row);
      })(gi);
    }
    grayGroup.appendChild(shadesWrap);
    container.appendChild(grayGroup);

    // 5. Fill Opacity
    container.appendChild(
      makeSliderRow(
        t('fillOpacity'),
        Math.round((board.fillOpacity != null ? board.fillOpacity : 0.35) * 100),
        0, 100, 1, '%',
        function (v) { board.fillOpacity = v / 100; liveUpdate(); },
        function () { commit(false); }
      )
    );

    // 6. Grid Line Color & Width
    var lineColorGroup = document.createElement('div');
    lineColorGroup.className = 'prop-group';
    var lcTop = document.createElement('div');
    lcTop.className = 'prop-row-between';
    var lcLbl = document.createElement('span');
    lcLbl.className = 'prop-label';
    lcLbl.textContent = t('gridLineColor');
    var lcInput = document.createElement('input');
    lcInput.type = 'color';
    lcInput.className = 'inline-color-input';
    lcInput.value = board.gridColor || '#38bdf8';
    lcInput.addEventListener('input', function () {
      board.gridColor = lcInput.value;
      liveUpdate();
    });
    lcInput.addEventListener('change', function () {
      commit(false);
    });
    lcTop.appendChild(lcLbl);
    lcTop.appendChild(lcInput);
    lineColorGroup.appendChild(lcTop);
    container.appendChild(lineColorGroup);

    container.appendChild(
      makeSliderRow(
        t('gridLineWidth'),
        board.gridWidth != null ? board.gridWidth : 1.5,
        0, 5, 0.5, 'px',
        function (v) { board.gridWidth = v; liveUpdate(); },
        function () { commit(false); }
      )
    );

    // 7. Four Base Corners Pixel Coordinates (Bottom-Left Origin) + 1-4 Checkboxes
    if (!isDefaultMode && doc) {
      var cornersGroup = document.createElement('div');
      cornersGroup.className = 'prop-group corners-card';

      var cHdr = document.createElement('div');
      cHdr.className = 'prop-row-between';
      var cTitle = document.createElement('span');
      cTitle.className = 'prop-label';
      cTitle.textContent = t('boardCornersTitle');
      cHdr.appendChild(cTitle);

      var quickBtns = document.createElement('div');
      quickBtns.className = 'corner-quick-btns';
      var btnAll = document.createElement('button');
      btnAll.type = 'button';
      btnAll.className = 'btn-tiny';
      btnAll.textContent = t('selectAllCorners');
      btnAll.addEventListener('click', function () {
        doc.checkedCorners = [true, true, true, true];
        hooks.onStateChanged(true);
      });
      var btnNone = document.createElement('button');
      btnNone.type = 'button';
      btnNone.className = 'btn-tiny';
      btnNone.textContent = t('clearCorners');
      btnNone.addEventListener('click', function () {
        doc.checkedCorners = [false, false, false, false];
        hooks.onStateChanged(true);
      });
      quickBtns.appendChild(btnAll);
      quickBtns.appendChild(btnNone);
      cHdr.appendChild(quickBtns);
      cornersGroup.appendChild(cHdr);

      var originNote = document.createElement('div');
      originNote.className = 'prop-subnote';
      originNote.textContent = t('boardCornersOriginNote');
      cornersGroup.appendChild(originNote);

      var cornerKeys = ['cornerTL', 'cornerTR', 'cornerBR', 'cornerBL'];
      for (var ci = 0; ci < 4; ci++) {
        (function (idx) {
          var row = document.createElement('div');
          row.className = 'corner-coord-row' + (doc.checkedCorners[idx] ? ' checked' : '');

          var chkLabel = document.createElement('label');
          chkLabel.className = 'corner-chk-label';
          var chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.checked = !!doc.checkedCorners[idx];
          chk.addEventListener('change', function () {
            doc.checkedCorners[idx] = chk.checked;
            hooks.onStateChanged(true);
          });
          var tag = document.createElement('span');
          tag.textContent = t(cornerKeys[idx]);
          chkLabel.appendChild(chk);
          chkLabel.appendChild(tag);
          row.appendChild(chkLabel);

          var pxPt = CBD.geo.canvasToPixel(board.corners[idx].x, board.corners[idx].y, doc.height);

          var xyBox = document.createElement('div');
          xyBox.className = 'corner-xy-inputs';

          var xInp = document.createElement('input');
          xInp.type = 'number';
          xInp.className = 'coord-num-input';
          xInp.value = String(Math.round(pxPt.x));
          xInp.title = 'X';
          xInp.addEventListener('change', function () {
            var nx = parseFloat(xInp.value);
            if (!isNaN(nx)) {
              board.corners[idx].x = nx;
              commit(true);
            }
          });

          var yInp = document.createElement('input');
          yInp.type = 'number';
          yInp.className = 'coord-num-input';
          yInp.value = String(Math.round(pxPt.y));
          yInp.title = 'Y';
          yInp.addEventListener('change', function () {
            var ny = parseFloat(yInp.value);
            if (!isNaN(ny)) {
              board.corners[idx].y = doc.height - ny;
              commit(true);
            }
          });

          xyBox.appendChild(xInp);
          xyBox.appendChild(yInp);
          row.appendChild(xyBox);
          cornersGroup.appendChild(row);
        })(ci);
      }

      var wasdNote = document.createElement('div');
      wasdNote.className = 'prop-subnote';
      wasdNote.textContent = t('wasdHelp');
      cornersGroup.appendChild(wasdNote);

      container.appendChild(cornersGroup);
    }
  }

  function formatAnchorReadout(anchor, doc) {
    if (anchor.mode === 'board') {
      return t('coordModeBoard') + ' (' + CBD.geo.formatGridNum(anchor.u) + ', ' + CBD.geo.formatGridNum(anchor.v) + ')';
    }
    var px = CBD.geo.canvasToPixel(anchor.x, anchor.y, doc ? doc.height : 0);
    return t('coordModePixel') + ' (' + Math.round(px.x) + ', ' + Math.round(px.y) + ')';
  }

  function renderLineInspector(container, doc, line, isDefaultMode) {
    var title = document.createElement('div');
    title.className = 'inspector-heading';
    title.textContent = t('lineSectionTitle');
    container.appendChild(title);

    function commit(rebuild) {
      if (!isDefaultMode && doc) CBD.store.pushHistory(doc);
      hooks.onStateChanged(rebuild !== false);
    }

    // Arrow toggles
    var arrowGroup = document.createElement('div');
    arrowGroup.className = 'prop-group two-col';

    function makeArrowChk(labelKey, prop) {
      var lbl = document.createElement('label');
      lbl.className = 'checkbox-row';
      var chk = document.createElement('input');
      chk.type = 'checkbox';
      chk.checked = !!line[prop];
      chk.addEventListener('change', function () {
        line[prop] = chk.checked;
        if (!isDefaultMode) CBD.state.toolDefaults.line[prop] = chk.checked;
        commit(false);
      });
      var sp = document.createElement('span');
      sp.textContent = t(labelKey);
      lbl.appendChild(chk);
      lbl.appendChild(sp);
      return lbl;
    }

    arrowGroup.appendChild(makeArrowChk('startArrow', 'startArrow'));
    arrowGroup.appendChild(makeArrowChk('endArrow', 'endArrow'));
    container.appendChild(arrowGroup);

    // Stroke width
    container.appendChild(
      makeSliderRow(
        t('strokeWidth'),
        line.strokeWidth || 3,
        1, 14, 1, 'px',
        function (v) {
          line.strokeWidth = v;
          if (!isDefaultMode) CBD.state.toolDefaults.line.strokeWidth = v;
          hooks.onStateChanged(false);
        },
        function () { commit(false); }
      )
    );

    if (!isDefaultMode && doc) {
      // Endpoint coordinate readout
      var epCard = document.createElement('div');
      epCard.className = 'info-card';
      var epTitle = document.createElement('div');
      epTitle.className = 'prop-label';
      epTitle.textContent = t('lineEndpointsTitle');
      epCard.appendChild(epTitle);

      var r1 = document.createElement('div');
      r1.className = 'info-kv';
      r1.innerHTML = '<span>' + t('startPoint') + '</span><span class="mono-val">' + formatAnchorReadout(line.p1, doc) + '</span>';
      var r2 = document.createElement('div');
      r2.className = 'info-kv';
      r2.innerHTML = '<span>' + t('endPoint') + '</span><span class="mono-val">' + formatAnchorReadout(line.p2, doc) + '</span>';
      epCard.appendChild(r1);
      epCard.appendChild(r2);
      container.appendChild(epCard);

      // Same-board Grid Span Card!
      if (line.p1.mode === 'board' && line.p2.mode === 'board' && line.p1.boardId === line.p2.boardId) {
        var du = line.p2.u - line.p1.u;
        var dv = line.p2.v - line.p1.v;
        var absU = CBD.geo.formatGridNum(Math.abs(du));
        var absV = CBD.geo.formatGridNum(Math.abs(dv));
        var signedU = (du > 0 ? '+' : '') + CBD.geo.formatGridNum(du);
        var signedV = (dv > 0 ? '+' : '') + CBD.geo.formatGridNum(dv);

        var spanCard = document.createElement('div');
        spanCard.className = 'info-card highlight-card';
        var sTitle = document.createElement('div');
        sTitle.className = 'prop-label';
        sTitle.textContent = t('lineSpanTitle');
        spanCard.appendChild(sTitle);

        var sh = document.createElement('div');
        sh.className = 'info-kv';
        sh.innerHTML = '<span>' + t('spanHorizontal') + '</span><strong class="mono-accent">' + absU + ' ' + t('gridUnit') + ' (ΔX: ' + signedU + ')</strong>';

        var sv = document.createElement('div');
        sv.className = 'info-kv';
        sv.innerHTML = '<span>' + t('spanVertical') + '</span><strong class="mono-accent">' + absV + ' ' + t('gridUnit') + ' (ΔY: ' + signedV + ')</strong>';

        spanCard.appendChild(sh);
        spanCard.appendChild(sv);
        container.appendChild(spanCard);
      }

      var tip = document.createElement('div');
      tip.className = 'prop-subnote';
      tip.textContent = t('lineDragTip');
      container.appendChild(tip);
    }
  }

  function renderMirrorInspector(container, doc, mirror, isDefaultMode) {
    var title = document.createElement('div');
    title.className = 'inspector-heading';
    title.textContent = t('mirrorSectionTitle');
    container.appendChild(title);

    var orient = CBD.geo.mod(mirror.orientation || 0, 4);
    var oCard = document.createElement('div');
    oCard.className = 'info-card';
    var oLabel = document.createElement('div');
    oLabel.className = 'prop-label';
    oLabel.textContent = t('mirrorOrientation');
    var oVal = document.createElement('div');
    oVal.className = 'prop-val-text';
    oVal.textContent = t('mirrorOrient' + orient);

    var rotBtn = document.createElement('button');
    rotBtn.type = 'button';
    rotBtn.className = 'btn btn-secondary btn-full';
    rotBtn.textContent = '↻ ' + t('rotateMirror90');
    rotBtn.addEventListener('click', function () {
      mirror.orientation = (orient + 1) % 4;
      if (!isDefaultMode && doc) {
        CBD.state.toolDefaults.mirror.orientation = mirror.orientation;
        CBD.store.pushHistory(doc);
      }
      hooks.onStateChanged(true);
    });
    oCard.appendChild(oLabel);
    oCard.appendChild(oVal);
    oCard.appendChild(rotBtn);
    container.appendChild(oCard);

    if (!isDefaultMode) {
      var stCard = document.createElement('div');
      stCard.className = 'info-card';
      var stLbl = document.createElement('div');
      stLbl.className = 'prop-label';
      stLbl.textContent = t('mirrorPlacement');
      var stVal = document.createElement('div');
      stVal.className = 'mono-val';
      stVal.textContent = mirror.mode === 'board'
        ? t('mirrorSnappedCell', { col: mirror.col, row: mirror.row })
        : t('mirrorUnsnapped');
      stCard.appendChild(stLbl);
      stCard.appendChild(stVal);
      container.appendChild(stCard);
    }

    if (isDefaultMode || mirror.mode === 'pixel') {
      container.appendChild(
        makeSliderRow(
          t('mirrorSize'),
          mirror.size || 56,
          20, 180, 2, 'px',
          function (v) {
            mirror.size = v;
            CBD.state.toolDefaults.mirror.size = v;
            hooks.onStateChanged(false);
          },
          function () {
            if (!isDefaultMode && doc) CBD.store.pushHistory(doc);
            hooks.onStateChanged(false);
          }
        )
      );
    }

    var tip = document.createElement('div');
    tip.className = 'prop-subnote';
    tip.textContent = t('mirrorRightClickTip');
    container.appendChild(tip);
  }

  function renderTextInspector(container, doc, textObj, isDefaultMode) {
    var title = document.createElement('div');
    title.className = 'inspector-heading';
    title.textContent = t('textSectionTitle');
    container.appendChild(title);

    if (!isDefaultMode) {
      var grp = document.createElement('div');
      grp.className = 'prop-group';
      var lbl = document.createElement('div');
      lbl.className = 'prop-label';
      lbl.textContent = t('textContent');
      var ta = document.createElement('textarea');
      ta.className = 'prop-textarea';
      ta.rows = 3;
      ta.value = textObj.text || '';
      ta.placeholder = t('textPlaceholder');
      ta.addEventListener('input', function () {
        textObj.text = ta.value;
        hooks.onStateChanged(false);
      });
      ta.addEventListener('change', function () {
        if (doc) CBD.store.pushHistory(doc);
        hooks.onStateChanged(false);
      });
      grp.appendChild(lbl);
      grp.appendChild(ta);
      container.appendChild(grp);
    }

    container.appendChild(
      makeSliderRow(
        t('fontSize'),
        textObj.fontSize || 22,
        12, 72, 1, 'px',
        function (v) {
          textObj.fontSize = v;
          CBD.state.toolDefaults.text.fontSize = v;
          hooks.onStateChanged(false);
        },
        function () {
          if (!isDefaultMode && doc) CBD.store.pushHistory(doc);
          hooks.onStateChanged(false);
        }
      )
    );

    var haloRow = document.createElement('label');
    haloRow.className = 'checkbox-row prop-group';
    var haloChk = document.createElement('input');
    haloChk.type = 'checkbox';
    haloChk.checked = textObj.halo !== false;
    haloChk.addEventListener('change', function () {
      textObj.halo = haloChk.checked;
      CBD.state.toolDefaults.text.halo = haloChk.checked;
      if (!isDefaultMode && doc) CBD.store.pushHistory(doc);
      hooks.onStateChanged(false);
    });
    var haloSp = document.createElement('span');
    haloSp.textContent = t('textHalo');
    haloRow.appendChild(haloChk);
    haloRow.appendChild(haloSp);
    container.appendChild(haloRow);

    if (!isDefaultMode && doc) {
      var posCard = document.createElement('div');
      posCard.className = 'info-card';
      posCard.innerHTML = '<div class="prop-label">' + t('textPosition') + '</div><div class="mono-val">' + formatAnchorReadout(textObj.anchor, doc) + '</div>';
      container.appendChild(posCard);

      var hint = document.createElement('div');
      hint.className = 'prop-subnote';
      hint.textContent = t('textEditHint');
      container.appendChild(hint);
    }
  }

  function renderShapeInspector(container, doc, obj, kind, isDefaultMode) {
    var title = document.createElement('div');
    title.className = 'inspector-heading';
    title.textContent = t(kind === 'pen' ? 'penSectionTitle' : (kind === 'rect' ? 'rectSectionTitle' : 'ellipseSectionTitle'));
    container.appendChild(title);

    container.appendChild(
      makeSliderRow(
        t('strokeWidth'),
        obj.strokeWidth || 3,
        1, 18, 1, 'px',
        function (v) {
          obj.strokeWidth = v;
          CBD.state.toolDefaults[kind].strokeWidth = v;
          hooks.onStateChanged(false);
        },
        function () {
          if (!isDefaultMode && doc) CBD.store.pushHistory(doc);
          hooks.onStateChanged(false);
        }
      )
    );

    if (kind === 'rect' || kind === 'ellipse') {
      container.appendChild(
        makeSliderRow(
          t('shapeFillOpacity'),
          Math.round((obj.fillOpacity || 0) * 100),
          0, 100, 5, '%',
          function (v) {
            obj.fillOpacity = v / 100;
            CBD.state.toolDefaults[kind].fillOpacity = v / 100;
            hooks.onStateChanged(false);
          },
          function () {
            if (!isDefaultMode && doc) CBD.store.pushHistory(doc);
            hooks.onStateChanged(false);
          }
        )
      );
    }
  }

  function renderInspector() {
    var body = document.getElementById('inspector-body');
    if (!body) return;
    body.innerHTML = '';

    var doc = CBD.store.getActiveDoc();
    var sel = CBD.store.getSelectedObject(doc);

    if (sel) {
      if (sel.type === 'board') renderBoardInspector(body, doc, sel, false);
      else if (sel.type === 'line') renderLineInspector(body, doc, sel, false);
      else if (sel.type === 'mirror') renderMirrorInspector(body, doc, sel, false);
      else if (sel.type === 'text') renderTextInspector(body, doc, sel, false);
      else if (sel.type === 'pen') renderShapeInspector(body, doc, sel, 'pen', false);
      else if (sel.type === 'rect') renderShapeInspector(body, doc, sel, 'rect', false);
      else if (sel.type === 'ellipse') renderShapeInspector(body, doc, sel, 'ellipse', false);

      // Delete Selected button
      var delWrap = document.createElement('div');
      delWrap.className = 'inspector-footer-actions';
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger-outline btn-full';
      delBtn.textContent = t('deleteSelected') + ' (Del)';
      delBtn.addEventListener('click', function () {
        if (doc && sel) {
          CBD.store.deleteObject(doc, sel.id);
          hooks.onStateChanged(true);
        }
      });
      delWrap.appendChild(delBtn);
      body.appendChild(delWrap);
      return;
    }

    // No object selected -> show active tool settings
    var tool = CBD.state.activeTool;
    if (tool === 'board') renderBoardInspector(body, doc, CBD.state.toolDefaults.board, true);
    else if (tool === 'line') renderLineInspector(body, doc, CBD.state.toolDefaults.line, true);
    else if (tool === 'mirror') renderMirrorInspector(body, doc, CBD.state.toolDefaults.mirror, true);
    else if (tool === 'text') renderTextInspector(body, doc, CBD.state.toolDefaults.text, true);
    else if (tool === 'pen') renderShapeInspector(body, doc, CBD.state.toolDefaults.pen, 'pen', true);
    else if (tool === 'rect') renderShapeInspector(body, doc, CBD.state.toolDefaults.rect, 'rect', true);
    else if (tool === 'ellipse') renderShapeInspector(body, doc, CBD.state.toolDefaults.ellipse, 'ellipse', true);
    else {
      var empty = document.createElement('div');
      empty.className = 'inspector-empty';
      empty.innerHTML = '<p>' + t('noSelectionHint') + '</p><p class="prop-subnote">' + t('overlapClickTip') + '</p>';
      body.appendChild(empty);
    }
  }

  /* ================= Status & Toolbar Sync ================= */
  function updateToolbarAndButtons() {
    var toolBtns = document.querySelectorAll('.tool-btn[data-tool]');
    for (var i = 0; i < toolBtns.length; i++) {
      var btn = toolBtns[i];
      btn.classList.toggle('active', btn.dataset.tool === CBD.state.activeTool);
    }

    var doc = CBD.store.getActiveDoc();
    document.getElementById('btn-undo').disabled = !CBD.store.canUndo(doc);
    document.getElementById('btn-redo').disabled = !CBD.store.canRedo(doc);
    document.getElementById('btn-export').disabled = !doc;

    var snapOn = CBD.state.snapEnabled;
    var snapDock = document.getElementById('btn-snap-toggle');
    var snapPill = document.getElementById('status-snap');
    if (snapDock) {
      snapDock.classList.toggle('active', snapOn);
      snapDock.title = (snapOn ? t('snapOn') : t('snapOff')) + ' (Alt)';
    }
    if (snapPill) {
      snapPill.classList.toggle('on', snapOn);
      snapPill.textContent = snapOn ? t('snapOn') : t('snapOff');
    }

    var emptyState = document.getElementById('empty-state');
    if (emptyState) emptyState.classList.toggle('hidden', !!doc);

    var zoomReadout = document.getElementById('btn-zoom-fit');
    if (zoomReadout) {
      zoomReadout.textContent = doc ? Math.round(doc.view.zoom * 100) + '%' : '100%';
    }
  }

  function setStageBanner(text) {
    var el = document.getElementById('stage-banner');
    if (!el) return;
    if (!text) {
      el.classList.add('hidden');
      el.textContent = '';
    } else {
      el.textContent = text;
      el.classList.remove('hidden');
    }
  }

  function updateCursorStatus(imgPt, doc) {
    var pxEl = document.getElementById('status-pixel');
    var bdEl = document.getElementById('status-board');
    if (!pxEl || !bdEl) return;
    if (!doc || !imgPt) {
      pxEl.textContent = '--';
      bdEl.classList.add('hidden');
      return;
    }
    var px = CBD.geo.canvasToPixel(imgPt.x, imgPt.y, doc.height);
    pxEl.textContent = t('cursorPixel') + ': ' + Math.round(px.x) + ', ' + Math.round(px.y);

    // Check if cursor is over any visible board
    var boards = CBD.store.getVisibleBoardsTopFirst(doc);
    var hitUv = null;
    for (var i = 0; i < boards.length; i++) {
      var b = boards[i];
      var uv = CBD.geo.imageToBoard(b, imgPt.x, imgPt.y);
      if (!uv) continue;
      var bnd = CBD.geo.getBoardBounds(b);
      if (uv.u >= bnd.uMin && uv.u <= bnd.uMax && uv.v >= bnd.vMin && uv.v <= bnd.vMax) {
        hitUv = uv;
        break;
      }
    }
    if (hitUv) {
      bdEl.textContent = t('cursorBoard') + ': ' + CBD.geo.formatGridNum(hitUv.u) + ', ' + CBD.geo.formatGridNum(hitUv.v);
      bdEl.classList.remove('hidden');
    } else {
      bdEl.classList.add('hidden');
    }
  }

  /* ================= Init Static Modal & Button Bindings ================= */
  function initStaticBindings() {
    // Confirm Modal
    document.getElementById('btn-confirm-close').addEventListener('click', closeConfirm);
    document.getElementById('btn-confirm-cancel').addEventListener('click', closeConfirm);
    document.getElementById('btn-confirm-ok').addEventListener('click', function () {
      var cb = confirmCallback;
      closeConfirm();
      if (cb) cb();
    });
    document.getElementById('confirm-modal').addEventListener('click', function (e) {
      if (e.target.id === 'confirm-modal') closeConfirm();
    });

    // Upload Modal
    document.getElementById('btn-upload').addEventListener('click', openUploadModal);
    document.getElementById('btn-empty-upload').addEventListener('click', openUploadModal);
    document.getElementById('btn-empty-training').addEventListener('click', function () {
      hooks.onLoadTrainingGround();
    });
    document.getElementById('btn-upload-close').addEventListener('click', closeUploadModal);
    document.getElementById('btn-upload-done').addEventListener('click', closeUploadModal);
    document.getElementById('upload-modal').addEventListener('click', function (e) {
      if (e.target.id === 'upload-modal') closeUploadModal();
    });

    var fileInput = document.getElementById('file-input');
    document.getElementById('btn-choose-files').addEventListener('click', function (e) {
      e.stopPropagation();
      fileInput.value = '';
      fileInput.click();
    });
    fileInput.addEventListener('change', function () {
      if (fileInput.files && fileInput.files.length > 0) {
        hooks.onUploadFiles(Array.prototype.slice.call(fileInput.files));
      }
    });

    var dz = document.getElementById('upload-dropzone');
    dz.addEventListener('dragover', function (e) {
      e.preventDefault();
      dz.classList.add('dragover');
    });
    dz.addEventListener('dragleave', function () {
      dz.classList.remove('dragover');
    });
    dz.addEventListener('drop', function (e) {
      e.preventDefault();
      dz.classList.remove('dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        hooks.onUploadFiles(Array.prototype.slice.call(e.dataTransfer.files));
      }
    });

    // Add Layer
    document.getElementById('btn-add-layer').addEventListener('click', function () {
      var doc = CBD.store.getActiveDoc();
      if (!doc) return;
      if (doc.layers.length >= CBD.store.MAX_LAYERS) {
        showToast(t('maxLayersReached'));
        return;
      }
      CBD.store.addLayer(doc);
      hooks.onStateChanged(true);
    });

    // Language Dropdown
    document.getElementById('lang-select').addEventListener('change', function (e) {
      CBD.i18n.setLang(e.target.value);
    });

    // Tool Buttons
    var toolBtns = document.querySelectorAll('.tool-btn[data-tool]');
    for (var i = 0; i < toolBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          hooks.onSelectTool(btn.dataset.tool);
        });
      })(toolBtns[i]);
    }
  }

  CBD.ui = {
    setHooks: setHooks,
    initStaticBindings: initStaticBindings,
    showToast: showToast,
    showConfirm: showConfirm,
    closeConfirm: closeConfirm,
    isConfirmModalOpen: isConfirmModalOpen,
    openUploadModal: openUploadModal,
    closeUploadModal: closeUploadModal,
    isUploadModalOpen: isUploadModalOpen,
    notifyUploadAdded: notifyUploadAdded,
    renderTabs: renderTabs,
    renderSharedPalette: renderSharedPalette,
    renderLayers: renderLayers,
    renderInspector: renderInspector,
    updateToolbarAndButtons: updateToolbarAndButtons,
    setStageBanner: setStageBanner,
    updateCursorStatus: updateCursorStatus
  };
})(window);
