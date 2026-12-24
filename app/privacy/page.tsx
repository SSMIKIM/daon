import type { Metadata } from "next"
import { PolicyPage } from "@/components/policy-page"

export const metadata: Metadata = { title: "개인정보 처리방침 | 다온쏘잉시스템" }
export default function Privacy() {
  return <PolicyPage which="privacy" title="개인정보 처리방침" />
}
