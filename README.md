# AI는 누구 편?

매일 AI 6곳이 이번 주 가장 먼저 떠올린 이름을 맞히는 5문제 예측 게임입니다.
순위표를 보여주는 대신, GenRank.com의 주간 측정 데이터를 문제와 정답으로 바꿉니다.

## 실행

cp .env.example .env 후 .env에 GENRANK_API_KEY 입력 (커밋 금지), node server.js 실행, http://localhost:4173 접속.

배포 환경에서는 .env 파일 없이 플랫폼 환경변수 GENRANK_API_KEY와 PORT를 설정합니다.
키가 없으면 데모 모드로 실행되며 화면에 데모임을 표시합니다.
API 키는 서버 환경변수로만 넣습니다. 저장소와 브라우저에 키를 넣지 마세요.

## 쓴 GenRank.com API

- GET https://www.genrank.com/api/v2/categories?language=ko — 카테고리와 상위 3개
- GET https://www.genrank.com/api/v2/categories/{key}/rankings?language=ko — 카테고리 순위, 측정 주, 지난주 순위
- 문서: https://www.genrank.com/data/api

모든 요청에 Authorization: Bearer <key>와 language=ko를 보냅니다.

## 화면

- / 오늘의 5문제
- /category/{key} 카테고리별 주소 (제목·설명·og 포함)
- /robots.txt, /sitemap.xml

데이터를 보여주는 곳마다 "출처: GenRank.com", 측정 주, 원본 카테고리 링크를 표기합니다.
AI 순위는 품질·판매 순위가 아닙니다.

## 배포

Node 서버가 필요해 정적 배포만으로는 안 됩니다. 추천은 Railway Hobby(월 $5, 상시 가동)이고,
무료로 가려면 Render 무료 웹 서비스(15분 미사용 시 잠들고 첫 요청 약 1분 지연)를 씁니다.
