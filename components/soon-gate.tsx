"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { FactorySoon } from "@/components/factory-soon"

/**
 * 실제 주소에서 봉제 공장이 공개 전일 때:
 * 손님에게는 '준비중', 관리자 기기(관리자 페이지에 한 번 로그인한 기기)에서는 진짜 화면을 보여 줘요.
 */
export function SoonGate({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<boolean | null>(null)
  useEffect(() => {
    let a = false
    try { a = localStorage.getItem("daon_admin") === "1" } catch {}
    setAdmin(a)
  }, [])
  if (admin === null) return <div className="min-h-screen bg-[#f5f6f8]" />
  return admin ? <>{children}</> : <FactorySoon />
}
