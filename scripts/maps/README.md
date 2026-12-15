# 봉제공장 지도 데이터 만들기

`public/maps/*.json` 은 아래 순서로 만든 파일이에요.

1. 행정동 경계: https://github.com/vuski/admdongkor `ver20261001/HangJeongDong_ver20261001.geojson`
2. `python3 prep.py` — 일반구(수원시장안구 등)를 시로 합치기
3. mapshaper 로 시도별로 나눠 합치고 단순화 (서울은 더 자세하게: 15m, 광역시 35m, 제주 60m, 도 110m)
   - 시군구: `mapshaper dong.json -filter "sido==='11'" -dissolve key copy-fields=sido,sidonm,sgg2 -simplify interval=15 keep-shapes -o format=geojson sgg_11.json`
   - 동 경계 가는 선: `mapshaper dong.json -filter "sido==='11'" -simplify interval=15 keep-shapes -innerlines -o format=geojson dl_11.json`
   - 전국 시도: `mapshaper dong.json -dissolve sido copy-fields=sidonm -simplify interval=500 keep-shapes -o format=geojson sido.json`
4. `node proj.mjs` (d3-geo) — SVG 경로로 변환해 `out/` 에 저장
