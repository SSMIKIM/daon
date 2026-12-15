"use client"

import type React from "react"
import { SiteTabBar, SiteTopBar } from "@/components/site-nav"

/** 로그인·회원가입 페이지 공통 틀 */
export function FactoryShell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f5f6f8] text-neutral-900">
      <SiteTopBar current="factory" />
      <div className="mx-auto max-w-lg px-4 py-10 md:py-14">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {children}
      </div>
      <SiteTabBar current="factory" />
    </main>
  )
}

export const inputCls =
  "mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-3 text-sm text-neutral-900 outline-none focus:border-[#396fb7] focus:ring-2 focus:ring-[#396fb7]/20"
