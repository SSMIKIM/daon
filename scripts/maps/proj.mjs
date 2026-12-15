import fs from 'fs'
import { geoMercator, geoPath, geoCentroid, geoArea } from 'd3-geo'
const sido = JSON.parse(fs.readFileSync('sido.json'))
const sggBy = Object.fromEntries(['11','26','27','28','30','31','36','12','41','43','44','47','48','50','51','52'].map(c => [c, JSON.parse(fs.readFileSync(`sgg_${c}.json`))]))
const sgg = { features: Object.values(sggBy).flatMap(x => x.features) }
const SHORT = {'서울특별시':'서울','부산광역시':'부산','대구광역시':'대구','인천광역시':'인천','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','경기도':'경기','충청북도':'충북','충청남도':'충남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주','강원특별자치도':'강원','전북특별자치도':'전북','전남광주통합특별시':'전남광주'}
// d3는 시계방향 링을 요구 → mapshaper 출력(반시계) 뒤집기
const rewind = (g) => { const fix = (rings) => rings.map(r => r.slice().reverse()); if (g.type==='Polygon') g.coordinates = fix(g.coordinates); else if (g.type==='MultiPolygon') g.coordinates = g.coordinates.map(fix); return g }
for (const f of [...sido.features, ...sgg.features]) { rewind(f.geometry); if (geoArea(f) > 2*Math.PI) rewind(f.geometry) }
// 큰 땅덩이 위주로 라벨 위치: 가장 넓은 폴리곤의 중심
function labelPoint(f, path) {
  const g = f.geometry
  if (g.type !== 'MultiPolygon') return path.centroid(f)
  let best = null, ba = -1
  for (const c of g.coordinates) { const p = { type:'Feature', geometry:{ type:'Polygon', coordinates:c } }; const a = path.area(p); if (a > ba) { ba = a; best = p } }
  return path.centroid(best)
}
const r = (n) => Math.round(n*10)/10
// 본토와 멀리 떨어진 섬 지역(울릉군, 옹진군)은 오른쪽 위 작은 상자에 따로 그림
const INSET = new Set(['울릉군', '옹진군'])
function build(features, W, H, nameOf, codeOf, useInset = true) {
  const main = features.filter(f => !(useInset && INSET.has(f.properties.sgg2)))
  const ins = features.filter(f => useInset && INSET.has(f.properties.sgg2))
  const box = ins.length ? { x: W - 170, y: 10, w: 160, h: 140 } : null
  const proj = geoMercator().fitExtent([[10,10],[W - (box ? 190 : 10), H-10]], { type:'FeatureCollection', features: main })
  const path = geoPath(proj).digits(1)
  const out = main.map(f => { const [cx,cy] = labelPoint(f, path); return { code: codeOf(f), name: nameOf(f), d: path(f), cx: r(cx), cy: r(cy) } })
  for (const f of ins) {
    const p2 = geoMercator().fitExtent([[box.x + 8, box.y + 8], [box.x + box.w - 8, box.y + box.h - 22]], f)
    const pa = geoPath(p2).digits(1)
    out.push({ code: codeOf(f), name: nameOf(f), d: pa(f), cx: r(box.x + box.w / 2), cy: r(box.y + box.h - 8), inset: true })
  }
  return { w: W, h: H, box, regions: out, proj, mainW: W - (box ? 190 : 10) }
}
fs.mkdirSync('out', { recursive: true })
const kr = build(sido.features, 600, 760, f => SHORT[f.properties.sidonm] || f.properties.sidonm, f => f.properties.sido, false)
// 수도권 라벨이 겹치지 않게 조금 옮김
const NUDGE = { '11': [2, -4], '28': [-16, 6], '41': [30, 22] }
kr.regions.forEach(x => { const n = NUDGE[x.code]; if (n) { x.cx = r(x.cx + n[0]); x.cy = r(x.cy + n[1]) } })
kr.regions.forEach((x, i) => { x.full = sido.features[i].properties.sidonm })
delete kr.proj; delete kr.mainW
fs.writeFileSync('out/kr.json', JSON.stringify(kr))
for (const s of sido.features) {
  const fs_ = sgg.features.filter(f => f.properties.sido === s.properties.sido)
  const m = build(fs_, 720, 620, f => f.properties.sgg2, f => f.properties.sgg2)
  m.sido = s.properties.sido; m.name = SHORT[s.properties.sidonm]; m.full = s.properties.sidonm
  // 동 경계선(가는 선)으로 지도를 더 자세하게
  const dl = JSON.parse(fs.readFileSync(`dl_${s.properties.sido}.json`))
  const lp = geoPath(m.proj).digits(1)
  const parts = []
  const feats = dl.features || (dl.geometries || []).map((g) => ({ type: "Feature", geometry: g }))
  for (const f of feats) {
    const b = lp.bounds(f)
    if (b[0][0] < 0 || b[1][0] > m.mainW + 5 || b[0][1] < 0 || b[1][1] > m.h) continue // 섬 상자 쪽(울릉·옹진)은 빼기
    parts.push(lp(f))
  }
  m.lines = parts.join('')
  delete m.proj; delete m.mainW
  fs.writeFileSync(`out/${s.properties.sido}.json`, JSON.stringify(m))
}
console.log(fs.readdirSync('out').map(f => f + ' ' + fs.statSync('out/'+f).size).join('\n'))
