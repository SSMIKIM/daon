"use client"

import { useEffect, useRef, useState } from "react"

/**
 * 화면 크기 미리보기 (확인용 페이지 — 홈페이지 메뉴에는 없어요)
 * 주소: /preview  또는 /preview?path=/factory
 * 모바일·태블릿·웹 버튼을 누르면 그 크기로 페이지를 보여줘요.
 */
const DEVICES = [
  { key: "mobile", label: "모바일", w: 390, h: 844, icon: "📱" },
  { key: "tablet", label: "태블릿", w: 820, h: 1180, icon: "📲" },
  { key: "web", label: "웹", w: 1440, h: 900, icon: "🖥️" },
] as const

const PAGES = [
  { label: "봉제 공장", path: "/factory" },
  { label: "홈", path: "/" },
  { label: "회원가입", path: "/factory/signup" },
  { label: "관리자", path: "/msg" },
]

export default function PreviewPage() {
  const [dev, setDev] = useState<(typeof DEVICES)[number]>(DEVICES[0])
  const [path, setPath] = useState("/factory")
  const [input, setInput] = useState("/factory")
  const [land, setLand] = useState(false) // 가로로 돌리기
  const [scale, setScale] = useState(1)
  const boxRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("path")
    if (p && p.startsWith("/")) { setPath(p); setInput(p) }
  }, [])

  const w = land ? dev.h : dev.w
  const h = land ? dev.w : dev.h

  // 화면보다 크면 줄여서 보여줌
  useEffect(() => {
    const fit = () => {
      const el = boxRef.current
      if (!el) return
      const s = Math.min(1, (el.clientWidth - 32) / w, (window.innerHeight - 170) / h)
      setScale(Math.max(0.2, s))
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [w, h])

  const open = (p: string) => { const v = p.startsWith("/") ? p : `/${p}`; setPath(v); setInput(v) }

  return (
    <main className="flex min-h-screen flex-col bg-[#0e0e10] text-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="mr-2 text-sm font-bold text-neutral-300">화면 크기 확인</span>
        <div className="flex gap-1 rounded-xl bg-[#1c1c1e] p-1">
          {DEVICES.map((d) => (
            <button key={d.key} onClick={() => setDev(d)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${dev.key === d.key ? "bg-[#396fb7] text-white" : "text-neutral-400 hover:text-white"}`}>
              {d.icon} {d.label}
            </button>
          ))}
        </div>
        {dev.key !== "web" && (
          <button onClick={() => setLand((v) => !v)} className="rounded-lg bg-[#1c1c1e] px-3 py-2 text-xs text-neutral-300 hover:bg-[#2a2a2a]">
            {land ? "세로로" : "가로로"} 돌리기
          </button>
        )}
        <span className="text-xs text-neutral-500">{w} × {h}{scale < 1 ? ` (화면에 맞춰 ${Math.round(scale * 100)}%로 보는 중)` : ""}</span>
        <div className="ml-auto flex items-center gap-1">
          {PAGES.map((p) => (
            <button key={p.path} onClick={() => open(p.path)} className={`rounded-lg px-2.5 py-1.5 text-xs ${path === p.path ? "bg-[#2a2a2a] text-white" : "text-neutral-400 hover:text-white"}`}>{p.label}</button>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); open(input) }} className="flex">
            <input value={input} onChange={(e) => setInput(e.target.value)} className="w-40 rounded-l-lg bg-[#1c1c1e] px-2 py-1.5 text-xs outline-none" aria-label="열 주소" />
            <button className="rounded-r-lg bg-[#2a2a2a] px-2 text-xs">열기</button>
          </form>
          <button onClick={() => frameRef.current?.contentWindow?.location.reload()} className="rounded-lg px-2 py-1.5 text-xs text-neutral-400 hover:text-white" title="새로고침">↻</button>
        </div>
      </div>

      <div ref={boxRef} className="flex flex-1 justify-center overflow-hidden p-4">
        <div style={{ width: w * scale, height: h * scale }} className="shrink-0">
          <div
            style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }}
            className={`overflow-hidden bg-black shadow-2xl ring-1 ring-white/15 ${dev.key === "web" ? "rounded-lg" : "rounded-[28px] ring-4 ring-[#2a2a2a]"}`}
          >
            <iframe ref={frameRef} key={path} src={path} title="미리보기" className="h-full w-full border-0" />
          </div>
        </div>
      </div>
    </main>
  )
}
