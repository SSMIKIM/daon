import type { Metadata } from "next"
import type React from "react"
import { headers } from "next/headers"
import { SoonGate } from "@/components/soon-gate"
import { FloatingContact } from "@/components/floating-contact"

export const metadata: Metadata = {
  title: "봉제 공장 찾기 | 다온쏘잉시스템",
  description: "다온쏘잉시스템이 확인한 봉제 공장 정보",
}

// 실제 주소(daonsewing.com)에서는 공개 전이라 손님에게는 "준비중입니다"만 보여 줌 (관리자 기기는 진짜 화면).
// 미리보기 주소(workers.dev)에서는 계속 실제 화면으로 작업·확인 가능.
// 공개할 때는 아래 OPEN 을 true 로 바꾸면 됨.
const OPEN = false

export default async function FactoryLayout({ children }: { children: React.ReactNode }) {
  const host = (await headers()).get("host") || ""
  const page = !OPEN && /daonsewing\.com$/i.test(host.split(":")[0]) ? <SoonGate>{children}</SoonGate> : children
  return (
    <>
      {page}
      <FloatingContact />
    </>
  )
}
