# 온도 · 실사 착장 시안

## 로컬 실행

Node.js 22.13 이상에서 다음을 실행합니다.

```powershell
npm ci
npm start
```

브라우저에서 http://127.0.0.1:4789/ 를 엽니다. Google Cloud 없이도 HOME 계절별 추천과 STYLE 바로가기, SHOP 검색·세부 분류, STYLE 상품찾기와 3D 코디를 체험할 수 있습니다. 별도 포트가 필요하면 실행 전에 `$env:PORT`를 설정합니다.

## 상품찾기

- 상품 상세 또는 STYLE에서 기준 상품을 고르면 색상과 품목에 맞는 검색어를 만들고, 같은 분류의 상품을 찾아 기준 사진과 색감·실루엣이 비슷한 순서로 보여줍니다. 가격은 참고 정보로 표시합니다.
- 네이버 쇼핑 검색 API 인증을 보유한 경우 `NAVER_SHOP_CLIENT_ID`와 `NAVER_SHOP_CLIENT_SECRET` 환경 변수를 설정하면 네이버 결과도 합칩니다.
- 가격은 조회된 상품의 표시 가격이며 배송비를 포함하지 않습니다. 판매처에서 옵션과 최종 가격을 확인할 수 있습니다.

## 즐겨찾기와 코디 저장

- HOME 또는 SHOP 상품 카드의 북마크와 상품 상세의 즐겨찾기로 저장합니다. 내 옷장에서 즐겨찾기한 상품과 코디를 볼 수 있습니다.
- STYLE에서 사이트 상품을 추가·변경한 뒤 코디 이름을 정해 저장할 수 있습니다. 로그인한 코디는 계정별 SQLite에 저장되며, 비로그인 코디는 해당 브라우저에 저장됩니다.
- HOME 배너는 추천, 봄, 여름, 가을, 겨울 순서로 넘길 수 있습니다. 각 계절 탭에는 서로 다른 상품을 배치했습니다. 배너의 STYLE 바로가기를 누르면 오늘 날씨에 맞춘 코디를 확인할 수 있습니다.

## 학습용 이미지 사용

- 기본 모델 4명, 9개 패션 카테고리별 20종(상품 사진 180종), 캠페인과 샘플 결과는 이 시안을 위해 생성한 가상 이미지입니다. 브랜드 사진을 크롤링한 자료는 없습니다.

## STYLE의 3D 룩북

- **3D 룩북**은 셔츠, 티셔츠, 팬츠, 스니커즈로 구성한 샘플 코디입니다. 정면·측면·후면 버튼, 드래그, 좌우 방향키로 확인할 수 있습니다. 선택한 상품 조합은 **3D 내 코디**와 **2D 실사**에서 볼 수 있습니다.
- 샘플 모델은 [Mint의 Korean Man in Casual Clothes](https://mint.gg/free-3d-models/korean-man-in-casual-clothes)를 기반으로 합니다. CC0 공개 모델에 MikkTSpace 탄젠트를 생성해 원단 노멀 맵을 일관되게 렌더링합니다. Three.js r160의 GLTFLoader와 RoomEnvironment를 사용하며, 룩북은 처음 열 때만 모델을 다운로드합니다.
- 후보 비교에서 [Sam](https://www.innerscene.com/tools/library/3d-parts/hands-behind-back-3d-person-standing-26683679), [Casey](https://www.innerscene.com/tools/library/3d-parts/thoughtful-stance-3d-person-standing-4ac99d5a), [Ellis](https://www.innerscene.com/tools/library/3d-parts/hands-near-pockets-3d-person-resting-4097166e)도 같은 카메라와 조명으로 네 방향에서 확인했습니다. 레이어드 셔츠가 팔에 가려지지 않고 웹 로딩 크기도 작은 Mint 모델을 채택했습니다.

## AI 착장 연결

서버에 `GOOGLE_CLOUD_PROJECT`, 필요 시 `GOOGLE_CLOUD_LOCATION`을 설정합니다. Vertex AI 접근 권한이 있는 Application Default Credentials는 서버 환경에서 구성합니다. STYLE에서 모델과 상의·하의·아우터 중 한 벌을 선택한 뒤 **AI 착장 생성**을 누릅니다.
