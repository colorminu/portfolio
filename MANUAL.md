# 컬러리스트 포트폴리오 — 사용 매뉴얼

이 사이트는 **HTML·CSS를 몰라도** 작업물을 올릴 수 있게 만들어졌습니다. 방법은 두 가지입니다.

- **관리자 화면(#admin)** — 사이트 안에서 로그인해 클릭으로 추가·수정·삭제 (권장, **[4-3장](#4-3-관리자-화면admin에서-고치기-권장)**)
- **파일 직접 고치기** — `projects.js` 한 덩어리 추가 (아래 3장)

아래 순서대로 5분이면 첫 작업물을 올릴 수 있습니다.

---

## 0. 가장 먼저 — 미리보기

1. `colorist-portfolio` 폴더를 엽니다.
2. **`index.html` 파일을 더블클릭**합니다. (Chrome / Safari / Edge 아무거나)
3. 브라우저에 사이트가 뜹니다. 인터넷 없이도 로컬 이미지로 다 보입니다.

> 수정한 뒤에는 브라우저에서 **새로고침(Cmd+R / Ctrl+R)** 만 하면 바로 반영됩니다.

> 🔐 사이트 안에 **관리자 화면**이 들어 있습니다. 맨 아래 푸터 오른쪽의 작은 `Admin` 글자를 누르면 열립니다.
> 토큰이 없어도 「토큰 없이 관리자 UI 미리보기」로 화면을 직접 눌러볼 수 있습니다. (4-3장)

---

## 1. 폴더 구조

```
colorist-portfolio/
├─ index.html            ← 사이트의 뼈대 (수정하지 않아도 됩니다)
├─ favicon.svg           ← 브라우저 탭 아이콘
├─ MANUAL.md             ← 지금 보고 있는 매뉴얼
├─ README.md             ← 짧은 소개
├─ css/
│  ├─ style.css          ← 사이트 디자인 (색·여백을 바꾸고 싶을 때만)
│  └─ admin.css          ← 관리자 화면(#admin) 디자인 (수정 금지)
├─ js/
│  ├─ site-config.js     ← ★ 내 이름·소개·연락처 (+ 관리자 저장소 설정)
│  ├─ projects.js        ← ★★ 작업물 목록
│  ├─ app.js             ← 화면을 그리는 코드 (수정 금지)
│  └─ admin.js           ← 관리자 화면 코드 (수정 금지)
└─ images/
   ├─ hero/              ← 첫 화면 배경, 프로필 사진
   ├─ lumen-always-on/   ← 프로젝트별 폴더 (샘플)
   ├─ afterglow/
   ├─ night-shift/
   └─ …                  ← 프로젝트마다 폴더 하나
```

**규칙 하나만 기억하세요.**
> 프로젝트 하나 = `projects.js` 의 한 덩어리 + `images/프로젝트id/` 폴더 하나

---

## 2. 이미지 넣는 법

> 💡 관리자 화면(#admin)에서 「파일 선택」으로 올리면 이 폴더와 경로를 자동으로 만들어 줍니다.
> 아래는 파일을 직접 넣을 때의 규칙입니다. (권장 크기는 둘 다 같습니다)

### 2-1. 폴더 만들기
`images/` 안에 프로젝트 id와 **똑같은 이름**으로 폴더를 만듭니다.

```
images/
└─ hyundai-ioniq/        ← 새로 만들 폴더
   ├─ cover.jpg          ← Work 그리드에 보이는 대표 썸네일 (16:9)
   ├─ 01.jpg             ← 상세 화면 스틸 1
   ├─ 02.jpg             ← 상세 화면 스틸 2
   ├─ 03.jpg             ← (원하는 만큼)
   ├─ before.jpg         ← (선택) Before/After 비교
   └─ after.jpg          ← (선택)
```

### 2-2. 파일 이름 규칙
- **영문 소문자 · 숫자 · 하이픈(-)** 만 사용하세요. (`01.jpg`, `cover.jpg`, `night-01.jpg`)
- 한글 이름, 띄어쓰기, `#`, `&` 는 피하세요. GitHub Pages에서 대소문자를 구분하므로 **`Cover.JPG`와 `cover.jpg`는 다른 파일**입니다.
- 확장자는 `.jpg`, `.png`, `.webp` 모두 됩니다. (사진은 `.jpg`가 가볍습니다)

### 2-3. 권장 크기

| 쓰임 | 비율 | 권장 픽셀 | 용량 |
|---|---|---|---|
| `cover` (그리드 썸네일) | 16:9 | 1920 × 1080 | 300~500KB |
| `cover` (와이드 카드) | 21:9 | 2100 × 900 | 400~600KB |
| 갤러리 스틸 | 16:9 | 1920 × 1080 | 300~500KB |
| 프로필 사진 | 4:5 | 1000 × 1250 | 300KB |

- 비율이 다르면 **가운데를 기준으로 잘라서** 보여줍니다. (얼굴이 잘리면 여백을 넣어 다시 저장)
- 사진이 너무 크면 페이지가 느려집니다. 한 장에 1MB를 넘기지 않는 것을 권합니다.
- 색보정 작업물은 **sRGB로 변환해서** 올리세요. P3/AdobeRGB 그대로 올리면 브라우저에서 색이 다르게 보일 수 있습니다.

### 2-4. 샘플 이미지
`images/` 안의 SVG 파일들은 **자리를 보여주기 위한 예시**입니다. 실제 작업물을 넣을 때는
- 새 이미지를 올리고 `projects.js` 의 경로를 내 파일로 바꾸거나,
- 샘플 프로젝트 블록을 통째로 지우면 됩니다. (5번 항목 참고)

---

## 3. `projects.js` — 작업물 올리기

> 💡 **요즘은 이 파일을 직접 고치지 않아도 됩니다.** 사이트 안의 관리자 화면(`#admin`)에서
> 사진을 고르고 칸을 채우면 이 파일이 자동으로 만들어집니다. → **[4-3장](#4-3-관리자-화면admin에서-고치기-권장)**
> 아래는 GitHub 웹에서 직접 고치고 싶을 때를 위한 설명입니다.

### 3-1. 파일 열기
`js/projects.js` 를 **메모장(Windows) / 텍스트에디트(macOS)** 로 엽니다.
VS Code가 있으면 더 편합니다.

### 3-2. 복사해서 붙여넣기

파일 맨 아래 주석 안에 템플릿이 들어 있습니다. 아래를 복사해 **맨 위 첫 프로젝트 위**에 붙여넣으세요.

```js
  {
    id: "hyundai-ioniq",
    title: "IONIQ 6 N — Performance",
    client: "Hyundai",
    category: "Commercial",
    year: 2026,
    size: "wide",
    cover: "images/hyundai-ioniq/cover.jpg",
    video: "https://youtu.be/AbCdEfGhIjK",
    director: "홍길동",
    colorist: "Seong Minwoo",
    shotBy: "ARRI Alexa 35",
    stills: [
      "images/hyundai-ioniq/01.jpg",
      "images/hyundai-ioniq/02.jpg",
      "images/hyundai-ioniq/03.jpg"
    ],
    beforeImage: "",
    afterImage: "",
    note: "야간 주행 신의 네온을 브랜드 블루로 정리하고, 젖은 노면 반사광을 살렸습니다."
  },
```

> ⚠️ **가장 자주 나는 실수**: 앞 프로젝트의 닫는 `},` 뒤에 쉼표가 빠지면 전체 목록이 안 뜹니다.
> 새 덩어리는 반드시 `{` 로 시작하고 `},` 로 끝나야 하며, **마지막 덩어리만 쉼표를 빼도 됩니다.**
> (파일을 저장한 뒤 새로고침해서 화면이 비어 있으면 → 거의 항상 쉼표·따옴표 문제입니다.)

### 3-3. 항목 설명

| 항목 | 설명 |
|---|---|
| `id` | 영문 소문자·하이픈. `images/` 안의 폴더 이름과 **똑같이**. (사이트 주소에는 나오지 않음) |
| `title` | 화면에 보이는 작업물 제목 |
| `client` | 클라이언트 / 브랜드 / 아티스트 |
| `category` | 필터 분류. `site-config.js` 의 `categories` 중 하나를 그대로 (`Commercial`, `M/V`, `Film`, `Drama` …) |
| `year` | 연도 (숫자만) |
| `size` | `"wide"` 를 적으면 2칸짜리 큰 카드(21:9). **지우면** 보통 크기(16:9) |
| `cover` | 그리드 썸네일 이미지 경로 |
| `video` | 유튜브·비메오 주소. 없으면 `""` |
| `director` | 감독 (없으면 `""`) |
| `colorist` | 컬러리스트 이름. 비우면 `site-config.js` 의 `name`(기본 `Seong Minwoo`)이 표시됩니다 |
| `shotBy` | Shot by — 촬영 정보. 예: `"ARRI Alexa 35"`, `"Sony VENICE 2"`. 비우면 `-` 로 표시 |
| `stills` | 상세 화면 가로 슬라이드(캐러셀) 이미지 목록. 원하는 만큼. 없으면 `[]` |
| `beforeImage` / `afterImage` | **둘 다** 채우면 Before/After 드래그 비교가 자동으로 생깁니다. 하나만 있으면 표시 안 됨 |
| `note` | 작업 노트 (선택, 없으면 `""`) |

### 3-4. 영상 넣는 법 (유튜브 / 비메오)

`video` 칸에 주소를 **그대로** 붙여넣으면 됩니다. 아래 형식을 모두 자동으로 인식합니다.

**유튜브**
```
https://youtu.be/AbCdEfGhIjK
https://www.youtube.com/watch?v=AbCdEfGhIjK
https://www.youtube.com/shorts/AbCdEfGhIjK
https://www.youtube.com/live/AbCdEfGhIjK
```
- 특정 지점부터 재생: `https://youtu.be/AbCdEfGhIjK?t=90` (90초부터)
- ⚠️ **비공개(private)** 영상은 임베드되지 않습니다. 포트폴리오에는 **공개** 또는 **일부 공개(unlisted)** 영상을 쓰세요.
- ⚠️ 연령 제한·저작권 신고가 걸린 영상은 "사용할 수 없음"으로 나옵니다.

**비메오**
```
https://vimeo.com/123456789                            (공개 영상)
https://vimeo.com/123456789/abcdef1234                 (비공개 해시 링크 그대로)
https://player.vimeo.com/video/123456789?h=abcdef1234  (임베드 코드의 주소도 OK)
```
- 비메오에서 **비밀번호를 걸어둔 영상**은 방문자가 비밀번호를 입력해야 재생됩니다.
- 비메오의 `Embed` 설정에서 "Where can this be embedded" 를 특정 사이트로 제한해 두면 다른 곳에서 재생되지 않습니다. `Anywhere` 로 두세요.

### 3-5. 여러 장 스틸에 설명 달기 (선택)
`stills` 는 주소만 적어도 되지만, 아래처럼 설명을 붙일 수도 있습니다. (라이트박스 아래에 표시)

> 📌 **상세 화면 구성** — 카테고리·연도 / 제목 / 클라이언트가 맨 위에 나오고, 그 아래 **미디어 영역**에 영상과 스틸 가로 슬라이드(화살표·썸네일·`1 / 9` 표시, 모바일은 손가락 스와이프)가 차례로 나옵니다. Before/After가 있으면 그 밑에, **작업 정보(`CLIENT` / `YEAR` / `COLORIST` / `SHOT BY`)** 와 작업 노트는 화면 하단에 배치됩니다.

```js
    stills: [
      { src: "images/hyundai-ioniq/01.jpg", caption: "Night exterior — 3.2K" },
      { src: "images/hyundai-ioniq/02.jpg", caption: "Interior — window light" }
    ],
```

### 3-6. 와이드 카드 배치 팁
`size: "wide"` 카드는 2칸을 차지합니다. 3열 그리드가 **빈칸 없이** 떨어지려면 와이드 카드를
**1번째와 6번째**에 두는 것이 가장 깔끔합니다.

```
[와이드────][보통]      ← 1, 2
[보통][보통][보통]      ← 3, 4, 5
[와이드────][보통]      ← 6, 7
[보통][보통][보통]      ← 8, 9, 10
```
프로젝트 수가 10개에서 크게 달라져도 동작에는 문제가 없고, 마지막 줄만 조금 비어 보일 수 있습니다.

---

## 4. 내 정보 수정 — `site-config.js` · 관리자 화면

`js/site-config.js` 를 열면 항목별로 한국어 주석이 달려 있습니다.

### 4-1. 이름 / 지역
```js
  name: "Seong Minwoo",        // 상단 로고 + 첫 화면 큰 제목 (한글 "성민우"도 가능)
  role: "Colorist",          // 로고 옆 작은 글씨
  location: "Seoul, Korea",
```

### 4-2. 첫 화면
```js
  hero: {
    eyebrow: "Colorist · Seoul",                     // 이름 위 작은 문구
    line: "영화, 드라마, 광고, 뮤직비디오의 색을 설계합니다.",
    availability: "Available for work",              // "일 받는 중" 표시. 없애려면 ""
    tools: ["DaVinci Resolve", "Baselight"],           // 목록에 나열됨
    image: "images/hero/hero-wide.svg"               // 첫 화면 아래 배경 스틸 (내 스틸로 교체 권장)
  },
```

### 4-3. 관리자 화면(#admin)에서 고치기 (권장)

사이트 안에 **관리자 화면**이 들어 있습니다. GitHub 저장소에 한 번 연결해 두면, 코드를 열지 않고
브라우저에서 아래 일을 모두 할 수 있습니다.

| 탭 | 할 수 있는 일 |
|---|---|
| **작업물** | 프로젝트 추가 · 수정 · 삭제 · 순서(↑↓) 바꾸기, 대표 이미지 / 스틸 / Before·After 사진 업로드, 카드 크기(보통·와이드) |
| **내 정보** | 이름 · 직함 · 지역 · 이메일 · 링크, 첫 화면 문구와 배경, About 소개·경력·클라이언트, 프로필 사진 |

#### 여는 방법
1. 사이트 **맨 아래 푸터 오른쪽**의 아주 작은 `Admin` 글자를 누릅니다. (또는 주소 끝에 `#admin` 을 붙입니다)
2. **저장소**에 `아이디/저장소` (예: `seongminwoo/portfolio`), **브랜치**는 `main`, **토큰**은 6-7장에서 만든 값을 붙여넣습니다.
3. **연결하기** → 잠시 뒤 작업물 목록이 나타납니다.

> 💡 저장은 **공개 사이트 주소**(`https://내아이디.github.io/...`)에서 하는 것을 권합니다.
> 내 컴퓨터의 `index.html` 파일을 직접 열어도 화면은 똑같이 나오지만, 브라우저에 따라 GitHub 연결이 막혀 저장이 안 될 수 있습니다.

> 처음 한 번만 토큰을 만들면 됩니다. **「이 기기에 로그인 유지」**를 체크해 두면 다음부터는 같은 브라우저에서 열자마자 바로 들어갑니다.
> 공용 컴퓨터에서는 체크하지 말고, 다 쓰면 **로그아웃**을 누르세요.

#### 작업물 추가하기
1. **+ 새 프로젝트 추가**
2. 제목을 쓰면 **주소용 이름(id)** 이 자동으로 채워집니다. (한글 제목이면 `work-xxxx` 로 채워집니다 — 영문으로 바꿔도 됩니다)
3. 클라이언트 · 카테고리 · 연도 · 카드 크기 · 감독 · 컬러리스트 · Shot by(촬영) · 작업 노트를 채웁니다.
4. **영상 주소**를 붙여넣으면 바로 아래에 `YouTube 인식됨 ✓` / `Vimeo 인식됨 ✓` / `인식 불가` 가 표시됩니다. `인식 불가` 면 주소를 다시 확인하세요.
5. **대표 이미지**는 「파일 선택」으로 올립니다. (그리드 카드에 쓰입니다)
6. **스틸 갤러리**는 여러 장을 한 번에 고를 수 있고, ↑ ↓ 로 순서를 바꾸거나 ✕ 로 뺄 수 있습니다. 상세 화면에서는 이 순서대로 가로 슬라이드로 보입니다.
7. **Before / After** 는 선택입니다. 두 장을 모두 넣어야 상세 화면에 비교 슬라이더가 생깁니다.

#### 저장과 반영
- 폼의 **저장**은 이 브라우저의 목록만 바꿉니다. 목록 아래에 **「사이트에 반영」** 버튼이 나타납니다.
- **「사이트에 반영」** 을 누르면 `이미지 업로드 중 1/3… → 작업물 목록 저장 중… → 완료!` 순서로 진행되고,
  **약 30초~1분 뒤** 공개 사이트가 바뀝니다. (GitHub Pages가 새 파일을 배포하는 시간입니다)
- 순서 바꾸기 · 삭제도 **「사이트에 반영」** 을 눌러야 실제 사이트에 저장됩니다.
- 잘못 누른 것은 **「되돌리기」** 로 마지막 저장 상태로 돌아갈 수 있습니다. (이미 반영한 것은 GitHub에서 되돌립니다)

#### 미리보기 모드 (토큰 없이 화면만 보기)
로그인 화면의 **「토큰 없이 관리자 UI 미리보기」** 를 누르면 토큰 없이 관리자 화면을 직접 눌러볼 수 있습니다.
맨 위에 *미리보기 모드 — 실제 공개 사이트 반영은 GitHub 연결 후 가능합니다* 라는 안내가 뜨고, 여기서 한 편집은 저장되지 않습니다.

> 📱 **피클 앱 안의 미리보기**에서는 GitHub 연결이 막혀 있어 미리보기 모드만 됩니다.
> 실제 저장은 **컴퓨터 브라우저**(Chrome·Safari·Edge)에서 공개 사이트 주소로 들어가 하세요.

#### 알아둘 점
- 토큰은 **비밀번호와 같습니다.** 남에게 보여주지 말고, 캡처하거나 메신저로 보내지 마세요.
- 관리자에서 저장하면 GitHub에 **커밋**으로 기록됩니다. 실수해도 GitHub 저장소의 **History** 에서 이전 파일을 볼 수 있습니다.
- 사진은 한 장에 **1MB 이하**를 권합니다. 큰 사진은 사이트가 느려집니다.
- 관리자 화면은 사이트의 다른 부분과 같은 다크 톤으로, 아이폰에서도 한 손으로 쓸 수 있게 만들어져 있습니다.

### 4-4. About
```js
  about: {
    portrait: "images/hero/portrait.svg",   // 프로필 사진
    bio: [ "첫 문단", "두 번째 문단" ],      // 문단마다 따옴표로 구분, 사이에 쉼표
    tools: ["DaVinci Resolve", "Baselight"],
    career: ["2023 – 현재  프리랜서 컬러리스트", "2020 – 2023  ○○ 포스트"],
    clients: ["LUMEN", "AURORA MUSIC"]
  },
```
- 예시로 적힌 경력·클라이언트는 **샘플 문구**입니다. 본인 이력으로 바꾸세요.
- 비우고 싶으면 `[]` 로 두면 그 항목 제목과 내용이 사라집니다.

### 4-5. 연락처
```js
  email: "hello@example.com",       // Contact 영역에 크게 표시 + 클릭 시 메일 앱

  links: [
    { label: "Email",     text: "hello@example.com",     href: "mailto:hello@example.com" },
    { label: "Instagram", text: "@your_handle",           href: "https://www.instagram.com/your_handle" },
    { label: "Vimeo",     text: "vimeo.com/yourname",     href: "https://vimeo.com/yourname" }
  ],
```
- 필요 없는 줄은 **한 줄 통째로** 지우세요. (앞 줄 끝 쉼표는 남겨야 합니다)
- 💡 이메일을 그대로 공개하면 스팸 메일이 늘 수 있습니다. 원하지 않으면 `email` 은 비우고(`""`)
  Instagram · Vimeo 링크만 남기는 방법도 있습니다.

### 4-6. Work 카테고리
```js
  categories: ["Commercial", "M/V", "Features"]
```
- 필터 버튼의 **순서와 이름**입니다. `projects.js` 의 `category` 값과 글자가 같아야 필터가 맞습니다.
- 여기에 없는 카테고리를 프로젝트에 쓰면 자동으로 뒤에 추가됩니다.
- 순서를 바꾸면 화면의 필터 순서도 바뀝니다.

### 4-7. 폰트 · 색 바꾸기

**폰트**는 `index.html` 맨 위 `<head>` 안의 세 줄에서 불러옵니다.

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&family=Inter:wght@300;400;500&display=swap">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
```

- **Instrument Sans** — 이름·제목 등 큰 글씨
- **Inter** — 영문 본문·메뉴
- **Pretendard** — 한글 본문
- 인터넷이 없거나 폰트 서버가 막혀 있으면 **시스템 폰트로 자동 대체**됩니다. (애플: SF/Apple SD Gothic Neo, 윈도우: Segoe UI/Malgun Gothic)
- 폰트를 바꾸려면 → [fonts.google.com](https://fonts.google.com) 에서 원하는 폰트를 골라 위 주소의 `family=` 부분을 바꾸고,
  `css/style.css` 의 `--font-display`(제목) / `--font`(본문) 첫 번째 이름을 그 폰트 이름으로 바꿉니다.
- 웹폰트를 아예 쓰지 않으려면 위 `<link>` 줄들을 지우면 됩니다. 시스템 폰트로만 표시됩니다.

**색**은 `css/style.css` 맨 위 `:root` 에 모여 있습니다.

```css
  --bg: #0f0f11;      /* 배경 */
  --text: #ecebe8;    /* 기본 글자 */
  --muted: #a9a7a2;   /* 보조 글자 */
  --dim: #8a8781;     /* 작은 라벨 */
```

> ⚠️ 배경을 밝은 색으로 바꾸면 글자색도 함께 바꿔야 읽힙니다. 색보정 작업물이 돋보이려면
> **어두운 중성 회색 배경**을 권합니다. 배경에 색이 들어가면 스틸의 색을 잘못 보게 됩니다.

---

## 5. 샘플 프로젝트 지우기

`projects.js` 에서 아래처럼 `{` 부터 `},` 까지 통째로 삭제하면 됩니다.

```js
  {
    id: "lumen-always-on",
    ...
    note: "..."
  },                    ← 이 줄까지 지우면 프로젝트 하나 삭제 완료
```

- 샘플 10개를 모두 지우고 `window.PROJECTS = [ ];` 만 남겨도 사이트는 정상 동작합니다.
  (Work 영역에 "이 카테고리의 작업은 아직 준비 중입니다."만 표시)
- `images/` 안의 샘플 폴더도 함께 지우면 용량이 줄어듭니다. 단, `images/hero/` 의
  `hero-wide.svg`, `portrait.svg` 는 각각 첫 화면 배경·프로필 이미지로
  쓰이고 있으니, **내 사진으로 교체하거나 `site-config.js` 에서 경로를 지운 뒤** 삭제하세요.

---

## 6. GitHub Pages 로 무료 공개하기

> 결과: `https://내아이디.github.io/portfolio/` 같은 주소가 생기고, 누구나 접속할 수 있습니다.
> 나중에 **피클에게 GitHub 계정을 연결**하면, 이 폴더를 대신 올리고 업데이트해 줄 수 있습니다. (8번 참고)

### 6-1. GitHub 계정 만들기
1. https://github.com 접속 → **Sign up**
2. 이메일·비밀번호·사용자 이름을 정합니다. **사용자 이름이 곧 사이트 주소**가 되니 신중히 정하세요.

### 6-2. 저장소 만들기
1. 로그인 후 우측 상단 **+ → New repository**
2. **Repository name**: `portfolio`
3. **Public** 선택 (Pages 무료 공개에는 Public이 필요합니다)
4. `Add a README file` 은 체크하지 않아도 됩니다 → **Create repository**

### 6-3. 파일 올리기
1. 저장소 화면에서 **Add file → Upload files**
2. `colorist-portfolio` 폴더 **안의 내용물**(`index.html`, `css`, `js`, `images`, `MANUAL.md`, `favicon.svg`)을
   전부 드래그해서 올립니다.
   - ⚠️ 폴더째 끌어다 놓으면 `colorist-portfolio/index.html` 처럼 한 단계 들어가서 깨집니다.
     **`index.html` 이 저장소의 가장 바깥에** 있어야 합니다.
3. 아래 **Commit changes** 클릭

> 폴더 업로드는 Chrome·Edge에서 잘 됩니다. 폴더 단위 업로드가 안 되면 `css`, `js`, `images` 폴더를
> 각각 끌어다 놓으면 됩니다. (드래그한 폴더 구조가 그대로 유지됩니다)

### 6-4. Pages 켜기
1. 저장소 상단 **Settings** → 왼쪽 메뉴 **Pages**
2. **Build and deployment**
   - Source: **Deploy from a branch**
   - Branch: **main** / 폴더: **/ (root)** → **Save**
3. 1~2분 뒤 페이지를 새로고침하면 상단에 주소가 나옵니다.
   `https://내아이디.github.io/portfolio/`

> 저장소 이름을 `내아이디.github.io` 로 만들었다면 주소가 `https://내아이디.github.io/` 로 짧아집니다.

### 6-5. 수정한 내용 반영하기
**방법 A — 관리자 화면(#admin)에서 (권장)**
공개 사이트 주소 끝에 `#admin` 을 붙여 들어가 로그인 → 작업물 탭에서 수정 → 「사이트에 반영」.
사진·글·순서를 모두 클릭으로 바꿀 수 있습니다. (4-3장 참고, 토큰은 6-7장)

**방법 B — 웹에서 바로 고치기 (가장 간단)**
1. GitHub 저장소에서 `js` → `projects.js` 클릭
2. 오른쪽 위 **연필(Edit)** 아이콘
3. 내용 수정 → **Commit changes**
4. 1분 뒤 사이트 새로고침 → 반영됨

**방법 C — 이미지·파일 올리기**
1. **Add file → Upload files** 로 새 이미지·파일을 올립니다.
2. 같은 이름의 파일을 올리면 자동으로 교체됩니다. (커밋 메시지는 아무거나)

**방법 D — GitHub Desktop** (파일을 자주 고칠 때 편함)
1. https://desktop.github.com 설치 → 로그인
2. **File → Clone repository** 로 내 저장소를 내 컴퓨터에 받습니다.
3. 폴더에서 파일을 고치고 → 앱에서 **Commit to main → Push origin**.

### 6-6. 내 도메인 연결 (선택, 유료)
1. 도메인 구입(예: `minwoosung.com`)
2. 저장소 **Settings → Pages → Custom domain** 에 도메인 입력 → Save
3. 도메인 업체에서 DNS에 GitHub가 안내하는 레코드(CNAME 또는 A 레코드)를 추가
4. **Enforce HTTPS** 체크

### 6-7. 관리자 토큰 만들기 (Fine-grained token)

관리자 화면(#admin)에서 저장하려면 GitHub 토큰이 하나 필요합니다.
**처음 한 번만** 만들면 되고, 포트폴리오 저장소의 파일을 고치는 권한만 줍니다.

1. GitHub에 로그인 → 오른쪽 위 프로필 사진 → **Settings**
2. 왼쪽 메뉴 **맨 아래** → **Developer settings**
3. **Personal access tokens → Fine-grained tokens → Generate new token**
   (바로 가기: https://github.com/settings/personal-access-tokens/new)
4. **Token name** 에 `portfolio-admin` 처럼 아무 이름. **Expiration** 은 90 days 나 1 year.
5. **Repository access** → **Only select repositories** → 포트폴리오 저장소**만** 고릅니다.
6. **Permissions** → **Repository permissions** → **Contents** 를 **Read and write** 로 바꿉니다.
   (다른 권한은 건드리지 않습니다. 읽기만 되면 저장할 때 403 오류가 납니다)
7. 맨 아래 **Generate token** → `github_pat_…` 로 시작하는 값을 **복사**합니다.
   이 화면을 닫으면 다시 볼 수 없으니 그때 바로 관리자 화면에 붙여넣으세요.

> 💡 `js/site-config.js` 의 `github: { owner, repo, branch }` 를 미리 적어두면(또는 관리자에서 한 번 저장하면)
> 다음부터는 **토큰만** 입력하면 됩니다.
>
> 🔒 토큰은 비밀번호와 같습니다. 남에게 보내거나 화면을 캡처해 공유하지 마세요.
> 만료되면 같은 방법으로 새로 만들어 교체하면 되고, 관리자 화면의 **로그아웃**을 누르면 이 기기에서 지워집니다.
> 잃어버렸다면 GitHub → Settings → Developer settings 에서 기존 토큰을 지우고 새로 만드세요.

---

## 7. 자주 하는 문제

| 증상 | 원인 / 해결 |
|---|---|
| Work 가 통째로 비어 있음 | `projects.js` 문법 오류. 대부분 **쉼표 누락** 또는 **따옴표 짝 안 맞음**. 브라우저에서 `F12` → Console 탭에 빨간 오류가 뜨면 파일·줄 번호가 나옵니다 |
| 카드 이미지가 안 보임 | 경로 오타 또는 **대소문자 불일치**. `images/프로젝트id/파일명` 확인. 폴더 이름과 `id` 가 같은지 확인 |
| 영상이 "사용할 수 없음" | 유튜브 비공개(private)·연령 제한·저작권 제한 / 비메오 임베드 제한·비밀번호. **일부 공개(unlisted)** 로 다시 올리기 |
| 영상이 안 뜨고 스틸만 보임 | `video` 가 빈 문자열이거나 주소 형식 오류. `https://` 부터 끝까지 통째로 붙여넣기 |
| 필터를 눌러도 변화 없음 | `category` 값의 철자·대소문자가 `site-config.js` 와 다름 (`MV` ≠ `M/V`) |
| 새로고침해도 그대로 | 브라우저 캐시. **강력 새로고침**(Cmd+Shift+R / Ctrl+Shift+R) 또는 시크릿 창 |
| 화면이 하얗게 나옴 | `js/app.js` 나 `js/site-config.js` 가 지워짐. 파일이 `js/` 안에 있는지 확인 |
| 모바일에서 글자가 큼 | 정상입니다. 기기별로 자동 조정됩니다 |
| 푸터에 Admin 글자가 안 보임 | 맨 아래까지 스크롤하면 오른쪽에 아주 작게 있습니다. 주소 끝에 `#admin` 을 직접 붙여도 열립니다 |
| 관리자: "권한이 부족합니다" (403) | 토큰의 **Repository permissions → Contents** 가 **Read and write** 인지 확인. 읽기 전용이면 새로 발급 |
| 관리자: "저장소를 찾을 수 없습니다" (404) | `아이디/저장소` 철자, 토큰의 **Only select repositories** 에 그 저장소가 들어있는지 확인 |
| 관리자: "토큰이 올바르지 않거나 만료되었습니다" (401) | 토큰을 다시 복사하거나 새로 발급 (6-7장) |
| 관리자: "네트워크에 연결할 수 없습니다" | 인터넷이 끊겼거나, **피클 앱 안의 미리보기**라 GitHub이 막힌 상태. 컴퓨터 브라우저에서 공개 주소로 들어가세요 |
| 관리자에서 저장했는데 사이트가 그대로 | 30초~1분 기다린 뒤 **강력 새로고침**. GitHub 저장소의 Commits 에 새 커밋이 보이는지 확인 |
| 사진을 올렸는데 카드가 비어 보임 | 사진 용량이 너무 크거나(1MB 이하 권장) 확장자가 아닌 파일. JPG·PNG·WebP 로 다시 시도 |
| 실수로 프로젝트를 지웠음 | GitHub 저장소 → **Commits** 에서 이전 `js/projects.js` 를 열어 복사하거나, 피클에게 "되돌려줘"라고 말하기 |

---

## 8. 피클에게 맡기기

GitHub 계정을 피클에 연결해 두면, 아래처럼 말하는 것만으로 처리됩니다.

- "내 포트폴리오 저장소에 이 폴더 올려줘"
- "`projects.js` 에 새 프로젝트 하나 추가해줘 — 제목 ○○, 유튜브 링크 ○○, 스틸은 `images/○○/` 에 넣어뒀어"
- "이미지 3장 올리고 커버 바꿔줘"
- "Pages 설정 확인해서 사이트 주소 알려줘"

> 대부분은 관리자 화면(`#admin`)에서 직접 하실 수 있습니다. 여러 개를 한 번에 옮기거나 저장소를 처음 만드는 일처럼
> 손이 많이 가는 작업은 피클에게 말해도 됩니다.

> 결제·예약처럼 **되돌리기 어려운 일은 확인을 받고**, 파일 업로드·수정 같은 일은 알아서 처리합니다.

---

## 9. 마지막 체크리스트

- [ ] `site-config.js` 의 이름·이메일·인스타·비메오를 내 것으로 바꿨다
- [ ] About 의 샘플 경력·클라이언트를 내 이력으로 바꿨다
- [ ] `images/hero/` 의 배경·프로필 이미지를 내 이미지로 교체했다
- [ ] 샘플 프로젝트를 지우거나 내 작업으로 바꿨다
- [ ] 모바일에서 열어 레이아웃을 확인했다 (브라우저 창을 좁혀도 됨)
- [ ] GitHub Pages 주소로 접속해 영상·이미지가 모두 뜨는지 확인했다
- [ ] 관리자 토큰(Fine-grained, Contents Read and write)을 만들고 `#admin` 에서 연결되는지 확인했다
- [ ] 관리자에서 작업물 하나를 수정 → 「사이트에 반영」 → 30초 뒤 공개 사이트에 바뀌는지 확인했다
- [ ] 공용 컴퓨터에서 쓰지 않는다면 「로그인 유지」 설정을 확인했다

---

*이 사이트는 외부 라이브러리·빌드 도구 없이 HTML/CSS/JS만으로 만들어져서, 어떤 호스팅(Netlify, Vercel, Cloudflare Pages, 개인 서버)에도 그대로 올릴 수 있습니다. 웹폰트(Instrument Sans / Inter / Pretendard)만 온라인에서 불러오며, 없으면 시스템 폰트로 자동 대체됩니다.*
