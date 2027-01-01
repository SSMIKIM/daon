"use client"

import { No, Pager, usePaged } from "./pager"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  type DbProduct,
  type DimFig,
  type DimLay,
  type ProductInput,
  createProduct,
  deleteProduct,
  fetchAllRequests,
  fetchApplications,
  fetchProducts,
  getSession,
  isAdmin,
  signIn,
  signOut,
  updateProduct,
  uploadImage,
  youtubeId,
} from "@/lib/supabase"
import { FactoryAdmin, MemberAdmin } from "./factory-admin"
import { VisitAdmin } from "./visit-admin"
import { shrink, slimRemote } from "@/lib/image"
import { DetailFields } from "./product-detail-fields"

/* 홈페이지 제품 정보와 같은 분류 */
const CATEGORIES = [
  "자동화 재봉기",
  "자동 재단기",
  "자동 의류 포장기",
  "컴퓨터 패턴 재봉기",
  "특수 스티치",
  "컴퓨터 자수기",
  "일반 재봉기",
  "주변 기기",
]
const SUB_CATEGORIES: Record<string, string[]> = {
  "자동 재단기": ["CAD/CAM 재단기", "샘플 재단기", "레이저 재단기", "프레스 재단기", "슬리터"],
  "자동 의류 포장기": ["일체형", "모듈형"],
  "컴퓨터 자수기": ["싱글 헤드", "멀티 헤드", "추가장치"],
}

/** 다른 제품의 상세 내용 기본 틀로 쓰는 제품 */
const TPL_MODEL = "DA-3020SCFS"
const EMPTY: ProductInput = { cat1: CATEGORIES[0], cat2: "", name: "", model: "", description: "", img: "", link: "", youtube: "", sort_order: 0, specs: [], details: [], dims: "", sheet: [], preparing: true, name_en: "", highlights: [], gallery: [], dimfig: {}, yt_title: "", yt_text: "", qna: [] }

export default function AdminPage() {
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState<string | null>(null)
  useEffect(() => { setEmail(getSession()?.email ?? null); setReady(true) }, [])
  if (!ready) return <Shell><p className="text-neutral-400 text-sm">불러오는 중…</p></Shell>
  return email ? <AdminHome email={email} onLogout={() => { signOut(); setEmail(null) }} /> : <Login onDone={setEmail} />
}

/* ───────── 관리자 화면 (탭) ───────── */
const TABS = ["제품", "봉제 공장", "회원 · 토큰", "방문자"] as const

