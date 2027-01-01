"use client"

import type React from "react"
import { useEffect, useRef, useState } from "react"
import { type DimBox, type DimFig, type DimLay, type GalleryItem, type ProductInput, type QnaItem, type SheetRow, uploadImage } from "@/lib/supabase"
import { shrink, trimToObject } from "@/lib/image"

/* 제품 상세 페이지에 나오는 칸들 (관리자 제품 수정 창 아래쪽) */

/** 간단 스펙에 쓸 수 있는 항목 (이 중 6개를 골라요) */
export const HL_OPTIONS = ["최대 속도", "작업 반경", "바늘 크기", "가마", "이송 방식", "사절 여부", "급유 방식", "모델명", "전압", "주파수", "에어", "커튼 모양", "무게", "패널"]
/** 홈페이지와 같은 아이콘 (source.html 의 hlIcon 그대로) */
// prettier-ignore
const hlIconHtml: (k: string) => string = new Function("return " + 'function(k){k=String(k||\'\');\n  /* 직접 만든 일러스트 아이콘 (바늘 크기·가마·이송 방식·사절 여부·급유 방식) */\n  const IMG=/바늘|니들/.test(k)?\'needle\':/가마|후크|훅/.test(k)?\'hook\':/이송|피드/.test(k)?\'feed\':/사절|커터|컷/.test(k)?\'cut\':/급유|오일|주유/.test(k)?\'oil\':\'\';\n  if(IMG)return `<img src="/home/img/hl/${IMG}.png" alt="">`;\n  const P={speed:\'<path d="M4 15a8 8 0 1 1 16 0"/><path d="M12 15l4-4"/><circle cx="12" cy="15" r="1.2" fill="currentColor"/>\',\n    area:\'<rect x="4" y="6" width="16" height="12" rx="1.5"/><path d="M8 10h3M8 10v3M16 14h-3M16 14v-3"/>\',\n    needle:\'<path d="M12 3v14"/><path d="M12 17l-1.2 4h2.4z" fill="currentColor"/><ellipse cx="12" cy="6" rx="1.2" ry="2"/>\',\n    air:\'<path d="M3 9h11a3 3 0 1 0-3-3"/><path d="M3 14h15a3 3 0 1 1-3 3"/>\',\n    panel:\'<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M9 20h6M12 16v4"/><path d="M8 9h4M8 12h8"/>\',\n    memory:\'<rect x="6" y="4" width="12" height="16" rx="1.5"/><path d="M9 8h6M9 12h6M9 16h3"/>\',\n    volt:\'<path d="M13 3L6 13h5l-1 8 7-10h-5z"/>\',\n    weight:\'<path d="M7 9h10l2 11H5z"/><circle cx="12" cy="6" r="2"/>\',\n    size:\'<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/>\',\n    info:\'<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/>\',\n    model:\'<path d="M4 12V5a1 1 0 0 1 1-1h7l8 8-8 8z"/><circle cx="8.5" cy="8.5" r="1.3"/>\',\n    freq:\'<path d="M3 12c1.5-5 3.5-5 5 0s3.5 5 5 0 3.5-5 5 0 2 3 3 3"/>\',\n    curtain:\'<path d="M3 4h18"/><path d="M5 4c0 6 1 11 4 16M19 4c0 6-1 11-4 16"/><path d="M12 4v16"/>\'};\n  const key=/모델/.test(k)?\'model\':/주파수|hz/i.test(k)?\'freq\':/커튼/.test(k)?\'curtain\':/속도|rpm|spm/i.test(k)?\'speed\':/반경|영역|작업/.test(k)?\'area\':/에어|공기|압/.test(k)?\'air\':/패널|화면|모니터|터치/.test(k)?\'panel\':/패턴|저장|메모리/.test(k)?\'memory\':/전압|전원|전력|볼트/.test(k)?\'volt\':/무게|중량/.test(k)?\'weight\':/크기|치수|사이즈/.test(k)?\'size\':\'info\';\n  /* 같은 느낌으로: 둥근 네모 테두리 안에 검은 선 그림 */\n  return `<svg viewBox="0 0 44 44" fill="none" stroke="#2c2c2e" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="2.5" width="39" height="39" rx="7" stroke-width="1.1"/><g transform="translate(8.4 8.4) scale(1.15)" stroke-width="1.1">${P[key]}</g></svg>`}')()
const HL_ICON: Record<string, string> = { "바늘 크기": "needle", "가마": "hook", "이송 방식": "feed", "사절 여부": "cut", "급유 방식": "oil" }
const DEFAULT_SHEET = ["모델명", "전압", "최대속도", "주파수", "에어", "커튼 모양", "봉제 작업 반경", "무게", "패널"]

