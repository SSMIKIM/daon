"use client"

import type React from "react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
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
  applyFactory,
  uploadApplicationImage,
  claimTokens,
  sessionFromUrl,
  signOut,
  unlockContact,
  deleteMyAccount,
} from "@/lib/supabase"
import { CATEGORIES, OVERSEAS, SIDO, sidoName } from "@/lib/factory-meta"

/** 한 페이지에 보여 줄 공장 수 */
const PER_PAGE = 10
import { FactoryMap } from "@/components/factory-map"
import { PhotoSlider } from "@/components/photo-slider"
import { AgreeModal } from "@/components/agree-modal"
import { shrink } from "@/lib/image"
import { SiteTabBar, SiteTopBar } from "@/components/site-nav"

const field = "mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm text-neutral-900 outline-none focus:border-[#396fb7] focus:ring-2 focus:ring-[#396fb7]/20"

export default function FactoryPage() {
  const [factories, setFactories] = useState<Factory[]>([])
  const [loading, setLoading] = useState(true)
  const [me, setMe] = useState<Profile | null>(null)
  const [contacts, setContacts] = useState<Record<number, FactoryContact>>({})
  // 지금 보고 있는 곳: sido(시도 코드), sgg(시군구 이름), cat(업종) — 주소 ?sido=11&sgg=종로구&cat=직기 와 같이 움직여요
  const [nav, setNav] = useState<{ sido: string; sgg: string; cat: string }>({ sido: "", sgg: "", cat: "" })
  const [q, setQ] = useState("")
  const [infoOpen, setInfoOpen] = useState(false)
  // 시·군·구를 누르면 아래 공장 목록으로 자동으로 내려감
  const scrollReq = useRef(false)
  const [reqOpen, setReqOpen] = useState(false)
  const [applyOpen, setApplyOpen] = useState(false)
  // 공장 목록은 한 페이지에 10곳씩
  const [page, setPage] = useState(1)
  const [toast, setToast] = useState("")
  const say = (m: string) => { setToast(m); setTimeout(() => setToast(""), 3000) }

  const loadMe = useCallback(async () => {
    if (!getSession()) { setMe(null); setContacts({}); return }
    try {
      // 신청해 둔 토큰 중 30초가 지난 것은 들어올 때 받아 두기
      await claimTokens().catch(() => 0)
      const [p, cs] = await Promise.all([getMyProfile(), fetchMyContacts()])
      setMe(p)
      setContacts(Object.fromEntries(cs.map((c) => [c.factory_id, c])))
    } catch (e) {
      // 로그인 만료 등
      signOut(); setMe(null); setContacts({}); say((e as Error).message)
    }
  }, [])

  useEffect(() => {
    if (sessionFromUrl()) say("로그인했어요")
    fetchFactories().then(setFactories).catch((e) => say((e as Error).message)).finally(() => setLoading(false))
    loadMe()
  }, [loadMe])

  useEffect(() => {
    if (!scrollReq.current || !nav.sgg) return
    scrollReq.current = false
    const t = setTimeout(() => document.getElementById("factory-results")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
    return () => clearTimeout(t)
  }, [nav.sgg])

  // 주소창 ↔ 화면 상태 맞추기 (링크 공유, 뒤로가기 지원)
  useEffect(() => {
    const read = () => {
      const u = new URLSearchParams(window.location.search)
      // 첫 화면은 전국 지도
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
  // 시도만 눌러도 그 시도의 공장 전체가 지도 아래에 나와요
  const showList = !!(nav.sido || nav.sgg || nav.cat)
  // 지도에 표시할 공장 수
  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const f of factories) {
      const k = nav.sido ? (f.sido === sidoNm ? f.sigungu : "") : f.sido
      if (k) c[k] = (c[k] || 0) + 1
    }
    return c
  }, [factories, nav.sido, sidoNm])
  const overseasCount = useMemo(() => factories.filter((f) => f.sido === OVERSEAS.name).length, [factories])
  const isOverseas = nav.sido === OVERSEAS.code
  const list = useMemo(() => {
    const k = q.trim().toLowerCase()
    return factories.filter((f) =>
      (!nav.sido || f.sido === sidoNm) &&
      (!nav.sgg || f.sigungu === nav.sgg) &&
      (!nav.cat || f.categories?.includes(nav.cat)) &&
      (!k || f.name.toLowerCase().replace(/\s/g, "").includes(k.replace(/\s/g, ""))), // 업체명으로만 검색
    )
  }, [factories, nav, sidoNm, q])

  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE))
  const pageNow = Math.min(page, pages)
  // 지역·업종·검색어가 바뀌면 1페이지부터
  useEffect(() => { setPage(1) }, [nav.sido, nav.sgg, nav.cat, q])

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

  // 로그인·회원가입 또는 내 토큰·로그아웃
  const Account = () => (
    <>
      {me ? (
              <>
                <button onClick={() => setInfoOpen(true)} className="rounded-full px-3 py-1.5 text-neutral-600 hover:bg-neutral-100">
                  <span className="hidden md:inline">{me.name || me.email} · </span>내 정보
                </button>
                <button onClick={() => setReqOpen(true)} className="rounded-full bg-neutral-100 px-3 py-1.5 hover:bg-neutral-200">
                  토큰 <b className="text-[#396fb7]">{me.tokens}</b>개
                </button>
                <button onClick={() => { signOut(); loadMe(); say("로그아웃했어요") }} className="rounded-full px-3 py-1.5 text-neutral-500 hover:bg-neutral-100">로그아웃</button>
              </>
            ) : (
              <>
                <a href="/factory/login" onClick={(e) => { e.preventDefault(); window.location.href = loginHref() }} className="rounded-full px-3 py-1.5 text-neutral-600 hover:bg-neutral-100">로그인</a>
                <a href="/factory/signup" className="rounded-full bg-[#396fb7] px-4 py-1.5 font-semibold text-white hover:bg-[#2f5f9f]">회원가입</a>
              </>
      )}
    </>
  )

  return (
    <main className="min-h-screen bg-[#f5f6f8] text-neutral-900">
      {/* 메뉴: 웹은 위쪽 고정바(오른쪽에 로그인·토큰), 모바일·태블릿은 아래 메뉴바 */}
      <SiteTopBar current="factory" right={<Account />} />
      {/* 모바일·태블릿: 로그인·토큰은 페이지 맨 위 한 줄로 */}
      <div className="mx-auto flex max-w-6xl items-center justify-end gap-2 px-4 pt-4 text-sm min-[901px]:hidden"><Account /></div>

      {/* 소개 */}
      <section className="mx-auto max-w-6xl px-4 pb-4 pt-10 md:pt-14">
        {/* 지도 상자와 같은 폭으로 가운데 정렬 */}
        <div className="mx-auto max-w-3xl">
          <h1 className="text-3xl font-bold md:text-4xl">봉제 공장 찾기</h1>
          <IntroSlides />
        </div>
      </section>

      {/* 지도로 찾기 (업종 목록을 볼 때는 숨김) */}
      {!nav.cat && (
        <section className="mx-auto max-w-6xl px-4 pb-8">
          {/* 같은 높이 줄: 첫 화면은 제목, 들어가면 뒤로가기 버튼 (높이가 같아 화면이 흔들리지 않음) */}
          <div className="mx-auto flex h-10 max-w-3xl items-center justify-between gap-2">
            {/* 지금 보고 있는 위치 (전국 지도 → 서울 지도 → 서울 성북구) */}
            <h2 className="min-w-0 truncate text-lg font-bold sm:text-xl">{isOverseas ? "해외 공장" : nav.sgg ? `${sidoNm} ${nav.sgg}` : nav.sido ? `${sidoNm} 지도` : "전국 지도"}</h2>
            <div className="flex shrink-0 items-center gap-2">
            <button onClick={() => setApplyOpen(true)}
              className="whitespace-nowrap rounded-full border border-neutral-300 bg-white px-3 py-2 text-[13px] font-semibold text-neutral-700 shadow-sm hover:bg-neutral-50 sm:px-4 sm:text-sm">
              공장 등록
            </button>
            <button onClick={() => (me ? setReqOpen(true) : (window.location.href = loginHref()))}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#396fb7]/30 bg-white px-3 py-2 text-[13px] font-semibold text-[#396fb7] shadow-sm hover:bg-[#396fb7]/5 sm:px-4 sm:text-sm">
              토큰 신청
            </button>
            </div>
          </div>
          {!isOverseas && <div className="mx-auto mt-4 max-w-3xl rounded-2xl border border-neutral-200 bg-white p-3 shadow-sm md:p-5">
            <FactoryMap
              onBack={nav.sido ? () => go({}) : undefined}
              backLabel="전국으로 찾기"
              overseas={{ count: overseasCount, onClick: () => go({ sido: OVERSEAS.code }) }}
              sido={nav.sido}
              counts={counts}
              selected={nav.sgg}
              onPick={(r) => { if (nav.sido) { scrollReq.current = true; go({ sido: nav.sido, sgg: r.name }) } else go({ sido: r.code }) }}
            />
          </div>}
          {/* 지도 바로 아래 안내 (작은 글씨) */}
          <p className="mx-auto mt-2 max-w-3xl px-1 text-[12px] leading-relaxed text-neutral-500">
            ※ 업체의 폐업 또는 공장 이전 등 현재 정보와 다를 수 있으니, 이러한 부분은 별도로 문의 주시면 업데이트하도록 하겠습니다.
          </p>
        </section>
      )}

      {/* 목록 (시도·시군구·업종을 골랐을 때) */}
      {showList && (
        <section id="factory-results" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20">
          {(nav.cat || isOverseas) && (
            <div className="flex h-10 items-center">
              <BackButton onClick={back} />
            </div>
          )}
          {/* 제목과 검색 칸을 한 줄에 (휴대폰은 위아래로) */}
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-baseline gap-3">
              <h2 className="text-xl font-bold">
                {nav.cat ? `${CATEGORIES.find((c) => c.name === nav.cat)?.emoji ?? ""} ${nav.cat}` : `${sidoNm}${nav.sgg ? ` ${nav.sgg}` : " 전체"}`} 봉제 공장
              </h2>
              <span className="text-sm text-neutral-500">{loading ? "불러오는 중…" : `${list.length}곳`}</span>
            </div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="업체명으로 검색" className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#396fb7] focus:ring-2 focus:ring-[#396fb7]/20 sm:w-72" />
          </div>
          {!loading && list.length === 0 ? (
            <p className="py-16 text-center text-neutral-500">조건에 맞는 공장이 없어요</p>
          ) : (
            <>
              <div id="factory-list" className="mt-4 scroll-mt-24 space-y-3">
                {list.slice((pageNow - 1) * PER_PAGE, pageNow * PER_PAGE).map((f) => <FactoryRow key={f.id} f={f} c={contacts[f.id]} me={!!me} onOpen={() => open(f)} />)}
              </div>
              <Pager page={pageNow} pages={pages} onGo={(n) => { setPage(n); document.getElementById("factory-list")?.scrollIntoView({ behavior: "smooth", block: "start" }) }} />
            </>
          )}
        </section>
      )}

      {me && !me.agreed_at && (
        <AgreeModal me={me} onDone={() => { say("가입을 마쳤어요. 토큰 1개를 드렸어요"); loadMe() }} onCancel={() => { signOut(); setMe(null); setContacts({}) }} />
      )}
      {applyOpen && <ApplyModal me={me} onClose={() => setApplyOpen(false)} say={say} />}
      {infoOpen && me && (
        <MyInfoModal me={me} onClose={() => setInfoOpen(false)}
          onDeleted={() => { setInfoOpen(false); setMe(null); setContacts({}); say("탈퇴했어요. 그동안 이용해 주셔서 감사합니다") }} say={say} />
      )}
      {reqOpen && me && <RequestModal me={me} onClose={() => setReqOpen(false)} say={say} onGranted={loadMe} />}
      <SiteTabBar current="factory" />
      {toast && <div className="fixed bottom-24 min-[901px]:bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full bg-neutral-900 px-5 py-2.5 text-sm font-medium text-white shadow-xl">{toast}</div>}
    </main>
  )
}

