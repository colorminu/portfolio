/* =========================================================
   app.js  —  화면을 그리는 코드
   ---------------------------------------------------------
   ★ 이 파일은 직접 수정하지 않아도 됩니다.
     내용을 바꾸고 싶으면 site-config.js / projects.js 를 고치세요.
   ★ 영상 주소(유튜브·비메오)는 toEmbed() 가 자동으로
     재생 가능한 주소(iframe)로 바꿔줍니다.
   ========================================================= */
(function () {
  "use strict";

  /* ---------------- 0. 작은 도구들 ---------------- */

  function txt(v) {
    return v === null || v === undefined ? "" : String(v).trim();
  }

  function has(v) {
    return txt(v) !== "";
  }

  function esc(v) {
    return txt(v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function parseQuery(qs) {
    var out = {};
    if (!qs) return out;
    qs.split("&").forEach(function (pair) {
      if (!pair) return;
      var i = pair.indexOf("=");
      var k = i < 0 ? pair : pair.slice(0, i);
      var v = i < 0 ? "" : pair.slice(i + 1);
      try {
        out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " "));
      } catch (e) {
        out[k] = v;
      }
    });
    return out;
  }

  // "90" / "1m30s" / "1h2m3s" → 초 (숫자)
  function parseTimecode(v) {
    var s = txt(v);
    if (!s) return 0;
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    var m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (!m) return 0;
    return parseInt(m[1] || "0", 10) * 3600 + parseInt(m[2] || "0", 10) * 60 + parseInt(m[3] || "0", 10);
  }

  /* ---------------- 1. 영상 주소 → 임베드 주소 ---------------- */
  /*  지원하는 형태
      · https://youtu.be/VIDEOID
      · https://www.youtube.com/watch?v=VIDEOID  (t=90, start=90 같은 시작 시간 포함)
      · https://www.youtube.com/shorts/VIDEOID
      · https://www.youtube.com/embed/VIDEOID
      · https://www.youtube.com/live/VIDEOID
      · https://vimeo.com/123456789
      · https://vimeo.com/123456789/abcdef1234   (비공개 해시 링크)
      · https://player.vimeo.com/video/123456789?h=abcdef1234
  */
  function toEmbed(rawUrl) {
    var s = txt(rawUrl);
    if (!s) return null;

    var m = s.match(/^(?:https?:\/\/)?([^\/?#]+)([^?#]*)(?:\?([^#]*))?(?:#.*)?$/i);
    if (!m) return null;

    var host = m[1].toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
    var path = m[2] || "/";
    var query = parseQuery(m[3] || "");
    var start = parseTimecode(query.t || query.start || "");

    /* --- YouTube --- */
    if (
      host === "youtu.be" ||
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      var yid = "";
      if (host === "youtu.be") {
        yid = (path.split("/")[1] || "").split("&")[0];
      } else if (/^\/watch/i.test(path)) {
        yid = query.v || "";
      } else {
        var ym = path.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
        if (ym) yid = ym[1];
      }
      if (!/^[A-Za-z0-9_-]{11}$/.test(yid)) return null;

      // 자막 자동 켜짐 방지(cc_load_policy=0), 특수효과·카드 숨김(iv_load_policy=3),
      // 관련 영상 숨김(rel=0), 고화질 우선(vq=hd1080)
      var yq = "rel=0&modestbranding=1&playsinline=1&cc_load_policy=0&iv_load_policy=3&vq=hd1080";
      if (start > 0) yq += "&start=" + start;

      // 표준 www.youtube.com 임베드를 씁니다.
      // youtube-nocookie.com 은 쿠키·로그인 세션을 차단해, 모바일 통신사 IP·iOS(ITP) 에서
      // 유튜브가 「로그인하여 봇이 아님을 확인하세요」 화면을 띄우는 일이 있습니다.
      return {
        provider: "youtube",
        id: yid,
        embed: "https://www.youtube.com/embed/" + yid + "?" + yq,
        source: s
      };
    }

    /* --- Vimeo --- */
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      var vid = "";
      var hash = txt(query.h);

      if (host === "player.vimeo.com") {
        var pm = path.match(/^\/video\/(\d+)/);
        if (pm) vid = pm[1];
      } else {
        var vm = path.match(/^\/(\d+)(?:\/([A-Za-z0-9]+))?/);
        if (vm) {
          vid = vm[1];
          hash = hash || txt(vm[2]);
        } else {
          // /channels/... , /groups/... , /showcase/... , /album/... 형태
          var vm2 = path.match(/(\d{6,})(?:\/([A-Za-z0-9]+))?$/);
          if (vm2) {
            vid = vm2[1];
            hash = hash || txt(vm2[2]);
          }
        }
      }
      if (!/^\d+$/.test(vid)) return null;

      var vq = "dnt=1&title=0&byline=0&portrait=0";
      if (hash) vq = "h=" + encodeURIComponent(hash) + "&" + vq;

      return {
        provider: "vimeo",
        id: vid,
        embed: "https://player.vimeo.com/video/" + vid + "?" + vq,
        source: s
      };
    }

    return null;
  }

  // 검증용으로 밖에서도 쓸 수 있게 열어둡니다. (사이트 화면에는 영향 없음)
  if (typeof window !== "undefined") {
    window.PortfolioCore = {
      toEmbed: toEmbed,
      parseTimecode: parseTimecode,
      buildCard: cardHTML,
      buildProject: projectHTML,
      getVideos: projectVideos
    };
  }

  if (typeof document === "undefined") return;

  /* ---------------- 2. 상태 ---------------- */

  var SITE = {};
  var PROJECTS = [];

  var state = {
    page: null, // work | about | contact
    booted: false, // 첫 페이지가 화면에 붙었는지 (첫 진입은 퇴장 모션 없이 바로)
    intro: false, // 첫 하드 로드 커튼·스태거 인트로 진행 중
    pageLeaveTimer: null,
    pageEnterTimer: null,
    view: "2", // Work 보기: "1" | "2" | "3" | "4" (localStorage 에 저장)
    filter: "All",
    index: -1,
    gallery: [],
    gIndex: 0,
    focusBack: null,
    lbBack: null,
    baseTitle: "",
    videoBack: null,
    stepSlider: null,
    stepVideoSlider: null,
    pauseSlider: null,
    resumeSlider: null,
    stopSlider: null
  };

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }

  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function getPath(obj, path) {
    var parts = path.split(".");
    var cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || typeof cur !== "object") return "";
      cur = cur[parts[i]];
    }
    return cur;
  }

  var ALLOW_EMBED =
    "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

  /* ---------------- 2-1. 모션 도우미 (Electric Colour 모션 언어) ---------------- */

  function isReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  // 이미지 로드 페이드인 — 로드된 <img> 에만 .is-loaded 를 붙입니다 (CSS: html.img-fade ...)
  // 카드 이미지가 로드되면 부모 .card-media 에 .is-img-ready 를 붙여 로딩 중 톤(#0f0f0f)을
  // 순수 블랙(#000)으로 되돌립니다. (contain 좌우 여백이 페이지 배경과 완전히 어우러지도록)
  function markImgLoaded(img) {
    img.classList.add("is-loaded");
    img.classList.remove("is-broken");
    var media = img.closest ? img.closest(".card-media") : null;
    if (media) media.classList.add("is-img-ready");
  }

  function markLoadedImages(root) {
    $$("img", root || document).forEach(function (img) {
      if (img.complete && img.naturalWidth > 0) markImgLoaded(img);
    });
  }

  function bindImageFade() {
    document.addEventListener(
      "load",
      function (e) {
        var t = e.target;
        if (t && t.tagName === "IMG") markImgLoaded(t);
      },
      true
    );
    document.addEventListener(
      "error",
      function (e) {
        var t = e.target;
        if (t && t.tagName === "IMG") {
          t.classList.remove("is-loaded");
          var media = t.closest ? t.closest(".card-media") : null;
          if (media) media.classList.remove("is-img-ready");
        }
      },
      true
    );
    markLoadedImages(document);
  }

  // 스태거 지연 — transition-delay 를 잠깐 넣었다가 전환이 끝나고 정리합니다.
  function staggerDelay(el, ms) {
    if (!(ms > 0)) return;
    var val = ms + "ms";
    el.style.transitionDelay = val;
    window.setTimeout(function () {
      if (el.style.transitionDelay === val) el.style.transitionDelay = "";
    }, ms + 1600);
  }

  // 첫 진입 커튼 — EC loading-wrapper 처럼 검은 커튼이 아래→위로 걷혀 페이지를 드러냅니다.
  // html.is-intro 가 켜져 있는 동안 페이지 요소 스태거가 커튼 뒤(0.38s)로 미뤄집니다.
  function startIntroCurtain() {
    if (isReducedMotion()) return;
    var root = document.documentElement;
    var curtain = document.createElement("div");
    curtain.className = "page-curtain";
    curtain.setAttribute("aria-hidden", "true");
    document.body.appendChild(curtain);
    void curtain.offsetWidth;
    window.setTimeout(function () {
      curtain.classList.add("is-lifting");
    }, 60);
    window.setTimeout(function () {
      if (curtain.parentNode) curtain.parentNode.removeChild(curtain);
    }, 1050);
    window.setTimeout(function () {
      root.classList.remove("is-intro");
    }, 1800);
  }

  /* ---------------- 3. 시작 ---------------- */

  function init() {
    document.documentElement.classList.add("img-fade");
    SITE = (typeof window.SITE === "object" && window.SITE) || {};
    var raw = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];
    // published === false 인 작업물은 비공개 — 목록·필터·상세 주소(#work/{id}) 어디에도 노출하지 않습니다.
    // published 값이 없는 기존 작업물은 공개(true)로 취급합니다.
    PROJECTS = raw.filter(function (p) {
      return p && has(p.title) && p.published !== false;
    });

    // 상단 고정(pinned: true) 작업물은 카테고리 필터와 무관하게 항상 맨 앞에 배치합니다.
    // (고정끼리 / 미고정끼리 각 그룹 안의 순서는 projects.js 순서 그대로 유지)
    // 공개 화면에는 고정 표시·배지를 붙이지 않고 이미지만 깔끔하게 보여 줍니다.
    PROJECTS = PROJECTS.filter(function (p) { return p.pinned === true; }).concat(
      PROJECTS.filter(function (p) { return p.pinned !== true; })
    );

    state.baseTitle = document.title;
    state.view = readStoredView();

    bindSiteText();
    renderShowreel();
    renderFilters();
    renderWork();
    renderAbout();
    renderFooter();

    bindHeader();
    bindNav();
    bindViewSwitch();
    bindFooter();
    bindKeys();
    bindLightbox();
    bindVideoModal();
    bindBrokenImages();
    bindImageFade();
    bindImageProtection();

    applyFilter();
    applyView();
    observeReveal();

    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", route);

    // 첫 하드 로드(해시 라우팅이 아닌 페이지 열기)에서만 로딩 커튼·인트로 스태거를 재생합니다.
    // #admin 으로 바로 들어오거나 prefers-reduced-motion 이면 생략.
    var hash0 = String(window.location.hash || "").replace(/^#\/?/, "");
    state.intro = !isReducedMotion() && !/^admin/i.test(hash0);
    if (state.intro) document.documentElement.classList.add("is-intro");

    route();
    state.intro = false;
    if (document.documentElement.classList.contains("is-intro")) startIntroCurtain();
  }

  /* ---------------- 4. 공통 텍스트 바인딩 ---------------- */

  function bindSiteText() {
    $$("[data-site]").forEach(function (el) {
      var val = getPath(SITE, el.getAttribute("data-site"));
      if (has(val)) el.textContent = txt(val);
    });
  }

  /* ---------------- 5. Showreel ---------------- */

  function renderShowreel() {
    var box = $("#showreel-frame");
    if (!box) return;

    var reel = SITE.showreel || {};
    var meta = $("#showreel-meta");
    if (meta) {
      meta.textContent = [txt(reel.title), txt(reel.duration), txt(reel.note)]
        .filter(has)
        .join("  ·  ");
    }

    var poster = has(reel.poster)
      ? '<img src="' + esc(reel.poster) + '" alt="" aria-hidden="true" draggable="false">'
      : "";

    var v = toEmbed(reel.url);

    if (v) {
      box.innerHTML =
        '<button class="reel-poster" type="button" id="reel-play" aria-label="쇼릴 재생">' +
        poster +
        '<span class="reel-play" aria-hidden="true"></span>' +
        '<span class="reel-hint">Play showreel</span>' +
        "</button>";

      var btn = $("#reel-play");
      if (btn) {
        btn.addEventListener("click", function () {
          box.innerHTML =
            '<div class="reel-embed"><iframe src="' + esc(v.embed) + '" title="' +
            esc(reel.title || "Showreel") + '" allow="' + ALLOW_EMBED +
            '" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>';
        });
      }
      return;
    }

    box.innerHTML =
      '<div class="reel-placeholder">' +
      poster +
      '<span class="reel-placeholder-inner">' +
      '<span class="reel-placeholder-k">Showreel</span>' +
      '<span class="reel-placeholder-v">Coming soon</span>' +
      "</span>" +
      "</div>";
  }

  /* ---------------- 7. Work : 필터 ---------------- */

  function categories() {
    var order = Array.isArray(SITE.categories) ? SITE.categories : [];
    var out = [];
    order.forEach(function (c) {
      c = txt(c);
      if (c && out.indexOf(c) < 0) out.push(c);
    });
    PROJECTS.forEach(function (p) {
      var c = txt(p.category);
      if (c && out.indexOf(c) < 0) out.push(c);
    });
    return out;
  }

  function renderFilters() {
    var box = $("#filters");
    if (!box) return;

    box.innerHTML = ["All"].concat(categories()).map(function (c) {
      var on = c === state.filter;
      return (
        '<button class="filter' + (on ? " is-active" : "") + '" type="button" data-filter="' +
        esc(c) + '" aria-pressed="' + (on ? "true" : "false") + '">' + esc(c) + "</button>"
      );
    }).join("");

    box.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest(".filter") : null;
      if (!btn) return;
      state.filter = btn.getAttribute("data-filter") || "All";
      $$(".filter", box).forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      applyFilter();
    });
  }

  /* ---------------- 8. Work : 그리드 ---------------- */

  /* 목록 카드에는 평소 글자 없이 스틸 이미지만 보입니다. (제목은 aria-label·alt 로 남기고,
     호버 기기(@media (hover: hover))에서만 카드 위에 프로젝트명이 떠오릅니다 — CSS .card-title) */
  /* 첫 화면을 덮는 상위 카드(모바일 2열 기준 첫 12장, 고정 pinned 포함)는 지연 로딩을 끄고
     즉시 불러옵니다. 그중 가장 먼저 보이는 4장에는 fetchpriority="high" 로 우선순위를 줍니다. */
  var EAGER_CARD_COUNT = 12;
  var HIGH_PRIORITY_CARD_COUNT = 4;

  function cardHTML(p, i) {
    var wide = txt(p.size).toLowerCase() === "wide";
    var imgLoading =
      i < EAGER_CARD_COUNT
        ? ' loading="eager"' + (i < HIGH_PRIORITY_CARD_COUNT ? ' fetchpriority="high"' : "")
        : ' loading="lazy"';
    var cover = projectCover(p);
    // 공개 스틸이 하나도 없고 대표 스틸도 비공개면 보여 줄 이미지가 없으므로 빈 타일 + 제목으로 둡니다.
    var media = cover
      ? '<span class="card-media"><img src="' + esc(cover) + '" alt="' + esc(p.title) +
        ' 스틸"' + imgLoading + ' decoding="async" draggable="false">' +
        '<span class="card-title" aria-hidden="true">' + esc(p.title) + "</span></span>"
      : '<span class="card-media card-media--empty"><span class="card-title" aria-hidden="true">' + esc(p.title) + "</span></span>";
    return (
      '<article class="card' + (wide ? " card--wide" : "") + '" data-reveal>' +
      '<button class="card-btn" type="button" data-index="' + i + '" aria-label="' + esc(p.title) + ' 프로젝트 열기">' +
      media +
      "</button>" +
      "</article>"
    );
  }

  function renderWork() {
    var grid = $("#work-grid");
    if (!grid) return;

    grid.innerHTML = PROJECTS.map(cardHTML).join("");

    grid.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest(".card-btn") : null;
      if (!btn) return;
      goDetail(parseInt(btn.getAttribute("data-index"), 10));
    });
  }

  function applyFilter() {
    var shown = 0;
    var entering = [];
    $$("#work-grid .card").forEach(function (card) {
      var btn = card.querySelector(".card-btn");
      var p = PROJECTS[parseInt(btn.getAttribute("data-index"), 10)] || {};
      var on = state.filter === "All" || txt(p.category) === state.filter;
      var wasHidden = card.hidden;
      card.hidden = !on;
      if (on) {
        shown++;
        // 방금 숨김에서 돌아온 카드 + 아직 한 번도 등장하지 않은 카드가 스태거 대상입니다.
        if (wasHidden || !card.classList.contains("is-visible")) entering.push(card);
      }
    });

    var empty = $("#work-empty");
    if (empty) empty.hidden = shown !== 0;

    // 필터로 새로 나타나는 카드 — EC 스태거처럼 0.045s 간격으로 차례로 떠오릅니다.
    var reduce = isReducedMotion();
    if (entering.length && state.booted) {
      if (reduce) {
        entering.forEach(function (card) {
          card.classList.add("is-visible");
        });
      } else {
        var grid = $("#work-grid");
        entering.forEach(function (card) {
          card.classList.add("is-snap");
          card.classList.remove("is-visible");
        });
        if (grid) void grid.offsetWidth;
        entering.forEach(function (card, i) {
          staggerDelay(card, Math.min(i, 10) * 45);
          card.classList.remove("is-snap");
          card.classList.add("is-visible");
        });
      }
    }

    if (state.booted) revealInView();
  }

  /* 화면에 이미 들어와 있는 카드는 스크롤 없이 등장합니다.
     baseDelay(ms) 를 넘기면 카드들이 EC 히어로 인트로처럼 stepMs 간격으로 스태거 등장합니다.
     (기본 55ms·최대 10장 — 첫 진입만 30ms·최대 8장으로 짧게 쓰도록 호출부에서 넘깁니다)
     replay=true 면 화면 안의 카드 중 이미 보이던 것도 한 번 더 스태거로 재생합니다(페이지 전환). */
  function revealInView(baseDelay, replay, stepMs, capIndex) {
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    var reduce = isReducedMotion();
    var base = typeof baseDelay === "number" && !reduce ? baseDelay : -1;
    var step = typeof stepMs === "number" ? stepMs : 55;
    var cap = typeof capIndex === "number" ? capIndex : 10;
    var cards = $$("#work-grid .card").filter(function (card) {
      if (card.hidden) return false;
      var rect = card.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false; // 숨겨진 페이지
      if (!(rect.top < vh && rect.bottom > 0)) return false;
      if (card.classList.contains("is-visible") && !replay) return false;
      return true;
    });
    if (!cards.length) return;

    if (base >= 0 && replay) {
      cards.forEach(function (card) {
        card.classList.add("is-snap");
        card.classList.remove("is-visible");
      });
      var grid = $("#work-grid");
      if (grid) void grid.offsetWidth; // 스냅 상태를 먼저 반영해야 0 → 1 전환이 다시 보입니다.
      cards.forEach(function (card, i) {
        staggerDelay(card, base + Math.min(i, cap) * step);
        card.classList.remove("is-snap");
        card.classList.add("is-visible");
      });
      return;
    }

    cards.forEach(function (card, i) {
      if (base >= 0) staggerDelay(card, base + Math.min(i, cap) * step);
      card.classList.add("is-visible");
    });
  }

  /* ---------------- 8-1. 페이지 라우팅 ---------------- */
  /*  해시 주소로 화면을 고릅니다.
      · #work            → Work 목록 (빈 해시·모르는 해시도 Work = 기본 화면)
      · #work/{id}       → Work 위에 해당 작업물 상세
      · #about           → About
      · #contact         → Contact
      · #admin           → 관리자(admin.js 가 처리). 페이지는 그대로 둠
  */

  var PAGES = ["work", "about", "contact"];

  function parseRoute() {
    var h = String(window.location.hash || "").replace(/^#\/?/, "");
    if (!h) return { page: "work", id: "", admin: false };
    if (/^admin(?:\/|$)/i.test(h)) return { page: null, id: "", admin: true };

    var m = h.match(/^work(?:\/(.+?))?\/?$/i);
    if (m) {
      var id = "";
      if (m[1]) {
        try {
          id = decodeURIComponent(m[1]);
        } catch (e) {
          id = m[1];
        }
      }
      return { page: "work", id: id, admin: false };
    }
    if (/^about\/?$/i.test(h)) return { page: "about", id: "", admin: false };
    if (/^contact\/?$/i.test(h)) return { page: "contact", id: "", admin: false };
    return { page: "work", id: "", admin: false };
  }

  function projectSlug(p, i) {
    var id = txt(p && p.id);
    return id || String(i);
  }

  function findProjectIndex(id) {
    var s = txt(id);
    if (!s) return -1;
    for (var i = 0; i < PROJECTS.length; i++) {
      if (projectSlug(PROJECTS[i], i) === s) return i;
    }
    if (/^\d+$/.test(s)) {
      var n = parseInt(s, 10);
      if (n >= 0 && n < PROJECTS.length) return n;
    }
    return -1;
  }

  function detailHash(index) {
    return "#work/" + encodeURIComponent(projectSlug(PROJECTS[index], index));
  }

  function setHashSilently(hash) {
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search + hash);
    } catch (e) {
      if (window.location.hash !== hash) window.location.hash = hash;
    }
  }

  function pageTitle() {
    // 문서 제목은 index.html 의 <title> 하나("Colorist · Seong Minwoo")로 고정합니다.
    // Work·About·Contact 어느 화면이든 탭 제목을 바꾸지 않습니다.
    return state.baseTitle || "Colorist · Seong Minwoo";
  }

  function brandName() {
    var base = state.baseTitle || "Colorist · Seong Minwoo";
    var parts = base.split(" · ");
    return parts.length > 1 ? parts[parts.length - 1] : base;
  }

  function syncNav(page) {
    $$(".site-nav a[data-nav]").forEach(function (a) {
      var on = a.getAttribute("data-nav") === page;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });

    // 모바일 메뉴가 열린 상태로 페이지가 바뀌면 닫아 줍니다.
    var nav = $("#site-nav");
    var toggle = $("#nav-toggle");
    if (nav && nav.classList.contains("is-open")) {
      nav.classList.remove("is-open");
      if (toggle) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "메뉴 열기");
      }
    }
  }

  function showPage(page) {
    if (PAGES.indexOf(page) < 0) page = "work";
    var changed = state.page !== page;
    var first = !state.booted;
    var wasIntro = state.intro;

    // 같은 페이지로의 중복 호출(해시 변경 때 hashchange 와 popstate 가 함께 오거나,
    // 상세 열기·닫기처럼 페이지가 그대로인 경우)에는 전환 모션을 다시 재생하거나
    // 진행 중인 퇴장 모션을 끊지 않습니다.
    if (!changed && !first) return;

    state.page = page;
    document.body.setAttribute("data-page", page);
    syncNav(page);

    var secs = $$(".page[data-page]");
    var cur = null;
    var next = null;
    secs.forEach(function (sec) {
      if (sec.getAttribute("data-page") === page) next = sec;
      else if (!sec.hasAttribute("hidden")) cur = sec;
    });

    if (state.pageLeaveTimer) {
      clearTimeout(state.pageLeaveTimer);
      state.pageLeaveTimer = null;
    }
    if (state.pageEnterTimer) {
      clearTimeout(state.pageEnterTimer);
      state.pageEnterTimer = null;
    }
    secs.forEach(function (sec) {
      sec.classList.remove("is-leaving", "is-entering");
    });

    function commit() {
      secs.forEach(function (sec) {
        var on = sec.getAttribute("data-page") === page;
        if (on) sec.removeAttribute("hidden");
        else sec.setAttribute("hidden", "");
      });

      var enterBase = 0;
      var enterStep = 55;
      var enterCap = 10;
      if (next) {
        void next.offsetWidth; // 숨김→표시 스타일을 먼저 반영해야 pageIn·스태거가 다시 재생됩니다.
        next.classList.add("is-entering");
        // 첫 진입(intro)은 커튼이 걷히는 동안(200ms)부터 짧은 간격(30ms, 최대 8장)으로 빠르게
        // 떠올라 첫 화면 카드들이 거의 동시에 모습을 드러냅니다. 페이지 전환은 기존 간격(55ms) 유지.
        enterBase = wasIntro ? 200 : 60;
        enterStep = wasIntro ? 30 : 55;
        enterCap = wasIntro ? 8 : 10;
        state.pageEnterTimer = window.setTimeout(function () {
          state.pageEnterTimer = null;
          next.classList.remove("is-entering");
        }, 2600);
      }

      state.booted = true;
      if (changed && !first) scrollToTopInstant();
      revealInView(enterBase, page === "work", enterStep, enterCap);
    }

    // 페이지 전환: 이전 페이지가 0.24s 퇴장(빠른 페이드·미세 상승)한 뒤 새 페이지가 스태거로 들어옵니다.
    if (changed && !first && cur && !isReducedMotion()) {
      cur.classList.add("is-leaving");
      state.pageLeaveTimer = window.setTimeout(function () {
        state.pageLeaveTimer = null;
        cur.classList.remove("is-leaving");
        commit();
      }, 240);
    } else {
      commit();
    }
  }

  /* 페이지를 바꿀 때는 부드러운 스크롤 없이 바로 맨 위로 (이전 페이지 스크롤 위치가 비치지 않도록) */
  function scrollToTopInstant() {
    var root = document.documentElement;
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = prev;
  }

  function route() {
    var r = parseRoute();

    /* #admin: 페이지는 그대로 두고, 첫 진입이면 Work 를 깔아 둡니다. */
    if (r.admin) {
      if (!state.page) showPage("work");
      return;
    }

    showPage(r.page);

    var idx = r.page === "work" && r.id ? findProjectIndex(r.id) : -1;

    if (idx >= 0) {
      if (state.index !== idx || !isProjectOpen()) openProject(idx);
      return;
    }

    if (isProjectOpen()) closeProject();
    if (r.page === "work" && r.id) setHashSilently("#work"); // 없는 작업물 주소 → 목록만
    document.title = pageTitle(state.page);
  }

  /* 카드 클릭 → 상세 주소로 이동(히스토리에 남아 뒤로가기로 목록 복귀) */
  function goDetail(index) {
    if (!(index >= 0 && index < PROJECTS.length)) return;
    var hash = detailHash(index);
    if (window.location.hash === hash) {
      route();
      return;
    }
    window.location.hash = hash;
  }

  /* 상세 안에서 이전/다음 → 주소만 바꿔 끼워 히스토리를 쌓지 않음 */
  function replaceDetail(index) {
    if (!(index >= 0 && index < PROJECTS.length)) return;
    setHashSilently(detailHash(index));
    route();
  }

  /* 상세 닫기 → 목록(#work). 히스토리에 상세가 다시 남지 않게 replace */
  function closeDetail() {
    setHashSilently("#work");
    route();
  }

  /* ---------------- 8-2. Work 보기 전환 (1열 / 2열 / 3열 / 4열) ---------------- */

  var VIEW_KEY = "portfolio.workView";
  var VIEWS = ["1", "2", "3", "4"];
  var VIEW_NARROW = 720; // 이 폭 이하(모바일)에서는 1열·2열·3열만 (4열 저장값은 2열로 보여줌)

  function readStoredView() {
    try {
      var v = window.localStorage.getItem(VIEW_KEY);
      if (VIEWS.indexOf(v) >= 0) return v;
    } catch (e) {
      /* 저장소를 못 쓰는 환경 */
    }
    return "2";
  }

  function storeView(v) {
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch (e) {
      /* noop */
    }
  }

  function isNarrowView() {
    var w = window.innerWidth || document.documentElement.clientWidth || 0;
    return w > 0 && w <= VIEW_NARROW;
  }

  function effectiveView() {
    return state.view === "4" && isNarrowView() ? "2" : state.view;
  }

  function applyView() {
    var eff = effectiveView();
    var grid = $("#work-grid");
    if (grid) grid.setAttribute("data-cols", eff);
    $$("#view-switch .view-btn").forEach(function (btn) {
      var on = btn.getAttribute("data-view") === eff;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    if (state.booted) revealInView();
  }

  function bindViewSwitch() {
    var box = $("#view-switch");
    if (!box) return;

    box.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest(".view-btn") : null;
      if (!btn) return;
      var v = btn.getAttribute("data-view");
      if (VIEWS.indexOf(v) < 0) return;
      state.view = v;
      storeView(v);
      applyView();
    });

    if (window.matchMedia) {
      var mq = window.matchMedia("(max-width: " + VIEW_NARROW + "px)");
      var onChange = function () { applyView(); };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  /* ---------------- 9. About / Footer ---------------- */

  function listHTML(items) {
    return (Array.isArray(items) ? items : [])
      .filter(has)
      .map(function (t) {
        return "<span>" + esc(t) + "</span>";
      })
      .join("");
  }

  function renderAbout() {
    var about = SITE.about || {};

    var bio = $("#about-bio");
    if (bio) {
      /* 문단마다 한글 포함 여부로 언어를 자동 판별합니다. 별도 표식 없이도
         영문 → 한글 경계에 여백·구분선 클래스를 주어 #admin 편집(빈 줄 구분)과 충돌하지 않습니다.
         공개 화면은 저장 순서와 관계없이 항상 영문 블록(위) → 한글 블록(아래) 순서로 그립니다.
         (#admin 에서 다시 저장해 한글이 앞에 와도 순서가 되돌아가지 않도록 렌더링에서 보장) */
      var hasHangul = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
      var bioParas = (Array.isArray(about.bio) ? about.bio : [])
        .filter(has)
        .map(function (t) {
          return { text: t, ko: hasHangul.test(t) };
        });
      var bioOrdered = bioParas
        .filter(function (p) { return !p.ko; })
        .concat(bioParas.filter(function (p) { return p.ko; }));
      var prevKo = null;
      var bioHTML = bioOrdered
        .map(function (p) {
          var ko = p.ko;
          var cls = ko ? "is-lang-ko" : "is-lang-en";
          if (ko && prevKo === false) cls += " is-lang-start";
          prevKo = ko;
          return "<p class=\"" + cls + "\" lang=\"" + (ko ? "ko" : "en") + "\">" + esc(p.text) + "</p>";
        })
        .join("");
      bio.innerHTML = bioHTML;
    }

    var tools = $("#about-tools");
    if (tools) tools.innerHTML = listHTML(about.tools);

    var career = $("#about-career");
    // Career 는 about.showCareer === false 이면 공개 화면에서 숨깁니다. (데이터 · 관리자 화면은 유지)
    var showCareer = about.showCareer !== false;
    var careerList = $("#about-career-list");
    if (careerList) careerList.hidden = !showCareer;
    if (career) career.innerHTML = showCareer ? listHTML(about.career) : "";
    var aboutLists = $(".about-lists");
    if (aboutLists) aboutLists.classList.toggle("is-career-hidden", !showCareer);

    var clients = $("#about-clients");
    if (clients) clients.innerHTML = listHTML(about.clients);

    var gallery = $("#about-gallery");
    if (gallery) {
      var shots = (Array.isArray(about.gallery) ? about.gallery : []).filter(has);
      /* 예전 단일 프로필 사진(about.portrait)만 남아 있는 설정도 그대로 보여 줍니다. */
      if (!shots.length && has(about.portrait)) shots = [about.portrait];
      gallery.innerHTML = shots
        .map(function (src, i) {
          return (
            '<figure class="about-shot"><img src="' +
            esc(src) +
            '" alt="About 사진 ' +
            (i + 1) +
            '" loading="lazy" draggable="false"></figure>'
          );
        })
        .join("");
      gallery.hidden = !shots.length;
      var aboutGrid = gallery.closest ? gallery.closest(".about-grid") : null;
      if (aboutGrid) aboutGrid.classList.toggle("is-gallery-empty", !shots.length);
    }
  }

  function renderFooter() {
    var mail = $("#footer-mail");
    if (mail) {
      if (has(SITE.email)) {
        mail.href = "mailto:" + txt(SITE.email);
        mail.textContent = txt(SITE.email);
      } else {
        mail.hidden = true;
      }
    }

    var links = $("#footer-links");
    if (links) {
      /* Contact 링크의 Email · Instagram 은 글자 라벨 대신 모노톤 아이콘으로 보여 줍니다. */
      var linkIcons = {
        mail:
          '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
          '<rect x="1.8" y="4" width="16.4" height="12" rx="2"/>' +
          '<path d="M2.4 5.5 10 10.8 17.6 5.5"/></svg>',
        instagram:
          '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
          '<rect x="2.4" y="2.4" width="15.2" height="15.2" rx="4.4"/>' +
          '<circle cx="10" cy="10" r="3.6"/>' +
          '<circle cx="14.7" cy="5.3" r="1.05" fill="currentColor" stroke="none"/></svg>'
      };
      function linkIconKind(l) {
        var label = txt(l.label).toLowerCase();
        var href = txt(l.href).toLowerCase();
        if (label === "email" || label === "e-mail" || /^mailto:/.test(href)) return "mail";
        if (label === "instagram" || label === "insta" || /instagram\.com/.test(href)) return "instagram";
        return "";
      }
      links.innerHTML = (Array.isArray(SITE.links) ? SITE.links : [])
        .filter(function (l) {
          return l && has(l.href);
        })
        .map(function (l) {
          var external = /^https?:/i.test(txt(l.href));
          var kind = linkIconKind(l);
          var labelHTML = kind
            ? '<span class="link-icon" aria-hidden="true">' + linkIcons[kind] + "</span>"
            : '<span class="link-label">' + esc(l.label) + "</span>";
          var ariaName = kind
            ? (txt(l.label) || (kind === "mail" ? "Email" : "Instagram")) + ": " + txt(l.text || l.href)
            : "";
          return (
            "<li><a" + (kind ? ' class="has-icon" aria-label="' + esc(ariaName) + '"' : "") +
            ' href="' + esc(l.href) + '"' +
            (external ? ' target="_blank" rel="noopener"' : "") + ">" +
            labelHTML +
            '<span class="link-text">' + esc(l.text || l.href) + "</span>" +
            "</a></li>"
          );
        })
        .join("");
    }

    var year = $("#footer-year");
    if (year) year.textContent = String(new Date().getFullYear());
  }

  /* ---------------- 10. 프로젝트 상세 ---------------- */

  /* 비공개 스틸 — project.hiddenStills = ["images/...", ...] 에 들어 있는 스틸 경로입니다.
     · 이 배열이 없는 예전 작업물은 비공개 스틸이 없는 것(전부 공개)으로 그대로 동작합니다.
     · 비공개 스틸은 공개 화면의 스틸 슬라이드·라이트박스·컬러바·영상 포스터·목록 대표 이미지에서 빠집니다.
     · 파일 자체는 지우지 않으므로 #admin에서 체크를 풀면 다시 공개됩니다. */
  function projectHiddenStills(p) {
    return (Array.isArray(p && p.hiddenStills) ? p.hiddenStills : [])
      .map(function (s) {
        return typeof s === "string" ? txt(s) : txt(s && s.src);
      })
      .filter(function (s) {
        return has(s);
      });
  }

  function isStillHidden(p, src) {
    src = txt(src);
    if (!src) return false;
    return projectHiddenStills(p).indexOf(src) >= 0;
  }

  /* 공개 화면에 보여 줄 스틸만 (비공개 스틸 제외). 스틸 번호·슬라이드·자동 넘김·라이트박스·
     컬러바·다음 스틸 선반입이 모두 이 목록을 기준으로 동작합니다. */
  function projectStills(p) {
    return (Array.isArray(p.stills) ? p.stills : [])
      .map(function (s) {
        if (typeof s === "string") return { src: s, caption: "" };
        return { src: s && s.src, caption: txt(s && s.caption) };
      })
      .filter(function (s) {
        return has(s.src) && !isStillHidden(p, s.src);
      });
  }

  /* 목록 카드·상세 대표 이미지에 쓸 공개 대표 커버.
     · 고른 대표 이미지(cover)가 비공개 스틸이면 공개 스틸 중 첫 번째가 대신하며,
     · 공개 스틸도 없으면 공개할 대표 이미지가 없는 것("")으로 돌려줍니다(깨진 이미지 방지).
     · cover 가 스틸과 무관한 별도 이미지면 비공개 대상이 아니므로 그대로 씁니다. */
  function projectCover(p) {
    p = p || {};
    var cover = txt(p.cover);
    if (cover && !isStillHidden(p, cover)) return cover;
    var stills = projectStills(p);
    if (stills.length) return stills[0].src;
    return "";
  }

  /* 영상 포스터로 보여 줄 스틸 고르기.
     · videos[].poster : "cover" 또는 이미지 경로(스틸 경로 포함), 없으면 기본
     · (예전 형식) videoPosterIndex : 스틸 번호(0부터) / "cover", videoPoster : "cover" 또는 이미지 경로
     · 비공개 스틸은 포스터로 쓰지 않고 기본(첫 공개 스틸 → 공개 대표 커버)으로 대체합니다.
     · 기본: 첫 번째 공개 스틸, 스틸도 없으면 공개 대표 이미지(cover) */
  function posterFromValue(p, val, stills) {
    stills = stills || projectStills(p);
    val = txt(val);
    if (val && isStillHidden(p, val)) val = "";
    if (val === "cover") {
      var cover = projectCover(p);
      return cover ? { src: cover, caption: "" } : null;
    }
    if (val) {
      for (var i = 0; i < stills.length; i++) {
        if (stills[i].src === val) return stills[i];
      }
      return { src: val, caption: "" };
    }
    if (stills.length) return stills[0];
    var fallbackCover = projectCover(p);
    if (fallbackCover) return { src: fallbackCover, caption: "" };
    return null;
  }

  function legacyPosterValue(p) {
    var raw = p.videoPosterIndex;
    var n = NaN;
    if (typeof raw === "number") n = raw;
    else if (typeof raw === "string" && /^\d+$/.test(txt(raw))) n = parseInt(txt(raw), 10);
    // 예전 번호는 전체 스틸 기준이므로 전체 목록에서 찾되, 비공개 스틸이면 기본값으로 돌립니다.
    var all = Array.isArray(p.stills) ? p.stills : [];
    if (n >= 0 && n < all.length) {
      var rawSrc = typeof all[n] === "string" ? txt(all[n]) : txt(all[n] && all[n].src);
      if (rawSrc && !isStillHidden(p, rawSrc)) return rawSrc;
      return "";
    }
    var direct = txt(p.videoPoster || p.videoPosterUrl);
    if (raw === "cover" || direct === "cover") return "cover";
    if (direct && isStillHidden(p, direct)) return "";
    return direct;
  }

  /* 작업물의 영상 목록 (최대 5개).
     · 새 형식: p.videos = [ { url, poster }, ... ] — 빈 칸은 없는 것으로 취급
     · 예전 형식: p.video (+ videoPosterIndex / videoPoster) 한 개도 그대로 동작 */
  function projectVideos(p) {
    p = p || {};
    var out = [];
    if (Array.isArray(p.videos)) {
      p.videos.forEach(function (item) {
        if (out.length >= 5) return;
        var u = typeof item === "string" ? txt(item) : txt(item && (item.url || item.video || item.videoUrl));
        if (!u) return;
        var v = toEmbed(u);
        if (!v) return;
        v.poster = typeof item === "string" ? "" : txt(item && (item.poster || item.videoPoster || item.videoPosterUrl));
        out.push(v);
      });
    }
    if (!out.length) {
      var legacy = toEmbed(p.video || p.videoUrl);
      if (legacy) {
        legacy.poster = legacyPosterValue(p);
        out.push(legacy);
      }
    }
    return out;
  }

  function withAutoplay(url) {
    var u = txt(url);
    if (!u) return u;
    if (/[?&]autoplay=/.test(u)) return u;
    return u + (u.indexOf("?") >= 0 ? "&" : "?") + "autoplay=1";
  }

  function projectHTML(p, index, list) {
    var all = Array.isArray(list) ? list : PROJECTS;
    var videos = projectVideos(p);
    var stills = projectStills(p);
    var hasBA = has(p.beforeImage) && has(p.afterImage);
    var parts = [];

    parts.push(
      '<div class="project-bar">' +
      '<button class="modal-close" type="button" aria-label="프로젝트 닫기">Close <span aria-hidden="true">✕</span></button>' +
      '<span class="project-count">' + (index + 1) + " / " + all.length + "</span>" +
      "</div>"
    );

    parts.push('<article class="project">');

    /* ---- 미디어 영역: 스틸 가로 슬라이드(없으면 대표 이미지) 다음에 영상 ---- */
    var media = [];

    if (stills.length) {
      var multi = stills.length > 1;
      var slideHTML = stills.map(function (s, si) {
        var label = s.caption || p.title + " 스틸 " + (si + 1);
        return (
          '<button class="still-slide" type="button" data-still="' + si + '" aria-label="' + esc(label) + ' 크게 보기">' +
          '<img src="' + esc(s.src) + '" alt="' + esc(label) + '"' + (si === 0 ? "" : ' loading="lazy"') + ' decoding="async" draggable="false">' +
          "</button>"
        );
      }).join("");

      var numHTML = multi
        ? '<div class="slider-nums" id="slider-nums" role="group" aria-label="스틸 번호">' +
          stills.map(function (s, si) {
            var label = s.caption || p.title + " 스틸 " + (si + 1);
            return (
              '<button class="still-num' + (si === 0 ? " is-active" : "") + '" type="button" data-slide-to="' + si +
              '" aria-label="' + esc(label) + ' 보기"' + (si === 0 ? ' aria-current="true"' : "") + ">" + (si + 1) + "</button>"
            );
          }).join("") +
          "</div>"
        : "";

      media.push(
        '<div class="still-carousel" id="project-stills" data-index="0" data-count="' + stills.length + '">' +
        '<div class="still-stage">' +
        '<div class="still-track" id="still-track" tabindex="0" role="group" aria-roledescription="carousel" aria-label="' +
        esc(p.title) + ' 스틸">' + slideHTML + "</div>" +
        "</div>" +
        '<div class="slider-foot">' +
        '<span class="slider-count" aria-live="polite"><b id="slider-cur">1</b> / ' + stills.length + "</span>" +
        numHTML +
        "</div>" +
        "</div>"
      );

      // 스틸 대표 8색 컬러바 — 스틸 아래, 영상(또는 프로젝트명) 위 정가운데.
      // 스틸이 0장인 작업물에는 그리지 않습니다.
      media.push(
        '<div class="still-colorbar" id="still-colorbar" aria-hidden="true">' +
        new Array(STILL_COLOR_COUNT + 1).join('<span class="still-colorbar-seg"></span>') +
        "</div>"
      );
    } else if (has(projectCover(p))) {
      // 공개 스틸이 없을 때만 대표 이미지로 대체 — 그 대표 이미지가 비공개 스틸이면 projectCover 가 "" 를 돌려줍니다.
      media.push(
        '<figure class="project-lead"><img src="' + esc(projectCover(p)) + '" alt="' +
        esc(p.title) + ' 스틸" draggable="false"></figure>'
      );
    }

    if (videos.length) {
      var multiVideo = videos.length > 1;
      var videoCards = videos.map(function (vd, vi) {
        var poster = posterFromValue(p, vd.poster, stills);
        var label = p.title + (multiVideo ? " 영상 " + (vi + 1) : " 영상");
        var card;
        if (poster) {
          var posterAlt = poster.caption || p.title + " 스틸";
          card =
            '<button class="video-poster" type="button"' + (vi === 0 ? ' id="video-poster"' : "") +
            ' data-video="' + vi + '" aria-label="' + esc(label) + ' 재생">' +
            '<span class="video-poster-frame">' +
            '<img src="' + esc(poster.src) + '" alt="' + esc(posterAlt) + '" draggable="false" decoding="async">' +
            '<span class="video-play" aria-hidden="true"></span>' +
            "</span>" +
            "</button>";
        } else {
          card =
            '<div class="video-frame">' +
            '<iframe src="' + esc(vd.embed) + '" title="' + esc(label) +
            '" allow="' + ALLOW_EMBED + '" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
            "</div>";
        }
        // 영상이 2개 이상이면 스틸 슬라이드와 같은 가로 스냅 슬라이드 한 장으로 감쌉니다.
        return multiVideo ? '<div class="video-slide">' + card + "</div>" : card;
      }).join("");

      if (multiVideo) {
        // 숫자 버튼은 스틸 슬라이드와 완전히 같은 클래스(.slider-nums / .still-num)를 써서
        // 폰트·크기·간격·활성 강조(흰색 + 글로우)가 똑같이 보이게 합니다. (자동 넘김 없음)
        var videoNumHTML =
          '<div class="slider-nums" id="video-nums" role="group" aria-label="영상 번호">' +
          videos.map(function (vd, vi) {
            return (
              '<button class="still-num' + (vi === 0 ? " is-active" : "") + '" type="button" data-video-slide-to="' + vi +
              '" aria-label="' + esc(p.title) + " 영상 " + (vi + 1) + ' 보기"' + (vi === 0 ? ' aria-current="true"' : "") + ">" + (vi + 1) + "</button>"
            );
          }).join("") +
          "</div>";
        media.push(
          '<div class="video-carousel" id="project-videos" data-index="0" data-count="' + videos.length + '">' +
          '<div class="video-stage">' +
          '<div class="video-track" id="video-track" tabindex="0" role="group" aria-roledescription="carousel" aria-label="' +
          esc(p.title) + ' 영상">' + videoCards + "</div>" +
          "</div>" +
          '<div class="slider-foot">' +
          '<span class="slider-count" aria-live="polite"><b id="video-cur">1</b> / ' + videos.length + "</span>" +
          videoNumHTML +
          "</div>" +
          "</div>"
        );
      } else {
        media.push(
          '<div class="project-video" data-count="1">' + videoCards + "</div>"
        );
      }
    }

    if (media.length) {
      // 스틸이 있으면 컬러바가 함께 들어가고, 영상이 없으면 컬러바가 마지막 요소가 됩니다.
      var mediaClass = "project-media";
      if (stills.length) {
        mediaClass += " has-colorbar";
        if (!videos.length) mediaClass += " has-colorbar-tail";
      }
      parts.push('<div class="' + mediaClass + '">' + media.join("") + "</div>");
    }

    if (hasBA) {
      parts.push(
        '<section class="project-block">' +
        '<h2 class="block-title">Before / After</h2>' +
        '<div class="ba" id="ba" style="--pos:50%">' +
        '<img class="ba-img ba-after" src="' + esc(p.afterImage) + '" alt="보정 후" draggable="false">' +
        '<img class="ba-img ba-before" src="' + esc(p.beforeImage) + '" alt="보정 전" draggable="false">' +
        '<span class="ba-line" aria-hidden="true"><span class="ba-knob"></span></span>' +
        '<span class="ba-tag ba-tag-before" aria-hidden="true">Before</span>' +
        '<span class="ba-tag ba-tag-after" aria-hidden="true">After</span>' +
        '<input class="ba-range" id="ba-range" type="range" min="0" max="100" step="0.5" value="50" aria-label="보정 전과 후를 비교하는 슬라이더">' +
        "</div>" +
        "</section>"
      );
    }

    /* ---- 하단: 크레딧 (레퍼런스 submarine9 스타일의 작고 단정한 4줄 나열) ----
       1줄 Production / Director / DP · 2줄 DI / Colorist · 3줄 Shot by / © 연도 · 4줄 Keyword
       연도는 라벨 없이 「 / © 2026」처럼 저작권 기호를 붙여 값만 붙입니다. (client 값은 화면에 표시하지 않습니다.)
       값이 빈 항목은 빼고 「 / 」로 잇습니다. 한 줄이 통째로 비면 그 줄 자체를 그리지 않습니다. */
    function creditItem(label, value) {
      if (!has(value)) return "";
      return (
        '<span class="credit-item">' +
        '<span class="credit-label">' + esc(label) + " :</span> " +
        '<span class="credit-value">' + esc(value) + "</span>" +
        "</span>"
      );
    }
    function creditLine(items) {
      var filled = items.filter(function (s) { return s; });
      if (!filled.length) return "";
      return '<p class="credit-line">' + filled.join(' <span class="credit-slash">/</span> ') + "</p>";
    }
    var shotBy = has(p.shotBy) ? p.shotBy : has(p.camera) ? p.camera : "";
    var yearItem = has(p.year)
      ? '<span class="credit-item"><span class="credit-year">© ' + esc(p.year) + "</span></span>"
      : "";
    var creditHTML = [
      [creditItem("Production", p.production), creditItem("Director", p.director), creditItem("DP", p.dp)],
      [creditItem("DI", p.di), creditItem("Colorist", p.colorist)],
      [creditItem("Shot by", shotBy), yearItem],
      [creditItem("Keyword", p.keyword)]
    ].map(creditLine).join("");

    /* ---- 프로젝트명: 미디어(스틸 슬라이드·영상) 아래, 하단 크레딧 바로 위 ---- */
    parts.push(
      '<header class="project-head">' +
      '<p class="project-kicker">' + esc(p.category) +
      (has(p.year) ? '<span class="sep">—</span>' + esc(p.year) : "") + "</p>" +
      '<h1 class="project-title">' + esc(p.title) + "</h1>" +
      "</header>"
    );

    if (creditHTML) {
      parts.push(
        '<section class="project-block project-info">' +
        '<div class="project-credits">' +
        creditHTML +
        "</div>" +
        "</section>"
      );
    }

    if (has(p.note)) {
      parts.push(
        '<section class="project-block project-note">' +
        '<h2 class="block-title">Note</h2>' +
        "<p>" + esc((p.note || "").trim()) + "</p>" +
        "</section>"
      );
    }

    if (all.length > 1) {
      var prevI = (index - 1 + all.length) % all.length;
      var nextI = (index + 1) % all.length;
      parts.push(
        '<nav class="project-nav" aria-label="다른 프로젝트">' +
        '<button type="button" class="pn pn-prev" data-go="' + prevI + '">' +
        '<span class="pn-label">Previous</span><span class="pn-title">' + esc(all[prevI].title) + "</span></button>" +
        '<button type="button" class="pn pn-next" data-go="' + nextI + '">' +
        '<span class="pn-label">Next</span><span class="pn-title">' + esc(all[nextI].title) + "</span></button>" +
        "</nav>"
      );
    }

    parts.push("</article>");
    return parts.join("");
  }

  var videoDragAt = 0; // 데스크톱 마우스로 영상을 끌어 넘긴 직후의 클릭(재생)을 무시하기 위한 시각

  function bindProject(root) {
    if (!root || root.dataset.bound === "1") return;
    root.dataset.bound = "1";

    root.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;

      if (t.closest(".modal-close")) {
        closeDetail();
        return;
      }
      var go = t.closest("[data-go]");
      if (go) {
        replaceDetail(parseInt(go.getAttribute("data-go"), 10));
        return;
      }
      var still = t.closest("[data-still]");
      if (still) {
        if (Date.now() - pinchGuardAt < 450) return; // 핀치로 손을 떼며 생긴 클릭은 무시
        state.gallery = projectStills(PROJECTS[state.index] || {});
        openLightbox(parseInt(still.getAttribute("data-still"), 10));
        return;
      }
      var vp = t.closest(".video-poster");
      if (vp) {
        if (Date.now() - videoDragAt < 500) return; // 방금 영상 슬라이드를 끌어 넘겼으면 재생하지 않음
        openVideoModal(parseInt(vp.getAttribute("data-video") || "0", 10));
        return;
      }
    });
  }

  function bindBeforeAfter(root) {
    var range = root.querySelector("#ba-range");
    var ba = root.querySelector("#ba");
    if (range && ba) {
      var sync = function () {
        ba.style.setProperty("--pos", (parseFloat(range.value) || 0) + "%");
      };
      range.addEventListener("input", sync);
      range.addEventListener("change", sync);
      sync();
    }
  }

  /* ---------------- 10-0. 스틸·라이트박스 이미지 핀치 줌 (인스타 피드 스타일) ----------------
     · 두 손가락이 닿아 벌리거나 오므리면 터치 중심점을 기준으로 1.0x ~ 3.5x 확대되고,
       두 손가락 중심이 움직이는 만큼 이미지도 따라 이동(pan)합니다.
     · 손가락을 떼는 순간 320ms expo-out(cubic-bezier(0.16, 1, 0.3, 1))으로
       scale(1) · translate(0, 0) 로 스르륵 복귀합니다.
     · 한 손가락 스와이프·스크롤·탭은 건드리지 않습니다. (터치가 정확히 2개일 때만 개입) */

  var PINCH_MIN_SCALE = 1;
  var PINCH_MAX_SCALE = 3.5;
  var PINCH_RETURN_MS = 320;
  var PINCH_RETURN_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
  var pinchGuardAt = 0; // 핀치로 손을 뗀 직후 뒤따르는 click(스틸 탭 → 라이트박스, 배경 탭 → 닫기) 무시용

  function pinchDistance(t1, t2) {
    var dx = t2.clientX - t1.clientX;
    var dy = t2.clientY - t1.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function pinchMidpoint(t1, t2) {
    return { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 };
  }

  function findTouchById(touches, id) {
    for (var i = 0; i < touches.length; i++) {
      if (touches[i].identifier === id) return touches[i];
    }
    return null;
  }

  /* container 안에서 두 손가락 핀치를 감지해 opts.resolve(...) 가 가리키는 이미지에만 변형을 적용합니다.
     opts.resolve(touches, target)   → 핀치할 <img> (없으면 null)
     opts.onStart(active)            → 핀치 시작 시 호출(반환값은 onDone 으로 전달)
     opts.onRelease(active)          → 손가락을 떼어 복귀가 시작될 때 호출
     opts.onDone(active, cancelled)  → 복귀(또는 취소) 완료 후 호출 */
  function createPinchZoom(container, opts) {
    opts = opts || {};
    var active = null; // 진행 중인 핀치
    var returning = null; // 손을 뗀 뒤 원래 크기로 복귀하는 중

    function setTransform(img, scale, tx, ty) {
      img.style.transform =
        "translate3d(" + tx.toFixed(2) + "px, " + ty.toFixed(2) + "px, 0) scale(" + scale.toFixed(4) + ")";
    }

    function clearImg(img) {
      if (!img) return;
      img.classList.remove("is-pinch-zooming", "is-pinch-returning");
      img.style.transition = "";
      img.style.transform = "";
    }

    function finishReturn(rec, cancelled) {
      if (!rec || returning !== rec) return;
      returning = null;
      if (rec.timer) {
        window.clearTimeout(rec.timer);
        rec.timer = 0;
      }
      if (rec.handler) rec.img.removeEventListener("transitionend", rec.handler);
      clearImg(rec.img);
      if (opts.onDone) opts.onDone(rec.active, !!cancelled);
    }

    function begin(e) {
      if (active) return;
      if (!e.touches || e.touches.length !== 2) return;
      var img = opts.resolve ? opts.resolve(e.touches, e.target) : null;
      if (!img) return;
      if (returning) finishReturn(returning, true);

      var t1 = e.touches[0];
      var t2 = e.touches[1];
      var d0 = pinchDistance(t1, t2);
      if (!d0 || d0 < 8) return;
      var m0 = pinchMidpoint(t1, t2);
      var rect = img.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;

      var a = {
        img: img,
        id0: t1.identifier,
        id1: t2.identifier,
        d0: d0,
        w: img.offsetWidth || rect.width || 1,
        h: img.offsetHeight || rect.height || 1,
        cx: cx,
        cy: cy,
        qx: m0.x - cx, // 처음 터치 중심이 이미지 중심에서 떨어진 위치(로컬 좌표)
        qy: m0.y - cy,
        scale: 1,
        tx: 0,
        ty: 0,
        saved: null
      };
      active = a;
      img.style.transition = "none";
      img.classList.remove("is-pinch-returning");
      img.classList.add("is-pinch-zooming");
      a.saved = opts.onStart ? opts.onStart(a) : null;
    }

    function move(e) {
      if (!active) {
        // touchstart 를 놓친 경우(두 손가락이 이미 닿은 상태)를 보완
        if (e.touches && e.touches.length === 2) begin(e);
        return;
      }
      var a = active;
      var t1 = findTouchById(e.touches, a.id0);
      var t2 = findTouchById(e.touches, a.id1);
      if (!t1 || !t2) return;
      // 핀치 중에는 브라우저 기본 핀치 확대·스크롤·슬라이더 스와이프를 막습니다.
      if (e.cancelable) e.preventDefault();

      var scale = pinchDistance(t1, t2) / a.d0;
      if (scale < PINCH_MIN_SCALE) scale = PINCH_MIN_SCALE;
      else if (scale > PINCH_MAX_SCALE) scale = PINCH_MAX_SCALE;

      var m = pinchMidpoint(t1, t2);
      var tx = m.x - a.cx - scale * a.qx;
      var ty = m.y - a.cy - scale * a.qy;

      // 확대된 이미지가 원래 프레임 밖으로 완전히 빠져나가지 않도록 이동 범위만 제한합니다.
      var maxTx = (a.w * (scale - 1)) / 2;
      var maxTy = (a.h * (scale - 1)) / 2;
      if (tx > maxTx) tx = maxTx;
      else if (tx < -maxTx) tx = -maxTx;
      if (ty > maxTy) ty = maxTy;
      else if (ty < -maxTy) ty = -maxTy;

      a.scale = scale;
      a.tx = tx;
      a.ty = ty;
      setTransform(a.img, scale, tx, ty);
    }

    function end(e) {
      if (!active) return;
      if (e && e.type !== "touchcancel" && e.touches && e.touches.length >= 2) return;
      var a = active;
      active = null;
      pinchGuardAt = Date.now();

      var img = a.img;
      img.classList.remove("is-pinch-zooming");
      img.classList.add("is-pinch-returning");
      img.style.transition = "transform " + PINCH_RETURN_MS + "ms " + PINCH_RETURN_EASE;
      setTransform(img, 1, 0, 0);

      var rec = { active: a, img: img, timer: 0, handler: null };
      returning = rec;
      rec.handler = function (ev) {
        if (!ev || ev.target !== img) return;
        if (ev.propertyName && ev.propertyName !== "transform") return;
        finishReturn(rec, false);
      };
      img.addEventListener("transitionend", rec.handler);
      rec.timer = window.setTimeout(function () {
        finishReturn(rec, false);
      }, PINCH_RETURN_MS + 90);
      if (opts.onRelease) opts.onRelease(a);
    }

    /* iOS Safari 의 페이지 핀치 확대(GestureEvent)도 막아 앱 핀치 줌만 동작하게 합니다. */
    function onGesture(e) {
      if (e.cancelable) e.preventDefault();
    }

    container.addEventListener(
      "touchstart",
      function (e) {
        if (e.touches && e.touches.length === 2) begin(e);
      },
      { passive: true }
    );
    container.addEventListener("touchmove", move, { passive: false });
    container.addEventListener("touchend", end, { passive: true });
    container.addEventListener("touchcancel", end, { passive: true });
    container.addEventListener("gesturestart", onGesture, { passive: false });
    container.addEventListener("gesturechange", onGesture, { passive: false });

    return {
      cancel: function () {
        if (active) {
          var a = active;
          active = null;
          clearImg(a.img);
          if (opts.onDone) opts.onDone(a, true);
        }
        if (returning) finishReturn(returning, true);
      },
      isActive: function () {
        return !!active;
      }
    };
  }

  /* ---------------- 10-0-1. 스틸 대표 8색 추출 (실시간 컬러바) ----------------
     활성 스틸을 120×68 이하 오프스크린 캔버스로 줄여 픽셀을 모은 뒤,
     CIELAB 공간에서 가중 k-means(k=8)로 대표색 8개를 뽑아 아래 순서로 정렬합니다.
       ① 무채색/저채도 톤(블랙·그레이·화이트 계열)을 앞쪽에, Lum 올림차순
       ② 유채색은 Hue(0°=빨강 → 주 → 노 → 초 → 청록 → 파 → 보라 → 분홍/마젠타) 24° 밴드 순
       ③ 같은 Hue 밴드 안에서는 Lum(Rec.709 휘도) 올림차순
     · 5비트 RGB 상자로 묶어 상자별 log(픽셀 수) 가중 → 큰 단색 영역이 팔레트를 독차지하지 않게
     · 아주 어두운 픽셀(레터박스·암부 노이즈)은 건너뛰고, 채도(C*) 높은 키 컬러에 최대 2배 가중
     · 같은 이미지 src 는 Map 캐시에 보관해 자동 넘김·재방문 때 재계산하지 않음 */
  var STILL_COLOR_COUNT = 8;
  var STILL_HUE_BAND = 24; // 색상환 24° 밴드(빨강 0°~ → 분홍/마젠타 ...~360°)
  var STILL_NEUTRAL_CHROMA = 8; // Lab C* 이하 = 무채색 계열
  var STILL_NEUTRAL_RANGE = 12; // RGB max-min 이하 = 무채색 계열
  var STILL_NEUTRAL_SAT = 0.14; // HSL 채도 이하 = 무채색 계열
  var STILL_PALETTE_MAX_W = 120;
  var STILL_PALETTE_MAX_H = 68;
  var stillPaletteCache = new Map();

  function stillToHex(n) {
    var s = Math.max(0, Math.min(255, Math.round(n))).toString(16);
    return s.length < 2 ? "0" + s : s;
  }

  function stillLinear(c) {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function stillRgbToLab(r, g, b) {
    var lr = stillLinear(r), lg = stillLinear(g), lb = stillLinear(b);
    var x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
    var y = 0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb;
    var z = (0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb) / 1.08883;
    function f(t) {
      return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    }
    var fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  function stillLabToHex(L, a, b) {
    var fy = (L + 16) / 116;
    var fx = fy + a / 500;
    var fz = fy - b / 200;
    function inv(t) {
      return t * t * t > 0.008856 ? t * t * t : (t - 16 / 116) / 7.787;
    }
    var x = 0.95047 * inv(fx);
    var y = inv(fy);
    var z = 1.08883 * inv(fz);
    var lr = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
    var lg = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
    var lb = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
    function gamma(c) {
      c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      return Math.max(0, Math.min(1, c)) * 255;
    }
    return "#" + stillToHex(gamma(lr)) + stillToHex(gamma(lg)) + stillToHex(gamma(lb));
  }

  // 같은 이미지에서는 항상 같은 팔레트가 나오도록 고정 시드 난수
  function stillRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function stillPickWeighted(weights, rnd) {
    var sum = 0;
    for (var i = 0; i < weights.length; i++) sum += weights[i];
    if (!(sum > 0)) return 0;
    var t = rnd() * sum;
    for (i = 0; i < weights.length; i++) {
      t -= weights[i];
      if (t <= 0) return i;
    }
    return weights.length - 1;
  }

  function extractStillPalette(img) {
    var w0 = img.naturalWidth || img.width || 0;
    var h0 = img.naturalHeight || img.height || 0;
    if (!w0 || !h0) return null;

    var scale = Math.min(STILL_PALETTE_MAX_W / w0, STILL_PALETTE_MAX_H / h0);
    var cw = Math.max(1, Math.round(w0 * scale));
    var ch = Math.max(1, Math.round(h0 * scale));
    var canvas = document.createElement("canvas");
    canvas.width = cw;
    canvas.height = ch;
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, cw, ch);
    var data;
    try {
      data = ctx.getImageData(0, 0, cw, ch).data;
    } catch (e) {
      return null; // 다른 출처 이미지로 캔버스가 오염된 경우
    }

    // 1) 픽셀 → 5비트 RGB 상자별 평균 색 (아주 어두운 픽셀은 제외)
    function collect(skipDark) {
      var bins = Object.create(null);
      var keys = [];
      for (var i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        var r = data[i], g = data[i + 1], b = data[i + 2];
        if (skipDark && Math.max(r, g, b) <= 8) continue; // 레터박스·완전 암부 노이즈
        var key = (r >> 3) + "," + (g >> 3) + "," + (b >> 3);
        var bin = bins[key];
        if (!bin) {
          bin = bins[key] = { n: 0, r: 0, g: 0, b: 0 };
          keys.push(key);
        }
        bin.n++;
        bin.r += r;
        bin.g += g;
        bin.b += b;
      }
      return { bins: bins, keys: keys };
    }
    var grouped = collect(true);
    if (!grouped.keys.length) grouped = collect(false); // 전부 아주 어두운 이미지
    if (!grouped.keys.length) return null;

    var pts = grouped.keys.map(function (key) {
      var bin = grouped.bins[key];
      var lab = stillRgbToLab(bin.r / bin.n, bin.g / bin.n, bin.b / bin.n);
      var chroma = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
      // 큰 단색 영역(배경·암부)이 전체를 독차지하지 않도록 log 가중 + 채도(C*) 높은 키 컬러에 최대 2배 가중
      var w = Math.log(1 + bin.n) * (1 + Math.min(chroma / 80, 1) * 1.0);
      return { L: lab[0], a: lab[1], b: lab[2], w: w };
    });

    var k = Math.min(STILL_COLOR_COUNT, pts.length);
    var rnd = stillRng(0x51c0105);

    // 2) 가중 k-means++ 초기 중심
    var centers = [pts[stillPickWeighted(pts.map(function (p) { return p.w; }), rnd)]];
    while (centers.length < k) {
      var weights = pts.map(function (p) {
        var minD = Infinity;
        for (var c = 0; c < centers.length; c++) {
          var dl = p.L - centers[c].L, da = p.a - centers[c].a, db = p.b - centers[c].b;
          var d = dl * dl + da * da + db * db;
          if (d < minD) minD = d;
        }
        return minD * p.w;
      });
      centers.push(pts[stillPickWeighted(weights, rnd)]);
    }
    centers = centers.map(function (c) { return { L: c.L, a: c.a, b: c.b }; });

    // 3) Lloyd 반복 (CIELAB 유클리드 거리, 상자 가중치)
    var assign = new Array(pts.length);
    for (var iter = 0; iter < 28; iter++) {
      var sums = centers.map(function () { return { L: 0, a: 0, b: 0, w: 0 }; });
      var moved = false;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i], bestC = 0, bestD = Infinity;
        for (var ci = 0; ci < centers.length; ci++) {
          var c2 = centers[ci];
          var dl2 = p.L - c2.L, da2 = p.a - c2.a, db2 = p.b - c2.b;
          var d2 = dl2 * dl2 + da2 * da2 + db2 * db2;
          if (d2 < bestD) { bestD = d2; bestC = ci; }
        }
        if (assign[i] !== bestC) moved = true;
        assign[i] = bestC;
        sums[bestC].L += p.L * p.w;
        sums[bestC].a += p.a * p.w;
        sums[bestC].b += p.b * p.w;
        sums[bestC].w += p.w;
      }
      for (ci = 0; ci < centers.length; ci++) {
        if (sums[ci].w > 0) {
          centers[ci] = { L: sums[ci].L / sums[ci].w, a: sums[ci].a / sums[ci].w, b: sums[ci].b / sums[ci].w };
        } else {
          // 빈 클러스터는 가장 먼 점으로 다시 심음
          var far = 0, farD = -1;
          for (i = 0; i < pts.length; i++) {
            var md = Infinity;
            for (var cj = 0; cj < centers.length; cj++) {
              if (cj === ci) continue;
              var xl = pts[i].L - centers[cj].L, xa = pts[i].a - centers[cj].a, xb = pts[i].b - centers[cj].b;
              var xd = xl * xl + xa * xa + xb * xb;
              if (xd < md) md = xd;
            }
            if (md > farD) { farD = md; far = i; }
          }
          centers[ci] = { L: pts[far].L, a: pts[far].a, b: pts[far].b };
        }
      }
      if (!moved && iter > 0) break;
    }

    // 4) 정렬: 무채색/저채도 톤 → Hue 스펙트럼, 같은 Hue 밴드 안에서는 Lum 오름차순
    var out = stillSortPalette(centers);
    while (out.length < STILL_COLOR_COUNT) out.push(out[out.length % centers.length]);
    return out;
  }

  /* 대표색 정렬 — 색을 뽑는 클러스터링은 그대로 두고 배열 순서만 바꿉니다.
     · 무채색/저채도(HSL 채도 ≤ 14% 또는 max-min ≤ 12 또는 Lab C* ≤ 8)는 앞쪽, Lum 올림차순
     · 유채색은 Hue 를 24° 밴드로 묶어 0°(빨강)→…→330°(분홍/마젠타) 순, 밴드 안은 Lum 올림차순
     · Lum 은 Rec.709 휘도 0.2126·R + 0.7152·G + 0.0722·B (8비트 RGB 기준) */
  function stillSortPalette(centers) {
    var items = centers.map(function (c) {
      var hex = stillLabToHex(c.L, c.a, c.b);
      var r = parseInt(hex.slice(1, 3), 16);
      var g = parseInt(hex.slice(3, 5), 16);
      var b = parseInt(hex.slice(5, 7), 16);
      var lab = stillRgbToLab(r, g, b);
      var chroma = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);
      var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      var light = (max + min) / 510;
      var sat = d === 0 ? 0 : d / 255 / (1 - Math.abs(2 * light - 1));
      var hue = 0;
      if (d > 0) {
        if (max === r) hue = 60 * (((g - b) / d + 6) % 6);
        else if (max === g) hue = 60 * ((b - r) / d + 2);
        else hue = 60 * ((r - g) / d + 4);
      }
      var neutral = chroma <= STILL_NEUTRAL_CHROMA || d <= STILL_NEUTRAL_RANGE || sat <= STILL_NEUTRAL_SAT;
      return {
        hex: hex,
        lum: lum,
        neutral: neutral,
        band: neutral ? -1 : Math.floor(hue / STILL_HUE_BAND)
      };
    });
    items.sort(function (x, y) {
      if (x.neutral !== y.neutral) return x.neutral ? -1 : 1;
      if (!x.neutral && x.band !== y.band) return x.band - y.band;
      return x.lum - y.lum;
    });
    return items.map(function (it) { return it.hex; });
  }

  function stillPaletteFor(img) {
    if (!img) return null;
    var src = img.getAttribute("src") || img.src || "";
    if (!src) return null;
    if (stillPaletteCache.has(src)) return stillPaletteCache.get(src);
    if (!img.complete || !img.naturalWidth) return null;
    var pal = extractStillPalette(img);
    stillPaletteCache.set(src, pal || null);
    return pal;
  }

  function setStillColorbarPalette(bar, palette) {
    if (!bar || !palette || !palette.length) return;
    var segs = bar.children;
    for (var i = 0; i < segs.length; i++) {
      segs[i].style.backgroundColor = palette[i % palette.length];
    }
    bar.setAttribute("data-palette", palette.join(","));
  }

  /* ---------------- 10-1. 스틸 가로 슬라이드 ---------------- */

  var SLIDER_AUTO_MS = 4000; // 스틸 한 장당 머무는 시간(4초)

  function bindCarousel(root) {
    state.stepSlider = null;
    state.pauseSlider = null;
    state.resumeSlider = null;
    state.stopSlider = null;

    var box = root.querySelector(".still-carousel");
    if (!box) return;

    var track = box.querySelector(".still-track");
    var slides = $$(".still-slide", box);
    var count = box.querySelector("#slider-cur");
    var thumbs = $$(".still-num", box);

    if (!track || !slides.length) return;

    /* 실시간 컬러바 — 현재 활성 스틸의 대표 8색을 반영합니다.
       아직 로드되지 않은 스틸이면 load 리스너가 그 스틸이 활성일 때만 다시 계산합니다. */
    var colorbar = root.querySelector(".still-colorbar");
    var activeStill = 0;

    /* 통계(analytics.js): 스틸이 바뀔 때만 알립니다.
       Date.now() - autoScrollAt 이 700ms 이내면 4초 자동 넘김(auto), 아니면 사용자가 넘긴 것(manual). */
    var reportedStill = -1;
    function reportStill(i) {
      if (reportedStill === i) return;
      reportedStill = i;
      var pa = window.PortfolioAnalytics;
      if (pa && pa.stillShown) pa.stillShown(i + 1, Date.now() - autoScrollAt <= 700 ? "auto" : "manual");
    }

    function updateColorbar(i) {
      activeStill = i;
      if (!colorbar) return;
      var slide = slides[i];
      var img = slide ? slide.querySelector("img") : null;
      if (!img) return;
      var pal = stillPaletteFor(img);
      if (pal) setStillColorbarPalette(colorbar, pal);
    }

    slides.forEach(function (s, si) {
      var im = s.querySelector("img");
      if (!im) return;
      im.addEventListener("load", function () {
        if (si === activeStill) updateColorbar(si);
      });
    });

    /* 핀치 줌 — 스틸이 1장뿐이어도 동작해야 하므로 자동 넘김(2장 이상) 설정보다 먼저 연결합니다.
       확대 중에는 트랙의 overflow 를 잠시 풀어(overflow: visible) 이미지가 다른 요소 위로 떠오르게 하고,
       overflow 를 푸는 순간 스크롤 위치가 0 으로 보이는 만큼 -scrollLeft 를 translate 로 보정합니다.
       손을 떼고 원래 크기로 복귀가 끝나면 클래스를 되돌리고 스크롤 위치를 복원합니다. */
    var multi = slides.length >= 2;
    var pinching = false;
    var pinchSavedLeft = 0;
    var stillPinch = createPinchZoom(track, {
      resolve: function (touches, target) {
        var slide = target && target.closest ? target.closest(".still-slide") : null;
        if (slide && box.contains(slide)) return slide.querySelector("img");
        // 슬라이드 버튼 바깥(검은 여백)을 눌렀으면 두 손가락 중심과 가장 가까운 슬라이드를 고릅니다.
        var m = pinchMidpoint(touches[0], touches[1]);
        var best = null;
        var bestGap = Infinity;
        slides.forEach(function (s) {
          var r = s.getBoundingClientRect();
          var gap = m.x < r.left ? r.left - m.x : m.x > r.right ? m.x - r.right : 0;
          if (gap < bestGap) {
            bestGap = gap;
            best = s;
          }
        });
        return best ? best.querySelector("img") : null;
      },
      onStart: function (a) {
        pinching = true;
        // 핀치 중에는 이 슬라이드만 남기고 이전·다음 슬라이드가 좌우로 비치지 않게 숨깁니다.
        var pinchSlide = a && a.img ? a.img.closest(".still-slide") : null;
        if (pinchSlide) pinchSlide.classList.add("is-pinch-current");
        if (multi) {
          stopAuto();
          stopSettle();
        }
        pinchSavedLeft = track.scrollLeft || 0;
        box.classList.add("is-pinch-active");
        track.style.transform = "translate3d(" + -pinchSavedLeft + "px, 0, 0)";
      },
      onDone: function (a, cancelled) {
        pinching = false;
        // 원위치 복귀가 완전히 끝난 뒤에만 is-pinch-current 제거 (is-pinch-active 와 같은 시점)
        var pinchSlide = a && a.img ? a.img.closest(".still-slide") : null;
        if (pinchSlide) pinchSlide.classList.remove("is-pinch-current");
        track.style.transform = "";
        box.classList.remove("is-pinch-active");
        if (multi) {
          var prevBehavior = track.style.scrollBehavior;
          track.style.scrollBehavior = "auto";
          track.scrollLeft = pinchSavedLeft;
          track.style.scrollBehavior = prevBehavior;
        }
        if (multi && !cancelled) {
          paint(current);
          // 복귀가 끝난 시점부터 기존 규칙(1초 대기 후 4초 카운트)으로 자동 넘김을 다시 시작합니다.
          if (!holding) bumpMotion();
        }
      }
    });

    updateColorbar(0); // 스틸이 1장이어도(자동 넘김 없음) 그 스틸의 8색을 바로 반영
    if (!multi) return;

    var total = slides.length;
    var reduce =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var current = 0;
    var raf = 0;
    var autoTimer = 0;
    var settleTimer = 0;
    var paused = false;
    var holding = false; // 손가락·포인터가 스틸 트랙에 닿아 있는 동안
    var autoScrollAt = 0; // 자동 넘김으로 인한 스크롤인지 구분용
    var MOTION_SETTLE_MS = 1000; // 화면 움직임이 멈춘 뒤 4초 카운트를 새로 시작하기까지 대기

    function clamp(i) {
      return Math.max(0, Math.min(i, total - 1));
    }

    function paint(i) {
      current = i;
      box.setAttribute("data-index", String(i));
      if (count) count.textContent = String(i + 1);
      thumbs.forEach(function (t, ti) {
        var on = ti === i;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-current", on ? "true" : "false");
      });
      updateColorbar(i);
      reportStill(i); // 통계: 스틸 번호가 바뀌면 알림 (자동/수동 구분)
      prefetchAround(i); // 다음·이전 스틸 미리 불러오기
    }

    /* 상세 스틸 선반입 — 현재 스틸(idx)이 보이는 동안 다음 1~2장(순환 포함)과 이전 1장을
       미리 불러 두어, 4초 자동 넘김이 도달했을 때 검게 깜빡이지 않게 합니다.
       · 해당 슬라이드 <img> 의 loading 을 eager 로 바꿔 실제 슬라이드가 먼저 로드되게 하고
       · new Image() 로도 한 번 더 요청해 캐시를 데워 둡니다. */
    var prefetchAsked = {};
    function prefetchStill(src) {
      if (!src || prefetchAsked[src]) return;
      prefetchAsked[src] = true;
      var im = new Image();
      im.decoding = "async";
      im.src = src;
    }

    function prefetchAround(i) {
      if (total < 2) return;
      var offsets = [1, 2];
      if (i > 0) offsets.push(-1); // 첫 스틸에서는 마지막 스틸로의 역순환을 미리 받지 않음
      var seen = {};
      offsets.forEach(function (off) {
        var j = ((i + off) % total + total) % total;
        if (j === i || seen[j]) return;
        seen[j] = true;
        var slide = slides[j];
        var img = slide ? slide.querySelector("img") : null;
        if (!img) return;
        if (img.complete && img.naturalWidth > 0) return;
        if (img.getAttribute("loading") === "lazy") {
          img.setAttribute("loading", "eager");
          img.loading = "eager";
        }
        prefetchStill(img.getAttribute("src"));
      });
    }

    function scrollToIndex(i, smooth, instant) {
      i = clamp(i);
      var left = slides[i].offsetLeft;
      if (instant) {
        // 마지막 ↔ 처음 순환은 전체 스틸을 되감지 않고 바로 이동합니다.
        var prevBehavior = track.style.scrollBehavior;
        track.style.scrollBehavior = "auto";
        track.scrollLeft = left;
        track.style.scrollBehavior = prevBehavior;
      } else if (track.scrollTo) {
        track.scrollTo({ left: left, behavior: smooth && !reduce ? "smooth" : "auto" });
      } else {
        track.scrollLeft = left;
      }
      paint(i);
    }

    function step(delta) {
      var nextI = (current + delta + total) % total;
      var wrap = Math.abs(nextI - current) > 1;
      scrollToIndex(nextI, true, wrap);
    }

    /* ---- 4초 자동 넘김 ----
       · 터치·스와이프·드래그·가로 스크롤·숫자 버튼 등 사용자 움직임이 감지되면 즉시 멈추고,
       · 화면 움직임이 멈춘 뒤 1초(1000ms)가 지나야 4초(4000ms) 카운트를 0부터 새로 시작합니다.
       · 손가락이 닿아 있는 동안에는 절대 세지 않습니다. */
    function stopAuto() {
      if (autoTimer) {
        window.clearTimeout(autoTimer);
        autoTimer = 0;
      }
    }

    function stopSettle() {
      if (settleTimer) {
        window.clearTimeout(settleTimer);
        settleTimer = 0;
      }
    }

    function startAuto() {
      stopAuto();
      if (holding || paused || isLightboxOpen() || !document.body.contains(track)) return;
      autoTimer = window.setTimeout(function () {
        autoTimer = 0;
        if (holding || paused || isLightboxOpen() || !document.body.contains(track)) return;
        autoScrollAt = Date.now();
        step(1);
        startAuto();
      }, SLIDER_AUTO_MS);
    }

    // 사용자 움직임 감지 — 타이머를 즉시 멈추고, 1초 조용해진 뒤에 4초를 새로 시작합니다.
    function bumpMotion() {
      stopAuto();
      stopSettle();
      // 통계: 같은 스틸을 보는 중에 사용자가 손대면 auto → manual 구간으로 나눕니다.
      if (window.PortfolioAnalytics && window.PortfolioAnalytics.modeChange) {
        window.PortfolioAnalytics.modeChange("manual");
      }
      settleTimer = window.setTimeout(function () {
        settleTimer = 0;
        if (holding) return;
        startAuto();
      }, MOTION_SETTLE_MS);
    }

    function beginHold() {
      holding = true;
      stopAuto();
      stopSettle();
      if (window.PortfolioAnalytics && window.PortfolioAnalytics.modeChange) {
        window.PortfolioAnalytics.modeChange("manual");
      }
      window.addEventListener("pointerup", endHold);
      window.addEventListener("pointercancel", endHold);
    }

    function endHold() {
      window.removeEventListener("pointerup", endHold);
      window.removeEventListener("pointercancel", endHold);
      if (!holding) return;
      holding = false;
      bumpMotion(); // 손을 뗀 시점부터 1초 뒤 4초 카운트를 새로 시작합니다.
    }

    function syncFromScroll() {
      raf = 0;
      // 핀치 중에는 overflow 전환·스크롤 위치 복원으로 생기는 스크롤을 슬라이드 이동으로 보지 않습니다.
      if (pinching) return;
      var w = track.clientWidth || 1;
      var i = clamp(Math.round(track.scrollLeft / w));
      if (i !== current) paint(i);
      // 자동 넘김으로 생긴 스크롤이 아니면 사용자 움직임으로 보고 1초 대기 후 다시 셉니다.
      if (!holding && Date.now() - autoScrollAt > 700) bumpMotion();
    }

    track.addEventListener(
      "scroll",
      function () {
        if (raf) return;
        raf = window.requestAnimationFrame
          ? window.requestAnimationFrame(syncFromScroll)
          : setTimeout(syncFromScroll, 80);
      },
      { passive: true }
    );

    track.addEventListener("pointerdown", beginHold, { passive: true });
    track.addEventListener("touchstart", beginHold, { passive: true });
    track.addEventListener("touchmove", bumpMotion, { passive: true });
    track.addEventListener("touchend", endHold, { passive: true });
    track.addEventListener("touchcancel", endHold, { passive: true });
    track.addEventListener(
      "wheel",
      function (e) {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) bumpMotion();
      },
      { passive: true }
    );

    thumbs.forEach(function (t, ti) {
      t.addEventListener("click", function () {
        bumpMotion();
        scrollToIndex(ti, true);
      });
    });

    window.addEventListener("resize", function () {
      if (!document.body.contains(track)) return;
      var left = slides[current] ? slides[current].offsetLeft : 0;
      if (track.scrollTo) track.scrollTo({ left: left, behavior: "auto" });
      else track.scrollLeft = left;
    });

    state.stepSlider = function (delta) {
      if (!document.body.contains(track)) return false;
      bumpMotion();
      step(delta);
      return true;
    };

    state.pauseSlider = function () {
      paused = true;
      stopAuto();
      stopSettle();
    };

    state.resumeSlider = function () {
      paused = false;
      startAuto();
    };

    state.stopSlider = function () {
      paused = true;
      holding = false;
      stopAuto();
      stopSettle();
      if (stillPinch) stillPinch.cancel();
      window.removeEventListener("pointerup", endHold);
      window.removeEventListener("pointercancel", endHold);
    };

    paint(0);
    startAuto();
  }

  /* ---------------- 10-2. 영상 가로 슬라이드 (2개 이상, 자동 넘김 없음) ---------------- */

  function bindVideoCarousel(root) {
    state.stepVideoSlider = null;
    var box = root.querySelector(".video-carousel");
    if (!box) return;

    var track = box.querySelector(".video-track");
    var slides = $$(".video-slide", box);
    var count = box.querySelector("#video-cur");
    var thumbs = $$(".still-num", box);
    if (!track || slides.length < 2) return;

    var total = slides.length;
    var reduce =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var current = 0;
    var raf = 0;
    var drag = null;

    function clamp(i) {
      return Math.max(0, Math.min(i, total - 1));
    }

    function paint(i) {
      current = i;
      box.setAttribute("data-index", String(i));
      if (count) count.textContent = String(i + 1);
      thumbs.forEach(function (t, ti) {
        var on = ti === i;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-current", on ? "true" : "false");
      });
    }

    function scrollToIndex(i, smooth) {
      i = clamp(i);
      var left = slides[i].offsetLeft;
      if (track.scrollTo) {
        track.scrollTo({ left: left, behavior: smooth && !reduce ? "smooth" : "auto" });
      } else {
        track.scrollLeft = left;
      }
      paint(i);
    }

    function syncFromScroll() {
      raf = 0;
      var w = track.clientWidth || 1;
      var i = clamp(Math.round(track.scrollLeft / w));
      if (i !== current) paint(i);
    }

    track.addEventListener(
      "scroll",
      function () {
        if (raf) return;
        raf = window.requestAnimationFrame
          ? window.requestAnimationFrame(syncFromScroll)
          : setTimeout(syncFromScroll, 80);
      },
      { passive: true }
    );

    thumbs.forEach(function (t, ti) {
      t.addEventListener("click", function () {
        scrollToIndex(ti, true);
      });
    });

    window.addEventListener("resize", function () {
      if (!document.body.contains(track)) return;
      var left = slides[current] ? slides[current].offsetLeft : 0;
      if (track.scrollTo) track.scrollTo({ left: left, behavior: "auto" });
      else track.scrollLeft = left;
    });

    /* 데스크톱 마우스 드래그 — 터치는 브라우저 기본 스와이프 + scroll-snap 에 맡깁니다.
       끌어서 놓으면 다음/이전 한 장으로 딱 맞춰 스냅하고, 그 직후의 클릭으로는 재생하지 않습니다. */
    function onDragMove(e) {
      if (!drag || e.pointerId !== drag.pointerId) return;
      var dx = e.clientX - drag.startX;
      if (!drag.moved && Math.abs(dx) > 6) {
        drag.moved = true;
        track.classList.add("is-dragging");
        track.style.scrollSnapType = "none";
        track.style.scrollBehavior = "auto";
      }
      if (!drag.moved) return;
      track.scrollLeft = drag.startLeft - dx;
      if (e.cancelable) e.preventDefault();
    }

    function onDragEnd(e) {
      if (!drag || (e && e.pointerId !== drag.pointerId)) return;
      var d = drag;
      drag = null;
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);
      track.classList.remove("is-dragging");
      track.style.scrollSnapType = "";
      track.style.scrollBehavior = "";
      if (!d.moved) return;
      videoDragAt = Date.now();
      var w = track.clientWidth || 1;
      var delta = track.scrollLeft - d.startLeft;
      var target = d.startIndex;
      if (delta > Math.max(18, w * 0.12)) target = d.startIndex + 1;
      else if (delta < -Math.max(18, w * 0.12)) target = d.startIndex - 1;
      scrollToIndex(target, true);
    }

    track.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      if (drag) return;
      drag = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startLeft: track.scrollLeft,
        startIndex: current,
        moved: false
      };
      window.addEventListener("pointermove", onDragMove);
      window.addEventListener("pointerup", onDragEnd);
      window.addEventListener("pointercancel", onDragEnd);
    });

    state.stepVideoSlider = function (delta) {
      if (!document.body.contains(track)) return false;
      scrollToIndex((current + delta + total) % total, true);
      return true;
    };

    paint(0);
  }

  function openProject(index) {
    if (!(index >= 0 && index < PROJECTS.length)) return;
    var root = $("#project-modal");
    if (!root) return;

    closeVideoModal();
    if (state.projectCloseTimer) {
      clearTimeout(state.projectCloseTimer);
      state.projectCloseTimer = null;
    }
    if (state.projectSwitchTimer) {
      clearTimeout(state.projectSwitchTimer);
      state.projectSwitchTimer = null;
    }
    var wasOpen = root.classList.contains("is-open");
    if (wasOpen && window.PortfolioAnalytics && window.PortfolioAnalytics.projectClose) {
      window.PortfolioAnalytics.projectClose(); // 작업물 전환 전에 이전 작업물의 스틸 체류를 마감
    }
    if (!wasOpen) state.focusBack = document.activeElement;
    if (state.stopSlider) state.stopSlider();
    state.stepVideoSlider = null;
    state.index = index;
    root.classList.remove("is-switching");
    root.innerHTML = projectHTML(PROJECTS[index], index);
    markLoadedImages(root); // 이미 캐시된 스틸은 바로 페이드인 상태로
    if (!wasOpen) {
      void root.offsetWidth; // 닫힘 상태 스타일을 먼저 반영해야 열림 페이드가 보입니다.
      root.classList.add("is-open");
    } else {
      // 상세 안에서 이전/다음 작업물로 넘어갈 때 새 내용이 차례로 떠오르며 들어옵니다.
      root.classList.add("is-switching");
      state.projectSwitchTimer = setTimeout(function () {
        state.projectSwitchTimer = null;
        root.classList.remove("is-switching");
      }, 760);
    }
    root.setAttribute("aria-hidden", "false");
    root.scrollTop = 0;
    document.body.classList.add("is-locked");
    bindProject(root);
    bindBeforeAfter(root);
    bindCarousel(root);
    bindVideoCarousel(root);

    // 통계: 이 작업물 열람(project_view) + 첫 스틸 체류 시작 (스틸 2장 이상이면 4초 자동 넘김 = auto)
    if (window.PortfolioAnalytics && window.PortfolioAnalytics.projectOpen) {
      var stillCount = root.querySelectorAll(".still-slide").length;
      window.PortfolioAnalytics.projectOpen(projectSlug(PROJECTS[index], index), stillCount, stillCount >= 2);
    }

    document.title = txt(PROJECTS[index].title) + " · " + brandName();

    var close = root.querySelector(".modal-close");
    if (close && close.focus) {
      try {
        close.focus({ preventScroll: true });
      } catch (e) {
        close.focus();
      }
    }
  }

  function closeProject() {
    var root = $("#project-modal");
    if (!root || !root.classList.contains("is-open")) return;

    if (window.PortfolioAnalytics && window.PortfolioAnalytics.projectClose) {
      window.PortfolioAnalytics.projectClose(); // 통계: 스틸 체류 마감
    }
    closeVideoModal();
    if (state.stopSlider) state.stopSlider();
    state.stopSlider = null;
    state.pauseSlider = null;
    state.resumeSlider = null;

    if (state.projectSwitchTimer) {
      clearTimeout(state.projectSwitchTimer);
      state.projectSwitchTimer = null;
    }
    root.classList.remove("is-open", "is-switching");
    root.setAttribute("aria-hidden", "true");
    document.body.classList.remove("is-locked");
    document.title = pageTitle(state.page);
    state.index = -1;
    state.stepSlider = null;
    state.stepVideoSlider = null;

    // 닫힘 페이드가 끝난 뒤 내용을 비워 영상·메모리를 정리합니다. (그 사이 다시 열면 취소)
    if (state.projectCloseTimer) clearTimeout(state.projectCloseTimer);
    state.projectCloseTimer = setTimeout(function () {
      state.projectCloseTimer = null;
      if (!root.classList.contains("is-open")) root.innerHTML = "";
    }, 420);

    var back = state.focusBack;
    if (back && back.focus) {
      try {
        back.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
  }

  function isProjectOpen() {
    var root = $("#project-modal");
    return !!(root && root.classList.contains("is-open"));
  }

  /* ---------------- 11. 라이트박스 ---------------- */

  var lbSwipeAt = 0; // 방금 스와이프로 넘겼는지(뒤따르는 click 으로 닫히지 않게)
  var lbPinch = null; // 라이트박스 이미지 핀치 줌 컨트롤러

  function bindLightbox() {
    var lb = $("#lightbox");
    if (!lb) return;

    var close = $("#lb-close");
    if (close) close.addEventListener("click", closeLightbox);

    var prev = $("#lb-prev");
    if (prev) prev.addEventListener("click", function () { stepLightbox(-1); });

    var next = $("#lb-next");
    if (next) next.addEventListener("click", function () { stepLightbox(1); });

    // 모바일 터치 스와이프: 왼쪽으로 밀면 다음, 오른쪽으로 밀면 이전
    var tx = 0;
    var ty = 0;
    var tracking = false;
    lb.addEventListener(
      "touchstart",
      function (e) {
        if (!e.touches || e.touches.length !== 1) {
          tracking = false;
          return;
        }
        tracking = true;
        tx = e.touches[0].clientX;
        ty = e.touches[0].clientY;
      },
      { passive: true }
    );
    lb.addEventListener(
      "touchend",
      function (e) {
        if (!tracking) return;
        tracking = false;
        var t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        var dx = t.clientX - tx;
        var dy = t.clientY - ty;
        if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        lbSwipeAt = Date.now();
        stepLightbox(dx < 0 ? 1 : -1);
      },
      { passive: true }
    );

    // 라이트박스 이미지도 두 손가락으로 확대하고 손을 떼면 원래 크기로 복귀합니다.
    var lbFigure = lb.querySelector(".lb-figure");
    if (lbFigure) {
      lbPinch = createPinchZoom(lbFigure, {
        resolve: function () {
          return isLightboxOpen() ? $("#lb-img") : null;
        }
      });
    }

    // 이미지 바깥(어두운 배경)을 누르면 닫힙니다. 이미지 자체를 누를 때는 닫지 않습니다.
    lb.addEventListener("click", function (e) {
      if (Date.now() - lbSwipeAt < 500) return;
      if (Date.now() - pinchGuardAt < 450) return; // 핀치 후 뒤따르는 클릭으로 닫히지 않게
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest("button")) return;
      var img = $("#lb-img");
      if (img) {
        var r = img.getBoundingClientRect();
        if (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        )
          return;
      }
      if (t === lb || t.closest(".lb-stage") || t.closest(".lb-figure")) closeLightbox();
    });
  }

  function openLightbox(index) {
    var lb = $("#lightbox");
    if (!lb || !state.gallery.length) return;

    state.gIndex = Math.max(0, Math.min(index || 0, state.gallery.length - 1));
    state.lbBack = document.activeElement;

    if (state.pauseSlider) state.pauseSlider();

    // 통계: 확대 보기(lightbox) 체류 시작
    if (window.PortfolioAnalytics && window.PortfolioAnalytics.lightboxOpen) {
      window.PortfolioAnalytics.lightboxOpen(state.gIndex + 1);
    }
    paintLightbox();
    void lb.offsetWidth; // 닫힘 상태 스타일을 먼저 반영해야 열림 페이드·스케일 전환이 보입니다.
    lb.classList.add("is-open");
    lb.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");

    var close = $("#lb-close");
    if (close && close.focus) {
      try {
        close.focus({ preventScroll: true });
      } catch (e) {
        close.focus();
      }
    }
  }

  var lbPreloaded = {}; // 라이트박스에서 한 번 불러온 이미지 표시

  function preloadLightboxNeighbors() {
    var n = state.gallery.length;
    if (n < 2 || typeof Image !== "function") return;
    // 혼합 비율(9:16 ↔ 16:9 등) 스틸을 넘길 때 끊김 없이 바로 바뀌도록 이전·다음 이미지를 미리 불러 둡니다.
    [state.gIndex - 1, state.gIndex + 1].forEach(function (i) {
      var item = state.gallery[(i + n) % n];
      var src = item && item.src;
      if (!src || lbPreloaded[src]) return;
      lbPreloaded[src] = true;
      var im = new Image();
      im.decoding = "async";
      im.src = src;
    });
  }

  function paintLightbox() {
    var item = state.gallery[state.gIndex];
    if (!item) return;

    if (lbPinch) lbPinch.cancel(); // 이전 이미지에 적용된 핀치 확대 상태를 정리
    var img = $("#lb-img");
    if (img) {
      img.src = item.src;
      img.alt = item.caption || "";
    }
    var cap = $("#lb-caption");
    if (cap) cap.textContent = item.caption || "";
    var count = $("#lb-count");
    if (count) count.textContent = (state.gIndex + 1) + " / " + state.gallery.length;

    var single = state.gallery.length < 2;
    var prev = $("#lb-prev");
    var next = $("#lb-next");
    if (prev) prev.hidden = single;
    if (next) next.hidden = single;
    preloadLightboxNeighbors();

    // 통계: 라이트박스에서 다른 스틸로 넘기면 그 스틸 번호로 체류 구간을 바꿉니다.
    if (window.PortfolioAnalytics && window.PortfolioAnalytics.lightboxStep) {
      window.PortfolioAnalytics.lightboxStep(state.gIndex + 1);
    }
  }

  function stepLightbox(delta) {
    if (!state.gallery.length) return;
    state.gIndex = (state.gIndex + delta + state.gallery.length) % state.gallery.length;
    paintLightbox();
  }

  function closeLightbox() {
    var lb = $("#lightbox");
    if (!lb) return;
    if (window.PortfolioAnalytics && window.PortfolioAnalytics.lightboxClose) {
      window.PortfolioAnalytics.lightboxClose();
    }
    if (lbPinch) lbPinch.cancel();
    lb.classList.remove("is-open");
    lb.setAttribute("aria-hidden", "true");
    if (!isProjectOpen()) document.body.classList.remove("is-locked");
    else if (state.resumeSlider) state.resumeSlider();

    var back = state.lbBack;
    if (back && back.focus) {
      try {
        back.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
  }

  function isLightboxOpen() {
    var lb = $("#lightbox");
    return !!(lb && lb.classList.contains("is-open"));
  }

  /* ---------------- 11-1. 영상 포스터 → 팝업 재생 ---------------- */

  /* YouTube IFrame Player API — 팝업 플레이어에서 자막을 강제로 끄고 최고 화질을 요청합니다.
     API 스크립트는 필요할 때 한 번만 동적으로 불러옵니다. */
  var YT_QUALITY_ORDER = ["highres", "hd2160", "hd1440", "hd1080", "hd720", "large", "medium", "small", "tiny"];
  var ytPlayer = null;
  var ytPrefsTimers = [];
  var ytApiState = "idle"; // idle | loading | ready | failed
  var ytApiQueue = [];

  function clearYtPrefsTimers() {
    ytPrefsTimers.forEach(function (id) {
      window.clearTimeout(id);
    });
    ytPrefsTimers = [];
  }

  function flushYouTubeApi() {
    ytApiState = "ready";
    var q = ytApiQueue.slice();
    ytApiQueue = [];
    q.forEach(function (fn) {
      try {
        fn(window.YT);
      } catch (e) {
        /* noop */
      }
    });
  }

  function loadYouTubeApi(cb) {
    if (window.YT && window.YT.Player) {
      ytApiState = "ready";
      cb(window.YT);
      return;
    }
    ytApiQueue.push(cb);
    if (ytApiState === "loading") return;
    ytApiState = "loading";
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () {
      if (typeof prev === "function") {
        try {
          prev();
        } catch (e) {
          /* noop */
        }
      }
      flushYouTubeApi();
    };
    if (document.querySelector('script[data-yt-iframe-api="1"]')) return;
    var s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.setAttribute("data-yt-iframe-api", "1");
    s.onerror = function () {
      ytApiState = "failed";
      ytApiQueue = [];
    };
    document.head.appendChild(s);
  }

  /* 자막 강제 끄기 + 최고 화질 요청 (일부 브라우저가 거부해도 재생에는 지장 없음) */
  function applyYouTubePrefs(player) {
    if (!player) return;
    // 1) 자막 — 브라우저·계정에 저장된 자막 설정과 무관하게 캡션 모듈을 내립니다.
    try {
      if (typeof player.unloadModule === "function") player.unloadModule("captions");
    } catch (e) {
      /* noop */
    }
    try {
      if (typeof player.unloadModule === "function") player.unloadModule("cc");
    } catch (e) {
      /* noop */
    }
    try {
      if (typeof player.setOption === "function") player.setOption("captions", "track", {});
    } catch (e) {
      /* noop */
    }
    // 2) 화질 — 지금 받을 수 있는 화질 중 가장 높은 것을 요청합니다.
    var best = "";
    try {
      if (typeof player.getAvailableQualityLevels === "function") {
        var avail = player.getAvailableQualityLevels() || [];
        for (var i = 0; i < YT_QUALITY_ORDER.length; i++) {
          if (avail.indexOf(YT_QUALITY_ORDER[i]) >= 0) {
            best = YT_QUALITY_ORDER[i];
            break;
          }
        }
      }
    } catch (e) {
      /* noop */
    }
    if (!best) best = "highres";
    try {
      if (typeof player.setPlaybackQuality === "function") player.setPlaybackQuality(best);
    } catch (e) {
      /* noop */
    }
  }

  function destroyYouTubePlayer() {
    clearYtPrefsTimers();
    if (ytPlayer) {
      try {
        if (typeof ytPlayer.destroy === "function") ytPlayer.destroy();
      } catch (e) {
        /* noop */
      }
      ytPlayer = null;
    }
  }

  function setupYouTubePlayer(iframe) {
    loadYouTubeApi(function (YT) {
      if (!iframe || !document.body.contains(iframe)) return;
      var reschedule = function () {
        applyYouTubePrefs(ytPlayer);
        clearYtPrefsTimers();
        ytPrefsTimers.push(
          window.setTimeout(function () {
            applyYouTubePrefs(ytPlayer);
          }, 500)
        );
        ytPrefsTimers.push(
          window.setTimeout(function () {
            applyYouTubePrefs(ytPlayer);
          }, 1500)
        );
        ytPrefsTimers.push(
          window.setTimeout(function () {
            applyYouTubePrefs(ytPlayer);
          }, 3200)
        );
      };
      try {
        ytPlayer = new YT.Player(iframe, {
          host: "https://www.youtube.com",
          events: {
            onReady: function () {
              reschedule();
            },
            onStateChange: function (ev) {
              var st = ev && typeof ev.data === "number" ? ev.data : -99;
              // 버퍼링(3)·재생(1)·큐(5)·시작 전(-1)에도 자막 끄기·화질을 다시 적용
              if (st === 1 || st === 3 || st === 5 || st === -1) applyYouTubePrefs(ytPlayer);
            }
          }
        });
      } catch (e) {
        ytPlayer = null;
      }
    });
  }

  /* 유튜브 임베드 주소에 IFrame API 제어용 파라미터(enablejsapi·origin)를 붙입니다. */
  function withYouTubeApiParams(url) {
    var u = txt(url);
    if (!u) return u;
    if (!/[?&]enablejsapi=/.test(u)) u += (u.indexOf("?") >= 0 ? "&" : "?") + "enablejsapi=1";
    var origin = "";
    try {
      if (window.location && /^https?:$/i.test(window.location.protocol)) origin = window.location.origin;
    } catch (e) {
      /* noop */
    }
    if (origin && !/[?&]origin=/.test(u)) u += "&origin=" + encodeURIComponent(origin);
    return u;
  }

  // 검증용으로 열어 둡니다. (사이트 화면에는 영향 없음)
  if (typeof window !== "undefined") {
    window.PortfolioVideo = {
      getPlayer: function () {
        return ytPlayer;
      },
      applyPrefs: applyYouTubePrefs
    };
  }

  function bindVideoModal() {
    var box = $("#video-modal");
    if (!box) return;
    var close = $("#video-modal-close");
    if (close) close.addEventListener("click", closeVideoModal);
    box.addEventListener("click", function (e) {
      if (e.target === box) closeVideoModal(); // 배경(어두운 영역) 클릭
    });
  }

  function openVideoModal(vIndex) {
    var box = $("#video-modal");
    var frame = $("#video-modal-frame");
    if (!box || !frame) return;
    var p = PROJECTS[state.index];
    if (!p) return;
    var videos = projectVideos(p);
    var vi = typeof vIndex === "number" && vIndex >= 0 && vIndex < videos.length ? vIndex : 0;
    var v = videos[vi];
    if (!v) return;

    state.videoBack = document.activeElement;

    // 이전 팝업 플레이어가 남아 있으면 정리한 뒤 새로 만듭니다.
    destroyYouTubePlayer();

    var isYouTube = v.provider === "youtube";
    var src = withAutoplay(v.embed);
    if (isYouTube) src = withYouTubeApiParams(src); // enablejsapi=1 & origin=…

    var videoTitle = p.title + (videos.length > 1 ? " 영상 " + (vi + 1) : " 영상");
    frame.innerHTML =
      '<iframe id="video-iframe" src="' + esc(src) + '" title="' + esc(videoTitle) + '"' +
      ' allow="' + ALLOW_EMBED + '; autoplay" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';

    // 임베드가 막히는 환경(통신사 IP·VPN·사내망 등)을 위한 탈출구 — 원본 영상 주소를 새 탭으로.
    var srcLink = $("#video-modal-source");
    if (srcLink) {
      var sourceHref = txt(v.source);
      if (sourceHref && !/^https?:\/\//i.test(sourceHref)) sourceHref = "https://" + sourceHref.replace(/^\/+/, "");
      srcLink.textContent = (v.provider === "vimeo" ? "Watch on Vimeo" : "Watch on YouTube") + " ↗";
      if (sourceHref) srcLink.href = sourceHref;
      srcLink.hidden = !sourceHref;
    }

    void box.offsetWidth; // 닫힘 상태 스타일을 먼저 반영해야 열림 페이드·스케일 전환이 보입니다.
    box.classList.add("is-open");
    box.setAttribute("aria-hidden", "false");
    document.body.classList.add("is-locked");
    if (state.pauseSlider) state.pauseSlider();

    // 유튜브는 IFrame Player API 로 제어해 자막을 강제로 끄고 최고 화질을 요청합니다.
    if (isYouTube) {
      var iframe = frame.querySelector("#video-iframe");
      if (iframe) setupYouTubePlayer(iframe);
    }

    var close = $("#video-modal-close");
    if (close && close.focus) {
      try {
        close.focus({ preventScroll: true });
      } catch (e) {
        close.focus();
      }
    }
  }

  function closeVideoModal() {
    var box = $("#video-modal");
    if (!box || !box.classList.contains("is-open")) return;
    var frame = $("#video-modal-frame");
    destroyYouTubePlayer(); // player.destroy() 로 재생 정지·이벤트 정리
    if (frame) frame.innerHTML = ""; // iframe 을 없애면 유튜브 재생이 즉시 멈춥니다.
    box.classList.remove("is-open");
    box.setAttribute("aria-hidden", "true");

    if (!isProjectOpen()) document.body.classList.remove("is-locked");
    else if (state.resumeSlider) state.resumeSlider();

    var back = state.videoBack;
    state.videoBack = null;
    if (back && back.focus) {
      try {
        back.focus({ preventScroll: true });
      } catch (e) {
        /* noop */
      }
    }
  }

  function isVideoModalOpen() {
    var box = $("#video-modal");
    return !!(box && box.classList.contains("is-open"));
  }

  /* ---------------- 12. 헤더 / 모바일 메뉴 / 키보드 ---------------- */

  function bindHeader() {
    var header = $("#site-header");
    if (!header) return;
    var onScroll = function () {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      header.classList.toggle("is-scrolled", y > 16);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function bindFooter() {
    var top = $("#footer-top");
    if (!top) return;
    top.addEventListener("click", function () {
      window.scrollTo(0, 0);
    });
  }

  function bindNav() {
    var toggle = $("#nav-toggle");
    var nav = $("#site-nav");
    if (!toggle || !nav) return;

    var setOpen = function (open) {
      nav.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    };

    toggle.addEventListener("click", function () {
      setOpen(!nav.classList.contains("is-open"));
    });

    nav.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("a")) setOpen(false);
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 860 && nav.classList.contains("is-open")) setOpen(false);
    });
  }

  function bindKeys() {
    document.addEventListener("keydown", function (e) {
      if (isVideoModalOpen()) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeVideoModal();
        }
        return;
      }
      if (isLightboxOpen()) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeLightbox();
        } else if (e.key === "ArrowLeft") {
          stepLightbox(-1);
        } else if (e.key === "ArrowRight") {
          stepLightbox(1);
        }
        return;
      }
      if (isProjectOpen()) {
        if (e.key === "Escape") {
          e.preventDefault();
          closeDetail();
        } else if (
          (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
          (typeof state.stepSlider === "function" || typeof state.stepVideoSlider === "function") &&
          !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || "")
        ) {
          e.preventDefault();
          var stepper = typeof state.stepSlider === "function" ? state.stepSlider : state.stepVideoSlider;
          stepper(e.key === "ArrowLeft" ? -1 : 1);
        }
      }
    });
  }

  /* ---------------- 13. 등장 애니메이션 / 이미지 오류 ---------------- */

  function observeReveal() {
    var items = $$("[data-reveal]");
    var reduce =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!("IntersectionObserver" in window) || reduce) {
      items.forEach(function (el) {
        el.classList.add("is-visible");
      });
      return;
    }

    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.04 }
    );

    items.forEach(function (el) {
      io.observe(el);
    });
  }

  /* 이미지 요청이 한 번 실패했다고 카드를 새로고침 전까지 검은 타일로 남기지 않도록
     최대 2회 자동 재시도합니다. (400ms → 1500ms 간격, 캐시 우회용 retry 쿼리를 붙임)
     2회 모두 실패했을 때만 is-broken 으로 숨깁니다. */
  var IMG_RETRY_DELAYS = [400, 1500];
  var IMG_RETRY_MAX = IMG_RETRY_DELAYS.length;

  function withRetryParam(src, n) {
    var s = String(src || "");
    s = s.replace(/([?&])retry=\d+(?=&|$)/, "");
    s = s.replace(/[?&]$/, "");
    return s + (s.indexOf("?") >= 0 ? "&" : "?") + "retry=" + n;
  }

  function bindBrokenImages() {
    document.addEventListener(
      "error",
      function (e) {
        var t = e.target;
        if (!t || t.tagName !== "IMG") return;
        if (t.closest && t.closest("#admin")) return; // 관리자 화면 미리보기는 admin.js 가 다룹니다.
        var count = parseInt(t.dataset.retryCount || "0", 10) || 0;
        if (count < IMG_RETRY_MAX) {
          count += 1;
          t.dataset.retryCount = String(count);
          t.classList.remove("is-broken", "is-loaded");
          var src = t.getAttribute("src") || "";
          window.setTimeout(function () {
            if (!document.body.contains(t)) return; // 닫힌 상세 모달의 이미지 등
            if (t.complete && t.naturalWidth > 0) return; // 그 사이 다른 경로로 성공함
            t.src = withRetryParam(src, count);
          }, IMG_RETRY_DELAYS[count - 1]);
          return;
        }
        t.classList.add("is-broken");
      },
      true
    );
  }

  /* ---------------- 13-1. 이미지 저장·드래그 방지 ---------------- */

  // 공개 화면에서 이미지를 감싸는 영역 (우클릭·드래그 차단 대상)
  var IMAGE_WRAPPER_SEL =
    ".card-media, .about-gallery, .project-lead, .still-slide, .ba, .lb-figure, .reel-poster, .reel-placeholder, .video-poster, .video-poster-frame";

  function isProtectedImageTarget(target) {
    if (!target || target.nodeType !== 1) return false;
    // #admin 관리자 화면의 업로드·미리보기·입력은 방해하지 않습니다.
    if (target.closest && target.closest("#admin")) return false;
    if (target.tagName === "IMG") return true;
    return !!(target.closest && target.closest(IMAGE_WRAPPER_SEL));
  }

  function bindImageProtection() {
    // 정적으로 들어 있는 이미지에도 드래그 금지 속성을 적용합니다.
    $$("img").forEach(function (img) {
      if (img.closest && img.closest("#admin")) return;
      img.setAttribute("draggable", "false");
    });

    document.addEventListener(
      "contextmenu",
      function (e) {
        if (isProtectedImageTarget(e.target)) e.preventDefault();
      },
      true
    );

    document.addEventListener(
      "dragstart",
      function (e) {
        if (isProtectedImageTarget(e.target)) e.preventDefault();
      },
      true
    );
  }

  /* ---------------- 14. 실행 ---------------- */

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
