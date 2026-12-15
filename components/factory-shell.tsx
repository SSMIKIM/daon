"use client"

import type React from "react"

/** 로그인·회원가입 페이지 공통 틀 */
export function FactoryShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f5f6f8] text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <a href="/"><img src="/logo.png" alt="daOn sewing system" className="h-9 w-auto" /></a>
          <a href="/factory" className="text-sm text-neutral-500 hover:text-neutral-900">봉제 공장</a>
        </div>
      </header>
      <div className="mx-auto max-w-lg px-4 py-10 md:py-14">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {children}
      </div>
    </main>
  )
}

export const inputCls =
  "mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-sm text-neutral-900 outline-none focus:border-[#396fb7] focus:ring-2 focus:ring-[#396fb7]/20"
