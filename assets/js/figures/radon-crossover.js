/* Radon crossover (Building and Environment 2026): radon follows the HVAC, not the schedule.
 * Left, hourly radon as a geometric mean with its 95% CI, first by HVAC schedule
 * (normal, extended, optimized: intervals overlap, p = 0.33) and then by whether
 * the HVAC was running (off vs. on: clearly apart, p < 0.0001). Right, what each
 * schedule costs over a 365-day year in HVAC hours, dollars and CO2.
 * Real: every number. Radon GMs and CIs are Table 2 of the revised manuscript
 * (schedule estimates adjusted for outdoor temperature; on/off unadjusted); hours,
 * cost and CO2 are Table 4, 365-day columns. 28,051 hourly readings from six
 * rooms, February to December 2024. Check against the published tables if they
 * change. */
(function () {
  "use strict";
  var U = Fig.util;

  // Table 2: geometric mean and 95% CI, pCi/L.
  var SCHEDULE = [
    { name: "Normal", gm: 1.56, lo: 1.41, hi: 1.72, col: "signal" },
    { name: "Extended", gm: 1.43, lo: 1.31, hi: 1.56, col: "third" },
    { name: "Optimized", gm: 1.43, lo: 1.30, hi: 1.59, col: "accent" }
  ];
  var STATUS = [
    { name: "HVAC off", gm: 1.71, lo: 1.60, hi: 1.82, col: "ink3" },
    { name: "HVAC on", gm: 1.06, lo: 0.99, hi: 1.15, col: "ink" }
  ];
  // Table 4, 365 days: HVAC hours, cost (USD), CO2 (metric tons).
  var YEAR = [
    { name: "Normal", hours: 4015, cost: 35551, co2: 120.04, col: "signal" },
    { name: "Extended", hours: 4745, cost: 41993.25, co2: 142.35, col: "third" },
    { name: "Optimized", hours: 3520.22, cost: 31152.18, co2: 105.61, col: "accent" }
  ];

  Fig.register("radon-crossover", {
    config: {
      xMin: 0.8,         // pCi/L, left edge of the radon axis
      xMax: 2.0,         // pCi/L, right edge
      grow: 0.9,         // s for one interval or bar to grow in
      stagger: 0.18,     // s between rows starting
      statusAt: 1.3,     // s when the on/off rows start
      barsAt: 2.6,       // s when the yearly bars start
      tagAt: 3.9,        // s when the savings tag fades in
      foldAt: 8,         // s when the marks fold away before the next loop
      fold: 0.6,         // s to fold away
      loop: 8.6,         // s per loop
      stillAt: 7.9       // s: frame shown as the thumbnail and when motion is reduced (just before
                         // the fold, so a hover starts the rebuild almost at once)
    },

    draw: function (f, t) {
      var cfg = f.cfg, c = f.c, ctx = f.ctx, W = f.w, H = f.h;
      var u = U.unit(f), narrow = W < 480, compact = f.compact;
      var L = layout(W, H, u, narrow, compact);
      var fs = function (n) { return Math.max(n * u, 10.5); };
      // Build, hold, fold away, repeat; `grow` is a mark's progress within the loop.
      var lt = t % cfg.loop;
      var out = 1 - U.clamp((lt - cfg.foldAt) / cfg.fold, 0, 1);
      var grow = function (start, dur) { return U.ease(lt, start, dur) * out; };

      if (!compact) {
        ctx.textAlign = "left"; ctx.fillStyle = c.ink; ctx.font = f.font(Math.max(13.5 * u, 12.5), 640);
        ctx.fillText("Radon follows the HVAC, not the schedule", L.left, L.titleY);
      }

      /* ---- Radon: geometric mean and 95% CI ---- */
      // Thumbnails zoom the axis in so the intervals read at a glance.
      var x0 = compact ? 0.95 : cfg.xMin, x1 = compact ? 1.9 : cfg.xMax;
      var X = function (v) { return L.dx0 + (L.dx1 - L.dx0) * (v - x0) / (x1 - x0); };
      if (!compact) {
        ctx.font = f.font(fs(10.5)); ctx.fillStyle = c.ink3; ctx.textAlign = "left";
        ctx.fillText(narrow ? "Hourly radon (pCi/L), mean and 95% CI" : "Hourly radon (pCi/L), geometric mean and 95% CI", L.left, L.dHead);
        // gridlines and axis labels
        ctx.lineWidth = 1; ctx.font = f.mono(fs(10.5)); ctx.textAlign = "center";
        for (var v = 1.0; v <= cfg.xMax + 1e-9; v += 0.2) {
          ctx.strokeStyle = c.line;
          ctx.beginPath(); ctx.moveTo(X(v), L.dTop); ctx.lineTo(X(v), L.dBot); ctx.stroke();
          ctx.fillStyle = c.ink3;
          ctx.fillText(v.toFixed(1), X(v), L.dBot + Math.max(14 * u, 13));
        }
      }
      var rows = [];
      var y = L.dTop + L.gap;
      rows.push({ head: "By schedule", p: "p = 0.33", y: y }); y += L.headH;
      SCHEDULE.forEach(function (r, i) { rows.push({ r: r, y: y, start: i * cfg.stagger }); y += L.rowH; });
      y += L.gap;
      rows.push({ head: "By HVAC status", p: "p < 0.0001", y: y }); y += L.headH;
      STATUS.forEach(function (r, i) { rows.push({ r: r, y: y, start: cfg.statusAt + i * cfg.stagger }); y += L.rowH; });

      rows.forEach(function (row) {
        if (row.head) {
          if (compact) return;
          var hk = grow(row.head === "By schedule" ? 0 : cfg.statusAt - 0.2, 0.5);
          ctx.globalAlpha = hk;
          ctx.font = f.font(fs(10.5), 650); ctx.fillStyle = c.ink2; ctx.textAlign = "left";
          ctx.fillText(row.head, L.left, row.y);
          ctx.font = f.mono(fs(10.5), 600); ctx.textAlign = "right";
          ctx.fillStyle = row.head === "By schedule" ? c.ink3 : c.ink;
          ctx.fillText(row.p, L.dx1, row.y);
          ctx.globalAlpha = 1;
          return;
        }
        var r = row.r, col = c[r.col];
        var k = grow(row.start, cfg.grow);
        if (k <= 0) return;
        var cy = row.y - (compact ? 0 : 4 * u);
        if (!compact) {
          ctx.globalAlpha = Math.min(1, k * 1.5);
          ctx.font = f.font(fs(11), 560); ctx.fillStyle = c.ink2; ctx.textAlign = "left";
          ctx.fillText(r.name, L.left + (narrow ? 8 : 10 * u), cy + 4 * u);
          ctx.globalAlpha = 1;
        }
        // interval grows out from the mean
        var lo = U.lerp(r.gm, r.lo, k), hi = U.lerp(r.gm, r.hi, k);
        ctx.strokeStyle = col; ctx.lineCap = "round";
        ctx.lineWidth = compact ? 14 : Math.max(3 * u, 2.5);
        ctx.beginPath(); ctx.moveTo(X(lo), cy); ctx.lineTo(X(hi), cy); ctx.stroke();
        var dr = compact ? 19 : Math.max(5.5 * u, 4.5);
        ctx.fillStyle = col; ctx.strokeStyle = c.bg; ctx.lineWidth = compact ? 5 : 1.5;
        ctx.beginPath(); ctx.arc(X(r.gm), cy, dr * Math.min(1, k * 1.3), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (!compact) {
          ctx.globalAlpha = Math.min(1, k * 1.5);
          ctx.font = f.mono(fs(10.5), 600); ctx.fillStyle = c.ink; ctx.textAlign = "left";
          ctx.fillText(r.gm.toFixed(2), X(r.hi) + 8 * u, cy + 4 * u);
          ctx.globalAlpha = 1;
        }
      });

      /* ---- A year of HVAC ---- */
      var maxH = 4745;
      if (!compact) {
        ctx.font = f.font(fs(10.5)); ctx.fillStyle = c.ink3; ctx.textAlign = "left";
        ctx.fillText(narrow ? "HVAC hours per year" : "HVAC over a 365-day year", L.inline ? L.left : L.bx0, L.bHead);
      }
      YEAR.forEach(function (r, i) {
        var col = c[r.col];
        var k = grow(cfg.barsAt + i * cfg.stagger, cfg.grow);
        var top = L.bTop + i * L.bRow;
        var barH = compact ? L.bRow * 0.55 : Math.max(9 * u, 7);
        var barY = compact ? top : L.inline ? top - barH + 1 : top + Math.max(6 * u, 5);
        var len = (L.bx1 - L.bx0) * (r.hours / maxH) * k;
        if (!compact) {
          ctx.font = f.font(fs(11), 560); ctx.fillStyle = c.ink2; ctx.textAlign = "left";
          ctx.fillText(r.name, L.inline ? L.left : L.bx0, top);
        }
        if (len > 0) {
          U.rr(ctx, L.bx0, barY, len, barH, Math.min(barH / 2, 4)); ctx.fillStyle = col; ctx.fill();
        }
        if (compact || k <= 0) return;
        ctx.globalAlpha = Math.min(1, k * 1.4);
        ctx.font = f.mono(fs(10.5), 650); ctx.fillStyle = c.ink; ctx.textAlign = "right";
        ctx.fillText(num(r.hours) + " h", L.right, top);
        if (!L.inline) {
          ctx.font = f.mono(fs(10.5)); ctx.fillStyle = c.ink3; ctx.textAlign = "left";
          ctx.fillText("$" + num(r.cost) + " · " + Math.round(r.co2) + " t CO₂", L.bx0, barY + barH + Math.max(13 * u, 12.5));
        }
        ctx.globalAlpha = 1;
      });
      if (!compact) {
        var tk = grow(cfg.tagAt, 0.6);
        if (tk > 0) {
          var save = Math.round((1 - YEAR[2].hours / YEAR[0].hours) * 100);
          ctx.globalAlpha = tk;
          ctx.font = f.font(fs(11), 650); ctx.fillStyle = c.accent; ctx.textAlign = "right";
          ctx.fillText("−" + save + "% vs. normal, same radon", L.right, L.tagY);
          ctx.globalAlpha = 1;
        }
        if (!L.inline) {
          ctx.font = f.font(fs(10.5)); ctx.fillStyle = c.ink3; ctx.textAlign = "left";
          ctx.fillText("6 rooms in one Utah school, 28,051 hourly readings, Feb–Dec 2024", L.left, L.footY);
        }
      }
    }
  });

  function layout(W, H, u, narrow, compact) {
    var L = { left: W * 0.03, right: W * 0.97 };
    if (compact) {
      L.dx0 = W * 0.05; L.dx1 = W * 0.55; L.dTop = H * 0.02; L.dBot = H * 0.98;
      L.gap = H * 0.1; L.headH = 0; L.rowH = H * 0.16;
      L.bx0 = W * 0.62; L.bx1 = W * 0.96; L.bTop = H * 0.17; L.bRow = H * 0.25;
      return L;
    }
    if (narrow) {
      // Phones get about 250 px of height: fixed px spacing, one line per bar, no footer.
      L.inline = true;
      L.titleY = 16;
      L.dHead = 33;
      L.dx0 = W * 0.33; L.dx1 = W * 0.84;
      L.dTop = 40; L.headH = 15; L.rowH = 15; L.gap = 8;
      L.dBot = L.dTop + L.gap * 2 + L.headH * 2 + L.rowH * 4 + 4;
      L.bHead = L.dBot + 34;
      L.bx0 = W * 0.3; L.bx1 = W * 0.78; L.bTop = L.bHead + 17; L.bRow = 17;
      L.tagY = L.bHead;
      return L;
    }
    L.titleY = H * 0.075;
    L.dHead = H * 0.17;
    L.dx0 = W * 0.2; L.dx1 = W * 0.55;
    L.dTop = H * 0.2; L.headH = H * 0.085; L.rowH = H * 0.075; L.gap = H * 0.06;
    L.dBot = L.dTop + L.gap * 2 + L.headH * 2 + L.rowH * 5 - H * 0.02;
    L.bHead = H * 0.17;
    L.bx0 = W * 0.63; L.bx1 = W * 0.86; L.bTop = H * 0.27; L.bRow = H * 0.17;
    L.tagY = L.bTop + 3 * L.bRow + H * 0.02;
    L.footY = H * 0.96;
    return L;
  }

  function num(v) { return Math.round(v).toLocaleString("en-US"); }
})();
