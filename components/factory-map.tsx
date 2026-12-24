"use client"

import { useEffect, useState } from "react"
import { type MapData, type MapRegion, loadMap, sidoName } from "@/lib/factory-meta"

/**
 * 지도로 찾기
 * - sido 가 없으면 전국 시도 지도, 있으면 그 시도의 시군구 지도
 * - 마우스를 올리면 그 지역만 색이 바뀌고, 누르면 onPick 으로 알려줌
 * - counts: 지역 이름 → 등록된 공장 수 (공장이 있는 곳은 조금 더 밝게)
 */
export function FactoryMap({
  sido,
  counts,
  selected = "",
  onPick,
  overseas,
  onAll,
}: {
  sido: string
  counts: Record<string, number>
  /** 지금 고른 시군구 (진하게 표시) */
  selected?: string
  /** 전국 지도 오른쪽 아래 '해외' 상자 (공장 수, 눌렀을 때) */
  overseas?: { count: number; onClick: () => void }
  onPick: (region: MapRegion) => void
  /** 시도 지도 왼쪽 위 '전국으로 찾기' 버튼 */
  onAll?: () => void
}) {
  const [map, setMap] = useState<MapData | null>(null)
  const [err, setErr] = useState("")
  const [hover, setHover] = useState<string | null>(null)

  useEffect(() => {
    setMap(null); setErr(""); setHover(null)
    loadMap(sido || "kr").then(setMap).catch((e) => setErr((e as Error).message))
  }, [sido])

  if (err) return <p className="py-20 text-center text-sm text-neutral-500">{err}</p>
  if (!map) return <div className="aspect-square w-full animate-pulse rounded-2xl bg-neutral-100" />

  // 시도 지도에서는 짧은 시도 이름(서울), 시군구 지도에서는 시군구 이름(종로구)으로 공장 수를 셈
  const keyOf = (r: MapRegion) => r.name
  const max = Math.max(1, ...Object.values(counts))
  const fillOf = (r: MapRegion) => {
    const k = keyOf(r)
    if (hover === r.code) return "#396fb7"
    if (selected && r.name === selected) return "#2f5f9f"
    const n = counts[k] || 0
    if (!n) return "#e4e8ef"
    // 공장 수가 많을수록 조금 더 진한 청록
    const t = 0.35 + 0.65 * (n / max)
    return `rgba(47, 143, 131, ${t.toFixed(2)})`
  }
  const hovered = map.regions.find((r) => r.code === hover)
  const fontSize = sido ? (map.regions.length > 20 ? 11 : 13) : 13

  return (
    <div className="relative aspect-square w-full">
      {/* 전국·시도 지도 모두 같은 정사각형 칸에 그려서, 눌러도 화면 높이가 바뀌지 않게 */}
      <svg viewBox={`0 0 ${map.w} ${map.h}`} preserveAspectRatio="xMidYMid meet" className="h-full w-full select-none" role="img" aria-label={sido ? `${sidoName(sido)} 시군구 지도` : "전국 시도 지도"}>
        {map.box && (
          <rect x={map.box.x} y={map.box.y} width={map.box.w} height={map.box.h} rx={10} fill="#f5f6f8" stroke="#d4d4d8" />
        )}
        {map.regions.map((r) => (
          <path
            key={r.code}
            d={r.d}
            fill={fillOf(r)}
            stroke="#ffffff"
            strokeWidth={sido ? 1.2 : 1.5}
            strokeLinejoin="round"
            className="cursor-pointer transition-[fill] duration-150"
            onMouseEnter={() => setHover(r.code)}
            onMouseLeave={() => setHover((h) => (h === r.code ? null : h))}
            onClick={() => onPick(r)}
          >
            <title>{r.full || r.name}</title>
          </path>
        ))}
        {/* 동 경계 가는 선 (지도를 더 자세하게) */}
        {map.lines && <path d={map.lines} fill="none" stroke="#ffffff" strokeWidth={0.7} opacity={0.75} pointerEvents="none" />}
        {/* 시군구 경계는 굵은 흰 선으로 한 번 더 (동 경계보다 또렷하게) */}
        {map.lines && map.regions.map((r) => <path key={`o-${r.code}`} d={r.d} fill="none" stroke="#ffffff" strokeWidth={2.4} strokeLinejoin="round" pointerEvents="none" />)}
        {/* 섬 지역 상자는 상자 전체를 눌러도 들어가게 */}
        {map.box &&
          map.regions.filter((r) => r.inset).map((r) => (
            <rect key={`b-${r.code}`} x={map.box!.x} y={map.box!.y} width={map.box!.w} height={map.box!.h} rx={10} fill="transparent" className="cursor-pointer"
              onMouseEnter={() => setHover(r.code)} onMouseLeave={() => setHover(null)} onClick={() => onPick(r)} />
          ))}
        {map.regions.map((r) => {
          const n = counts[keyOf(r)] || 0
          return (
            <g key={`t-${r.code}`} pointerEvents="none">
              <text x={r.cx} y={r.cy} textAnchor="middle" dominantBaseline="middle" fontSize={fontSize} fontWeight={700}
                fill={hover === r.code || r.name === selected ? "#ffffff" : (counts[keyOf(r)] ? "#0f2f2b" : "#3f3f46")} stroke={hover === r.code || r.name === selected ? "#1e3a66" : "#ffffff"} strokeWidth={3} paintOrder="stroke">
                {r.name}
              </text>
              {n > 0 && (
                <text x={r.cx} y={r.cy + fontSize + 2} textAnchor="middle" dominantBaseline="middle" fontSize={fontSize - 2} fontWeight={700}
                  fill="#0f5e55" stroke="#ffffff" strokeWidth={3} paintOrder="stroke">
                  {n}곳
                </text>
              )}
            </g>
          )
        })}
        {/* 전국 지도: 오른쪽 아래 '해외' 상자 */}
        {!sido && overseas && (
          <g className="cursor-pointer" onClick={overseas.onClick} onMouseEnter={() => setHover("__overseas")} onMouseLeave={() => setHover(null)}>
            <rect x={map.w - 150} y={map.h - 96} width={136} height={80} rx={12}
              fill={hover === "__overseas" ? "#396fb7" : overseas.count ? "rgba(47, 143, 131, 0.55)" : "#e4e8ef"} stroke="#d4d4d8" />
            <text x={map.w - 82} y={map.h - 62} textAnchor="middle" fontSize={17} fontWeight={800} fill={hover === "__overseas" ? "#fff" : "#27272a"} pointerEvents="none">🌏 해외</text>
            <text x={map.w - 82} y={map.h - 38} textAnchor="middle" fontSize={13} fontWeight={700} fill={hover === "__overseas" ? "#fff" : "#0f5e55"} pointerEvents="none">{overseas.count}곳</text>
          </g>
        )}
      </svg>
      {/* 시도 지도: 왼쪽 위 '전국으로 찾기' */}
      {sido && onAll && (
        <button type="button" onClick={onAll}
          className="absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full border border-[#396fb7]/40 bg-white px-3.5 py-2 text-sm font-semibold text-[#396fb7] shadow-sm transition hover:bg-[#396fb7] hover:text-white">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M15 18l-6-6 6-6" /></svg>
          전국으로 찾기
        </button>
      )}
      {/* 지금 가리키는 지역 ('전국으로 찾기' 버튼이 있을 때는 지역에 마우스를 올렸을 때만) */}
      {(!(sido && onAll) || hovered) && <div className={`pointer-events-none absolute top-3 rounded-full ${sido && onAll ? "right-3" : "left-3"} border border-neutral-200 bg-white/90 px-3 py-1.5 text-xs text-neutral-700 shadow-sm backdrop-blur`}>
        {hover === "__overseas" ? <>해외 · 공장 <b className="text-[#2f8f83]">{overseas?.count || 0}</b>곳</> : hovered ? <>{hovered.full || hovered.name} · 공장 <b className="text-[#2f8f83]">{counts[keyOf(hovered)] || 0}</b>곳</> : sido ? "시군구를 눌러 공장 목록을 보세요" : "지역을 눌러 들어가 보세요"}
      </div>}
    </div>
  )
}