/** 예전에 붙인 크기 표시(#w=..)를 떼고 사진 주소만 */
export function parseSz(u: string) {
  const m = (u || "").match(/^(.*?)(?:#w=(\d+))?$/)
  return { src: m ? m[1] : u, w: Math.min(100, Math.max(20, Number(m?.[2]) || 100)) }
}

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

export function DetailFields({ d, setD, tplLabels }: { d: ProductInput; setD: React.Dispatch<React.SetStateAction<ProductInput>>; tplLabels?: DimLay }) {
  const [msg, setMsg] = useState("")
  const sheet = d.sheet || []
  const details = d.details || []
  const setSheet = (f: (a: SheetRow[]) => SheetRow[]) => setD((x) => ({ ...x, sheet: f(x.sheet || []) }))
  const hl = d.highlights || []
  const df: DimFig = d.dimfig || {}
  const setDf = (patch: Partial<DimFig>) => setD((x) => ({ ...x, dimfig: { ...(x.dimfig || {}), ...patch } }))
  const upDimPhoto = async (which: "front" | "side", f?: File) => {
    if (!f) return
    setMsg(which === "front" ? "정면 사진 맞추는 중…" : "측면 사진 맞추는 중…")
    try {
      const t = await trimToObject(f)
      const url = await uploadImage(t.file)
      setDf(which === "front" || !df.bg ? { [which]: url, bg: t.bg } : { [which]: url })
      setMsg("")
    } catch (e) {
      setMsg((e as Error).message)
    }
  }
  const gallery = d.gallery || []
  const [hlDraft, setHlDraft] = useState<Record<string, string>>({})
  const qna: QnaItem[] = d.qna || []
  const setQna = (f: (a: QnaItem[]) => QnaItem[]) => setD((x) => ({ ...x, qna: f(x.qna || []) }))
  const setHl = (f: (a: SheetRow[]) => SheetRow[]) => setD((x) => ({ ...x, highlights: f(x.highlights || []).slice(0, 24) }))
  const setGal = (f: (a: GalleryItem[]) => GalleryItem[]) => setD((x) => ({ ...x, gallery: f(x.gallery || []) }))

  const upGallery = async (files: FileList | null) => {
    if (!files?.length) return
    const list = Array.from(files).sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }))
    for (let i = 0; i < list.length; i++) {
      setMsg(`제품 정보 사진 올리는 중… (${i + 1}/${list.length})`)
      try {
        const url = await uploadImage(await shrink(list[i], 1800))
        setGal((a) => [...a, { img: url, title: "", text: "" }])
      } catch (e) {
        setMsg((e as Error).message)
        return
      }
    }
    setMsg("")
  }
  const swapImg = async (i: number, f?: File) => {
    if (!f) return
    setMsg("사진 바꾸는 중…")
    try {
      const url = await uploadImage(await shrink(f, 1800))
      setGal((a) => a.map((y, k) => (k === i ? { ...y, img: url } : y)))
      setMsg("")
    } catch (e) {
      setMsg((e as Error).message)
    }
  }
  const upDims = async (f?: File) => {
    if (!f) return
    setMsg("외형 치수 이미지 올리는 중…")
    try {
      const url = await uploadImage(await shrink(f, 1800))
      setD((x) => ({ ...x, dims: url }))
      setMsg("")
    } catch (e) {
      setMsg((e as Error).message)
    }
  }

  return (
    <>
      <p className="mt-8 border-t border-[#2a2a2a] pt-5 text-sm font-bold text-[#6f9ee0]">상세 페이지</p>
      <p className="mt-1 text-xs text-neutral-500">화면 순서: 사진(모델명)·제품명·영문명·설명 → ① 간단 스펙 → ② 제품 정보(동영상 보기 + 사진) → ③ 제품 크기(외형 치수 그림) → ⑤ Q&A. 비공개 제품은 사진·제품명·설명·동영상 보기만 보여요.</p>
      {msg && <p className="mt-2 text-xs text-amber-300">{msg}</p>}

      {/* ① 간단 스펙 */}
      <Section title="① 간단 스펙 (원하는 만큼 고르기)" hint="제품명 아래 칸에 아이콘과 함께 나와요. 6개가 넘으면 옆으로 넘겨 보고 아래에 점 표시가 생겨요. ④ 사양 표에 적은 항목도 여기서 고를 수 있고, 내용이 자동으로 채워져요.">
        {(() => {
          // 고른 항목(순서대로) + 안 고른 항목
          const chosen = hl.map((x) => x.k)
          // 고를 수 있는 항목: 기본 항목 + 이 제품 ④ 사양 표의 항목 (같은 뜻은 하나로)
          const norm = (k: string) => k.replace(/\s/g, "")
          const opts = [...HL_OPTIONS]
          for (const r of sheet) if (r.k.trim() && !opts.some((o) => norm(o) === norm(r.k))) opts.push(r.k.trim())
          const sheetVal = (k: string) => sheet.find((r) => norm(r.k) === norm(k))?.v || ""
          const rows = [...chosen.filter((k) => opts.includes(k)), ...opts.filter((k) => !chosen.includes(k))]
          const old = hl.filter((x) => !opts.includes(x.k))
          const toggle = (k: string) => setHl((a) => (a.some((x) => x.k === k) ? a.filter((x) => x.k !== k) : [...a, { k, v: hlDraft[k] ?? sheetVal(k) }]))
          return (
            <>
              <p className="mb-2 text-xs font-semibold text-emerald-400">{hl.length}개 선택{hl.length > 6 ? " · 홈페이지에서 옆으로 넘겨 봐요" : ""}</p>
              <div className="space-y-2">
                {rows.map((k) => {
                  const idx = hl.findIndex((x) => x.k === k), on = idx >= 0
                  const val = on ? hl[idx].v : hlDraft[k] ?? sheetVal(k)
                  return (
                    <div key={k} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${on ? "bg-[#232a35]" : "opacity-60"}`}>
                      <input type="checkbox" checked={on} onChange={() => toggle(k)} className="h-4 w-4 shrink-0 accent-[#396fb7]" />
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-white p-0.5 [&>img]:h-full [&>svg]:h-full" dangerouslySetInnerHTML={{ __html: hlIconHtml(k) }} />
                      <span className="w-20 shrink-0 text-sm">{k}</span>
                      <input placeholder={k === "사절 여부" ? "O 또는 X" : "내용"} value={val}
                        onChange={(e) => { const v = e.target.value; setHlDraft((m) => ({ ...m, [k]: v })); if (on) setHl((a) => a.map((y) => (y.k === k ? { ...y, v } : y))) }}
                        className="min-w-0 flex-1 rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
                      <button type="button" className={small} disabled={!on || idx === 0} onClick={() => setHl((a) => move(a, idx, -1))} aria-label="앞으로">▲</button>
                      <button type="button" className={small} disabled={!on || idx === hl.length - 1} onClick={() => setHl((a) => move(a, idx, 1))} aria-label="뒤로">▼</button>
                    </div>
                  )
                })}
              </div>
              {old.length > 0 && (
                <div className="mt-3 rounded-lg bg-[#2a2320] p-2 text-xs text-amber-200">
                  예전에 넣은 항목: {old.map((x) => `${x.k}(${x.v})`).join(", ")}
                  <button type="button" onClick={() => setHl((a) => a.filter((x) => opts.includes(x.k)))} className="ml-2 rounded bg-[#3a2f28] px-2 py-0.5 hover:bg-[#4a3a30]">지우기</button>
                </div>
              )}
              <p className="mt-2 text-xs text-neutral-500">체크한 항목이 ▲▼ 순서대로 홈페이지에 나와요.</p>
            </>
          )
        })()}
      </Section>

      {/* ② 제품 정보 갤러리 */}
      <Section title="② 제품 정보 (사진, 옆으로 넘기기)" hint="제목 아래에 빨간 '동영상 보기 ▶' 링크가 생겨요(위 '유튜브 링크' 칸에 주소를 넣으면). 가로 사진(16:10 정도)이 잘 맞아요. 제목은 굵게, 설명은 회색으로 이어서 나와요.">
        <div className="space-y-3">
          {gallery.map((x, i) => (
            <div key={x.img + i} className="flex gap-3 rounded-lg bg-[#232323] p-2">
              <span className="w-5 pt-1 text-center text-xs text-neutral-400">{i + 1}</span>
              <label className="relative h-20 w-32 shrink-0 cursor-pointer overflow-hidden rounded-md bg-black" title="눌러서 사진 바꾸기">
                <img src={x.img} alt="" className="h-full w-full object-cover" />
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { swapImg(i, e.target.files?.[0]); e.target.value = "" }} />
              </label>
              <div className="min-w-0 flex-1 space-y-1.5">
                <input placeholder="제목 (예: 자동 공급 장치.)" value={x.title} onChange={(e) => setGal((a) => a.map((y, k) => (k === i ? { ...y, title: e.target.value } : y)))} className="w-full rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
                <textarea rows={2} placeholder="설명" value={x.text} onChange={(e) => setGal((a) => a.map((y, k) => (k === i ? { ...y, text: e.target.value } : y)))} className="w-full rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" className={small} disabled={i === 0} onClick={() => setGal((a) => move(a, i, -1))} aria-label="위로">▲</button>
                <button type="button" className={small} disabled={i === gallery.length - 1} onClick={() => setGal((a) => move(a, i, 1))} aria-label="아래로">▼</button>
                <button type="button" className={`${small} text-red-400`} onClick={() => setGal((a) => a.filter((_, k) => k !== i))} aria-label="빼기">✕</button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className="inline-block cursor-pointer rounded-lg bg-[#396fb7] px-3 py-2 text-xs font-semibold hover:bg-[#2f5f9f]">
            + 사진 올리기 (여러 장 가능)
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { upGallery(e.target.files); e.target.value = "" }} />
          </label>
          {gallery.length === 0 && details.length > 0 && (
            <button type="button" onClick={() => setGal(() => details.map((u) => ({ img: parseSz(u).src, title: "", text: "" })))} className="rounded-lg bg-[#2a2a2a] px-3 py-2 text-xs hover:bg-[#333]">예전에 올린 상세 이미지 {details.length}장 가져오기</button>
          )}
        </div>
      </Section>

      {/* ③ 외형 치수 그림 (자동) */}
      <Section title="③ 외형 치수 그림" hint="정면·측면 사진을 올리고 치수(mm)만 적으면 치수선이 자동으로 그려져요. 사진 가장자리의 빈 배경은 올릴 때 자동으로 잘라요. 어떤 제품이든 같은 크기 틀 안에 나와요.">
        <div className="grid gap-3 sm:grid-cols-2">
          {(["front", "side"] as const).map((w) => (
            <div key={w} className="flex items-center gap-3 rounded-lg bg-[#232323] p-2">
              <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md bg-white">
                {df[w] ? <img src={df[w]} alt="" className="h-full w-full object-contain" /> : <p className="mt-7 text-center text-[11px] text-neutral-400">없음</p>}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold">{w === "front" ? "정면 사진" : "측면 사진"}</p>
                <div className="mt-1.5 flex gap-1.5">
                  <label className="cursor-pointer rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">
                    {df[w] ? "바꾸기" : "올리기"}
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => { upDimPhoto(w, e.target.files?.[0]); e.target.value = "" }} />
                  </label>
                  {df[w] && <button type="button" onClick={() => setDf({ [w]: "" })} className="rounded-lg px-2 py-1.5 text-xs text-neutral-400 hover:bg-[#2a2a2a]">빼기</button>}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {([["w", "정면 가로 (mm)", "1000"], ["d", "측면 가로 (mm)", "900"], ["h", "높이 (mm)", "1250"]] as const).map(([k, label, ph]) => (
            <label key={k} className="text-xs text-neutral-400">{label}
              <input inputMode="numeric" placeholder={`예) ${ph}`} value={df[k] || ""} onChange={(e) => setDf({ [k]: e.target.value })} className="mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-[#396fb7]" />
            </label>
          ))}
        </div>
        <label className="mt-2 block text-xs text-neutral-400">오른쪽 아래 안내 문구 <span className="text-neutral-500">(비워 두면 기본 문구)</span>
          <input placeholder={DIM_NOTE} value={df.note || ""} onChange={(e) => setDf({ note: e.target.value })} className="mt-1 w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-[#396fb7]" />
        </label>
        {(df.front || df.side) && (
          <>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-neutral-400">미리보기 (홈페이지에 이렇게 나와요) · <b className="text-neutral-300">사진·글자를 끌어서 옮기고, 사진 오른쪽 아래 모서리를 끌어서 크기를 바꿀 수 있어요</b></p>
              {df.lay && <button type="button" onClick={() => setD((x) => { const n = { ...(x.dimfig || {}) }; delete n.lay; return { ...x, dimfig: n } })} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">자동 배치로 되돌리기</button>}
            </div>
            <DimEditor f={df} onLay={(lay) => setDf({ lay })} tplLabels={tplLabels} />
          </>
        )}
      </Section>

      {/* 4. 사양 표 */}
      <Section title="④ 사양 항목 메모" hint="여기 적은 항목은 홈페이지에 표로 나오지 않아요. ① 간단 스펙에서 골라 체크하면 아이콘과 함께 나와요 (내용 자동 채움).">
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

      {/* ⑤ Q&A */}
      <Section title="⑤ Q&A (자주 묻는 질문)" hint="제품 사양 아래에 나와요. 질문을 누르면 답변이 펼쳐져요. 4개 정도가 보기 좋아요.">
        <div className="space-y-3">
          {qna.map((x, i) => (
            <div key={i} className="flex gap-2 rounded-lg bg-[#232323] p-2">
              <span className="w-5 pt-2 text-center text-xs text-neutral-400">{i + 1}</span>
              <div className="min-w-0 flex-1 space-y-1.5">
                <input placeholder="질문" value={x.q} onChange={(e) => setQna((a) => a.map((y, k) => (k === i ? { ...y, q: e.target.value } : y)))} className="w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-[#396fb7]" />
                <textarea rows={3} placeholder="답변" value={x.a} onChange={(e) => setQna((a) => a.map((y, k) => (k === i ? { ...y, a: e.target.value } : y)))} className="w-full rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" className={small} disabled={i === 0} onClick={() => setQna((a) => move(a, i, -1))} aria-label="위로">▲</button>
                <button type="button" className={small} disabled={i === qna.length - 1} onClick={() => setQna((a) => move(a, i, 1))} aria-label="아래로">▼</button>
                <button type="button" className={`${small} text-red-400`} onClick={() => setQna((a) => a.filter((_, k) => k !== i))} aria-label="삭제">✕</button>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setQna((a) => [...a, { q: "", a: "" }])} className="mt-3 rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">+ 질문 추가</button>
      </Section>
    </>
  )
}

const DIM_NOTE = "※ 단위(mm), 가로 길이는 테이블 기준임"
const DIM_CSS = `.dfig{margin:0;background:#f5f5f7;border-radius:18px;padding:0 0 2.4%;container-type:inline-size;color:#3a3a3c}
.dfig-st{display:grid;grid-template-columns:1fr 1fr;height:50cqi}
.dfig-h{position:relative;display:flex;align-items:flex-end;justify-content:center;padding:4cqi 3cqi 0}
.dfig-h+.dfig-h::before{content:none}
.dfig-c em{display:block;text-align:center;margin-bottom:max(8px,1.6cqi);font-style:normal;font-size:max(10px,1.45cqi);font-weight:700;color:#6e6e73;letter-spacing:.04em;line-height:1.2}
.dfig-c{display:flex;flex-direction:column;align-items:stretch;width:fit-content;min-width:0}
.dfig-im{line-height:0;position:relative}
.dfig-c.side{margin:0 max(34px,7cqi)}
.dfig-im img{display:block;height:28cqi;width:auto;max-width:36cqi;object-fit:contain;mix-blend-mode:multiply}
.dfig-hl{position:relative;height:max(20px,4.6cqi);margin-top:.6cqi}
.dfig-hl i{position:absolute;left:0;right:0;top:max(4px,1cqi);height:0;border-top:.8px solid #396fb7}
.dfig-hl i::before,.dfig-hl i::after{content:"";position:absolute;top:-3px;border-top:2.6px solid transparent;border-bottom:2.6px solid transparent}
.dfig-hl i::before{left:0;border-right:5px solid #396fb7}.dfig-hl i::after{right:0;border-left:5px solid #396fb7}
.dfig .dfig-hl span{position:absolute;left:50%;top:calc(max(4px,1cqi) + 4px);transform:translateX(-50%);font-size:max(9px,1.15cqi)!important;font-weight:500;letter-spacing:.04em;line-height:1;white-space:nowrap;color:#396fb7}
.dfig-vl{position:absolute;top:0;bottom:0;left:100%;width:max(16px,3.6cqi);margin-left:.6cqi;font-size:max(9px,1.15cqi)}
.dfig-vl i{position:absolute;top:0;bottom:0;right:0;width:0;border-left:.8px solid #396fb7}
.dfig-vl i::before,.dfig-vl i::after{content:"";position:absolute;left:-3px;border-left:2.6px solid transparent;border-right:2.6px solid transparent}
.dfig-vl i::before{top:0;border-bottom:5px solid #396fb7}.dfig-vl i::after{bottom:0;border-top:5px solid #396fb7}
.dfig .dfig-vl span{position:absolute;top:50%;left:calc(100% + 3px);transform:translateY(-50%) rotate(180deg);writing-mode:vertical-rl;font-size:inherit!important;font-weight:500;letter-spacing:.04em;line-height:1;white-space:nowrap;color:#396fb7}
.dfig figcaption{margin-top:2.6cqi;padding:0 2.8cqi;text-align:right;font-size:max(9px,1.25cqi);color:#6e6e73;font-weight:500}
.dfig-ab{position:relative;height:50cqi}
.dfig-ab::before{content:none}
.dfig-ab img{position:absolute;display:block;object-fit:contain;mix-blend-mode:multiply}
.dfig-ab .dfig-hl{position:absolute;margin:0}
.dfig-ab .dfig-vl{position:absolute;margin:0;bottom:auto;width:max(16px,3.6cqi)}
.dfig-ab em{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font-style:normal;font-size:max(10px,1.45cqi);font-weight:700;color:#6e6e73;letter-spacing:.04em;line-height:1.2}

/* 6) 치수선: CAD 도면처럼 (보조선 + 가는 선 + 좁은 채운 화살촉 + 선 위 숫자) / 사진 밑 그림자 */
.dfig-hl{height:5.2cqi;margin-top:.4cqi}
.dfig-hl i{top:2.6cqi;border-top:max(.6px,.09cqi) solid #396fb7}
.dfig-hl::before,.dfig-hl::after{content:"";position:absolute;top:-.4cqi;height:3.9cqi;border-left:max(.6px,.09cqi) solid #396fb7}
.dfig-hl::before{left:0}.dfig-hl::after{right:0}
.dfig-hl i::before,.dfig-hl i::after{top:calc(-.32cqi - .5px);border-top:.32cqi solid transparent;border-bottom:.32cqi solid transparent}
.dfig-hl i::before{left:0;border-right:1.25cqi solid #396fb7}.dfig-hl i::after{right:0;border-left:1.25cqi solid #396fb7}
.dfig .dfig-hl span{top:auto!important;bottom:calc(100% - 2.6cqi + .35cqi);font-size:1.2cqi!important;font-weight:600;letter-spacing:.03em}
.dfig-vl,.dfig-ab .dfig-vl{width:4.2cqi;margin-left:.4cqi}
.dfig-vl i{border-left:max(.6px,.09cqi) solid #396fb7;right:1.2cqi}
.dfig-vl::before,.dfig-vl::after{content:"";position:absolute;left:-.4cqi;right:.3cqi;border-top:max(.6px,.09cqi) solid #396fb7}
.dfig-vl::before{top:0}.dfig-vl::after{bottom:0}
.dfig-vl i::before,.dfig-vl i::after{left:calc(-.32cqi - .5px);border-left:.32cqi solid transparent;border-right:.32cqi solid transparent}
.dfig-vl i::before{top:0;border-bottom:1.25cqi solid #396fb7}.dfig-vl i::after{bottom:0;border-top:1.25cqi solid #396fb7}
.dfig-vl,.dfig-ab .dfig-vl{font-size:1.2cqi}
.dfig .dfig-vl span{left:auto!important;right:calc(1.2cqi + .35cqi);font-size:inherit!important;font-weight:600;letter-spacing:.03em}
.dfig-im{position:relative}
.dfig-im img{position:relative;z-index:1}
.dfig-im::after,.dfig-sh{content:"";position:absolute;left:6%;right:6%;bottom:-1.1cqi;height:2.2cqi;border-radius:50%;background:radial-gradient(ellipse at center,rgba(0,0,0,.18),rgba(0,0,0,0) 70%);z-index:0;pointer-events:none}
.dfig-sh{display:block;right:auto;bottom:auto}
.dfig-ab img{z-index:1}
`

/* 자동 배치: 두 사진 같은 높이, 반으로 나눈 칸 가운데 (홈페이지 자동 배치와 비슷하게) */
function defaultLay(rF?: number, rS?: number): DimLay {
  const H = 50, line = 5.5, gap = 1.5
  const h = Math.min(H - 4 - 3.5 - line - gap, rF ? 44 / rF : Infinity, rS ? 30 / rS : Infinity)
  const y = H - line - gap - h
  const lay: DimLay = {}
  const rb = (b: DimBox) => ({ x: r2(b.x), y: r2(b.y), w: r2(b.w), h: r2(b.h) })
  if (rF) { const w = h * rF; lay.front = rb({ x: 25 - w / 2, y, w, h }); lay.fl = { x: 25, y: r2(y - 2.4) } }
  if (rS) { const w = h * rS; lay.side = rb({ x: 75 - w / 2, y, w, h }); lay.sl = { x: 75, y: r2(y - 2.4) } }
  return lay
}
const r2 = (v: number) => Math.round(v * 100) / 100
/** 치수 편집 회색 기준 네모 (정면·측면 칸 각각의 가운데) */
const GUIDE = [{ x: 8, y: 9, w: 34, h: 32 }, { x: 58, y: 9, w: 34, h: 32 }]

/** 외형 치수 그림 편집기: 포토샵처럼 끌어서 옮기기·모서리로 크기 바꾸기 (비율 고정). 화살표·숫자는 자동 */
function DimEditor({ f, onLay, tplLabels }: { f: DimFig; onLay: (l: DimLay) => void; tplLabels?: DimLay }) {
  const box = useRef<HTMLDivElement>(null)
  const [ratio, setRatio] = useState<{ front?: number; side?: number }>({})
  const [sel, setSel] = useState<string>("")
  // 자석 안내선 (일러스트레이터처럼): 다른 사진·글자의 가장자리/가운데에 가까우면 딱 붙고 분홍 선이 보임
  const [guides, setGuides] = useState<{ v: number[]; h: number[]; eq: boolean }>({ v: [], h: [], eq: false })
  const ready = (!f.front || ratio.front) && (!f.side || ratio.side)
  const saved = f.lay && (f.lay.front || f.lay.side) ? f.lay : null
  // 배치를 저장한 뒤에 사진을 하나 더 올린 경우: 빠진 사진 자리를 옆 사진과 같은 높이로 채움
  const missing = !!saved && !!ready && ((!!f.front && !saved.front) || (!!f.side && !saved.side))
  const fillMissing = (L: DimLay): DimLay => {
    const d = defaultLay(f.front ? ratio.front : undefined, f.side ? ratio.side : undefined), n: DimLay = { ...L }
    const ref = L.front || L.side
    const put = (k: "front" | "side", r?: number) => {
      if (!r) return
      const h = ref ? ref.h : d[k]!.h, y = ref ? ref.y : d[k]!.y, w = h * r, cx = k === "front" ? 25 : 75
      n[k] = { x: r2(cx - w / 2), y: r2(y), w: r2(w), h: r2(h) }
      const lk = k === "front" ? "fl" : "sl"
      if (!n[lk]) n[lk] = (tplLabels && tplLabels[lk]) ? { ...tplLabels[lk]! } : { x: cx, y: r2(y - 2.4) }
    }
    if (f.front && !L.front) put("front", ratio.front)
    if (f.side && !L.side) put("side", ratio.side)
    return n
  }
  const lay: DimLay = saved ? (missing ? fillMissing(saved) : saved) : ready ? defaultLay(f.front ? ratio.front : undefined, f.side ? ratio.side : undefined) : {}
  useEffect(() => { if (missing) onLay(lay) }, [missing]) // eslint-disable-line react-hooks/exhaustive-deps
  const drag = useRef<{ kind: string; sx: number; sy: number; start: DimLay } | null>(null)
  // 배치가 없는 제품: 사진 비율을 알게 되면 기본 틀(DA-3020SCFS)의 정면·측면 글씨 위치를 한 번 넣어 줌
  const tplDone = useRef(false)
  useEffect(() => {
    if (tplDone.current || !tplLabels || !ready || (f.lay && (f.lay.front || f.lay.side))) return
    tplDone.current = true
    const l: DimLay = { ...lay }
    if (f.front && tplLabels.fl) l.fl = { ...tplLabels.fl }
    if (f.side && tplLabels.sl) l.sl = { ...tplLabels.sl }
    if (l.fl !== lay.fl || l.sl !== lay.sl) onLay(l)
  }, [tplLabels, ready, f.lay, f.front, f.side]) // eslint-disable-line react-hooks/exhaustive-deps
  // 사진 비율(가로/세로) 알아내기
  useEffect(() => {
    let live = true
    for (const k of ["front", "side"] as const) {
      const src = f[k]
      if (!src) continue
      const i = new Image()
      i.onload = () => { if (live && i.naturalHeight) setRatio((r) => ({ ...r, [k]: i.naturalWidth / i.naturalHeight })) }
      i.src = src
    }
    return () => { live = false }
  }, [f.front, f.side])

  const unit = () => (box.current?.clientWidth || 100) / 100
  const begin = (kind: string) => (e: React.PointerEvent) => {
    e.preventDefault(); e.stopPropagation()
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    drag.current = { kind, sx: e.clientX, sy: e.clientY, start: JSON.parse(JSON.stringify(lay)) }
    setSel(kind.replace(/-size$/, ""))
  }
  const move = (e: React.PointerEvent) => {
    const g = drag.current
    if (!g) return
    const dx = (e.clientX - g.sx) / unit(), dy = (e.clientY - g.sy) / unit()
    const n: DimLay = JSON.parse(JSON.stringify(g.start))
    const T = 0.9 // 이 거리(그림 폭의 0.9%) 안이면 붙음
    const clampBox = (b: DimBox) => ({ x: r2(Math.min(100 - b.w, Math.max(0, b.x))), y: r2(Math.min(50 - b.h, Math.max(0, b.y))), w: r2(b.w), h: r2(b.h) })
    const self = g.kind.replace(/-size$/, "")
    // 붙을 기준선 모으기 (자기 자신 빼고)
    const tx: number[] = [25, 50, 75, ...GUIDE.flatMap((g) => [g.x, g.x + g.w])], ty: number[] = [25, GUIDE[0].y, GUIDE[0].y + GUIDE[0].h]
    for (const k of ["front", "side"] as const) { const b = n[k]; if (b && k !== self) { tx.push(b.x, b.x + b.w / 2, b.x + b.w); ty.push(b.y, b.y + b.h / 2, b.y + b.h) } }
    for (const k of ["fl", "sl"] as const) { const l = n[k]; if (l && k !== self) { tx.push(l.x); ty.push(l.y) } }
    const near = (vals: number[], targets: number[]) => {
      let best: { d: number; t: number } | null = null
      for (const v of vals) for (const t of targets) { const d = t - v; if (Math.abs(d) < T && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t } }
      return best
    }
    const gv: number[] = [], gh: number[] = []
    let eq = false
    if (g.kind === "front" || g.kind === "side") {
      const b0 = n[g.kind]!
      let b = { ...b0, x: b0.x + dx, y: b0.y + dy }
      const sx = near([b.x, b.x + b.w / 2, b.x + b.w], tx), sy = near([b.y, b.y + b.h / 2, b.y + b.h], ty)
      if (sx) { b.x += sx.d; gv.push(sx.t) }
      if (sy) { b.y += sy.d; gh.push(sy.t) }
      b = clampBox(b)
      n[g.kind] = b
    } else if (g.kind === "front-size" || g.kind === "side-size") {
      const k = g.kind === "front-size" ? "front" : "side", other = k === "front" ? n.side : n.front
      const b = n[k]!, r = b.w / b.h
      let w = Math.max(6, Math.min(100 - b.x, b.w + dx)), h = w / r
      // 크기 맞추기: 옆 사진과 같은 높이 / 아래·오른쪽 끝을 기준선에
      const opts: { h: number; d: number; v?: number; hz?: number; eq?: boolean }[] = []
      if (other) opts.push({ h: other.h, d: Math.abs(other.h - h), eq: true })
      for (const t of ty) if (t > b.y + 3) opts.push({ h: t - b.y, d: Math.abs(t - b.y - h), hz: t })
      for (const t of tx) if (t > b.x + 3) opts.push({ h: (t - b.x) / r, d: Math.abs((t - b.x) / r * r - w), v: t })
      const best = opts.filter((o) => o.d < T).sort((p, q) => p.d - q.d)[0]
      if (best) { h = best.h; w = h * r; if (best.v !== undefined) gv.push(best.v); if (best.hz !== undefined) gh.push(best.hz); if (best.eq) eq = true }
      h = Math.min(50 - b.y, h)
      n[k] = clampBox({ ...b, w: h * r, h })
      if (eq && other) { gh.push(n[k]!.y, n[k]!.y + n[k]!.h) }
    } else if (g.kind === "fl" || g.kind === "sl") {
      const l = n[g.kind]!
      let x = l.x + dx, y = l.y + dy
      const sx = near([x], tx), sy = near([y], ty)
      if (sx) { x += sx.d; gv.push(sx.t) }
      if (sy) { y += sy.d; gh.push(sy.t) }
      n[g.kind] = { x: r2(Math.min(98, Math.max(2, x))), y: r2(Math.min(49, Math.max(1, y))) }
    }
    setGuides({ v: gv, h: gh, eq })
    onLay(n)
  }
  const end = () => { drag.current = null; setGuides({ v: [], h: [], eq: false }) }
  const u = (v: number) => `${v}cqi`
  const photo = (k: "front" | "side", src?: string) => {
    const b = lay[k]
    if (!src || !b) return null
    const on = sel === k
    return (
      <div key={k} onPointerDown={begin(k)} className={`absolute cursor-move touch-none ${on ? "outline outline-2 outline-[#396fb7]" : "hover:outline hover:outline-1 hover:outline-[#396fb7]/60"}`}
        style={{ left: u(b.x), top: u(b.y), width: u(b.w), height: u(b.h) }}>
        <img src={src} alt="" draggable={false} className="pointer-events-none h-full w-full select-none object-contain" style={{ mixBlendMode: "multiply" }} />
        <span onPointerDown={begin(`${k}-size`)} title="끌어서 크기 바꾸기" className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-2 border-white bg-[#396fb7] shadow" />
      </div>
    )
  }
  const label = (k: "fl" | "sl", t: string) => {
    const l = lay[k]
    if (!l) return null
    return (
      <em key={k} onPointerDown={begin(k)} className={`cursor-move touch-none select-none rounded px-1 ${sel === k ? "outline outline-2 outline-[#396fb7]" : "hover:outline hover:outline-1 hover:outline-[#396fb7]/60"}`}
        style={{ left: u(l.x), top: u(l.y) }}>&lt;{t}&gt;</em>
    )
  }
  const hx = (b?: DimBox, v?: string) => b ? <div className="dfig-hl pointer-events-none" style={{ left: u(b.x), top: `calc(${u(b.y + b.h)} + .6cqi)`, width: u(b.w) }}><i /><span>{v}</span></div> : null
  const vx = (b?: DimBox, v?: string) => b ? <div className="dfig-vl pointer-events-none" style={{ left: `calc(${u(b.x + b.w)} + .6cqi)`, top: u(b.y), height: u(b.h) }}><i /><span>{v}</span></div> : null

  return (
    <div className="mt-2 max-w-2xl">
      <style>{DIM_CSS}</style>
      <figure className="dfig">
        <div ref={box} className="dfig-ab select-none" onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerDown={() => setSel("")}>
          {/* 흐린 십자선: 정면(왼쪽 반)·측면(오른쪽 반) 각각의 정중앙 — 관리자 화면에만 */}
          {[25, 75].map((cx) => (
            <span key={`c${cx}`} className="pointer-events-none">
              <span className="absolute top-0 bottom-0 border-l border-dashed border-[#396fb7]/30" style={{ left: u(cx) }} />
              <span className="absolute border-t border-dashed border-[#396fb7]/30" style={{ top: u(25), left: u(cx - 25), width: u(50) }} />
              <span className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#396fb7]/50" style={{ left: u(cx), top: u(25) }} />
            </span>
          ))}
          {/* 회색 기준 네모: 제품마다 비슷한 크기로 맞추는 가이드 (관리자 화면에만) */}
          {GUIDE.map((g, i) => <span key={`g${i}`} className="pointer-events-none absolute rounded-sm border border-dashed border-neutral-400/70 bg-neutral-400/10" style={{ left: u(g.x), top: u(g.y), width: u(g.w), height: u(g.h) }} />)}
          <span className="pointer-events-none absolute left-[1%] top-[1%] text-[10px] text-[#396fb7]/60">정면 중앙</span>
          <span className="pointer-events-none absolute left-[51%] top-[1%] text-[10px] text-[#396fb7]/60">측면 중앙</span>
          {f.front && <>{photo("front", f.front)}{hx(lay.front, f.w)}{label("fl", "정면")}</>}
          {f.side && <>{photo("side", f.side)}{hx(lay.side, f.d)}{vx(lay.side, f.h)}{label("sl", "측면")}</>}
          {/* 자석 안내선 */}
          {guides.v.map((x, i) => <span key={`v${i}`} className="pointer-events-none absolute top-0 bottom-0 z-10 border-l border-[#ff2d8a]" style={{ left: u(x) }} />)}
          {guides.h.map((y, i) => <span key={`h${i}`} className="pointer-events-none absolute left-0 right-0 z-10 border-t border-[#ff2d8a]" style={{ top: u(y) }} />)}
          {guides.eq && <span className="pointer-events-none absolute left-1/2 top-1 z-10 -translate-x-1/2 rounded bg-[#ff2d8a] px-2 py-0.5 text-[11px] font-semibold text-white">옆 사진과 같은 높이</span>}
        </div>
        <figcaption>{f.note || DIM_NOTE}</figcaption>
      </figure>
    </div>
  )
}

/** 외형 치수 그림 미리보기 (홈페이지와 같은 모양) */
function DimPreview({ f }: { f: DimFig }) {
  const hl = (v?: string) => <div className="dfig-hl"><i /><span>{v}</span></div>
  return (
    <div className="mt-2 max-w-xl">
      <style>{DIM_CSS}</style>
      <figure className="dfig">
        <div className="dfig-st">
          {f.front && <div className="dfig-h"><div className="dfig-c"><em>&lt;정면&gt;</em><div className="dfig-im"><img src={f.front} alt="" /></div>{hl(f.w)}</div></div>}
          {f.side && (
            <div className="dfig-h">
              <div className="dfig-c side"><em>&lt;측면&gt;</em>
                <div className="dfig-im"><img src={f.side} alt="" /><div className="dfig-vl"><i /><span>{f.h}</span></div></div>
                {hl(f.d)}
              </div>
            </div>
          )}
        </div>
        <figcaption>{f.note || DIM_NOTE}</figcaption>
      </figure>
    </div>
  )
}