function AdminHome({ email, onLogout }: { email: string; onLogout: () => void }) {
  const [ok, setOk] = useState<boolean | null>(null)
  const [tab, setTab] = useState<(typeof TABS)[number]>("제품")
  // 아직 확인하지 않은 토큰 신청·문의 수 (1분마다 확인해서 탭에 빨간 숫자로 표시)
  const [pending, setPending] = useState(0)
  const [apps, setApps] = useState(0) // 새 공장 등록 신청 수
  useEffect(() => {
    if (!ok) return
    const check = () => Promise.all([fetchAllRequests(), fetchApplications().catch(() => [])]).then(([rs, as]) => {
      setPending(rs.filter((r) => r.status === "pending" || (r.message && !r.checked)).length)
      setApps(as.filter((x) => x.status === "new").length)
    }).catch(() => {})
    check()
    const t = setInterval(check, 60000)
    return () => clearInterval(t)
  }, [ok, tab])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    isAdmin().then((y) => {
      // 관리자가 로그인한 기기는 방문자 수에서 빼기
      if (y) try { localStorage.setItem("daon_admin", "1") } catch {}
      setOk(y)
    }).catch(() => { onLogout() })
  }, [])
  if (ok === null) return <Shell><p className="text-neutral-400 text-sm">권한 확인 중…</p></Shell>
  if (!ok) return (
    <Shell>
      <div className="mx-auto mt-16 max-w-sm rounded-2xl bg-[#1e1e1e] p-7 text-center">
        <p className="font-semibold">관리자 권한이 없는 계정이에요</p>
        <p className="mt-2 text-sm text-neutral-400">{email}</p>
        <button onClick={onLogout} className="mt-6 w-full rounded-lg bg-[#2a2a2a] py-2.5 text-sm hover:bg-[#333]">다른 계정으로 로그인</button>
      </div>
    </Shell>
  )
  return (
    <Shell>
      <header className="flex flex-wrap items-center gap-3">
        <img src="/logo.png" alt="daOn" className="h-8 object-contain" />
        <h1 className="text-xl font-bold">관리자</h1>
        <div className="ml-auto flex items-center gap-2 text-xs text-neutral-400">
          <span className="hidden sm:inline">{email}</span>
          <a href={tab === "제품" ? "/#products" : "/factory"} target="_blank" className="rounded-full bg-[#2a2a2a] px-3 py-1.5 text-neutral-200 hover:bg-[#333]">홈페이지 보기</a>
          <button onClick={onLogout} className="rounded-full bg-[#2a2a2a] px-3 py-1.5 text-neutral-200 hover:bg-[#333]">로그아웃</button>
        </div>
      </header>
      {apps > 0 && tab !== "봉제 공장" && (
        <button onClick={() => setTab("봉제 공장")} className="mt-5 flex w-full items-center justify-between rounded-xl bg-red-500/15 px-4 py-3 text-left text-sm text-red-200 hover:bg-red-500/20">
          <span>🏭 새 공장 등록 신청이 <b className="text-white">{apps}건</b> 있어요</span>
          <span className="text-xs">확인하기 →</span>
        </button>
      )}
      {pending > 0 && tab !== "회원 · 토큰" && (
        <button onClick={() => setTab("회원 · 토큰")} className="mt-5 flex w-full items-center justify-between rounded-xl bg-red-500/15 px-4 py-3 text-left text-sm text-red-200 hover:bg-red-500/20">
          <span>🔔 확인할 토큰 신청·문의가 <b className="text-white">{pending}건</b> 있어요</span>
          <span className="text-xs">확인하기 →</span>
        </button>
      )}
      <div className="mt-6 flex gap-1 rounded-xl bg-[#1c1c1c] p-1">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`relative flex-1 rounded-lg py-2 text-sm font-semibold transition ${t === tab ? "bg-[#396fb7] text-white" : "text-neutral-400 hover:text-white"}`}>
            {t}
            {t === "봉제 공장" && apps > 0 && <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{apps}</span>}
            {t === "회원 · 토큰" && pending > 0 && <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">{pending}</span>}
          </button>
        ))}
      </div>
      {tab === "제품" && <Manager onLogout={onLogout} />}
      {tab === "봉제 공장" && <FactoryAdmin onLogout={onLogout} />}
      {tab === "회원 · 토큰" && <MemberAdmin onLogout={onLogout} />}
      {tab === "방문자" && <VisitAdmin onLogout={onLogout} />}
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="min-h-screen bg-[#151515] text-white px-4 py-8 md:py-12"><div className="mx-auto max-w-5xl">{children}</div></main>
}

/* ───────── 로그인 ───────── */
function Login({ onDone }: { onDone: (email: string) => void }) {
  const [id, setId] = useState("")
  const [pw, setPw] = useState("")
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(""); setBusy(true)
    try { const s = await signIn(id.trim(), pw); onDone(s.email) } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }
  return (
    <Shell>
      <form onSubmit={submit} className="mx-auto mt-16 max-w-sm rounded-2xl bg-[#1e1e1e] p-7 shadow-2xl">
        <img src="/logo.png" alt="daOn" className="mx-auto h-10 object-contain" />
        <h1 className="mt-4 text-center text-xl font-bold">관리자 로그인</h1>
        <label className="mt-6 block text-xs text-neutral-400">이메일</label>
        <input type="email" required autoComplete="username" value={id} onChange={(e) => setId(e.target.value)} className="mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
        <label className="mt-4 block text-xs text-neutral-400">비밀번호</label>
        <input type="password" required autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
        {err && <p className="mt-3 text-sm text-red-400">{err}</p>}
        <button disabled={busy} className="mt-6 w-full rounded-lg bg-[#396fb7] py-2.5 text-sm font-semibold hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "로그인 중…" : "로그인"}</button>
      </form>
    </Shell>
  )
}

