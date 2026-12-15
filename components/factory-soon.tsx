"use client"

import { SiteTabBar, SiteTopBar } from "@/components/site-nav"

/** 봉제 공장 페이지 공개 전 안내 */
export function FactorySoon() {
  return (
    <main className="flex min-h-screen flex-col bg-[#f5f6f8] text-neutral-900">
      <SiteTopBar current="factory" />
      <div className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white px-8 py-14 text-center shadow-sm">
          <div className="text-5xl" aria-hidden>🧵</div>
          <h1 className="mt-6 text-2xl font-bold md:text-3xl">준비중입니다</h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-500">
            봉제 공장 찾기 서비스를 준비하고 있어요.<br />조금만 기다려 주세요.
          </p>
          <a href="/" className="mt-8 inline-block rounded-full bg-[#396fb7] px-6 py-3 text-sm font-semibold text-white hover:bg-[#2f5f9f]">
            홈으로 가기
          </a>
        </div>
      </div>
      <SiteTabBar current="factory" />
    </main>
  )
}
