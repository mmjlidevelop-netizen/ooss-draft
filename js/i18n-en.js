(function (global) {
  'use strict';
  global.CBD_LOCALES = global.CBD_LOCALES || {};
  global.CBD_LOCALES['en'] = {
    langName: 'Eng',
    appTitle: 'Checkerboard Draft',
    appFullTitle: 'Checkerboard Draft / 棋盤草稿',
    trainingGround: 'Training Ground',

    // Top bar
    uploadImage: 'Upload Image',
    exportPng: 'Export PNG',
    undo: 'Undo (Ctrl+Z)',
    redo: 'Redo (Ctrl+Y)',
    fitView: 'Fit to Window (Ctrl+0)',
    langSelectLabel: 'Language',
    tabTooltip: 'Click: switch · Double-click: rename · Right-click: delete · Drag: reorder',
    restoreTrainingGround: 'Load Training Ground',
    emptyCanvasTitle: 'No Image Open',
    emptyCanvasDesc: 'Click "Upload Image" above to paste or select screenshots, or load the built-in Training Ground.',

    // Tools
    toolSelect: 'Select',
    toolBoard: 'Checkerboard',
    toolPan: 'Pan',
    toolPen: 'Pen',
    toolLine: 'Line',
    toolRect: 'Rectangle',
    toolEllipse: 'Circle (Ellipse)',
    toolText: 'Text',
    toolMirror: 'Mirror',

    // Snap & Status
    snapOn: 'Snap to Grid: ON',
    snapOff: 'Snap to Grid: OFF',
    snapHintShort: 'Alt: toggle snap',
    cursorPixel: 'Pixel',
    cursorBoard: 'Board',
    zoomReset: 'Reset Zoom',
    zoomIn: 'Zoom In',
    zoomOut: 'Zoom Out',
    layerHiddenWarn: 'Active layer is hidden. Show it or select another layer.',

    // Hints
    boardPlaceStep1: 'Place Board (1/4): Click Top-Left corner of base rectangle · Esc to cancel',
    boardPlaceStep2: 'Place Board (2/4): Click Top-Right corner · Backspace to undo · Esc to cancel',
    boardPlaceStep3: 'Place Board (3/4): Click Bottom-Right corner · Backspace to undo · Esc to cancel',
    boardPlaceStep4: 'Place Board (4/4): Click Bottom-Left corner · Backspace to undo · Esc to cancel',
    dragSnapTip: 'Tap Alt while dragging to toggle Snap to Grid Points',
    mirrorRightClickTip: 'Right-click an existing mirror to rotate 90° clockwise',
    overlapClickTip: 'Click repeatedly at the same spot to cycle overlapping objects',

    // Upload Modal
    uploadModalTitle: 'Upload Image',
    uploadModalPrivacy: 'Images stay strictly in this browser and are never uploaded. Refreshing clears added images and restores the built-in Training Ground.',
    uploadDropTitle: 'Press Ctrl+V here to paste a screenshot, or drop files',
    uploadDropSub: 'You can select multiple images at once (PNG / JPG / WebP / GIF)',
    uploadChooseFiles: 'Choose Image Files',
    uploadStayOpen: 'Keep dialog open after adding (for pasting multiple screenshots)',
    uploadAddedCount: 'Added {count} image(s)',
    uploadClipboardEmpty: 'No image found in clipboard',
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    deleteLabel: 'Delete',

    // Confirmations
    confirmDeleteTabTitle: 'Delete Image Tab',
    confirmDeleteTabMsg: 'Delete tab "{name}" and all its annotations and layers? This cannot be undone.',
    confirmDeleteLayerTitle: 'Delete Layer',
    confirmDeleteLayerMsg: 'Delete layer "{name}"? All items on this layer will be removed (can be undone with Ctrl+Z).',
    cannotDeleteLastLayer: 'Cannot delete the last remaining layer.',
    maxLayersReached: 'You can have at most 5 layers.',

    // Right Inspector - General
    inspectorTitle: 'Inspector',
    colorPaletteTitle: 'Shared Colors',
    customColor: 'Custom Color',
    noSelectionHint: 'Select an object on the canvas to inspect or edit properties, or pick a tool on the left.',
    deleteSelected: 'Delete Selected',

    // Board Inspector
    boardSectionTitle: 'Perspective Checkerboard',
    boardOrigSize: 'Base Rectangle Grid (min 2)',
    colsLabel: 'Cols (W)',
    rowsLabel: 'Rows (H)',
    boardExtendTitle: 'Outward Tiling (max 25×25 total)',
    extLeft: 'Left',
    extRight: 'Right',
    extTop: 'Top',
    extBottom: 'Bottom',
    totalGridSize: 'Total Grid: {cols} × {rows}',
    boardPattern: 'Fill Pattern',
    patternDiagonal: 'Diagonal',
    patternVertical: 'Vertical',
    patternHorizontal: 'Horizontal',
    boardGrayCount: 'Grayscale Tones',
    grayShades: 'Grayscale Levels',
    fillOpacity: 'Fill Opacity',
    gridLineColor: 'Grid Line Color',
    gridLineWidth: 'Grid Line Width',
    boardCornersTitle: 'Base Corners Pixel Coords',
    boardCornersOriginNote: 'Origin: Image Bottom-Left (+X right, +Y up)',
    cornerTL: '1 Top-Left',
    cornerTR: '2 Top-Right',
    cornerBR: '3 Bottom-Right',
    cornerBL: '4 Bottom-Left',
    selectAllCorners: 'All',
    clearCorners: 'None',
    wasdHelp: 'Keys 1–4 (or Numpad) toggle corners, WASD nudges them: 10px · Alt 1px · Shift 100px',
    boardCoordNote: 'Board origin: Base Top-Left (+X right, +Y up)',

    // Line Inspector
    lineSectionTitle: 'Line Properties',
    startArrow: 'Start Arrow',
    endArrow: 'End Arrow',
    strokeWidth: 'Stroke Width',
    lineEndpointsTitle: 'Endpoints',
    startPoint: 'Start',
    endPoint: 'End',
    coordModeBoard: 'Board',
    coordModePixel: 'Pixel',
    lineSpanTitle: 'Same-Board Grid Span',
    spanHorizontal: 'Horizontal',
    spanVertical: 'Vertical',
    gridUnit: 'cells',
    lineDragTip: 'Drag either endpoint individually; tap Alt while dragging to toggle snap.',

    // Shape / Pen Inspector
    penSectionTitle: 'Pen Properties',
    rectSectionTitle: 'Rectangle Properties',
    ellipseSectionTitle: 'Circle (Ellipse) Properties',
    shapeFillOpacity: 'Fill Opacity',

    // Text Inspector
    textSectionTitle: 'Text Properties',
    textContent: 'Text Content',
    fontSize: 'Font Size',
    textHalo: 'Contrast Halo',
    textPlaceholder: 'Type text...',
    textPosition: 'Anchor Mode',
    textEditHint: 'Double-click text on the canvas to edit inline.',

    // Mirror Inspector
    mirrorSectionTitle: 'Mirror Properties',
    mirrorOrientation: 'Mirror Facing',
    rotateMirror90: 'Rotate 90° CW',
    mirrorSize: 'Unsnapped Size (px)',
    mirrorPlacement: 'Anchor Status',
    mirrorSnappedCell: 'Snapped to cell ({col}, {row})',
    mirrorUnsnapped: 'Pixel Coords (unsnapped)',
    mirrorOrient0: 'Faces Up-Right ↗ (right angle BL)',
    mirrorOrient1: 'Faces Down-Right ↘ (right angle TL)',
    mirrorOrient2: 'Faces Down-Left ↙ (right angle TR)',
    mirrorOrient3: 'Faces Up-Left ↖ (right angle BR)',

    // Layers Panel
    layersTitle: 'Layers',
    addLayer: 'Add Layer',
    layerDefaultName: 'Layer {n}',
    layerMoveUp: 'Move Layer Up',
    layerMoveDown: 'Move Layer Down',
    layerToggleVis: 'Show / Hide Layer',
    layerDelete: 'Delete Layer',
    layerRenameHint: 'Double-click layer name to rename',

    // Export / Toasts
    exportSuccess: 'Exported composite PNG: {filename}',
    exportNoImage: 'No active image to export',
    trainingGroundSubtitle: 'Sokoban Perspective Training Ground',
    boardInvalidQuad: 'Selected 4 corners do not form a valid quad. Please try again.',
    objectCount: '{count} items',
    shortcutsSummary: 'Space: Pan · Wheel: Zoom · Ctrl+0: Fit · Esc: Cancel · Del: Delete'
  };
})(window);
