# Colorist Portfolio — 정적 포트폴리오 템플릿

Seong Minwoo — 영상 색보정 컬러리스트를 위한 **다크 뉴트럴 에디토리얼 포트폴리오**입니다.
빌드 도구 없이 HTML/CSS/JS 만으로 동작하며, GitHub Pages·Netlify·Vercel 어디에나 그대로 올릴 수 있습니다.

- **타이포그래피**: 레퍼런스(submarine9.co.kr)처럼 시스템 고딕 계열 — 본문 Verdana·Helvetica·Arial, 제목 맑은 고딕(Apple SD Gothic Neo / Malgun Gothic), Pretendard 폴백. 자간·대문자 변환 없는 담백한 기본값
- **톤**: `#000000` 순수 블랙 배경 / `#ecebe8` 오프화이트, 과한 색·그라데이션 없는 중성 다크
- **폰트는 온라인에서 로드**되며, 오프라인에서는 시스템 폰트로 자동 대체됩니다.

## 바로 보기

`index.html` 을 브라우저로 열면 됩니다. (서버·인터넷 필요 없음)

## 구성

| 메뉴 | 내용 |
|---|---|
| **Work** | 기본 화면. 카테고리 필터(Commercial / M/V / Film) + 썸네일 이미지만 있는 스틸 그리드(16:9 · 21:9), 1열/2열/3열/4열 보기 전환(선택은 브라우저에 저장) |
| **About** | 이름·한 줄 소개·대표 스틸, 프로필 사진, 소개 글, 툴·클라이언트 (Career 는 `about.showCareer` 로 공개 여부 결정) |
| **Contact** | 이메일·링크, 가용 상태·지역 |
| **프로젝트 상세** | 스틸 가로 슬라이드(4초 자동 넘김·숫자 버튼·스와이프·라이트박스 — 손가락이 닿거나 화면 움직임이 있으면 멈추고, 움직임이 멈춘 뒤 1초 지나 4초 카운트를 새로 시작) → 영상 포스터(최대 5개 — 1개는 단독 포스터, 2~5개는 스틸과 같은 가로 스와이프 슬라이드 + 같은 숫자 버튼, 자동 넘김 없음; 지정한 스틸 + 재생 아이콘, 클릭 시 어두운 블러 팝업에서 유튜브·비메오 고화질·자막 없음 재생) → Before/After 드래그 비교(선택) → 카테고리·연도 / 제목(슬레이트 블루 세미볼드, 데스크톱 20px·모바일 18px) → 하단 4줄 크레딧(Production / Director / DP · DI / Colorist · Shot by / 연도 · Keyword) → 작업 노트(줄바꿈·빈 줄 그대로 표시) → 이전/다음 |
| **관리자(#admin)** | 홈페이지에 내장된 CMS — GitHub 저장소에 연결해 작업물·내 정보를 클릭으로 편집 (사진 업로드, 순서 변경, 삭제) |

## 내 작업물 올리기

**가장 쉬운 방법 — 관리자 화면**
공개 사이트 푸터 오른쪽의 작은 `Admin` 글자(또는 주소 끝 `#admin`) → GitHub 저장소·토큰 입력 → 작업물 추가/수정 → 「사이트에 반영」.
토큰이 없으면 「토큰 없이 관리자 UI 미리보기」로 화면을 먼저 써볼 수 있습니다.

**파일로 직접 고치기**
1. `images/프로젝트id/` 폴더에 이미지 넣기
2. `js/projects.js` 에 프로젝트 한 덩어리 추가
3. `js/site-config.js` 에서 이름·소개·연락처 수정

자세한 방법은 **[MANUAL.md](MANUAL.md)** 를 보세요. (비개발자 기준 5분 안내)

## 파일

```
index.html          사이트 뼈대
css/style.css       사이트 디자인 (색상 변수는 :root)
css/admin.css       관리자 화면(#admin) 디자인
js/site-config.js   프로필 · 소개 · 연락처 (+ 관리자 저장소 설정)
js/projects.js      작업물 목록
js/app.js           렌더링 · 영상 URL 변환 · 모달 · 라이트박스
js/admin.js         내장 관리자 (GitHub Contents API 로 이미지·목록 커밋)
images/             샘플 스틸 (SVG 플레이스홀더)
```

## 지원하는 영상 주소

- YouTube: `youtu.be/ID`, `youtube.com/watch?v=ID`, `/shorts/ID`, `/embed/ID`, `/live/ID`, `?t=90`
- Vimeo: `vimeo.com/ID`, `vimeo.com/ID/해시`(비공개 링크), `player.vimeo.com/video/ID?h=해시`

주소를 그대로 붙여넣으면 재생 가능한 임베드 주소로 자동 변환됩니다.