/* ───────── 제품 관리 ───────── */
function Manager({ onLogout }: { onLogout: () => void }) {
  const [items, setItems] = useState<DbProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [cat, setCat] = useState(CATEGORIES[0])
  const [sub, setSub] = useState<string>("")
  const [editing, setEditing] = useState<{ id: number | null; data: ProductInput } | null>(null)
  // 기본 틀: DA-3020SCFS의 ① 간단 스펙, ② 맨 앞 카드, ③ 안내 문구·정면/측면 글씨 위치, ④ 사양 표
  const tpl = items.find((x) => (x.model || "").trim().toUpperCase() === TPL_MODEL)
  const withTpl = (id: number | null, data: ProductInput): ProductInput => {
    if (!tpl || tpl.id === id) return data
    const df = { ...(data.dimfig || {}) }
    if (!df.note && tpl.dimfig?.note) df.note = tpl.dimfig.note
    return {
      ...data,
      highlights: data.highlights?.length ? data.highlights : (tpl.highlights || []).map((x) => ({ ...x })),
      yt_title: data.yt_title || tpl.yt_title || "",
      yt_text: data.yt_text || tpl.yt_text || "",
      sheet: data.sheet?.length ? data.sheet : (tpl.sheet || []).map((x) => ({ ...x })),
      dimfig: df,
    }
  }
  const tplLabels = tpl?.dimfig?.lay && (tpl.dimfig.lay.fl || tpl.dimfig.lay.sl) ? { fl: tpl.dimfig.lay.fl, sl: tpl.dimfig.lay.sl } : undefined
  const [toast, setToast] = useState("")
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2500) }

  // 이미 올린 무거운 사진을 한 번에 WebP로 바꾸기 (원본 파일은 저장소에 그대로 남음)
  const [slim, setSlim] = useState("")
  const slimAll = async () => {
    if (!confirm("모든 제품의 큰 사진(PNG·JPG)을 가벼운 WebP로 바꿔서 다시 올려요. 화질은 거의 그대로예요. 진행할까요?")) return
    const mine = (u?: string) => typeof u === "string" && u.includes("/storage/v1/object/public/") && /\.(png|jpe?g)(#|$)/i.test(u)
    const one = async (u: string, max: number, q = 0.84) => { const f = await slimRemote(u, max, q).catch(() => null); if (!f) return u; const frag = u.includes("#") ? "#" + u.split("#")[1] : ""; return (await uploadImage(f)) + frag }
    let n = 0, done = 0
    try {
      for (const p of items) {
        done++; setSlim(`줄이는 중… ${done}/${items.length}`)
        const patch: Partial<ProductInput> = {}
        if (mine(p.img)) { const u = await one(p.img, 2000, 0.93); if (u !== p.img) patch.img = u }
        if ((p.gallery || []).some((g) => mine(g.img))) { const g2 = []; for (const g of p.gallery) g2.push(mine(g.img) ? { ...g, img: await one(g.img, 1800) } : g); if (g2.some((g, i) => g.img !== p.gallery[i].img)) patch.gallery = g2 }
        if (p.dimfig && (mine(p.dimfig.front) || mine(p.dimfig.side))) { const d = { ...p.dimfig }; for (const k of ["front", "side"] as const) if (mine(d[k])) d[k] = await one(d[k]!, 1600); if (d.front !== p.dimfig.front || d.side !== p.dimfig.side) patch.dimfig = d }
        if ((p.details || []).some(mine)) { const d2 = []; for (const u of p.details) d2.push(mine(u) ? await one(u, 1800) : u); if (d2.some((u, i) => u !== p.details[i])) patch.details = d2 }
        if (mine(p.dims)) { const u = await one(p.dims, 1800); if (u !== p.dims) patch.dims = u }
        if (Object.keys(patch).length) { await updateProduct(p.id, patch); n++ }
      }
      say(n ? `${n}개 제품의 사진을 가볍게 바꿨어요` : "줄일 사진이 없어요 (이미 가벼워요)"); load()
    } catch (e) { fail(e) } finally { setSlim("") }
  }
  const load = useCallback(async () => {
    setLoading(true)
    try { setItems(await fetchProducts()) } catch (e) { say((e as Error).message) } finally { setLoading(false) }
  }, [])
  useEffect(() => { load() }, [load])

  const subs = SUB_CATEGORIES[cat] || []
  const list = useMemo(() => items.filter((p) => p.cat1 === cat && (!sub || p.cat2 === sub)), [items, cat, sub])
  const pg = usePaged(list, 10, cat + "|" + sub)
  const fail = (e: unknown) => {
    const m = (e as Error).message
    say(m)
    if (/로그인/.test(m)) onLogout()
  }

  const move = async (i: number, d: -1 | 1) => {
    const a = list[i], b = list[i + d]
    if (!a || !b) return
    const sa = a.sort_order, sb = b.sort_order === sa ? sa + d : b.sort_order
    setItems((xs) => xs.map((x) => (x.id === a.id ? { ...x, sort_order: sb } : x.id === b.id ? { ...x, sort_order: sa } : x)).sort((x, y) => x.sort_order - y.sort_order || x.id - y.id))
    try { await Promise.all([updateProduct(a.id, { sort_order: sb }), updateProduct(b.id, { sort_order: sa })]) } catch (e) { fail(e); load() }
  }
  const togglePrep = async (p: DbProduct, on: boolean) => {
    setItems((xs) => xs.map((x) => (x.id === p.id ? { ...x, preparing: on } : x)))
    try { await updateProduct(p.id, { preparing: on }); say(on ? "비공개로 바꿨어요 (손님에게 사진·이름·설명·유튜브만)" : "공개했어요 (상세 내용 전부 보여요)") } catch (e) { fail(e); load() }
  }
  const remove = async (p: DbProduct) => {
    if (!confirm(`'${p.name}${p.model ? " " + p.model : ""}' 제품을 삭제할까요?\n삭제하면 되돌릴 수 없어요.`)) return
    try { await deleteProduct(p.id); setItems((xs) => xs.filter((x) => x.id !== p.id)); say("삭제했어요") } catch (e) { fail(e) }
  }
  const openNew = () => {
    const last = list[list.length - 1]
    setEditing({ id: null, data: withTpl(null, { ...EMPTY, cat1: cat, cat2: sub || subs[0] || "", sort_order: last ? last.sort_order : Math.max(0, ...items.map((x) => x.sort_order)) }) })
  }
  const save = async (id: number | null, data: ProductInput) => {
    const hlN = (data.highlights || []).length
    if (hlN > 0 && hlN !== 6) { alert(`① 간단 스펙은 6개를 골라야 해요. 지금 ${hlN}개예요.`); return }
    const clean = { ...data, cat2: SUB_CATEGORIES[data.cat1] ? data.cat2 : "", name: data.name.trim(), model: data.model.trim(), youtube: data.youtube.trim(), link: data.link.trim(),
      // 비어 있는 줄은 빼고 저장
      specs: (data.specs || []).map((x) => ({ ...x, label: x.label.trim(), value: x.value.trim() })).filter((x) => x.label || x.value),
      sheet: (data.sheet || []).map((x) => ({ k: x.k.trim(), v: x.v.trim() })).filter((x) => x.k || x.v),
      name_en: (data.name_en || "").trim(),
      highlights: (data.highlights || []).map((x) => ({ k: x.k.trim(), v: x.v.trim() })).filter((x) => x.k || x.v).slice(0, 6),
      gallery: (data.gallery || []).map((x) => ({ img: x.img, title: x.title.trim(), text: x.text.trim() })).filter((x) => x.img),
      yt_title: (data.yt_title || "").trim(),
      yt_text: (data.yt_text || "").trim(),
      qna: (data.qna || []).map((x) => ({ q: x.q.trim(), a: x.a.trim() })).filter((x) => x.q || x.a),
      dimfig: Object.fromEntries(Object.entries(data.dimfig || {}).map(([k, v]) => [k, typeof v === "object" ? v : String(v ?? "").trim()]).filter(([, v]) => v)) }
    if (id === null) {
      // 같은 분류의 마지막 제품 바로 뒤에 넣고, 뒤 순서는 한 칸씩 밀기
      const after = clean.sort_order
      const shift = items.filter((x) => x.sort_order > after)
      await Promise.all(shift.map((x) => updateProduct(x.id, { sort_order: x.sort_order + 1 })))
      await createProduct({ ...clean, sort_order: after + 1 })
      say("추가했어요")
    } else {
      await updateProduct(id, clean)
      say("저장했어요")
    }
    setEditing(null); setCat(clean.cat1); load()
  }

  return (
    <>

      {/* 1차 분류 */}
      <nav className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {CATEGORIES.map((c) => {
          const n = items.filter((p) => p.cat1 === c).length
          return (
            <button key={c} onClick={() => { setCat(c); setSub("") }} className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition ${c === cat ? "bg-white text-[#396fb7]" : "bg-[#2a2a2a] text-neutral-300 hover:bg-[#333]"}`}>
              {c} <span className="opacity-60">{n}</span>
            </button>
          )
        })}
      </nav>
      {/* 2차 분류 */}
      {subs.length > 0 && (
        <nav className="mt-2 flex gap-2 overflow-x-auto pb-2">
          {["", ...subs].map((s) => (
            <button key={s || "all"} onClick={() => setSub(s)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${s === sub ? "bg-[#396fb7] text-white" : "bg-[#222] text-neutral-400 hover:bg-[#2c2c2c]"}`}>{s || "전체"}</button>
          ))}
        </nav>
      )}

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm text-neutral-400">{loading ? "불러오는 중…" : `${list.length}개 (공개 ${list.filter((x) => x.preparing === false).length} · 비공개 ${list.filter((x) => x.preparing !== false).length}) · 위아래 화살표로 순서 바꾸기 · 체크를 풀면 상세 내용까지 전부 공개돼요`}</p>
        <div className="flex gap-2">
          <button onClick={slimAll} disabled={!!slim} className="rounded-lg bg-[#2a2a2a] px-3 py-2 text-xs font-semibold text-neutral-200 hover:bg-[#333] disabled:opacity-60" title="이미 올린 큰 사진을 가벼운 WebP로 바꿔요">{slim || "사진 용량 줄이기"}</button>
          <button onClick={openNew} className="rounded-lg bg-[#396fb7] px-4 py-2 text-sm font-semibold hover:bg-[#2f5f9f]">+ 제품 추가</button>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-[#262626] overflow-hidden rounded-2xl bg-[#1c1c1c]">
        {pg.items.map((p, j) => { const i = pg.start + j; return (
          <li key={p.id} className="flex items-center gap-3 p-3">
            <No n={i + 1} />
            <div className="flex flex-col">
              <button aria-label="위로" disabled={i === 0} onClick={() => move(i, -1)} className="h-6 w-7 rounded text-neutral-400 hover:bg-[#2a2a2a] disabled:opacity-20">▲</button>
              <button aria-label="아래로" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="h-6 w-7 rounded text-neutral-400 hover:bg-[#2a2a2a] disabled:opacity-20">▼</button>
            </div>
            <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-white">
              {p.img ? <img src={p.img} alt="" className="h-full w-full object-cover" /> : <img src="/logo.png" alt="" className="mx-auto mt-4 h-6 opacity-40" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{p.name} <span className="font-normal text-neutral-400">{p.model}</span></p>
              <p className="mt-0.5 flex flex-wrap gap-1 text-[11px] text-neutral-500">
                {p.cat2 && <span className="rounded bg-[#2a2a2a] px-1.5">{p.cat2}</span>}
                <span className={p.description ? "text-emerald-400" : ""}>설명{p.description ? "✓" : "–"}</span>
                <span className={p.link ? "text-emerald-400" : ""}>링크{p.link ? "✓" : "–"}</span>
                <span className={p.youtube ? "text-emerald-400" : ""}>영상{p.youtube ? "✓" : "–"}</span>
                <span className={p.details?.length ? "text-emerald-400" : ""}>상세 이미지{p.details?.length ? ` ${p.details.length}장` : "–"}</span>
                <span className={p.sheet?.length ? "text-emerald-400" : ""}>사양 표{p.sheet?.length ? "✓" : "–"}</span>
              </p>
            </div>
            <label title="체크하면 손님에게 사진·제품명·설명·유튜브만 보여요" className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs ${p.preparing !== false ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}>
              <input type="checkbox" className="accent-amber-400" checked={p.preparing !== false} onChange={(e) => togglePrep(p, e.target.checked)} />
              {p.preparing !== false ? "비공개" : "공개"}
            </label>
            <button onClick={() => setEditing({ id: p.id, data: withTpl(p.id, { cat1: p.cat1, cat2: p.cat2, name: p.name, model: p.model, description: p.description, img: p.img, link: p.link, youtube: p.youtube, sort_order: p.sort_order, specs: p.specs || [], details: p.details || [], dims: p.dims || "", sheet: p.sheet || [], preparing: p.preparing !== false, name_en: p.name_en || "", highlights: p.highlights || [], gallery: p.gallery || [], dimfig: p.dimfig || {}, yt_title: p.yt_title || "", yt_text: p.yt_text || "", qna: p.qna || [] }) })} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">수정</button>
            <button onClick={() => remove(p)} className="rounded-lg px-2 py-1.5 text-xs text-red-400 hover:bg-red-500/10">삭제</button>
          </li>
        ) })}
        {!loading && list.length === 0 && <li className="p-8 text-center text-sm text-neutral-500">이 분류에 제품이 없어요</li>}
      </ul>
      <Pager page={pg.page} pages={pg.pages} onPage={pg.setPage} />

      {editing && <Editor initial={editing.data} isNew={editing.id === null} tplLabels={editing.id === tpl?.id ? undefined : tplLabels} usesTpl={!!tpl && editing.id !== tpl.id} onCancel={() => setEditing(null)} onSave={(d) => save(editing.id, d).catch(fail)} />}
      {toast && <div className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-black shadow-xl">{toast}</div>}
    </>
  )
}

/* ───────── 추가·수정 창 ───────── */
function Editor({ initial, isNew, onCancel, onSave, tplLabels, usesTpl }: { initial: ProductInput; isNew: boolean; onCancel: () => void; onSave: (d: ProductInput) => Promise<void>; tplLabels?: DimLay; usesTpl?: boolean }) {
  const [d, setD] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [upMsg, setUpMsg] = useState("")
  const set = (k: keyof ProductInput, v: string) => setD((x) => ({ ...x, [k]: v }))
  const subs = SUB_CATEGORIES[d.cat1] || []
  const yid = youtubeId(d.youtube)

  const onFile = async (f?: File) => {
    if (!f) return
    setUpMsg("사진 올리는 중…")
    try { set("img", await uploadImage(await shrink(f, 2000, 0.93))); setUpMsg("") } catch (e) { setUpMsg((e as Error).message) }
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (d.youtube.trim() && !yid) { alert("유튜브 주소를 확인해 주세요."); return }
    setBusy(true)
    try { await onSave(d) } finally { setBusy(false) }
  }
  const field = "mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]"

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onCancel}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-2xl bg-[#1e1e1e] p-6 sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{isNew ? "제품 추가" : "제품 수정"}</h2>
          <label className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${d.preparing !== false ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}>
            <input type="checkbox" className="accent-amber-400" checked={d.preparing !== false} onChange={(e) => setD((x) => ({ ...x, preparing: e.target.checked }))} />
            {d.preparing !== false ? "비공개 (손님에게 사진·제품명·설명·유튜브만 보여요)" : "공개 (상세 내용까지 전부 보여요)"}
          </label>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="text-xs text-neutral-400">1차 분류
            <select value={d.cat1} onChange={(e) => setD((x) => ({ ...x, cat1: e.target.value, cat2: (SUB_CATEGORIES[e.target.value] || [])[0] || "" }))} className={field}>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label className="text-xs text-neutral-400">2차 분류
            <select value={d.cat2} disabled={!subs.length} onChange={(e) => set("cat2", e.target.value)} className={`${field} disabled:opacity-40`}>
              {subs.length ? subs.map((s) => <option key={s}>{s}</option>) : <option value="">없음</option>}
            </select>
          </label>
          <label className="text-xs text-neutral-400">제품명 *
            <input required value={d.name} onChange={(e) => set("name", e.target.value)} className={field} />
          </label>
          <label className="text-xs text-neutral-400">모델명
            <input value={d.model} onChange={(e) => set("model", e.target.value)} className={field} />
          </label>
          <label className="col-span-2 text-xs text-neutral-400">영문 제품명 <span className="text-neutral-500">(상세 페이지 제품명 밑에 작은 회색 글씨)</span>
            <input value={d.name_en || ""} placeholder="예) Automatic Webbing Sewing Machine" onChange={(e) => setD((x) => ({ ...x, name_en: e.target.value }))} className={field} />
          </label>
        </div>

        <label className="mt-3 block text-xs text-neutral-400">간략한 설명
          <textarea rows={3} value={d.description} onChange={(e) => set("description", e.target.value)} className={field} />
        </label>

        <div className="mt-3 text-xs text-neutral-400">대표 사진 <span className="text-neutral-500">(제품 목록 카드에 나오는 사진)</span></div>
        <div className="mt-1 flex items-center gap-3">
          <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-white">
            {d.img ? <img src={d.img} alt="" className="h-full w-full object-contain" /> : <img src="/logo.png" alt="" className="mx-auto mt-6 h-7 opacity-40" />}
          </div>
          <div className="flex-1">
            <label className="inline-block cursor-pointer rounded-lg bg-[#396fb7] px-3 py-2 text-xs font-semibold hover:bg-[#2f5f9f]">
              사진 올리기
              <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {d.img && <button type="button" onClick={() => set("img", "")} className="ml-2 rounded-lg px-2 py-2 text-xs text-neutral-400 hover:bg-[#2a2a2a]">사진 빼기</button>}
            {upMsg && <p className="mt-1 text-xs text-amber-300">{upMsg}</p>}
          </div>
        </div>
        {d.img && <PicEditor img={d.img} df={d.dimfig || {}} onChange={(patch) => setD((x) => ({ ...x, dimfig: { ...(x.dimfig || {}), ...patch } }))} />}

        <label className="mt-3 block text-xs text-neutral-400">스마트스토어 링크 <span className="text-neutral-500">(일반 재봉기는 누르면 이 링크로 이동 · 상세 페이지에는 안 나와요)</span>
          <input type="url" placeholder="https://" value={d.link} onChange={(e) => set("link", e.target.value)} className={field} />
        </label>
        <label className="mt-3 block text-xs text-neutral-400">유튜브 주소
          <input placeholder="https://youtu.be/…" value={d.youtube} onChange={(e) => set("youtube", e.target.value)} className={field} />
        </label>
        {yid && <img src={`https://i.ytimg.com/vi/${yid}/mqdefault.jpg`} alt="영상 미리보기" className="mt-2 w-40 rounded-lg" />}
        {d.youtube.trim() && !yid && <p className="mt-1 text-xs text-red-400">유튜브 주소 형식이 아니에요</p>}

        {usesTpl && <p className="mt-6 rounded-lg bg-[#1d2633] px-3 py-2 text-xs text-[#9cc0ee]">비어 있던 ① 간단 스펙 · ③ 안내 문구와 정면/측면 글씨 위치 · ④ 사양 표는 {TPL_MODEL} 내용으로 먼저 채워 뒀어요. 이 제품에 맞게 고쳐서 저장하세요.</p>}
        <DetailFields d={d} setD={setD} tplLabels={tplLabels} />

        <div className="sticky bottom-0 -mx-6 -mb-6 mt-6 flex justify-end gap-2 border-t border-[#2a2a2a] bg-[#1e1e1e] px-6 py-4">
          <button type="button" onClick={onCancel} className="rounded-lg bg-[#2a2a2a] px-4 py-2 text-sm hover:bg-[#333]">취소</button>
          <button disabled={busy || upMsg === "사진 올리는 중…"} className="rounded-lg bg-[#396fb7] px-5 py-2 text-sm font-semibold hover:bg-[#2f5f9f] disabled:opacity-50">{busy ? "저장 중…" : "저장"}</button>
        </div>
      </form>
    </div>
  )
}


