import type { Metadata } from "next"
import type React from "react"

export const metadata: Metadata = {
  title: "관리자 | 다온쏘잉시스템",
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
