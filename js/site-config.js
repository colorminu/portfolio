/* =========================================================
   site-config.js  —  내 정보 (이름 / 첫 화면 / 소개 / 연락처 / 관리자 연결)
   ---------------------------------------------------------
   ★ 이 파일은 포트폴리오 관리자 화면(#admin)에서 자동으로 저장했습니다.
   ★ 항목 이름: name 이름 · role 직함 · location 지역 · email 메일
     links 연락처 목록 · hero 첫 화면 · about 소개
     categories Work 필터 순서 · github 관리자 연결 정보(토큰은 저장되지 않음)
   ★ 저장 시각: 2026-12-18 18:17
   ========================================================= */

window.SITE = {
  "name": "Seong Minwoo",
  "role": "Colorist",
  "location": "Seoul, Korea",
  "email": "color.minu@gmail.com",
  "links": [
    {
      "label": "Email",
      "text": "color.minu@gmail.com",
      "href": "mailto: color.minu@gmail.com"
    },
    {
      "label": "Instagram",
      "text": "@saintminwoo",
      "href": "https://www.instagram.com/saintminwoo"
    },
    {
      "label": "Vimeo",
      "text": "vimeo.com/yourname",
      "href": "https://vimeo.com/yourname"
    }
  ],
  "hero": {
    "eyebrow": "Colorist · Seoul",
    "line": "영화, 드라마, 광고, 뮤직비디오의 색을 설계합니다.",
    "availability": "Available for work",
    "tools": [
      "DaVinci Resolve",
      "Baselight"
    ],
    "image": "images/hero/hero-wide.svg"
  },
  "about": {
    "portrait": "images/hero/portrait.svg",
    "bio": [
      "색보정은 장면에 감정을 입히는 일이라고 생각합니다. 촬영된 소스를 그대로 살리면서, 인물과 공간이 의도한 온도로 보이도록 다듬습니다.",
      "광고, 뮤직비디오, 영화, 드라마까지 장르를 가리지 않고 작업하며, 촬영 전 룩 개발부터 최종 납품(DCP·마스터링)까지 함께합니다."
    ],
    "tools": [
      "Baselight",
      "DaVinci Resolve",
      "Lightroom",
      "ETC…"
    ],
    "career": [
      "2021 – 현재  SUBMARINE9",
      "2020 – 2021  The Remade"
    ],
    "clients": [
      "-"
    ]
  },
  "categories": [
    "Commercial",
    "M/V",
    "Features"
  ],
  "github": {
    "owner": "colorminu",
    "repo": "portfolio",
    "branch": "main"
  }
};
