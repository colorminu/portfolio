/* =========================================================
   projects.js  —  작업물(프로젝트) 목록
   ---------------------------------------------------------
   ★ 이 파일만 고치면 Work 그리드에 작업물이 추가됩니다.
   ★ 위에서부터 차례대로 화면에 나옵니다. 새 작업은 맨 위에 넣으면 가장 먼저 보입니다.
   ★ 각 프로젝트는 { ... }, 로 구분합니다. 마지막 항목 뒤에는 쉼표를 찍지 않아도 됩니다.
   ★ 이미지는 "images/폴더이름/파일이름.jpg" 처럼 경로를 적습니다.
   ★ 영상은 유튜브·비메오 주소를 그대로 붙여넣으면 자동으로 재생 가능한 형태로 바뀝니다.
   ========================================================= */

window.PROJECTS = [

  {
    id: "lumen-always-on",
    title: "Always On",
    client: "LUMEN",
    category: "Commercial",
    year: 2026,
    size: "wide",                              // "wide" = 2칸짜리 큰 카드 (지우면 보통 크기)
    cover: "images/lumen-always-on/cover.svg",
    video: "",                                 // 예: "https://youtu.be/AbCdEfGhIjK"
    director: "박준호",
    tools: "DaVinci Resolve",
    role: "Colorist / DI",
    stills: [
      "images/lumen-always-on/01.svg",
      "images/lumen-always-on/02.svg"
    ],
    note: "야간 도심의 네온을 브랜드 컬러 쪽으로 정리했습니다. 하이라이트가 날아가지 않도록 시티 라이트만 따로 키를 잡았고, 인물 피부는 배경보다 한 스탑 밝게 유지했습니다."
  },

  {
    id: "afterglow",
    title: "Afterglow",
    client: "AURORA MUSIC",
    category: "M/V",
    year: 2025,
    cover: "images/afterglow/cover.svg",
    video: "",                                 // 예: "https://vimeo.com/123456789"
    director: "김다은",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/afterglow/01.svg",
      "images/afterglow/02.svg"
    ],
    // beforeImage + afterImage 를 둘 다 넣으면 상세 화면에 비교 슬라이더가 자동으로 생깁니다.
    // (두 이미지는 같은 구도·같은 크기여야 자연스럽습니다)
    beforeImage: "images/afterglow/before.svg",
    afterImage: "images/afterglow/after.svg",
    note: "노을의 주황은 그대로 두고, 그림자 쪽 마젠타를 걷어내 중성으로 눕혔습니다. 보정 전에는 전체가 뜬 느낌이었는데, 블랙을 내리고 스킨톤만 살렸습니다."
  },

  {
    id: "rain-returns",
    title: "비가 오는 날",
    client: "Studio Hanul",
    category: "Features",
    year: 2024,
    cover: "images/rain-returns/cover.svg",
    video: "",
    director: "정민경",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/rain-returns/01.svg",
      "images/rain-returns/02.svg"
    ],
    note: "창밖 빛과 실내 조명의 색온도 차이를 살려, 인물의 감정선에 따라 실내 온도가 조금씩 달라지도록 설계했습니다."
  },

  {
    id: "halo-beauty",
    title: "Halo 24H",
    client: "HALO",
    category: "Commercial",
    year: 2026,
    cover: "images/halo-beauty/cover.svg",
    video: "",
    director: "S. Cho",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/halo-beauty/01.svg",
      "images/halo-beauty/02.svg"
    ],
    note: "제품의 화이트 밸런스를 기준으로 배경과 모델 피부를 분리해 잡았습니다. 제품 표면의 하이라이트는 남기고, 피부는 채도를 낮춰 깨끗하게 정리했습니다."
  },

  {
    id: "tide-lines",
    title: "Tide Lines",
    client: "독립 다큐멘터리",
    category: "Features",
    year: 2024,
    cover: "images/tide-lines/cover.svg",
    video: "",
    director: "한지원",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/tide-lines/01.svg",
      "images/tide-lines/02.svg"
    ],
    note: "여러 날짜에 찍힌 바다 장면을 한 톤으로 묶는 작업이 핵심이었습니다. 날씨가 다른 컷들도 하늘의 밝기만 맞추면 이어져 보이도록 그레이딩했습니다."
  },

  {
    id: "night-shift",
    title: "Night Shift",
    client: "STUDIO NOCTURNE",
    category: "Features",
    year: 2025,
    size: "wide",
    cover: "images/night-shift/cover.svg",
    video: "",
    director: "이서준",
    tools: "Baselight",
    role: "Colorist",
    stills: [
      "images/night-shift/01.svg",
      "images/night-shift/02.svg"
    ],
    note: "장편 후반 전체 그레이딩. 비 오는 밤 시퀀스는 소듐등의 노랑을 남기고 나머지는 청록으로 통일해, 인물이 서 있는 공간만 따뜻하게 보이도록 했습니다."
  },

  {
    id: "verticals-brand",
    title: "Verticals",
    client: "VNTG",
    category: "Commercial",
    year: 2025,
    cover: "images/verticals-brand/cover.svg",
    video: "",
    director: "윤가람",
    tools: "DaVinci Resolve",
    role: "Colorist / Online",
    stills: [
      "images/verticals-brand/01.svg",
      "images/verticals-brand/02.svg"
    ],
    note: "브랜드 가이드의 그레이 톤에 맞춰 전체를 무채색 쪽으로 눕히고, 제품 컷에서만 살짝 온기를 넣어 시선이 머물게 했습니다."
  },

  {
    id: "noir-fashion",
    title: "Noir",
    client: "MAISON SEOUL",
    category: "M/V",
    year: 2026,
    cover: "images/noir-fashion/cover.svg",
    video: "",
    director: "배수현",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/noir-fashion/01.svg",
      "images/noir-fashion/02.svg"
    ],
    note: "의상 소재의 검정을 서로 구분되게 만드는 데 집중했습니다. 블랙을 다섯 단계로 나눠 실크·울·가죽이 각각 다르게 보이도록 했습니다."
  },

  {
    id: "kite-run",
    title: "Kite Run",
    client: "KITE ACTIVE",
    category: "Commercial",
    year: 2025,
    cover: "images/kite-run/cover.svg",
    video: "",
    director: "조현우",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/kite-run/01.svg",
      "images/kite-run/02.svg"
    ],
    note: "한낮 해변의 강한 빛을 살리면서 하늘의 헤이즈는 걷어냈습니다. 아웃도어 의상의 컬러가 배경 모래색에 묻히지 않도록 채도를 국소적으로 올렸습니다."
  },

  {
    id: "paper-moon",
    title: "Paper Moon",
    client: "MOONSUJIN",
    category: "M/V",
    year: 2026,
    cover: "images/paper-moon/cover.svg",
    video: "",
    director: "임하늘",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/paper-moon/01.svg",
      "images/paper-moon/02.svg"
    ],
    note: "네온이 도는 실내에서 인물의 피부가 마젠타로 먹히지 않게, 배경 네온과 스킨을 따로 분리해 그레이딩했습니다. 후반부로 갈수록 채도를 조금씩 빼서 여운을 남겼습니다."
  }

  /* ---------------------------------------------------------
     새 프로젝트를 추가하려면 아래를 복사해서 위쪽에 붙여넣고
     따옴표 안의 내용만 바꾸세요. (앞 항목 뒤에 쉼표 꼭!)

  , {
    id: "my-new-project",                     // 영문 소문자·하이픈 (이미지 폴더 이름과 같게)
    title: "작업물 제목",
    client: "클라이언트",
    category: "Commercial",                   // site-config.js 의 categories 중 하나
    year: 2026,
    size: "wide",                             // 큰 카드로 보이게 하려면 남기고, 아니면 이 줄 삭제
    cover: "images/my-new-project/cover.jpg", // 그리드 썸네일 (16:9 권장)
    video: "https://youtu.be/AbCdEfGhIjK",    // 유튜브/비메오 주소 (없으면 "")
    director: "감독 이름",
    tools: "DaVinci Resolve",
    role: "Colorist",
    stills: [
      "images/my-new-project/01.jpg",
      "images/my-new-project/02.jpg"
    ],
    beforeImage: "",                          // Before/After 비교를 넣으려면 두 칸 모두 채우기
    afterImage: "",
    note: "작업 노트를 자유롭게 적으세요."
  }
     --------------------------------------------------------- */

];
