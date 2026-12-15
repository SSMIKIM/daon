import type { Metadata } from "next"
import type React from "react"

// 화면 크기 확인용 (메뉴에 없고, 검색에도 안 나오게)
export const metadata: Metadata = {
  title: "화면 크기 미리보기",
  robots: { index: false, follow: false },
}

export default function PreviewLayout({ children }: { children: React.ReactNode }) {
  return children
}
