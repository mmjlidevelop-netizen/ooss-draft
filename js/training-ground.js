(function (global) {
  'use strict';
  var CBD = (global.CBD = global.CBD || {});

  /**
   * Generates the built-in "訓練場 / Training Ground" perspective Sokoban-style
   * puzzle room on an offscreen canvas so it works completely offline over file://
   * without ever tainting the export canvas.
   */
  function generateTrainingGround() {
    var W = 1200;
    var H = 760;
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');

    // Background studio slate gradient
    var bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#1e2433');
    bgGrad.addColorStop(0.5, '#171c28');
    bgGrad.addColorStop(1, '#11151f');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle ambient vignette
    var radGrad = ctx.createRadialGradient(W * 0.5, H * 0.52, 80, W * 0.5, H * 0.52, 650);
    radGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    radGrad.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = radGrad;
    ctx.fillRect(0, 0, W, H);

    // Perspective floor quad: 8 cols x 6 rows
    var COLS = 8;
    var ROWS = 6;
    var floorCorners = [
      { x: 280, y: 185 }, // TL
      { x: 920, y: 185 }, // TR
      { x: 1065, y: 635 }, // BR
      { x: 135, y: 635 }  // BL
    ];

    var Hmat = CBD.geo.computeHomography(floorCorners);
    function pt(c, r, elev) {
      var p = CBD.geo.unitToImage(Hmat, c / COLS, r / ROWS);
      // Perspective vertical scaling for elevation (walls & crates)
      var depthScale = 0.68 + 0.44 * (r / ROWS);
      return { x: p.x, y: p.y - (elev || 0) * depthScale };
    }

    // Draw raised back/side stone perimeter walls behind the floor
    function drawPoly(pts, fill, stroke, lw) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw || 1.5;
        ctx.stroke();
      }
    }

    // Floor base shadow
    drawPoly(
      [
        { x: floorCorners[0].x - 14, y: floorCorners[0].y + 8 },
        { x: floorCorners[1].x + 14, y: floorCorners[1].y + 8 },
        { x: floorCorners[2].x + 24, y: floorCorners[2].y + 22 },
        { x: floorCorners[3].x - 24, y: floorCorners[3].y + 22 }
      ],
      'rgba(0,0,0,0.45)'
    );

    // Back wall
    var wallH = 68;
    drawPoly([pt(0, 0, wallH), pt(COLS, 0, wallH), pt(COLS, 0, 0), pt(0, 0, 0)], '#334155', '#475569', 2);
    // Back wall top bevel
    drawPoly(
      [
        { x: pt(0, 0, wallH).x - 18, y: pt(0, 0, wallH).y - 14 },
        { x: pt(COLS, 0, wallH).x + 18, y: pt(COLS, 0, wallH).y - 14 },
        pt(COLS, 0, wallH),
        pt(0, 0, wallH)
      ],
      '#475569',
      '#64748b',
      1.5
    );
    // Left side wall
    drawPoly([pt(0, 0, wallH), pt(0, 0, 0), pt(0, ROWS, 0), pt(0, ROWS, wallH)], '#293548', '#475569', 1.5);
    // Right side wall
    drawPoly([pt(COLS, 0, wallH), pt(COLS, ROWS, wallH), pt(COLS, ROWS, 0), pt(COLS, 0, 0)], '#222d3e', '#475569', 1.5);

    // Draw floor tiles
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var isEven = (c + r) % 2 === 0;
        var tileColor = isEven ? '#cbd5e1' : '#b8c4d4';
        var tilePts = [pt(c, r, 0), pt(c + 1, r, 0), pt(c + 1, r + 1, 0), pt(c, r + 1, 0)];
        drawPoly(tilePts, tileColor, '#8b9ab0', 1.4);

        // Subtle inner stone highlight
        var inPts = [
          pt(c + 0.08, r + 0.08, 0),
          pt(c + 0.92, r + 0.08, 0),
          pt(c + 0.92, r + 0.92, 0),
          pt(c + 0.08, r + 0.92, 0)
        ];
        drawPoly(inPts, null, isEven ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.18)', 1);
      }
    }

    // Highlight an internal 4x4 calibration hint border subtly on tiles (2..6, 1..5)
    // (Natural stone inlay so users can also practice extending outward!)
    var inlayPts = [pt(2, 1, 0), pt(6, 1, 0), pt(6, 5, 0), pt(2, 5, 0)];
    ctx.save();
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(inlayPts[0].x, inlayPts[0].y);
    for (var k = 1; k < 4; k++) ctx.lineTo(inlayPts[k].x, inlayPts[k].y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Draw Sokoban target markers (glowing goal pads)
    function drawGoal(c, r) {
      var pad = [
        pt(c + 0.18, r + 0.18, 0),
        pt(c + 0.82, r + 0.18, 0),
        pt(c + 0.82, r + 0.82, 0),
        pt(c + 0.18, r + 0.82, 0)
      ];
      drawPoly(pad, 'rgba(16, 185, 129, 0.25)', '#059669', 2);
      var inner = [
        pt(c + 0.35, r + 0.35, 0),
        pt(c + 0.65, r + 0.35, 0),
        pt(c + 0.65, r + 0.65, 0),
        pt(c + 0.35, r + 0.65, 0)
      ];
      drawPoly(inner, '#10b981', '#047857', 1.5);
    }

    drawGoal(6, 1);
    drawGoal(6, 2);
    drawGoal(6, 3);

    // Draw interior stone obstacle pillars (drawn back-to-front by row)
    function drawStoneBlock(c, r) {
      var h = 44;
      var m = 0.04;
      var bTL = pt(c + m, r + m, 0), bTR = pt(c + 1 - m, r + m, 0);
      var bBR = pt(c + 1 - m, r + 1 - m, 0), bBL = pt(c + m, r + 1 - m, 0);
      var tTL = pt(c + m, r + m, h), tTR = pt(c + 1 - m, r + m, h);
      var tBR = pt(c + 1 - m, r + 1 - m, h), tBL = pt(c + m, r + 1 - m, h);

      drawPoly([bBL, bBR, tBR, tBL], '#475569', '#1e293b', 1.6);
      drawPoly([bBR, bTR, tTR, tBR], '#334155', '#1e293b', 1.6);
      drawPoly([bTL, bBL, tBL, tTL], '#3e4c60', '#1e293b', 1.6);
      drawPoly([tTL, tTR, tBR, tBL], '#64748b', '#1e293b', 1.6);
    }

    // Draw wooden Sokoban crate
    function drawCrate(c, r, accent) {
      var h = 40;
      var m = 0.1;
      var bTL = pt(c + m, r + m, 0), bTR = pt(c + 1 - m, r + m, 0);
      var bBR = pt(c + 1 - m, r + 1 - m, 0), bBL = pt(c + m, r + 1 - m, 0);
      var tTL = pt(c + m, r + m, h), tTR = pt(c + 1 - m, r + m, h);
      var tBR = pt(c + 1 - m, r + 1 - m, h), tBL = pt(c + m, r + 1 - m, h);

      // Soft drop shadow
      drawPoly([pt(c + 0.08, r + 0.12, 0), pt(c + 0.96, r + 0.12, 0), pt(c + 0.98, r + 0.98, 0), pt(c + 0.1, r + 0.98, 0)], 'rgba(15,23,42,0.28)');

      // Front face
      drawPoly([bBL, bBR, tBR, tBL], accent ? '#b45309' : '#c27829', '#78350f', 1.8);
      // Side faces
      drawPoly([bBR, bTR, tTR, tBR], '#92400e', '#78350f', 1.6);
      drawPoly([bTL, bBL, tBL, tTL], '#a15a1c', '#78350f', 1.6);
      // Top face
      drawPoly([tTL, tTR, tBR, tBL], accent ? '#f59e0b' : '#e09f3e', '#78350f', 1.8);

      // Cross braces on top
      ctx.strokeStyle = 'rgba(120, 53, 15, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tTL.x, tTL.y); ctx.lineTo(tBR.x, tBR.y);
      ctx.moveTo(tTR.x, tTR.y); ctx.lineTo(tBL.x, tBL.y);
      ctx.stroke();
    }

    // Draw Sokoban player token
    function drawPlayer(c, r) {
      var base = pt(c + 0.5, r + 0.55, 0);
      var head = pt(c + 0.5, r + 0.5, 42);
      var depthScale = 0.68 + 0.44 * ((r + 0.5) / ROWS);

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(base.x, base.y + 4, 22 * depthScale, 11 * depthScale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Body
      var bodyGrad = ctx.createLinearGradient(base.x - 16, head.y, base.x + 16, base.y);
      bodyGrad.addColorStop(0, '#38bdf8');
      bodyGrad.addColorStop(1, '#0284c7');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#0c4a6e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 16 * depthScale, 17 * depthScale, 20 * depthScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = '#fde68a';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(head.x, head.y, 13 * depthScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(head.x - 4 * depthScale, head.y - 1 * depthScale, 2 * depthScale, 0, Math.PI * 2);
      ctx.arc(head.x + 4 * depthScale, head.y - 1 * depthScale, 2 * depthScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render scene objects back-to-front by row
    // Row 0
    drawStoneBlock(3, 0);
    // Row 1
    drawCrate(2, 1, false);
    drawStoneBlock(4, 1);
    // Row 2
    drawPlayer(1, 2);
    drawCrate(3, 2, true);
    // Row 3
    drawCrate(4, 3, false);
    drawStoneBlock(2, 3);
    // Row 4
    drawStoneBlock(5, 4);

    // Front floor lip thickness
    var lip = 18;
    drawPoly(
      [
        pt(0, ROWS, 0),
        pt(COLS, ROWS, 0),
        { x: pt(COLS, ROWS, 0).x, y: pt(COLS, ROWS, 0).y + lip },
        { x: pt(0, ROWS, 0).x, y: pt(0, ROWS, 0).y + lip }
      ],
      '#334155',
      '#1e293b',
      1.6
    );

    // Clean corner title watermark on top-left of screenshot
    ctx.save();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.font = '600 22px "Segoe UI", "Microsoft JhengHei", sans-serif';
    ctx.fillText('TRAINING GROUND  ·  訓練場', 36, 52);
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.font = '14px "Segoe UI", "Microsoft JhengHei", sans-serif';
    ctx.fillText('8 × 6 Perspective Floor  |  Press B to place a checkerboard overlay', 36, 76);
    ctx.restore();

    return {
      width: W,
      height: H,
      dataUrl: canvas.toDataURL('image/png')
    };
  }

  CBD.trainingGround = {
    generate: generateTrainingGround
  };
})(window);
