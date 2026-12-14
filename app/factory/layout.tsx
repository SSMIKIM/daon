import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = {
  title: "봉제 공장 찾기 | 다온쏘잉시스템",
  description: "다온쏘잉시스템이 확인한 봉제 공장 정보",
}

export default function FactoryLayout({ children }: { children: React.ReactNode }) {
  return children
}
