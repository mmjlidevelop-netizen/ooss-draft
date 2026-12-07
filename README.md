# ooss-draft — 棋盤草稿 / Checkerboard Draft

> 純前端、免安裝的**透視棋盤疊加與圖片標註草稿工具**，專為透視解謎關卡分析、網格對齊與路線規劃打造。  
> A pure client-side, zero-dependency **perspective checkerboard overlay and image annotation draft tool**, designed for perspective puzzle analysis, grid alignment, and route planning.

- **線上使用 / Live Demo：** https://mmjlidevelop-netizen.github.io/ooss-draft/
- **語言導覽 / Language：** [繁體中文](#繁體中文) · [English](#english)

---

<a id="繁體中文"></a>
## 繁體中文

### 1. 專案用途

**棋盤草稿（Checkerboard Draft）** 是一個完全在瀏覽器本地執行的圖片標註與透視網格草稿工具。當你需要分析具有**透視視角**的畫面截圖（例如：推箱子 Sokoban、光線／鏡子反射謎題、戰棋或斜視角方格關卡、空間配置圖等）時，你可以直接在截圖上建立符合透視變形的棋盤格，並利用**定位點貼合**繪製路線箭頭、鏡子、文字與標註，最後匯出乾淨的合成 PNG 圖片。

- **100% 本地隱私保護：** 所有圖片與標註僅存於目前瀏覽器記憶體中，不會上傳至任何伺服器。重新整理頁面後將自動清除並恢復內建的「訓練場」範例。
- **支援離線直接開啟：** 採用純 HTML / CSS / Vanilla JS（無需建置工具或後端伺服器），下載本專案後可直接雙擊 `index.html`（繁中預設）或 `index-en.html`（英文預設）離線使用。

---

### 2. 核心功能

- **多圖片分頁管理**
  - 內建 **「訓練場」**（8×6 透視推箱子練習房間），開啟即可上手體驗。
  - 支援 **Ctrl+V 貼上截圖**、**拖放圖片** 或 **一次選取多張圖片**（PNG / JPG / WebP / GIF），並可勾選保持視窗開啟以連續貼上多張截圖。
  - 分頁支援單擊切換、雙擊改名、拖曳排序、滑鼠懸停預覽縮圖與解析度、右鍵刪除。
- **單應性（Homography）透視棋盤**
  - 點選原始矩形的 4 個角點（左上 → 右上 → 右下 → 左下）即可自動計算精確透視變形。
  - 原始矩形格數最小 `2×2`，可向 **左 / 右 / 上 / 下** 四個方向進行透視密鋪延伸，總格數最高可達 `25×25`。
  - 支援直接拖曳四角、邊中點、中心平移點與綠色延伸控制點；亦可搭配數字鍵 `1–4` 勾選角點並以 `WASD` 進行像素級微調（預設 `10px`、`Alt` `1px`、`Shift` `100px`），或直接輸入精確像素座標。
  - 可自訂填色圖案（**斜紋 / 直紋 / 橫紋**）、**2～4 階灰階明度**、填色透明度、格線顏色與粗細。
- **智慧定位點貼合（Snap to Grid）與動態綁定**
  - 開啟貼合時（按 `Alt` 鍵隨時切換，拖曳途中亦可即時切換），**直線**與**文字**可自動吸附至棋盤的**網格交點**或**格子中心**；**鏡子**可自動吸附並依透視變形貼合整個棋盤格。
  - 吸附至棋盤的物件會以棋盤座標記錄位置——後續調整棋盤角點時，已吸附的直線、文字與鏡子會自動跟著移動與變形。若刪除棋盤，原吸附物件會自動轉為像素座標保留，不會遺失。
- **多元標註工具與同棋盤測距**
  - 提供**選取、棋盤、平移、畫筆、直線（支援雙向箭頭）、矩形、圓形（橢圓）、文字（支援外框增強辨識與畫布雙擊編輯）、45° 反射鏡子**。
  - **直線跨格計算：** 當直線起點與終點吸附在同一張棋盤上時，右側面板會即時顯示水平與垂直跨越格數（`ΔX` / `ΔY`）。
  - **鏡子工具：** 支援 4 個反射朝向（`↗`、`↘`、`↙`、`↖`），在鏡子上按**右鍵**即可快速順時針旋轉 90°。
  - **共用調色盤：** 內建 10 種常用高對比預設色與自訂取色器。
- **圖層管理與歷史紀錄**
  - 每張圖片最多可建立 **5 個圖層**，支援顯示／隱藏、上下調整順序、雙擊改名與刪除（至少保留 1 個圖層）。
  - 同圖層內棋盤會自動繪製於標註底層，確保線條與文字清晰可見。
  - 每張圖片獨立保留最多 **80 步** 復原（`Ctrl+Z`）／重做（`Ctrl+Y`）。
- **原解析度乾淨匯出**
  - 一鍵匯出 `<分頁名稱>-draft.png`，以原始圖片解析度合成所有可見圖層，並自動隱藏選取框、控制點與貼合標記。

---

### 3. 快速上手教學

#### 步驟 1：載入圖片（或使用內建訓練場）
1. 開啟網頁後會預設載入 **「訓練場」**（內含 8×6 透視地板與內部 4×4 校準框，可直接練習）。
2. 若要處理自己的截圖，點擊上方 **「上傳圖片」**：
   - 在視窗開啟狀態下直接按 `Ctrl+V` 貼上剪貼簿截圖；或
   - 將圖片檔案拖放至虛線區域，或點擊 **「選擇圖片檔案」** 一次匯入多張。
   - 若要連續貼上多張截圖，可勾選 **「加入後保持此視窗開啟」**。

#### 步驟 2：建立並對齊透視棋盤
1. 按快捷鍵 `B`（或點擊左側 **「棋盤」** 工具），可在右側面板先設定原始矩形格數（預設 `4×4`）。
2. 依畫布上方提示，依序點擊目標區域的 4 個角點：
   - **1 左上 → 2 右上 → 3 右下 → 4 左下**（點錯可按 `Backspace` 撤回上一點，或按 `Esc` 取消）。
3. 放完第 4 點後會自動切回 **選取（`V`）** 工具，你可以：
   - **拖曳校正：** 拖曳四角圓點 `1–4`、四邊菱形中點或中央移動點對齊地面格線。
   - **鍵盤精細微調：** 按數字鍵 `1`～`4`（支援小鍵盤）勾選要微調的角點（圓點變為琥珀色），再用 `W / A / S / D` 微調位置（預設 `10px`、按住 `Alt` `1px`、按住 `Shift` `100px`）。
   - **向外延伸密鋪：** 拖曳棋盤外側的綠色 `↔` / `↕` 控制點，或在右側面板調整 **向左 / 向右 / 向上 / 向下** 延伸格數，將棋盤擴展至整個畫面（總計最多 `25×25`）。
   - **調整外觀：** 在右側面板切換斜紋／直紋／橫紋、灰階數量（2～4）、透明度與格線樣式，讓背景圖案與格線都清楚易讀。

#### 步驟 3：繪製路線、鏡子與文字標註
1. **畫箭頭與測量格數（`L`）：** 拖曳繪製直線；在開啟「貼合定位點」時會自動吸附至棋盤交點或格心。選取直線後可在右側開關起點／終點箭頭，並查看**同棋盤跨越格數**；也可單獨拖曳任一端點修改位置。
2. **放置鏡子（`M`）：** 移動游標至棋盤格內點擊即可依透視貼合放置鏡子；在鏡子上按**右鍵**可順時針旋轉 90°。
3. **加入文字（`T`）：** 點擊畫布即可直接輸入文字（`Enter` 確認、`Shift+Enter` 換行、`Esc` 取消）；雙擊已有文字可重新編輯。
4. **自由標記（`P` / `R` / `C`）：** 使用畫筆、矩形、圓形（橢圓）圈選重點區域，右側可調整線條粗細與內部填色透明度。
5. **重疊物件選取：** 若多個物件重疊，使用選取工具（`V`）在同一點**連續點擊**即可輪流切換選取。

#### 步驟 4：管理圖層與匯出成品
1. 在右側下方 **「圖層」** 面板可點擊 **「+ 新增圖層」**（最多 5 層），將棋盤底圖、不同解題方案或輔助線分開管理，隨時點眼睛圖示切換顯示／隱藏。
2. 完成後點擊右上角 **「匯出合成圖」**，即可下載原始解析度的 PNG 合成圖。

---

### 4. 工具與快捷鍵一覽

#### 工具列快捷鍵

| 快捷鍵 | 工具 | 說明 |
| :---: | :--- | :--- |
| `V` | 選取 | 選取、拖曳物件與控制點；同點連點可輪流選取重疊物件 |
| `B` | 棋盤 | 依序點擊 4 角放置透視棋盤（放置中 `Backspace` 撤回角點） |
| `H` | 平移 | 拖曳平移畫布視角 |
| `P` | 畫筆 | 自由手繪線條 |
| `L` | 直線 | 繪製直線／箭頭，支援網格貼合與同棋盤跨格計算 |
| `R` | 矩形 | 繪製矩形外框或半透明色塊 |
| `C` | 圓形（橢圓） | 繪製圓形或橢圓標記 |
| `T` | 文字 | 放置可貼合網格的文字標註（雙擊可再次編輯） |
| `M` | 鏡子 | 放置 45° 反射鏡子（貼合棋盤格透視；右鍵順時針轉 90°） |

#### 常用操作與視窗快捷鍵

| 操作 / 快捷鍵 | 功能 |
| :--- | :--- |
| `Alt`（輕按） | 切換「貼合定位點」開／關（拖曳直線、文字、鏡子途中亦可即時切換） |
| `空白鍵 + 拖曳` / `滑鼠中鍵拖曳` | 暫時平移畫布 |
| `滑鼠滾輪` | 以游標位置為中心縮放畫布（10% ～ 1600%） |
| `Ctrl + 0`（Mac：`Cmd + 0`） | 圖片適配視窗大小 |
| `Ctrl + Z` | 復原（最多 80 步） |
| `Ctrl + Y` 或 `Ctrl + Shift + Z` | 重做 |
| `1`～`4`（含小鍵盤） | 選取棋盤時，切換勾選對應角點（1 左上、2 右上、3 右下、4 左下） |
| `W / A / S / D` | 移動已勾選的棋盤角點：預設 `10px`・`Alt` `1px`・`Shift` `100px` |
| `Delete` 或 `Backspace` | 刪除目前選取的物件 |
| `Esc` | 取消棋盤放置／繪製、取消選取物件、關閉彈窗 |

#### 座標系統說明
- **圖片像素座標：** 原點位於圖片**左下角**，向右為 `+X`，向上為 `+Y`（顯示於左下角狀態列與棋盤四角數值）。
- **棋盤格座標：** 原點 `(0, 0)` 位於原始矩形**左上角**，向右為 `+X`，向上為 `+Y`（向下延伸為負值）。

---

### 5. 專案結構

```text
ooss-draft/
├── index.html             # 主入口頁面（預設繁體中文）
├── index-zh-Hant.html     # 繁體中文入口頁面
├── index-en.html          # 英文入口頁面
├── css/
│   └── style.css          # 介面樣式表
└── js/
    ├── i18n.js            # 多語系核心切換引擎
    ├── i18n-zh-Hant.js    # 繁體中文語系字串
    ├── i18n-en.js         # 英文語系字串
    ├── geometry.js        # 3×3 單應性矩陣（Homography）、透視轉換、貼合與幾何運算
    ├── training-ground.js # 離線生成的 8×6 透視推箱子訓練場範例
    ├── state.js           # 多分頁狀態、圖層與 80 步復原／重做管理
    ├── renderer.js        # Canvas 視窗繪製、控制點疊層與乾淨 PNG 匯出
    ├── ui.js              # 分頁列、右側屬性面板、圖層列表與彈窗控制
    └── app.js             # 滑鼠／觸控／鍵盤事件處理與主程式初始化
```

---
---

<a id="english"></a>
## English

### 1. Overview & Purpose

**Checkerboard Draft (`ooss-draft`)** is a lightweight, client-side **perspective checkerboard overlay and image annotation tool** built for analyzing screenshots with perspective distortion — such as Sokoban / crate-pushing puzzles, laser & mirror reflection puzzles, tactical/isometric grid maps, and spatial layout drafts. You can calibrate a perspective-accurate checkerboard directly onto any screenshot, snap arrows, mirrors, and labels onto the grid, organize ideas across layers, and export a clean full-resolution PNG.

- **100% Local & Private:** Images remain strictly in your browser's memory and are never uploaded to any server. Refreshing the page clears added images and restores the built-in **Training Ground**.
- **Works Completely Offline:** Built with vanilla HTML, CSS, and JavaScript (no build step, bundler, or backend required). You can use the hosted page or download the repository and open `index-en.html` (or `index.html`) directly via `file://`.

---

### 2. Key Features

- **Multi-Tab Image Workspace**
  - Launches with a procedurally generated **Training Ground** (an 8×6 perspective Sokoban puzzle room with a 4×4 calibration inlay).
  - Add images via **`Ctrl+V` clipboard paste**, **drag-and-drop**, or **multi-file selection** (`PNG / JPG / WebP / GIF`), with an option to keep the upload dialog open for rapid multi-screenshot pasting.
  - Tabs support click to switch, double-click to rename, drag-and-drop reordering, hover thumbnail/dimension preview, and right-click to delete.
- **Homography-Based Perspective Checkerboard**
  - Define a base rectangle by clicking 4 corners (Top-Left → Top-Right → Bottom-Right → Bottom-Left) to compute an exact 3×3 perspective homography.
  - Base grid starts at a minimum of `2×2` and can be tiled outward in all four directions (**Left / Right / Top / Bottom**) up to a total size of **`25×25` cells**.
  - Adjust boards by dragging the 4 numbered corner handles (`1–4`), 4 edge-midpoint handles, center move handle, or green outward-tiling handles.
  - Fine-tune selected corners with keys **`1–4`** (including Numpad) + **`WASD`** (`10px` default, `Alt` = `1px`, `Shift` = `100px`), or type exact pixel coordinates directly.
  - Customize fill pattern (**Diagonal / Vertical / Horizontal**), **2–4 grayscale tones** (`0–255`), fill opacity, grid line color, and grid line width.
- **Smart Grid Snapping & Dynamic Anchor Binding**
  - Toggle **Snap to Grid** anytime with **`Alt`** (even mid-drag). **Lines** and **Text** snap to grid intersections (vertices) and cell centers; **Mirrors** snap directly into perspective grid cells and deform with the board.
  - Snapped objects store board-space coordinates, so adjusting the checkerboard automatically updates all anchored lines, text, and mirrors. Deleting a board bakes anchored objects cleanly into pixel coordinates so nothing is lost.
- **Rich Annotation Tools & Grid Span Measurement**
  - Tools: **Select**, **Checkerboard**, **Pan**, **Pen**, **Line** (with optional start/end arrowheads), **Rectangle**, **Circle (Ellipse)**, **Text** (inline editing & optional contrast halo), and **45° Mirror**.
  - **Same-Board Grid Span:** When both endpoints of a line snap to the same checkerboard, the Inspector automatically calculates the horizontal and vertical grid span (`ΔX`, `ΔY`).
  - **Mirror Tool:** Right-triangle reflective mirrors supporting 4 orientations (`↗`, `↘`, `↙`, `↖`). **Right-click** any existing mirror to rotate it 90° clockwise.
  - **Shared Color Palette:** 10 high-contrast presets plus a custom color picker.
- **Layers & Undo History**
  - Up to **5 layers** per image tab with visibility toggles, up/down reordering, double-click renaming, and deletion (at least 1 layer is always kept).
  - Within each layer, checkerboards render beneath annotations so paths and labels stay readable.
  - Independent **80-step Undo (`Ctrl+Z`) / Redo (`Ctrl+Y`)** history per image tab.
- **Clean Full-Resolution PNG Export**
  - Exports `<tab-name>-draft.png` at the original image resolution, rendering all visible layers while automatically omitting handles, selection boxes, snap indicators, and hidden layers.

---

### 3. Quick Start Guide

#### Step 1: Load an Image (or Practice in the Training Ground)
1. Open the app ([Live Demo](https://mmjlidevelop-netizen.github.io/ooss-draft/index-en.html)) — the built-in **Training Ground** loads automatically so you can try every tool right away.
2. To work on your own screenshots, click **Upload Image**:
   - Press `Ctrl+V` while the upload modal is open to paste directly from your clipboard, or
   - Drag and drop image files into the dropzone, or click **Choose Image Files** to add multiple images at once.
   - Check **Keep dialog open after adding** when pasting a sequence of screenshots.

#### Step 2: Place & Calibrate a Perspective Checkerboard
1. Press `B` (or click **Checkerboard** in the left dock) and optionally set the base grid size in the right Inspector (default `4×4`).
2. Follow the top banner and click the 4 corners of a known rectangle on your image in order:
   - **1 Top-Left → 2 Top-Right → 3 Bottom-Right → 4 Bottom-Left** (`Backspace` undoes the last corner; `Esc` cancels).
3. The app automatically switches to **Select (`V`)** so you can refine the alignment:
   - **Drag handles:** Move corners (`1–4`), edge midpoints, or the center handle.
   - **Keyboard micro-nudging:** Press `1`–`4` (or Numpad `1`–`4`) to select specific corners (highlighted in amber), then press `W / A / S / D` to nudge (`10px` default, `Alt` = `1px`, `Shift` = `100px`).
   - **Extend outward:** Drag the green `↔` / `↕` handles outside the board or use the Inspector steppers to tile outward up to `25×25` total cells.
   - **Style the grid:** Adjust pattern, grayscale tones, fill opacity, and grid line color/width in the Inspector.

#### Step 3: Annotate, Measure & Place Mirrors
1. **Lines & Grid Span (`L`):** Drag to draw lines/arrows. With Snap enabled, endpoints lock onto grid vertices or cell centers and the Inspector shows exact horizontal/vertical cell spans (`ΔX`, `ΔY`). Drag either endpoint handle to readjust.
2. **Mirrors (`M`):** Hover over a board cell and click to place a perspective-fitted mirror. **Right-click** any mirror (in `V` or `M` mode) to rotate 90° clockwise.
3. **Text (`T`):** Click to type directly on the canvas (`Enter` to save, `Shift+Enter` for a new line, `Esc` to cancel). Double-click existing text to edit inline.
4. **Freehand & Shapes (`P` / `R` / `C`):** Draw strokes, rectangles, or ellipses with customizable stroke width and fill opacity.
5. **Selecting overlapping items:** In Select mode (`V`), click repeatedly at the exact same spot to cycle through overlapping objects.

#### Step 4: Organize Layers & Export
1. Use the **Layers** panel (bottom right) to add up to 5 layers, toggle visibility, reorder layers, or double-click to rename.
2. Click **Export PNG** in the top bar to download a clean, full-resolution composite PNG.

---

### 4. Tools & Keyboard Shortcuts

#### Tool Hotkeys

| Key | Tool | Description |
| :---: | :--- | :--- |
| `V` | Select | Select and move objects/handles; click repeatedly at the same spot to cycle overlapping items |
| `B` | Checkerboard | Click 4 corners to place a perspective checkerboard (`Backspace` undoes last corner) |
| `H` | Pan | Drag to pan around the canvas |
| `P` | Pen | Freehand stroke annotation |
| `L` | Line | Straight line / arrows with grid snapping & same-board span calculation |
| `R` | Rectangle | Box outline or translucent highlight |
| `C` | Circle (Ellipse) | Circle or ellipse annotation |
| `T` | Text | Grid-snappable text label (double-click to edit inline) |
| `M` | Mirror | 45° reflective mirror (snaps to board cells; right-click to rotate 90° CW) |

#### Navigation & Editing Shortcuts

| Action / Shortcut | Function |
| :--- | :--- |
| `Alt` (tap) | Toggle Snap to Grid ON/OFF (also works mid-drag for Line, Text, and Mirror) |
| `Space + Drag` / `Middle Mouse Drag` | Temporarily pan the canvas |
| `Mouse Wheel` | Zoom centered on cursor (`10%` – `1600%`) |
| `Ctrl + 0` (`Cmd + 0`) | Fit image to window |
| `Ctrl + Z` | Undo (up to 80 steps) |
| `Ctrl + Y` / `Ctrl + Shift + Z` | Redo |
| `1`–`4` (or Numpad `1`–`4`) | Toggle corner checkboxes `1–4` when a checkerboard is selected |
| `W / A / S / D` | Nudge checked checkerboard corners: `10px` default · `Alt` `1px` · `Shift` `100px` |
| `Delete` / `Backspace` | Delete selected object |
| `Esc` | Cancel board placement / active drawing, deselect object, or close dialog |

#### Coordinate Conventions
- **Image Pixel Coordinates:** Origin at the **bottom-left** of the image (`+X` right, `+Y` up), shown in the bottom status bar and corner inputs.
- **Board Grid Coordinates:** Origin `(0, 0)` at the **top-left** of the base rectangle (`+X` right, `+Y` up; rows below the top edge have negative `Y`).

---

### 5. Project Structure

```text
ooss-draft/
├── index.html             # Default entry page (Traditional Chinese)
├── index-zh-Hant.html     # Traditional Chinese entry page
├── index-en.html          # English entry page
├── css/
│   └── style.css          # Application styling
└── js/
    ├── i18n.js            # Runtime localization manager
    ├── i18n-zh-Hant.js    # Traditional Chinese strings
    ├── i18n-en.js         # English strings
    ├── geometry.js        # 3×3 homography, perspective mapping, snapping & hit-testing math
    ├── training-ground.js # Offline procedural 8×6 Sokoban Training Ground generator
    ├── state.js           # Document tabs, layers & 80-step undo/redo store
    ├── renderer.js        # Canvas viewport rendering, overlays & clean PNG export
    ├── ui.js              # Tabs, inspector, layers panel & modals
    └── app.js             # Pointer/keyboard interaction controller & app bootstrap
```
