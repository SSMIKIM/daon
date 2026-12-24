"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { type MapData, type MapRegion, loadMap, sidoName } from "@/lib/factory-meta"

/**
 * 지도로 찾기
 * - sido 가 없으면 전국 시도 지도, 있으면 그 시도의 시군구 지도
 * - 마우스를 올리면 그 지역만 색이 바뀌고, 누르면 onPick 으로 알려줌 (다음 지도로)
 * - 지도 앱처럼 오른쪽 아래 +/− 버튼과 축척(예: 10km)으로 확대·축소, 확대하면 끌어서 이동
 *   (트랙패드 오므리기·Ctrl+스크롤·두 손가락으로도 확대·축소. 그냥 스크롤은 페이지가 내려가요)
 * - counts: 지역 이름 → 등록된 공장 수 (공장이 있는 곳은 조금 더 진하게)
 */
const MAX_K = 6
const STEPS = [100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000] // 축척 눈금 (m)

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
  /** 전국 지도 오른쪽 위 '해외 공장' 상자 (공장 수, 눌렀을 때) */
  overseas?: { count: number; onClick: () => void }
  onPick: (region: MapRegion) => void
  /** 시도 지도 왼쪽 위 '전국으로 찾기' 버튼 */
  onAll?: () => void
}) {
  const [map, setMap] = useState<MapData | null>(null)
  const [err, setErr] = useState("")
  const [hover, setHover] = useState<string | null>(null)
  // 확대 상태: k 배율, (tx, ty) 이동 (지도 단위)
  const [view, setView] = useState({ k: 1, tx: 0, ty: 0 })
  const svgRef = useRef<SVGSVGElement>(null)
  const [px, setPx] = useState(1) // 화면 1px 당 지도 단위의 역수 (지도 단위 → 화면 px 배율)
  const drag = useRef<{ id: number; x: number; y: number; tx: number; ty: number; moved: boolean } | null>(null)
  const pts = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ d: number; k: number } | null>(null)
  const justDragged = useRef(false)

  useEffect(() => {
    setMap(null); setErr(""); setHover(null); setView({ k: 1, tx: 0, ty: 0 })
    loadMap(sido || "kr").then(setMap).catch((e) => setErr((e as Error).message))
  }, [sido])

  // 지도 칸 크기 → 화면 배율 (축척 막대 길이 계산용)
  useEffect(() => {
    const el = svgRef.current
    if (!el || !map) return
    const fit = () => { const r = el.getBoundingClientRect(); setPx(Math.min(r.width / map.w, r.height / map.h) || 1) }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [map])

  const clamp = useCallback((k: number, tx: number, ty: number) => {
    if (!map) return { k, tx, ty }
    const kk = Math.min(MAX_K, Math.max(1, k))
    return { k: kk, tx: Math.min(0, Math.max(map.w * (1 - kk), tx)), ty: Math.min(0, Math.max(map.h * (1 - kk), ty)) }
  }, [map])

  /** (cx, cy) 지도 지점을 기준으로 배율 바꾸기 */
  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    setView((v) => {
      if (!map) return v
      const x = cx ?? map.w / 2 // 기본: 화면 가운데
      const y = cy ?? map.h / 2
      const k2 = Math.min(MAX_K, Math.max(1, v.k * factor))
      const tx = x - (x - v.tx) * (k2 / v.k)
      const ty = y - (y - v.ty) * (k2 / v.k)
      return clamp(k2, tx, ty)
    })
  }, [map, clamp])

  // 화면 좌표 → 지도 좌표
  const toMap = (clientX: number, clientY: number) => {
    const el = svgRef.current
    if (!el || !map) return { x: 0, y: 0 }
    const r = el.getBoundingClientRect()
    const s = Math.min(r.width / map.w, r.height / map.h)
    const ox = r.left + (r.width - map.w * s) / 2, oy = r.top + (r.height - map.h * s) / 2
    return { x: (clientX - ox) / s, y: (clientY - oy) / s }
  }

  // 트랙패드 오므리기 / Ctrl+스크롤 → 확대·축소 (그냥 스크롤은 페이지 스크롤)
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const p = toMap(e.clientX, e.clientY)
      zoomAt(Math.exp(-e.deltaY * 0.01), p.x, p.y)
    }
    el.addEventListener("wheel", onWheel, { passive: false })
    return () => el.removeEventListener("wheel", onWheel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, zoomAt])

  // 끌어서 이동 + 두 손가락 확대
  const onPointerDown = (e: React.PointerEvent) => {
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pts.current.size === 2) {
      const [a, b] = [...pts.current.values()]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), k: view.k }
      drag.current = null
      return
    }
    if (view.k > 1) drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && pts.current.size === 2) {
      const [a, b] = [...pts.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const mid = toMap((a.x + b.x) / 2, (a.y + b.y) / 2)
      const target = pinch.current.k * (d / pinch.current.d)
      setView((v) => {
        const k2 = Math.min(MAX_K, Math.max(1, target))
        return clamp(k2, mid.x - (mid.x - v.tx) * (k2 / v.k), mid.y - (mid.y - v.ty) * (k2 / v.k))
      })
      justDragged.current = true
      return
    }
    const g = drag.current
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 5) return
    if (!g.moved) { g.moved = true; (e.currentTarget as Element).setPointerCapture?.(e.pointerId) }
    setView((v) => clamp(v.k, g.tx + dx / px, g.ty + dy / px))
  }
  const onPointerUp = (e: React.PointerEvent) => {
    pts.current.delete(e.pointerId)
    if (pts.current.size < 2) pinch.current = null
    if (drag.current?.moved) { justDragged.current = true; setTimeout(() => (justDragged.current = false), 0) }
    else if (!pinch.current && pts.current.size === 0) setTimeout(() => (justDragged.current = false), 0)
    if (drag.current?.id === e.pointerId) drag.current = null
  }
  const pick = (r: MapRegion) => { if (justDragged.current) return; onPick(r) }

  if (err) return <p className="py-20 text-center text-sm text-neutral-500">{err}</p>
  if (!map) return <div className="aspect-square w-full animate-pulse rounded-2xl bg-neutral-100" />

  const keyOf = (r: MapRegion) => r.name
  const max = Math.max(1, ...Object.values(counts))
  const fillOf = (r: MapRegion) => {
    const k = keyOf(r)
    if (hover === r.code) return "#396fb7"
    if (selected && r.name === selected) return "#2f5f9f"
    const n = counts[k] || 0
    if (!n) return "#e4e8ef"
    const t = 0.35 + 0.65 * (n / max)
    return `rgba(47, 143, 131, ${t.toFixed(2)})`
  }
  const hovered = map.regions.find((r) => r.code === hover)
  const fontSize = sido ? (map.regions.length > 20 ? 11 : 13) : 13
  const { k, tx, ty } = view
  const main = map.regions.filter((r) => !r.inset)
  const inset = map.regions.filter((r) => r.inset)

  // 축척: 화면 90px 안에 들어가는 가장 큰 눈금
  const mpu = map.mpu || 0
  const mPerPx = mpu / (k * px)
  const step = mpu ? [...STEPS].reverse().find((m) => m / mPerPx <= 90) || STEPS[0] : 0
  const barPx = step ? step / mPerPx : 0
  const stepLabel = step >= 1000 ? `${step / 1000}km` : `${step}m`

  const label = (r: MapRegion, fs: number, scale: number) => {
    const n = counts[keyOf(r)] || 0
    const on = hover === r.code || r.name === selected
    return (
      <g key={`t-${r.code}`} pointerEvents="none">
        <text x={r.cx} y={r.cy} textAnchor="middle" dominantBaseline="middle" fontSize={fs / scale} fontWeight={700}
          fill={on ? "#ffffff" : n ? "#0f2f2b" : "#3f3f46"} stroke={on ? "#1e3a66" : "#ffffff"} strokeWidth={3 / scale} paintOrder="stroke">
          {r.name}
        </text>
        {n > 0 && (
          <text x={r.cx} y={r.cy + (fs + 2) / scale} textAnchor="middle" dominantBaseline="middle" fontSize={(fs - 2) / scale} fontWeight={700}
            fill="#0f5e55" stroke="#ffffff" strokeWidth={3 / scale} paintOrder="stroke">
            {n}곳
          </text>
        )}
      </g>
    )
  }

  // 전국 지도 오른쪽 위 '해외 공장' 상자 (울릉군 상자와 같은 모양)
  const OB = { x: map.w - 148, y: 14, w: 134, h: 124 }
  const ovOn = hover === "__overseas"

  return (
    <div className="relative aspect-square w-full">
      <svg ref={svgRef} viewBox={`0 0 ${map.w} ${map.h}`} preserveAspectRatio="xMidYMid meet"
        className={`h-full w-full select-none ${k > 1 ? "cursor-grab active:cursor-grabbing" : ""}`}
        style={{ touchAction: k > 1 ? "none" : "pan-x pan-y" }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        role="img" aria-label={sido ? `${sidoName(sido)} 시군구 지도` : "전국 시도 지도"}>
        <g transform={`translate(${tx} ${ty}) scale(${k})`}>
          {main.map((r) => (
            <path key={r.code} d={r.d} fill={fillOf(r)} stroke="#ffffff" strokeWidth={sido ? 1.2 : 1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round"
              className="cursor-pointer transition-[fill] duration-150"
              onMouseEnter={() => setHover(r.code)} onMouseLeave={() => setHover((h) => (h === r.code ? null : h))} onClick={() => pick(r)}>
              <title>{r.full || r.name}</title>
            </path>
          ))}
          {/* 동 경계 가는 선 (지도를 더 자세하게) */}
          {map.lines && <path d={map.lines} fill="none" stroke="#ffffff" strokeWidth={0.7} vectorEffect="non-scaling-stroke" opacity={0.75} pointerEvents="none" />}
          {/* 시군구 경계는 굵은 흰 선으로 한 번 더 */}
          {map.lines && main.map((r) => <path key={`o-${r.code}`} d={r.d} fill="none" stroke="#ffffff" strokeWidth={2.4} vectorEffect="non-scaling-stroke" strokeLinejoin="round" pointerEvents="none" />)}
          {main.map((r) => label(r, fontSize, k))}
        </g>

        {/* 섬 지역 상자 (울릉군·옹진군): 확대와 상관없이 그대로 */}
        {map.box && (
          <rect x={map.box.x} y={map.box.y} width={map.box.w} height={map.box.h} rx={10} fill="#f5f6f8" stroke="#d4d4d8" />
        )}
        {inset.map((r) => (
          <path key={r.code} d={r.d} fill={fillOf(r)} stroke="#ffffff" strokeWidth={1.2} strokeLinejoin="round" pointerEvents="none" />
        ))}
        {map.box && inset.map((r) => (
          <rect key={`b-${r.code}`} x={map.box!.x} y={map.box!.y} width={map.box!.w} height={map.box!.h} rx={10} fill="transparent" className="cursor-pointer"
            onMouseEnter={() => setHover(r.code)} onMouseLeave={() => setHover(null)} onClick={() => pick(r)} />
        ))}
        {inset.map((r) => label(r, fontSize, 1))}

        {/* 전국 지도: 오른쪽 위 '해외 공장' 상자 */}
        {!sido && overseas && (
          <g className="cursor-pointer" onClick={overseas.onClick} onMouseEnter={() => setHover("__overseas")} onMouseLeave={() => setHover(null)}>
            <rect x={OB.x} y={OB.y} width={OB.w} height={OB.h} rx={10} fill="#f5f6f8" stroke={ovOn ? "#396fb7" : "#d4d4d8"} strokeWidth={ovOn ? 2 : 1} />
            {/* 지구본 모양 */}
            <g transform={`translate(${OB.x + OB.w / 2} ${OB.y + 50})`} pointerEvents="none">
              <circle r={32} fill={ovOn ? "#396fb7" : overseas.count ? "rgba(47, 143, 131, 0.55)" : "#e4e8ef"} stroke="#ffffff" strokeWidth={1.5} />
              <ellipse rx={13} ry={32} fill="none" stroke="#ffffff" strokeWidth={1.3} />
              <path d="M-32 0H32M-28 -15H28M-28 15H28M0 -32V32" fill="none" stroke="#ffffff" strokeWidth={1.3} />
            </g>
            <text x={OB.x + OB.w / 2} y={OB.y + OB.h - 22} textAnchor="middle" fontSize={13} fontWeight={700} fill={ovOn ? "#396fb7" : "#27272a"} pointerEvents="none">해외 공장</text>
            <text x={OB.x + OB.w / 2} y={OB.y + OB.h - 7} textAnchor="middle" fontSize={11} fontWeight={700} fill="#0f5e55" pointerEvents="none">{overseas.count}곳</text>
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
      {/* 지금 가리키는 지역 */}
      {(!(sido && onAll) || hovered) && (
        <div className={`pointer-events-none absolute top-3 rounded-full ${sido && onAll ? "right-3" : "left-3"} border border-neutral-200 bg-white/90 px-3 py-1.5 text-xs text-neutral-700 shadow-sm backdrop-blur`}>
          {ovOn ? <>해외 · 공장 <b className="text-[#2f8f83]">{overseas?.count || 0}</b>곳</> : hovered ? <>{hovered.full || hovered.name} · 공장 <b className="text-[#2f8f83]">{counts[keyOf(hovered)] || 0}</b>곳</> : sido ? "시군구를 눌러 공장 목록을 보세요" : "지역을 눌러 들어가 보세요"}
        </div>
      )}

      {/* 오른쪽 아래: 축척 + 확대·축소 (지도 앱처럼) */}
      <div className="absolute bottom-2 right-2 flex items-end gap-2">
        {barPx > 0 && (
          <div className="pointer-events-none mb-1 flex flex-col items-end rounded-md bg-white/85 px-1.5 pb-1 pt-0.5 backdrop-blur" aria-label={`축척 ${stepLabel}`}>
            <span className="text-[11px] font-semibold text-neutral-700">{stepLabel}</span>
            <span className="block h-1.5 border-x-2 border-b-2 border-neutral-700" style={{ width: barPx }} />
          </div>
        )}
        <div className="flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white shadow-sm">
          <button type="button" onClick={() => zoomAt(1.6)} disabled={k >= MAX_K} aria-label="확대" className="flex h-9 w-9 items-center justify-center text-lg font-semibold text-neutral-700 hover:bg-neutral-50 disabled:text-neutral-300">+</button>
          <span className="h-px bg-neutral-200" />
          <button type="button" onClick={() => zoomAt(1 / 1.6)} disabled={k <= 1} aria-label="축소" className="flex h-9 w-9 items-center justify-center text-lg font-semibold text-neutral-700 hover:bg-neutral-50 disabled:text-neutral-300">−</button>
          {k > 1 && (
            <>
              <span className="h-px bg-neutral-200" />
              <button type="button" onClick={() => setView({ k: 1, tx: 0, ty: 0 })} aria-label="처음 크기로" title="처음 크기로" className="flex h-9 w-9 items-center justify-center text-neutral-600 hover:bg-neutral-50">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
