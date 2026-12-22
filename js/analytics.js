/* =========================================================
   analytics.js — 비공개 방문자 통계 수집 (Cloudflare Worker + D1)
   ---------------------------------------------------------
   ★ 보내기(POST /collect)만 합니다. 통계 읽기는 #admin(인사이트 탭)이
     GitHub 토큰으로 Worker 에 직접 요청합니다.
   ★ #admin 화면에서는 절대 수집하지 않습니다.
   ★ 개인정보 없음 — 브라우저가 만든 익명 vid(랜덤)만 씁니다.
   ★ 4초 자동 넘김(auto) / 손으로 넘기거나 멈춰 본 시간(manual) /
     확대 보기(lightbox) 를 구분해 스틸 체류 ms 를 보냅니다.
   ★ 이메일(mailto:) · 인스타그램(instagram.com) 링크 클릭은
     document 캡처링 클릭 위임으로 contact_click 이벤트를 보냅니다.
     (js/app.js 는 건드리지 않습니다 — 링크 어디에 있든 자동으로 잡힙니다)
   ========================================================= */
(function () {
  "use strict";

  var ENDPOINT = "https://colorminu-analytics.color-minu.workers.dev";
  var TRACK_HOST = "colorminu.github.io"; // 공개 사이트에서만 전송 (로컬·앱 미리보기 제외)
  var VID_KEY = "cm_vid";
  var VISIT_KEY = "cm_visit_sent";

  var MIN_DWELL_MS = 500; // 0.5초 미만 노이즈는 버림 (Worker 도 같은 기준)
  var MAX_DWELL_MS = 120000; // 한 구간 상한 120초 (Worker 도 같은 상한)

  var disabled = false;
  var vid = "";

  var state = {
    active: false, // 작업물 상세가 열려 있는 동안 true
    project: "",
    still: 0, // 1부터 (지금 재고 있는 스틸)
    carouselStill: 0, // 캐러셀(라이트박스 아님)이 보여 주는 스틸 번호
    mode: "auto", // auto | manual | lightbox
    paused: false, // 탭이 숨겨져 있는 동안
    segStart: 0,
    pending: []
  };

  function randHex(bytes) {
    var arr = new Uint8Array(bytes);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    else for (var i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
    var s = "";
    for (var j = 0; j < bytes; j++) s += ("0" + arr[j].toString(16)).slice(-2);
    return s;
  }

  function readVid() {
    var v = "";
    try {
      v = window.localStorage.getItem(VID_KEY) || "";
    } catch (e) {
      v = "";
    }
    if (/^[A-Za-z0-9_-]{8,64}$/.test(v)) return v;
    v = "v" + randHex(12);
    try {
      window.localStorage.setItem(VID_KEY, v);
    } catch (e) {
      try {
        window.sessionStorage.setItem(VID_KEY, v);
      } catch (e2) {
        /* 저장소가 막힌 브라우저에서는 이번 방문에만 쓰입니다. */
      }
    }
    return v;
  }

  function isAdminHash() {
    return /^#admin(?:[/?]|$)/i.test(window.location.hash || "");
  }

  function device() {
    try {
      if (window.matchMedia && window.matchMedia("(pointer: coarse)").matches) return "mobile";
    } catch (e) {
      /* 무시 */
    }
    return window.innerWidth < 768 ? "mobile" : "desktop";
  }

  function currentPath() {
    var h = String(window.location.hash || "").replace(/^#\/?/, "");
    if (!h) return "work";
    return h.replace(/[?#].*$/, "").slice(0, 120);
  }

  function utm(params) {
    try {
      var p = new URLSearchParams(window.location.search || "");
      params.source = (p.get("utm_source") || "").slice(0, 80);
      params.medium = (p.get("utm_medium") || "").slice(0, 80);
    } catch (e) {
      /* 무시 */
    }
    return params;
  }

  function send(events) {
    if (disabled || !events) return;
    if (!Array.isArray(events)) events = [events];
    if (!events.length) return;
    var payload = JSON.stringify(events.length === 1 ? events[0] : { events: events });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT + "/collect", payload)) return;
    } catch (e) {
      /* 아래 fetch 로 대신 */
    }
    try {
      window
        .fetch(ENDPOINT + "/collect", {
          method: "POST",
          body: payload,
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          keepalive: true,
          mode: "cors",
          credentials: "omit"
        })
        .catch(function () {});
    } catch (e) {
      /* 무시 */
    }
  }

  /* 지금 재고 있는 스틸의 체류 구간을 pending 에 쌓습니다. */
  function finalize(now) {
    if (!state.active || state.paused || !state.project || !state.still || !state.segStart) {
      state.segStart = now;
      return;
    }
    var ms = now - state.segStart;
    state.segStart = now;
    if (ms < MIN_DWELL_MS) return;
    if (ms > MAX_DWELL_MS) ms = MAX_DWELL_MS;
    state.pending.push({
      type: "still_dwell",
      vid: vid,
      projectId: state.project,
      stillIdx: state.still,
      dwellMs: Math.round(ms),
      mode: state.mode
    });
  }

  function flush() {
    if (!state.pending.length) return;
    var events = state.pending;
    state.pending = [];
    send(events);
  }

  /* ---------------- app.js 가 부르는 공개 API ---------------- */

  /* 상세(작업물)를 열 때 — project_view 1회 + 첫 스틸 구간 시작 */
  function projectOpen(projectId, stillCount, hasAuto) {
    if (disabled) return;
    var now = Date.now();
    if (state.active) projectClose();
    if (!projectId) return;
    state.active = true;
    state.project = String(projectId).slice(0, 80);
    state.still = stillCount > 0 ? 1 : 0; // 스틸이 없는 작업물은 체류를 재지 않습니다
    state.carouselStill = state.still;
    state.mode = hasAuto && stillCount > 0 ? "auto" : "manual";
    state.paused = false;
    state.segStart = now;
    send({ type: "project_view", vid: vid, projectId: state.project, device: device() });
  }

  /* 캐러셀이 다른 스틸을 보여 줄 때 — 이전 스틸 구간 마감 후 새 구간 시작 */
  function stillShown(stillIdx, mode) {
    state.carouselStill = stillIdx;
    if (disabled || !state.active) return;
    var now = Date.now();
    finalize(now);
    flush();
    state.still = stillIdx;
    state.mode = mode === "auto" ? "auto" : "manual";
    state.segStart = now;
  }

  /* 같은 스틸을 보고 있는 중에 사용자가 손대면(auto → manual) 구간을 나눕니다 */
  function modeChange(mode) {
    if (disabled || !state.active || state.paused) return;
    if (mode !== "manual") return;
    if (state.mode !== "auto") return; // 이미 manual·lightbox 면 그대로
    var now = Date.now();
    finalize(now);
    state.mode = "manual";
    state.segStart = now;
  }

  function lightboxOpen(stillIdx) {
    if (disabled || !state.active) return;
    var now = Date.now();
    finalize(now);
    flush();
    state.mode = "lightbox";
    state.still = stillIdx || state.carouselStill || state.still;
    state.segStart = now;
  }

  function lightboxStep(stillIdx) {
    if (disabled || !state.active || state.mode !== "lightbox") return;
    if (stillIdx === state.still) return;
    var now = Date.now();
    finalize(now);
    flush();
    state.still = stillIdx;
    state.segStart = now;
  }

  function lightboxClose() {
    if (disabled || !state.active || state.mode !== "lightbox") return;
    var now = Date.now();
    finalize(now);
    flush();
    state.mode = "manual"; // 확대를 닫고 이 스틸을 눈으로 보는 동안
    state.still = state.carouselStill || state.still;
    state.segStart = now;
  }

  function projectClose() {
    if (disabled || !state.active) return;
    var now = Date.now();
    finalize(now);
    flush();
    state.active = false;
    state.project = "";
    state.still = 0;
    state.carouselStill = 0;
    state.mode = "auto";
    state.segStart = 0;
  }

  /* ---------------- 연락 링크 클릭 (이메일 · 인스타그램) ----------------
     · href 가 mailto: → "email", instagram.com 포함 → "instagram"
     · page: .site-footer 안이면 "footer", 아니면 지금 화면(about/contact/work/other)
     · capture 단계에서 전송하므로 mailto: 실행·외부 탭 이동 직전에도 유실되지 않습니다.
     ----------------------------------------------------------------- */

  function contactTargetOf(a) {
    var href = "";
    try {
      href = String(a.getAttribute("href") || "").trim();
    } catch (e) {
      href = "";
    }
    if (!href) return "";
    if (/^mailto:/i.test(href)) return "email";
    if (/instagram\.com/i.test(href)) return "instagram";
    return "";
  }

  function contactPageOf(a) {
    try {
      if (a.closest && a.closest(".site-footer")) return "footer";
    } catch (e) {
      /* 무시 */
    }
    var p = "";
    try {
      p = String(document.body.getAttribute("data-page") || "").toLowerCase();
    } catch (e) {
      p = "";
    }
    if (p === "about" || p === "contact" || p === "work") return p;
    var h = currentPath().toLowerCase();
    if (h === "about") return "about";
    if (h === "contact") return "contact";
    if (!h || h.indexOf("work") === 0) return "work";
    return "other";
  }

  function onClickCapture(e) {
    if (disabled || isAdminHash()) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var a = t.closest("a");
    if (!a) return;
    var target = contactTargetOf(a);
    if (!target) return;
    send({ type: "contact_click", vid: vid, target: target, page: contactPageOf(a) });
  }

  /* ---------------- 시작 ---------------- */

  function shutdownForAdmin() {
    if (disabled) return;
    if (state.active) projectClose();
    else flush();
    disabled = true;
    state.active = false;
  }

  function init() {
    if (window.location.protocol !== "https:" || window.location.hostname !== TRACK_HOST) {
      disabled = true; // 공개 사이트가 아니면 아무 것도 보내지 않습니다
      return;
    }
    if (isAdminHash()) {
      disabled = true;
      return;
    }

    vid = readVid();

    // 방문(visit) — 탭 세션(새 탭·새 방문)에 한 번
    var already = false;
    try {
      already = window.sessionStorage.getItem(VISIT_KEY) === "1";
      if (!already) window.sessionStorage.setItem(VISIT_KEY, "1");
    } catch (e) {
      already = false;
    }
    if (!already) {
      var u = utm({ source: "", medium: "" });
      send({
        type: "visit",
        vid: vid,
        path: currentPath(),
        ref: document.referrer || "",
        utm_source: u.source,
        utm_medium: u.medium,
        device: device()
      });
    }

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        if (state.active && !state.paused) {
          finalize(Date.now());
          flush();
          state.paused = true;
        }
      } else if (state.paused) {
        state.paused = false;
        state.segStart = Date.now();
      }
    });

    window.addEventListener("pagehide", function () {
      if (state.active && !state.paused) {
        finalize(Date.now());
        flush();
      }
    });

    window.addEventListener("hashchange", function () {
      if (isAdminHash()) shutdownForAdmin();
    });

    document.addEventListener("click", onClickCapture, true);
  }

  window.PortfolioAnalytics = {
    projectOpen: projectOpen,
    stillShown: stillShown,
    modeChange: modeChange,
    lightboxOpen: lightboxOpen,
    lightboxStep: lightboxStep,
    lightboxClose: lightboxClose,
    projectClose: projectClose
  };

  init();
})();
