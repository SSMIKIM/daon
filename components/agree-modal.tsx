"use client"

import { useState } from "react"
import { agreeTerms, type Profile } from "@/lib/supabase"
import { TERMS } from "@/lib/terms"

type Agree = Record<(typeof TERMS)[number]["key"], boolean>
const field = "mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-[15px] outline-none focus:border-[#396fb7] focus:ring-2 focus:ring-[#396fb7]/20"

/** 간편 로그인으로 처음 들어온 회원: 약관 동의 + 이름·휴대전화·회사 (한 번만) */
export function AgreeModal({ me, onDone, onCancel }: { me: Profile; onDone: () => void; onCancel: () => void }) {
  const [name, setName] = useState(me.name || "")
  const [phone, setPhone] = useState(me.phone || "")
  const [company, setCompany] = useState(me.company || "")
  const [agree, setAgree] = useState<Agree>({ service: false, privacy: false, marketing: false })
  const [open, setOpen] = useState<string | null>(null)
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const all = TERMS.every((t) => agree[t.key])

  const fmtPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11)
    return d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("")
    if (!name.trim()) return setErr("이름을 입력해 주세요.")
    if (!company.trim()) return setErr("회사명을 입력해 주세요.")
    if (phone.replace(/\D/g, "").length < 10) return setErr("휴대전화 번호를 확인해 주세요.")
    const miss = TERMS.find((t) => t.required && !agree[t.key])
    if (miss) return setErr(`필수 약관(${miss.title.replace(/에 동의합니다\.?/, "")})에 동의해 주세요.`)
    setBusy(true)
    try { await agreeTerms({ name: name.trim(), company: company.trim(), phone, marketing: agree.marketing }); onDone() }
    catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
      <form onSubmit={submit} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl">
        <h2 className="text-xl font-bold">환영해요! 👋</h2>
        <p className="mt-1 text-sm text-neutral-500">처음 한 번만 확인할게요. 가입이 끝나면 <b className="text-neutral-800">토큰 1개</b>로 공장 연락처 1곳을 볼 수 있어요.</p>

        <div className="mt-5 space-y-3">
          <label className="block text-sm font-medium text-neutral-700">이름 <span className="text-red-500">*</span>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
          </label>
          <label className="block text-sm font-medium text-neutral-700">회사명 <span className="text-red-500">*</span>
            <input value={company} onChange={(e) => setCompany(e.target.value)} autoComplete="organization" className={field} />
          </label>
          <label className="block text-sm font-medium text-neutral-700">휴대전화 <span className="text-red-500">*</span>
            <input value={phone} onChange={(e) => setPhone(fmtPhone(e.target.value))} inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" className={field} />
          </label>
        </div>

        <div className="mt-5 rounded-2xl border border-neutral-200 p-4">
          <label className="flex cursor-pointer items-center gap-2.5 border-b border-neutral-100 pb-3 font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-[#396fb7]" checked={all} onChange={() => setAgree(Object.fromEntries(TERMS.map((t) => [t.key, !all])) as Agree)} />
            전체 동의하기
          </label>
          {TERMS.map((t) => (
            <div key={t.key} className="pt-3">
              <div className="flex items-center gap-2.5">
                <input id={`ag-${t.key}`} type="checkbox" className="h-5 w-5 accent-[#396fb7]" checked={agree[t.key]} onChange={(e) => setAgree((a) => ({ ...a, [t.key]: e.target.checked }))} />
                <label htmlFor={`ag-${t.key}`} className="flex-1 cursor-pointer text-sm">
                  <span className={t.required ? "text-[#396fb7]" : "text-neutral-400"}>[{t.required ? "필수" : "선택"}]</span> {t.title}
                </label>
                <button type="button" onClick={() => setOpen(open === t.key ? null : t.key)} className="text-xs text-neutral-400 hover:text-neutral-600">{open === t.key ? "닫기" : "보기"}</button>
              </div>
              {open === t.key && <pre className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg bg-neutral-50 p-3 font-sans text-xs leading-relaxed text-neutral-600">{t.body}</pre>}
            </div>
          ))}
        </div>

        {err && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="mt-5 h-12 w-full rounded-xl bg-[#396fb7] font-semibold text-white hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "저장 중…" : "동의하고 시작하기"}</button>
        <button type="button" onClick={onCancel} className="mt-2 h-10 w-full rounded-xl text-sm text-neutral-500 hover:bg-neutral-50">다음에 할게요 (로그아웃)</button>
      </form>
    </div>
  )
}
