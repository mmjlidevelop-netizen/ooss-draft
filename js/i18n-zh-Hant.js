(function (global) {
  'use strict';
  global.CBD_LOCALES = global.CBD_LOCALES || {};
  global.CBD_LOCALES['zh-Hant'] = {
    langName: '繁中',
    appTitle: '棋盤草稿',
    appFullTitle: '棋盤草稿 / Checkerboard Draft',
    trainingGround: '訓練場',

    // Top bar
    uploadImage: '上傳圖片',
    exportPng: '匯出合成圖',
    undo: '復原 (Ctrl+Z)',
    redo: '重做 (Ctrl+Y)',
    fitView: '適配視窗 (Ctrl+0)',
    langSelectLabel: '語言',
    tabTooltip: '單擊切換・雙擊改名・右鍵刪除・拖曳排序',
    restoreTrainingGround: '恢復訓練場範例',
    emptyCanvasTitle: '尚未開啟任何圖片',
    emptyCanvasDesc: '請點擊上方「上傳圖片」貼上或選擇截圖，或載入內建「訓練場」範例。',

    // Tools
    toolSelect: '選取',
    toolBoard: '棋盤',
    toolPan: '平移',
    toolPen: '畫筆',
    toolLine: '直線',
    toolRect: '矩形',
    toolEllipse: '圓形（橢圓）',
    toolText: '文字',
    toolMirror: '鏡子',

    // Snap & Status
    snapOn: '貼合定位點：開',
    snapOff: '貼合定位點：關',
    snapHintShort: 'Alt 開關貼合',
    cursorPixel: '像素',
    cursorBoard: '棋盤',
    zoomReset: '重設縮放',
    zoomIn: '放大',
    zoomOut: '縮小',
    layerHiddenWarn: '目前圖層已隱藏，請先顯示或切換圖層',

    // Hints
    boardPlaceStep1: '棋盤放置 (1/4)：請點擊原始矩形【左上角】・Esc 取消',
    boardPlaceStep2: '棋盤放置 (2/4)：請點擊原始矩形【右上角】・Backspace 撤回・Esc 取消',
    boardPlaceStep3: '棋盤放置 (3/4)：請點擊原始矩形【右下角】・Backspace 撤回・Esc 取消',
    boardPlaceStep4: '棋盤放置 (4/4)：請點擊原始矩形【左下角】・Backspace 撤回・Esc 取消',
    dragSnapTip: '拖曳中按一下 Alt 可切換「貼合定位點」',
    mirrorRightClickTip: '在鏡子上按右鍵可順時針旋轉 90°',
    overlapClickTip: '重疊物件可在同一點連續點擊輪流選取',

    // Upload Modal
    uploadModalTitle: '上傳圖片',
    uploadModalPrivacy: '圖片僅留在目前瀏覽器記憶體中，不會上傳至任何伺服器。重新整理頁面後將會清除並恢復內建「訓練場」範例。',
    uploadDropTitle: '在此按 Ctrl+V 貼上截圖，或拖放圖片至此',
    uploadDropSub: '可一次選取多張圖片（PNG / JPG / WebP / GIF）',
    uploadChooseFiles: '選擇圖片檔案',
    uploadStayOpen: '加入後保持此視窗開啟（方便連續貼上多張）',
    uploadAddedCount: '已加入 {count} 張圖片',
    uploadClipboardEmpty: '剪貼簿中沒有偵測到圖片',
    close: '關閉',
    cancel: '取消',
    confirm: '確定',
    deleteLabel: '刪除',

    // Confirmations
    confirmDeleteTabTitle: '刪除圖片分頁',
    confirmDeleteTabMsg: '確定要刪除分頁「{name}」及其所有標註與圖層嗎？此動作無法復原。',
    confirmDeleteLayerTitle: '刪除圖層',
    confirmDeleteLayerMsg: '確定要刪除圖層「{name}」嗎？此圖層上的物件將一併移除（可用 Ctrl+Z 復原）。',
    cannotDeleteLastLayer: '至少需保留 1 個圖層，無法刪除。',
    maxLayersReached: '最多只能建立 5 個圖層。',

    // Right Inspector - General
    inspectorTitle: '屬性與設定',
    colorPaletteTitle: '共用顏色',
    customColor: '自訂顏色',
    noSelectionHint: '選取畫布上的物件以檢視或編輯屬性，或選擇左側工具開始繪製。',
    deleteSelected: '刪除選取物件',

    // Board Inspector
    boardSectionTitle: '透視棋盤設定',
    boardOrigSize: '原始矩形格數（最小 2）',
    colsLabel: '寬（欄）',
    rowsLabel: '高（列）',
    boardExtendTitle: '向外密鋪延伸（總計最多 25×25）',
    extLeft: '向左',
    extRight: '向右',
    extTop: '向上',
    extBottom: '向下',
    totalGridSize: '目前總格數：{cols} × {rows}',
    boardPattern: '填色圖案',
    patternDiagonal: '斜紋',
    patternVertical: '直紋',
    patternHorizontal: '橫紋',
    boardGrayCount: '灰階數量',
    grayShades: '灰階明度',
    fillOpacity: '填色透明度',
    gridLineColor: '格線顏色',
    gridLineWidth: '格線粗細',
    boardCornersTitle: '原始矩形四角像素座標',
    boardCornersOriginNote: '原點：圖片左下 (右 +X，上 +Y)',
    cornerTL: '1 左上',
    cornerTR: '2 右上',
    cornerBR: '3 右下',
    cornerBL: '4 左下',
    selectAllCorners: '全選',
    clearCorners: '取消',
    wasdHelp: '按數字鍵 1–4（含小鍵盤）勾選角點，再用 WASD 平移：預設 10px・Alt 1px・Shift 100px',
    boardCoordNote: '棋盤座標原點：原始矩形左上 (右 +X，上 +Y)',

    // Line Inspector
    lineSectionTitle: '直線設定',
    startArrow: '起點箭頭',
    endArrow: '終點箭頭',
    strokeWidth: '線條粗細',
    lineEndpointsTitle: '端點座標',
    startPoint: '起點',
    endPoint: '終點',
    coordModeBoard: '棋盤座標',
    coordModePixel: '像素座標',
    lineSpanTitle: '同棋盤跨越格數',
    spanHorizontal: '水平跨越',
    spanVertical: '垂直跨越',
    gridUnit: '格',
    lineDragTip: '可用滑鼠單獨拖曳起點或終點；拖曳時按一下 Alt 開關貼合。',

    // Shape / Pen Inspector
    penSectionTitle: '畫筆設定',
    rectSectionTitle: '矩形設定',
    ellipseSectionTitle: '圓形（橢圓）設定',
    shapeFillOpacity: '內部填色透明度',

    // Text Inspector
    textSectionTitle: '文字設定',
    textContent: '文字內容',
    fontSize: '字體大小',
    textHalo: '文字外框增強辨識',
    textPlaceholder: '輸入文字...',
    textPosition: '定位方式',
    textEditHint: '雙擊畫布上的文字可直接編輯。',

    // Mirror Inspector
    mirrorSectionTitle: '鏡子設定',
    mirrorOrientation: '鏡面方向',
    rotateMirror90: '順時針轉 90°',
    mirrorSize: '未吸附尺寸 (px)',
    mirrorPlacement: '定位狀態',
    mirrorSnappedCell: '已吸附至棋盤格 ({col}, {row})',
    mirrorUnsnapped: '像素座標（未吸附）',
    mirrorOrient0: '鏡面朝右上 ↗（直角在左下）',
    mirrorOrient1: '鏡面朝右下 ↘（直角在左上）',
    mirrorOrient2: '鏡面朝左下 ↙（直角在右上）',
    mirrorOrient3: '鏡面朝左上 ↖（直角在右下）',

    // Layers Panel
    layersTitle: '圖層',
    addLayer: '新增圖層',
    layerDefaultName: '圖層 {n}',
    layerMoveUp: '上移圖層',
    layerMoveDown: '下移圖層',
    layerToggleVis: '顯示 / 隱藏圖層',
    layerDelete: '刪除圖層',
    layerRenameHint: '雙擊圖層名稱可改名',

    // Export / Toasts
    exportSuccess: '已匯出合成圖：{filename}',
    exportNoImage: '目前沒有可匯出的圖片',
    trainingGroundSubtitle: '推箱子透視練習場',
    boardInvalidQuad: '四個角點無法構成有效四邊形，請重新點選',
    objectCount: '{count} 個物件',
    shortcutsSummary: '空白鍵平移・滾輪縮放・Ctrl+0 適配・Esc 取消・Del 刪除'
  };
})(window);
