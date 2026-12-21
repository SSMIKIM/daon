"use client"

import type React from "react"
import { useState } from "react"
import { type ProductInput, type SheetRow, type SpecItem, uploadImage } from "@/lib/supabase"
import { shrink } from "@/lib/image"

/* 제품 상세 페이지에 나오는 칸들 (관리자 제품 수정 창 아래쪽) */

export const SPEC_ICONS: { key: string; name: string }[] = [
  { key: "needle", name: "바늘" },
  { key: "hook", name: "가마" },
  { key: "feed", name: "이송" },
  { key: "scissors", name: "가위(사절)" },
  { key: "oil", name: "오일(급유)" },
  { key: "paint", name: "롤러(도색)" },
  { key: "speed", name: "속도" },
  { key: "power", name: "전원" },
  { key: "gear", name: "톱니(설정)" },
  { key: "ruler", name: "자(크기)" },
  { key: "thread", name: "실" },
  { key: "check", name: "체크" },
]
const DEFAULT_SPECS: SpecItem[] = [
  { icon: "needle", label: "바늘크기", value: "" },
  { icon: "hook", label: "가마", value: "" },
  { icon: "feed", label: "이송방식", value: "" },
  { icon: "scissors", label: "사절여부", value: "" },
  { icon: "oil", label: "급유방식", value: "" },
  { icon: "paint", label: "도색여부", value: "" },
]
const DEFAULT_SHEET = ["모델명", "전압", "최대속도", "주파수", "에어", "커튼 모양", "봉제 작업 반경", "무게", "패널"]

function move<T>(a: T[], i: number, d: -1 | 1): T[] {
  const b = [...a]
  const j = i + d
  if (j < 0 || j >= b.length) return b
  ;[b[i], b[j]] = [b[j], b[i]]
  return b
}

