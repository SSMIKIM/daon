// 봉제공장 지역·업종 기준표

/** 시도 (지도 파일 이름 = code) */
export const SIDO = [
  { code: "11", name: "서울" },
  { code: "41", name: "경기" },
  { code: "28", name: "인천" },
  { code: "51", name: "강원" },
  { code: "43", name: "충북" },
  { code: "44", name: "충남" },
  { code: "30", name: "대전" },
  { code: "36", name: "세종" },
  { code: "52", name: "전북" },
  { code: "12", name: "전남광주" },
  { code: "47", name: "경북" },
  { code: "27", name: "대구" },
  { code: "48", name: "경남" },
  { code: "26", name: "부산" },
  { code: "31", name: "울산" },
  { code: "50", name: "제주" },
] as const

/** 해외 (지도 없이 나라 이름만) */
export const OVERSEAS = { code: "99", name: "해외" } as const
export const COUNTRIES = ["일본", "중국", "베트남", "캄보디아", "미얀마", "인도네시아", "방글라데시", "인도", "태국", "필리핀", "미국"]

export const sidoName = (code: string) => (code === OVERSEAS.code ? OVERSEAS.name : SIDO.find((s) => s.code === code)?.name || "")
export const sidoCode = (name: string) => (name === OVERSEAS.name ? OVERSEAS.code : SIDO.find((s) => s.name === name)?.code || "")

/** 업종 */
export const CATEGORIES = [
  { name: "다이마루", emoji: "🧶", desc: "니트·저지" },
  { name: "직기", emoji: "🧵", desc: "우븐" },
  { name: "토탈", emoji: "🏭", desc: "원스톱 생산" },
  { name: "가죽", emoji: "👜", desc: "가죽·잡화" },
  { name: "공방", emoji: "🪡", desc: "소량·샘플" },
  { name: "완성", emoji: "👕", desc: "완성 봉제" },
  { name: "재단", emoji: "✂️", desc: "원단 재단" },
] as const

export interface MapRegion {
  code: string
  name: string
  full?: string
  d: string
  cx: number
  cy: number
  inset?: boolean
}
export interface MapData {
  w: number
  h: number
  box: { x: number; y: number; w: number; h: number } | null
  regions: MapRegion[]
  sido?: string
  name?: string
  full?: string
  /** 동 경계 가는 선 (시도 지도에만) */
  lines?: string
  /** 지도 1단위가 실제로 몇 m인지 (축척 막대용) */
  mpu?: number
}

const cache: Record<string, Promise<MapData>> = {}
export function loadMap(key: string): Promise<MapData> {
  cache[key] ||= fetch(`/maps/${key}.json`).then((r) => {
    if (!r.ok) throw new Error("지도를 불러오지 못했어요")
    return r.json()
  })
  return cache[key]
}
