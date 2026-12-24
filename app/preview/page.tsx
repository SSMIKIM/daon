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
  { label: "홈", path: "/" },
  { label: "봉제 공장", path: "/factory" },
  { label: "로그인", path: "/factory/login" },
  { label: "관리자", path: "/msg" },
  { label: "개인정보처리방침", path: "/privacy" },
  { label: "이용약관", path: "/terms" },
]

export default function PreviewPage() {
  const [dev, setDev] = useState<(typeof DEVICES)[number]>(DEVICES[0])
  const [all, setAll] = useState(true) // 모바일·태블릿·웹 한 번에 보기
  const [allScale, setAllScale] = useState(0.4)
  const [nonce, setNonce] = useState(0)
  const [path, setPath] = useState("/")
  const [input, setInput] = useState("/")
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

  // 한 번에 보기: 세 화면을 같은 비율로 줄여 나란히
  useEffect(() => {
    const fit = () => {
      const el = boxRef.current
      if (!el) return
      const totalW = DEVICES.reduce((a, d) => a + d.w, 0)
      const s = Math.min((el.clientWidth - 32 - 2 * 24) / totalW, (window.innerHeight - 200) / 1180)
      setAllScale(Math.max(0.15, s))
    }
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [all])

  const open = (p: string) => { const v = p.startsWith("/") ? p : `/${p}`; setPath(v); setInput(v) }

  return (
    <main className="flex min-h-screen flex-col bg-[#0e0e10] text-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-4 py-3">
        <span className="mr-2 text-sm font-bold text-neutral-300">화면 크기 확인</span>
        <div className="flex gap-1 rounded-xl bg-[#1c1c1e] p-1">
          <button onClick={() => setAll(true)}
            className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${all ? "bg-[#396fb7] text-white" : "text-neutral-400 hover:text-white"}`}>
            한 번에 보기
          </button>
          {DEVICES.map((d) => (
            <button key={d.key} onClick={() => { setDev(d); setAll(false) }}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${!all && dev.key === d.key ? "bg-[#396fb7] text-white" : "text-neutral-400 hover:text-white"}`}>
              {d.icon} {d.label}
            </button>
          ))}
        </div>
        {!all && dev.key !== "web" && (
          <button onClick={() => setLand((v) => !v)} className="rounded-lg bg-[#1c1c1e] px-3 py-2 text-xs text-neutral-300 hover:bg-[#2a2a2a]">
            {land ? "세로로" : "가로로"} 돌리기
          </button>
        )}
        {!all && <span className="text-xs text-neutral-500">{w} × {h}{scale < 1 ? ` (화면에 맞춰 ${Math.round(scale * 100)}%로 보는 중)` : ""}</span>}
        <div className="ml-auto flex items-center gap-1">
          {PAGES.map((p) => (
            <button key={p.path} onClick={() => open(p.path)} className={`rounded-lg px-2.5 py-1.5 text-xs ${path === p.path ? "bg-[#2a2a2a] text-white" : "text-neutral-400 hover:text-white"}`}>{p.label}</button>
          ))}
          <form onSubmit={(e) => { e.preventDefault(); open(input) }} className="flex">
            <input value={input} onChange={(e) => setInput(e.target.value)} className="w-40 rounded-l-lg bg-[#1c1c1e] px-2 py-1.5 text-xs outline-none" aria-label="열 주소" />
            <button className="rounded-r-lg bg-[#2a2a2a] px-2 text-xs">열기</button>
          </form>
          <button onClick={() => { setNonce((n) => n + 1); frameRef.current?.contentWindow?.location.reload() }} className="rounded-lg px-2 py-1.5 text-xs text-neutral-400 hover:text-white" title="새로고침">↻</button>
        </div>
      </div>

      <div ref={boxRef} className="flex flex-1 justify-center overflow-hidden p-4">
        {all ? (
          <div className="flex items-start gap-6">
            {DEVICES.map((d) => (
              <div key={d.key} className="flex flex-col items-center gap-2">
                <span className="text-xs font-semibold text-neutral-400">{d.label} · {d.w}px</span>
                <div style={{ width: d.w * allScale, height: d.h * allScale }} className="shrink-0">
                  <div style={{ width: d.w, height: d.h, transform: `scale(${allScale})`, transformOrigin: "top left" }}
                    className={`overflow-hidden bg-black shadow-2xl ${d.key === "web" ? "rounded-lg ring-1 ring-white/15" : "rounded-[28px] ring-4 ring-[#2a2a2a]"}`}>
                    <iframe key={`${path}-${nonce}`} src={path} title={`${d.label} 미리보기`} className="h-full w-full border-0" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
        <div style={{ width: w * scale, height: h * scale }} className="shrink-0">
          <div
            style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }}
            className={`overflow-hidden bg-black shadow-2xl ring-1 ring-white/15 ${dev.key === "web" ? "rounded-lg" : "rounded-[28px] ring-4 ring-[#2a2a2a]"}`}
          >
            <iframe ref={frameRef} key={path} src={path} title="미리보기" className="h-full w-full border-0" />
          </div>
        </div>
        )}
      </div>
    </main>
  )
}