const small = "h-7 w-7 shrink-0 rounded-md bg-[#2a2a2a] text-xs text-neutral-300 hover:bg-[#333] disabled:opacity-25"

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-xl border border-[#2c2c2c] p-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      {hint && <p className="mt-0.5 text-xs text-neutral-500">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function DetailFields({ d, setD }: { d: ProductInput; setD: React.Dispatch<React.SetStateAction<ProductInput>> }) {
  const [msg, setMsg] = useState("")
  const specs = d.specs || []
  const sheet = d.sheet || []
  const details = d.details || []
  const setSpecs = (f: (a: SpecItem[]) => SpecItem[]) => setD((x) => ({ ...x, specs: f(x.specs || []) }))
  const setSheet = (f: (a: SheetRow[]) => SheetRow[]) => setD((x) => ({ ...x, sheet: f(x.sheet || []) }))
  const setDetails = (f: (a: string[]) => string[]) => setD((x) => ({ ...x, details: f(x.details || []) }))

  const upDetails = async (files: FileList | null) => {
    if (!files?.length) return
    const list = Array.from(files).sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }))
    for (let i = 0; i < list.length; i++) {
      setMsg(`상세 이미지 올리는 중… (${i + 1}/${list.length})`)
      try {
        const url = await uploadImage(await shrink(list[i], 2400))
        setDetails((a) => [...a, url])
      } catch (e) {
        setMsg((e as Error).message)
        return
      }
    }
    setMsg("")
  }
  const upDims = async (f?: File) => {
    if (!f) return
    setMsg("외형 치수 이미지 올리는 중…")
    try {
      const url = await uploadImage(await shrink(f, 2400))
      setD((x) => ({ ...x, dims: url }))
      setMsg("")
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <>
      <p className="mt-8 border-t border-[#2a2a2a] pt-5 text-sm font-bold text-[#6f9ee0]">상세 페이지</p>
      <p className="mt-1 text-xs text-neutral-500">화면 순서: 유튜브 영상 → 제품명·설명 → 아이콘 사양 → 상세 이미지 → 제품 사양(외형 치수·사양 표) → 상담 버튼</p>
      {msg && <p className="mt-2 text-xs text-amber-300">{msg}</p>}

      {/* 1. 아이콘 사양 */}
      <Section title="① 아이콘 사양" hint="아이콘 · 작은 글씨(항목) · 파란 글씨(내용). 홈페이지에는 한 줄에 3개씩 나와요.">
        <div className="space-y-2">
          {specs.map((x, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white">
                <img src={`/spec-icons/${x.icon}.svg`} alt="" className="h-7 w-7" />
              </span>
              <select value={x.icon} onChange={(e) => setSpecs((a) => a.map((y, k) => (k === i ? { ...y, icon: e.target.value } : y)))} className="w-28 shrink-0 rounded-lg bg-[#2a2a2a] px-2 py-2 text-xs outline-none">
                {SPEC_ICONS.map((o) => <option key={o.key} value={o.key}>{o.name}</option>)}
              </select>
              <input placeholder="항목 (예: 바늘크기)" value={x.label} onChange={(e) => setSpecs((a) => a.map((y, k) => (k === i ? { ...y, label: e.target.value } : y)))} className="w-32 shrink-0 rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              <input placeholder={i === 0 ? "내용 (예: 9번 ~ 16번)" : "내용"} value={x.value} onChange={(e) => setSpecs((a) => a.map((y, k) => (k === i ? { ...y, value: e.target.value } : y)))} className="min-w-0 flex-1 rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              <button type="button" className={small} disabled={i === 0} onClick={() => setSpecs((a) => move(a, i, -1))} aria-label="위로">▲</button>
              <button type="button" className={small} disabled={i === specs.length - 1} onClick={() => setSpecs((a) => move(a, i, 1))} aria-label="아래로">▼</button>
              <button type="button" className={`${small} text-red-400`} onClick={() => setSpecs((a) => a.filter((_, k) => k !== i))} aria-label="빼기">✕</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setSpecs((a) => [...a, { icon: "check", label: "", value: "" }])} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">+ 한 칸 추가</button>
          {specs.length === 0 && <button type="button" onClick={() => setSpecs(() => DEFAULT_SPECS.map((x) => ({ ...x })))} className="rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">기본 6칸 넣기 (바늘크기·가마·이송방식·사절여부·급유방식·도색여부)</button>}
        </div>
      </Section>

      {/* 2. 상세 이미지 */}
      <Section title="② 상세 이미지" hint="직접 만든 상세페이지 이미지를 올려 주세요. 위에서부터 순서대로 이어서 나와요. 여러 장을 한 번에 고르면 파일 이름 순서로 들어가요. (아이폰 가로 사진 비율 4:3, 가로 1200px 이상 권장)">
        <div className="space-y-2">
          {details.map((u, i) => (
            <div key={u + i} className="flex items-center gap-3 rounded-lg bg-[#232323] p-2">
              <span className="w-6 text-center text-xs text-neutral-400">{i + 1}</span>
              <img src={u} alt="" className="h-16 w-24 shrink-0 rounded-md bg-white object-cover" />
              <span className="min-w-0 flex-1 truncate text-xs text-neutral-500">{u.split("/").pop()}</span>
              <button type="button" className={small} disabled={i === 0} onClick={() => setDetails((a) => move(a, i, -1))} aria-label="위로">▲</button>
              <button type="button" className={small} disabled={i === details.length - 1} onClick={() => setDetails((a) => move(a, i, 1))} aria-label="아래로">▼</button>
              <button type="button" className={`${small} text-red-400`} onClick={() => setDetails((a) => a.filter((_, k) => k !== i))} aria-label="빼기">✕</button>
            </div>
          ))}
        </div>
        <label className="mt-3 inline-block cursor-pointer rounded-lg bg-[#396fb7] px-3 py-2 text-xs font-semibold hover:bg-[#2f5f9f]">
          + 상세 이미지 올리기 (여러 장 가능)
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { upDetails(e.target.files); e.target.value = "" }} />
        </label>
      </Section>

      {/* 3. 외형 치수 */}
      <Section title="③ 외형 치수 이미지" hint="정면·측면 사진에 치수(mm)를 표시한 이미지 1장. 없으면 빼고 사양 표만 나와요.">
        <div className="flex items-center gap-3">
          <div className="h-20 w-36 shrink-0 overflow-hidden rounded-lg bg-white">
            {d.dims ? <img src={d.dims} alt="" className="h-full w-full object-contain" /> : <p className="mt-7 text-center text-[11px] text-neutral-400">없음</p>}
          </div>
          <label className="cursor-pointer rounded-lg bg-[#396fb7] px-3 py-2 text-xs font-semibold hover:bg-[#2f5f9f]">
            {d.dims ? "바꾸기" : "올리기"}
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { upDims(e.target.files?.[0]); e.target.value = "" }} />
          </label>
          {d.dims && <button type="button" onClick={() => setD((x) => ({ ...x, dims: "" }))} className="rounded-lg px-2 py-2 text-xs text-neutral-400 hover:bg-[#2a2a2a]">빼기</button>}
        </div>
      </Section>

      {/* 4. 사양 표 */}
      <Section title="④ 제품 사양 표" hint="항목 : 내용. 홈페이지에는 두 줄(왼쪽·오른쪽)로 나눠서 보여요.">
        <div className="space-y-2">
          {sheet.map((x, i) => (
            <div key={i} className="flex items-center gap-2">
              <input placeholder="항목" value={x.k} onChange={(e) => setSheet((a) => a.map((y, k) => (k === i ? { ...y, k: e.target.value } : y)))} className="w-36 shrink-0 rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              <span className="text-neutral-500">:</span>
              <input placeholder="내용" value={x.v} onChange={(e) => setSheet((a) => a.map((y, k) => (k === i ? { ...y, v: e.target.value } : y)))} className="min-w-0 flex-1 rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              <button type="button" className={small} disabled={i === 0} onClick={() => setSheet((a) => move(a, i, -1))} aria-label="위로">▲</button>
              <button type="button" className={small} disabled={i === sheet.length - 1} onClick={() => setSheet((a) => move(a, i, 1))} aria-label="아래로">▼</button>
              <button type="button" className={`${small} text-red-400`} onClick={() => setSheet((a) => a.filter((_, k) => k !== i))} aria-label="빼기">✕</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => setSheet((a) => [...a, { k: "", v: "" }])} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">+ 한 줄 추가</button>
          {sheet.length === 0 && (
            <button type="button" onClick={() => setSheet(() => DEFAULT_SHEET.map((k) => ({ k, v: k === "모델명" ? d.model : "" })))} className="rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">기본 항목 넣기 (모델명·전압·최대속도 …)</button>
          )}
        </div>
      </Section>
    </>
  )
}
