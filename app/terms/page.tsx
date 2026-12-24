import type { Metadata } from "next"
import { PolicyPage } from "@/components/policy-page"

export const metadata: Metadata = { title: "이용약관 | 다온쏘잉시스템" }
export default function Terms() {
  return <PolicyPage which="service" title="이용약관" />
}
