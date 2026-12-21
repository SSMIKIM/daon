"use client"

import { useState } from "react"

/** 오른쪽 아래 상담 버튼 (홈페이지와 같은 모양): 누르면 전화·카카오톡이 펼쳐짐 */
export function FloatingContact() {
  const [open, setOpen] = useState(false)
  const b = "flex items-center justify-center rounded-full border-0 shadow-[0_6px_16px_rgba(0,0,0,.18)] transition hover:scale-110 hover:shadow-[0_10px_22px_rgba(0,0,0,.22)]"
  return (
    <div className="fixed bottom-6 right-6 z-[150] flex flex-col items-center gap-3 max-[900px]:right-3.5 max-[900px]:gap-2" data-fab>
      <div className={`flex flex-col items-center gap-3 transition duration-300 max-[900px]:gap-2 ${open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"}`} aria-hidden={!open}>
        <a href="tel:+821035448703" aria-label="전화 연결" tabIndex={open ? 0 : -1} className={`${b} h-12 w-12 bg-[#34c759] text-white max-[900px]:h-10 max-[900px]:w-10`}>
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-[22px] w-[22px] max-[900px]:h-[19px] max-[900px]:w-[19px]"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1z" /></svg>
        </a>
        <a href="http://pf.kakao.com/_GxmUxkn/chat" target="_blank" rel="noopener" aria-label="카카오톡 채널 상담" tabIndex={open ? 0 : -1} className={`${b} h-12 w-12 bg-[#fee500] text-[#3c1e1e] max-[900px]:h-10 max-[900px]:w-10`}>
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-[22px] w-[22px] max-[900px]:h-[19px] max-[900px]:w-[19px]"><path d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6l-.9 3.4c-.1.3.3.6.6.4l4-2.7c.4 0 .7.1 1.1.1 5 0 9-3.1 9-7s-4-7.2-9-7.2z" /></svg>
        </a>
      </div>
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? "메뉴 닫기" : "상담 메뉴 열기"}
        className={`${b} h-14 w-14 cursor-pointer max-[900px]:h-12 max-[900px]:w-12 ${open ? "bg-[#8e8e93] text-white" : "bg-[#fee500] text-[#3c1e1e]"}`}>
        {open ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" className="h-[26px] w-[26px] max-[900px]:h-[22px] max-[900px]:w-[22px]"><path d="M6 6l12 12M18 6 6 18" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-[26px] w-[26px] max-[900px]:h-[22px] max-[900px]:w-[22px]"><path d="M12 3.5c-5 0-9 3.1-9 7 0 2.5 1.7 4.7 4.2 6l-.9 3.4c-.1.3.3.6.6.4l4-2.7c.4 0 .7.1 1.1.1 5 0 9-3.1 9-7s-4-7.2-9-7.2z" /></svg>
        )}
      </button>
      {/* 모바일·태블릿: 아래 메뉴바 위로 */}
      <style>{`@media (max-width:900px){[data-fab]{bottom:calc(78px + env(safe-area-inset-bottom))!important}}`}</style>
    </div>
  )
}
