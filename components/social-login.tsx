"use client"

import { useEffect, useState } from "react"
import { getSession, oauthErrorFromUrl, sessionFromUrl, signIn, socialLoginUrl, type SocialProvider } from "@/lib/supabase"
import { inputCls } from "@/components/factory-shell"

/* 간편 로그인 버튼 (구글 → 카카오 → 네이버). 처음이면 자동으로 가입돼요. */

// 아직 설정이 안 끝난 곳은 false (버튼은 보이지만 '준비중')
const READY: Record<SocialProvider, boolean> = { google: true, kakao: false, "custom:naver": false }

const BTN: { p: SocialProvider; label: string; cls: string; icon: React.ReactNode }[] = [
  {
    p: "google",
    label: "구글로 계속하기",
    cls: "border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
    icon: (
      <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
    ),
  },
  {
    p: "kakao",
    label: "카카오로 계속하기",
    cls: "bg-[#FEE500] text-[#191919] hover:brightness-95",
    icon: (
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
        <path d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6l-.9 3.4c-.1.3.3.6.6.4l4-2.7c.4 0 .7.1 1.1.1 5 0 9-3.1 9-7s-4-7.2-9-7.2z" />
      </svg>
    ),
  },
  {
    p: "custom:naver",
    label: "네이버로 계속하기",
    cls: "bg-[#03C75A] text-white hover:brightness-95",
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
        <path d="M16.3 12.8 7.4 0H0v24h7.7V11.2L16.6 24H24V0h-7.7z" transform="scale(.78) translate(3.4 3.4)" />
      </svg>
    ),
  },
]

function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/factory"
}

export function SocialLogin() {
  const [next, setNext] = useState("/factory")
  const [err, setErr] = useState("")
  const [showEmail, setShowEmail] = useState(false)
  const [email, setEmail] = useState("")
  const [pw, setPw] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const n = safeNext(new URLSearchParams(window.location.search).get("next"))
    setNext(n)
    // 간편 로그인을 마치고 돌아온 경우: 로그인 정보 저장 후 원래 보던 곳으로
    if (sessionFromUrl() || getSession()) { window.location.replace(n); return }
    const e = oauthErrorFromUrl()
    if (e) setErr(/cancel|denied|access_denied/i.test(e) ? "로그인을 취소했어요." : `로그인하지 못했어요: ${e}`)
  }, [])

  const go = (p: SocialProvider) => {
    if (!READY[p]) { setErr("이 로그인은 곧 열려요. 다른 방법으로 로그인해 주세요."); return }
    window.location.href = socialLoginUrl(p, next)
  }
  const emailLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true)
    try { await signIn(email.trim(), pw); window.location.href = next } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="mt-8">
      <div className="space-y-3">
        {BTN.map((b) => (
          <button key={b.p} type="button" onClick={() => go(b.p)}
            className={`relative flex h-12 w-full items-center justify-center gap-2.5 rounded-xl text-[15px] font-semibold transition ${b.cls} ${READY[b.p] ? "" : "opacity-50"}`}>
            <span className="absolute left-4 flex h-6 w-6 items-center justify-center">{b.icon}</span>
            {b.label}
            {!READY[b.p] && <span className="ml-1 rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-medium">준비중</span>}
          </button>
        ))}
      </div>
      {err && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>}
      <p className="mt-6 text-center text-xs leading-relaxed text-neutral-500">
        처음이면 자동으로 회원가입돼요. 가입하면 <b className="text-neutral-700">토큰 1개</b>를 드려요.<br />
        처음 로그인할 때 약관 동의와 연락처를 한 번만 받아요.
      </p>

      {/* 예전에 이메일로 가입한 회원용 */}
      <div className="mt-8 border-t border-neutral-200 pt-4 text-center">
        <button type="button" onClick={() => setShowEmail((v) => !v)} className="text-xs text-neutral-400 underline-offset-2 hover:underline">
          이메일 계정으로 로그인 {showEmail ? "▲" : "▼"}
        </button>
        {showEmail && (
          <form onSubmit={emailLogin} className="mt-4 space-y-3 text-left">
            <label className="block text-sm text-neutral-700">이메일
              <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
            </label>
            <label className="block text-sm text-neutral-700">비밀번호
              <input type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className={inputCls} />
            </label>
            <button disabled={busy} className="w-full rounded-lg bg-neutral-800 py-2.5 text-sm font-semibold text-white disabled:opacity-60">{busy ? "로그인 중…" : "이메일로 로그인"}</button>
          </form>
        )}
      </div>
    </div>
  )
}