/** 맨 위 안내: 홈페이지 '회사 안내'처럼 탭을 누르거나 옆으로 밀면 스르륵 넘어가요 */
const INTRO: { tab: string; title: string; body: React.ReactNode }[] = [
  {
    tab: "필독",
    title: "이용 전에 꼭 읽어 주세요",
    body: (
      <>
        <p>홈페이지에 게시된 모든 공장 정보는 참고용으로만 제공되며, 다온쏘잉시스템은 이를 통해 어떠한 금전적 이익도 취하지 않습니다. 이용자가 홈페이지의 정보를 이용하는 과정에서 공장과의 거래 등으로 발생한 금전적 손해나 그 밖의 문제에 대해 다온쏘잉시스템은 책임을 지지 않습니다.</p>
        <p className="mt-2">해당 페이지는 <b className="text-neutral-800">개인정보 보호법</b>에 의거합니다. 본 콘텐츠(정보)를 무단으로 사용·배포할 경우 <b className="text-red-600">개인정보 보호법 위반으로 형사처분</b>을 받을 수 있습니다.</p>
      </>
    ),
  },
  {
    tab: "토큰이란?",
    title: "토큰 1개로 공장 1곳의 연락처를 열람할 수 있어요",
    body: (
      <>
        <p>공장 연락처에는 개인정보가 많이 담겨 있어, <b className="font-semibold text-red-600">무분별한 수집과 도용을 막기 위해 토큰 방식으로 운영</b>하고 있습니다. 조금 불편하시더라도 양해 부탁드립니다.</p>
        <ul className="mt-2 space-y-1">
          <li>· 회원가입하면 <b className="text-neutral-800">토큰 1개</b>를 드려요.</li>
          <li>· <b className="text-neutral-800">토큰 신청</b>으로 하루 최대 3개까지 받을 수 있어요. (신청 후 약 30초 뒤 자동 지급)</li>
          <li>· 한 번 연 연락처는 토큰을 다시 쓰지 않고 계속 볼 수 있어요.</li>
          <li>· 더 많은 토큰이 필요하시면 다온쏘잉시스템으로 문의 부탁드립니다.</li>
        </ul>
      </>
    ),
  },
  {
    tab: "봉제 공장 찾기",
    title: "젊은 브랜드와 숙련된 공장을 잇습니다",
    body: (
      <>
        <p>국내 봉제 공장에는 수십 년 동안 기술을 쌓아 온 숙련된 장인들이 있습니다. 하지만 새로 옷을 만들고 싶은 젊은 브랜드와 디자이너는 믿을 만한 공장을 찾기 어렵고, 공장은 새로운 거래처를 만날 길이 좁습니다.</p>
        <p className="mt-2">다온쏘잉시스템은 오랫동안 봉제 현장과 함께하며 직접 확인한 공장들을 소개해, 두 세대가 자연스럽게 연결되도록 <b className="text-neutral-800">중간 다리 역할</b>을 하겠습니다. 지도에서 지역을 고르거나 업체명으로 나에게 맞는 공장을 찾아보세요.</p>
      </>
    ),
  },
]

