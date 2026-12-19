/* =========================================================
   js/intro.js — 첫 진입 인트로
   「프리즘 색분리 + 미로 터널로 빨려들어가는」 Canvas 2D 모션 (약 3.8초)
   ---------------------------------------------------------
   · index.html <head> 인라인 스크립트가 html.intro-on 클래스를 붙인 경우에만
     재생됩니다. (#admin · #work/상세 · #about 등 직접 링크 진입 시에는 재생 안 함)
   · 사이트 안에서 탭을 옮기거나 뒤로가기를 해도 hashchange 로는 다시 뜨지 않습니다.
   · 재생 중 아무 곳이나 클릭·터치(또는 Esc)하면 즉시 스킵되어 Work 화면이 열립니다.
   · prefers-reduced-motion: reduce → 애니메이션 없이 짧은 페이드만.
   · 끝나면 오버레이 DOM 을 통째로 제거하므로 페이지 조작·그레인에 방해가 없습니다.
   · (검증용) 주소에 ?intro=1800 처럼 ms 값을 주면 그 시점에서 멈춘 프레임을 보여 줍니다.
   ========================================================= */
(function () {
  "use strict";

  var overlay = document.getElementById("intro");
  if (!overlay) return;
  var root = document.documentElement;
  if (!root.classList.contains("intro-on")) {
    /* 들어오면 안 되는 경로: 숨겨 둘 필요도 없이 노드 자체를 치웁니다. */
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    return;
  }

  var canvas = document.getElementById("intro-canvas");
  var ctx = canvas && canvas.getContext ? canvas.getContext("2d", { alpha: false }) : null;

  /* ---------------- 정리 / 스킵 ---------------- */

  var running = false;
  var skipping = false;
  var rafId = 0;
  var listenersOn = false;

  function cleanup() {
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (listenersOn) {
      overlay.removeEventListener("pointerdown", onSkip);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      listenersOn = false;
    }
    document.body.classList.remove("intro-lock");
    root.classList.remove("intro-on");
    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
  }

  function skip() {
    if (skipping || !overlay.parentNode) return;
    skipping = true;
    running = false;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    overlay.style.opacity = "";
    var computedHide = function () { cleanup(); };
    var t = window.setTimeout(computedHide, 260);
    overlay.addEventListener("transitionend", function () {
      window.clearTimeout(t);
      cleanup();
    }, { once: true });
    overlay.classList.add("is-skipping");
  }

  function onSkip(ev) {
    if (ev && ev.cancelable) ev.preventDefault();
    skip();
  }

  function onKey(ev) {
    if (!ev) return;
    var k = ev.key;
    if (k === "Escape" || k === " " || k === "Spacebar" || k === "Enter") {
      if (k !== "Escape" && ev.cancelable) ev.preventDefault();
      skip();
    }
  }

  /* ---------------- 모션 최소화 취향: 짧은 페이드만 ---------------- */

  var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function runReduced() {
    document.body.classList.add("intro-lock");
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      cleanup();
    }
    overlay.addEventListener("pointerdown", onSkip, { once: true });
    window.addEventListener("keydown", onKey);
    var first = requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        overlay.classList.add("is-fading");
        window.setTimeout(finish, 420);
      });
    });
    rafId = first;
  }

  if (!ctx || typeof Path2D === "undefined" || (reduceMQ && reduceMQ.matches)) {
    if (ctx && typeof Path2D !== "undefined" && reduceMQ && reduceMQ.matches) runReduced();
    else cleanup();
    return;
  }

  /* ---------------- 타임라인 상수 ---------------- */

  var TOTAL = 3800;       // 전체 길이 (ms)
  var T_RUSH = 900;       // 가속 시작
  var T_CLIMAX = 2450;    // 클라이맥스(빨려들기) 시작
  var T_LOGO = 2990;      // 로고 빛 수렴 시작
  var T_FADE = 3520;      // Work 화면으로 페이드아웃 시작

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function smooth(a, b, x) {
    var t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function easeOutCubic(t) { t = 1 - clamp01(t); return 1 - t * t * t; }

  /* ---------------- 화면 / 캔버스 크기 ---------------- */

  var w = 1, h = 1, cx = 0, cy = 0, f = 1, R = 1, dpr = 1, vwScale = 1;

  function resize() {
    w = Math.max(1, window.innerWidth || 1);
    h = Math.max(1, window.innerHeight || 1);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var pixels = w * h * dpr * dpr;
    if (pixels > 3600000) dpr = Math.max(1, Math.sqrt(3600000 / (w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    cx = w / 2;
    cy = h / 2;
    f = Math.min(w, h) * 0.66;   // 초점 거리(px)
    R = Math.sqrt(w * w + h * h) / 2;
    vwScale = Math.max(0.5, Math.min(1.25, Math.min(w, h) / 900));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = "miter";
    ctx.lineCap = "butt";
  }

  function onResize() {
    if (!running) return;
    resize();
    /* 캔버스가 새로 잡히면 잔상이 비므로 그 시점 프레임을 다시 그립니다 */
    step(lastT, 0);
  }

  /* ---------------- 속도 · 이동 거리 (터널 깊이) ---------------- */

  var LOOP = 30;           // 터널 한 바퀴 깊이
  var Z_NEAR = 0.32;
  var Z_FAR = 30;
  var GATE_COUNT = 16;

  function speedAt(t) {
    if (t < T_RUSH) return 1.9 + 1.0 * smooth(0, T_RUSH, t);
    if (t < T_CLIMAX) {
      var k = (t - T_RUSH) / (T_CLIMAX - T_RUSH);
      return 2.9 + 18.5 * Math.pow(k, 2.1);
    }
    var c = (t - T_CLIMAX) / (TOTAL - T_CLIMAX);
    return 21.4 + 15.5 * smooth(0, 0.64, c);
  }

  var STEP = 10;
  var distTable = new Float32Array(Math.ceil(TOTAL / STEP) + 2);
  (function () {
    var d = 0;
    for (var i = 1; i < distTable.length; i++) {
      d += speedAt((i - 0.5) * STEP) * (STEP / 1000);
      distTable[i] = d;
    }
  })();

  function distAt(t) {
    if (t <= 0) return 0;
    var fi = t / STEP;
    var i = Math.floor(fi);
    if (i >= distTable.length - 1) return distTable[distTable.length - 1];
    return distTable[i] + (distTable[i + 1] - distTable[i]) * (fi - i);
  }

  /* 색분리(크로마틱 어버레이션) 세기 — px 기준 */
  function abAt(t) {
    var a;
    if (t < 380) a = 0.8 * smooth(0, 380, t);
    else if (t < T_RUSH) a = 0.8 + 1.4 * smooth(380, T_RUSH, t);
    else if (t < T_CLIMAX) a = 2.2 + 12.4 * Math.pow((t - T_RUSH) / (T_CLIMAX - T_RUSH), 1.7);
    else if (t < 3050) a = 14.6 + 20.5 * smooth(T_CLIMAX, 3050, t);
    else a = 35.1 * (1 - smooth(3050, T_FADE, t));
    return a * vwScale;
  }

  /* 카메라가 중심으로 빨려 들어가는 줌 */
  function zoomAt(t) {
    if (t < 2400) return 1;
    if (t < 3050) return 1 + 0.55 * smooth(2400, 3050, t);
    return 1.55 + 0.80 * smooth(3050, 3440, t);
  }

  /* 잔상(트레일) 시간 상수 — 빨라질수록 길게 남아 속도선처럼 보임 */
  function trailTau(t) {
    if (t < 650) return 0.004;
    if (t < T_CLIMAX) return 0.004 + 0.050 * smooth(650, T_CLIMAX, t);
    if (t < 3050) return 0.054;
    return 0.054 - 0.046 * smooth(3050, 3360, t);
  }

  /* rel(터널 깊이 0~LOOP) → 카메라 앞 z. 지수 분포라 게이트 간격이
     화면 배율 기준으로 고르게(약 1.3배씩) 겹쳐 자연스러운 원근 터널이 됩니다. */
  function depthAt(rel) {
    return Z_NEAR * Math.pow(Z_FAR / Z_NEAR, rel / LOOP);
  }

  /* ---------------- 게이트(미로) 형상 ---------------- */

  var LOGO_COLORS = ["238,237,232", "120,148,160", "53,62,71"]; // #eeede8 · #7894a0 · #353e47
  var LOGO_SVG = [
    [156, 0, 140.4, 77.8], [78, 77.4, 140.4, 77.8], [0, 154.8, 140.4, 77.8],
    [218, 77.4, 140.4, 77.8], [140, 154.8, 140.4, 77.8], [62, 232.2, 140.4, 77.8],
    [280, 154.8, 140.4, 77.8], [202, 232.2, 140.4, 77.8], [124, 309.6, 140.4, 77.8]
  ];

  /* 로고 마크(420×387 viewBox)를 게이트 로컬 좌표(±1)로 정규화 */
  var logoLocal = (function () {
    var k = 0.60 / 210.2, ox = 210.2, oy = 193.7;
    var out = [];
    for (var i = 0; i < LOGO_SVG.length; i++) {
      var r = LOGO_SVG[i];
      out.push({
        x0: (r[0] - ox) * k, y0: (r[1] - oy) * k,
        x1: (r[0] + r[2] - ox) * k, y1: (r[1] + r[3] - oy) * k,
        color: LOGO_COLORS[Math.floor(i / 3)]
      });
    }
    return out;
  })();

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function segRect(segs, x0, y0, x1, y1) {
    segs.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
  }

  function buildGate(i) {
    var rnd = mulberry32(1013 + i * 7919);
    var segs = [];
    var fills = [];
    var v = i % 4;

    segRect(segs, -1, -1, 1, 1); // 모든 게이트의 바깥 프레임

    if (v === 0) {
      /* 홀수 격자 미로 프레임: 안쪽 프레임 + 계단 코너 + 끊긴 링 + 작은 다이아몬드 */
      segRect(segs, -0.68, -0.68, 0.68, 0.68);
      var corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (var ci = 0; ci < 4; ci++) {
        var sx = corners[ci][0], sy = corners[ci][1];
        var st = 0.76 + 0.05 * Math.floor(rnd() * 3);
        segs.push([[sx, sy * st], [sx * st, sy * st], [sx * st, sy]]);
      }
      var ring = 0.40;
      var sides = [
        [[-ring, -ring], [ring, -ring]],
        [[ring, -ring], [ring, ring]],
        [[ring, ring], [-ring, ring]],
        [[-ring, ring], [-ring, -ring]]
      ];
      for (var si = 0; si < 4; si++) {
        if (rnd() < 0.74) segs.push(sides[si]);
      }
      /* 안쪽으로 꺾여 들어가는 미로 통로 */
      var yA = (rnd() * 2 - 1) * 0.55;
      segs.push([[-0.40, yA], [-0.16, yA], [-0.16, yA + 0.22]]);
      var yB = (rnd() * 2 - 1) * 0.55;
      segs.push([[0.40, yB], [0.16, yB], [0.16, yB - 0.22]]);
    } else if (v === 1) {
      /* 로고의 스텝 다이아몬드 결 — 9개 직사각형 와이어프레임 */
      for (var li = 0; li < logoLocal.length; li++) {
        var r = logoLocal[li];
        segs.push([[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1], [r.x0, r.y0]]);
        fills.push(r);
      }
      /* 위아래 스텝 브래킷 */
      segs.push([[-0.86, -0.86], [-0.62, -0.86]]);
      segs.push([[0.86, 0.86], [0.62, 0.86]]);
    } else if (v === 2) {
      /* 다이아몬드 게이트 + 빗살 통로 */
      var d = 0.58;
      segs.push([[0, -d], [d, 0], [0, d], [-d, 0], [0, -d]]);
      segRect(segs, -0.26, -0.26, 0.26, 0.26);
      for (var ti = -2; ti <= 2; ti++) {
        var x = ti * 0.3;
        segs.push([[x, -1], [x, -0.78]]);
        segs.push([[x, 1], [x, 0.78]]);
      }
      segs.push([[-1, -0.34], [-0.74, -0.34]]);
      segs.push([[-1, 0.34], [-0.74, 0.34]]);
      segs.push([[1, -0.34], [0.74, -0.34]]);
      segs.push([[1, 0.34], [0.74, 0.34]]);
    } else {
      /* 이중 게이트 + 어긋난 미로 노치 */
      segRect(segs, -0.80, -0.80, 0.80, 0.80);
      segRect(segs, -0.52, -0.52, 0.52, 0.52);
      segs.push([[-0.9, -0.26], [-0.52, -0.26]]);
      segs.push([[0.52, 0.26], [0.9, 0.26]]);
      segs.push([[-0.26, 0.52], [-0.26, 0.9]]);
      segs.push([[0.26, -0.9], [0.26, -0.52]]);
      var d2 = 0.22;
      segs.push([[0, -d2], [d2, 0], [0, d2], [-d2, 0], [0, -d2]]);
    }

    var roll;
    if (v === 1) roll = ((i * 3) % 5 - 2) * 0.022;                 // 로고 결은 거의 정면으로
    else if (v === 2) roll = ((i * 5) % 5 - 2) * 0.05;
    else roll = ((Math.floor(rnd() * 9) - 4) * 0.055);

    return {
      index: i,
      offset: i * (LOOP / GATE_COUNT) + (rnd() - 0.5) * 0.35,
      roll: roll,
      segs: segs,
      fills: fills
    };
  }

  var gates = [];
  for (var gi = 0; gi < GATE_COUNT; gi++) gates.push(buildGate(gi));

  /* ---------------- 프리즘 패스 (색분리 레이어) ---------------- */

  /* ox·oy: 색분리 방향(px 배율), sc: 중심 기준 확대·축소 비율, a: 밝기 */
  var PASSES = [
    { rgb: "255,48,112", ox: 1.00, oy: 0.28, sc: 0.0042, a: 0.55 },   // 마젠타-레드
    { rgb: "0,226,255", ox: -1.00, oy: 0.08, sc: -0.0042, a: 0.55 },  // 시안
    { rgb: "74,108,255", ox: -0.22, oy: -0.95, sc: 0.0022, a: 0.50 }, // 블루
    { rgb: "255,172,64", ox: 0.22, oy: 0.95, sc: -0.0022, a: 0.46 },  // 앰버
    { rgb: "255,251,243", ox: 0.00, oy: 0.00, sc: 0.0000, a: 0.86 }   // 화이트 코어
  ];

  function paintPasses(path, alpha, lw, ab, gain4) {
    for (var i = 0; i < PASSES.length; i++) {
      var p = PASSES[i];
      var a = alpha * p.a * (i === 4 ? 1 : gain4);
      if (a <= 0.003) continue;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx + p.ox * ab, cy + p.oy * ab);
      var sc = 1 + p.sc * ab;
      ctx.scale(sc, sc);
      ctx.translate(-cx, -cy);
      ctx.strokeStyle = "rgba(" + p.rgb + "," + a.toFixed(3) + ")";
      ctx.lineWidth = lw * (i === 4 ? 0.78 : 1);
      ctx.stroke(path);
      ctx.restore();
    }
  }

  /* ---------------- 터널 레일 (네 모서리를 관통하는 원근선) ---------------- */

  function drawRails(t, ab, zoom) {
    var show = 1 - 0.62 * smooth(3050, 3380, t);
    var baseA = (0.07 + 0.26 * smooth(800, T_CLIMAX, t) + 0.24 * smooth(T_CLIMAX, 2900, t)) * show;
    if (baseA <= 0.008) return;

    var rails = new Path2D();
    var dirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (var i = 0; i < 4; i++) {
      var dx = dirs[i][0], dy = dirs[i][1];
      var x1 = cx + dx * f * zoom / Z_NEAR, y1 = cy + dy * f * zoom / Z_NEAR;
      var x2 = cx + dx * f * zoom / Z_FAR, y2 = cy + dy * f * zoom / Z_FAR;
      rails.moveTo(x2, y2);
      rails.lineTo(x1, y1);
    }
    for (var pi = 0; pi < 4; pi++) {
      var p = PASSES[pi];
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(cx + p.ox * ab, cy + p.oy * ab);
      var sc = 1 + p.sc * ab;
      ctx.scale(sc, sc);
      ctx.translate(-cx, -cy);
      var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      grad.addColorStop(0, "rgba(" + p.rgb + ",0)");
      grad.addColorStop(0.28, "rgba(" + p.rgb + "," + (baseA * 0.22 * p.a).toFixed(3) + ")");
      grad.addColorStop(1, "rgba(" + p.rgb + "," + (baseA * p.a).toFixed(3) + ")");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.15;
      ctx.stroke(rails);
      ctx.restore();
    }
  }

  /* ---------------- 터널 게이트 ---------------- */

  function drawTunnel(t, ab, zoom) {
    var dist = distAt(t);
    var dim = 1 - 0.80 * smooth(3040, 3330, t); // 로고 수렴에 자리를 내줌
    var splitGain = 0.35 + 0.65 * clamp01(ab / (10 * vwScale));

    for (var i = 0; i < gates.length; i++) {
      var g = gates[i];
      var rel = (g.offset - dist) % LOOP;
      if (rel < 0) rel += LOOP;
      var z = depthAt(rel);
      var s = f * zoom / z;
      if (s > R * 1.02) continue;                    // 화면 밖으로 완전히 빠져나감
      var fade = 1 - smooth(6.5, 22, z);             // 먼 안개(z≳22)에서 서서히 나타남
      fade *= 1 - 0.5 * smooth(R * 0.55, R * 1.0, s); // 카메라를 스칠 땐 옅게 (속도선 느낌)
      if (fade <= 0.004) continue;
      var alpha = fade * dim;

      var cr = Math.cos(g.roll), sr = Math.sin(g.roll);
      var path = new Path2D();
      for (var q = 0; q < g.segs.length; q++) {
        var seg = g.segs[q];
        var X0 = seg[0][0], Y0 = seg[0][1];
        path.moveTo(cx + (X0 * cr - Y0 * sr) * s, cy + (X0 * sr + Y0 * cr) * s);
        for (var k = 1; k < seg.length; k++) {
          var X = seg[k][0], Y = seg[k][1];
          path.lineTo(cx + (X * cr - Y * sr) * s, cy + (X * sr + Y * cr) * s);
        }
      }

      var lw = Math.max(0.7, Math.min(2.7, s * 0.0042));
      paintPasses(path, alpha, lw, ab, splitGain);

      /* 로고 결 게이트: 중간 거리에서만 스틸·웜그레이 컬러 스트립을 옅게 채워
         브랜드 색을 암시 (카메라를 스칠 만큼 커지면 테두리만 남김) */
      if (g.fills.length) {
        var fillFade = 1 - smooth(0.14 * R, 0.38 * R, s);
        if (fillFade > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        var fa = 0.20 * alpha * fillFade;
        for (var fi = 0; fi < g.fills.length; fi++) {
          var r = g.fills[fi];
          var pts = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]];
          ctx.beginPath();
          for (var pj = 0; pj < 4; pj++) {
            var P = pts[pj];
            var px = cx + (P[0] * cr - P[1] * sr) * s;
            var py = cy + (P[0] * sr + P[1] * cr) * s;
            if (pj === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = "rgba(" + r.color + "," + fa.toFixed(3) + ")";
          ctx.fill();
        }
        ctx.restore();
        }
      }
    }
  }

  /* ---------------- 중심 발광 ---------------- */

  function drawGlow(t) {
    var rush = smooth(T_RUSH, T_CLIMAX, t);
    var warp = smooth(T_CLIMAX, 2950, t);
    var I = (0.10 * rush + 0.90 * warp) * (1 - 0.45 * smooth(3300, 3600, t));
    if (I > 0.002) {
      var r = Math.min(w, h) * (0.08 + 0.36 * I);
      var grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, "rgba(225,240,255," + (0.15 * I).toFixed(3) + ")");
      grad.addColorStop(0.36, "rgba(110,170,230," + (0.075 * I).toFixed(3) + ")");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    var lp = smooth(T_LOGO, T_LOGO + 260, t);
    if (lp > 0.002) {
      var r2 = Math.min(w, h) * (0.18 + 0.24 * lp);
      var g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, r2);
      g2.addColorStop(0, "rgba(238,237,232," + (0.32 * lp).toFixed(3) + ")");
      g2.addColorStop(0.36, "rgba(120,148,160," + (0.30 * lp).toFixed(3) + ")");
      g2.addColorStop(1, "rgba(53,62,71,0)");
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  /* ---------------- 로고 빛 수렴 (클라이맥스 마무리) ---------------- */

  function drawLogoPass(k, scale, dx, dy, alpha, override, blend) {
    if (alpha <= 0.003) return;
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.scale(k * scale, k * scale);
    ctx.translate(-210.2, -193.7);
    ctx.globalCompositeOperation = blend || "lighter";
    for (var i = 0; i < LOGO_SVG.length; i++) {
      var r = LOGO_SVG[i];
      ctx.fillStyle = "rgba(" + (override || LOGO_COLORS[Math.floor(i / 3)]) + "," + alpha.toFixed(3) + ")";
      ctx.fillRect(r[0], r[1], r[2], r[3]);
    }
    ctx.restore();
  }

  function drawLogo(t) {
    if (t < T_LOGO) return;
    var e = easeOutCubic(clamp01((t - T_LOGO) / (T_FADE - T_LOGO)));
    var appear = smooth(T_LOGO, T_LOGO + 130, t);
    var k = (Math.min(w, h) * 0.28) / 420;
    if (Math.min(w, h) < 520) k = (Math.min(w, h) * 0.36) / 420;
    var scale = 1 + (1 - e) * 0.60;
    var split = (1 - e) * Math.min(w, h) * 0.085;

    /* 1) 색분리 사본들이 옅게 퍼져 있다가 중심으로 모임 */
    var copyA = appear * Math.pow(1 - e, 1.35) * 0.75;
    drawLogoPass(k, scale, -split * 1.0, -split * 0.25, copyA * 0.55, "0,226,255");
    drawLogoPass(k, scale, split * 1.0, split * 0.22, copyA * 0.50, "255,48,112");
    drawLogoPass(k, scale, split * 0.15, -split * 1.0, copyA * 0.42, "74,108,255");
    drawLogoPass(k, scale, -split * 0.10, split * 0.95, copyA * 0.32, "255,172,64");

    /* 2) 로고 본색(#eeede8 · #7894a0 · #353e47) — 겹쳐도 하얗게 타지 않게 source-over */
    var trueA = appear * (0.22 + 0.78 * e);
    drawLogoPass(k, scale, 0, 0, trueA, null, "source-over");
  }

  /* ---------------- 프레임 ---------------- */

  var lastT = 0;
  var startTime = 0;
  var debugHold = -1;
  try {
    var m = /[?&]intro=(\d+)/.exec(window.location.search || "");
    if (m) debugHold = Math.max(0, Math.min(TOTAL, parseInt(m[1], 10)));
  } catch (e) { /* ignore */ }

  function step(t, dtOverride) {
    /* 잔상 감쇠는 실제 경과 시간 기준(최대 250ms) — 느린 기기에서도 과하게 쌓이지 않음 */
    var dt = typeof dtOverride === "number" ? dtOverride : Math.max(0, Math.min(250, t - lastT));
    lastT = t;

    var tau = trailTau(t);
    var keep = dt > 0 ? Math.exp(-dt / 1000 / tau) : 0;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(0,0,0," + clamp01(1 - keep).toFixed(4) + ")";
    ctx.fillRect(0, 0, w, h);
    ctx.lineJoin = "miter";
    ctx.lineCap = "butt";

    var ab = abAt(t);
    var zoom = zoomAt(t);

    drawGlow(t);
    drawRails(t, ab, zoom);
    drawTunnel(t, ab, zoom);
    drawLogo(t);

    var op = 1 - smooth(T_FADE, TOTAL, t);
    if (op < 0.999) overlay.style.opacity = op.toFixed(3);
  }

  function frame(now) {
    if (!running) return;
    var t = now - startTime;
    if (t < 0) t = 0;
    if (t >= TOTAL) {
      step(TOTAL);
      running = false;
      overlay.style.opacity = "0";
      cleanup();
      return;
    }
    step(t);
    rafId = requestAnimationFrame(frame);
  }

  resize();

  /* 스킵 입력은 디버그 정지 상태에서도 동작 */
  overlay.addEventListener("pointerdown", onSkip, { passive: false });
  listenersOn = true;

  if (debugHold >= 0) {
    /* 검증용: 0 → debugHold 까지 실제 프레임을 순서대로 계산해 그 시점에서 멈춤 */
    lastT = 0;
    for (var tt = 1000 / 60; tt < debugHold; tt += 1000 / 60) step(tt);
    step(debugHold);
  } else {
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    document.body.classList.add("intro-lock");
    running = true;
    startTime = performance.now();
    lastT = 0;
    rafId = requestAnimationFrame(frame);
  }
})();
