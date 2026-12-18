/* =========================================================
   site-config.js  —  사이트의 기본 정보 (프로필 / 쇼릴 / 소개 / 연락처)
   ---------------------------------------------------------
   ★ 이 파일은 "내 정보"만 모아둔 파일입니다.
     아래 따옴표(" ") 안의 글자만 바꾸면 사이트에 바로 반영됩니다.
     문장을 지우고 비워두면 그 부분은 화면에서 사라집니다.
   ★ 프로젝트(작업물) 목록은 projects.js 파일에서 수정합니다.
   ========================================================= */

window.SITE = {

  /* ---------- 1. 이름 / 직함 ---------- */
  name: "Seong Minwoo",          // 상단 로고와 큰 제목에 쓰입니다. (한글도 가능: "성민우")
  role: "Colorist",             // 로고 옆 작은 글씨
  location: "Seoul, Korea",     // 하단에 표시되는 지역

  /* ---------- 2. 연락처 ---------- */
  // 이메일은 화면에 크게 표시되고, 누르면 메일 앱이 열립니다.
  email: "hello@example.com",

  // 아래 목록은 Contact 영역에 순서대로 표시됩니다.
  // 필요 없는 줄은 통째로 지우면 됩니다. (줄 끝 쉼표 주의)
  links: [
    { label: "Email",     text: "hello@example.com",           href: "mailto:hello@example.com" },
    { label: "Instagram", text: "@your_handle",                 href: "https://www.instagram.com/your_handle" },
    { label: "Vimeo",     text: "vimeo.com/yourname",           href: "https://vimeo.com/yourname" }
  ],

  /* ---------- 3. 첫 화면(Hero) ---------- */
  hero: {
    eyebrow: "Colorist · Seoul",                                  // 이름 위 작은 문구
    line: "영화, 드라마, 광고, 뮤직비디오의 색을 설계합니다.",     // 한 줄 소개
    availability: "Available for work",                           // 우측 하단 문구 (없애려면 "")
    tools: ["DaVinci Resolve", "Baselight"],                           // 사용 툴 목록
    image: "images/hero/hero-wide.svg"                            // 첫 화면 하단 배경 스틸 (원하는 스틸로 교체)
  },

  /* ---------- 4. About ---------- */
  about: {
    portrait: "images/hero/portrait.svg",   // 프로필 사진 (images 폴더에 넣고 경로를 바꾸세요)
    bio: [
      "색보정은 장면에 감정을 입히는 일이라고 생각합니다. 촬영된 소스를 그대로 살리면서, 인물과 공간이 의도한 온도로 보이도록 다듬습니다.",
      "광고, 뮤직비디오, 영화, 드라마까지 장르를 가리지 않고 작업하며, 촬영 전 룩 개발부터 최종 납품(DCP·마스터링)까지 함께합니다."
    ],
    tools: ["DaVinci Resolve", "Baselight", "Colorfront", "Nuke (보조)"],
    career: [
      "2023 – 현재  프리랜서 컬러리스트",
      "2020 – 2023  ○○ 포스트프로덕션 — DI 어시스턴트",
      "2019 – 2020  후반작업 스튜디오 — 컬러 어시스턴트"
    ],
    clients: ["LUMEN", "AURORA MUSIC", "STUDIO NOCTURNE", "HALO", "MAISON SEOUL"]
  },

  /* ---------- 5. Work 카테고리 ---------- */
  // Work 섹션 상단의 필터 순서입니다. projects.js 의 category 값과 똑같이 적어주세요.
  // 여기에 없는 카테고리를 projects.js 에 쓰면 자동으로 뒤에 추가됩니다.
  categories: ["Commercial", "M/V", "Features"],

  /* ---------- 6. 관리자 화면(#admin) 연결 정보 ---------- */
  // 아래 두 칸을 미리 적어두면, 관리자 로그인 때 토큰만 입력하면 됩니다.
  // (관리자 화면에서 저장하면 이 값도 자동으로 채워집니다. 토큰은 여기에 저장되지 않습니다.)
  github: {
    owner: "colorminu",   // GitHub 아이디 (예: "seongminwoo")
    repo: "portfolio",    // 저장소 이름 (예: "seongminwoo.github.io" 또는 "portfolio")
    branch: "main"        // 보통 main
  }

};
