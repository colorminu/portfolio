/* =========================================================
   admin.js — 홈페이지에 내장된 관리자 화면 (#admin)
   ---------------------------------------------------------
   ★ 별도 서버나 DB 없이 GitHub 저장소 하나만 씁니다.
     · 이미지  → images/... 로 업로드 (GitHub Contents API)
     · 목록    → js/projects.js 커밋
     · 내 정보 → js/site-config.js 커밋
   ★ 일반 방문자는 이 화면을 볼 일이 없습니다.
     푸터의 작은 Admin 링크 또는 주소 끝의 #admin 으로만 열립니다.
   ★ 이 파일은 직접 수정하지 않아도 됩니다.
   ========================================================= */
(function () {
  "use strict";

  /* =========================================================
     0. 작은 도구들
     ========================================================= */

  var API = "https://api.github.com";
  var STORE_KEY = "colorist.admin.conn";
  /* 인사이트 탭 — Cloudflare Worker (비공개 방문자 통계). GET /stats 는 GitHub @colorminu 토큰으로만 열립니다. */
  var ANALYTICS_ENDPOINT = "https://colorminu-analytics.color-minu.workers.dev";

  function emptyInsights() {
    return { range: "7d", data: null, loading: false, error: "", errorKind: "", openProject: "", reqId: 0 };
  }

  function txt(v) {
    return v === null || v === undefined ? "" : String(v).trim();
  }

  function esc(v) {
    return String(v === null || v === undefined ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function clone(v) {
    if (v === undefined || v === null) return v;
    return JSON.parse(JSON.stringify(v));
  }

  function el(id) {
    return document.getElementById(id);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function stampText() {
    var d = new Date();
    return (
      d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) +
      " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes())
    );
  }

  function splitLines(v) {
    return String(v || "")
      .split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(function (s) { return s !== ""; });
  }

  function splitParas(v) {
    return String(v || "")
      .split(/\n\s*\n/)
      .map(function (s) { return s.replace(/\s+$/, "").trim(); })
      .filter(function (s) { return s !== ""; });
  }

  function baseName(p) {
    var s = String(p || "").split("?")[0];
    return s.substring(s.lastIndexOf("/") + 1) || s;
  }

  function sizeText(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " KB";
    return (bytes / 1024 / 1024).toFixed(1) + " MB";
  }

  /* =========================================================
     1. UTF-8 · Base64 (브라우저 없이도 검증할 수 있게 직접 구현)
     ========================================================= */

  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

  function utf8Bytes(str) {
    var out = [];
    var i, c, c2, cp;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c < 0x80) {
        out.push(c);
      } else if (c < 0x800) {
        out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        c2 = str.charCodeAt(i + 1);
        if (c2 >= 0xdc00 && c2 <= 0xdfff) {
          cp = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
          i++;
        } else {
          out.push(0xef, 0xbf, 0xbd); // 짝이 없는 상위 서로게이트
        }
      } else if (c >= 0xdc00 && c <= 0xdfff) {
        out.push(0xef, 0xbf, 0xbd); // 짝이 없는 하위 서로게이트
      } else {
        out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      }
    }
    return out;
  }

  function bytesToBase64(bytes) {
    var out = "";
    var i, b1, b2, n;
    for (i = 0; i < bytes.length; i += 3) {
      b1 = i + 1 < bytes.length ? bytes[i + 1] : -1;
      b2 = i + 2 < bytes.length ? bytes[i + 2] : -1;
      n = ((bytes[i] & 255) << 16) | (((b1 < 0 ? 0 : b1) & 255) << 8) | ((b2 < 0 ? 0 : b2) & 255);
      out += B64.charAt((n >> 18) & 63);
      out += B64.charAt((n >> 12) & 63);
      out += b1 < 0 ? "=" : B64.charAt((n >> 6) & 63);
      out += b2 < 0 ? "=" : B64.charAt(n & 63);
    }
    return out;
  }

  function base64ToBytes(b64) {
    var clean = String(b64 || "").replace(/[^A-Za-z0-9+/]/g, "");
    var out = [];
    var i, n = 0, bits = 0, v;
    for (i = 0; i < clean.length; i++) {
      v = B64.indexOf(clean.charAt(i));
      if (v < 0) continue;
      n = (n << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((n >> bits) & 255);
      }
    }
    return out;
  }

  function utf8Decode(bytes) {
    var out = "";
    var i = 0, b, cp;
    while (i < bytes.length) {
      b = bytes[i++];
      if (b < 0x80) {
        out += String.fromCharCode(b);
      } else if (b >= 0xc0 && b < 0xe0) {
        out += String.fromCharCode(((b & 31) << 6) | (bytes[i++] & 63));
      } else if (b >= 0xe0 && b < 0xf0) {
        out += String.fromCharCode(((b & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63));
      } else if (b >= 0xf0) {
        cp = ((b & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
        cp -= 0x10000;
        out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
      }
    }
    return out;
  }

  function textToBase64(str) {
    return bytesToBase64(utf8Bytes(String(str)));
  }

  function base64ToText(b64) {
    return utf8Decode(base64ToBytes(b64));
  }

  /* =========================================================
     2. 파일로 저장할 JS 글자 만들기 (projects.js / site-config.js)
     ========================================================= */

  function jsLiteral(v) {
    // JSON.stringify 는 따옴표·줄바꿈·한글·이모지를 모두 안전하게 다룹니다.
    // 다만 U+2028/U+2029 는 자바스크립트에서 줄바꿈으로 읽힐 수 있어 따로 막습니다.
    return JSON.stringify(v, null, 2)
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
  }

  function projectsHeader() {
    return [
      "/* =========================================================",
      "   projects.js  —  작업물(프로젝트) 목록",
      "   ---------------------------------------------------------",
      "   ★ 이 파일은 포트폴리오 관리자 화면(#admin)에서 자동으로 저장했습니다.",
      "   ★ 손으로 고쳐도 됩니다. 다만 관리자에서 다시 저장하면 이 형식으로 정리됩니다.",
      "   ★ 위에서부터 차례대로 사이트에 나옵니다.",
      "   ★ 저장 시각: " + stampText(),
      "   ========================================================= */",
      "",
      ""
    ].join("\n");
  }

  function siteHeader() {
    return [
      "/* =========================================================",
      "   site-config.js  —  내 정보 (이름 / 첫 화면 / 소개 / 연락처 / 관리자 연결)",
      "   ---------------------------------------------------------",
      "   ★ 이 파일은 포트폴리오 관리자 화면(#admin)에서 자동으로 저장했습니다.",
      "   ★ 항목 이름: name 이름 · role 직함 · location 지역 · email 메일",
      "     links 연락처 목록 · hero 첫 화면 · about 소개",
      "     categories Work 필터 순서 · github 관리자 연결 정보(토큰은 저장되지 않음)",
      "   ★ 저장 시각: " + stampText(),
      "   ========================================================= */",
      "",
      ""
    ].join("\n");
  }

  /* 상단 고정(pinned) — pinned === true 일 때만 고정으로 취급합니다. */
  function isPinned(p) {
    return !!(p && p.pinned === true);
  }

  /* 고정된 작업물을 항상 목록 맨 앞으로 모읍니다. (고정끼리 / 미고정끼리 각 그룹 안의 순서는 그대로 유지) */
  function sortProjectsPinned(list) {
    if (!Array.isArray(list)) return list;
    var pinned = [];
    var rest = [];
    list.forEach(function (p) {
      (isPinned(p) ? pinned : rest).push(p);
    });
    return pinned.concat(rest);
  }

  function normalizeProject(p) {
    p = p || {};
    var out = {};
    var y = txt(p.year);
    var stills = [];

    out.id = txt(p.id);
    out.title = txt(p.title);
    // 공개 여부 — published === false 일 때만 비공개. 값이 없으면 공개(true)로 취급합니다.
    out.published = p.published === false ? false : true;
    // 상단 고정 — pinned === true 일 때만 저장합니다. (고정하지 않으면 필드를 생략)
    if (p.pinned === true) out.pinned = true;
    if (txt(p.client)) out.client = txt(p.client); // 예전 데이터 호환용 — 화면·폼에는 더 이상 쓰지 않습니다.
    if (txt(p.category)) out.category = txt(p.category);
    if (y) out.year = /^\d+$/.test(y) ? parseInt(y, 10) : y;
    if (txt(p.size).toLowerCase() === "wide") out.size = "wide";
    if (txt(p.cover)) out.cover = txt(p.cover);
    if (txt(p.production)) out.production = txt(p.production);
    if (txt(p.director)) out.director = txt(p.director);
    if (txt(p.dp)) out.dp = txt(p.dp);
    if (txt(p.di)) out.di = txt(p.di);
    if (txt(p.colorist)) out.colorist = txt(p.colorist);
    // 예전에 쓰던 camera 값은 shotBy 자리로 자연스럽게 이어받습니다.
    if (txt(p.shotBy)) out.shotBy = txt(p.shotBy);
    else if (txt(p.camera)) out.shotBy = txt(p.camera);
    if (txt(p.keyword)) out.keyword = txt(p.keyword);

    (Array.isArray(p.stills) ? p.stills : []).forEach(function (s) {
      var src = typeof s === "string" ? txt(s) : txt(s && s.src);
      var cap = s && typeof s === "object" ? txt(s.caption) : "";
      if (!src) return;
      stills.push(cap ? { src: src, caption: cap } : src);
    });
    out.stills = stills;

    // 스틸별 비공개 — hiddenStills: ["images/..."] (공개 화면 스틸 슬라이드에서 빠지는 스틸 경로)
    // 실제로 out.stills 에 남아 있는 경로만 남기고, 비공개 스틸이 없으면 필드를 쓰지 않습니다(예전 작업물과 같은 모양).
    var hiddenStills = [];
    (Array.isArray(p.hiddenStills) ? p.hiddenStills : []).forEach(function (h) {
      var hsrc = typeof h === "string" ? txt(h) : txt(h && h.src);
      if (!hsrc || hiddenStills.indexOf(hsrc) >= 0) return;
      var exists = stills.some(function (st) {
        return (typeof st === "string" ? st : txt(st && st.src)) === hsrc;
      });
      if (exists) hiddenStills.push(hsrc);
    });
    if (hiddenStills.length) out.hiddenStills = hiddenStills;

    // 영상 최대 5개 — videos: [ { url, poster } ] (비어 있는 슬롯은 저장하지 않습니다)
    // poster 는 ""(기본: 첫 스틸/커버) · "cover" · 이미지 경로(스틸 또는 직접 지정) 중 하나입니다.
    // 예전 단일 video(+ videoPosterIndex / videoPoster) 형식도 그대로 videos 로 옮겨 줍니다.
    var vids = [];
    if (Array.isArray(p.videos)) {
      p.videos.forEach(function (v) {
        if (!v || vids.length >= 5) return;
        var u = typeof v === "string" ? txt(v) : txt(v.url || v.video || v.videoUrl);
        if (!u) return;
        var ps = typeof v === "string" ? "" : txt(v.poster || v.videoPoster || v.videoPosterUrl);
        vids.push({ url: u, poster: ps });
      });
    }
    if (!vids.length) {
      var legacyUrl = txt(p.video || p.videoUrl);
      if (legacyUrl) {
        var legacyPoster = txt(p.videoPoster || p.videoPosterUrl);
        if (!legacyPoster) {
          var vpi = p.videoPosterIndex;
          if (typeof vpi === "string" && /^\d+$/.test(vpi.trim())) vpi = parseInt(vpi.trim(), 10);
          if (typeof vpi === "number" && vpi >= 0 && Math.floor(vpi) === vpi) {
            var st = stills[vpi];
            if (st) legacyPoster = typeof st === "string" ? st : txt(st.src);
          }
        }
        vids.push({ url: legacyUrl, poster: legacyPoster });
      }
    }
    if (vids.length) out.videos = vids;

    if (txt(p.beforeImage)) out.beforeImage = txt(p.beforeImage);
    if (txt(p.afterImage)) out.afterImage = txt(p.afterImage);
    if (txt(p.note)) out.note = txt(p.note);
    return out;
  }

  function serializeProjects(list) {
    var body = (Array.isArray(list) ? list : []).map(normalizeProject);
    return projectsHeader() + "window.PROJECTS = " + jsLiteral(body) + ";\n";
  }

  function serializeSite(cfg) {
    var c = clone(cfg || {});
    if (c.github) {
      c.github = {
        owner: txt(c.github.owner),
        repo: txt(c.github.repo),
        branch: txt(c.github.branch) || "main"
      };
    }
    return siteHeader() + "window.SITE = " + jsLiteral(c) + ";\n";
  }

  function runWindowScript(src) {
    var win = {};
    // 사이트가 <script> 로 읽는 것과 같은 방식으로 실행해 window.SITE / window.PROJECTS 를 꺼냅니다.
    var fn = new Function("window", String(src) + "\n;return window;");
    fn(win);
    return win;
  }

  function parseProjectsJS(src) {
    var w = runWindowScript(src);
    return Array.isArray(w.PROJECTS) ? w.PROJECTS : null;
  }

  function parseSiteJS(src) {
    var w = runWindowScript(src);
    return w.SITE && typeof w.SITE === "object" ? w.SITE : null;
  }

  /* =========================================================
     3. 주소 · 파일 이름 · 업로드 계획
     ========================================================= */

  function parseRepoInput(raw) {
    var s = txt(raw)
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/^github\.com\//i, "")
      .replace(/^\/+/, "")
      .replace(/\.git$/i, "")
      .replace(/\/+$/, "");
    var m = s.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
    if (!m) return null;
    return { owner: m[1], repo: m[2] };
  }

  function slugify(s) {
    var base = txt(s)
      .toLowerCase()
      .replace(/['"’`]/g, "")
      .replace(/[^a-z0-9\s-]/g, " ")
      .trim()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base;
  }

  function validId(id) {
    return /^[a-z0-9][a-z0-9-]{0,63}$/.test(txt(id));
  }

  function extForFile(file) {
    var name = (file && file.name) || "";
    var m = name.match(/\.([A-Za-z0-9]+)$/);
    var ext = m ? m[1].toLowerCase() : "";
    var allowed = { jpg: 1, jpeg: 1, png: 1, webp: 1, gif: 1, avif: 1, svg: 1 };
    if (allowed[ext]) return ext === "jpeg" ? "jpg" : ext;
    var type = ((file && file.type) || "").toLowerCase();
    if (type.indexOf("jpeg") >= 0) return "jpg";
    if (type.indexOf("png") >= 0) return "png";
    if (type.indexOf("webp") >= 0) return "webp";
    if (type.indexOf("gif") >= 0) return "gif";
    if (type.indexOf("avif") >= 0) return "avif";
    if (type.indexOf("svg") >= 0) return "svg";
    return "jpg";
  }

  function buildUploadPlan(cfg, projects, files, stamp) {
    var plan = [];
    var seen = {};

    function add(ref, path, scope) {
      var file = ref && files ? files[ref] : null;
      if (!file || seen[ref]) return;
      seen[ref] = true;
      plan.push({ ref: ref, path: path, scope: scope, file: file });
    }

    var hero = (cfg && cfg.hero) || {};
    var about = (cfg && cfg.about) || {};

    add(hero.image, "images/hero/hero-" + stamp + "." + extForFile(files && files[hero.image]), "site");
    (Array.isArray(about.gallery) ? about.gallery : []).forEach(function (src, i) {
      add(
        src,
        "images/about/about-" + (i + 1) + "-" + stamp + "." + extForFile(files && files[src]),
        "site"
      );
    });

    (projects || []).forEach(function (p) {
      var id = txt(p.id) || "etc";
      // 스틸을 먼저 등록합니다. 대표 이미지(cover)가 갤러리 스틸을 그대로 가리키면
      // 같은 파일을 한 번만 올리고 스틸 경로를 cover 와 그 스틸이 함께 씁니다.
      (Array.isArray(p.stills) ? p.stills : []).forEach(function (s, i) {
        var src = typeof s === "string" ? s : txt(s && s.src);
        add(src, "images/" + id + "/still-" + (i + 1) + "-" + stamp + "." + extForFile(files && files[src]), "projects");
      });
      add(p.cover, "images/" + id + "/cover-" + stamp + "." + extForFile(files && files[p.cover]), "projects");
      add(
        p.beforeImage,
        "images/" + id + "/before-" + stamp + "." + extForFile(files && files[p.beforeImage]),
        "projects"
      );
      add(
        p.afterImage,
        "images/" + id + "/after-" + stamp + "." + extForFile(files && files[p.afterImage]),
        "projects"
      );
    });

    return plan;
  }

  function deepReplaceRefs(obj, map) {
    if (typeof obj === "string") return map[obj] || obj;
    if (Array.isArray(obj)) {
      for (var i = 0; i < obj.length; i++) obj[i] = deepReplaceRefs(obj[i], map);
      return obj;
    }
    if (obj && typeof obj === "object") {
      for (var k in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, k)) obj[k] = deepReplaceRefs(obj[k], map);
      }
      return obj;
    }
    return obj;
  }

  function applyUploadPlan(cfg, projects, plan) {
    var map = {};
    (plan || []).forEach(function (u) {
      map[u.ref] = u.path;
    });
    deepReplaceRefs(cfg, map);
    deepReplaceRefs(projects, map);
    return map;
  }

  // 검증 스크립트에서 쓸 수 있게 열어둡니다. (화면에는 영향 없음)
  if (typeof window !== "undefined") {
    window.AdminCore = {
      utf8Bytes: utf8Bytes,
      bytesToBase64: bytesToBase64,
      base64ToBytes: base64ToBytes,
      utf8Decode: utf8Decode,
      textToBase64: textToBase64,
      base64ToText: base64ToText,
      jsLiteral: jsLiteral,
      normalizeProject: normalizeProject,
      serializeProjects: serializeProjects,
      serializeSite: serializeSite,
      parseProjectsJS: parseProjectsJS,
      parseSiteJS: parseSiteJS,
      parseRepoInput: parseRepoInput,
      slugify: slugify,
      validId: validId,
      extForFile: extForFile,
      buildUploadPlan: buildUploadPlan,
      applyUploadPlan: applyUploadPlan,
      deepReplaceRefs: deepReplaceRefs,
      splitLines: splitLines,
      splitParas: splitParas
    };
  }

  if (typeof document === "undefined") return;

  /* =========================================================
     4. 상태
     ========================================================= */

  var S = {
    open: false,
    view: "login", // login | work | about | project | insights
    demo: false,
    conn: null,
    shas: {},
    cfg: null,
    projects: [],
    files: {}, // blob URL → File
    editing: null, // { isNew, index, draft, suffix, idTouched }
    aboutImages: { hero: "" },
    aboutGallery: [],
    linksDraft: [],
    dirty: { projects: false, site: false },
    busy: false,
    status: null,
    statusTimer: 0,
    loginError: "",
    dialog: null,
    lastLogin: null,
    scrollY: 0,
    autoTried: false,
    lastPageHash: "#work", // 관리자를 닫을 때 돌아갈 페이지 해시(#work / #about / #contact)
    insights: emptyInsights() // 인사이트 탭 상태 (기간·데이터·펼친 작업물)
  };

  var root = null;
  var body = null;
  var stillDrag = null; // 스틸 카드 드래그 앤 드롭 진행 상태
  var projectDrag = null; // 작업물 목록 행 드래그 앤 드롭 진행 상태

  function status(text, kind, spin) {
    S.status = text ? { text: text, kind: kind || "", spin: !!spin } : null;
    renderStatus();
    if (S.statusTimer) {
      clearTimeout(S.statusTimer);
      S.statusTimer = 0;
    }
    if (text && kind !== "error") {
      S.statusTimer = setTimeout(function () {
        S.status = null;
        renderStatus();
      }, 7000);
    }
  }

  function renderStatus() {
    var box = el("adm-status");
    if (!box) return;
    if (!S.status) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    box.hidden = false;
    box.className = "adm-status" + (S.status.kind ? " is-" + S.status.kind : "");
    box.innerHTML =
      (S.status.spin ? '<span class="adm-spinner" aria-hidden="true"></span>' : "") +
      "<span>" + esc(S.status.text) + "</span>";
  }

  /* =========================================================
     5. 로그인 정보 보관
     ========================================================= */

  function saveConn(conn, remember) {
    var primary = remember ? window.localStorage : window.sessionStorage;
    var other = remember ? window.sessionStorage : window.localStorage;
    try {
      other.removeItem(STORE_KEY);
    } catch (e) {
      /* 무시 */
    }
    try {
      primary.setItem(STORE_KEY, JSON.stringify(conn));
    } catch (e) {
      /* 저장이 막힌 브라우저에서는 이번 방문에만 유지됩니다. */
    }
  }

  function loadConn() {
    try {
      var a = window.localStorage.getItem(STORE_KEY);
      if (a) return JSON.parse(a);
    } catch (e) {
      /* 무시 */
    }
    try {
      var b = window.sessionStorage.getItem(STORE_KEY);
      if (b) return JSON.parse(b);
    } catch (e) {
      /* 무시 */
    }
    return null;
  }

  function connRemembered() {
    try {
      return !!window.localStorage.getItem(STORE_KEY);
    } catch (e) {
      return false;
    }
  }

  function clearConn() {
    try {
      window.localStorage.removeItem(STORE_KEY);
    } catch (e) {
      /* 무시 */
    }
    try {
      window.sessionStorage.removeItem(STORE_KEY);
    } catch (e) {
      /* 무시 */
    }
  }

  /* =========================================================
     6. GitHub API
     ========================================================= */

  function ghMessage(st, data) {
    var extra = data && data.message ? data.message : "";
    if (st === 401) return "토큰이 올바르지 않거나 만료되었습니다. 새 토큰을 발급해 다시 입력해 주세요.";
    if (st === 403)
      return "권한이 부족합니다. 토큰의 Repository permissions → Contents 가 ‘Read and write’ 인지 확인해 주세요.";
    if (st === 404)
      return "저장소나 파일을 찾을 수 없습니다. ‘아이디/저장소’ 철자와 토큰의 저장소 접근 범위를 확인해 주세요.";
    if (st === 409) return "다른 곳에서 먼저 수정되었습니다. 저장소를 새로 불러온 뒤 다시 시도해 주세요.";
    if (st === 422)
      return "요청을 처리할 수 없습니다. 브랜치 이름과 파일 경로를 확인해 주세요." + (extra ? " (" + extra + ")" : "");
    if (st === 429) return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    return "GitHub 오류(" + st + ")" + (extra ? ": " + extra : "");
  }

  function networkMessage() {
    return (
      "네트워크에 연결할 수 없습니다. 인터넷 연결을 확인해 주세요. " +
      "피클 앱 안의 미리보기에서는 GitHub 연결이 막혀 있어, 컴퓨터 브라우저에서 열어야 저장할 수 있습니다."
    );
  }

  async function ghFetch(path, opts) {
    opts = opts || {};
    var headers = {
      Authorization: "Bearer " + S.conn.token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (opts.body) headers["Content-Type"] = "application/json";
    var res;
    try {
      res = await fetch(API + path, {
        method: opts.method || "GET",
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        cache: "no-store"
      });
    } catch (e) {
      throw new Error(networkMessage());
    }

    var raw = await res.text();
    var data = null;
    try {
      data = raw ? JSON.parse(raw) : null;
    } catch (e) {
      data = null;
    }
    if (!res.ok) {
      var err = new Error(ghMessage(res.status, data));
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function repoPath(p) {
    return txt(p)
      .split("/")
      .map(encodeURIComponent)
      .join("/");
  }

  async function ghGetFile(path) {
    var base = "/repos/" + S.conn.owner + "/" + S.conn.repo + "/contents/" + repoPath(path);
    var data;
    try {
      data = await ghFetch(base + "?ref=" + encodeURIComponent(S.conn.branch));
    } catch (e) {
      if (e.status === 404) return null;
      throw e;
    }
    if (!data || data.type !== "file") return null;
    var text = base64ToText(String(data.content || ""));
    S.shas[path] = data.sha;
    return { sha: data.sha, text: text };
  }

  async function ghPutFile(path, payload, message) {
    var base = "/repos/" + S.conn.owner + "/" + S.conn.repo + "/contents/" + repoPath(path);
    // 덮어쓰려면 기존 파일의 sha 가 필요합니다. (없으면 새 파일)
    var existing = await ghGetFile(path);
    var req = {
      message: message,
      content: payload.base64 !== undefined ? payload.base64 : textToBase64(payload.text || ""),
      branch: S.conn.branch
    };
    if (existing && existing.sha) req.sha = existing.sha;
    var res = await ghFetch(base, { method: "PUT", body: req });
    if (res && res.content) S.shas[path] = res.content.sha;
    return res;
  }

  function readFileBytes(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        resolve(new Uint8Array(fr.result));
      };
      fr.onerror = function () {
        reject(new Error("사진을 읽지 못했습니다: " + (file && file.name ? file.name : "")));
      };
      fr.readAsArrayBuffer(file);
    });
  }

  /* =========================================================
     7. 화면 틀
     ========================================================= */

  function buildShell() {
    root.innerHTML =
      '<div class="adm-bar"><div class="adm-bar-inner" id="adm-bar"></div></div>' +
      '<div id="adm-banner-wrap"></div>' +
      '<div class="adm-body" id="adm-body"></div>' +
      '<div class="adm-status" id="adm-status" hidden></div>';
    body = el("adm-body");
  }

  function tabButton(view, label) {
    return (
      '<button type="button" class="adm-tab' + (currentTab() === view ? " is-active" : "") +
      '" data-act="tab" data-view="' + view + '">' + label + "</button>"
    );
  }

  function currentTab() {
    if (S.view === "about") return "about";
    if (S.view === "insights") return "insights";
    return "work";
  }

  function renderBar() {
    var bar = el("adm-bar");
    if (!bar) return;

    var signedIn = !!(S.conn || S.demo) && S.view !== "login";
    var mode = S.demo ? "미리보기" : S.conn ? "GitHub 연결됨" : "관리자";

    var tabs = signedIn
      ? '<div class="adm-tabs" role="tablist">' + tabButton("work", "작업물") + tabButton("about", "내 정보") + tabButton("insights", "인사이트") + "</div>"
      : "";

    var right = "";
    if (signedIn) {
      right = S.demo
        ? '<button type="button" class="adm-icon-btn adm-icon-btn--text" data-act="to-login">GitHub 연결</button>'
        : '<button type="button" class="adm-icon-btn adm-icon-btn--text" data-act="logout">로그아웃</button>';
    }

    bar.innerHTML =
      '<div class="adm-brand">' +
      '<span class="adm-brand-k">' + esc(mode) + "</span>" +
      '<span class="adm-brand-v">' + esc(siteName()) + " · Admin</span>" +
      "</div>" +
      tabs +
      right +
      '<button type="button" class="adm-close" data-act="close" aria-label="관리자 닫기">닫기 <span aria-hidden="true">✕</span></button>';
  }

  function renderBanner() {
    var wrap = el("adm-banner-wrap");
    if (!wrap) return;
    if (!S.demo || S.view === "login") {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML =
      '<div class="adm-banner"><div class="adm-banner-inner">' +
      "<span>미리보기 모드 — 실제 공개 사이트 반영은 GitHub 연결 후 가능합니다. 여기서 한 편집은 저장되지 않습니다.</span>" +
      '<button type="button" class="adm-btn adm-btn-file" data-act="to-login">GitHub 연결하기</button>' +
      "</div></div>";
  }

  function siteName() {
    var n = S.cfg && txt(S.cfg.name);
    return n || "Portfolio";
  }

  function render() {
    if (stillDrag) endStillDrag(null, false);
    if (projectDrag) endProjectDrag(null, false);
    renderBar();
    renderBanner();
    if (S.view === "login") renderLogin();
    else if (S.view === "about") renderAbout();
    else if (S.view === "project") renderProjectForm();
    else if (S.view === "insights") renderInsights();
    else renderWork();
    renderStatus();
  }

  /* =========================================================
     8. 로그인 화면
     ========================================================= */

  function savedRepoSuggestion() {
    var c = S.conn || loadConn() || {};
    var g = (S.cfg && S.cfg.github) || {};
    var owner = txt(c.owner) || txt(g.owner);
    var repo = txt(c.repo) || txt(g.repo);
    return owner && repo ? owner + "/" + repo : "";
  }

  function fieldHTML(o) {
    return (
      '<div class="adm-field' + (o.wide ? " adm-field--wide" : "") + '">' +
      '<label class="adm-label" for="adm-' + esc(o.name) + '">' + esc(o.label) +
      (o.required ? ' <span class="adm-req">*</span>' : "") +
      "</label>" +
      (o.multiline
        ? '<textarea class="adm-textarea" id="adm-' + esc(o.name) + '" name="' + esc(o.name) + '" placeholder="' +
          esc(o.placeholder || "") + '">' + esc(o.value || "") + "</textarea>"
        : '<input class="adm-input" id="adm-' + esc(o.name) + '" name="' + esc(o.name) + '" type="' +
          esc(o.type || "text") + '" value="' + esc(o.value || "") + '" placeholder="' +
          esc(o.placeholder || "") + '"' + (o.inputmode ? ' inputmode="' + esc(o.inputmode) + '"' : "") + ">") +
      (o.hint ? '<p class="adm-hint">' + esc(o.hint) + "</p>" : "") +
      "</div>"
    );
  }

  function tokenHelpHTML() {
    return (
      '<details class="adm-help">' +
      "<summary>토큰은 어떻게 만드나요? (처음 한 번만, 3분)</summary>" +
      "<ol>" +
      "<li><a href=\"https://github.com/settings/personal-access-tokens/new\" target=\"_blank\" rel=\"noopener\">github.com/settings/personal-access-tokens/new</a> 를 엽니다. (GitHub 로그인 필요)</li>" +
      "<li><b>Token name</b> 에 아무 이름이나 적습니다. 예: <code>portfolio-admin</code></li>" +
      "<li><b>Expiration</b> 은 90 days 정도로 정합니다. 만료되면 새로 만들면 됩니다.</li>" +
      "<li><b>Repository access</b> → <b>Only select repositories</b> → 포트폴리오 저장소만 고릅니다.</li>" +
      "<li><b>Permissions</b> → <b>Repository permissions</b> → <b>Contents</b> 를 <b>Read and write</b> 로 바꿉니다. (다른 권한은 건드리지 않습니다)</li>" +
      "<li><b>Generate token</b> → <code>github_pat_…</code> 로 시작하는 값을 복사해 위 칸에 붙여넣습니다. 이 값은 다시 볼 수 없으니 그때 복사하세요.</li>" +
      "</ol>" +
      "</details>"
    );
  }

  function renderLogin() {
    var conn = S.conn || loadConn() || {};
    var g = (S.cfg && S.cfg.github) || {};
    var last = S.lastLogin || {};
    var repoValue =
      txt(last.repo) ||
      (txt(conn.owner) && txt(conn.repo) ? conn.owner + "/" + conn.repo : savedRepoSuggestion());
    var branchValue = txt(last.branch) || txt(conn.branch) || txt(g.branch) || "main";

    body.innerHTML =
      '<div class="adm-login">' +
      '<div class="adm-panel">' +
      '<h1 class="adm-h1">관리자 로그인</h1>' +
      '<p class="adm-lead">GitHub 저장소에 연결하면, 이 화면에서 작업물과 내 정보를 고쳐 바로 공개 사이트에 반영할 수 있습니다. 코드는 건드릴 필요 없습니다.</p>' +
      '<form id="adm-login-form" autocomplete="off" novalidate style="margin-top:20px">' +
      '<div class="adm-form-grid adm-form-grid--full">' +
      fieldHTML({
        label: "저장소",
        name: "repo",
        value: repoValue,
        placeholder: "seongminwoo/portfolio",
        required: true,
        hint: "GitHub 아이디/저장소 이름. 주소를 통째로 붙여넣어도 됩니다."
      }) +
      fieldHTML({
        label: "브랜치",
        name: "branch",
        value: branchValue,
        placeholder: "main",
        hint: "보통 main 입니다. 모르면 그대로 두세요."
      }) +
      '<div class="adm-field">' +
      '<label class="adm-label" for="adm-token">Personal access token <span class="adm-req">*</span></label>' +
      '<div class="adm-secret">' +
      '<input class="adm-input" id="adm-token" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" value="">' +
      '<button type="button" class="adm-secret-toggle" data-act="toggle-token" aria-label="토큰 보기">보기</button>' +
      "</div>" +
      '<p class="adm-hint">이 브라우저에만 저장되고, 사이트에는 절대 올라가지 않습니다.</p>' +
      "</div>" +
      "</div>" +
      '<label class="adm-check"><input type="checkbox" name="remember" checked> 이 기기에 로그인 유지</label>' +
      '<div class="adm-error" id="adm-login-error">' + esc(S.loginError) + "</div>" +
      '<div class="adm-btn-row">' +
      '<button type="button" class="adm-btn adm-btn-ghost" data-act="demo">토큰 없이 관리자 UI 미리보기</button>' +
      '<button type="button" class="adm-btn adm-btn-primary" data-act="connect" id="adm-connect">연결하기</button>' +
      "</div>" +
      "</form>" +
      "</div>" +
      tokenHelpHTML() +
      '<p class="adm-note">아직 GitHub 저장소가 없다면, 매뉴얼(MANUAL.md) 6장 「GitHub Pages로 무료 공개하기」를 먼저 따라 해 주세요. 저장소만 있으면 이 화면에서 모든 편집이 끝납니다.</p>' +
      "</div>";
  }

  function loginError(msg) {
    S.loginError = msg || "";
    var box = el("adm-login-error");
    if (box) box.textContent = S.loginError;
  }

  function readLoginForm() {
    var f = el("adm-login-form");
    if (!f) return null;
    var get = function (n) {
      var x = f.querySelector('[name="' + n + '"]');
      return x ? x.value : "";
    };
    var repo = parseRepoInput(get("repo"));
    var token = txt(get("token"));
    var branch = txt(get("branch")) || "main";
    var remember = !!(f.querySelector('[name="remember"]') || {}).checked;
    if (!repo) return { error: "저장소를 ‘아이디/저장소’ 형식으로 적어 주세요. 예: seongminwoo/portfolio" };
    if (!token) return { error: "Personal access token 을 붙여넣어 주세요." };
    return {
      conn: { owner: repo.owner, repo: repo.repo, branch: branch, token: token },
      remember: remember
    };
  }

  /* =========================================================
     9. 작업물 목록
     ========================================================= */

  function thumbHTML(src) {
    return src
      ? '<div class="adm-thumb"><img src="' + esc(src) + '" alt="" draggable="false"></div>'
      : '<div class="adm-thumb adm-thumb--empty"></div>';
  }

  /* 작업물 행 왼쪽의 드래그 핸들(⠿) — 스틸 카드 핸들과 같은 6점 아이콘입니다. */
  function dragHandleHTML() {
    return (
      '<span class="adm-row-handle" role="img" aria-label="끌어서 순서 바꾸기" title="⠿ 핸들을 잡고 끌어서 순서 바꾸기">' +
      '<svg viewBox="0 0 10 16" aria-hidden="true" focusable="false">' +
      '<circle cx="2.5" cy="2.5" r="1.45"/><circle cx="7.5" cy="2.5" r="1.45"/>' +
      '<circle cx="2.5" cy="8" r="1.45"/><circle cx="7.5" cy="8" r="1.45"/>' +
      '<circle cx="2.5" cy="13.5" r="1.45"/><circle cx="7.5" cy="13.5" r="1.45"/>' +
      "</svg></span>"
    );
  }

  function workRowHTML(p, i, total, canUp, canDown) {
    var wide = txt(p.size).toLowerCase() === "wide";
    var pub = p.published !== false;
    var pinned = isPinned(p);
    var stills = Array.isArray(p.stills) ? p.stills.length : 0;
    var meta = [txt(p.category), txt(p.year)].filter(function (s) { return s; }).join(" · ");
    var vids = normalizeProject(p).videos || [];
    var tail = [stills ? "스틸 " + stills + "장" : "스틸 없음", vids.length ? "영상 " + vids.length + "개" : ""]
      .filter(function (s) { return s; })
      .join(" · ");

    return (
      '<li class="adm-row adm-item' + (pub ? "" : " adm-row--private") + (pinned ? " adm-row--pinned" : "") +
      '" data-index="' + i + '" data-pinned="' + (pinned ? "1" : "0") + '" data-id="' + esc(txt(p.id)) + '">' +
      dragHandleHTML() +
      thumbHTML(activeCoverSrc(p)) +
      '<div class="adm-row-main">' +
      '<div class="adm-row-title">' + esc(txt(p.title) || "(제목 없음)") +
      (pinned ? '<span class="adm-badge adm-badge--pinned">📌 고정됨</span>' : "") +
      '<span class="adm-badge' + (wide ? " adm-badge--wide" : "") + '">' + (wide ? "와이드 2칸" : "보통") + "</span>" +
      '<span class="adm-badge ' + (pub ? "adm-badge--public" : "adm-badge--private") + '">' + (pub ? "공개" : "비공개") + "</span>" +
      "</div>" +
      '<div class="adm-row-meta">' + esc(meta || "카테고리 없음") + (tail ? " — " + esc(tail) : "") + "</div>" +
      "</div>" +
      '<div class="adm-row-actions">' +
      '<button type="button" class="adm-icon-btn adm-icon-btn--pin' + (pinned ? " is-pinned" : "") +
      '" data-act="toggle-pin" data-i="' + i + '" aria-pressed="' + (pinned ? "true" : "false") +
      '" aria-label="' + (pinned ? "상단 고정 해제" : "상단에 고정") + '" title="' + (pinned ? "상단 고정 해제" : "📌 상단에 고정") + '">📌</button>' +
      '<button type="button" class="adm-icon-btn" data-act="up" data-i="' + i + '" aria-label="위로"' +
      ((canUp === undefined ? i === 0 : !canUp) ? " disabled" : "") + ">↑</button>" +
      '<button type="button" class="adm-icon-btn" data-act="down" data-i="' + i + '" aria-label="아래로"' +
      ((canDown === undefined ? i === total - 1 : !canDown) ? " disabled" : "") + ">↓</button>" +
      '<button type="button" class="adm-icon-btn adm-icon-btn--text adm-icon-btn--publish" data-act="toggle-publish" data-i="' + i + '" title="' + (pub ? "비공개로 전환" : "공개로 전환") + '">' + (pub ? "비공개로" : "공개로") + "</button>" +
      '<button type="button" class="adm-icon-btn adm-icon-btn--text" data-act="edit" data-i="' + i + '">수정</button>' +
      '<button type="button" class="adm-icon-btn adm-icon-btn--text adm-icon-btn--del" data-act="del" data-i="' + i + '">삭제</button>' +
      "</div>" +
      "</li>"
    );
  }

  function saveBarHTML() {
    var dirtyProjects = S.dirty.projects;
    var dirtySite = S.dirty.site;
    if (!dirtyProjects && !dirtySite) return "";
    var what = [dirtyProjects ? "작업물" : "", dirtySite ? "내 정보" : ""].filter(function (s) { return s; }).join(" · ");
    return (
      '<div class="adm-savebar">' +
      "<p>" + esc(what) + "에 저장하지 않은 변경사항이 있습니다.</p>" +
      '<button type="button" class="adm-btn adm-btn-ghost" data-act="revert">되돌리기</button>' +
      '<button type="button" class="adm-btn adm-btn-primary" data-act="publish"' + (S.busy ? " disabled" : "") + ">" +
      (S.demo ? "미리보기 모드" : "사이트에 반영") +
      "</button>" +
      "</div>"
    );
  }

  function repoLineHTML() {
    if (S.demo) return '<p class="adm-repo">미리보기 모드 · 저장되지 않습니다</p>';
    if (!S.conn) return "";
    return (
      '<p class="adm-repo"><b>' + esc(S.conn.owner + "/" + S.conn.repo) + "</b> · " +
      esc(S.conn.branch) + " 브랜치</p>"
    );
  }

  function renderWork() {
    var projects = S.projects;
    var pinnedCount = projects.filter(isPinned).length;
    var rows = projects
      .map(function (p, i) {
        var pinned = isPinned(p);
        var html = "";
        if (i === 0 && pinnedCount > 0) {
          html += '<li class="adm-list-sep adm-list-sep--pin" aria-hidden="true"><span>📌 상단 고정</span></li>';
        }
        if (i === pinnedCount && pinnedCount > 0 && pinnedCount < projects.length) {
          html += '<li class="adm-list-sep" aria-hidden="true"><span>작업물</span></li>';
        }
        var canUp = i > 0 && isPinned(projects[i - 1]) === pinned;
        var canDown = i < projects.length - 1 && isPinned(projects[i + 1]) === pinned;
        html += workRowHTML(p, i, projects.length, canUp, canDown);
        return html;
      })
      .join("");

    var privateCount = projects.filter(function (p) { return p && p.published === false; }).length;

    body.innerHTML =
      '<div class="adm-page">' +
      '<div class="adm-page-head">' +
      "<div>" +
      '<h1 class="adm-h1">작업물</h1>' +
      '<p class="adm-lead">' + projects.length + "개" +
      (pinnedCount ? " · 고정 " + pinnedCount + "개" : "") +
      (privateCount ? " · 비공개 " + privateCount + "개" : "") +
      " · 위에서부터 사이트에 나오는 순서입니다.</p>" +
      repoLineHTML() +
      "</div>" +
      '<button type="button" class="adm-btn adm-btn-primary" data-act="new">+ 새 프로젝트 추가</button>' +
      "</div>" +
      (rows
        ? '<ul class="adm-list">' + rows + "</ul>"
        : '<div class="adm-empty">아직 등록된 작업물이 없습니다.<br>「+ 새 프로젝트 추가」로 첫 작업물을 올려 보세요.</div>') +
      '<p class="adm-hint" style="margin-top:16px">순서는 행을 마우스로 끌어다 놓거나 ↑ ↓ 버튼으로 바꿉니다. 폰·아이패드에서는 행 왼쪽의 <b>⠿ 핸들</b>을 손가락으로 잡고 끌면 바뀝니다. <b>📌</b> 로 상단 고정한 작업물은 맨 위에 「고정됨」 배지와 함께 모이고, 드래그·↑↓는 고정끼리 / 고정 안 한 작업물끼리 각각 안에서 움직입니다. 수정·삭제·순서 변경은 아래 「사이트에 반영」을 눌러야 실제 사이트에 저장됩니다.</p>' +
      "</div>" +
      saveBarHTML();
  }

  /* =========================================================
     9-1. 인사이트 탭 (비공개 방문자 통계 · Cloudflare Worker + D1)
     ---------------------------------------------------------
     · Worker 의 GET /stats 는 GitHub @colorminu 토큰으로만 열립니다.
     · #admin 이 이미 가진 GitHub 토큰(S.conn.token)을 Authorization 헤더로 보냅니다.
     · 기간: 오늘 / 7일 / 30일 / 전체  ·  작업물을 누르면 스틸별 체류가 펼쳐집니다.
     ========================================================= */

  function fmtInt(n) {
    var v = Math.round(Number(n) || 0);
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function secText(sec) {
    var s = Number(sec) || 0;
    if (s >= 60) {
      var m = Math.floor(s / 60);
      var r = Math.round(s - m * 60);
      if (r === 60) {
        m += 1;
        r = 0;
      }
      return m + "분 " + r + "초";
    }
    return (Math.round(s * 10) / 10) + "초";
  }

  function dayText(day) {
    var s = String(day || "");
    if (s.length < 10) return s;
    return parseInt(s.slice(5, 7), 10) + "월 " + parseInt(s.slice(8, 10), 10) + "일";
  }

  function shortDay(day) {
    var s = String(day || "");
    if (s.length < 10) return s;
    return parseInt(s.slice(5, 7), 10) + "/" + parseInt(s.slice(8, 10), 10);
  }

  function insightRangeLabel(range) {
    if (range === "today") return "오늘";
    if (range === "30d") return "최근 30일";
    if (range === "all") return "전체 기간";
    return "최근 7일";
  }

  function findAdminProject(projectId) {
    var list = S.projects || [];
    for (var i = 0; i < list.length; i++) {
      if (txt(list[i] && list[i].id) === projectId) return list[i];
    }
    return null;
  }

  function adminProjectStills(p) {
    if (!p) return [];
    var out = [];
    (Array.isArray(p.stills) ? p.stills : []).forEach(function (s) {
      var src = stillSrc(s);
      if (src) out.push(src);
    });
    return out;
  }

  /* 비공개 스틸 목록 — project.hiddenStills = ["images/...", ...] 에 들어 있는 스틸 경로.
     이 필드가 없는 예전 작업물은 전부 공개로 취급합니다. */
  function hiddenStillsOf(p) {
    var out = [];
    (Array.isArray(p && p.hiddenStills) ? p.hiddenStills : []).forEach(function (s) {
      var src = typeof s === "string" ? txt(s) : txt(s && s.src);
      if (src && out.indexOf(src) < 0) out.push(src);
    });
    return out;
  }

  function isStillHidden(p, src) {
    src = txt(src);
    return !!src && hiddenStillsOf(p).indexOf(src) >= 0;
  }

  /* 공개 화면에 보이는 스틸 경로만 (비공개 스틸 제외) */
  function adminPublicStillSrcs(p) {
    return adminProjectStills(p).filter(function (src) {
      return !isStillHidden(p, src);
    });
  }

  /* 공개 화면에 실제로 쓰일 대표 커버 — 대표 스틸(cover)이 비공개면 첫 공개 스틸로 대체, 없으면 "" */
  function activeCoverSrc(p) {
    if (!p) return "";
    var cover = txt(p.cover);
    if (cover && !isStillHidden(p, cover)) return cover;
    var pub = adminPublicStillSrcs(p);
    if (pub.length) return pub[0];
    return "";
  }

  function insightsRangeHTML() {
    var st = S.insights;
    var items = [
      ["today", "오늘"],
      ["7d", "7일"],
      ["30d", "30일"],
      ["all", "전체"]
    ];
    return (
      '<div class="adm-range" role="group" aria-label="통계 기간">' +
      items
        .map(function (it) {
          var on = st.range === it[0];
          return (
            '<button type="button" class="adm-range-btn' +
            (on ? " is-active" : "") +
            '" data-act="insight-range" data-range="' +
            it[0] +
            '" aria-pressed="' +
            (on ? "true" : "false") +
            '">' +
            it[1] +
            "</button>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  function renderInsights() {
    var st = S.insights;
    var head =
      '<div class="adm-page-head">' +
      "<div>" +
      '<h1 class="adm-h1">인사이트</h1>' +
      '<p class="adm-lead">공개 홈페이지 방문자·유입 경로·작업물별 스틸 체류 시간입니다. GitHub @colorminu 토큰으로만 열람됩니다.</p>' +
      "</div>" +
      insightsRangeHTML() +
      "</div>";

    var content = "";
    if (S.demo || !S.conn || !S.conn.token) {
      content =
        '<div class="adm-empty adm-insights-empty">' +
        '<p class="adm-empty-title">GitHub 연결 후 통계를 볼 수 있어요</p>' +
        '<p class="adm-hint">미리보기 모드에서는 실제 통계를 불러오지 않습니다.</p>' +
        '<div class="adm-btn-row"><button type="button" class="adm-btn adm-btn-primary" data-act="to-login">GitHub 연결하기</button></div>' +
        "</div>";
    } else if (st.error) {
      content =
        '<div class="adm-error">' +
        esc(st.error) +
        "</div>" +
        '<div class="adm-btn-row"><button type="button" class="adm-btn" data-act="insight-retry">다시 불러오기</button></div>';
    } else if (!st.data) {
      content =
        '<div class="adm-empty adm-insights-empty"><p class="adm-empty-title"><span class="adm-spinner" aria-hidden="true"></span> 통계를 불러오는 중…</p></div>';
    } else {
      content = insightsBodyHTML(st.data);
    }

    body.innerHTML = '<div class="adm-page adm-insights">' + head + content + "</div>";
  }

  function insightsBodyHTML(d) {
    var k = d.kpis || {};
    var c = d.clicks || {};
    var hasVisits = !!(k.visitors || k.views || k.dwellRecords);
    var clickTotal = Number(c.total);
    if (!isFinite(clickTotal)) clickTotal = (Number(c.email) || 0) + (Number(c.instagram) || 0);
    // 방문은 아직 없어도 클릭이 있으면 클릭 섹션은 빈 상태에 묻히지 않게 보여 줍니다.
    if (!hasVisits && !clickTotal) return insightsEmptyHTML(d);
    if (!hasVisits) {
      return (
        insightsClicksHTML(d) +
        '<section class="adm-ins-section adm-clicks-empty">' +
        '<p class="adm-ins-note">' +
        esc(insightRangeLabel(d.range)) +
        "에는 방문 기록이 아직 없어요. 홈페이지에 방문이 들어오면 방문 추이·유입 경로·인기 게시물이 여기에 표시됩니다.</p>" +
        "</section>" +
        insightsFootHTML(d)
      );
    }
    return (
      insightsKpiHTML(d) +
      insightsClicksHTML(d) +
      insightsChartHTML(d) +
      insightsSourcesHTML(d) +
      insightsProjectsHTML(d) +
      insightsFootHTML(d)
    );
  }

  function insightsEmptyHTML(d) {
    return (
      '<div class="adm-empty adm-insights-empty">' +
      '<p class="adm-empty-title">수집 시작됨 · 첫 방문이 들어오면 여기에 표시됩니다</p>' +
      '<p class="adm-hint">' +
      esc(insightRangeLabel(d.range)) +
      "에는 아직 기록이 없어요. 홈페이지에 방문이 들어오면 몇 초 안에 여기에 반영됩니다.</p>" +
      insightsFootHTML(d) +
      "</div>"
    );
  }

  function insightsKpiHTML(d) {
    var k = d.kpis || {};
    var cards = [
      { label: "방문자 수", sub: "UV · 고유 방문자", value: fmtInt(k.visitors), unit: "명" },
      {
        label: "조회수",
        sub: "페이지 방문 " + fmtInt(k.pageViews) + " + 작업물 열람 " + fmtInt(k.projectViews),
        value: fmtInt(k.views),
        unit: "회"
      },
      { label: "평균 체류 시간", sub: "스틸 1장당 평균", value: secText(k.avgDwellSec), unit: "" }
    ];
    return (
      '<div class="adm-kpis">' +
      cards
        .map(function (c) {
          return (
            '<div class="adm-kpi">' +
            '<p class="adm-kpi-label">' +
            esc(c.label) +
            "</p>" +
            '<p class="adm-kpi-value">' +
            esc(c.value) +
            (c.unit ? '<span class="adm-kpi-unit">' + c.unit + "</span>" : "") +
            "</p>" +
            '<p class="adm-kpi-sub">' +
            esc(c.sub) +
            "</p>" +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  var CLICK_PAGE_LABELS = { about: "About", contact: "Contact", footer: "Footer", work: "Work", other: "기타" };

  function clickPagesOf(c, target) {
    var out = [];
    var by = c && c.byPage && typeof c.byPage === "object" ? c.byPage : {};
    Object.keys(by).forEach(function (pg) {
      var row = by[pg] || {};
      var n = Number(row[target]) || 0;
      if (n > 0) out.push({ page: pg, label: CLICK_PAGE_LABELS[pg] || pg, count: n });
    });
    out.sort(function (a, b) {
      return b.count - a.count;
    });
    return out;
  }

  function clickCardHTML(c, target, label) {
    var total = Number(c && c[target]) || 0;
    var pages = clickPagesOf(c, target);
    var max = pages.length ? pages[0].count : 1;
    var rows = pages.length
      ? pages
          .map(function (p) {
            var w = Math.max(4, Math.round((p.count / max) * 100));
            return (
              '<li class="adm-click-page">' +
              '<span class="adm-click-page-label">' +
              esc(p.label) +
              "</span>" +
              '<span class="adm-click-page-track"><span class="adm-click-page-fill" style="width:' +
              w +
              '%"></span></span>' +
              '<span class="adm-click-page-num">' +
              fmtInt(p.count) +
              "회</span>" +
              "</li>"
            );
          })
          .join("")
      : '<li class="adm-click-page adm-click-page--none">아직 클릭 기록이 없습니다.</li>';
    return (
      '<div class="adm-click-card">' +
      '<div class="adm-click-top">' +
      '<span class="adm-click-label">' +
      esc(label) +
      "</span>" +
      '<span class="adm-click-value">' +
      fmtInt(total) +
      '<span class="adm-kpi-unit">회</span></span>' +
      "</div>" +
      '<ul class="adm-click-pages">' +
      rows +
      "</ul>" +
      "</div>"
    );
  }

  function insightsClicksHTML(d) {
    var c = d.clicks || {};
    var total = Number(c.total);
    if (!isFinite(total)) total = (Number(c.email) || 0) + (Number(c.instagram) || 0);
    return (
      '<section class="adm-ins-section adm-clicks">' +
      '<div class="adm-ins-head"><h2 class="adm-ins-h2">연락 · 링크 클릭</h2>' +
      '<p class="adm-ins-note">이메일 · 인스타그램 링크를 누른 횟수 · 합계 ' +
      fmtInt(total) +
      "회</p></div>" +
      '<div class="adm-click-grid">' +
      clickCardHTML(c, "email", "이메일") +
      clickCardHTML(c, "instagram", "인스타그램") +
      "</div>" +
      "</section>"
    );
  }

  function insightsChartHTML(d) {
    var daily = Array.isArray(d.daily) ? d.daily : [];
    if (!daily.length) return "";
    var max = 0;
    daily.forEach(function (x) {
      if ((x.visitors || 0) > max) max = x.visitors || 0;
    });
    if (!max) max = 1;
    var n = daily.length;
    var dense = n > 10; // 30일·전체는 숫자 라벨을 생략
    var labelEvery = Math.max(1, Math.ceil(n / 8));
    var cols = daily
      .map(function (x, i) {
        var v = x.visitors || 0;
        var h = v > 0 ? Math.max(4, Math.round((v / max) * 100)) : 0;
        var tip = dayText(x.day) + " · 방문자 " + v + "명 · 조회 " + (x.views || 0) + "회";
        var val = dense ? "" : '<span class="adm-chart-val">' + v + "</span>";
        var xl = i === 0 || i === n - 1 || i % labelEvery === 0 ? '<span class="adm-chart-xl">' + shortDay(x.day) + "</span>" : "";
        return (
          '<div class="adm-chart-col" title="' +
          esc(tip) +
          '"><div class="adm-chart-plot">' +
          val +
          '<span class="adm-chart-bar" style="height:' +
          h +
          '%"></span></div>' +
          xl +
          "</div>"
        );
      })
      .join("");
    return (
      '<section class="adm-ins-section">' +
      '<div class="adm-ins-head"><h2 class="adm-ins-h2">방문 추이</h2>' +
      '<p class="adm-ins-note">' +
      esc(insightRangeLabel(d.range)) +
      " · 막대는 일별 방문자 수(UV), 마우스를 올리면 조회수까지</p></div>" +
      '<div class="adm-chart' +
      (dense ? " is-dense" : "") +
      '"><div class="adm-chart-cols">' +
      cols +
      "</div></div>" +
      "</section>"
    );
  }

  function insightsSourcesHTML(d) {
    var refs = Array.isArray(d.referrers) ? d.referrers : [];
    var devs = Array.isArray(d.devices) ? d.devices : [];
    var refRows = refs.length
      ? refs
          .map(function (r) {
            var w = Math.max(0, Math.min(100, r.pct));
            return (
              '<li class="adm-barrow">' +
              '<span class="adm-barrow-label">' +
              esc(r.label) +
              "</span>" +
              '<span class="adm-barrow-track"><span class="adm-barrow-fill" style="width:' +
              w +
              '%"></span></span>' +
              '<span class="adm-barrow-num">' +
              esc(r.pct) +
              "% <em>" +
              fmtInt(r.visits) +
              "회</em></span>" +
              "</li>"
            );
          })
          .join("")
      : '<li class="adm-barrow adm-barrow--none">유입 기록이 없습니다.</li>';
    var devRows = devs.length
      ? devs
          .map(function (x) {
            var w = Math.max(0, Math.min(100, x.pct));
            return (
              '<li class="adm-barrow">' +
              '<span class="adm-barrow-label">' +
              esc(x.label) +
              "</span>" +
              '<span class="adm-barrow-track"><span class="adm-barrow-fill" style="width:' +
              w +
              '%"></span></span>' +
              '<span class="adm-barrow-num">' +
              esc(x.pct) +
              "% <em>" +
              fmtInt(x.visits) +
              "회</em></span>" +
              "</li>"
            );
          })
          .join("")
      : '<li class="adm-barrow adm-barrow--none">기록이 없습니다.</li>';
    return (
      '<div class="adm-ins-grid">' +
      '<section class="adm-ins-section">' +
      '<div class="adm-ins-head"><h2 class="adm-ins-h2">유입 경로</h2><p class="adm-ins-note">방문이 시작된 곳</p></div>' +
      '<ul class="adm-bar-list">' +
      refRows +
      "</ul>" +
      "</section>" +
      '<section class="adm-ins-section">' +
      '<div class="adm-ins-head"><h2 class="adm-ins-h2">기기</h2><p class="adm-ins-note">모바일 · 데스크톱 비율</p></div>' +
      '<ul class="adm-bar-list">' +
      devRows +
      "</ul>" +
      "</section>" +
      "</div>"
    );
  }

  function insightsStillsHTML(p, proj, stills) {
    var list = Array.isArray(stills) ? stills : [];
    if (!list.length) return '<div class="adm-ins-stills"><p class="adm-hint">아직 스틸 체류 기록이 없습니다.</p></div>';
    // 공개 사이트는 비공개 스틸을 뺀 목록으로 스틸 번호(1부터)를 매기므로 여기서도 같은 순서를 씁니다.
    var srcs = adminPublicStillSrcs(proj);
    var maxAvg = 0.1;
    list.forEach(function (s) {
      if (s.avgSec > maxAvg) maxAvg = s.avgSec;
    });
    var rows = list
      .map(function (s) {
        var src = srcs[s.stillIdx - 1] || (proj ? activeCoverSrc(proj) : "") || "";
        var w = Math.max(2, Math.min(100, Math.round((s.avgSec / maxAvg) * 100)));
        return (
          '<div class="adm-ins-still">' +
          '<span class="adm-ins-still-no">' +
          s.stillIdx +
          "</span>" +
          (src
            ? '<span class="adm-ins-still-thumb"><img src="' + esc(src) + '" alt="" loading="lazy" draggable="false"></span>'
            : '<span class="adm-ins-still-thumb adm-thumb--empty"></span>') +
          '<span class="adm-ins-still-main">' +
          '<span class="adm-ins-still-top"><span class="adm-ins-still-name">스틸 ' +
          s.stillIdx +
          '</span><span class="adm-ins-still-avg">평균 ' +
          esc(secText(s.avgSec)) +
          "</span></span>" +
          '<span class="adm-ins-still-track"><span class="adm-ins-still-fill" style="width:' +
          w +
          '%"></span></span>' +
          '<span class="adm-ins-still-meta">자동 ' +
          esc(secText(s.autoSec)) +
          " · 손으로 본 시간 " +
          esc(secText(s.manualSec)) +
          " · 확대 " +
          esc(secText(s.lightboxSec)) +
          " · " +
          fmtInt(s.views) +
          "회</span>" +
          "</span>" +
          "</div>"
        );
      })
      .join("");
    return '<div class="adm-ins-stills">' + rows + "</div>";
  }

  function insightsProjectsHTML(d) {
    var projects = Array.isArray(d.projects) ? d.projects : [];
    if (!projects.length) return "";
    var openId = S.insights.openProject || "";
    var rows = projects
      .slice(0, 20)
      .map(function (p, i) {
        var proj = findAdminProject(p.projectId);
        var title = proj ? txt(proj.title) || p.projectId : p.projectId;
        var cover = proj ? activeCoverSrc(proj) : "";
        var isOpen = openId === p.projectId;
        var stills = (d.stills && d.stills[p.projectId]) || [];
        var html =
          '<li class="adm-rank-item' +
          (isOpen ? " is-open" : "") +
          '">' +
          '<button type="button" class="adm-rank-row" data-act="insight-project" data-project="' +
          esc(p.projectId) +
          '" aria-expanded="' +
          (isOpen ? "true" : "false") +
          '">' +
          '<span class="adm-rank-no">' +
          (i + 1) +
          "</span>" +
          (cover
            ? '<span class="adm-rank-thumb"><img src="' + esc(cover) + '" alt="" loading="lazy" draggable="false"></span>'
            : '<span class="adm-rank-thumb adm-thumb--empty"></span>') +
          '<span class="adm-rank-main">' +
          '<span class="adm-rank-title">' +
          esc(title) +
          "</span>" +
          '<span class="adm-rank-meta">열람 ' +
          fmtInt(p.views) +
          "회 · 방문자 " +
          fmtInt(p.visitors) +
          "명 · 평균 체류 " +
          esc(secText(p.avgSec)) +
          " · 총 " +
          esc(secText(p.totalSec)) +
          "</span>" +
          "</span>" +
          '<span class="adm-rank-caret" aria-hidden="true">' +
          (isOpen ? "▴" : "▾") +
          "</span>" +
          "</button>";
        if (isOpen) html += insightsStillsHTML(p, proj, stills);
        html += "</li>";
        return html;
      })
      .join("");

    return (
      '<section class="adm-ins-section">' +
      '<div class="adm-ins-head"><h2 class="adm-ins-h2">인기 게시물</h2>' +
      '<p class="adm-ins-note">열람 많은 순 · 누르면 스틸별 평균 체류 시간이 펼쳐집니다</p></div>' +
      '<ol class="adm-rank">' +
      rows +
      "</ol>" +
      "</section>"
    );
  }

  function insightsFootHTML(d) {
    var t = "";
    try {
      var dt = new Date(d.generatedAt);
      if (!isNaN(dt.getTime())) t = pad2(dt.getHours()) + ":" + pad2(dt.getMinutes());
    } catch (e) {
      /* 무시 */
    }
    return (
      '<div class="adm-ins-foot">' +
      "<span>데이터 기준 " +
      esc(d.today || "") +
      " (KST)" +
      (t ? " · 불러온 시각 " + esc(t) : "") +
      "</span>" +
      '<button type="button" class="adm-btn adm-btn-ghost adm-btn-sm" data-act="insight-refresh">새로고침</button>' +
      "</div>"
    );
  }

  async function loadInsights(force) {
    var st = S.insights;
    if (S.demo || !S.conn || !S.conn.token) {
      if (S.view === "insights") renderInsights();
      return;
    }
    if (st.loading && !force) return;
    var reqId = ++st.reqId;
    st.loading = true;
    st.error = "";
    st.errorKind = "";
    if (S.view === "insights") renderInsights();
    try {
      var res = await fetch(ANALYTICS_ENDPOINT + "/stats?range=" + encodeURIComponent(st.range), {
        method: "GET",
        headers: { Authorization: "Bearer " + S.conn.token, Accept: "application/json" },
        cache: "no-store"
      });
      var data = null;
      try {
        data = await res.json();
      } catch (e) {
        data = null;
      }
      if (reqId !== st.reqId) return;
      if (!res.ok || !data || !data.ok) {
        if (res.status === 401) {
          st.error = "GitHub 토큰이 만료되었거나 올바르지 않아 통계를 불러오지 못했습니다. 로그아웃 후 다시 연결해 주세요.";
          st.errorKind = "auth";
        } else if (res.status === 403) {
          st.error = "이 GitHub 계정으로는 통계를 볼 수 없습니다. @colorminu 계정만 열람할 수 있습니다.";
          st.errorKind = "auth";
        } else {
          st.error = "통계를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요. (" + res.status + ")";
          st.errorKind = "net";
        }
        st.data = null;
      } else {
        st.data = data;
      }
    } catch (e) {
      if (reqId !== st.reqId) return;
      st.error = "통계 서버에 연결할 수 없습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.";
      st.errorKind = "net";
      st.data = null;
    } finally {
      if (reqId === st.reqId) {
        st.loading = false;
        if (S.view === "insights") renderInsights();
      }
    }
  }

  /* =========================================================
     10. 프로젝트 편집 폼
     ========================================================= */

  function categoryChoices() {
    var out = [];
    var list = (S.cfg && Array.isArray(S.cfg.categories) ? S.cfg.categories : []).concat(
      S.projects.map(function (p) { return txt(p.category); })
    );
    list.forEach(function (c) {
      c = txt(c);
      if (c && out.indexOf(c) < 0) out.push(c);
    });
    return out;
  }

  /* 새 작업물을 추가할 때 「컬러리스트」 입력칸에 미리 채워 두는 기본값 (한글 이름).
     기존 작업물을 수정할 때는 저장된 colorist 값을 그대로 불러오며, 비워 저장한 칸은 빈 칸으로 유지합니다. */
  var NEW_PROJECT_COLORIST = "성민우";

  /* 새 작업물을 추가할 때 「DI」 입력칸에 미리 채워 두는 기본값. 기존 작업물을 수정할 때는 저장된 di 값을 그대로 불러옵니다. */
  var NEW_PROJECT_DI = "SUBMARINE9";

  function emptyDraft() {
    return {
      id: "",
      title: "",
      client: "",
      category: (categoryChoices()[0] || "Commercial"),
      year: String(new Date().getFullYear()),
      size: "",
      cover: "",
      videos: draftVideos(null),
      production: "",
      director: "",
      dp: "",
      di: NEW_PROJECT_DI,
      published: true,
      pinned: false,
      colorist: NEW_PROJECT_COLORIST,
      shotBy: "",
      keyword: "",
      stills: [],
      hiddenStills: [],
      beforeImage: "",
      afterImage: "",
      note: ""
    };
  }

  /* 편집 폼의 영상 슬롯 5칸 — 항상 5개를 두고, 비어 있는 칸은 저장할 때 빠집니다. */
  function draftVideos(list) {
    var out = [];
    for (var i = 0; i < 5; i++) {
      var v = Array.isArray(list) && list[i] ? list[i] : null;
      out.push({
        url: v ? (typeof v === "string" ? txt(v) : txt(v.url || v.video || v.videoUrl)) : "",
        poster: v && typeof v === "object" ? txt(v.poster || v.videoPoster || v.videoPosterUrl) : ""
      });
    }
    return out;
  }

  function stillSrc(s) {
    return typeof s === "string" ? s : txt(s && s.src);
  }

  function stillCaption(s) {
    return s && typeof s === "object" ? txt(s.caption) : "";
  }

  function embedStateHTML(url) {
    var u = txt(url);
    if (!u) return { cls: "", text: "비워두면 이 칸은 공개 화면에 나오지 않습니다." };
    var core = window.PortfolioCore;
    if (!core || typeof core.toEmbed !== "function")
      return { cls: "", text: "영상 주소 확인은 사이트 스크립트가 필요합니다." };
    var v = core.toEmbed(u);
    if (v) return { cls: "is-ok", text: (v.provider === "youtube" ? "YouTube" : "Vimeo") + " 인식됨 ✓" };
    return { cls: "is-bad", text: "인식 불가 — 유튜브·비메오 주소를 확인해 주세요." };
  }

  /* 영상 포스터로 고를 수 있는 값 — ""(기본: 첫 스틸/커버), 스틸 경로, "cover" */
  function videoPosterOptionsHTML(d, current) {
    var stills = Array.isArray(d && d.stills) ? d.stills : [];
    var val = txt(current);
    var matched = false;
    var hasPublic = stills.some(function (s) {
      var src = stillSrc(s);
      return !!src && !isStillHidden(d, src);
    });
    var html =
      '<option value=""' + (val === "" ? " selected" : "") + ">" +
      (hasPublic ? "기본 — 첫 공개 스틸" : "기본 — 대표 이미지(커버)") + "</option>";
    stills.forEach(function (s, i) {
      var src = stillSrc(s);
      var cap = stillCaption(s);
      var hid = isStillHidden(d, src);
      if (val === src) matched = true;
      html += '<option value="' + esc(src) + '"' + (val === src ? " selected" : "") + '>' +
        esc("스틸 " + (i + 1) + (cap ? " — " + cap : "") + (hid ? " (비공개 — 공개 화면에서는 기본 포스터로 대체)" : "")) + "</option>";
    });
    if (val && val !== "cover" && !matched) {
      html += '<option value="' + esc(val) + '" selected>' + esc("직접 지정한 이미지 — " + baseName(val)) + "</option>";
    }
    html += '<option value="cover"' + (val === "cover" ? " selected" : "") + ">대표 이미지 (커버)</option>";
    return html;
  }

  function videoSlotHTML(d, i) {
    var v = (d.videos && d.videos[i]) || { url: "", poster: "" };
    var n = i + 1;
    var st = embedStateHTML(v.url);
    return (
      '<div class="adm-video-slot" data-video-slot="' + i + '">' +
      '<div class="adm-video-slot-head">' +
      '<span class="adm-video-slot-title">영상 ' + n + "</span>" +
      '<span class="adm-video-slot-tag">' + (i === 0 ? "첫 번째 영상" : "비워 두면 표시되지 않습니다") + "</span>" +
      "</div>" +
      '<div class="adm-field">' +
      '<label class="adm-label" for="adm-video-' + i + '">YouTube · Vimeo 주소</label>' +
      '<input class="adm-input" id="adm-video-' + i + '" name="videoUrl" data-video-url="' + i + '" value="' + esc(v.url) +
      '" placeholder="https://youtu.be/… 또는 https://vimeo.com/…" spellcheck="false">' +
      '<p class="adm-embed' + (st.cls ? " " + st.cls : "") + '" id="adm-embed-' + i + '" data-video-embed="' + i + '">' + esc(st.text) + "</p>" +
      "</div>" +
      '<div class="adm-field" style="margin-top:12px">' +
      '<label class="adm-label" for="adm-video-poster-' + i + '">영상 ' + n + ' 포스터로 쓸 스틸</label>' +
      '<select class="adm-select" id="adm-video-poster-' + i + '" name="videoPoster" data-video-poster="' + i + '">' + videoPosterOptionsHTML(d, v.poster) + "</select>" +
      "</div>" +
      "</div>"
    );
  }

  function videoSlotsHTML(d) {
    var slots = [0, 1, 2, 3, 4].map(function (i) { return videoSlotHTML(d, i); }).join("");
    return (
      '<div class="adm-video-slots" id="adm-video-slots">' + slots + "</div>" +
      '<p class="adm-hint" style="margin-top:10px">최대 5개까지 넣을 수 있고, 비워 둔 칸은 공개 상세 화면에 나오지 않습니다. 영상이 1개면 지금처럼 큰 포스터 하나, 2~5개면 스틸처럼 가로로 넘기는 슬라이드(1장씩 딱딱 스와이프 · 자동 넘김 없음 · 아래 1 2 3 4 5 숫자 버튼)로 보입니다. 포스터를 고르지 않으면 첫 번째 스틸(스틸이 없으면 대표 이미지)을 쓰고, 포스터를 누르면 어두운 팝업에서 재생됩니다.</p>'
    );
  }

  function fileNote(src) {
    var f = S.files[src];
    if (f) return "새로 올릴 파일 · " + f.name + (f.size ? " · " + sizeText(f.size) : "");
    return src ? baseName(src) : "";
  }

  function imageBlockHTML(kind, src, opts) {
    opts = opts || {};
    src = txt(src);
    var tall = opts.tall ? " adm-image-prev--tall" : "";
    return (
      '<div class="adm-image" data-image="' + esc(kind) + '">' +
      (src
        ? '<div class="adm-image-prev' + tall + '"><img src="' + esc(src) + '" alt=""></div>'
        : '<div class="adm-image-prev' + tall + ' adm-image-prev--empty">이미지 없음</div>') +
      '<div class="adm-image-side">' +
      '<div class="adm-btn-row">' +
      '<label class="adm-btn adm-btn-file">' + (src ? "다른 파일로 바꾸기" : "파일 선택") +
      '<input type="file" accept="image/*" data-file="' + esc(kind) + '" hidden></label>' +
      (src
        ? '<button type="button" class="adm-btn adm-btn-ghost" data-act="clear-image" data-kind="' + esc(kind) + '">지우기</button>'
        : "") +
      "</div>" +
      (src ? '<p class="adm-hint">' + esc(fileNote(src)) + "</p>" : "") +
      (opts.hint ? '<p class="adm-hint">' + esc(opts.hint) + "</p>" : "") +
      "</div>" +
      "</div>"
    );
  }

  /* About 사진 갤러리 편집기 — 업로드·교체·삭제·순서 변경 */
  function galleryBlockHTML(list) {
    list = Array.isArray(list) ? list : [];
    var items = list
      .map(function (src, i) {
        return (
          '<li class="adm-gallery-item" data-gallery-index="' + i + '">' +
          '<div class="adm-gallery-head">' +
          '<span class="adm-still-num" aria-hidden="true">' + (i + 1) + "</span>" +
          '<div class="adm-gallery-actions">' +
          '<button type="button" class="adm-icon-btn" data-act="gallery-up" data-i="' + i + '" aria-label="앞으로"' +
          (i === 0 ? " disabled" : "") + ">↑</button>" +
          '<button type="button" class="adm-icon-btn" data-act="gallery-down" data-i="' + i + '" aria-label="뒤로"' +
          (i === list.length - 1 ? " disabled" : "") + ">↓</button>" +
          '<button type="button" class="adm-icon-btn adm-icon-btn--del" data-act="gallery-del" data-i="' + i + '" aria-label="삭제">✕</button>' +
          "</div>" +
          "</div>" +
          '<div class="adm-gallery-thumb"><img src="' + esc(src) + '" alt="" draggable="false"></div>' +
          '<div class="adm-gallery-foot">' +
          '<label class="adm-btn adm-btn-file">다른 파일로 바꾸기' +
          '<input type="file" accept="image/*" data-file="gallery-replace" data-i="' + i + '" hidden></label>' +
          '<p class="adm-hint">' + esc(fileNote(src)) + "</p>" +
          "</div>" +
          "</li>"
        );
      })
      .join("");
    return (
      '<div id="adm-gallery-block">' +
      (list.length
        ? '<ul class="adm-gallery" id="adm-gallery">' + items + "</ul>"
        : '<div class="adm-gallery-empty">아직 About 사진이 없습니다. 아래에서 사진을 올리면 About 화면 왼쪽에 나타납니다.</div>') +
      '<div class="adm-btn-row"><label class="adm-btn adm-btn-file">사진 추가' +
      '<input type="file" accept="image/*" multiple data-file="gallery-add" hidden></label></div>' +
      '<p class="adm-hint" style="margin-top:8px">About 화면 왼쪽에 <b>원본 비율 그대로</b> 세로로 보입니다. 여러 장이면 위에서부터 차례로 이어지고, ↑ ↓ 로 순서를 바꿀 수 있습니다. 사진을 비우면 About 화면은 본문만 넓게 보입니다.</p>' +
      "</div>"
    );
  }

  function refreshGallery() {
    var box = el("adm-gallery-block");
    if (!box) return;
    box.outerHTML = galleryBlockHTML(S.aboutGallery);
  }

  /* 이 스틸 경로를 쓰고 있는 스틸이 남아 있는지 (업로드 목록 정리용) */
  function stillsUseSrc(stills, src) {
    if (!src) return false;
    return (Array.isArray(stills) ? stills : []).some(function (s) {
      return stillSrc(s) === src;
    });
  }

  /* 대표 이미지가 어디서 왔는지: 갤러리 스틸 / 자동(첫 공개 스틸) / 비공개 대체(fallback) /
     비공개뿐(private-only) / 별도 이미지(custom) / 없음(none) */
  function coverInfo(d) {
    var stills = Array.isArray(d && d.stills) ? d.stills : [];
    var cover = txt(d && d.cover);
    var hidden = hiddenStillsOf(d);
    var isHiddenAt = function (i) {
      return hidden.indexOf(stillSrc(stills[i])) >= 0;
    };
    var firstPublic = -1;
    for (var k = 0; k < stills.length; k++) {
      if (stillSrc(stills[k]) && !isHiddenAt(k)) {
        firstPublic = k;
        break;
      }
    }
    if (cover) {
      for (var i = 0; i < stills.length; i++) {
        if (stillSrc(stills[i]) === cover) {
          if (!isHiddenAt(i)) return { kind: "still", index: i, src: cover };
          // 대표 스틸이 비공개 — 공개 스틸 중 첫 번째가 대신 대표로 쓰입니다.
          if (firstPublic >= 0)
            return { kind: "fallback", fromIndex: i, index: firstPublic, src: stillSrc(stills[firstPublic]) };
          return { kind: "private-only", fromIndex: i, index: -1, src: "" };
        }
      }
      return { kind: "custom", index: -1, src: cover };
    }
    if (firstPublic >= 0) return { kind: "auto", index: firstPublic, src: stillSrc(stills[firstPublic]) };
    if (stills.length) return { kind: "private-only", fromIndex: -1, index: -1, src: "" };
    return { kind: "none", index: -1, src: "" };
  }

  /* 스틸 갤러리 카드 목록 — 썸네일 바로 아래에 「비공개」 토글을 둡니다.
     비공개로 체크된 스틸은 썸네일을 흐리게 + 「비공개」 배지로 구분되고, 대표 썸네일 라디오는 고를 수 없습니다. */
  function stillsListHTML(d) {
    var stills = Array.isArray(d && d.stills) ? d.stills : [];
    if (!stills.length) return "";
    var hidden = hiddenStillsOf(d);
    var info = coverInfo(d);
    var hasStillCover = info.kind === "still" || info.kind === "fallback" || info.kind === "auto";
    return stills
      .map(function (s, i) {
        var src = stillSrc(s);
        var isHidden = hidden.indexOf(src) >= 0;
        var isCover = hasStillCover && !isHidden && src === info.src;
        return (
          '<li class="adm-still' + (isCover ? " is-cover" : "") + (isHidden ? " is-private" : "") + '" data-still-index="' + i + '">' +
          '<div class="adm-still-head">' +
          '<span class="adm-still-lead">' +
          '<span class="adm-still-num" aria-hidden="true">' + (i + 1) + "</span>" +
          '<span class="adm-still-handle" role="img" aria-label="끌어서 순서 바꾸기" title="⠿ 핸들을 잡고 끌어서 순서 바꾸기">' +
          '<svg viewBox="0 0 10 16" aria-hidden="true" focusable="false">' +
          '<circle cx="2.5" cy="2.5" r="1.45"/><circle cx="7.5" cy="2.5" r="1.45"/>' +
          '<circle cx="2.5" cy="8" r="1.45"/><circle cx="7.5" cy="8" r="1.45"/>' +
          '<circle cx="2.5" cy="13.5" r="1.45"/><circle cx="7.5" cy="13.5" r="1.45"/>' +
          "</svg></span>" +
          "</span>" +
          '<label class="adm-still-cover' + (isHidden ? " is-disabled" : "") + '"' +
          (isHidden ? ' title="비공개 스틸은 대표 썸네일로 고를 수 없습니다"' : "") + ">" +
          '<input type="radio" name="coverStill" value="' + i + '" data-cover-radio="' + i + '"' +
          (isCover ? " checked" : "") + (isHidden ? " disabled" : "") + '> <span>썸네일</span></label>' +
          "</div>" +
          '<div class="adm-still-thumb" title="끌어서 순서 바꾸기"><img src="' + esc(src) + '" alt="" draggable="false">' +
          (isHidden ? '<span class="adm-still-private-badge">비공개</span>' : "") +
          "</div>" +
          '<label class="adm-still-private' + (isHidden ? " is-checked" : "") + '">' +
          '<input type="checkbox" data-still-private="' + i + '"' + (isHidden ? " checked" : "") + '>' +
          '<span class="adm-still-private-text"><b>비공개</b><small>공개 스틸에서 숨김</small></span></label>' +
          '<input class="adm-input adm-input--sm" data-still-caption="' + i + '" placeholder="설명 (선택)" value="' +
          esc(stillCaption(s)) + '">' +
          '<div class="adm-still-actions">' +
          '<button type="button" class="adm-icon-btn" data-act="still-up" data-i="' + i + '" aria-label="앞으로"' +
          (i === 0 ? " disabled" : "") + ">↑</button>" +
          '<button type="button" class="adm-icon-btn" data-act="still-down" data-i="' + i + '" aria-label="뒤로"' +
          (i === stills.length - 1 ? " disabled" : "") + ">↓</button>" +
          '<button type="button" class="adm-icon-btn adm-icon-btn--del" data-act="still-del" data-i="' + i + '" aria-label="삭제">✕</button>' +
          "</div>" +
          "</li>"
        );
      })
      .join("");
  }

  /* 스틸 갤러리 아래 안내 — 대표 스틸을 비공개로 바꿨을 때 / 모든 스틸이 비공개일 때 / 비공개 스틸이 있을 때 */
  function stillsNoteHTML(d) {
    var stills = Array.isArray(d && d.stills) ? d.stills : [];
    if (!stills.length) return "";
    var hiddenCount = stills.filter(function (s) {
      return isStillHidden(d, stillSrc(s));
    }).length;
    var info = coverInfo(d);
    var items = [];
    if (hiddenCount >= stills.length) {
      items.push({
        kind: "warn",
        text: "모든 스틸이 비공개입니다. 공개 화면에는 스틸 슬라이드·컬러바가 나오지 않고, 대표 썸네일도 표시되지 않습니다. (영상이 있으면 영상은 그대로 보이고, 비공개 스틸 파일은 지워지지 않습니다.)"
      });
    } else if (info.kind === "fallback") {
      items.push({
        kind: "warn",
        text: "대표 썸네일로 고른 스틸 " + (info.fromIndex + 1) + "번이 비공개입니다. 공개 화면에서는 첫 공개 스틸(" + (info.index + 1) + "번)이 대신 대표로 표시됩니다. 그 스틸의 비공개를 해제하면 다시 원래 대표로 돌아옵니다."
      });
    }
    if (hiddenCount > 0 && hiddenCount < stills.length) {
      items.push({
        kind: "info",
        text: "비공개 스틸 " + hiddenCount + "장 · 공개 스틸 " + (stills.length - hiddenCount) + "장 — 비공개 스틸은 공개 사이트의 스틸 슬라이드에서 빠지고, 파일은 그대로 남아 여기서 다시 공개할 수 있습니다."
      });
    }
    return items
      .map(function (it) {
        return '<p class="adm-still-note-item adm-still-note-item--' + it.kind + '">' + esc(it.text) + "</p>";
      })
      .join("");
  }

  function stillsBlockHTML(d) {
    var stills = Array.isArray(d && d.stills) ? d.stills : [];
    return (
      '<ul class="adm-stills" id="adm-stills">' + stillsListHTML(d) + "</ul>" +
      '<div id="adm-still-note">' + stillsNoteHTML(d) + "</div>" +
      '<div class="adm-btn-row">' +
      '<label class="adm-btn adm-btn-file">스틸 추가' +
      '<input type="file" accept="image/*" multiple data-file="stills" hidden></label>' +
      "</div>" +
      '<p class="adm-hint" style="margin-top:8px">여러 장을 한 번에 고를 수 있습니다. 가로형(16:9) · 세로형(9:16) · 4:5 등 어떤 비율이든 함께 올릴 수 있고, 올린 파일은 리사이즈·크롭 없이 원본 비율 그대로 저장·표시됩니다. 상세 화면은 위에서부터 순서대로이고, 카드를 마우스로 끌어다 순서를 바꿀 수 있습니다. 폰·아이패드에서는 카드 위의 <b>⠿ 핸들</b>을 손가락으로 잡고 끌면 순서가 바뀝니다. (핸들 바깥을 훑으면 평소처럼 스크롤됩니다.) 카드의 <b>썸네일</b> 라디오를 고르면 그 스틸이 Work 목록의 대표 이미지가 됩니다. (고르지 않으면 첫 공개 스틸)</p>' +
      '<p class="adm-hint" style="margin-top:6px">카드 썸네일 아래 <b>비공개</b>를 체크하면 그 스틸은 공개 사이트의 스틸 슬라이드·라이트박스·컬러바에서 빠집니다. 파일은 지워지지 않고 체크를 풀면 다시 공개됩니다. 대표로 고른 스틸을 비공개로 바꾸면 공개 스틸 중 첫 번째가 대신 대표로 쓰이고, 모든 스틸이 비공개면 공개 화면에 스틸이 나오지 않습니다.</p>'
    );
  }

  /* 대표 이미지 블록 — 갤러리에서 고른 썸네일 미리보기 + (선택) 별도 이미지 업로드 */
  function coverBlockHTML(d) {
    var info = coverInfo(d);
    var status = "";
    if (info.kind === "still")
      status = "스틸 갤러리 " + (info.index + 1) + "번째 스틸을 대표 썸네일로 쓰고 있습니다.";
    else if (info.kind === "fallback")
      status = "대표 썸네일로 고른 스틸 " + (info.fromIndex + 1) + "번이 비공개라 공개 화면에서는 첫 공개 스틸(" + (info.index + 1) + "번)이 대신 표시됩니다.";
    else if (info.kind === "private-only")
      status = info.fromIndex >= 0
        ? "대표 썸네일로 고른 스틸 " + (info.fromIndex + 1) + "번이 비공개이고 공개 스틸이 하나도 없습니다. 공개 화면에는 이 작업물의 대표 썸네일이 표시되지 않습니다."
        : "모든 스틸이 비공개라 공개 화면에 보여 줄 스틸·대표 이미지가 없습니다.";
    else if (info.kind === "auto")
      status = "아직 고르지 않아 첫 공개 스틸" + (info.index > 0 ? "(" + (info.index + 1) + "번)" : "") + "이 대표 썸네일로 쓰입니다. 스틸 카드의 「썸네일」 라디오로 바꿀 수 있습니다.";
    else if (info.kind === "custom")
      status = "갤러리 스틸과 별개인 대표 이미지를 쓰고 있습니다. · " + fileNote(info.src);
    else
      status = "아직 대표 이미지가 없습니다. 스틸 갤러리에 이미지를 올리면 첫 공개 스틸이 자동으로 대표가 되고, 카드의 「썸네일」 라디오로 고를 수 있습니다.";

    var open = info.kind === "custom" ? " open" : "";
    return (
      '<div class="adm-cover" id="adm-cover-block">' +
      '<div class="adm-image">' +
      (info.src
        ? '<div class="adm-image-prev"><img src="' + esc(info.src) + '" alt=""></div>'
        : '<div class="adm-image-prev adm-image-prev--empty">이미지 없음</div>') +
      '<div class="adm-image-side">' +
      '<p class="adm-cover-status">' + esc(status) + "</p>" +
      '<p class="adm-hint">그리드 카드의 썸네일로 쓰입니다. 어떤 비율(가로 16:9 · 세로 9:16 · 4:5 등)이든 원본 비율 그대로 잘리지 않고 보입니다.</p>' +
      '<details class="adm-cover-more"' + open + ">" +
      "<summary>다른 이미지로 따로 올리기 (선택)</summary>" +
      '<div class="adm-cover-upload">' +
      '<label class="adm-btn adm-btn-file">' + (info.kind === "custom" ? "다른 파일로 바꾸기" : "대표 이미지 파일 선택") +
      '<input type="file" accept="image/*" data-file="cover" hidden></label>' +
      (info.kind === "custom"
        ? '<button type="button" class="adm-btn adm-btn-ghost" data-act="clear-image" data-kind="cover">지우기</button>'
        : "") +
      "</div>" +
      '<p class="adm-hint">갤러리 스틸과 다른 사진을 대표로 쓰고 싶을 때만 올리세요. 가로형·세로형 모두 제한 비율 없이 원본 비율 그대로 보입니다. 긴 변 1920px 이상 · 1MB 이하 권장.</p>' +
      "</details>" +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function sectionHTML(title, inner, hint) {
    return (
      '<section class="adm-section">' +
      '<div class="adm-section-head"><h2 class="adm-section-title">' + esc(title) + "</h2>" +
      (hint ? '<span class="adm-section-hint">' + esc(hint) + "</span>" : "") +
      "</div>" + inner + "</section>"
    );
  }

  function sizeRadiosHTML(size) {
    var wide = txt(size).toLowerCase() === "wide";
    return (
      '<div class="adm-radios">' +
      '<label class="adm-radio' + (wide ? "" : " is-checked") + '"><input type="radio" name="size" value=""' +
      (wide ? "" : " checked") + "> 보통 <small>1칸</small></label>" +
      '<label class="adm-radio' + (wide ? " is-checked" : "") + '"><input type="radio" name="size" value="wide"' +
      (wide ? " checked" : "") + "> 와이드 <small>2칸</small></label>" +
      "</div>"
    );
  }

  function publishSectionHTML(d) {
    var pub = d.published !== false;
    var pinned = d.pinned === true;
    return (
      '<section class="adm-section adm-publish" aria-labelledby="adm-publish-title">' +
      '<div class="adm-section-head"><h2 class="adm-section-title" id="adm-publish-title">공개 설정</h2>' +
      '<span class="adm-section-hint">공개 사이트 노출 여부</span></div>' +
      '<div class="adm-radios adm-publish-options" role="radiogroup" aria-label="공개 설정">' +
      '<label class="adm-radio adm-radio--public' + (pub ? " is-checked" : "") + '">' +
      '<input type="radio" name="published" value="true"' + (pub ? " checked" : "") + '> 공개 ' +
      '<small>Work 목록과 상세 화면에 표시</small></label>' +
      '<label class="adm-radio adm-radio--private' + (pub ? "" : " is-checked") + '">' +
      '<input type="radio" name="published" value="false"' + (pub ? "" : " checked") + '> 비공개 ' +
      '<small>공개 사이트에서 숨김</small></label>' +
      "</div>" +
      '<label class="adm-check adm-check--pin' + (pinned ? " is-checked" : "") + '">' +
      '<input type="checkbox" name="pinned"' + (pinned ? " checked" : "") + '> ' +
      "<span>📌 상단 고정 <small>공개 Work 목록의 맨 앞에 항상 먼저 표시</small></span></label>" +
      '<p class="adm-hint" style="margin-top:10px">비공개로 두면 방문자에게는 보이지 않고, 관리자 목록에만 남아 나중에 다시 공개할 수 있습니다. 「상단 고정」을 켜면 목록의 「📌」 버튼과 똑같이 고정됩니다.</p>' +
      "</section>"
    );
  }

  function renderProjectForm() {
    var d = S.editing.draft;
    var cats = categoryChoices();
    var known = cats.indexOf(txt(d.category)) >= 0;
    var catOptions = cats
      .map(function (c) {
        return '<option value="' + esc(c) + '"' + (c === txt(d.category) ? " selected" : "") + ">" + esc(c) + "</option>";
      })
      .join("");
    if (!known) catOptions = '<option value="' + esc(txt(d.category)) + '" selected>' + esc(txt(d.category)) + "</option>" + catOptions;
    catOptions += '<option value="__custom">직접 입력…</option>';

    body.innerHTML =
      '<div class="adm-page adm-page--form">' +
      '<button type="button" class="adm-back" data-act="cancel-edit">← 목록으로</button>' +
      '<div class="adm-page-head" style="margin-bottom:8px">' +
      '<div><h1 class="adm-h1">' + (S.editing.isNew ? "새 프로젝트" : "프로젝트 수정") + "</h1>" +
      '<p class="adm-lead">저장하면 이 브라우저의 목록이 먼저 바뀌고, 「사이트에 반영」에서 실제 사이트에 올라갑니다.</p></div>' +
      "</div>" +
      '<form id="adm-project-form" autocomplete="off" novalidate>' +
      publishSectionHTML(d) +
      sectionHTML(
        "기본 정보",
        '<div class="adm-form-grid">' +
        fieldHTML({ label: "제목", name: "title", value: d.title, placeholder: "예: IONIQ 6 N — Performance", required: true, wide: true }) +
        fieldHTML({ label: "연도", name: "year", value: d.year, placeholder: "2026", type: "text", inputmode: "numeric" }) +
        '<div class="adm-field"><label class="adm-label" for="adm-category">카테고리</label>' +
        '<select class="adm-select" id="adm-category" name="category">' + catOptions + "</select>" +
        '<input class="adm-input" name="categoryCustom" placeholder="새 카테고리 이름" value=""' +
        (known ? ' hidden style="display:none"' : "") + ">" +
        '<p class="adm-hint">Work 필터에 이 이름으로 표시됩니다.</p></div>' +
        fieldHTML({ label: "Production (제작)", name: "production", value: d.production, placeholder: "선택 — 없으면 비워두세요", hint: "상세 하단 크레딧 1줄 맨 앞(Director 앞)에 표시됩니다. 비우면 생략됩니다" }) +
        fieldHTML({ label: "Director (감독)", name: "director", value: d.director, placeholder: "선택 — 없으면 비워두세요" }) +
        fieldHTML({ label: "DP (촬영감독)", name: "dp", value: d.dp, placeholder: "선택 — 없으면 비워두세요" }) +
        fieldHTML({ label: "DI (색보정실)", name: "di", value: d.di, placeholder: "예: SUBMARINE9", hint: "상세 하단 크레딧 2줄 맨 앞(Colorist 앞)에 표시됩니다. 비우면 생략됩니다" }) +
        fieldHTML({ label: "컬러리스트", name: "colorist", value: d.colorist, placeholder: "예: 성민우", hint: "상세 하단 크레딧 2줄(DI 뒤)에 표시됩니다. 비우면 생략됩니다" }) +
        fieldHTML({ label: "Shot by (촬영)", name: "shotBy", value: d.shotBy, placeholder: "예: ARRI Alexa 35 · Sony VENICE 2" }) +
        fieldHTML({ label: "Keyword", name: "keyword", value: d.keyword, placeholder: "#청량한 #필름톤 #뷰티", hint: "상세 하단 크레딧 마지막 줄에 해시태그 그대로 표시됩니다" }) +
        '<div class="adm-field"><label class="adm-label" for="adm-id">주소용 이름 (id)</label>' +
        '<input class="adm-input" id="adm-id" name="id" value="' + esc(d.id) + '" placeholder="예: ioniq-6n" spellcheck="false">' +
        '<p class="adm-hint">영문 소문자·숫자·하이픈. 이미지 폴더 이름이 됩니다. 제목을 쓰면 자동으로 채워집니다.</p></div>' +
        "</div>" +
        '<div class="adm-field adm-field--wide" style="margin-top:14px">' +
        '<label class="adm-label" for="adm-note">작업 노트</label>' +
        '<textarea class="adm-textarea" id="adm-note" name="note" placeholder="보정 방향, 고민한 지점 등을 자유롭게">' +
        esc(d.note) + "</textarea></div>",
        "필수: 제목 · 대표 이미지"
      ) +
      sectionHTML("카드 크기", sizeRadiosHTML(d.size), "그리드에서 차지하는 칸") +
      /* 스틸 갤러리를 먼저 올리고, 그 스틸 중 포스터를 고르는 대표 이미지·영상 섹션을 아래에 둡니다. */
      sectionHTML("스틸 갤러리", stillsBlockHTML(d), "⠿ 핸들 끌어서 순서 변경 · 상세 화면에 순서대로") +
      sectionHTML("대표 이미지 (그리드 썸네일)", coverBlockHTML(d), "스틸 카드의 「썸네일」로 선택") +
      sectionHTML(
        "영상 (YouTube · Vimeo · 최대 5개)",
        videoSlotsHTML(d),
        "주소를 붙여넣으면 자동 인식"
      ) +
      sectionHTML(
        "Before / After (선택)",
        '<div class="adm-form-grid">' +
        '<div class="adm-field"><label class="adm-label">Before</label>' + imageBlockHTML("before", d.beforeImage) + "</div>" +
        '<div class="adm-field"><label class="adm-label">After</label>' + imageBlockHTML("after", d.afterImage) + "</div>" +
        "</div>" +
        '<p class="adm-hint" style="margin-top:10px">두 장을 모두 넣으면 상세 화면에 드래그 비교 슬라이더가 생깁니다. 같은 구도·같은 크기여야 자연스럽습니다.</p>'
      ) +
      '<div class="adm-error" id="adm-form-error"></div>' +
      '<div class="adm-btn-row" style="margin-top:20px">' +
      '<button type="button" class="adm-btn adm-btn-ghost" data-act="cancel-edit">취소</button>' +
      '<button type="button" class="adm-btn" data-act="save-edit">저장</button>' +
      '<button type="button" class="adm-btn adm-btn-primary" data-act="save-edit-publish">' +
      (S.demo ? "저장 (미리보기)" : "저장하고 사이트에 반영") + "</button>" +
      "</div>" +
      "</form></div>";
  }

  function showFormError(messages) {
    var box = el("adm-form-error");
    if (!box) return;
    box.innerHTML = messages
      .map(function (m) {
        return "<div>· " + esc(m) + "</div>";
      })
      .join("");
    box.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function syncStillsFromDom() {
    if (!S.editing) return;
    qsa("[data-still-caption]").forEach(function (input) {
      var i = parseInt(input.getAttribute("data-still-caption"), 10);
      var s = S.editing.draft.stills[i];
      if (!s) return;
      var cap = txt(input.value);
      if (typeof s === "string") {
        S.editing.draft.stills[i] = cap ? { src: s, caption: cap } : s;
      } else {
        s.caption = cap;
      }
    });

    // 스틸별 「비공개」 체크 상태도 현재 화면 값으로 맞춰 둡니다. (스틸 추가·이동·삭제 전에 체크가 풀리지 않게)
    var privBoxes = qsa("[data-still-private]");
    if (privBoxes.length) {
      var hset = [];
      privBoxes.forEach(function (cb) {
        if (!cb.checked) return;
        var pi = parseInt(cb.getAttribute("data-still-private"), 10);
        var ps = S.editing.draft.stills[pi];
        var psrc = ps && stillSrc(ps);
        if (psrc && hset.indexOf(psrc) < 0) hset.push(psrc);
      });
      S.editing.draft.hiddenStills = hset;
    }

    // 영상 포스터 선택도 현재 화면 값으로 맞춰 둡니다. (스틸 추가·이동 전에 선택이 풀리지 않게)
    qsa("[data-video-poster]").forEach(function (sel) {
      var i = parseInt(sel.getAttribute("data-video-poster"), 10);
      var v = S.editing.draft.videos && S.editing.draft.videos[i];
      if (v) v.poster = txt(sel.value);
    });
  }

  function refreshStills() {
    var list = el("adm-stills");
    if (!list || !S.editing) return;
    var d = S.editing.draft;
    list.innerHTML = stillsListHTML(d);
    var note = el("adm-still-note");
    if (note) note.innerHTML = stillsNoteHTML(d);
    refreshVideoPosterOptions();
    refreshCover();
  }

  /* 스틸 카드의 「비공개」 체크박스 토글 — hiddenStills 에 경로를 넣고 뺍니다. */
  function toggleStillPrivate(i, on) {
    if (!S.editing) return;
    syncStillsFromDom();
    var d = S.editing.draft;
    var s = d.stills[i];
    var src = stillSrc(s);
    if (!src) return;
    var hidden = hiddenStillsOf(d);
    var at = hidden.indexOf(src);
    if (on && at < 0) hidden.push(src);
    if (!on && at >= 0) hidden.splice(at, 1);
    d.hiddenStills = hidden;
    refreshStills();
    status(
      on
        ? "스틸 " + (i + 1) + "을(를) 비공개로 바꿨습니다. 「사이트에 반영」을 누르면 공개 사이트의 스틸 슬라이드에서 빠집니다."
        : "스틸 " + (i + 1) + "을(를) 다시 공개했습니다. 「사이트에 반영」을 누르면 공개 사이트에 다시 나옵니다."
    );
  }

  function refreshVideoPosterOptions() {
    if (!S.editing) return;
    var d = S.editing.draft;
    qsa("[data-video-poster]").forEach(function (sel) {
      var i = parseInt(sel.getAttribute("data-video-poster"), 10);
      var v = d.videos && d.videos[i];
      sel.innerHTML = videoPosterOptionsHTML(d, v ? v.poster : "");
    });
  }

  /* 스틸 카드의 「썸네일」 라디오·강조 표시를 현재 cover 에 맞춥니다. */
  function updateStillCoverMarks() {
    var list = el("adm-stills");
    if (!list || !S.editing) return;
    var d = S.editing.draft;
    var info = coverInfo(d);
    var hasStillCover = info.kind === "still" || info.kind === "fallback" || info.kind === "auto";
    qsa(".adm-still", list).forEach(function (li) {
      var idx = parseInt(li.getAttribute("data-still-index"), 10);
      var s = d.stills[idx];
      var src = s ? stillSrc(s) : "";
      var isHidden = isStillHidden(d, src);
      var on = !!s && !isHidden && hasStillCover && src === info.src;
      li.classList.toggle("is-cover", on);
      var r = li.querySelector('input[name="coverStill"]');
      if (r) {
        r.checked = on;
        r.disabled = isHidden;
      }
      var lab = li.querySelector(".adm-still-cover");
      if (lab) lab.classList.toggle("is-disabled", isHidden);
    });
  }

  function refreshCover() {
    if (!S.editing) return;
    var box = el("adm-cover-block");
    if (box) box.outerHTML = coverBlockHTML(S.editing.draft);
    updateStillCoverMarks();
  }

  /* 스틸 카드의 「썸네일」 라디오를 고르면 그 스틸이 곧 대표 이미지(cover)가 됩니다. */
  function setCoverFromStill(i) {
    if (!S.editing) return;
    syncStillsFromDom();
    var d = S.editing.draft;
    var s = d.stills[i];
    var src = stillSrc(s);
    if (!src) return;
    // 비공개 스틸은 대표 썸네일로 고를 수 없습니다.
    if (isStillHidden(d, src)) {
      refreshCover();
      return;
    }
    var old = txt(d.cover);
    if (old === src) {
      refreshCover();
      return;
    }
    // 스틸로 바꾸면, 전에 따로 올렸던 대표 이미지 파일은 업로드 목록에서 뺍니다.
    if (old && S.files[old] && !stillsUseSrc(d.stills, old)) delete S.files[old];
    d.cover = src;
    refreshCover();
  }

  function setImage(kind, src) {
    if (!S.editing) return;
    var d = S.editing.draft;
    if (kind === "cover") {
      // 스틸에서 대표를 고르다가 별도 이미지로 바꾸는 경우: 라디오 선택을 풀어야 하므로 목록도 갱신
      syncStillsFromDom();
      d.cover = src;
      refreshCover();
      return;
    }
    if (kind === "before") d.beforeImage = src;
    else if (kind === "after") d.afterImage = src;
    var box = document.querySelector('[data-image="' + kind + '"]');
    if (box) {
      box.outerHTML = imageBlockHTML(kind, src, {});
    }
  }

  function readProjectForm() {
    var f = el("adm-project-form");
    if (!f) return null;
    var get = function (n) {
      var x = f.querySelector('[name="' + n + '"]');
      return x ? x.value : "";
    };
    syncStillsFromDom();

    var d = S.editing.draft;
    d.title = txt(get("title"));
    d.year = txt(get("year"));
    d.production = txt(get("production"));
    d.director = txt(get("director"));
    d.dp = txt(get("dp"));
    d.di = txt(get("di"));
    d.colorist = txt(get("colorist"));
    d.shotBy = txt(get("shotBy"));
    d.keyword = txt(get("keyword"));
    d.note = get("note").replace(/^\s+|\s+$/g, "");

    // 영상 5칸 — 비어 있는 칸도 그대로 담아 두고, commitDraft 에서 빈 칸을 뺍니다.
    var nextVideos = [];
    for (var vi = 0; vi < 5; vi++) {
      var urlEl = f.querySelector('[data-video-url="' + vi + '"]');
      var posterSel = f.querySelector('[data-video-poster="' + vi + '"]');
      nextVideos.push({
        url: txt(urlEl ? urlEl.value : ""),
        poster: txt(posterSel ? posterSel.value : "")
      });
    }
    d.videos = nextVideos;

    var sel = f.querySelector('[name="category"]');
    var custom = f.querySelector('[name="categoryCustom"]');
    var cat = sel ? sel.value : "";
    if (cat === "__custom") cat = txt(custom && custom.value);
    d.category = txt(cat);

    var sizeEl = f.querySelector('input[name="size"]:checked');
    d.size = sizeEl ? txt(sizeEl.value) : "";

    var pubEl = f.querySelector('input[name="published"]:checked');
    d.published = !(pubEl && pubEl.value === "false");

    var pinEl = f.querySelector('input[name="pinned"]');
    d.pinned = !!(pinEl && pinEl.checked);

    var idEl = f.querySelector('[name="id"]');
    d.id = txt(idEl && idEl.value).toLowerCase();

    // 대표 이미지를 따로 고르지 않았으면 첫 공개 스틸이 대표 이미지로 들어갑니다.
    // (앞 스틸들이 비공개면 건너뛰고, 모든 스틸이 비공개면 cover 를 비워 둡니다 — 공개 화면은 빈 타일로 방어)
    if (!txt(d.cover) && d.stills.length) {
      for (var si = 0; si < d.stills.length; si++) {
        var ssrc = stillSrc(d.stills[si]);
        if (ssrc && !isStillHidden(d, ssrc)) {
          d.cover = ssrc;
          break;
        }
      }
    }

    var errors = [];
    if (!d.title) errors.push("제목을 입력해 주세요.");
    if (!d.id) errors.push("주소용 이름(id)을 입력해 주세요. 영문 소문자·숫자·하이픈만 쓸 수 있습니다.");
    else if (!validId(d.id)) errors.push("주소용 이름은 영문 소문자·숫자·하이픈만 쓸 수 있습니다. (예: ioniq-6n)");
    else if (idTaken(d.id, S.editing.index)) errors.push("‘" + d.id + "’ 은(는) 다른 프로젝트가 이미 쓰고 있습니다. 다른 이름을 써 주세요.");
    if (!txt(d.cover) && !d.stills.length) errors.push("대표 이미지를 지정해 주세요. 스틸 갤러리에 이미지를 올린 뒤 카드의 「썸네일」을 골라 주세요.");
    if (!txt(d.category)) errors.push("카테고리를 골라 주세요.");
    if (d.year && !/^\d{4}$/.test(d.year)) errors.push("연도는 숫자 4자리로 적어 주세요. (예: 2026)");
    if (!!txt(d.beforeImage) !== !!txt(d.afterImage))
      errors.push("Before/After는 두 장을 모두 넣어야 비교 슬라이더가 표시됩니다. 한쪽만 남기려면 둘 다 비워 주세요.");

    return errors;
  }

  function idTaken(id, exceptIndex) {
    return S.projects.some(function (p, i) {
      return i !== exceptIndex && txt(p.id).toLowerCase() === id;
    });
  }

  function commitDraft() {
    var d = S.editing.draft;
    var project = normalizeProject({
      id: d.id,
      title: d.title,
      published: d.published,
      pinned: !!d.pinned,
      client: d.client,
      category: d.category,
      year: d.year,
      size: d.size,
      cover: d.cover,
      videos: d.videos,
      production: d.production,
      director: d.director,
      dp: d.dp,
      di: d.di,
      colorist: d.colorist,
      shotBy: d.shotBy,
      keyword: d.keyword,
      stills: d.stills,
      hiddenStills: d.hiddenStills,
      beforeImage: d.beforeImage,
      afterImage: d.afterImage,
      note: d.note
    });

    if (S.editing.isNew) {
      // 새 작업물은 고정 그룹이 있으면 고정 그룹 끝, 없으면 일반 그룹 맨 앞에 넣습니다.
      var at = 0;
      while (at < S.projects.length && isPinned(S.projects[at])) at++;
      S.projects.splice(at, 0, project);
    } else {
      S.projects[S.editing.index] = project;
      // 편집하며 상단 고정을 켜거나 끈 경우에도 고정된 작업물은 맨 위에 모읍니다.
      S.projects = sortProjectsPinned(S.projects);
    }

    S.dirty.projects = true;
    S.editing = null;
  }

  /* =========================================================
     11. 내 정보 화면
     ========================================================= */

  function linesText(list) {
    return (Array.isArray(list) ? list : []).map(function (v) { return txt(v); }).filter(function (v) { return v; }).join("\n");
  }

  /* 공개 About 과 같은 순서(영문 블록 먼저 → 한글 블록)로 소개 문단을 보여 줍니다.
     저장할 때도 이 순서 그대로 저장되어 편집 화면과 공개 화면의 순서가 어긋나지 않습니다. */
  function bioOrderedText(list) {
    var hasHangul = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]/;
    var paras = (Array.isArray(list) ? list : [])
      .map(function (v) { return txt(v); })
      .filter(function (v) { return v; })
      .map(function (t) { return { text: t, ko: hasHangul.test(t) }; });
    return paras
      .filter(function (p) { return !p.ko; })
      .concat(paras.filter(function (p) { return p.ko; }))
      .map(function (p) { return p.text; })
      .join("\n\n");
  }

  function linksRowsHTML(links) {
    if (!links.length) {
      return '<p class="adm-hint">링크가 없습니다. 「+ 링크 추가」로 인스타그램·비메오 주소를 넣어 보세요.</p>';
    }
    return links
      .map(function (l, i) {
        return (
          '<div class="adm-link-row" data-link-row="' + i + '">' +
          '<div class="adm-field"><input class="adm-input adm-input--sm" data-link="label" placeholder="Email · Instagram" value="' + esc(l.label) + '"></div>' +
          '<div class="adm-field"><input class="adm-input adm-input--sm" data-link="text" placeholder="@handle" value="' + esc(l.text) + '"></div>' +
          '<div class="adm-field"><input class="adm-input adm-input--sm" data-link="href" placeholder="https://…" value="' + esc(l.href) + '" spellcheck="false"></div>' +
          '<button type="button" class="adm-icon-btn adm-icon-btn--del" data-act="del-link" data-i="' + i + '" aria-label="링크 삭제">✕</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function refreshLinks() {
    var box = el("adm-links");
    if (box) box.innerHTML = linksRowsHTML(S.linksDraft);
  }

  function syncLinksFromDom() {
    var rows = qsa("[data-link-row]");
    if (!rows.length) return;
    var out = [];
    rows.forEach(function (row) {
      var get = function (k) {
        var x = row.querySelector('[data-link="' + k + '"]');
        return x ? x.value : "";
      };
      var l = { label: txt(get("label")), text: txt(get("text")), href: txt(get("href")) };
      if (l.label || l.text || l.href) out.push(l);
    });
    S.linksDraft = out;
  }

  function renderAbout() {
    var c = S.cfg || {};
    var about = c.about || {};

    body.innerHTML =
      '<div class="adm-page adm-page--form">' +
      '<div class="adm-page-head" style="margin-bottom:10px">' +
      '<div><h1 class="adm-h1">내 정보</h1>' +
      '<p class="adm-lead">이름·소개·연락처입니다. 저장하면 공개 사이트의 About·Contact 이 바뀝니다.</p>' +
      repoLineHTML() + "</div></div>" +
      '<form id="adm-about-form" autocomplete="off" novalidate>' +
      sectionHTML(
        "기본 정보",
        '<div class="adm-form-grid">' +
        fieldHTML({ label: "이름", name: "name", value: c.name, placeholder: "Seong Minwoo" }) +
        fieldHTML({ label: "직함", name: "role", value: c.role, placeholder: "Colorist" }) +
        fieldHTML({ label: "지역", name: "location", value: c.location, placeholder: "Seoul, Korea" }) +
        fieldHTML({ label: "이메일", name: "email", value: c.email, placeholder: "hello@example.com", hint: "Contact 영역에 크게 표시됩니다." }) +
        "</div>"
      ) +
      sectionHTML(
        "About",
        '<div><label class="adm-label">About 사진</label>' +
        galleryBlockHTML(S.aboutGallery) +
        "</div>" +
        '<div class="adm-form-grid adm-form-grid--full" style="margin-top:18px">' +
        fieldHTML({ label: "소개 문단", name: "about.bio", value: bioOrderedText(about.bio), multiline: true, placeholder: "색보정은 장면에 감정을 입히는 일이라고 생각합니다.", hint: "문단은 빈 줄로 구분합니다." }) +
        fieldHTML({ label: "툴", name: "about.tools", value: linesText(about.tools), multiline: true, hint: "한 줄에 하나씩." }) +
        fieldHTML({ label: "경력", name: "about.career", value: linesText(about.career), multiline: true, hint: "한 줄에 하나씩. 예: 2023 – 현재  프리랜서 컬러리스트" }) +
        fieldHTML({ label: "주요 클라이언트", name: "about.clients", value: linesText(about.clients), multiline: true, hint: "한 줄에 하나씩." }) +
        "</div>"
      ) +
      sectionHTML(
        "링크 (Contact)",
        '<div id="adm-links">' + linksRowsHTML(S.linksDraft) + "</div>" +
        '<div class="adm-btn-row"><button type="button" class="adm-btn adm-btn-file" data-act="add-link">+ 링크 추가</button></div>',
        "Contact 영역에 순서대로"
      ) +
      '<div class="adm-error" id="adm-about-error"></div>' +
      '<div class="adm-btn-row" style="margin-top:18px">' +
      '<button type="button" class="adm-btn" data-act="save-about">저장</button>' +
      '<button type="button" class="adm-btn adm-btn-primary" data-act="save-about-publish">' +
      (S.demo ? "저장 (미리보기)" : "저장하고 사이트에 반영") + "</button>" +
      "</div>" +
      "</form></div>" +
      saveBarHTML();
  }

  function setAboutImage(kind, src) {
    if (kind === "hero") S.aboutImages.hero = src;
    var box = document.querySelector('[data-image="' + kind + '"]');
    if (box) {
      box.outerHTML = imageBlockHTML(kind, src, {
        hint: "21:9 · 2100×900 권장. 없으면 이미지 영역이 사라집니다."
      });
    }
  }

  function readAboutForm() {
    var f = el("adm-about-form");
    if (!f) return null;
    var v = function (n) {
      var x = f.querySelector('[name="' + n + '"]');
      return x ? x.value : "";
    };
    syncLinksFromDom();

    var next = clone(S.cfg || {});
    next.name = txt(v("name"));
    next.role = txt(v("role"));
    next.location = txt(v("location"));
    next.email = txt(v("email"));

    /* 첫 화면 (Hero) 블록은 공개 화면에서 제거됐습니다.
       site-config.js 의 hero 값은 예전 데이터 그대로 보존하고,
       #admin 저장 시 빈 값으로 덮어쓰지 않도록 여기서 건드리지 않습니다. */

    var about = Object.assign({}, next.about || {});
    about.gallery = (Array.isArray(S.aboutGallery) ? S.aboutGallery : [])
      .map(txt)
      .filter(function (s) {
        return !!s;
      });
    delete about.portrait;
    about.bio = splitParas(v("about.bio"));
    about.tools = splitLines(v("about.tools"));
    about.career = splitLines(v("about.career"));
    about.clients = splitLines(v("about.clients"));
    next.about = about;

    next.links = S.linksDraft.filter(function (l) {
      return l.label || l.text || l.href;
    });

    if (S.conn) {
      next.github = { owner: S.conn.owner, repo: S.conn.repo, branch: S.conn.branch };
    }
    return next;
  }

  /* =========================================================
     12. 대화상자 (alert/confirm 대신 화면 안에서)
     ========================================================= */

  function renderDialog() {
    var old = el("adm-dialog");
    if (old) old.parentNode.removeChild(old);
    if (!S.dialog) return;

    var d = S.dialog;
    var wrap = document.createElement("div");
    wrap.className = "adm-dialog";
    wrap.id = "adm-dialog";
    wrap.innerHTML =
      '<div class="adm-dialog-card" role="alertdialog" aria-modal="true">' +
      '<h2 class="adm-dialog-title">' + esc(d.title) + "</h2>" +
      '<p class="adm-dialog-text">' + d.text + "</p>" +
      '<div class="adm-dialog-actions">' +
      '<button type="button" class="adm-btn adm-btn-ghost" data-act="dialog-no">' + esc(d.cancel || "취소") + "</button>" +
      '<button type="button" class="adm-btn ' + (d.danger ? "adm-btn-danger" : "adm-btn-primary") + '" data-act="dialog-yes">' +
      esc(d.ok || "확인") + "</button>" +
      "</div></div>";
    (root || document.body).appendChild(wrap);
    var yes = wrap.querySelector('[data-act="dialog-yes"]');
    if (yes && yes.focus) {
      try {
        yes.focus({ preventScroll: true });
      } catch (e) {
        /* 무시 */
      }
    }
  }

  function ask(opts) {
    return new Promise(function (resolve) {
      S.dialog = {
        title: opts.title || "확인",
        text: opts.text || "",
        ok: opts.ok || "확인",
        cancel: opts.cancel || "취소",
        danger: !!opts.danger,
        resolve: resolve
      };
      renderDialog();
    });
  }

  function answerDialog(result) {
    var d = S.dialog;
    S.dialog = null;
    renderDialog();
    if (d) d.resolve(result);
  }

  /* =========================================================
     13. GitHub 연결 · 불러오기
     ========================================================= */

  async function connect(conn, remember) {
    S.busy = true;
    status("저장소 확인 중…", "", true);
    try {
      S.conn = conn;
      var repo = await ghFetch("/repos/" + conn.owner + "/" + conn.repo);
      if (repo && repo.permissions && repo.permissions.push === false) {
        S.warn = "이 토큰이 읽기 전용으로 보입니다. 저장할 때 권한 오류가 나면 Contents 권한을 Read and write 로 다시 발급해 주세요.";
      } else {
        S.warn = "";
      }
      try {
        await ghFetch("/repos/" + conn.owner + "/" + conn.repo + "/branches/" + encodeURIComponent(conn.branch));
      } catch (e) {
        if (e.status === 404) {
          throw new Error("브랜치 ‘" + conn.branch + "’ 를 찾을 수 없습니다. 보통 main 입니다. 저장소의 기본 브랜치 이름을 확인해 주세요.");
        }
        throw e;
      }

      await loadRemote(true);
      saveConn(conn, remember);
      S.demo = false;
      S.view = "work";
      S.loginError = "";
      status(S.warn || "연결되었습니다. 작업물과 내 정보를 불러왔습니다.", S.warn ? "" : "ok");
    } catch (e) {
      S.conn = null;
      loginError(e.message);
      status(e.message, "error");
    } finally {
      S.busy = false;
      render();
    }
  }

  /* About 사진 목록 — about.gallery 배열을 읽고, 예전 단일 portrait 설정도 호환합니다. */
  function aboutGalleryFrom(cfg) {
    var a = (cfg && cfg.about) || {};
    var g = Array.isArray(a.gallery)
      ? a.gallery.map(txt).filter(function (s) { return !!s; })
      : [];
    if (!g.length && txt(a.portrait)) g = [txt(a.portrait)];
    return g;
  }

  async function loadRemote(initial) {
    // 404(파일 없음)만 빈 목록으로 넘기고, 권한·네트워크 오류는 그대로 알립니다.
    var pf = await ghGetFile("js/projects.js");
    var sf = await ghGetFile("js/site-config.js");

    var projects = null;
    if (pf && pf.text) {
      try {
        projects = parseProjectsJS(pf.text);
      } catch (e) {
        throw new Error("저장소의 js/projects.js 를 읽지 못했습니다. 파일 형식이 바뀌었는지 확인해 주세요.");
      }
    }

    var cfg = null;
    if (sf && sf.text) {
      try {
        cfg = parseSiteJS(sf.text);
      } catch (e) {
        throw new Error("저장소의 js/site-config.js 를 읽지 못했습니다. 파일 형식이 바뀌었는지 확인해 주세요.");
      }
    }

    if (!projects) projects = clone(window.PROJECTS || []);
    if (!cfg) cfg = clone(window.SITE || {});

    S.projects = sortProjectsPinned(
      (projects || []).filter(function (p) {
        return p && txt(p.title);
      })
    );
    S.cfg = cfg || {};
    if (S.conn) {
      S.cfg.github = { owner: S.conn.owner, repo: S.conn.repo, branch: S.conn.branch };
    }
    S.files = {};
    S.dirty = { projects: false, site: false };
    S.editing = null;
    S.aboutImages = { hero: txt((S.cfg.hero || {}).image) };
    S.aboutGallery = aboutGalleryFrom(S.cfg);
    S.linksDraft = clone((S.cfg.links || []).filter(function (l) { return l && (l.href || l.label); }));

    if (!initial) status("저장소에서 최신 내용을 다시 불러왔습니다.", "ok");
  }

  /* =========================================================
     14. 저장(게시)
     ========================================================= */

  async function publish() {
    if (S.busy) return;
    if (S.demo) {
      status("미리보기 모드입니다 — 실제 사이트에는 반영되지 않았습니다. GitHub 연결 후 저장할 수 있습니다.", "", false);
      return;
    }
    if (!S.conn) {
      status("먼저 GitHub 저장소에 연결해 주세요.", "error");
      S.view = "login";
      render();
      return;
    }
    if (!S.dirty.projects && !S.dirty.site) {
      status("저장할 변경사항이 없습니다.");
      return;
    }

    S.busy = true;
    setBusyUI(true);
    try {
      var stamp = Date.now().toString(36);
      var plan = buildUploadPlan(S.cfg, S.projects, S.files, stamp);
      var siteImages = plan.filter(function (u) { return u.scope === "site"; }).length;
      var projImages = plan.filter(function (u) { return u.scope === "projects"; }).length;

      for (var i = 0; i < plan.length; i++) {
        status("이미지 업로드 중 " + (i + 1) + "/" + plan.length + "…", "", true);
        var bytes = await readFileBytes(plan[i].file);
        await ghPutFile(
          plan[i].path,
          { base64: bytesToBase64(bytes) },
          "chore(admin): 이미지 추가 — " + baseName(plan[i].path)
        );
      }
      var map = applyUploadPlan(S.cfg, S.projects, plan);
      if (map[S.aboutImages.hero]) S.aboutImages.hero = map[S.aboutImages.hero];
      S.aboutGallery = aboutGalleryFrom(S.cfg);
      plan.forEach(function (u) {
        delete S.files[u.ref];
      });

      // 업로드되지 않고 남은 사진(blob:)이 있으면 그대로 저장하지 않습니다.
      if (JSON.stringify([S.cfg, S.projects]).indexOf("blob:") >= 0) {
        throw new Error("올리지 못한 사진이 남아 있습니다. 사진을 다시 선택한 뒤 저장해 주세요.");
      }

      if (S.dirty.projects || projImages) {
        status("작업물 목록 저장 중…", "", true);
        await ghPutFile(
          "js/projects.js",
          { text: serializeProjects(S.projects) },
          "chore(admin): 작업물 목록 업데이트"
        );
      }
      if (S.dirty.site || siteImages) {
        status("내 정보 저장 중…", "", true);
        await ghPutFile(
          "js/site-config.js",
          { text: serializeSite(S.cfg) },
          "chore(admin): 내 정보 업데이트"
        );
      }

      S.dirty = { projects: false, site: false };
      status("완료! 약 30초~1분 뒤 공개 사이트에 반영됩니다.", "ok");
    } catch (e) {
      status("저장하지 못했습니다 — " + e.message, "error");
    } finally {
      S.busy = false;
      setBusyUI(false);
      render();
    }
  }

  function setBusyUI(busy) {
    qsa('[data-act="publish"], [data-act="save-edit-publish"], [data-act="save-about-publish"], [data-act="connect"]').forEach(
      function (b) {
        b.disabled = busy;
      }
    );
    if (root) root.classList.toggle("is-busy", busy);
  }

  async function revertAll() {
    var ok = await ask({
      title: "되돌리기",
      text: "저장하지 않은 변경사항을 모두 버리고, 마지막으로 불러온 내용으로 돌아갑니다. 계속할까요?",
      ok: "되돌리기",
      danger: true
    });
    if (!ok) return;
    S.editing = null;
    if (S.demo) {
      S.cfg = clone(window.SITE || {});
      S.projects = sortProjectsPinned(
        (clone(window.PROJECTS) || []).filter(function (p) { return p && txt(p.title); })
      );
      S.files = {};
      S.dirty = { projects: false, site: false };
      S.aboutImages = { hero: txt((S.cfg.hero || {}).image) };
      S.aboutGallery = aboutGalleryFrom(S.cfg);
      S.linksDraft = clone(S.cfg.links || []);
      status("미리보기 내용을 처음 상태로 되돌렸습니다.");
      render();
      return;
    }
    status("저장소에서 다시 불러오는 중…", "", true);
    try {
      await loadRemote(false);
    } catch (e) {
      status(e.message, "error");
    }
    render();
  }

  /* =========================================================
     15. 동작 처리
     ========================================================= */

  function openProjectEditor(index) {
    var isNew = index < 0;
    var draft = isNew ? emptyDraft() : normalizeProject(S.projects[index]);
    draft.videos = draftVideos(draft.videos);
    // 기존 작업물은 저장된 값(비워 둔 칸은 빈 문자열)을 그대로 불러옵니다. 기본값을 다시 채우지 않습니다.
    if (!isNew) {
      draft.stills = (S.projects[index].stills || []).map(function (s) {
        return typeof s === "string" ? { src: s, caption: "" } : { src: txt(s.src), caption: txt(s.caption) };
      });
      draft.hiddenStills = hiddenStillsOf(S.projects[index]);
    }
    S.editing = {
      isNew: isNew,
      index: isNew ? -1 : index,
      draft: draft,
      suffix: Math.random().toString(36).slice(2, 6),
      idTouched: !isNew
    };
    S.view = "project";
    render();
    window.scrollTo(0, 0);
    if (root) root.scrollTop = 0;
  }

  function applyEdit() {
    var errors = readProjectForm();
    if (errors && errors.length) {
      showFormError(errors);
      return false;
    }
    commitDraft();
    S.view = "work";
    render();
    return true;
  }

  async function removeProject(i) {
    var p = S.projects[i] || {};
    var ok = await ask({
      title: "프로젝트 삭제",
      text: "‘" + esc(txt(p.title) || "제목 없음") + "’ 을(를) 목록에서 지웁니다.<br>아래 「사이트에 반영」을 눌러야 실제 사이트에서 사라집니다.",
      ok: "삭제",
      danger: true
    });
    if (!ok) return;
    S.projects.splice(i, 1);
    S.dirty.projects = true;
    render();
  }

  function moveProject(i, delta) {
    var j = i + delta;
    if (j < 0 || j >= S.projects.length) return;
    // 고정된 작업물과 일반 작업물은 섞이지 않습니다. (그룹 경계는 넘지 않음)
    if (isPinned(S.projects[i]) !== isPinned(S.projects[j])) return;
    var tmp = S.projects[i];
    S.projects[i] = S.projects[j];
    S.projects[j] = tmp;
    S.dirty.projects = true;
    render();
  }

  function moveStill(i, delta) {
    if (!S.editing) return;
    syncStillsFromDom();
    var arr = S.editing.draft.stills;
    var j = i + delta;
    if (j < 0 || j >= arr.length) return;
    var tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
    // 영상 포스터는 스틸 경로로 기억하므로 순서를 바꿔도 그 스틸을 그대로 따라갑니다.
    refreshStills();
  }

  /* ---------- 스틸 카드 드래그 앤 드롭 ----------
     - 데스크톱(마우스·펜): 카드의 이미지·빈 영역 어디를 잡고 끌어도 순서를 바꿉니다.
     - 터치(폰·아이패드): 카드 상단의 전용 핸들(⠿, touch-action:none)을 잡았을 때만 드래그합니다.
       그래서 카드 나머지 영역(이미지·설명칸)을 훑으면 평소처럼 페이지가 스크롤됩니다.
     - 라디오·삭제/화살표 버튼·설명 입력칸 등 컨트롤 위에서 시작한 입력은 건드리지 않습니다.
     - 대표 썸네일(cover)과 영상 포스터(poster)는 스틸 경로로 기억하므로 순서를 바꿔도 그 스틸을 따라갑니다. */
  function stillHandleFromEvent(e) {
    if (!e.target || !e.target.closest) return null;
    var h = e.target.closest(".adm-still-handle");
    if (!h || !root || !root.contains(h)) return null;
    if (h.closest("input, button, label, select, textarea, a, option")) return null;
    return h;
  }

  function stillCardFromEvent(e) {
    if (!e.target || !e.target.closest) return null;
    if (e.target.closest("input, button, label, select, textarea, a, option")) return null;
    var li = e.target.closest(".adm-still");
    if (!li || !root || !root.contains(li)) return null;
    var list = li.parentNode;
    if (!list || list.id !== "adm-stills") return null;
    return li;
  }

  function onStillPointerDown(e) {
    if (!S.editing || stillDrag) return;
    var isTouch = e.pointerType === "touch";
    var handle = stillHandleFromEvent(e);
    // 터치는 전용 핸들(⠿)을 잡았을 때만 드래그합니다. 나머지 영역은 브라우저 기본 스크롤에 맡깁니다.
    if (isTouch && !handle) return;
    if (!isTouch && e.button !== 0) return;
    var li = stillCardFromEvent(e);
    if (!li) return;
    var idx = parseInt(li.getAttribute("data-still-index"), 10);
    if (isNaN(idx)) return;
    stillDrag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType || "mouse",
      startX: e.clientX,
      startY: e.clientY,
      offsetX: 0,
      offsetY: 0,
      li: li,
      from: idx,
      active: false,
      insertAt: idx,
      ghost: null
    };
    if (isTouch) {
      // 핸들은 touch-action: none 이라 손가락으로 잡는 순간 바로 들리고 페이지가 스크롤되지 않습니다.
      if (e.cancelable) e.preventDefault();
      beginStillDrag(e);
    }
  }

  function moveStillGhost(e) {
    var drag = stillDrag;
    if (!drag || !drag.ghost) return;
    var x = e.clientX - drag.offsetX;
    var y = e.clientY - drag.offsetY;
    drag.ghost.style.transform = "translate3d(" + x + "px," + y + "px,0)";
  }

  function clearStillDropMarks() {
    qsa(".adm-still.is-drop-target, .adm-still.is-drop-before, .adm-still.is-drop-after").forEach(function (li) {
      li.classList.remove("is-drop-target", "is-drop-before", "is-drop-after", "is-drop-vert");
    });
  }

  /* 지금 배치가 1열(세로)인지 확인합니다. */
  function stillSingleColumn(list) {
    var cards = qsa(".adm-still", list);
    if (cards.length < 2) return true;
    var top0 = cards[0].getBoundingClientRect().top;
    var sameRow = 0;
    for (var i = 0; i < cards.length; i++) {
      if (Math.abs(cards[i].getBoundingClientRect().top - top0) < 4) sameRow++;
    }
    return sameRow < 2;
  }

  function updateStillDropTarget(e) {
    var drag = stillDrag;
    if (!drag || !drag.active) return;
    var list = el("adm-stills");
    if (!list) return;
    clearStillDropMarks();
    drag.insertAt = drag.from;
    var cards = qsa(".adm-still", list).filter(function (n) {
      return n !== drag.li;
    });
    if (!cards.length) return;

    var best = null;
    var bestRect = null;
    var bestDist = Infinity;
    cards.forEach(function (li) {
      var r = li.getBoundingClientRect();
      var dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      var dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      var d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = li;
        bestRect = r;
      }
    });
    if (!best || !bestRect) return;

    var idx = parseInt(best.getAttribute("data-still-index"), 10);
    if (isNaN(idx)) return;

    // 앞/뒤 판정 — 세로(1열)든 가로(2열 이상)든 배치에 맞게:
    // · 1열: 위/아래 높이만 비교 (삽입선은 카드 위·아래 가로선)
    // · 2열 이상: 같은 줄에 있으면 왼쪽/오른쪽 절반, 줄 위·아래로 벗어나면 위/아래 기준 (가로선)
    var after;
    var vertLine;
    if (stillSingleColumn(list)) {
      after = e.clientY > bestRect.top + bestRect.height / 2;
      vertLine = true;
    } else if (e.clientY >= bestRect.top && e.clientY <= bestRect.bottom) {
      after = e.clientX > bestRect.left + bestRect.width / 2;
      vertLine = false;
    } else if (e.clientY < bestRect.top) {
      after = false;
      vertLine = true;
    } else {
      after = true;
      vertLine = true;
    }

    drag.insertAt = after ? idx + 1 : idx;
    var finalTo = drag.insertAt > drag.from ? drag.insertAt - 1 : drag.insertAt;
    if (finalTo === drag.from) return; // 원래 자리 그대로
    best.classList.add("is-drop-target", after ? "is-drop-after" : "is-drop-before");
    if (vertLine) best.classList.add("is-drop-vert");
  }

  function beginStillDrag(e) {
    var drag = stillDrag;
    if (!drag) return;
    syncStillsFromDom();
    var li = drag.li;
    var rect = li.getBoundingClientRect();
    if (!rect.width) {
      stillDrag = null;
      return;
    }
    drag.active = true;
    drag.offsetX = drag.startX - rect.left;
    drag.offsetY = drag.startY - rect.top;
    li.classList.add("is-dragging");
    if (root) root.classList.add("is-dragging-still");
    try {
      li.setPointerCapture(e.pointerId);
    } catch (err) {
      /* 포인터 캡처를 못 해도 document 리스너로 계속 동작합니다 */
    }
    if (window.getSelection) {
      try {
        window.getSelection().removeAllRanges();
      } catch (err) {
        /* noop */
      }
    }

    var ghost = document.createElement("div");
    ghost.className = "adm-still adm-still-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.width = rect.width + "px";
    var img = li.querySelector(".adm-still-thumb img");
    ghost.innerHTML =
      '<div class="adm-still-head"><span class="adm-still-num">' + (drag.from + 1) + "</span></div>" +
      '<div class="adm-still-thumb">' +
      (img ? '<img src="' + esc(img.getAttribute("src") || "") + '" alt="" draggable="false">' : "") +
      "</div>";
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    moveStillGhost(e);
  }

  function onStillPointerMove(e) {
    var drag = stillDrag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (dx * dx + dy * dy < 25) return; // 5px 넘게 움직이면 드래그 시작
      beginStillDrag(e);
      if (!stillDrag || !stillDrag.active) return;
    }
    e.preventDefault();
    moveStillGhost(e);
    updateStillDropTarget(e);
  }

  function endStillDrag(e, dropped) {
    var drag = stillDrag;
    if (!drag) return;
    if (e && e.pointerId !== drag.pointerId) return;
    stillDrag = null;
    if (!drag.active) return;
    if (e) e.preventDefault();
    clearStillDropMarks();
    if (drag.li) {
      drag.li.classList.remove("is-dragging");
      try {
        if (drag.li.releasePointerCapture) drag.li.releasePointerCapture(drag.pointerId);
      } catch (err) {
        /* noop */
      }
    }
    if (root) root.classList.remove("is-dragging-still");
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (!dropped) return;

    var to = drag.insertAt > drag.from ? drag.insertAt - 1 : drag.insertAt;
    var arr = S.editing && S.editing.draft && S.editing.draft.stills;
    if (!Array.isArray(arr) || !arr[drag.from]) return;
    if (to < 0) to = 0;
    if (to > arr.length - 1) to = arr.length - 1;
    if (to === drag.from) return;
    syncStillsFromDom();
    var moved = arr.splice(drag.from, 1)[0];
    arr.splice(to, 0, moved);
    // 영상 포스터·대표 썸네일은 스틸 경로로 기억하므로 순서를 바꿔도 그 스틸을 그대로 따라갑니다.
    refreshStills();
  }

  function onStillPointerUp(e) {
    if (!stillDrag || e.pointerId !== stillDrag.pointerId) return;
    endStillDrag(e, true);
  }

  function onStillPointerCancel(e) {
    if (!stillDrag || e.pointerId !== stillDrag.pointerId) return;
    endStillDrag(e, false);
  }

  /* ---------- 작업물 목록 행 드래그 앤 드롭 ----------
     - 데스크톱(마우스·펜): 행의 빈 영역·썸네일(버튼·링킬 제외)을 잡고 끌어 순서를 바꿉니다.
     - 터치(폰·아이패드): 행 왼쪽의 전용 핸들(⠿, touch-action:none)을 잡았을 때만 드래그합니다.
     - 고정(📌)된 작업물끼리 / 미고정 작업물끼리 각 그룹 안에서만 순서를 바꿉니다. (그룹 경계는 넘지 않음) */
  function projectHandleFromEvent(e) {
    if (!e.target || !e.target.closest) return null;
    var h = e.target.closest(".adm-row-handle");
    if (!h || !root || !root.contains(h)) return null;
    if (h.closest("input, button, label, select, textarea, a, option")) return null;
    return h;
  }

  function projectRowFromEvent(e) {
    if (!e.target || !e.target.closest) return null;
    if (e.target.closest("input, button, label, select, textarea, a, option")) return null;
    var li = e.target.closest(".adm-row");
    if (!li || !root || !root.contains(li)) return null;
    var list = li.parentNode;
    if (!list || !list.classList || !list.classList.contains("adm-list")) return null;
    if (li.classList.contains("adm-row-ghost")) return null;
    return li;
  }

  function onProjectPointerDown(e) {
    if (S.view !== "work" || S.editing || projectDrag || stillDrag) return;
    var isTouch = e.pointerType === "touch";
    var handle = projectHandleFromEvent(e);
    // 터치는 전용 핸들(⠿)을 잡았을 때만 드래그합니다. 나머지 영역은 브라우저 기본 스크롤에 맡깁니다.
    if (isTouch && !handle) return;
    if (!isTouch && e.button !== 0) return;
    var li = projectRowFromEvent(e);
    if (!li) return;
    var idx = parseInt(li.getAttribute("data-index"), 10);
    if (isNaN(idx) || !S.projects[idx]) return;
    projectDrag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType || "mouse",
      startX: e.clientX,
      startY: e.clientY,
      offsetX: 0,
      offsetY: 0,
      li: li,
      from: idx,
      pinned: isPinned(S.projects[idx]),
      active: false,
      insertAt: idx,
      ghost: null
    };
    if (isTouch) {
      // 핸들은 touch-action: none 이라 손가락으로 잡는 순간 바로 들리고 페이지가 스크롤되지 않습니다.
      if (e.cancelable) e.preventDefault();
      beginProjectDrag(e);
    }
  }

  function moveProjectGhost(e) {
    var drag = projectDrag;
    if (!drag || !drag.ghost) return;
    var x = e.clientX - drag.offsetX;
    var y = e.clientY - drag.offsetY;
    drag.ghost.style.transform = "translate3d(" + x + "px," + y + "px,0)";
  }

  function clearProjectDropMarks() {
    qsa(".adm-row.is-drop-target, .adm-row.is-drop-before, .adm-row.is-drop-after").forEach(function (li) {
      li.classList.remove("is-drop-target", "is-drop-before", "is-drop-after");
    });
  }

  function updateProjectDropTarget(e) {
    var drag = projectDrag;
    if (!drag || !drag.active) return;
    var list = drag.li.parentNode;
    if (!list) return;
    clearProjectDropMarks();
    drag.insertAt = drag.from;
    var rows = qsa(".adm-row", list).filter(function (n) {
      if (n === drag.li) return false;
      var idx = parseInt(n.getAttribute("data-index"), 10);
      if (isNaN(idx) || !S.projects[idx]) return false;
      // 같은 그룹(고정끼리 / 미고정끼리) 안의 행만 놓을 위치로 삼습니다.
      return isPinned(S.projects[idx]) === drag.pinned;
    });
    if (!rows.length) return;

    var best = null;
    var bestRect = null;
    var bestDist = Infinity;
    rows.forEach(function (li) {
      var r = li.getBoundingClientRect();
      var dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
      var dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
      var d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = li;
        bestRect = r;
      }
    });
    if (!best || !bestRect) return;
    var idx = parseInt(best.getAttribute("data-index"), 10);
    if (isNaN(idx)) return;

    // 행 목록은 항상 세로 1열 — 대상을 위/아래 절반 어디에 놓았는지로 앞/뒤를 정합니다.
    var after = e.clientY > bestRect.top + bestRect.height / 2;
    drag.insertAt = after ? idx + 1 : idx;
    var finalTo = drag.insertAt > drag.from ? drag.insertAt - 1 : drag.insertAt;
    if (finalTo === drag.from) return; // 원래 자리 그대로
    best.classList.add("is-drop-target", after ? "is-drop-after" : "is-drop-before");
  }

  function beginProjectDrag(e) {
    var drag = projectDrag;
    if (!drag) return;
    var li = drag.li;
    var rect = li.getBoundingClientRect();
    if (!rect.width) {
      projectDrag = null;
      return;
    }
    drag.active = true;
    drag.offsetX = drag.startX - rect.left;
    drag.offsetY = drag.startY - rect.top;
    li.classList.add("is-dragging");
    if (root) root.classList.add("is-dragging-project");
    try {
      li.setPointerCapture(e.pointerId);
    } catch (err) {
      /* 포인터 캐처를 못 해도 document 리스너로 계속 동작합니다 */
    }
    if (window.getSelection) {
      try {
        window.getSelection().removeAllRanges();
      } catch (err) {
        /* noop */
      }
    }

    var ghost = document.createElement("li");
    ghost.className = "adm-row adm-item adm-row-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ghost.style.width = rect.width + "px";
    var img = li.querySelector(".adm-thumb img");
    var titleEl = li.querySelector(".adm-row-title");
    var metaEl = li.querySelector(".adm-row-meta");
    ghost.innerHTML =
      dragHandleHTML() +
      '<div class="adm-thumb">' +
      (img ? '<img src="' + esc(img.getAttribute("src") || "") + '" alt="" draggable="false">' : "") +
      "</div>" +
      '<div class="adm-row-main">' +
      (titleEl ? '<div class="adm-row-title">' + titleEl.innerHTML + "</div>" : "") +
      (metaEl ? '<div class="adm-row-meta">' + metaEl.innerHTML + "</div>" : "") +
      "</div>";
    document.body.appendChild(ghost);
    drag.ghost = ghost;
    moveProjectGhost(e);
  }

  function onProjectPointerMove(e) {
    var drag = projectDrag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      var dx = e.clientX - drag.startX;
      var dy = e.clientY - drag.startY;
      if (dx * dx + dy * dy < 25) return; // 5px 넘게 움직이면 드래그 시작
      beginProjectDrag(e);
      if (!projectDrag || !projectDrag.active) return;
    }
    e.preventDefault();
    moveProjectGhost(e);
    updateProjectDropTarget(e);
  }

  function endProjectDrag(e, dropped) {
    var drag = projectDrag;
    if (!drag) return;
    if (e && e.pointerId !== drag.pointerId) return;
    projectDrag = null;
    if (!drag.active) return;
    if (e) e.preventDefault();
    clearProjectDropMarks();
    if (drag.li) {
      drag.li.classList.remove("is-dragging");
      try {
        if (drag.li.releasePointerCapture) drag.li.releasePointerCapture(drag.pointerId);
      } catch (err) {
        /* noop */
      }
    }
    if (root) root.classList.remove("is-dragging-project");
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    if (!dropped) return;

    var to = drag.insertAt > drag.from ? drag.insertAt - 1 : drag.insertAt;
    var arr = S.projects;
    if (!Array.isArray(arr) || !arr[drag.from]) return;
    if (to < 0) to = 0;
    if (to > arr.length - 1) to = arr.length - 1;
    if (to === drag.from) return;
    // 같은 그룹(고정끼리 / 미고정끼리) 안에서만 이동합니다.
    if (isPinned(arr[drag.from]) !== drag.pinned || isPinned(arr[to]) !== drag.pinned) return;
    var moved = arr.splice(drag.from, 1)[0];
    arr.splice(to, 0, moved);
    S.dirty.projects = true;
    render();
  }

  function onProjectPointerUp(e) {
    if (!projectDrag || e.pointerId !== projectDrag.pointerId) return;
    endProjectDrag(e, true);
  }

  function onProjectPointerCancel(e) {
    if (!projectDrag || e.pointerId !== projectDrag.pointerId) return;
    endProjectDrag(e, false);
  }

  function switchTab(view) {
    if (S.view === view) return;
    if (S.editing) {
      ask({
        title: "편집 중인 내용이 있습니다",
        text: "저장하지 않고 이동하면 지금 고친 내용이 사라집니다. 이동할까요?",
        ok: "이동"
      }).then(function (yes) {
        if (!yes) return;
        S.editing = null;
        gotoView(view);
      });
      return;
    }
    gotoView(view);
  }

  function gotoView(view) {
    if (view === "about") {
      S.aboutImages = { hero: txt((S.cfg.hero || {}).image) };
      S.aboutGallery = aboutGalleryFrom(S.cfg);
      S.linksDraft = clone((S.cfg.links || []).filter(function (l) { return l && (l.href || l.label); }));
      S.view = "about";
    } else if (view === "insights") {
      S.view = "insights";
    } else {
      S.view = "work";
    }
    render();
    if (S.view === "insights") loadInsights(true);
    if (root) root.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function logout() {
    var warn = S.editing || S.dirty.projects || S.dirty.site ? " 저장하지 않은 편집 내용도 함께 사라집니다." : "";
    ask({
      title: "로그아웃",
      text: "이 기기에 저장된 토큰을 지웁니다. 사이트는 그대로입니다." + warn + " 계속할까요?",
      ok: "로그아웃",
      danger: true
    }).then(function (yes) {
      if (!yes) return;
      clearConn();
      S.conn = null;
      S.demo = false;
      S.cfg = clone(window.SITE || {});
      S.projects = [];
      S.files = {};
      S.dirty = { projects: false, site: false };
      S.editing = null;
      S.insights = emptyInsights();
      S.view = "login";
      status("로그아웃했습니다. 저장된 토큰을 지웠습니다.", "ok");
      render();
    });
  }

  function startDemo() {
    S.demo = true;
    S.conn = null;
    S.cfg = clone(window.SITE || {}) || {};
    S.projects = sortProjectsPinned(
      (clone(window.PROJECTS || []) || []).filter(function (p) {
        return p && txt(p.title);
      })
    );
    S.files = {};
    S.dirty = { projects: false, site: false };
    S.editing = null;
    S.aboutImages = { hero: txt((S.cfg.hero || {}).image) };
    S.aboutGallery = aboutGalleryFrom(S.cfg);
    S.linksDraft = clone(S.cfg.links || []);
    S.view = "work";
    status("미리보기 모드 — 자유롭게 눌러보세요. 저장은 되지 않습니다.");
    render();
  }

  function toLogin() {
    var back = function () {
      S.demo = false;
      S.loginError = "";
      S.view = "login";
      render();
    };
    if (S.dirty.projects || S.dirty.site) {
      ask({
        title: "GitHub 연결",
        text: "미리보기에서 고친 내용은 연결 후 사라집니다. 계속할까요?",
        ok: "연결하기"
      }).then(function (yes) {
        if (yes) back();
      });
      return;
    }
    back();
  }

  /* =========================================================
     16. 이벤트
     ========================================================= */

  function handleFiles(files, kind, index) {
    if (!files || !files.length) return;

    if (!S.editing) {
      // 내 정보 탭의 이미지
      if (kind === "gallery-add") {
        Array.prototype.slice.call(files).forEach(function (file) {
          var u = URL.createObjectURL(file);
          S.files[u] = file;
          S.aboutGallery.push(u);
        });
        refreshGallery();
        return;
      }
      var file = files[0];
      var url = URL.createObjectURL(file);
      if (kind === "gallery-replace") {
        if (index >= 0 && index < S.aboutGallery.length) {
          var oldG = S.aboutGallery[index];
          if (oldG && S.files[oldG]) delete S.files[oldG];
          S.files[url] = file;
          S.aboutGallery[index] = url;
        }
        refreshGallery();
        return;
      }
      S.files[url] = file;
      if (kind === "hero") {
        var prev = S.aboutImages.hero;
        if (prev && S.files[prev]) delete S.files[prev];
        setAboutImage(kind, url);
      }
      return;
    }

    if (kind === "stills") {
      syncStillsFromDom();
      Array.prototype.slice.call(files).forEach(function (file) {
        var u = URL.createObjectURL(file);
        S.files[u] = file;
        S.editing.draft.stills.push({ src: u, caption: "" });
      });
      refreshStills();
      return;
    }

    var f = files[0];
    var blob = URL.createObjectURL(f);
    S.files[blob] = f;
    var key = kind === "cover" ? "cover" : kind === "before" ? "beforeImage" : "afterImage";
    var old = S.editing.draft[key];
    // 대표 이미지가 갤러리 스틸을 가리키고 있었다면 그 스틸의 파일은 지우지 않습니다.
    if (old && S.files[old] && !(kind === "cover" && stillsUseSrc(S.editing.draft.stills, old))) delete S.files[old];
    setImage(kind, blob);
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var btn = t.closest("[data-act]");
    if (!btn || !(root && root.contains(btn))) return;
    var act = btn.getAttribute("data-act");
    var i = parseInt(btn.getAttribute("data-i"), 10);

    if (act === "dialog-yes" || act === "dialog-no") {
      e.preventDefault();
      answerDialog(act === "dialog-yes");
      return;
    }

    if (act === "close") {
      e.preventDefault();
      if (S.editing || S.dirty.projects || S.dirty.site) {
        ask({
          title: "관리자 닫기",
          text: "저장하지 않은 편집 내용이 있습니다. 닫으면 사라집니다. 닫을까요?",
          ok: "닫기",
          danger: true
        }).then(function (yes) {
          if (yes) closeAdmin();
        });
        return;
      }
      closeAdmin();
      return;
    }
    if (act === "tab") {
      e.preventDefault();
      switchTab(btn.getAttribute("data-view"));
      return;
    }
    if (act === "insight-range") {
      e.preventDefault();
      var rng = btn.getAttribute("data-range") || "7d";
      if (S.insights.range !== rng) {
        S.insights.range = rng;
        S.insights.data = null;
        S.insights.error = "";
        S.insights.loading = false;
        renderInsights();
        loadInsights(true);
      }
      return;
    }
    if (act === "insight-retry" || act === "insight-refresh") {
      e.preventDefault();
      loadInsights(true);
      return;
    }
    if (act === "insight-project") {
      e.preventDefault();
      var ipj = btn.getAttribute("data-project") || "";
      S.insights.openProject = S.insights.openProject === ipj ? "" : ipj;
      renderInsights();
      return;
    }
    if (act === "toggle-token") {
      var tok = el("adm-token");
      if (tok) {
        var show = tok.type === "password";
        tok.type = show ? "text" : "password";
        btn.textContent = show ? "숨기기" : "보기";
      }
      return;
    }
    if (act === "connect") {
      e.preventDefault();
      var frm = el("adm-login-form");
      if (frm) {
        var rEl = frm.querySelector('[name="repo"]');
        var bEl = frm.querySelector('[name="branch"]');
        // 토큰은 남기지 않고, 저장소·브랜치만 다시 보여줍니다.
        S.lastLogin = { repo: rEl ? rEl.value : "", branch: bEl ? bEl.value : "" };
      }
      var form = readLoginForm();
      loginError("");
      if (!form) return;
      if (form.error) {
        loginError(form.error);
        return;
      }
      connect(form.conn, form.remember);
      return;
    }
    if (act === "demo") {
      e.preventDefault();
      startDemo();
      return;
    }
    if (act === "to-login") {
      e.preventDefault();
      toLogin();
      return;
    }
    if (act === "logout") {
      e.preventDefault();
      logout();
      return;
    }
    if (act === "new") {
      e.preventDefault();
      openProjectEditor(-1);
      return;
    }
    if (act === "edit") {
      e.preventDefault();
      openProjectEditor(i);
      return;
    }
    if (act === "del") {
      e.preventDefault();
      removeProject(i);
      return;
    }
    if (act === "up") {
      e.preventDefault();
      moveProject(i, -1);
      return;
    }
    if (act === "down") {
      e.preventDefault();
      moveProject(i, 1);
      return;
    }
    if (act === "toggle-publish") {
      e.preventDefault();
      var tp = S.projects[i];
      if (!tp) return;
      tp.published = tp.published === false;
      S.dirty.projects = true;
      render();
      return;
    }
    if (act === "toggle-pin") {
      e.preventDefault();
      var pinP = S.projects[i];
      if (!pinP) return;
      pinP.pinned = !isPinned(pinP);
      if (!pinP.pinned) delete pinP.pinned;
      // 고정하면 고정 그룹 끝으로, 해제하면 일반 그룹 맨 앞으로 이동합니다.
      S.projects = sortProjectsPinned(S.projects);
      S.dirty.projects = true;
      render();
      return;
    }
    if (act === "cancel-edit") {
      e.preventDefault();
      if (S.editing) {
        syncStillsFromDom();
        var touched =
          S.editing.isNew ||
          JSON.stringify(normalizeProject(S.editing.draft)) !== JSON.stringify(normalizeProject(S.projects[S.editing.index] || {}));
        if (touched) {
          ask({
            title: "편집 취소",
            text: "저장하지 않은 편집 내용이 사라집니다. 목록으로 돌아갈까요?",
            ok: "돌아가기"
          }).then(function (yes) {
            if (!yes) return;
            S.editing = null;
            S.view = "work";
            render();
          });
          return;
        }
      }
      S.editing = null;
      S.view = "work";
      render();
      return;
    }
    if (act === "save-edit") {
      e.preventDefault();
      applyEdit();
      return;
    }
    if (act === "save-edit-publish") {
      e.preventDefault();
      if (applyEdit()) publish();
      return;
    }
    if (act === "clear-image") {
      e.preventDefault();
      var kind = btn.getAttribute("data-kind");
      if (S.editing) {
        var key = kind === "cover" ? "cover" : kind === "before" ? "beforeImage" : "afterImage";
        var old = S.editing.draft[key];
        if (old && S.files[old] && !(kind === "cover" && stillsUseSrc(S.editing.draft.stills, old))) delete S.files[old];
        setImage(kind, "");
      } else {
        var cur = S.aboutImages.hero;
        if (cur && S.files[cur]) delete S.files[cur];
        setAboutImage(kind, "");
      }
      return;
    }
    if (act === "gallery-up" || act === "gallery-down") {
      e.preventDefault();
      var gDelta = act === "gallery-up" ? -1 : 1;
      var gj = i + gDelta;
      if (i >= 0 && gj >= 0 && gj < S.aboutGallery.length) {
        var gTmp = S.aboutGallery[i];
        S.aboutGallery[i] = S.aboutGallery[gj];
        S.aboutGallery[gj] = gTmp;
        refreshGallery();
      }
      return;
    }
    if (act === "gallery-del") {
      e.preventDefault();
      if (i >= 0 && i < S.aboutGallery.length) {
        var gRemoved = S.aboutGallery.splice(i, 1)[0];
        if (gRemoved && S.files[gRemoved]) delete S.files[gRemoved];
        refreshGallery();
      }
      return;
    }
    if (act === "still-up") {
      e.preventDefault();
      moveStill(i, -1);
      return;
    }
    if (act === "still-down") {
      e.preventDefault();
      moveStill(i, 1);
      return;
    }
    if (act === "still-del") {
      e.preventDefault();
      syncStillsFromDom();
      var sd = S.editing.draft;
      var removed = sd.stills.splice(i, 1)[0];
      var src = removed && stillSrc(removed);
      if (src && S.files[src] && !stillsUseSrc(sd.stills, src)) delete S.files[src];
      // 지운 스틸이 비공개 목록에 있었으면 함께 빠냅니다.
      if (src) {
        var hs = hiddenStillsOf(sd);
        var hat = hs.indexOf(src);
        if (hat >= 0) {
          hs.splice(hat, 1);
          sd.hiddenStills = hs;
        }
      }
      // 지운 스틸이 대표 이미지였다면 첫 공개 스틸로 대표를 옮깁니다. (공개 스틸이 없으면 첫 스틸, 다 없어지면 비움)
      if (src && txt(sd.cover) === src) {
        var nextCover = "";
        for (var di = 0; di < sd.stills.length; di++) {
          var dsrc = stillSrc(sd.stills[di]);
          if (dsrc && !isStillHidden(sd, dsrc)) {
            nextCover = dsrc;
            break;
          }
        }
        if (!nextCover && sd.stills.length) nextCover = stillSrc(sd.stills[0]);
        sd.cover = nextCover;
      }
      // 지운 스틸을 포스터로 쓰던 영상이 있으면 기본값(첫 스틸/커버)으로 되돌립니다.
      if (Array.isArray(sd.videos)) {
        sd.videos.forEach(function (v) {
          if (v && src && txt(v.poster) === src) v.poster = "";
        });
      }
      refreshStills();
      return;
    }
    if (act === "publish") {
      e.preventDefault();
      publish();
      return;
    }
    if (act === "revert") {
      e.preventDefault();
      revertAll();
      return;
    }
    if (act === "save-about") {
      e.preventDefault();
      var next = readAboutForm();
      if (!next) return;
      S.cfg = next;
      S.dirty.site = true;
      status("내 정보를 저장했습니다. 「사이트에 반영」을 누르면 공개 사이트에 올라갑니다.");
      render();
      return;
    }
    if (act === "save-about-publish") {
      e.preventDefault();
      var nextCfg = readAboutForm();
      if (!nextCfg) return;
      S.cfg = nextCfg;
      S.dirty.site = true;
      render();
      publish();
      return;
    }
    if (act === "add-link") {
      e.preventDefault();
      syncLinksFromDom();
      S.linksDraft.push({ label: "", text: "", href: "" });
      refreshLinks();
      return;
    }
    if (act === "del-link") {
      e.preventDefault();
      syncLinksFromDom();
      S.linksDraft.splice(i, 1);
      refreshLinks();
      return;
    }
  }

  function onChange(e) {
    var t = e.target;
    if (!t) return;
    if (t.matches && t.matches('input[type="file"][data-file]')) {
      var kind = t.getAttribute("data-file");
      var fileIndex = parseInt(t.getAttribute("data-i"), 10);
      handleFiles(t.files, kind, isNaN(fileIndex) ? -1 : fileIndex);
      t.value = "";
      return;
    }
    if (t.matches && t.matches('input[data-still-private]')) {
      var pi = parseInt(t.getAttribute("data-still-private"), 10);
      if (!isNaN(pi)) toggleStillPrivate(pi, !!t.checked);
      return;
    }
    if (t.matches && t.matches('input[name="coverStill"]')) {
      var ci = parseInt(t.getAttribute("data-cover-radio"), 10);
      if (isNaN(ci)) ci = parseInt(t.value, 10);
      if (!isNaN(ci)) setCoverFromStill(ci);
      return;
    }
    if (t.matches && t.matches('[name="category"]')) {
      var custom = document.querySelector('[name="categoryCustom"]');
      if (!custom) return;
      if (t.value === "__custom") {
        custom.hidden = false;
        custom.style.display = "";
        custom.focus();
      } else {
        custom.hidden = true;
        custom.style.display = "none";
      }
      return;
    }
    if (t.matches && t.matches('input[name="size"], input[name="published"]')) {
      qsa(".adm-radio").forEach(function (lab) {
        lab.classList.toggle("is-checked", !!lab.querySelector("input:checked"));
      });
    }
    if (t.matches && t.matches('input[name="pinned"]')) {
      var pinLabel = t.closest(".adm-check");
      if (pinLabel) pinLabel.classList.toggle("is-checked", !!t.checked);
      return;
    }
  }

  function onInput(e) {
    var t = e.target;
    if (!t || !t.matches) return;

    if (t.matches('[data-video-url]')) {
      var idx = t.getAttribute("data-video-url");
      var box = el("adm-embed-" + idx);
      if (box) {
        var st = embedStateHTML(t.value);
        box.className = "adm-embed" + (st.cls ? " " + st.cls : "");
        box.textContent = st.text;
      }
      return;
    }

    if (t.matches('[name="title"]') && S.editing && !S.editing.idTouched) {
      var idEl = document.querySelector('[name="id"]');
      if (idEl) {
        var slug = slugify(t.value);
        idEl.value = slug || "work-" + S.editing.suffix;
      }
      return;
    }

    if (t.matches('[name="id"]') && S.editing) {
      S.editing.idTouched = true;
    }
  }

  function onKeyDown(e) {
    if (!S.open) return;
    if (e.key === "Escape") {
      if (stillDrag) {
        e.preventDefault();
        endStillDrag(null, false);
        return;
      }
      if (projectDrag) {
        e.preventDefault();
        endProjectDrag(null, false);
        return;
      }
      if (S.dialog) {
        e.preventDefault();
        answerDialog(false);
        return;
      }
      if (S.editing) {
        var btn = document.querySelector('[data-act="cancel-edit"]');
        if (btn) btn.click();
        return;
      }
      if (S.view !== "login") {
        e.preventDefault();
        S.view = "work";
        render();
        return;
      }
      e.preventDefault();
      closeAdmin();
    }
  }

  /* =========================================================
     17. 열기 / 닫기
     ========================================================= */

  function isAdminHash() {
    return /^#admin\b/.test(window.location.hash || "");
  }

  function openAdmin() {
    if (!root) return;
    if (S.open) return;
    S.open = true;
    S.scrollY = window.pageYOffset || document.documentElement.scrollTop || 0;

    root.hidden = false;
    root.setAttribute("aria-hidden", "false");
    root.classList.add("is-open");
    document.body.classList.add("is-locked");
    if (root.parentNode === document.body) root.scrollTop = 0;

    if (!body) buildShell();

    if (S.cfg === null) S.cfg = clone(window.SITE || {});
    if (S.view === "login" && !S.conn && !S.demo) {
      var saved = loadConn();
      if (saved && saved.token) {
        S.conn = saved;
        render();
        if (!S.autoTried) {
          S.autoTried = true;
          connect(saved, connRemembered());
          return;
        }
      }
    }
    render();
  }

  function closeAdmin() {
    if (!root || !S.open) return;
    S.open = false;
    if (S.dialog) answerDialog(false);
    root.classList.remove("is-open");
    root.setAttribute("aria-hidden", "true");
    root.hidden = true;
    document.body.classList.remove("is-locked");

    try {
      if (isAdminHash()) {
        var back = S.lastPageHash && !/^#admin\b/i.test(S.lastPageHash) ? S.lastPageHash : "#work";
        history.replaceState(null, "", window.location.pathname + window.location.search + back);
      }
    } catch (e) {
      if (isAdminHash()) window.location.hash = "#work";
    }

    var y = S.scrollY || 0;
    window.scrollTo(0, y);
  }

  function syncRoute(e) {
    if (isAdminHash()) {
      // #admin 으로 오기 전 페이지 해시를 기억해 두어, 닫을 때 그 페이지로 돌아갑니다.
      if (e && e.oldURL) {
        try {
          var oldHash = new URL(e.oldURL).hash;
          if (oldHash && !/^#admin\b/i.test(oldHash)) S.lastPageHash = oldHash;
        } catch (err) {
          /* noop */
        }
      }
      openAdmin();
    } else if (S.open) {
      closeAdmin();
    }
  }

  /* =========================================================
     18. 시작
     ========================================================= */

  function boot() {
    root = el("admin");
    if (!root) return;
    buildShell();
    root.addEventListener("click", onClick);
    root.addEventListener("change", onChange);
    root.addEventListener("input", onInput);
    root.addEventListener("pointerdown", onStillPointerDown);
    root.addEventListener("pointerdown", onProjectPointerDown);
    document.addEventListener("pointermove", onStillPointerMove);
    document.addEventListener("pointermove", onProjectPointerMove);
    document.addEventListener("pointerup", onStillPointerUp);
    document.addEventListener("pointerup", onProjectPointerUp);
    document.addEventListener("pointercancel", onStillPointerCancel);
    document.addEventListener("pointercancel", onProjectPointerCancel);
    window.addEventListener("blur", function () {
      if (stillDrag) endStillDrag(null, false);
      if (projectDrag) endProjectDrag(null, false);
    });
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("hashchange", syncRoute);
    window.addEventListener("beforeunload", function (e) {
      if (!S.open) return;
      if (S.dirty.projects || S.dirty.site || S.editing) {
        e.preventDefault();
        e.returnValue = "";
        return "";
      }
    });
    syncRoute();

    // 검증·디버깅용 작은 창구 (화면 동작에는 영향 없음)
    window.AdminDebug = {
      state: S,
      open: openAdmin,
      close: closeAdmin,
      render: render,
      demo: startDemo,
      connect: connect,
      publish: publish,
      editor: openProjectEditor,
      about: function () {
        gotoView("about");
      },
      login: function () {
        S.view = "login";
        render();
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
