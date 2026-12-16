# maimai-strength

maimai DX(INTL) 개인 기록을 채보 패턴별로 분석해, **채보 패턴**·**요구 능력** 두 개의 육각형으로 강점과 약점을 보여주는 웹앱.

## 현재 상태 (0단계)
- Vite + React + TypeScript 정적 앱, 서버 없음
- `src/domain/scoring.ts`: 점수 공식 (단위 테스트 `npm test`)
- `src/domain/axes.ts`: 상세 태그 → 육각형 축 매핑표 (튜닝 대상)
- `src/data/dummy.ts`: **가상의 더미 데이터**. 실제 곡·기록이 아님

## 점수 공식
1. 달성률을 랭크 경계 기준 구간 선형 변환 u(a): 97→0, 98→1, 99→2, 99.5→3, 100→4, 100.5→5
2. 전체 기록으로 상수 c별 기대값 E(c) 적합 (가우시안 커널 평균, 대역폭 0.3)
3. 잔차 r = u(a) − E(c)
4. 곡별 레이팅 = floor(상수 × min(달성률, 100.5)/100 × 랭크 계수) — maimai DX와 같은 식 (15.0 SSS+ = 337)
5. 축 점수 = 그 축에 해당하는 채보(축 가중치 0.3 이상) 중 곡 레이팅 상위 10곡의 평균. 잔차 r은 "상수 대비 약한 채보" 추천에만 쓴다

## 곡 데이터
`npm run build:songs`가 [arcade-songs (zetaraku)](https://arcade-songs.zetaraku.dev/maimai/) 데이터에서 INTL 수록 채보만 골라 `public/data/songs.json`을 만든다. 상수가 공개 전인 채보는 `estimated: true`.

데이터 출처: arcade-songs (zetaraku), 노트 수 보조 maimai.lxns.net(예정). maimai는 SEGA의 상표이며 이 프로젝트는 SEGA와 관련이 없다.

## 개발
```bash
npm install
npm run dev
npm test
```

## 다음 단계
1. 북마클릿으로 maimai DX NET 기록 가져오기, INTL 상수 곡 마스터
2. 태그 편집기 + Lv.14 대역 태깅
3. 기여 채보·연습곡 추천 고도화, 스냅샷 비교

## 채보 분석으로 태그 확인 (개인용)

1. `npm run build:collector` → `public/collector.txt`를 북마클릿으로 등록
2. mai-notes.com 아무 페이지에서 실행 → 레벨 입력(예: 13) → 플레이어 페이지를 하나씩 열어 지표만 수집 (Lv.13 이상 약 1,270채보, 1시간 남짓)
3. 끝나면 `chart-metrics.json`이 내려받아짐 → `public/data/`에 두거나 태그 편집기의 "채보 지표 불러오기"
4. 태그 편집기에서 ✓(확인됨) / ?(패턴 약함) / +태그(태그 없음) 표시, 필터 "채보 분석과 다른 채보"

채보 원문은 저장하지 않는다. 판정 규칙과 검증 결과는 `src/analysis/detect.ts`, `docs/tag-validation.md`.