function IntroSlides() {
  const [i, setI] = useState(0)
  const start = useRef<number | null>(null)
  // 상자 높이를 지금 보이는 장의 높이에 맞춤 (짧은 장에서 아래가 비지 않게)
  const slides = useRef<(HTMLDivElement | null)[]>([])
  const [h, setH] = useState<number | undefined>(undefined)
  useEffect(() => {
    const el = slides.current[i]
    if (!el) return
    const fit = () => setH(el.offsetHeight)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [i])
  return (
    <div className="mt-5 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
      <div role="tablist" className="flex gap-1 border-b border-neutral-100 p-1.5">
        {INTRO.map((s, k) => (
          <button key={s.tab} role="tab" aria-selected={k === i} onClick={() => setI(k)}
            className={`flex-1 whitespace-nowrap rounded-xl px-2 py-2 text-[13px] font-semibold transition sm:text-sm ${k === i ? "bg-[#396fb7] text-white" : "text-neutral-500 hover:bg-neutral-100"}`}>
            {s.tab}
          </button>
        ))}
      </div>
      <div
        className="overflow-hidden transition-[height] duration-500 ease-out"
        style={{ height: h }}
        onTouchStart={(e) => { start.current = e.touches[0].clientX }}
        onTouchEnd={(e) => {
          if (start.current === null) return
          const dx = e.changedTouches[0].clientX - start.current
          start.current = null
          if (dx < -40) setI((v) => Math.min(INTRO.length - 1, v + 1))
          if (dx > 40) setI((v) => Math.max(0, v - 1))
        }}
      >
        <div className="flex items-start transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
          {INTRO.map((s, k) => (
            <div key={s.tab} ref={(el) => { slides.current[k] = el }} role="tabpanel" aria-hidden={k !== i} className="w-full shrink-0 px-5 py-5 md:px-6">
              <p className={`text-base font-bold md:text-lg ${s.tab === "필독" ? "text-red-600" : ""}`}>{s.title}</p>
              <div className={`mt-2 leading-relaxed text-neutral-600 ${s.tab === "필독" ? "text-[13px]" : "text-sm md:text-[15px]"}`}>{s.body}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-neutral-200 bg-white py-2 pl-2.5 pr-3.5 text-[13px] font-semibold text-neutral-800 shadow-sm hover:bg-neutral-50 sm:gap-1.5 sm:pl-3 sm:pr-4 sm:text-sm">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
      뒤로가기
    </button>
  )
}

/* 공장 카드: 사진은 4:3(가로 4, 세로 3)으로 맞추고 넘치는 부분은 잘라냄, 긴 소개는 칸 안에서 스크롤 */
/**
 * 공장 한 줄: 접힌 상태에서는 사진·업체명·지역·핵심 정보 3가지만 깔끔하게,
 * 누르면 아래로 펼쳐져서 사진 여러 장·소개·주 거래처·연락처를 보여 줘요.
 */
function FactoryRow({ f, c, me, onOpen }: { f: Factory; c?: FactoryContact; me: boolean; onOpen: () => void }) {
  const [open, setOpen] = useState(false)
  const imgs = f.images?.length ? f.images : f.img ? [f.img] : []
  const where = f.sido === OVERSEAS.name ? `🌏 ${f.sigungu || "해외"}` : f.sido ? `${f.sido} ${f.sigungu}` : f.region
  const facts: [string, string][] = [["주력 생산품", f.items], ["최소 수량", f.min_qty], ["경력", f.career]].filter((x): x is [string, string] => !!x[1])
  return (
    <article className={`overflow-hidden rounded-2xl border bg-white shadow-sm transition ${open ? "border-[#396fb7]/40 shadow-md" : "border-neutral-200 hover:border-neutral-300"}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-stretch gap-3 p-3 text-left md:gap-5 md:p-4">
        {/* 사진이 카드 높이를 꽉 채워서 아래 빈 공간이 생기지 않게 */}
        <div className="relative min-h-[96px] w-[104px] shrink-0 self-stretch overflow-hidden rounded-xl bg-neutral-100 sm:w-[150px] md:min-h-[116px] md:w-[180px]">
          <img src={imgs[0] || "/factory-noimage.svg"} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="text-[16px] font-bold leading-snug md:text-[18px]">{f.name}</h3>
            {where && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[11px] text-neutral-600">{where}</span>}
            {c && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">연락처 열람함</span>}
          </div>
          {f.categories?.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {f.categories.map((n) => <span key={n} className="rounded-full bg-[#396fb7]/10 px-2 py-0.5 text-[11px] text-[#2f5f9f]">{CATEGORIES.find((x) => x.name === n)?.emoji} {n}</span>)}
            </div>
          )}
          {facts.length > 0 && (
            <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-0.5 text-[13px] sm:grid-cols-3">
              {facts.map(([k, v]) => (
                <div key={k} className="flex min-w-0 gap-2 sm:block">
                  <dt className="shrink-0 text-[12px] text-neutral-400">{k}</dt>
                  <dd className="truncate font-medium text-neutral-800">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <span className={`flex shrink-0 items-center self-center text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="M6 9l6 6 6-6" /></svg>
        </span>
      </button>

      {open && (
        <div className="grid gap-5 border-t border-neutral-100 bg-neutral-50/70 p-4 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:p-5">
          <div className="overflow-hidden rounded-xl">
            <PhotoSlider images={imgs} alt={f.name} className="aspect-[4/3]" />
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <dl className="space-y-1.5 text-[14px]">
              {f.items && <Row k="주력 생산품" v={f.items} />}
              {f.min_qty && <Row k="최소 수량" v={f.min_qty} />}
              {f.career && <Row k="경력" v={f.career} />}
              {f.clients && <Row k="주 거래처" v={f.clients} />}
            </dl>
            {f.description && (
              <div>
                <p className="text-[12px] font-semibold text-neutral-400">소개</p>
                <p className="mt-1 max-h-56 overflow-y-auto whitespace-pre-line text-[14px] leading-relaxed text-neutral-700 [scrollbar-width:thin]">{f.description}</p>
              </div>
            )}
            <div className="mt-auto">
              {c ? (
                <dl className="space-y-1.5 rounded-xl border border-[#396fb7]/20 bg-white p-4 text-[14px]">
                  {c.manager && <Row k="대표자" v={c.manager} />}
                  {c.phone && <Row k="연락처" v={<a href={`tel:${c.phone}`} className="font-semibold text-[#396fb7]">{c.phone}</a>} />}
                  {c.email && <Row k="이메일" v={<a href={`mailto:${c.email}`} className="break-all text-[#396fb7]">{c.email}</a>} />}
                  {c.address && <Row k="주소" v={(f.sido === OVERSEAS.name ? `${f.sigungu} ${c.address}` : `${f.sido} ${f.sigungu} ${c.address}`).trim()} />}
                  {!c.manager && !c.phone && !c.email && !c.address && <p className="text-neutral-500">등록된 연락처가 없어요</p>}
                </dl>
              ) : (
                <button onClick={onOpen} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#396fb7] py-3 text-sm font-semibold text-white hover:bg-[#2f5f9f]">
                  <LockIcon /> {me ? "토큰 1개로 연락처 보기" : "로그인하고 연락처 보기"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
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
      <dt className="w-[4.5rem] shrink-0 text-neutral-400">{k}</dt>
      <dd className="min-w-0 text-neutral-800">{v}</dd>
    </div>
  )
}

function LockIcon() {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-6 text-neutral-900 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="닫기" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ───────── 토큰 요청 ───────── */
/** 페이지 번호 (1 2 3 … 다음) */
function Pager({ page, pages, onGo }: { page: number; pages: number; onGo: (n: number) => void }) {
  if (pages <= 1) return null
  // 지금 페이지 주변 5개만 번호로
  const start = Math.max(1, Math.min(page - 2, pages - 4))
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i)
  const btn = "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm transition"
  return (
    <nav aria-label="페이지" className="mt-6 flex items-center justify-center gap-1">
      <button disabled={page === 1} onClick={() => onGo(page - 1)} className={`${btn} text-neutral-500 hover:bg-white disabled:opacity-30`} aria-label="이전 페이지">‹ 이전</button>
      {nums.map((n) => (
        <button key={n} onClick={() => onGo(n)} aria-current={n === page ? "page" : undefined}
          className={`${btn} ${n === page ? "bg-[#396fb7] font-semibold text-white" : "text-neutral-600 hover:bg-white"}`}>{n}</button>
      ))}
      <button disabled={page === pages} onClick={() => onGo(page + 1)} className={`${btn} text-neutral-500 hover:bg-white disabled:opacity-30`} aria-label="다음 페이지">다음 ›</button>
    </nav>
  )
}

/** 입력 칸 이름표 (컴포넌트 밖에 둬야 입력할 때 커서가 안 빠져요) */
function L({ t, req, children }: { t: string; req?: boolean; children: React.ReactNode }) {
  return <label className="block text-xs text-neutral-500">{t} {req && <span className="text-red-500">*</span>}{children}</label>
}

/** 공장 등록 신청: 공장 쪽에서 정보를 보내면 관리자가 확인하고 올려 줘요 */
function ApplyModal({ me, onClose, say }: { me: Profile | null; onClose: () => void; say: (m: string) => void }) {
  const [f, setF] = useState({ name: me?.company || "", manager: me?.name || "", phone: me?.phone || "", sido: "", sigungu: "", address: "", items: "", min_qty: "", career: "", clients: "", email: "", description: "" })
  const [imgs, setImgs] = useState<string[]>([])
  const [uploading, setUploading] = useState("")
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  const fmtPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11)
    return d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`
  }
  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return
    const list = Array.from(files).slice(0, 10 - imgs.length)
    for (let i = 0; i < list.length; i++) {
      setUploading(`사진 올리는 중… (${i + 1}/${list.length})`)
      try {
        const url = await uploadApplicationImage(await shrink(list[i]))
        setImgs((a) => [...a, url])
      } catch (e) { say((e as Error).message) }
    }
    setUploading("")
  }
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const need: [string, string][] = [["업체명", f.name], ["대표자(담당자)", f.manager], ["시·도", f.sido], [f.sido === OVERSEAS.name ? "나라" : "시·군·구", f.sigungu], ["나머지 주소", f.address], ["주력 생산품", f.items]]
    const miss = need.find(([, v]) => !v.trim())
    if (miss) return say(`${miss[0]}을(를) 입력해 주세요`)
    if (f.phone.replace(/\D/g, "").length < 9) return say("연락처를 확인해 주세요")
    if (!imgs.length) return say("공장 사진을 1장 이상 올려 주세요")
    if (uploading) return say("사진을 올리는 중이에요. 잠시만 기다려 주세요")
    setBusy(true)
    try {
      const clean = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as typeof f
      await applyFactory({ ...clean, images: imgs })
      setDone(true)
    } catch (x) { say((x as Error).message) } finally { setBusy(false) }
  }
  return (
    <Modal title="공장 등록 신청" onClose={onClose}>
      {done ? (
        <div className="py-8 text-center">
          <p className="text-lg font-bold">신청을 받았어요 🙌</p>
          <p className="mt-2 text-sm leading-relaxed text-neutral-600">다온쏘잉시스템에서 내용을 확인한 뒤 홈페이지에 올려 드려요.<br />필요하면 남겨 주신 연락처로 연락드릴게요.</p>
          <button onClick={onClose} className="mt-6 rounded-lg bg-[#396fb7] px-6 py-2.5 text-sm font-semibold text-white">닫기</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-3 space-y-3">
          <p className="rounded-xl bg-neutral-50 px-4 py-3 text-[13px] leading-relaxed text-neutral-600">
            회원가입 없이 누구나 신청할 수 있어요. 공장 정보를 보내 주시면 확인 후 홈페이지에 <b className="text-neutral-800">무료로</b> 올려 드려요.
            대표자·연락처·상세 주소는 <b className="text-neutral-800">토큰을 사용한 회원에게만</b> 공개돼요.
          </p>

          <p className="pt-1 text-sm font-bold">필수 정보</p>
          <L t="업체명" req><input value={f.name} onChange={set("name")} className={field} /></L>
          <div className="grid grid-cols-2 gap-3">
            <L t="대표자(담당자)" req><input value={f.manager} onChange={set("manager")} className={field} /></L>
            <L t="연락처" req><input value={f.phone} onChange={(e) => setF((x) => ({ ...x, phone: fmtPhone(e.target.value) }))} inputMode="tel" placeholder="010-0000-0000" className={field} /></L>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <L t="시·도" req>
              <select value={f.sido} onChange={set("sido")} className={field}>
                <option value="">선택</option>
                {SIDO.map((x) => <option key={x.code} value={x.name}>{x.name}</option>)}
                <option value={OVERSEAS.name}>{OVERSEAS.name}</option>
              </select>
            </L>
            <L t={f.sido === OVERSEAS.name ? "나라" : "시·군·구"} req><input value={f.sigungu} onChange={set("sigungu")} placeholder={f.sido === OVERSEAS.name ? "예: 베트남" : "예: 중랑구"} className={field} /></L>
          </div>
          <L t="나머지 주소" req><input value={f.address} onChange={set("address")} placeholder="도로명, 건물, 층·호수" className={field} /></L>
          <L t="주력 생산품" req><input value={f.items} onChange={set("items")} placeholder="예: 맨투맨, 후드티, 트레이닝복" className={field} /></L>

          <p className="text-xs text-neutral-500">공장 사진 <span className="text-red-500">*</span> <span className="text-neutral-400">(1장 이상, 최대 10장 · 첫 장이 대표 사진)</span></p>
          <div className="grid grid-cols-4 gap-2">
            {imgs.map((u, i) => (
              <div key={u} className="relative aspect-square overflow-hidden rounded-lg bg-neutral-100">
                <img src={u} alt={`공장 사진 ${i + 1}`} className="h-full w-full object-cover" />
                <button type="button" onClick={() => setImgs((a) => a.filter((x) => x !== u))} aria-label="사진 빼기" className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-xs text-white">✕</button>
                {i === 0 && <span className="absolute bottom-1 left-1 rounded bg-[#396fb7] px-1.5 py-0.5 text-[10px] font-semibold text-white">대표</span>}
              </div>
            ))}
            {imgs.length < 10 && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-neutral-300 text-neutral-400 hover:border-[#396fb7] hover:text-[#396fb7]">
                <span className="text-2xl leading-none">+</span>
                <span className="text-[11px]">사진 추가</span>
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos(e.target.files); e.target.value = "" }} />
              </label>
            )}
          </div>
          {uploading && <p className="text-xs text-[#396fb7]">{uploading}</p>}

          <p className="pt-3 text-sm font-bold">추가 정보 <span className="text-xs font-normal text-neutral-400">(선택)</span></p>
          <div className="grid grid-cols-2 gap-3">
            <L t="최소 수량"><input value={f.min_qty} onChange={set("min_qty")} placeholder="예: 200장" className={field} /></L>
            <L t="경력"><input value={f.career} onChange={set("career")} placeholder="예: 20년" className={field} /></L>
          </div>
          <L t="주 거래처"><input value={f.clients} onChange={set("clients")} className={field} /></L>
          <L t="이메일"><input type="email" value={f.email} onChange={set("email")} className={field} /></L>
          <L t="공장 소개"><textarea rows={4} value={f.description} onChange={set("description")} placeholder="보유 설비, 강점, 작업 가능 품목 등" className={field} /></L>
          <button disabled={busy || !!uploading} className="w-full rounded-lg bg-[#396fb7] py-3 text-sm font-semibold text-white hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "보내는 중…" : "등록 신청하기"}</button>
        </form>
      )}
    </Modal>
  )
}

function RequestModal({ me, onClose, say, onGranted }: { me: Profile; onClose: () => void; say: (m: string) => void; onGranted: () => void }) {
  const [amount, setAmount] = useState(3)
  const [f, setF] = useState({ manager: me.name || "", company: me.company || "", phone: me.phone || "" })
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)
  const [mine, setMine] = useState<TokenRequest[] | null>(null)
  const [wait, setWait] = useState(0) // 자동 지급까지 남은 초
  const load = () => fetchMyRequests().then(setMine).catch(() => setMine([]))
  useEffect(() => { load() }, [])
  // 오늘(한국 시간) 이미 신청한 개수
  const today = new Date().toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })
  const used = (mine || []).filter((r) => r.status !== "rejected" && new Date(r.created_at).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) === today)
    .reduce((n, r) => n + (r.status === "approved" ? r.granted : r.amount), 0)
  const left = Math.max(0, 3 - used)
  const pending = mine?.find((r) => r.status === "pending")
  useEffect(() => { if (left > 0 && amount > left) setAmount(left) }, [left, amount])

  // 신청 30초 뒤 자동 지급
  useEffect(() => {
    if (!pending) return
    const due = new Date(pending.created_at).getTime() + 31000
    const tick = () => {
      const s = Math.max(0, Math.ceil((due - Date.now()) / 1000))
      setWait(s)
      if (s === 0) {
        clearInterval(t)
        claimTokens().then((n) => { if (n > 0) { say(`토큰 ${n}개가 들어왔어요`); onGranted() } load() }).catch(() => load())
      }
    }
    const t = setInterval(tick, 500)
    tick()
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.id])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.manager.trim() || !f.company.trim() || f.phone.replace(/\D/g, "").length < 9) return say("담당자명, 회사명, 연락처를 확인해 주세요")
    setBusy(true)
    try {
      const n = await requestTokens({ amount, manager: f.manager.trim(), company: f.company.trim(), phone: f.phone.trim(), message: msg.trim() })
      say(`토큰 ${n}개를 신청했어요. 30초 뒤에 들어와요`)
      setMsg("")
      load()
    } catch (x) { say((x as Error).message) } finally { setBusy(false) }
  }
  const label = { pending: "지급 대기", approved: "지급됨", rejected: "거절됨" } as const
  const fmtPhone = (v: string) => {
    const d = v.replace(/\D/g, "").slice(0, 11)
    return d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`
  }

  return (
    <Modal title="토큰 신청" onClose={onClose}>
      <p className="mt-3 text-sm text-neutral-600">지금 가진 토큰: <b className="text-[#396fb7]">{me.tokens}개</b> · 공장 연락처 1곳을 볼 때 1개를 써요.</p>
      <ul className="mt-3 space-y-1 rounded-xl bg-neutral-50 px-4 py-3 text-[13px] leading-relaxed text-neutral-600">
        <li>· 토큰은 <b className="text-neutral-800">하루 최대 3개</b>까지 신청할 수 있어요. (오늘 남은 개수: <b className="text-[#396fb7]">{left}개</b>)</li>
        <li>· 신청하면 <b className="text-neutral-800">약 30초 뒤 자동으로</b> 들어와요.</li>
        <li>· 더 많은 토큰이 필요하시면 <b className="text-neutral-800">다온쏘잉시스템으로 문의</b> 부탁드립니다. (아래 '기타 문의'에 남기셔도 돼요)</li>
      </ul>

      {pending ? (
        <div className="mt-4 rounded-xl bg-[#396fb7]/10 px-4 py-4 text-center text-sm text-[#2f5f9f]">
          토큰 <b>{pending.amount}개</b>를 준비하고 있어요{wait > 0 ? <> · <b>{wait}초</b> 남았어요</> : " · 곧 들어와요"}
        </div>
      ) : left === 0 ? (
        <p className="mt-4 rounded-xl bg-neutral-100 px-4 py-3 text-sm text-neutral-600">오늘은 토큰 3개를 모두 신청했어요. 내일 다시 신청하시거나 다온쏘잉시스템으로 문의해 주세요.</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div>
            <p className="text-xs text-neutral-500">신청할 토큰</p>
            <div className="mt-1 flex gap-2">
              {[1, 2, 3].map((n) => (
                <button key={n} type="button" disabled={n > left} onClick={() => setAmount(n)}
                  className={`h-10 flex-1 rounded-lg text-sm font-semibold transition disabled:opacity-30 ${amount === n ? "bg-[#396fb7] text-white" : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"}`}>{n}개</button>
              ))}
            </div>
          </div>
          <label className="block text-xs text-neutral-500">담당자명 <span className="text-red-500">*</span>
            <input required value={f.manager} onChange={(e) => setF({ ...f, manager: e.target.value })} className={field} />
          </label>
          <label className="block text-xs text-neutral-500">회사명 <span className="text-red-500">*</span>
            <input required value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} className={field} />
          </label>
          <label className="block text-xs text-neutral-500">연락처 <span className="text-red-500">*</span>
            <input required inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: fmtPhone(e.target.value) })} placeholder="010-0000-0000" className={field} />
          </label>
          <label className="block text-xs text-neutral-500">기타 문의 <span className="text-neutral-400">(선택)</span>
            <textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="찾으시는 공장 종류, 토큰 추가 요청, 그 밖에 궁금한 점을 자유롭게 남겨 주세요" className={field} />
          </label>
          <button disabled={busy} className="w-full rounded-lg bg-[#396fb7] py-3 text-sm font-semibold text-white hover:bg-[#2f5f9f] disabled:opacity-60">{busy ? "신청하는 중…" : `토큰 ${amount}개 신청하기`}</button>
        </form>
      )}

      {mine && mine.length > 0 && (
        <div className="mt-6">
          <h3 className="text-xs text-neutral-500">신청 기록</h3>
          <ul className="mt-2 divide-y divide-neutral-100 text-sm">
            {mine.slice(0, 5).map((r) => (
              <li key={r.id} className="flex items-center justify-between py-2">
                <span className="text-neutral-500">{new Date(r.created_at).toLocaleDateString("ko-KR")} · {r.amount}개 신청</span>
                <span className={r.status === "approved" ? "text-emerald-600" : r.status === "rejected" ? "text-red-500" : "text-amber-600"}>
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

/** 내 정보 + 회원 탈퇴 */
function MyInfoModal({ me, onClose, onDeleted, say }: { me: Profile; onClose: () => void; onDeleted: () => void; say: (m: string) => void }) {
  const [step, setStep] = useState<"info" | "confirm">("info")
  const [busy, setBusy] = useState(false)
  const del = async () => {
    setBusy(true)
    try { await deleteMyAccount(); onDeleted() } catch (e) { say((e as Error).message) } finally { setBusy(false) }
  }
  const Row = ({ k, v }: { k: string; v: string }) => (
    <div className="flex gap-3 py-2 text-sm"><span className="w-16 shrink-0 text-neutral-500">{k}</span><span className="min-w-0 break-all">{v || "-"}</span></div>
  )
  return (
    <Modal title={step === "info" ? "내 정보" : "회원 탈퇴"} onClose={onClose}>
      {step === "info" ? (
        <>
          <div className="divide-y divide-neutral-100">
            <Row k="이름" v={me.name} />
            <Row k="회사명" v={me.company} />
            <Row k="휴대전화" v={me.phone} />
            <Row k="이메일" v={me.email} />
            <Row k="토큰" v={`${me.tokens}개`} />
          </div>
          <button onClick={() => setStep("confirm")} className="mt-6 text-xs text-neutral-400 underline underline-offset-2 hover:text-red-500">회원 탈퇴</button>
        </>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-neutral-700">탈퇴하면 아래 내용이 <b className="text-red-600">모두 지워지고 되돌릴 수 없어요.</b></p>
          <ul className="mt-3 space-y-1 rounded-xl bg-neutral-50 p-4 text-sm text-neutral-600">
            <li>· 회원 정보 (이름, 회사명, 연락처, 이메일)</li>
            <li>· 남은 토큰 <b className="text-neutral-800">{me.tokens}개</b></li>
            <li>· 열람한 공장 연락처 기록과 토큰 신청 기록</li>
          </ul>
          <div className="mt-6 flex gap-2">
            <button onClick={() => setStep("info")} className="flex-1 rounded-lg border border-neutral-200 py-3 text-sm font-semibold">취소</button>
            <button onClick={del} disabled={busy} className="flex-1 rounded-lg bg-red-600 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60">{busy ? "탈퇴하는 중…" : "탈퇴하기"}</button>
          </div>
        </>
      )}
    </Modal>
  )
}
