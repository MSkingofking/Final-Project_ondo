# ONDO (온도)

<img width="1267" height="698" alt="스크린샷 2026-12-15 232137" src="https://github.com/user-attachments/assets/0fccd0b2-d3c7-41f3-8e47-338bb8a57417" />


**날씨와 스타일을 연결하는 AI 패션 스타일링 플랫폼**

ONDO는 날씨, 계절, 개인 스타일에 따른 맞춤형 코디 추천과 AI 가상 착장, 2D·3D 스타일링, 디지털 옷장 및 실제 패션 상품 구매 연계 기능을 제공하는 웹 서비스입니다.

- **Website:** https://ondostyle.pages.dev/
- **Project:** Final Project

## 주요 기능

### HOME — 맞춤형 코디 추천

- 실시간 날씨 및 기온 기반 코디 추천
- 봄·여름·가을·겨울 계절별 스타일 추천
- 개인 선호 스타일에 따른 상품 추천
- 카테고리별 상품 랭킹

### SHOP — 패션 상품 탐색

- 9개 패션 카테고리, 180종의 가상 패션 상품
- 상품 검색 및 카테고리별 필터링
- 색상과 실루엣을 기반으로 한 유사 상품 탐색
- 네이버 쇼핑, 롯데ON, 무신사 등 실제 상품 검색 및 구매 연계

### STYLE — AI 가상 착장 및 스타일링

- 모델 및 패션 상품 선택
- AI 기반 2D 실사 가상 착장 이미지 생성
- Three.js 기반 실시간 3D 코디 시각화
- 의류 및 액세서리 조합
- 정면·측면·후면 모델 확인 및 회전

### WARDROBE — 디지털 옷장

- 관심 상품 즐겨찾기
- 나만의 코디 구성 및 저장
- AI 가상 착장 결과 저장
- 사용자 계정별 데이터 관리
- 비로그인 사용자의 브라우저 로컬 저장

## 기술 스택

| 구분 | 기술 |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Framework | Next.js, React, Vinext |
| Backend | Node.js, Cloudflare Workers |
| Database | SQLite, Cloudflare D1, Drizzle ORM |
| 3D Rendering | Three.js, GLTFLoader |
| Generative AI | Cloudflare Workers AI, Google Cloud Vertex AI |
| Weather API | Open-Meteo |
| Shopping | Naver Shopping API, LOTTE ON, MUSINSA 검색 연계 |
| Deployment | Cloudflare Pages, Cloudflare Workers |
| Version Control | Git, GitHub |

## 시스템 구성

- **Frontend:** 사용자 인터페이스, 날씨 기반 추천, 상품 탐색 및 2D·3D 스타일링
- **Backend:** 사용자 인증, 상품 검색, AI 이미지 생성 요청 처리
- **Database:** 사용자 계정, 세션, 즐겨찾기 및 코디 데이터 관리
- **AI:** 모델과 패션 상품 이미지를 기반으로 가상 착장 이미지 생성

## 로컬 실행

Node.js 22.13 이상이 필요합니다.

```bash
git clone https://github.com/MSkingofking/Final-Project_ondo.git
cd Final-Project_ondo
npm ci
npm start
```

브라우저에서 다음 주소로 접속합니다.

http://127.0.0.1:4789/

별도의 AI 서비스 인증 정보 없이도 상품 탐색, 계절별 코디 추천 및 3D 스타일링 등 기본 기능을 이용할 수 있습니다.

## 환경변수

### 로컬 개발 환경

- `PORT`
- `GOOGLE_CLOUD_PROJECT`
- `GOOGLE_CLOUD_LOCATION`
- `NAVER_SHOP_CLIENT_ID`
- `NAVER_SHOP_CLIENT_SECRET`

Google Cloud Vertex AI를 사용하려면 별도의 Application Default Credentials 설정이 필요합니다.

### Cloudflare 배포 환경

- `CLOUDFLARE_FREE_ACCOUNT_ID`
- `CLOUDFLARE_WORKERS_AI_TOKEN`
- `NAVER_SHOP_CLIENT_ID`
- `NAVER_SHOP_CLIENT_SECRET`

Cloudflare D1 데이터베이스는 `DB` 바인딩을 사용합니다.

API 인증 정보는 서버 환경변수로 관리하며 소스코드에 직접 포함하지 않습니다.

## 프로젝트 구조

```text
Final-Project_ondo/
├── assets/
├── deploy/
├── sites/
│   └── ondo-wardrobe/
│       ├── app/
│       ├── db/
│       ├── drizzle/
│       ├── public/
│       └── worker/
├── index.html
├── style.css
├── app.js
├── catalog.js
├── auth.js
├── fitting.js
├── shopping.js
├── outfits.js
├── ranking.js
└── server.js
```

## 이미지 및 리소스

- 기본 모델 4명과 9개 카테고리의 패션 상품 이미지 180종은 프로젝트를 위해 생성한 가상 이미지입니다.
- 3D 모델은 Mint의 CC0 모델을 활용했습니다.
- 의류와 액세서리의 3D 메시는 Three.js를 기반으로 구현했습니다.
- 외부 쇼핑몰 상품의 이미지, 가격 및 상품 정보에 대한 권리는 해당 판매처와 권리자에게 있습니다.
- 실제 상품 구매는 각 판매처를 통해 이루어지며, 최종 가격 및 배송 정보는 판매처에서 확인할 수 있습니다.

### 외부 리소스

- [Three.js](https://threejs.org/)
- [Open-Meteo](https://open-meteo.com/)
- [Mint 3D Model](https://mint.gg/free-3d-models/korean-man-in-casual-clothes)
- [Cloudflare](https://www.cloudflare.com/)

---

**ONDO — Dress for the weather, Style for yourself.**