/** 상세 페이지 첫 사진: 크기(%) + 위치(끌어서 옮기기). 회색 네모는 다른 제품과 크기를 맞추는 기준 (관리자 화면에만) */
function PicEditor({ img, df, onChange }: { img: string; df: DimFig; onChange: (p: Partial<DimFig>) => void }) {
  const pic = Math.min(150, Math.max(40, Number(df.pic) || 100))
  const px = Number(df.picx) || 0, py = Number(df.picy) || 0
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ sx: number; sy: number; x: number; y: number } | null>(null)
  const move = (e: React.PointerEvent) => {
    const g = drag.current, r = box.current?.getBoundingClientRect(); if (!g || !r) return
    let x = g.x + ((e.clientX - g.sx) / r.width) * 100, y = g.y + ((e.clientY - g.sy) / r.height) * 100
    if (Math.abs(x) < 1.2) x = 0; if (Math.abs(y) < 1.2) y = 0 // 가운데에 자석
    onChange({ picx: String(Math.round(Math.max(-40, Math.min(40, x)) * 10) / 10), picy: String(Math.round(Math.max(-40, Math.min(40, y)) * 10) / 10) })
  }
  return (
    <div className="mt-3 rounded-lg bg-[#232323] p-3">
      <div className="flex items-center gap-3 text-xs text-neutral-400">
        <span className="shrink-0">상세 페이지 첫 사진 크기</span>
        <input type="range" min={40} max={150} step={5} value={pic} onChange={(e) => onChange({ pic: String(e.target.value) })} className="flex-1 accent-[#396fb7]" />
        <b className="w-11 text-right text-neutral-200">{pic}%</b>
        {(pic !== 100 || px || py) ? <button type="button" onClick={() => onChange({ pic: "100", picx: "0", picy: "0" })} className="rounded bg-[#2a2a2a] px-2 py-1 hover:bg-[#333]">기본</button> : null}
      </div>
      <p className="mt-1 text-xs text-neutral-500">사진을 끌어서 위치를 옮길 수 있어요. 회색 네모는 다른 제품과 비슷한 크기로 맞추는 기준선이에요 (홈페이지에는 안 보여요).</p>
      {/* 홈페이지 상세 페이지의 사진 칸과 같은 모양 */}
      <div ref={box} className="relative mt-2 flex aspect-[4/3] w-full max-w-md cursor-move touch-none select-none items-center justify-center overflow-hidden rounded-xl bg-[#f5f5f7]"
        onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { sx: e.clientX, sy: e.clientY, x: px, y: py } }}
        onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}>
        <span className="pointer-events-none absolute border border-dashed border-neutral-400 bg-neutral-400/10" style={{ left: "17%", right: "17%", top: "16%", bottom: "12%" }} />
        <span className="pointer-events-none absolute left-1/2 top-0 bottom-0 border-l border-dashed border-[#396fb7]/25" />
        <span className="pointer-events-none absolute top-1/2 left-0 right-0 border-t border-dashed border-[#396fb7]/25" />
        <img src={img} alt="" draggable={false} className="pointer-events-none relative h-full w-full object-contain mix-blend-multiply" style={{ padding: "9% 7% 6%", transform: `translate(${px}%, ${py}%) scale(${pic / 100})` }} />
      </div>
    </div>
  )
}
