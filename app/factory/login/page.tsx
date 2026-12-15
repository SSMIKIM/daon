"use client"

import { useEffect, useState } from "react"
import { FactoryShell, inputCls } from "@/components/factory-shell"
import { getSession, signIn } from "@/lib/supabase"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [pw, setPw] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [next, setNext] = useState("/factory")

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next") || ""
    // 우리 사이트 안의 주소로만 돌아가게
    if (n.startsWith("/") && !n.startsWith("//")) setNext(n)
    if (getSession()) window.location.replace(n.startsWith("/") && !n.startsWith("//") ? n : "/factory")
  }, [])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true)
    try { await signIn(email.trim(), pw); window.location.href = next } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  return (
    <FactoryShell title="로그인">
      <form onSubmit={submit} className="mt-8 space-y-4">
        <label className="block text-sm text-neutral-700">이메일
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </label>
        <label className="block text-sm text-neutral-700">비밀번호
          <input type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className={inputCls} />
        </label>
        {err && <p className="text-sm text-red-500">{err}</p>}
        <button disabled={busy} className="w-full rounded-lg bg-[#396fb7] py-3 font-semibold text-white hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "로그인 중…" : "로그인"}</button>
      </form>
      <p className="mt-6 text-center text-sm text-neutral-500">
        아직 회원이 아니에요? <a href="/factory/signup" className="font-semibold text-[#396fb7]">회원가입</a>
      </p>
    </FactoryShell>
  )
}
