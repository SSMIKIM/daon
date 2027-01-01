"use client"

import { useEffect, useState } from "react"

/** 목록을 10개씩 나눠 보여 주기. resetKey가 바뀌면(분류 바꿈 등) 1쪽으로 */
export function usePaged<T>(list: T[], per = 10, resetKey: unknown = null) {
  const [page, setPage] = useState(1)
  useEffect(() => { setPage(1) }, [resetKey])
  const pages = Math.max(1, Math.ceil(list.length / per))
  const cur = Math.min(page, pages)
  const start = (cur - 1) * per
  return { page: cur, setPage, pages, start, items: list.slice(start, start + per) }
}

/** 왼쪽 연번 */
export function No({ n }: { n: number }) {
  return <span className="w-7 shrink-0 text-right text-xs tabular-nums text-neutral-500">{n}</span>
}

/** 쪽 넘기기: 이전 · 1 2 3 · 다음 */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null
  const from = Math.max(1, Math.min(page - 2, pages - 4)), to = Math.min(pages, from + 4)
  const nums = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const btn = "h-8 min-w-8 rounded-lg px-2 text-xs font-semibold"
  return (
    <div className="mt-3 flex items-center justify-center gap-1">
      <button disabled={page === 1} onClick={() => onPage(page - 1)} className={`${btn} bg-[#1c1c1c] text-neutral-300 hover:bg-[#2a2a2a] disabled:opacity-30`}>이전</button>
      {from > 1 && <span className="px-1 text-xs text-neutral-500">…</span>}
      {nums.map((n) => (
        <button key={n} onClick={() => onPage(n)} className={`${btn} ${n === page ? "bg-[#396fb7] text-white" : "bg-[#1c1c1c] text-neutral-300 hover:bg-[#2a2a2a]"}`}>{n}</button>
      ))}
      {to < pages && <span className="px-1 text-xs text-neutral-500">…</span>}
      <button disabled={page === pages} onClick={() => onPage(page + 1)} className={`${btn} bg-[#1c1c1c] text-neutral-300 hover:bg-[#2a2a2a] disabled:opacity-30`}>다음</button>
      <span className="ml-2 text-xs text-neutral-500">{page} / {pages}쪽</span>
    </div>
  )
}
