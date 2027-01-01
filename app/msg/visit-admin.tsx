"use client"

import { useEffect, useState } from "react"
import { rpc } from "@/lib/supabase"
import { No, Pager, usePaged } from "./pager"

/* ───────── 방문자 통계 (관리자) ───────── */
interface Stats {
  today: number
  today_views: number
  yesterday: number
  total: number
  total_views: number
  since: string | null
  daily: { day: string; visitors: number; views: number }[]
  pages: { path: string; views: number; visitors: number }[]
}

const PERIODS = [
  { label: "오늘", days: 1 },
  { label: "7일", days: 7 },
  { label: "30일", days: 30 },
  { label: "전체", days: null },
] as const

/** 기록된 주소를 알아보기 쉬운 이름으로 */
function pageName(path: string) {
  if (path === "/") return "홈 (메인)"
  if (path.startsWith("/제품/")) return "제품 · " + path.slice(4)
  const map: Record<string, string> = {
    "/factory": "봉제 공장",
    "/factory/login": "봉제 공장 · 로그인",
    "/factory/signup": "봉제 공장 · 회원가입",
  }
  return map[path] || path
}

const n = (x: number) => x.toLocaleString("ko-KR")
const md = (d: string) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`

export function VisitAdmin({ onLogout }: { onLogout: () => void }) {
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>(PERIODS[2])
  const [s, setS] = useState<Stats | null>(null)
  const [err, setErr] = useState("")
  const [excluded, setExcluded] = useState(true)

  useEffect(() => {
    try { setExcluded(localStorage.getItem("daon_admin") === "1") } catch {}
  }, [])
  useEffect(() => {
    setErr("")
    rpc<Stats>("visit_stats", { p_days: period.days })
      .then(setS)
      .catch((e) => {
        const m = (e as Error).message
        if (/로그인/.test(m)) onLogout()
        setErr(/visit_stats|function/.test(m) ? "방문자 기록 설정이 아직 안 됐어요" : m)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period])

  const toggleExclude = () => {
    try {
      if (excluded) localStorage.removeItem("daon_admin")
      else localStorage.setItem("daon_admin", "1")
      setExcluded(!excluded)
    } catch {}
  }

  const pgV = usePaged(s?.pages || [], 10, period.label)
  if (err) return <p className="mt-8 rounded-2xl bg-[#1c1c1c] p-8 text-center text-sm text-red-400">{err}</p>
  if (!s) return <p className="mt-8 text-sm text-neutral-400">불러오는 중…</p>

  const max = Math.max(1, ...s.daily.map((d) => d.visitors))
  const card = "rounded-2xl bg-[#1c1c1c] p-5"

  return (
    <div className="mt-6 space-y-4">
      {/* 숫자 카드 */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className={card}>
          <p className="text-xs text-neutral-400">오늘 방문자</p>
          <p className="mt-1 text-3xl font-bold">{n(s.today)}<span className="ml-1 text-base font-normal text-neutral-400">명</span></p>
          <p className="mt-1 text-xs text-neutral-500">어제 {n(s.yesterday)}명</p>
        </div>
        <div className={card}>
          <p className="text-xs text-neutral-400">누적 방문자</p>
          <p className="mt-1 text-3xl font-bold">{n(s.total)}<span className="ml-1 text-base font-normal text-neutral-400">명</span></p>
          <p className="mt-1 text-xs text-neutral-500">{s.since ? `${s.since.replaceAll("-", ".")}부터` : "아직 기록 없음"}</p>
        </div>
        <div className={card}>
          <p className="text-xs text-neutral-400">오늘 본 페이지 수</p>
          <p className="mt-1 text-3xl font-bold">{n(s.today_views)}<span className="ml-1 text-base font-normal text-neutral-400">회</span></p>
        </div>
        <div className={card}>
          <p className="text-xs text-neutral-400">전체 본 페이지 수</p>
          <p className="mt-1 text-3xl font-bold">{n(s.total_views)}<span className="ml-1 text-base font-normal text-neutral-400">회</span></p>
        </div>
      </div>

      {/* 최근 30일 그래프 */}
      <div className={card}>
        <p className="text-sm font-semibold">최근 30일 방문자</p>
        <div className="mt-4 flex h-40 items-end gap-[3px]">
          {s.daily.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
              <div className="rounded-t bg-[#396fb7] transition group-hover:bg-[#5b8fd6]" style={{ height: `${(d.visitors / max) * 100}%`, minHeight: d.visitors ? 3 : 1 }} />
              <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-white px-2 py-1 text-[11px] text-black shadow group-hover:block">
                {md(d.day)} · {n(d.visitors)}명 · {n(d.views)}회
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-neutral-500">
          <span>{s.daily[0] && md(s.daily[0].day)}</span>
          <span>오늘</span>
        </div>
      </div>

      {/* 페이지별 */}
      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">어떤 페이지를 봤나요</p>
          <div className="flex gap-1 rounded-lg bg-[#262626] p-1">
            {PERIODS.map((p) => (
              <button key={p.label} onClick={() => setPeriod(p)} className={`rounded-md px-3 py-1 text-xs font-semibold ${p === period ? "bg-[#396fb7] text-white" : "text-neutral-400 hover:text-white"}`}>{p.label}</button>
            ))}
          </div>
        </div>
        <table className="mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-neutral-500">
              <th className="w-9 py-2 font-normal" />
              <th className="py-2 font-normal">페이지</th>
              <th className="w-20 py-2 text-right font-normal">본 횟수</th>
              <th className="w-20 py-2 text-right font-normal">방문자</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#262626]">
            {pgV.items.map((p, j) => (
              <tr key={p.path}>
                <td className="py-2 pr-2"><No n={pgV.start + j + 1} /></td>
                <td className="py-2 pr-2">{pageName(p.path)}</td>
                <td className="py-2 text-right tabular-nums">{n(p.views)}</td>
                <td className="py-2 text-right tabular-nums text-neutral-400">{n(p.visitors)}명</td>
              </tr>
            ))}
            {s.pages.length === 0 && (
              <tr><td colSpan={4} className="py-8 text-center text-neutral-500">이 기간에 기록이 없어요</td></tr>
            )}
          </tbody>
        </table>
        <Pager page={pgV.page} pages={pgV.pages} onPage={pgV.setPage} />
      </div>

      {/* 관리자 기기 빼기 */}
      <div className={`${card} flex flex-wrap items-center justify-between gap-3 text-sm`}>
        <div>
          <p className={excluded ? "text-emerald-400" : "text-amber-300"}>{excluded ? "✓ 이 기기는 방문자 수에서 빠져 있어요" : "이 기기도 방문자 수에 들어가고 있어요"}</p>
          <p className="mt-1 text-xs text-neutral-500">관리자 페이지에 로그인한 기기는 자동으로 빠져요. 휴대폰 등 다른 기기도 한 번 로그인하면 빠져요.</p>
        </div>
        <button onClick={toggleExclude} className="rounded-lg bg-[#2a2a2a] px-3 py-2 text-xs hover:bg-[#333]">{excluded ? "다시 포함하기" : "이 기기 빼기"}</button>
      </div>

      <p className="px-1 text-xs leading-relaxed text-neutral-500">
        한 사람이 하루에 여러 번 들어와도 그날은 1명으로 세요. 누적 방문자는 날마다 센 방문자를 더한 수예요. 이름·연락처 같은 개인정보는 저장하지 않아요.
      </p>
    </div>
  )
}
