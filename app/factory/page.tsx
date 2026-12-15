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
  signOut,
  unlockContact,
} from "@/lib/supabase"
import { CATEGORIES, sidoName } from "@/lib/factory-meta"
import { FactoryMap } from "@/components/factory-map"
import { PhotoSlider } from "@/components/photo-slider"

const field = "mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2.5 text-sm text-white outline-none focus:ring-2 focus:ring-[#396fb7]"

export default function FactoryPage() {
  const [factories, setFactories] = useState<Factory[]>([])
  const [loading, setLoading] = useState(true)
  const [me, setMe] = useState<Profile | null>(null)
  const [contacts, setContacts] = useState<Record<number, FactoryContact>>({})
  // 지금 보고 있는 곳: sido(시도 코드), sgg(시군구 이름), cat(업종) — 주소 ?sido=11&sgg=종로구&cat=직기 와 같이 움직여요
  const [nav, setNav] = useState<{ sido: string; sgg: string; cat: string }>({ sido: "", sgg: "", cat: "" })
  const [q, setQ] = useState("")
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

  // 주소창 ↔ 화면 상태 맞추기 (링크 공유, 뒤로가기 지원)
  useEffect(() => {
    const read = () => {
      const u = new URLSearchParams(window.location.search)
      setNav({ sido: u.get("sido") || "", sgg: u.get("sgg") || "", cat: u.get("cat") || "" })
    }
    read()
    window.addEventListener("popstate", read)
    return () => window.removeEventListener("popstate", read)
  }, [])
  const go = (n: { sido?: string; sgg?: string; cat?: string }) => {
    const next = { sido: n.sido || "", sgg: n.sgg || "", cat: n.cat || "" }
    setNav(next); setQ("")
    const u = new URLSearchParams()
    if (next.sido) u.set("sido", next.sido)
    if (next.sgg) u.set("sgg", next.sgg)
    if (next.cat) u.set("cat", next.cat)
    const qs = u.toString()
    // 화면은 그대로 두고 주소만 바꿈 (지도를 눌러도 위로 올라가지 않게)
    history.pushState(null, "", qs ? `/factory?${qs}` : "/factory")
  }

  const sidoNm = sidoName(nav.sido)
  // 뒤로가기: 시군구 → 시도 지도 → 전국 / 업종 → 첫 화면
  const back = () => (nav.sgg ? go({ sido: nav.sido }) : go({}))
  const showList = !!(nav.sgg || nav.cat)
  // 지도에 표시할 공장 수
  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const f of factories) {
      const k = nav.sido ? (f.sido === sidoNm ? f.sigungu : "") : f.sido
      if (k) c[k] = (c[k] || 0) + 1
    }
    return c
  }, [factories, nav.sido, sidoNm])
  const catCount = (name: string) => factories.filter((f) => f.categories?.includes(name)).length
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return factories.filter((f) =>
      (!nav.sido || f.sido === sidoNm) &&
      (!nav.sgg || f.sigungu === nav.sgg) &&
      (!nav.cat || f.categories?.includes(nav.cat)) &&
      (!k || [f.name, f.items, f.clients, f.career, f.description, f.region, f.sigungu, ...(f.categories || [])].join(" ").toLowerCase().includes(k)),
    )
  }, [factories, nav, sidoNm, q])

  const open = async (f: Factory) => {
    if (!me) { window.location.href = loginHref(); return }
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
                <a href={loginHref()} className="rounded-full px-3 py-1.5 text-neutral-300 hover:bg-[#222]">로그인</a>
                <a href="/factory/signup" className="rounded-full bg-[#396fb7] px-4 py-1.5 font-semibold hover:bg-[#2f5f9f]">회원가입</a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 소개 */}
      <section className="mx-auto max-w-6xl px-4 pb-4 pt-10 md:pt-14">
        <h1 className="text-3xl font-bold md:text-4xl">봉제 공장 찾기</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-neutral-400 md:text-base">
          다온쏘잉시스템이 확인한 봉제 공장을 지역이나 업종으로 찾아보세요. 공장 연락처는 토큰 1개로 열람할 수 있고,
          {" "}<b className="text-neutral-200">회원가입하면 토큰 1개</b>를 드려요.
        </p>
      </section>

      {/* 지도로 찾기 (업종 목록을 볼 때는 숨김) */}
      {!nav.cat && (
        <section className="mx-auto max-w-6xl px-4 pb-8">
          {/* 지도 바로 위 왼쪽: 뒤로가기 + 지금 위치 */}
          {/* 같은 높이 줄: 첫 화면은 제목, 들어가면 뒤로가기 버튼 (높이가 같아 화면이 흔들리지 않음) */}
          {!nav.sido && <div className="flex h-10 items-center"><h2 className="text-xl font-bold">지도로 찾기</h2></div>}
          {nav.sido && (
            <div className="flex h-10 items-center gap-3">
              <button onClick={back} className="flex items-center gap-1.5 rounded-full bg-[#1c1c1e] py-2 pl-3 pr-4 text-sm font-semibold text-white hover:bg-[#2a2a2a]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
                뒤로가기
              </button>
            </div>
          )}
          <div className="mx-auto mt-4 max-w-3xl rounded-2xl bg-[#121214] p-3 md:p-5">
            <FactoryMap
              sido={nav.sido}
              counts={counts}
              selected={nav.sgg}
              onPick={(r) => (nav.sido ? go({ sido: nav.sido, sgg: r.name }) : go({ sido: r.code }))}
            />
          </div>
        </section>
      )}

      {/* 업종으로 찾기 (업종 목록을 볼 때만 숨김 — 지도를 눌러도 화면 길이가 그대로 유지되게) */}
      {!nav.cat && !nav.sgg && (
        <section className="mx-auto max-w-6xl px-4 pb-20">
          <h2 className="text-xl font-bold">업종으로 찾기</h2>
          <div className="mt-4 grid grid-cols-4 gap-3 sm:grid-cols-7">
            {CATEGORIES.map((c) => (
              <button key={c.name} onClick={() => go({ cat: c.name })}
                className="group flex flex-col items-center gap-2 rounded-2xl bg-[#121214] px-2 py-5 transition hover:-translate-y-0.5 hover:bg-[#1c2a40]">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1f1f22] text-3xl transition group-hover:scale-110 group-hover:bg-[#396fb7]/25 md:h-16 md:w-16 md:text-4xl">{c.emoji}</span>
                <span className="text-sm font-semibold">{c.name}</span>
                <span className="text-center text-[11px] leading-tight text-neutral-500">{c.desc}<br /><span className="text-[#9fe3d8]">{catCount(c.name)}곳</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 목록 (시군구 또는 업종을 골랐을 때) */}
      {showList && (
        <section className="mx-auto max-w-6xl px-4 pb-20">
          {nav.cat && (
            <div className="flex items-center gap-3">
              <button onClick={back} className="flex items-center gap-1.5 rounded-full bg-[#1c1c1e] py-2 pl-3 pr-4 text-sm font-semibold text-white hover:bg-[#2a2a2a]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
                뒤로가기
              </button>
            </div>
          )}
          {nav.sgg && <h2 className="text-xl font-bold">{nav.sgg} 봉제 공장</h2>}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              <button onClick={() => go({ sido: nav.sido, sgg: nav.sgg })} className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${!nav.cat ? "bg-[#396fb7] text-white" : "bg-[#1c1c1e] text-neutral-300"}`}>전체 업종</button>
              {CATEGORIES.map((c) => (
                <button key={c.name} onClick={() => go({ sido: nav.sido, sgg: nav.sgg, cat: c.name })} className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${nav.cat === c.name ? "bg-[#396fb7] text-white" : "bg-[#1c1c1e] text-neutral-300 hover:bg-[#2a2a2a]"}`}>{c.emoji} {c.name}</button>
              ))}
            </div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="업체명, 생산품, 거래처로 검색" className="flex-1 rounded-lg bg-[#1c1c1e] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7] sm:max-w-xs sm:ml-auto" />
          </div>
          <p className="mt-4 text-sm text-neutral-400">{loading ? "불러오는 중…" : `${list.length}곳`}</p>
          {!loading && list.length === 0 ? (
            <p className="py-16 text-center text-neutral-500">조건에 맞는 공장이 없어요</p>
          ) : (
            <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((f) => {
                const c = contacts[f.id]
                return (
                  <article key={f.id} className="flex flex-col overflow-hidden rounded-2xl bg-[#1c1c1e]">
                    <PhotoSlider images={f.images?.length ? f.images : f.img ? [f.img] : []} alt={f.name} />
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-bold">{f.name}</h3>
                        {(f.sido || f.region) && <span className="shrink-0 rounded-full bg-[#2a2a2a] px-2.5 py-0.5 text-xs text-neutral-300">{f.sido ? `${f.sido} ${f.sigungu}` : f.region}</span>}
                      </div>
                      {f.categories?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {f.categories.map((n) => <span key={n} className="rounded-full bg-[#396fb7]/20 px-2 py-0.5 text-[11px] text-[#9cc0f0]">{CATEGORIES.find((c) => c.name === n)?.emoji} {n}</span>)}
                        </div>
                      )}
                      {f.description && <p className="mt-2 text-sm leading-relaxed text-neutral-400">{f.description}</p>}
                      <dl className="mt-3 space-y-1.5 text-sm">
                        {f.items && <Row k="주력 생산품" v={f.items} />}
                        {f.min_qty && <Row k="최소 수량" v={f.min_qty} />}
                        {f.career && <Row k="경력" v={f.career} />}
                        {f.clients && <Row k="주 거래처" v={f.clients} />}
                      </dl>
                      <div className="mt-auto pt-4">
                        {c ? (
                          <dl className="space-y-1.5 rounded-xl bg-[#232325] p-3 text-sm">
                            {c.manager && <Row k="대표자" v={c.manager} />}
                            {c.phone && <Row k="연락처" v={<a href={`tel:${c.phone}`} className="text-[#6fa0e8]">{c.phone}</a>} />}
                            {c.email && <Row k="이메일" v={<a href={`mailto:${c.email}`} className="text-[#6fa0e8] break-all">{c.email}</a>} />}
                            {c.address && <Row k="주소" v={`${f.sido} ${f.sigungu} ${c.address}`.trim()} />}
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
      )}

      {reqOpen && me && <RequestModal tokens={me.tokens} onClose={() => setReqOpen(false)} say={say} />}
      {toast && <div className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black shadow-xl">{toast}</div>}
    </main>
  )
}

/** 로그인한 뒤 지금 보던 화면으로 돌아오게 */
function loginHref() {
  if (typeof window === "undefined") return "/factory/login"
  return `/factory/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <dt className="w-[4.5rem] shrink-0 text-neutral-500">{k}</dt>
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
