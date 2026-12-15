"use client"

import { useEffect, useRef, useState } from "react"

/** 사진 여러 장을 옆으로 넘겨 보는 상자 (손가락으로 밀기, 화살표, 아래 점) */
export function PhotoSlider({ images, alt, className = "aspect-[16/10]" }: { images: string[]; alt: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  const n = images.length

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)))
    el.addEventListener("scroll", on, { passive: true })
    return () => el.removeEventListener("scroll", on)
  }, [])

  const to = (k: number) => {
    const el = ref.current
    if (!el) return
    const next = (k + n) % n
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" })
  }

  // 사진이 없는 공장은 티셔츠 그림으로
  if (!n) {
    return (
      <div className={`relative overflow-hidden bg-neutral-100 ${className}`}>
        <img src="/factory-noimage.svg" alt={`${alt} (사진 없음)`} className="absolute inset-0 h-full w-full object-cover" />
      </div>
    )
  }

  return (
    <div className={`group relative overflow-hidden bg-neutral-100 ${className}`}>
      <div ref={ref} className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {images.map((src, k) => (
          <img key={src + k} src={src} alt={`${alt} 사진 ${k + 1}`} loading={k ? "lazy" : "eager"} draggable={false}
            className="h-full w-full shrink-0 snap-center object-cover" />
        ))}
      </div>
      {n > 1 && (
        <>
          <button type="button" aria-label="이전 사진" onClick={() => to(i - 1)}
            className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition hover:bg-black/75 group-hover:opacity-100 max-md:opacity-100">
            ‹
          </button>
          <button type="button" aria-label="다음 사진" onClick={() => to(i + 1)}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition hover:bg-black/75 group-hover:opacity-100 max-md:opacity-100">
            ›
          </button>
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, k) => (
              <button key={k} type="button" aria-label={`${k + 1}번 사진`} onClick={() => to(k)}
                className={`h-1.5 rounded-full transition-all ${k === i ? "w-4 bg-white" : "w-1.5 bg-white/50"}`} />
            ))}
          </div>
          <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[11px] text-white">{i + 1} / {n}</span>
        </>
      )}
    </div>
  )
}
