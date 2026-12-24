"use client"

import type React from "react"
import { SiteTabBar, SiteTopBar } from "@/components/site-nav"

function goBack() {
  try {
    if (document.referrer && new URL(document.referrer).origin === window.location.origin && window.history.length > 1) { window.history.back(); return }
  } catch {}
  const n = new URLSearchParams(window.location.search).get("next")
  window.location.href = n && n.startsWith("/") && !n.startsWith("//") ? n : "/factory"
}

/** 로그인·회원가입 페이지 공통 틀 */
export function FactoryShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f5f6f8] text-neutral-900">
      <SiteTopBar current="factory" />
      <div className="mx-auto max-w-lg px-4 py-6 md:py-10">
        {/* 왼쪽 위 되돌아가기: 이 사이트에서 왔으면 이전 화면, 아니면 봉제 공장 첫 화면 */}
        <button type="button" onClick={goBack}
          className="mb-6 flex items-center gap-1 rounded-full border border-neutral-200 bg-white py-2 pl-2.5 pr-3.5 text-sm font-semibold text-neutral-800 shadow-sm hover:bg-neutral-50">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          뒤로가기
        </button>
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {children}
      </div>
      <SiteTabBar current="factory" />
    </main>
  )
}

export const inputCls =
  "mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-sm text-neutral-900 outline-none focus:border-[#396fb7] focus:ring-2 focus:ring-[#396fb7]/20"
