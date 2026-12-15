"use client"

import type React from "react"

/** 로그인·회원가입 페이지 공통 틀 */
export function FactoryShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-black text-white">
      <header className="border-b border-white/10 bg-black/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <a href="/"><img src="/logo.png" alt="daOn sewing system" className="h-9 w-auto" /></a>
          <a href="/factory" className="text-sm text-neutral-400 hover:text-white">봉제 공장</a>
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
  "mt-1 w-full rounded-lg bg-[#1c1c1e] px-3 py-3 text-sm text-white outline-none ring-1 ring-white/5 focus:ring-2 focus:ring-[#396fb7]"
