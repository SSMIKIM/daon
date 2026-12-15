"use client"

import type React from "react"
import { useEffect, useState } from "react"

/**
 * 메인 홈페이지와 같은 메뉴 (봉제 공장처럼 따로 만든 페이지에서도 한 사이트처럼 보이게)
 * - 웹(901px 이상): 위쪽 고정 메뉴바 (로고 · 메뉴 · 오른쪽 칸)
 * - 모바일·태블릿(900px 이하): 아래쪽 메뉴바 (아이콘)
 */
const MENU = [
  { id: "about", label: "회사 소개", short: "회사소개", href: "/#about" },
  { id: "products", label: "제품 정보", short: "제품 정보", href: "/#products" },
  { id: "auto", label: "자동화 시스템", short: "자동화", href: "/#auto" },
  { id: "info", label: "회사 안내", short: "회사 안내", href: "/#info" },
  { id: "factory", label: "봉제 공장", short: "봉제 공장", href: "/factory" },
] as const

type MenuId = (typeof MENU)[number]["id"]

export function SiteTopBar({ current = "factory", right }: { current?: MenuId; right?: React.ReactNode }) {
  const [p, setP] = useState(0)
  useEffect(() => {
    const f = () => {
      const m = document.documentElement.scrollHeight - window.innerHeight
      setP(m > 0 ? Math.min(100, (window.scrollY / m) * 100) : 0)
    }
    f()
    window.addEventListener("scroll", f, { passive: true })
    window.addEventListener("resize", f)
    return () => { window.removeEventListener("scroll", f); window.removeEventListener("resize", f) }
  }, [])
  return (
    <header className="sticky top-0 z-50 max-[900px]:hidden">
      <div className="border-b border-[#e5e7eb] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-4">
          <a href="/" className="flex shrink-0 items-center"><img src="/logo.png" alt="daOn sewing system" className="h-10 w-auto" /></a>
          <div className="flex items-center gap-8">
            <nav className="flex items-center gap-8" aria-label="주 메뉴">
              {MENU.map((m) => (
                <a key={m.id} href={m.href} aria-current={m.id === current ? "page" : undefined}
                  className={`py-1 text-base font-medium transition-colors duration-300 hover:text-zinc-900 ${m.id === current ? "text-zinc-900" : "text-zinc-500"}`}>
                  {m.label}
                </a>
              ))}
            </nav>
            {right && <div className="flex items-center gap-2 border-l border-zinc-200 pl-6 text-sm">{right}</div>}
          </div>
        </div>
      </div>
      <div className="h-1 w-full bg-zinc-200"><div className="h-full bg-[#4472c4] transition-all duration-300" style={{ width: `${p}%` }} /></div>
    </header>
  )
}

const ICON: Record<MenuId, React.ReactNode> = {
  about: <path className="f" d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />,
  products: (
    <>
      <rect className="f" x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect className="f" x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect className="f" x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect className="f" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  auto: (
    <>
      <path className="f" d="M12 3.5l1.6 2.2 2.7-.6.6 2.7 2.4 1.3-1 2.5 1 2.5-2.4 1.3-.6 2.7-2.7-.6L12 20.5l-1.6-2.2-2.7.6-.6-2.7-2.4-1.3 1-2.5-1-2.5 2.4-1.3.6-2.7 2.7.6z" />
      <circle className="h" cx="12" cy="12" r="3" />
    </>
  ),
  info: (
    <>
      <path className="f" d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21z" /><circle className="h" cx="12" cy="9.5" r="2.5" />
    </>
  ),
  factory: <path className="f" d="M3 20V10.5l5 3v-3l5 3v-3l5 3V4h3v16z" />,
}

export function SiteTabBar({ current = "factory" }: { current?: MenuId }) {
  return (
    <>
      {/* 아래 메뉴바에 가려지지 않게 빈 칸 */}
      <div className="h-[76px] min-[901px]:hidden" aria-hidden />
      <nav aria-label="하단 메뉴"
        className="site-tb fixed inset-x-0 bottom-0 z-50 border-t border-zinc-200/60 bg-white/90 px-2 pt-2 backdrop-blur-xl min-[901px]:hidden"
        style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom))" }}>
        <div className="mx-auto grid max-w-[560px] grid-cols-5">
          {MENU.map((m) => (
            <a key={m.id} href={m.href} aria-current={m.id === current ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center gap-[3px] py-1 text-[10px] font-medium leading-tight no-underline ${m.id === current ? "text-[#396fb7]" : "text-[#1d1d1f]"}`}>
              <svg viewBox="0 0 24 24" className="h-[26px] w-[26px] transition-transform active:scale-90" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
                {ICON[m.id]}
              </svg>
              {m.short}
            </a>
          ))}
        </div>
      </nav>
      <style>{`.site-tb a[aria-current=page] .f{fill:currentColor}.site-tb a[aria-current=page] .h{fill:#fff;stroke:#fff}`}</style>
    </>
  )
}
