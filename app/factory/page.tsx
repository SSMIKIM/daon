"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  type Factory,
  type FactoryContact,
  type Profile,
  type TokenRequest,
  fetchFactories,
  fetchMyContacts,
  fetchMyRequests,
  getMyProfile,
  getSession,
  requestTokens,
  sessionFromUrl,
  signIn,
  signOut,
  signUp,
  unlockContact,
} from "@/lib/supabase"

const field = "mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-[#396fb7]"

export default function FactoryPage() {
  const [factories, setFactories] = useState<Factory[]>([])
  const [loading, setLoading] = useState(true)
  const [me, setMe] = useState<Profile | null>(null)
  const [contacts, setContacts] = useState<Record<number, FactoryContact>>({})
  const [region, setRegion] = useState("")
  const [q, setQ] = useState("")
  const [authOpen, setAuthOpen] = useState<null | "login" | "signup">(null)
  const [reqOpen, setReqOpen] = useState(false)
  const [toast, setToast] = useState("")
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 3000) }

  const loadMe = useCallback(async () => {
    if (!getSession()) { setMe(null); setContacts({}); return }
    try {
      const [p, cs] = await Promise.all([getMyProfile(), fetchMyContacts()])
      setMe(p)
      setContacts(Object.fromEntries(cs.map((c) => [c.factory_id, c])))
    } catch (e) {
      // 로그인 만료 등
      signOut(); setMe(null); setContacts({}); say((e as Error).message)
    }
  }, [])

  useEffect(() => {
    if (sessionFromUrl()) say("메일 확인이 끝났어요. 토큰 1개를 드렸어요")
    fetchFactories().then(setFactories).catch((e) => say((e as Error).message)).finally(() => setLoading(false))
    loadMe()
  }, [loadMe])

  const regions = useMemo(() => [...new Set(factories.map((f) => f.region).filter(Boolean))].sort(), [factories])
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return factories.filter((f) => (!region || f.region === region) && (!k || [f.name, f.items, f.machines, f.description, f.region].join(" ").toLowerCase().includes(k)))
  }, [factories, region, q])

  const open = async (f: Factory) => {
    if (!me) { setAuthOpen("login"); return }
    if (contacts[f.id]) return
    if (me.tokens < 1) { say("토큰이 없어요. 토큰을 요청해 주세요."); setReqOpen(true); return }
    if (!confirm(`토큰 1개를 사용해 '${f.name}' 연락처를 볼까요?\n남은 토큰: ${me.tokens}개 → ${me.tokens - 1}개\n한 번 연 연락처는 계속 볼 수 있어요.`)) return
    try {
      const c = await unlockContact(f.id)
      setContacts((x) => ({ ...x, [f.id]: c || { factory_id: f.id, manager: "", phone: "", email: "", address: "" } }))
      setMe((m) => (m ? { ...m, tokens: m.tokens - 1 } : m))
      loadMe()
    } catch (e) {
      say((e as Error).message)
      if (/토큰이 부족/.test((e as Error).message)) setReqOpen(true)
    }
  }

  return (
    <main className="min-h-screen bg-black text-white">
      {/* 상단 */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-black/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <a href="/" className="shrink-0"><img src="/logo.png" alt="daOn sewing system" className="h-9 w-auto" /></a>
          <span className="hidden text-sm text-neutral-400 sm:inline">봉제 공장</span>
          <div className="ml-auto flex items-center gap-2 text-sm">
            {me ? (
              <>
                <span className="hidden text-neutral-300 md:inline">{me.name || me.email}</span>
                <button onClick={() => setReqOpen(true)} className="rounded-full bg-[#2a2a2a] px-3 py-1.5 hover:bg-[#333]">
                  토큰 <b className="text-[#6fa0e8]">{me.tokens}</b>개
                </button>
                <button onClick={() => { signOut(); loadMe(); say("로그아웃했어요") }} className="rounded-full px-3 py-1.5 text-neutral-400 hover:bg-[#222]">로그아웃</button>
              </>
            ) : (
              <>
                <button onClick={() => setAuthOpen("login")} className="rounded-full px-3 py-1.5 text-neutral-300 hover:bg-[#222]">로그인</button>
                <button onClick={() => setAuthOpen("signup")} className="rounded-full bg-[#396fb7] px-4 py-1.5 font-semibold hover:bg-[#2f5f9f]">회원가입</button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 소개 */}
      <section className="mx-auto max-w-6xl px-4 pb-6 pt-10 md:pt-14">
        <h1 className="text-3xl font-bold md:text-4xl">봉제 공장 찾기</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-400 md:text-base">
          다온쏘잉시스템이 확인한 봉제 공장 정보를 볼 수 있어요. 공장 연락처는 토큰 1개로 열람할 수 있고,
          {" "}<b className="text-neutral-200">회원가입하면 토큰 1개</b>를 드려요. 더 필요하면 토큰을 요청해 주세요.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <select value={region} onChange={(e) => setRegion(e.target.value)} className="rounded-lg bg-[#1c1c1e] px-3 py-2.5 text-sm outline-none sm:w-44">
            <option value="">전체 지역</option>
            {regions.map((r) => <option key={r}>{r}</option>)}
          </select>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="공장명, 품목, 기계로 검색" className="flex-1 rounded-lg bg-[#1c1c1e] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
        </div>
      </section>

      {/* 목록 */}
      <section className="mx-auto max-w-6xl px-4 pb-20">
        {loading ? <p className="py-16 text-center text-neutral-500">불러오는 중…</p> : list.length === 0 ? (
          <p className="py-16 text-center text-neutral-500">{factories.length ? "검색 결과가 없어요" : "아직 등록된 공장이 없어요"}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((f) => {
              const c = contacts[f.id]
              return (
                <article key={f.id} className="flex flex-col overflow-hidden rounded-2xl bg-[#1c1c1e]">
                  <div className="aspect-[16/10] bg-[#2a2a2a]">
                    {f.img ? <img src={f.img} alt={f.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center"><img src="/logo.png" alt="" className="h-8 opacity-30" /></div>}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold">{f.name}</h2>
                      {f.region && <span className="shrink-0 rounded-full bg-[#2a2a2a] px-2.5 py-0.5 text-xs text-neutral-300">{f.region}</span>}
                    </div>
                    {f.description && <p className="mt-2 text-sm leading-relaxed text-neutral-400">{f.description}</p>}
                    <dl className="mt-3 space-y-1.5 text-sm">
                      {f.items && <Row k="주력 품목" v={f.items} />}
                      {f.machines && <Row k="보유 기계" v={f.machines} />}
                      {f.capacity && <Row k="생산 규모" v={f.capacity} />}
                    </dl>
                    <div className="mt-auto pt-4">
                      {c ? (
                        <dl className="space-y-1.5 rounded-xl bg-[#232325] p-3 text-sm">
                          {c.manager && <Row k="담당자" v={c.manager} />}
                          {c.phone && <Row k="전화" v={<a href={`tel:${c.phone}`} className="text-[#6fa0e8]">{c.phone}</a>} />}
                          {c.email && <Row k="이메일" v={<a href={`mailto:${c.email}`} className="text-[#6fa0e8] break-all">{c.email}</a>} />}
                          {c.address && <Row k="주소" v={c.address} />}
                          {!c.manager && !c.phone && !c.email && !c.address && <p className="text-neutral-500">등록된 연락처가 없어요</p>}
                        </dl>
                      ) : (
                        <button onClick={() => open(f)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#396fb7] py-2.5 text-sm font-semibold hover:bg-[#2f5f9f]">
                          <LockIcon /> {me ? "토큰 1개로 연락처 보기" : "로그인하고 연락처 보기"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {authOpen && <AuthModal mode={authOpen} setMode={setAuthOpen} onDone={(m) => { setAuthOpen(null); loadMe(); say(m) }} />}
      {reqOpen && me && <RequestModal tokens={me.tokens} onClose={() => setReqOpen(false)} say={say} />}
      {toast && <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black shadow-xl">{toast}</div>}
    </main>
  )
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-16 shrink-0 text-neutral-500">{k}</dt>
      <dd className="min-w-0 text-neutral-200">{v}</dd>
    </div>
  )
}

function LockIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-[#1e1e1e] p-6 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="닫기" className="rounded-full p-1.5 text-neutral-400 hover:bg-[#2a2a2a]">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ───────── 로그인 / 회원가입 ───────── */
function AuthModal({ mode, setMode, onDone }: { mode: "login" | "signup"; setMode: (m: "login" | "signup") => void; onDone: (msg: string) => void }) {
  const [f, setF] = useState({ email: "", pw: "", pw2: "", name: "", company: "", phone: "", agree: false })
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("")
    if (mode === "signup") {
      if (f.pw.length < 8) return setErr("비밀번호는 8자 이상으로 정해 주세요.")
      if (f.pw !== f.pw2) return setErr("비밀번호가 서로 달라요.")
      if (!f.agree) return setErr("개인정보 수집·이용에 동의해 주세요.")
    }
    setBusy(true)
    try {
      if (mode === "login") {
        await signIn(f.email.trim(), f.pw)
        onDone("로그인했어요")
      } else {
        const r = await signUp(f.email.trim(), f.pw, { name: f.name.trim(), company: f.company.trim(), phone: f.phone.trim() })
        if (r.needsConfirm) setSent(true)
        else onDone("가입을 환영해요! 토큰 1개를 드렸어요")
      }
    } catch (x) {
      setErr((x as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <Modal title="메일을 확인해 주세요" onClose={() => setMode("login")}>
        <p className="mt-4 text-sm leading-relaxed text-neutral-300">
          <b>{f.email}</b>로 가입 확인 메일을 보냈어요. 메일의 링크를 누르면 가입이 끝나고 토큰 1개가 들어와요.
          메일이 안 보이면 스팸함도 확인해 주세요.
        </p>
        <button onClick={() => { setSent(false); setMode("login") }} className="mt-6 w-full rounded-lg bg-[#396fb7] py-2.5 text-sm font-semibold">로그인하러 가기</button>
      </Modal>
    )
  }

  return (
    <Modal title={mode === "login" ? "로그인" : "회원가입"} onClose={() => onDone("")}>
      <form onSubmit={submit} className="mt-4">
        {mode === "signup" && (
          <div className="mb-4 rounded-xl bg-[#396fb7]/15 px-4 py-3 text-sm text-[#9cc0f0]">가입하면 공장 연락처를 볼 수 있는 <b>토큰 1개</b>를 드려요.</div>
        )}
        {mode === "signup" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-neutral-400">이름 *<input required value={f.name} onChange={(e) => set("name", e.target.value)} className={field} /></label>
            <label className="text-xs text-neutral-400">회사명<input value={f.company} onChange={(e) => set("company", e.target.value)} className={field} /></label>
            <label className="col-span-2 text-xs text-neutral-400">연락처 *<input required type="tel" placeholder="010-0000-0000" value={f.phone} onChange={(e) => set("phone", e.target.value)} className={field} /></label>
          </div>
        )}
        <label className="mt-3 block text-xs text-neutral-400">이메일 *<input required type="email" autoComplete="username" value={f.email} onChange={(e) => set("email", e.target.value)} className={field} /></label>
        <label className="mt-3 block text-xs text-neutral-400">비밀번호 *<input required type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} value={f.pw} onChange={(e) => set("pw", e.target.value)} className={field} /></label>
        {mode === "signup" && (
          <>
            <label className="mt-3 block text-xs text-neutral-400">비밀번호 확인 *<input required type="password" autoComplete="new-password" value={f.pw2} onChange={(e) => set("pw2", e.target.value)} className={field} /></label>
            <label className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-neutral-400">
              <input type="checkbox" checked={f.agree} onChange={(e) => set("agree", e.target.checked)} className="mt-0.5" />
              <span>(필수) 개인정보 수집·이용에 동의해요. 수집 항목: 이름, 회사명, 연락처, 이메일 / 목적: 회원 관리, 토큰 지급 안내 / 보관: 회원 탈퇴 시까지</span>
            </label>
          </>
        )}
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        <button disabled={busy} className="mt-5 w-full rounded-lg bg-[#396fb7] py-2.5 text-sm font-semibold hover:bg-[#2f5f9f] disabled:opacity-60">
          {busy ? "잠시만요…" : mode === "login" ? "로그인" : "가입하고 토큰 받기"}
        </button>
        <p className="mt-4 text-center text-xs text-neutral-400">
          {mode === "login" ? <>아직 회원이 아니에요? <button type="button" onClick={() => setMode("signup")} className="text-[#6fa0e8]">회원가입</button></>
            : <>이미 회원이에요? <button type="button" onClick={() => setMode("login")} className="text-[#6fa0e8]">로그인</button></>}
        </p>
      </form>
    </Modal>
  )
}

/* ───────── 토큰 요청 ───────── */
function RequestModal({ tokens, onClose, say }: { tokens: number; onClose: () => void; say: (m: string) => void }) {
  const [amount, setAmount] = useState(5)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)
  const [mine, setMine] = useState<TokenRequest[] | null>(null)
  useEffect(() => { fetchMyRequests().then(setMine).catch(() => setMine([])) }, [])
  const pending = mine?.some((r) => r.status === "pending")

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    try { await requestTokens(amount, msg.trim()); say("토큰을 요청했어요. 관리자가 확인하면 들어와요"); onClose() } catch (x) { say((x as Error).message) } finally { setBusy(false) }
  }
  const label = { pending: "확인 중", approved: "지급됨", rejected: "거절됨" } as const

  return (
    <Modal title="토큰" onClose={onClose}>
      <p className="mt-3 text-sm text-neutral-300">지금 가진 토큰: <b className="text-[#6fa0e8]">{tokens}개</b> · 공장 연락처 1곳을 볼 때 1개를 써요.</p>
      {pending ? (
        <p className="mt-4 rounded-xl bg-[#2a2a2a] px-4 py-3 text-sm text-neutral-300">보낸 요청을 관리자가 확인하고 있어요. 처리되면 토큰이 들어와요.</p>
      ) : (
        <form onSubmit={submit} className="mt-4">
          <label className="block text-xs text-neutral-400">필요한 토큰 개수
            <input type="number" min={1} max={100} required value={amount} onChange={(e) => setAmount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))} className={field} />
          </label>
          <label className="mt-3 block text-xs text-neutral-400">관리자에게 남길 말 (선택)
            <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="찾는 공장 종류, 용도 등" className={field} />
          </label>
          <button disabled={busy} className="mt-4 w-full rounded-lg bg-[#396fb7] py-2.5 text-sm font-semibold hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "보내는 중…" : "토큰 요청하기"}</button>
        </form>
      )}
      {mine && mine.length > 0 && (
        <div className="mt-6">
          <h3 className="text-xs text-neutral-500">요청 기록</h3>
          <ul className="mt-2 divide-y divide-[#2a2a2a] text-sm">
            {mine.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span className="text-neutral-400">{new Date(r.created_at).toLocaleDateString("ko-KR")} · {r.amount}개 요청</span>
                <span className={r.status === "approved" ? "text-emerald-400" : r.status === "rejected" ? "text-red-400" : "text-amber-300"}>
                  {label[r.status]}{r.status === "approved" ? ` (${r.granted}개)` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  )
}
