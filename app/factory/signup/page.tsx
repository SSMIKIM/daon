"use client"

import { useState } from "react"
import { FactoryShell, inputCls } from "@/components/factory-shell"
import { signUp } from "@/lib/supabase"
import { TERMS } from "@/lib/terms"

type Agree = Record<(typeof TERMS)[number]["key"], boolean>

export default function SignupPage() {
  const [f, setF] = useState({ email: "", pw: "", pw2: "", name: "", p1: "010", p2: "", p3: "", company: "" })
  const [agree, setAgree] = useState<Agree>({ service: false, privacy: false, marketing: false })
  const [open, setOpen] = useState<string | null>(null)
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState("")
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }))
  const all = TERMS.every((t) => agree[t.key])
  const toggleAll = () => setAgree(Object.fromEntries(TERMS.map((t) => [t.key, !all])) as Agree)
  const digits = (v: string, n: number) => v.replace(/\D/g, "").slice(0, n)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("")
    if (f.pw.length < 8) return setErr("비밀번호는 8자 이상으로 정해 주세요.")
    if (f.pw !== f.pw2) return setErr("비밀번호 확인이 서로 달라요.")
    if (f.p2.length < 3 || f.p3.length < 4) return setErr("핸드폰 번호를 확인해 주세요.")
    const missing = TERMS.find((t) => t.required && !agree[t.key])
    if (missing) return setErr(`필수 약관(${missing.title.replace(/에 동의합니다\.?/, "")})에 동의해 주세요.`)
    setBusy(true)
    try {
      const r = await signUp(f.email.trim(), f.pw, {
        name: f.name.trim(), company: f.company.trim(), phone: `${f.p1}-${f.p2}-${f.p3}`, marketing: agree.marketing,
      })
      if (r.needsConfirm) setSent(f.email.trim())
      else window.location.href = "/factory"
    } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  if (sent) {
    return (
      <FactoryShell title="메일을 확인해 주세요">
        <div className="mt-8 rounded-2xl bg-white border border-neutral-200 shadow-sm p-6 text-sm leading-relaxed text-neutral-700">
          <p><b className="text-neutral-900">{sent}</b>로 가입 확인 메일을 보냈어요.</p>
          <p className="mt-2">메일의 링크를 누르면 가입이 끝나고 공장 연락처를 볼 수 있는 <b className="text-neutral-900">토큰 1개</b>가 들어와요.</p>
          <p className="mt-2 text-neutral-500">메일이 안 보이면 스팸함도 확인해 주세요.</p>
          <a href="/factory/login" className="mt-6 block rounded-lg bg-[#396fb7] py-3 text-center font-semibold text-white">로그인하러 가기</a>
        </div>
      </FactoryShell>
    )
  }

  return (
    <FactoryShell title="회원가입">
      <p className="mt-2 text-sm text-neutral-500">가입하면 공장 연락처를 볼 수 있는 <b className="text-neutral-800">토큰 1개</b>를 드려요.</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block text-sm text-neutral-700"><Req />이메일 (아이디)
          <input type="email" required autoComplete="username" value={f.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
          <span className="mt-1 block text-xs text-neutral-500">가입 확인 메일이 이 주소로 가요</span>
        </label>
        <label className="block text-sm text-neutral-700"><Req />비밀번호
          <input type="password" required autoComplete="new-password" placeholder="8자 이상" value={f.pw} onChange={(e) => set("pw", e.target.value)} className={inputCls} />
        </label>
        <label className="block text-sm text-neutral-700"><Req />비밀번호 확인
          <input type="password" required autoComplete="new-password" value={f.pw2} onChange={(e) => set("pw2", e.target.value)} className={inputCls} />
          {f.pw2 && f.pw !== f.pw2 && <span className="mt-1 block text-xs text-red-500">비밀번호가 서로 달라요</span>}
        </label>
        <label className="block text-sm text-neutral-700"><Req />이름
          <input required autoComplete="name" value={f.name} onChange={(e) => set("name", e.target.value)} className={inputCls} />
        </label>
        <div className="text-sm text-neutral-700"><Req />핸드폰 번호
          <div className="mt-1 flex items-center gap-2">
            <select value={f.p1} onChange={(e) => set("p1", e.target.value)} className={`${inputCls} !mt-0 w-24`} aria-label="앞자리">
              {["010", "011", "016", "017", "018", "019"].map((v) => <option key={v}>{v}</option>)}
            </select>
            <span className="text-neutral-500">-</span>
            <input required inputMode="numeric" aria-label="가운데 자리" value={f.p2} onChange={(e) => set("p2", digits(e.target.value, 4))} className={`${inputCls} !mt-0`} />
            <span className="text-neutral-500">-</span>
            <input required inputMode="numeric" aria-label="끝자리" value={f.p3} onChange={(e) => set("p3", digits(e.target.value, 4))} className={`${inputCls} !mt-0`} />
          </div>
        </div>
        <label className="block text-sm text-neutral-700">회사명 <span className="text-neutral-500">(선택)</span>
          <input autoComplete="organization" value={f.company} onChange={(e) => set("company", e.target.value)} className={inputCls} />
        </label>

        {/* 약관 */}
        <div className="!mt-8 overflow-hidden rounded-2xl bg-white border border-neutral-200 shadow-sm">
          <label className="flex cursor-pointer items-center gap-3 border-b border-neutral-200 px-4 py-4 font-semibold">
            <input type="checkbox" checked={all} onChange={toggleAll} className="h-5 w-5 accent-[#396fb7]" />
            약관 전체 동의
          </label>
          {TERMS.map((t) => (
            <div key={t.key} className="border-b border-neutral-100 last:border-0">
              <div className="flex items-center gap-3 px-4 py-3">
                <label className="flex flex-1 cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" checked={agree[t.key]} onChange={(e) => setAgree((a) => ({ ...a, [t.key]: e.target.checked }))} className="h-4 w-4 accent-[#396fb7]" />
                  <span>{t.title} <span className={t.required ? "text-[#396fb7]" : "text-neutral-500"}>({t.required ? "필수" : "선택"})</span></span>
                </label>
                <button type="button" onClick={() => setOpen(open === t.key ? null : t.key)} className="shrink-0 text-xs text-neutral-500 underline-offset-2 hover:underline">
                  {open === t.key ? "접기" : "보기"}
                </button>
              </div>
              {open === t.key && (
                <pre className="mx-4 mb-4 max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg bg-neutral-50 p-4 font-sans text-xs leading-relaxed text-neutral-500">{t.body}</pre>
              )}
            </div>
          ))}
        </div>

        {err && <p className="text-sm text-red-500">{err}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-[#396fb7] py-3.5 font-semibold text-white hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "가입하는 중…" : "회원가입"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        이미 회원이에요? <a href="/factory/login" className="font-semibold text-[#396fb7]">로그인</a>
      </p>
    </FactoryShell>
  )
}

function Req() {
  return <span className="mr-1 text-[#396fb7]">※</span>
}
