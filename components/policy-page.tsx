import { SiteTabBar, SiteTopBar } from "@/components/site-nav"
import { COMPANY, TERMS } from "@/lib/terms"

/** 약관·개인정보 처리방침을 누구나 볼 수 있는 페이지 (간편 로그인 심사에 필요) */
export function PolicyPage({ which, title }: { which: "service" | "privacy"; title: string }) {
  const t = TERMS.find((x) => x.key === which)!
  return (
    <main className="min-h-screen bg-[#f5f6f8] text-neutral-900">
      <SiteTopBar current="factory" />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        <p className="mt-2 text-sm text-neutral-500">{COMPANY.name} · 시행일 {COMPANY.effective}</p>
        <pre className="mt-8 whitespace-pre-wrap rounded-2xl border border-neutral-200 bg-white p-6 font-sans text-[15px] leading-relaxed text-neutral-700 md:p-8">{t.body}</pre>
      </div>
      <SiteTabBar current="factory" />
    </main>
  )
}
