"use client"

import type React from "react"
import { useState } from "react"
import { type DimFig, type GalleryItem, type ProductInput, type SheetRow, uploadImage } from "@/lib/supabase"
import { shrink, trimToObject } from "@/lib/image"

/* 제품 상세 페이지에 나오는 칸들 (관리자 제품 수정 창 아래쪽) */

const DEFAULT_HL = ["최대 속도", "작업 반경", "전압", "에어", "패널", "무게"]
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

export function DetailFields({ d, setD }: { d: ProductInput; setD: React.Dispatch<React.SetStateAction<ProductInput>> }) {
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
  const setHl = (f: (a: SheetRow[]) => SheetRow[]) => setD((x) => ({ ...x, highlights: f(x.highlights || []).slice(0, 6) }))
  const setGal = (f: (a: GalleryItem[]) => GalleryItem[]) => setD((x) => ({ ...x, gallery: f(x.gallery || []) }))

  const upGallery = async (files: FileList | null) => {
    if (!files?.length) return
    const list = Array.from(files).sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }))
    for (let i = 0; i < list.length; i++) {
      setMsg(`제품 정보 사진 올리는 중… (${i + 1}/${list.length})`)
      try {
        const url = await uploadImage(await shrink(list[i], 2400))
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
      const url = await uploadImage(await shrink(f, 2400))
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
      <p className="mt-1 text-xs text-neutral-500">화면 순서: 사진(모델명)·제품명·영문명·설명 → ① 간단 스펙 → ② 제품 정보(영상 + 사진) → ③ 외형 치수 그림 → ④ 사양 표. 비공개 제품은 사진·제품명·설명·영상만 보여요.</p>
      {msg && <p className="mt-2 text-xs text-amber-300">{msg}</p>}

      {/* ① 간단 스펙 */}
      <Section title="① 간단 스펙 (최대 6개)" hint="유튜브 영상 바로 위에 큰 숫자로 보여요. 예) 내용: 2,200 SPM / 항목: 최대 속도">
        <div className="space-y-2">
          {hl.map((x, i) => (
            <div key={i} className="flex items-center gap-2">
              <input placeholder="항목 (예: 최대 속도)" value={x.k} onChange={(e) => setHl((a) => a.map((y, k) => (k === i ? { ...y, k: e.target.value } : y)))} className="w-40 shrink-0 rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              <span className="text-neutral-500">:</span>
              <input placeholder="내용 (예: 2,200 SPM)" value={x.v} onChange={(e) => setHl((a) => a.map((y, k) => (k === i ? { ...y, v: e.target.value } : y)))} className="min-w-0 flex-1 rounded-lg bg-[#2a2a2a] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
              <button type="button" className={small} disabled={i === 0} onClick={() => setHl((a) => move(a, i, -1))} aria-label="위로">▲</button>
              <button type="button" className={small} disabled={i === hl.length - 1} onClick={() => setHl((a) => move(a, i, 1))} aria-label="아래로">▼</button>
              <button type="button" className={`${small} text-red-400`} onClick={() => setHl((a) => a.filter((_, k) => k !== i))} aria-label="빼기">✕</button>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {hl.length < 6 && <button type="button" onClick={() => setHl((a) => [...a, { k: "", v: "" }])} className="rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-xs hover:bg-[#333]">+ 한 줄 추가 ({hl.length}/6)</button>}
          {hl.length === 0 && (
            <button type="button" onClick={() => setHl(() => DEFAULT_HL.map((k) => ({ k, v: "" })))} className="rounded-lg bg-[#396fb7] px-3 py-1.5 text-xs font-semibold hover:bg-[#2f5f9f]">기본 6개 항목 넣기</button>
          )}
        </div>
      </Section>

      {/* ② 제품 정보 갤러리 */}
      <Section title="② 제품 정보 (영상 + 사진, 옆으로 넘기기)" hint="맨 앞 카드는 위의 유튜브 영상이에요. 그 뒤로 사진 카드가 이어져요. 가로 사진(16:10 정도)이 잘 맞아요. 제목은 굵게, 설명은 회색으로 이어서 나와요.">
        <div className="mb-4 rounded-lg bg-[#232323] p-3">
          <p className="text-xs font-semibold">맨 앞 카드: 유튜브 영상 <span className="font-normal text-neutral-500">(영상 주소는 위 '유튜브 링크' 칸)</span></p>
          <input placeholder="제목 (예: 실제 작업 영상.)" value={d.yt_title || ""} onChange={(e) => setD((x) => ({ ...x, yt_title: e.target.value }))} className="mt-2 w-full rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
          <textarea rows={2} placeholder="설명" value={d.yt_text || ""} onChange={(e) => setD((x) => ({ ...x, yt_text: e.target.value }))} className="mt-1.5 w-full rounded-lg bg-[#2a2a2a] px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-[#396fb7]" />
        </div>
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
            <p className="mt-4 text-xs text-neutral-400">미리보기 (홈페이지에 이렇게 나와요)</p>
            <DimPreview f={df} />
          </>
        )}
      </Section>

      {/* 4. 사양 표 */}
      <Section title="④ 제품 사양 표 (운영 정보)" hint="항목 : 내용. 홈페이지에는 두 줄(왼쪽·오른쪽)로 나눠서 보여요.">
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

const DIM_NOTE = "※ 단위(mm), 가로 길이는 테이블 기준임"
const DIM_CSS = `.dfig{margin:0;background:#f5f5f7;border-radius:18px;padding:0 0 2.4%;container-type:inline-size;color:#3a3a3c}
.dfig-st{display:grid;grid-template-columns:1fr 1fr;height:50cqi}
.dfig-h{position:relative;display:flex;align-items:flex-end;justify-content:center;padding:4cqi 3cqi 0}
.dfig-h+.dfig-h::before{content:"";position:absolute;left:0;top:16%;bottom:14%;border-left:1px solid #dcdfe5}
.dfig-c em{display:block;text-align:center;margin-bottom:max(8px,1.6cqi);font-style:normal;font-size:max(10px,1.45cqi);font-weight:700;color:#6e6e73;letter-spacing:.04em;line-height:1.2}
.dfig-c{display:flex;flex-direction:column;align-items:stretch;width:fit-content;min-width:0}
.dfig-im{line-height:0;position:relative}
.dfig-c.side{margin-right:max(34px,7cqi)}
.dfig-im img{display:block;height:28cqi;width:auto;max-width:36cqi;object-fit:contain;mix-blend-mode:multiply}
.dfig-hl{position:relative;height:max(20px,4.6cqi);margin-top:.6cqi}
.dfig-hl i{position:absolute;left:0;right:0;bottom:max(5px,1.3cqi);height:0;border-top:.8px solid #3a3a3c}
.dfig-hl i::before,.dfig-hl i::after{content:"";position:absolute;top:-3px;border-top:2.5px solid transparent;border-bottom:2.5px solid transparent}
.dfig-hl i::before{left:0;border-right:7px solid #3a3a3c}.dfig-hl i::after{right:0;border-left:7px solid #3a3a3c}
.dfig .dfig-hl span{position:absolute;left:50%;bottom:calc(max(5px,1.3cqi) + 2px);transform:translateX(-50%);font-size:max(9px,1.15cqi)!important;font-weight:500;letter-spacing:.04em;line-height:1;white-space:nowrap;color:#3a3a3c}
.dfig-vl{position:absolute;top:0;bottom:0;left:100%;width:max(16px,3.6cqi);margin-left:.6cqi;font-size:max(9px,1.15cqi)}
.dfig-vl i{position:absolute;top:0;bottom:0;right:0;width:0;border-left:.8px solid #3a3a3c}
.dfig-vl i::before,.dfig-vl i::after{content:"";position:absolute;left:-3px;border-left:2.5px solid transparent;border-right:2.5px solid transparent}
.dfig-vl i::before{top:0;border-bottom:7px solid #3a3a3c}.dfig-vl i::after{bottom:0;border-top:7px solid #3a3a3c}
.dfig .dfig-vl span{position:absolute;top:50%;left:calc(100% + 3px);transform:translateY(-50%) rotate(180deg);writing-mode:vertical-rl;font-size:inherit!important;font-weight:500;letter-spacing:.04em;line-height:1;white-space:nowrap;color:#3a3a3c}
.dfig figcaption{margin-top:2.6cqi;padding:0 2.8cqi;text-align:right;font-size:max(9px,1.25cqi);color:#6e6e73;font-weight:500}
`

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
